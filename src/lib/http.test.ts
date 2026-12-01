import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import {
  ApiError,
  apiRequest,
  clearRequestState,
  finishLogicalOperation,
  idempotencyKey,
  setSessionExpiryHandler,
  validateApiPath,
} from './http';

describe('http security & resilience', () => {
  beforeEach(() => {
    clearRequestState();
    setSessionExpiryHandler(undefined);
    vi.restoreAllMocks();
  });

  it('rejects unsafe or non-/api/v1 API paths', () => {
    expect(() => validateApiPath('https://evil.example/api/v1/orders')).toThrow(ApiError);
    expect(() => validateApiPath('/api/v1/../admin')).toThrow(ApiError);
    expect(() => validateApiPath('/other/endpoint')).toThrow(ApiError);
    expect(validateApiPath('/api/v1/orders?page=1')).toBe('/api/v1/orders?page=1');
  });

  it('requires CSRF token and logicalOperation on mutations and reuses idempotency key until finished', async () => {
    await expect(
      apiRequest('/api/v1/orders', { method: 'POST', decode: v => v }),
    ).rejects.toThrow(/Xavfsizlik tokeni/);

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const k1 = idempotencyKey('pay:approve:1');
    const res = await apiRequest('/api/v1/payments/1/approve', {
      method: 'POST',
      csrfToken: 'csrf-123',
      logicalOperation: 'pay:approve:1',
      body: { confirmed: true },
      decode: v => z.object({ ok: z.boolean() }).parse(v),
    });

    expect(res.ok).toBe(true);
    const callInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = callInit.headers as Headers;
    expect(headers.get('X-CSRF-Token')).toBe('csrf-123');
    expect(headers.get('Idempotency-Key')).toBe(k1);
    expect(callInit.credentials).toBe('include');

    // Same key on retry before finishLogicalOperation
    expect(idempotencyKey('pay:approve:1')).toBe(k1);
    finishLogicalOperation('pay:approve:1');
    expect(idempotencyKey('pay:approve:1')).not.toBe(k1);
  });

  it('prevents duplicate concurrent submission of the same logical operation', async () => {
    let resolveFetch!: (value: Response) => void;
    const pendingPromise = new Promise<Response>(resolve => {
      resolveFetch = resolve;
    });
    vi.stubGlobal('fetch', vi.fn(() => pendingPromise));

    const first = apiRequest('/api/v1/orders', {
      method: 'POST',
      csrfToken: 'csrf-1',
      logicalOperation: 'op-dup-test',
      decode: v => v,
    });

    await expect(
      apiRequest('/api/v1/orders', {
        method: 'POST',
        csrfToken: 'csrf-1',
        logicalOperation: 'op-dup-test',
        decode: v => v,
      }),
    ).rejects.toMatchObject({ status: 409 });

    resolveFetch(new Response(JSON.stringify({ ok: 1 }), { status: 200 }));
    await expect(first).resolves.toEqual({ ok: 1 });
  });

  it('handles 401 expiry and 400/403/404/409/422/429/500 responses', async () => {
    const expiredSpy = vi.fn();
    setSessionExpiryHandler(expiredSpy);

    for (const status of [400, 401, 403, 404, 409, 422, 429, 500]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status })),
      );
      await expect(
        apiRequest('/api/v1/orders', { decode: v => v }),
      ).rejects.toMatchObject({ status });
    }
    expect(expiredSpy).toHaveBeenCalledTimes(1);
  });
});
