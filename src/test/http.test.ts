import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiRequest, clearRequestState, finishLogicalOperation, idempotencyKey, setSessionExpiryHandler, validateApiPath } from '../lib/http';
const decode = z.object({ ok: z.boolean() }).parse;
afterEach(() => { clearRequestState(); setSessionExpiryHandler(undefined); });
describe('HTTP safeguards — mocked fetch, no live financial requests', () => {
  it('uses same-origin cookie credentials and validated responses', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true })); vi.stubGlobal('fetch', fetcher);
    expect(await apiRequest('/api/v1/test-only', { decode })).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledWith('/api/v1/test-only', expect.objectContaining({ credentials: 'include', redirect: 'error', cache: 'no-store' }));
  });
  it.each(['https://example.org/api/v1/a', '//example.org/api/v1/a', '/api/v1/../private', '/api/v1/%2e%2e/private', '/api/v1/test#hash', '/api/v1/%5ctest', '/api/v2/orders'])('rejects an unsafe API path %s', path => { expect(() => validateApiPath(path)).toThrow(); });
  it('blocks mutations without CSRF before calling fetch', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    await expect(apiRequest('/api/v1/test-only', { method: 'POST', logicalOperation: 'test', decode })).rejects.toThrow('Xavfsizlik tokeni');
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('sends CSRF and retains an idempotency key across retry of one operation', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('network')).mockResolvedValueOnce(Response.json({ ok: true })); vi.stubGlobal('fetch', fetcher);
    const options = { method: 'POST', csrfToken: 'test-only-csrf', logicalOperation: 'same-logical-test', decode } as const;
    await expect(apiRequest('/api/v1/test-only', options)).rejects.toThrow('Server bilan aloqa');
    await apiRequest('/api/v1/test-only', options);
    const first: RequestInit = fetcher.mock.calls[0]?.[1]; const second: RequestInit = fetcher.mock.calls[1]?.[1];
    expect(new Headers(first.headers).get('Idempotency-Key')).toBe(new Headers(second.headers).get('Idempotency-Key'));
    expect(new Headers(first.headers).get('X-CSRF-Token')).toBe('test-only-csrf');
    const old = idempotencyKey('same-logical-test'); finishLogicalOperation('same-logical-test'); expect(idempotencyKey('same-logical-test')).not.toBe(old);
  });
  it('prevents concurrent duplicate mutations', async () => {
    let resolve: ((response: Response) => void) | undefined;
    const fetcher = vi.fn(() => new Promise<Response>(done => { resolve = done; })); vi.stubGlobal('fetch', fetcher);
    const options = { method: 'POST', csrfToken: 'test-only-csrf', logicalOperation: 'unique-logical-test', decode } as const;
    const first = apiRequest('/api/v1/test-only', options);
    await expect(apiRequest('/api/v1/test-only', options)).rejects.toMatchObject({ status: 409 });
    resolve?.(Response.json({ ok: true })); await first; expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it.each([400, 401, 403, 404, 409, 422, 429, 500, 503])('handles HTTP %s without automatic mutation retry', async status => {
    const fetcher = vi.fn().mockResolvedValue(new Response('{}', { status })); vi.stubGlobal('fetch', fetcher);
    await expect(apiRequest('/api/v1/test-only', { method: 'POST', csrfToken: 'test-only-csrf', logicalOperation: 'status-test', decode })).rejects.toMatchObject({ status });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects contract-incompatible response data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ unexpected: 'field' })));
    await expect(apiRequest('/api/v1/test-only', { decode })).rejects.toThrow('shartnomaga mos kelmadi');
  });
});
