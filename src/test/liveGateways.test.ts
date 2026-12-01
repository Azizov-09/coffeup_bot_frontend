import { describe, it, expect, vi, beforeEach } from 'vitest';
import { liveAuthGateway } from '../features/auth/liveAuthGateway';
import { liveBusinessGateway } from '../features/business/liveBusinessGateway';
import { clearCsrfToken } from '../lib/csrf';
import { clearRequestState } from '../lib/http';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Live OpenAPI v1.0.0 Gateway Adapters', () => {
  beforeEach(() => {
    clearCsrfToken();
    clearRequestState();
    vi.restoreAllMocks();
  });

  it('authenticates via /api/v1/auth/csrf -> /login -> /me and rejects CUSTOMER role', async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url === '/api/v1/auth/csrf') {
          return jsonResponse({ csrf_token: 'csrf-tok-1' });
        }
        if (url === '/api/v1/auth/login') {
          const headers = init?.headers as Headers;
          expect(headers.get('X-CSRF-Token')).toBe('csrf-tok-1');
          expect(init?.credentials).toBe('include');
          return jsonResponse({
            id: 'u-1',
            version: 1,
            created_at: '2026-12-01T10:00:00Z',
            name: 'Admin Staff',
            phone: '+998901112233',
            login: 'admin',
            role: 'ADMIN',
            active: true,
            marketing_consent: false,
            bonus_balance: 0,
          });
        }
        if (url === '/api/v1/auth/me') {
          return jsonResponse({
            id: 'u-cust',
            version: 1,
            created_at: '2026-12-01T10:00:00Z',
            name: 'Customer',
            phone: null,
            login: 'cust',
            role: 'CUSTOMER',
            active: true,
          });
        }
        if (url === '/api/v1/auth/logout') {
          return jsonResponse({ ok: true });
        }
        return jsonResponse({}, 404);
      }),
    );

    const session = await liveAuthGateway.login({ identifier: 'admin', password: 'secret' });
    expect(session.role).toBe('ADMIN');
    expect(session.displayName).toBe('Admin Staff');
    expect(calls).toEqual([
      'GET /api/v1/auth/csrf',
      'POST /api/v1/auth/login',
      'GET /api/v1/auth/csrf',
    ]);

    await liveAuthGateway.logout();
    await expect(liveAuthGateway.restore(new AbortController().signal)).rejects.toThrow(
      /faqat xodimlar/i,
    );
  });

  it('maps OpenAPI dashboard, orders, receipts, payment approval, and kitchen actions accurately', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/v1/auth/csrf') return jsonResponse({ csrf_token: 'csrf-live' });
        if (url.startsWith('/api/v1/branches')) {
          return jsonResponse({
            items: [
              {
                id: 'br-1',
                version: 1,
                created_at: '2026-12-01T08:00:00Z',
                name: 'Chilonzor',
                address: 'Chilonzor 9',
                latitude: 41.2858,
                longitude: 69.2036,
                phone: '+998901234567',
                opens_at: '08:00',
                closes_at: '23:00',
                delivery_radius_km: 5,
                delivery_fee: 15000,
                minimum_order: 30000,
                active: true,
              },
            ],
            total: 1,
            page: 1,
            page_size: 100,
          });
        }
        if (url === '/api/v1/orders/ord-1') {
          return jsonResponse({
            id: 'ord-1',
            version: 2,
            created_at: '2026-12-01T10:00:00Z',
            number: '1099',
            customer_id: 'c-1',
            branch_id: 'br-1',
            status: 'NEW',
            fulfillment: 'DELIVERY',
            address_snapshot: {
              customer_name: 'Dilnoza',
              phone: '+998901234567',
              address: 'Novza 12',
              latitude: 41.29,
              longitude: 69.21,
            },
            subtotal: 32000,
            delivery_fee: 15000,
            discount: 0,
            bonus_spent: 0,
            total: 47000,
            notes: 'Tezroq',
            estimated_minutes: 15,
            payment_id: 'pay-1',
            payment_status: 'PENDING_VERIFICATION',
            items: [
              {
                id: 'it-1',
                product_id: 'p-1',
                snapshot: { name: 'Latte', size: 'M', temperature: 'HOT', sugar: 50 },
                quantity: 1,
                unit_price: 32000,
              },
            ],
          });
        }
        if (url === '/api/v1/orders/ord-1/history') {
          return jsonResponse([
            {
              id: 'h-1',
              version: 1,
              created_at: '2026-12-01T10:00:00Z',
              actor_id: 'system',
              status: 'NEW',
              reason: '',
            },
          ]);
        }
        if (url === '/api/v1/payments/pay-1') {
          return jsonResponse({
            id: 'pay-1',
            version: 1,
            created_at: '2026-12-01T10:00:00Z',
            order_id: 'ord-1',
            method: 'CARD_TRANSFER',
            status: 'PENDING_VERIFICATION',
            amount: 47000,
            destination_snapshot: {},
            verifier_id: null,
            paid_at: null,
            refunded_at: null,
            reason: '',
          });
        }
        if (url === '/api/v1/payments/pay-1/receipts') {
          return jsonResponse([
            {
              id: 'rec-9',
              version: 1,
              created_at: '2026-12-01T10:01:00Z',
              payment_id: 'pay-1',
              content_type: 'image/png',
              size: 1024,
              status: 'PENDING_VERIFICATION',
              reason: '',
              verifier_id: null,
              verified_at: null,
              ocr: { amount: 47000, reference: 'UZ-991' },
            },
          ]);
        }
        if (url === '/api/v1/payments/pay-1/approve') {
          const headers = init?.headers as Headers;
          expect(headers.get('X-CSRF-Token')).toBe('csrf-live');
          expect(headers.get('Idempotency-Key')?.length).toBeGreaterThanOrEqual(8);
          const body = JSON.parse(String(init?.body));
          expect(body).toEqual({ version: 1, reason: '', amount: 47000 });
          return jsonResponse({
            id: 'pay-1',
            version: 2,
            created_at: '2026-12-01T10:00:00Z',
            order_id: 'ord-1',
            method: 'CARD_TRANSFER',
            status: 'PAID',
            amount: 47000,
            destination_snapshot: {},
            verifier_id: 'staff-1',
            paid_at: '2026-12-01T10:05:00Z',
            refunded_at: null,
            reason: '',
          });
        }
        if (url === '/api/v1/orders/ord-1/start-preparation') {
          return jsonResponse({
            id: 'ord-1',
            version: 3,
            created_at: '2026-12-01T10:00:00Z',
            number: '1099',
            customer_id: 'c-1',
            branch_id: 'br-1',
            status: 'PREPARING',
            fulfillment: 'DELIVERY',
            address_snapshot: null,
            subtotal: 32000,
            delivery_fee: 15000,
            discount: 0,
            bonus_spent: 0,
            total: 47000,
            notes: '',
            estimated_minutes: 15,
            payment_id: 'pay-1',
            payment_status: 'PAID',
            items: [],
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    const detail = await liveBusinessGateway.order('ord-1', new AbortController().signal);
    expect(detail.number).toBe('1099');
    expect(detail.branchName).toBe('Chilonzor');
    expect(detail.receiptPath).toBe('/api/v1/receipts/rec-9/file');
    expect(detail.geo.latitude).toBe(41.29);
    expect(detail.allowedActions).toEqual(['ACCEPT', 'CANCEL']);

    const approved = await liveBusinessGateway.paymentAction(
      'pay-1',
      'APPROVE',
      { confirmedFundsChecked: true, version: 1 },
      'approve-pay-1',
    );
    expect(approved.status).toBe('PAID');

    await liveBusinessGateway.kitchenAction('ord-1', 'START', 2, 'kitchen-start-1');
  });
});
