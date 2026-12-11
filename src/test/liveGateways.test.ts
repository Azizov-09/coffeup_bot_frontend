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

describe('Live OpenAPI v1.1.0 Gateway Adapters', () => {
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
            telegram_linked: false,
            telegram_username: null,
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
            telegram_linked: false,
            telegram_username: null,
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
    expect(session.telegramLinked).toBe(false);
    expect(session.telegramUsername).toBeNull();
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

  it('supports WAITER login, Telegram metadata, product active PATCH, surcharge mapping, and Tashkent reports', async () => {
    const patchBodies: unknown[] = [];
    const seenUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        seenUrls.push(url);
        if (url === '/api/v1/auth/csrf') return jsonResponse({ csrf_token: 'csrf-v110' });
        if (url === '/api/v1/auth/login') {
          return jsonResponse({
            id: 'u-waiter',
            version: 1,
            created_at: '2026-12-02T10:00:00Z',
            name: 'Waiter Staff',
            phone: '+998909998877',
            login: 'waiter',
            role: 'WAITER',
            active: true,
            telegram_linked: true,
            telegram_username: '@waiter_verified',
          });
        }
        if (url.startsWith('/api/v1/branches')) {
          return jsonResponse({
            items: [
              {
                id: 'br-1',
                version: 1,
                created_at: '2026-12-01T08:00:00Z',
                name: 'COFFEEUP · Toshkent',
                address: 'Toshkent',
                latitude: 41.3,
                longitude: 69.2,
                phone: '+998901234567',
                opens_at: '08:00',
                closes_at: '23:00',
                delivery_radius_km: 5,
                delivery_fee: 0,
                minimum_order: 0,
                active: true,
              },
            ],
            total: 1,
            page: 1,
            page_size: 100,
          });
        }
        if (url.startsWith('/api/v1/products/p-1') && init?.method === 'PATCH') {
          patchBodies.push(JSON.parse(String(init.body)));
          return jsonResponse({
            id: 'p-1',
            version: 2,
            created_at: '2026-12-01T08:00:00Z',
            category_id: 'cat-1',
            name: 'Ice Latte',
            description: 'Sovuq latte',
            image_url: null,
            active: true,
            temperatures: ['COLD'],
            sugar_levels: [0, 1],
            flavors: ['Vanil', 'Shokolad'],
            variants: [{ size: 'M', price: 28000 }],
          });
        }
        if (url.startsWith('/api/v1/products')) {
          const isArchived = url.includes('status=archived');
          return jsonResponse({
            items: [
              {
                id: isArchived ? 'p-draft' : 'p-1',
                version: 2,
                created_at: '2026-12-01T08:00:00Z',
                category_id: 'cat-1',
                name: isArchived ? 'Latte Draft' : 'Ice Latte',
                description: isArchived ? '' : 'Sovuq latte',
                image_url: null,
                active: !isArchived,
                temperatures: isArchived ? ['HOT'] : ['COLD'],
                sugar_levels: [0, 1],
                flavors: isArchived ? ['Klassik'] : ['Vanil', 'Shokolad'],
                variants: isArchived ? [] : [{ size: 'M', price: 28000 }],
              },
            ],
            total: 1,
            page: 1,
            page_size: 100,
          });
        }
        if (url.startsWith('/api/v1/categories') || url.startsWith('/api/v1/product-options')) {
          return jsonResponse({ items: [], total: 0, page: 1, page_size: 100 });
        }
        if (url === '/api/v1/orders/ord-surcharge') {
          return jsonResponse({
            id: 'ord-surcharge',
            version: 1,
            created_at: '2026-12-02T10:00:00Z',
            number: '2050',
            customer_id: 'c-1',
            branch_id: 'br-1',
            status: 'NEW',
            fulfillment: 'DELIVERY',
            address_snapshot: { customer_name: 'Aziz' },
            subtotal: 84000,
            order_surcharge: 10000,
            delivery_fee: 0,
            discount: 0,
            bonus_spent: 0,
            total: 94000,
            notes: '',
            estimated_minutes: 15,
            payment_id: null,
            payment_status: 'UNPAID',
            items: [
              {
                id: 'it-1',
                product_id: 'p-1',
                snapshot: { name: 'Ice Latte', size: 'M', temperature: 'COLD', sugar: 1 },
                quantity: 3,
                unit_price: 28000,
              },
            ],
          });
        }
        if (url === '/api/v1/orders/ord-history') {
          return jsonResponse({
            id: 'ord-history',
            version: 1,
            created_at: '2026-11-20T10:00:00Z',
            number: '1001',
            customer_id: 'c-1',
            branch_id: 'br-1',
            status: 'COMPLETED',
            fulfillment: 'DELIVERY',
            address_snapshot: { customer_name: 'Karim' },
            subtotal: 30000,
            delivery_fee: 15000,
            discount: 0,
            bonus_spent: 0,
            total: 45000,
            notes: '',
            estimated_minutes: 15,
            payment_id: null,
            payment_status: 'PAID',
            items: [],
          });
        }
        if (url.startsWith('/api/v1/orders/') && url.endsWith('/history')) {
          return jsonResponse([]);
        }
        if (url.startsWith('/api/v1/dashboard/summary')) {
          return jsonResponse({
            orders: 12,
            collected_revenue: 540000,
            refunded: 0,
            unpaid: 28000,
            order_status_counts: { COMPLETED: 10, CANCELLED: 1 },
          });
        }
        if (url.startsWith('/api/v1/reports/summary')) {
          const parsed = new URL(url, 'http://localhost');
          const dateFrom = parsed.searchParams.get('date_from');
          const dateTo = parsed.searchParams.get('date_to');
          if (!dateFrom && !dateTo) {
            return jsonResponse({
              orders: 12,
              collected_revenue: 540000,
              refunded: 0,
              unpaid: 28000,
              paid_orders: 10,
              average_order_value: 54000,
              active_customers: 8,
              discount_total: 15000,
              bonus_spent_total: 5000,
              order_surcharge_total: 120000,
              order_status_counts: { COMPLETED: 10, CANCELLED: 1 },
              payment_method_revenue: { CASH: 200000, CARD_TRANSFER: 240000, QR_TRANSFER: 100000 },
            });
          }
          if (dateFrom === dateTo) {
            return jsonResponse({ orders: 2, collected_revenue: 94000, refunded: 0, unpaid: 0 });
          }
          return jsonResponse({ orders: 6, collected_revenue: 280000, refunded: 0, unpaid: 0 });
        }
        if (url.startsWith('/api/v1/reports/products')) {
          return jsonResponse([{ key: 'p-1', orders: 4, revenue: 112000, quantity: 7 }]);
        }
        if (url.startsWith('/api/v1/reports/branches')) {
          return jsonResponse([{ key: 'br-1', orders: 12, revenue: 540000 }]);
        }
        if (url.startsWith('/api/v1/reports/revenue')) {
          return jsonResponse([]);
        }
        if (url.startsWith('/api/v1/orders') || url.startsWith('/api/v1/payments')) {
          return jsonResponse({ items: [], total: 0, page: 1, page_size: 1 });
        }
        return jsonResponse({}, 404);
      }),
    );

    const waiter = await liveAuthGateway.login({ identifier: 'waiter', password: 'secret' });
    expect(waiter.role).toBe('WAITER');
    expect(waiter.telegramLinked).toBe(true);
    expect(waiter.telegramUsername).toBe('@waiter_verified');

    const draftProducts = await liveBusinessGateway.products(
      { search: '', categoryId: '', active: 'false', branchId: '' },
      new AbortController().signal,
    );
    expect(draftProducts[0]?.active).toBe(false);
    expect(seenUrls.some(u => u.includes('/api/v1/products') && u.includes('status=archived'))).toBe(
      true,
    );

    const activeProducts = await liveBusinessGateway.products(
      { search: '', categoryId: '', active: 'true', branchId: '' },
      new AbortController().signal,
    );
    expect(activeProducts[0]?.flavors).toEqual(['Vanil', 'Shokolad']);

    const saved = await liveBusinessGateway.saveProduct(
      {
        id: 'p-1',
        version: 1,
        name: 'Ice Latte',
        categoryId: 'cat-1',
        description: 'Sovuq latte',
        hotAvailable: false,
        coldAvailable: true,
        variants: [{ size: 'M', enabled: true, price: 28000 }],
        sugarLevels: ['0', '1'],
        flavors: ['Vanil', 'Shokolad'],
        addonIds: [],
        branchIds: [],
        active: true,
      },
      'activate-p1',
    );
    expect(patchBodies[0]).toMatchObject({
      version: 1,
      active: true,
      flavors: ['Vanil', 'Shokolad'],
    });
    expect(saved.flavors).toEqual(['Vanil', 'Shokolad']);

    const newOrder = await liveBusinessGateway.order(
      'ord-surcharge',
      new AbortController().signal,
    );
    expect(newOrder.orderSurcharge).toBe(10000);
    expect(newOrder.deliveryFee).toBe(0);
    expect(newOrder.total).toBe(94000);

    const histOrder = await liveBusinessGateway.order(
      'ord-history',
      new AbortController().signal,
    );
    expect(histOrder.orderSurcharge).toBeUndefined();
    expect(histOrder.deliveryFee).toBe(15000);
    expect(histOrder.total).toBe(45000);

    const report = await liveBusinessGateway.reports(
      { branch: '', from: '', to: '' },
      new AbortController().signal,
    );
    expect(report.dailyRevenue).toBe(94000);
    expect(report.weeklyRevenue).toBe(280000);
    expect(report.monthlyRevenue).toBe(280000);
    expect(report.averageOrderValue).toBe(54000);
    expect(report.discountTotal).toBe(15000);
    expect(report.bonusUsedTotal).toBe(5000);
    expect(report.orderSurchargeTotal).toBe(120000);
    expect(report.completedOrders).toBe(10);
    expect(report.cancelledOrders).toBe(1);
    expect(report.bestsellers[0]).toMatchObject({ id: 'p-1', quantity: 7, revenue: 112000 });
    expect(report.branchPerformance[0]).toMatchObject({
      branchId: 'br-1',
      branchName: 'COFFEEUP · Toshkent',
    });
    expect(report.paymentBreakdown).toEqual([
      { method: 'CASH', count: 0, amount: 200000 },
      { method: 'CARD_TRANSFER', count: 0, amount: 240000 },
      { method: 'QR_TRANSFER', count: 0, amount: 100000 },
    ]);

    const overview = await liveBusinessGateway.overview(
      { branch: '', from: '', to: '' },
      new AbortController().signal,
    );
    expect(overview.completedOrders).toBe(10);
    expect(overview.activeOrders).toBe(1);
    expect(overview.popularProducts[0]).toEqual({
      id: 'p-1',
      name: 'Ice Latte',
      quantity: 7,
    });
  });

  it('returns dashboard overview cleanly when reports endpoints return 403 for OPERATOR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith('/api/v1/dashboard/summary')) {
          return jsonResponse({
            orders: 6,
            collected_revenue: 180000,
            refunded: 0,
            unpaid: 45000,
            order_status_counts: { COMPLETED: 4, CANCELLED: 0 },
          });
        }
        if (url.startsWith('/api/v1/reports/revenue') || url.startsWith('/api/v1/reports/products')) {
          return jsonResponse({ detail: 'Forbidden' }, 403);
        }
        if (url.startsWith('/api/v1/branches')) {
          return jsonResponse({ items: [], total: 0, page: 1, page_size: 100 });
        }
        if (url.startsWith('/api/v1/orders') || url.startsWith('/api/v1/payments')) {
          return jsonResponse({ items: [], total: 0, page: 1, page_size: 25 });
        }
        return jsonResponse({}, 404);
      }),
    );

    const overview = await liveBusinessGateway.overview(
      { branch: '', from: '', to: '' },
      new AbortController().signal,
    );
    expect(overview.totalOrders).toBe(6);
    expect(overview.activeOrders).toBe(2);
    expect(overview.completedOrders).toBe(4);
    expect(overview.revenueSeries).toEqual([]);
    expect(overview.popularProducts).toEqual([]);
  });

  it('loads, validates, and updates official business contact_phone via /api/v1/settings', async () => {
    let settingsRow: {
      id: string;
      version: number;
      bonus_percent: number;
      referral_reward: number;
      contact_phone?: string;
    } = {
      id: 'global',
      version: 1,
      bonus_percent: 5,
      referral_reward: 10000,
      contact_phone: '+998990824411',
    };
    const patchPayloads: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/v1/auth/csrf') return jsonResponse({ csrf_token: 'csrf-settings' });
        if (url === '/api/v1/settings' && (!init?.method || init.method === 'GET')) {
          return jsonResponse(settingsRow);
        }
        if (url === '/api/v1/settings' && init?.method === 'PATCH') {
          const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
          patchPayloads.push(payload);
          settingsRow = {
            ...settingsRow,
            version: Number(payload.version) + 1,
            bonus_percent: Number(payload.bonus_percent),
            referral_reward: Number(payload.referral_reward),
            ...(typeof payload.contact_phone === 'string'
              ? { contact_phone: payload.contact_phone }
              : {}),
          };
          return jsonResponse(settingsRow);
        }
        if (url.startsWith('/api/v1/bonus-transactions')) {
          return jsonResponse({ items: [], total: 0, page: 1, page_size: 50 });
        }
        return jsonResponse({}, 404);
      }),
    );

    const loaded = await liveBusinessGateway.businessSettings(new AbortController().signal);
    expect(loaded.supportPhone).toBe('+998990824411');
    expect(loaded.contactPhoneAvailable).toBe(true);

    const updated = await liveBusinessGateway.saveBusinessSettings(
      { ...loaded, supportPhone: '+998 (90) 123-45-67' },
      'contact-test-1',
    );
    expect(patchPayloads[0]).toEqual({
      version: 1,
      bonus_percent: 5,
      referral_reward: 10000,
      contact_phone: '+998901234567',
    });
    expect(updated.supportPhone).toBe('+998901234567');
    expect(updated.version).toBe(2);

    await liveBusinessGateway.saveBonusSettings(
      {
        enabled: true,
        earnPercent: 7,
        maxRedeemPercent: 30,
        welcomeBonus: 0,
        version: updated.version,
      },
      'bonus-preserve-contact',
    );
    expect(patchPayloads[1]).not.toHaveProperty('contact_phone');
    expect(settingsRow.contact_phone).toBe('+998901234567');

    // Also gracefully handles pre-migration backends omitting contact_phone
    delete settingsRow.contact_phone;
    const legacy = await liveBusinessGateway.businessSettings(new AbortController().signal);
    expect(legacy.supportPhone).toBe('');
    expect(legacy.contactPhoneAvailable).toBe(false);
    await expect(
      liveBusinessGateway.saveBusinessSettings(
        { ...legacy, supportPhone: '+998901234567' },
        'contact-missing-contract',
      ),
    ).rejects.toThrow(/shartnomasi hali mavjud emas/i);
  });

  it('saves cash and card settings without irrelevant recipient data and reloads them', async () => {
    const rows = [
      {
        id: 'cash-1',
        version: 1,
        created_at: '2026-12-01T10:00:00Z',
        method: 'CASH',
        recipient: '',
        card_number: '',
        qr_url: null,
        active: false,
      },
      {
        id: 'card-1',
        version: 1,
        created_at: '2026-12-01T10:00:00Z',
        method: 'CARD_TRANSFER',
        recipient: '',
        card_number: '',
        qr_url: null,
        active: false,
      },
      {
        id: 'qr-1',
        version: 1,
        created_at: '2026-12-01T10:00:00Z',
        method: 'QR_TRANSFER',
        recipient: '',
        card_number: '',
        qr_url: null,
        active: false,
      },
    ];
    const patches: Array<{ url: string; payload: Record<string, unknown> }> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/v1/auth/csrf') {
          return jsonResponse({ csrf_token: 'csrf-payment-settings' });
        }
        if (url === '/api/v1/payment-settings' && (!init?.method || init.method === 'GET')) {
          return jsonResponse(rows);
        }
        if (url.startsWith('/api/v1/payment-settings/') && init?.method === 'PATCH') {
          const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
          patches.push({ url, payload });
          const row = rows.find(item => url.endsWith(`/${item.id}`));
          if (!row) return jsonResponse({}, 404);
          Object.assign(row, payload, { version: Number(payload.version) + 1 });
          return jsonResponse(row);
        }
        return jsonResponse({}, 404);
      }),
    );

    const saved = await liveBusinessGateway.savePaymentSettings(
      {
        recipientCard: '8600000000000000',
        recipientName: 'Test Card Recipient',
        cashEnabled: true,
        cardTransferEnabled: true,
        qrTransferEnabled: false,
        branchSettings: [],
        version: 1,
      },
      'payment-settings-contract',
    );

    expect(patches).toEqual([
      {
        url: '/api/v1/payment-settings/cash-1',
        payload: { version: 1, active: true },
      },
      {
        url: '/api/v1/payment-settings/card-1',
        payload: {
          version: 1,
          active: true,
          recipient: 'Test Card Recipient',
          card_number: '8600000000000000',
        },
      },
      {
        url: '/api/v1/payment-settings/qr-1',
        payload: { version: 1, active: false },
      },
    ]);
    expect(saved).toMatchObject({
      recipientCard: '8600000000000000',
      recipientName: 'Test Card Recipient',
      cashEnabled: true,
      cardTransferEnabled: true,
      qrTransferEnabled: false,
      qrImageUrl: null,
    });

    const refreshed = await liveBusinessGateway.paymentSettings(
      new AbortController().signal,
    );
    expect(refreshed).toMatchObject({
      recipientCard: '8600000000000000',
      recipientName: 'Test Card Recipient',
      cashEnabled: true,
      cardTransferEnabled: true,
      qrTransferEnabled: false,
    });
  });
});
