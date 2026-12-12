import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearCsrfToken,
  ensureCsrfToken,
  getCsrfScope,
  getCsrfToken,
  setCsrfToken,
} from '../lib/csrf';
import { apiRequest, clearRequestState, setSessionExpiryHandler } from '../lib/http';
import { formatDate } from '../lib/format';
import { AuthProvider } from '../features/auth/AuthProvider';
import { useAuth } from '../features/auth/authContext';
import { liveAuthGateway } from '../features/auth/liveAuthGateway';
import type { AuthGateway, Session } from '../features/auth/model';
import { ProfilePage } from '../features/auth/ProfilePage';
import { BusinessProvider } from '../features/business/BusinessProvider';
import { businessGateway, type BusinessGateway, type Employee, type OrderDetail } from '../features/business/model';
import { BranchesPage } from '../features/business/BranchesPage';
import { EmployeesPage } from '../features/business/EmployeesPage';
import { AddonsPage } from '../features/business/AddonsPage';
import { OrderDetailPage } from '../features/business/OrderDetailPage';
import { ImageUpload } from '../components/Media';
import { Notifications } from '../components/Notifications';
import { createQueryClient } from '../lib/query';

function AuthGate({ children }: { children: ReactNode }) {
  const { loading } = useAuth();
  return loading ? null : <>{children}</>;
}

function renderWithAuth(
  ui: ReactNode,
  authGateway: AuthGateway,
  businessOverrides: Partial<BusinessGateway> = {},
  initialEntry = '/',
  gate = true,
) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false }, mutations: { retry: false } });
  const biz: BusinessGateway = {
    ...businessGateway,
    available: true,
    branches: async () => [],
    categories: async () => [],
    addons: async () => [],
    ...businessOverrides,
  };
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider gateway={authGateway}>
        <BusinessProvider gateway={biz}>
          <Notifications>
            <MemoryRouter initialEntries={[initialEntry]}>
              {gate ? <AuthGate>{ui}</AuthGate> : ui}
            </MemoryRouter>
          </Notifications>
        </BusinessProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('Production bugfixes: CSRF lifecycle, auth races, validation, media fallback', () => {
  beforeEach(() => {
    clearCsrfToken();
    clearRequestState();
    setSessionExpiryHandler(undefined);
    vi.restoreAllMocks();
  });

  it('keeps anonymous and authenticated CSRF scopes separate and deduplicates concurrent refreshes', async () => {
    let csrfCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === '/api/v1/auth/csrf') {
          csrfCalls += 1;
          await new Promise(resolve => setTimeout(resolve, 10));
          return Response.json({ csrf_token: `session-csrf-${csrfCalls}` });
        }
        return Response.json({}, { status: 404 });
      }),
    );

    // An anonymous login token must NEVER be reused for authenticated mutations.
    setCsrfToken('anon-prelogin-token', 'anonymous');
    expect(getCsrfScope()).toBe('anonymous');

    const [t1, t2] = await Promise.all([
      ensureCsrfToken(undefined, 'authenticated'),
      ensureCsrfToken(undefined, 'authenticated'),
    ]);
    expect(csrfCalls).toBe(1);
    expect(t1).toBe('session-csrf-1');
    expect(t2).toBe('session-csrf-1');
    expect(getCsrfScope()).toBe('authenticated');

    // Aborting one caller signal (StrictMode unmount) must not abort the sibling caller.
    clearCsrfToken();
    const ac1 = new AbortController();
    const ac2 = new AbortController();
    const p1 = ensureCsrfToken(ac1.signal, 'authenticated');
    const p2 = ensureCsrfToken(ac2.signal, 'authenticated');
    ac1.abort();
    await expect(p1).rejects.toThrow(/Aborted/i);
    await expect(p2).resolves.toBe('session-csrf-2');
    expect(csrfCalls).toBe(2);
  });

  it('clears stale CSRF token on 403 CSRF_INVALID without auto-retrying mutations, and preserves token on RBAC 403', async () => {
    setCsrfToken('stale-csrf', 'authenticated');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { code: 'CSRF_INVALID', message: 'Xavfsizlik tokeni noto‘g‘ri', details: {} },
          { status: 403 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/api/v1/branches', {
        method: 'POST',
        csrfToken: 'stale-csrf',
        logicalOperation: 'branch:create:test',
        body: { name: 'X' },
        decode: v => v,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'CSRF_INVALID' });

    // Non-idempotent mutation must NOT auto-retry, and stale CSRF must be purged.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getCsrfToken()).toBeUndefined();

    // RBAC FORBIDDEN must keep the valid session CSRF intact.
    setCsrfToken('valid-csrf', 'authenticated');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        Response.json({ code: 'FORBIDDEN', message: "Ruxsat yo'q", details: {} }, { status: 403 }),
      ),
    );
    await expect(
      apiRequest('/api/v1/employees', {
        method: 'POST',
        csrfToken: 'valid-csrf',
        logicalOperation: 'emp:create:test',
        body: {},
        decode: v => v,
      }),
    ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    expect(getCsrfToken()).toBe('valid-csrf');
  });

  it('purges pre-login anonymous CSRF after failed login and prevents late /auth/me 401 from wiping active login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/v1/auth/csrf') return Response.json({ csrf_token: 'login-csrf-1' });
        if (url === '/api/v1/auth/login') {
          return Response.json(
            { code: 'INVALID_CREDENTIALS', message: 'Login yoki parol noto‘g‘ri', details: {} },
            { status: 401 },
          );
        }
        return Response.json({}, { status: 404 });
      }),
    );

    await expect(
      liveAuthGateway.login({ identifier: 'admin', password: 'wrong' }),
    ).rejects.toMatchObject({ status: 401 });
    expect(getCsrfToken()).toBeUndefined();

    let resolveRestore!: (val: Session | null) => void;
    const expiredSpy = vi.fn();
    setSessionExpiryHandler(expiredSpy);
    const slowRestoreGateway: AuthGateway = {
      available: true,
      restore: () => new Promise(resolve => { resolveRestore = resolve; }),
      login: async () => ({
        id: 'staff-1',
        displayName: 'Admin',
        username: 'admin',
        role: 'ADMIN',
        branchId: null,
        branchName: null,
      }),
      logout: async () => undefined,
      changePassword: async () => undefined,
    };

    function Probe() {
      const { session, login } = useAuth();
      return (
        <div>
          <span data-testid="user">{session?.username ?? 'none'}</span>
          <button type="button" onClick={() => void login({ identifier: 'a', password: 'b' })}>
            Go
          </button>
        </div>
      );
    }

    renderWithAuth(<Probe />, slowRestoreGateway, {}, '/', false);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('admin'));

    // Late initial restore resolving null must NOT clear the active logged-in session.
    await act(async () => {
      resolveRestore(null);
    });
    expect(screen.getByTestId('user')).toHaveTextContent('admin');
  });

  it('omits minimum order controls, normalizes en-dash hours, and hides fake branch toggles', async () => {
    const saveBranch = vi.fn(async input => ({
      ...input,
      id: 'br-new',
      archived: false,
      employeeNames: [],
      version: 1,
    }));
    const staffAuth: AuthGateway = {
      available: true,
      restore: async () => ({
        id: 'a-1',
        displayName: 'Admin',
        username: 'admin',
        role: 'ADMIN',
        branchId: null,
        branchName: null,
      }),
      login: async () => { throw new Error('unused'); },
      logout: async () => undefined,
      changePassword: async () => undefined,
    };

    renderWithAuth(<BranchesPage />, staffAuth, { saveBranch });
    fireEvent.click(await screen.findByRole('button', { name: 'Yangi filial' }));
    const dialog = screen.getByRole('dialog');

    expect(within(dialog).queryByLabelText(/Yetkazib berish mavjud/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Olib ketish mavjud/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/minimal buyurtma/i)).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText('Filial nomi'), {
      target: { value: 'COFFEEUP — Asosiy filial' },
    });
    fireEvent.change(within(dialog).getByLabelText('Telefon raqam'), {
      target: { value: '+998990824411' },
    });
    fireEvent.change(within(dialog).getByLabelText('Manzil'), {
      target: { value: 'Qashqadaryo, Yakkabog‘' },
    });
    fireEvent.change(within(dialog).getByLabelText('Kenglik (Latitude)'), {
      target: { value: '39.032101' },
    });
    fireEvent.change(within(dialog).getByLabelText('Uzunlik (Longitude)'), {
      target: { value: '66.571714' },
    });
    fireEvent.change(within(dialog).getByLabelText('Ish vaqti'), {
      target: { value: '08:00–23:00' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Saqlash' }));

    await waitFor(() => expect(saveBranch).toHaveBeenCalledTimes(1));
    expect(saveBranch.mock.calls[0]?.[0]).toMatchObject({
      name: 'COFFEEUP — Asosiy filial',
      phone: '+998990824411',
      latitude: 39.032101,
      longitude: 66.571714,
      openingHours: '08:00 - 23:00',
      deliveryFee: 0,
    });
  });

  it('handles ImageUpload 404 fallback, formats dates without CLDR M12, and enforces 12-char passwords', async () => {
    expect(formatDate('2026-12-01T04:15:00Z')).toBe('01.12.2026 09:15');

    const imgUi = render(<ImageUpload label="Mahsulot rasmi" initialPreview="/api/v1/products/x/image" onChange={() => undefined} />);
    const img = screen.getByAltText('Tanlangan rasm');
    fireEvent.error(img);
    expect(screen.getByText(/Serverda rasm topilmadi/i)).toBeInTheDocument();
    imgUi.unmount();

    const staffAuth: AuthGateway = {
      available: true,
      restore: async () => ({
        id: 'a-1',
        displayName: 'Admin',
        username: 'admin',
        role: 'ADMIN',
        branchId: null,
        branchName: null,
      }),
      login: async () => { throw new Error('unused'); },
      logout: async () => undefined,
      changePassword: async () => undefined,
    };

    const profileUi = renderWithAuth(<ProfilePage />, staffAuth);
    fireEvent.change(await screen.findByLabelText('Joriy parol'), { target: { value: 'OldPass123456' } });
    fireEvent.change(screen.getByLabelText('Yangi parol'), { target: { value: 'short999' } });
    fireEvent.change(screen.getByLabelText('Yangi parolni tasdiqlang'), { target: { value: 'short999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Parolni yangilash' }));
    expect(await screen.findByText(/kamida 12 ta belgidan/i)).toBeInTheDocument();
    profileUi.unmount();
  });

  it('hides fake/unsupported controls on EmployeesPage, AddonsPage, and OrderDetailPage', async () => {
    const staffAuth: AuthGateway = {
      available: true,
      restore: async () => ({
        id: 'a-1',
        displayName: 'Admin',
        username: 'admin',
        role: 'ADMIN',
        branchId: null,
        branchName: null,
      }),
      login: async () => { throw new Error('unused'); },
      logout: async () => undefined,
      changePassword: async () => undefined,
    };

    const employees: Employee[] = [
      {
        id: 'emp-off',
        fullName: 'Nozim',
        username: 'nozim',
        phone: '+998901112233',
        role: 'OPERATOR',
        branchId: 'br-1',
        branchName: 'Asosiy',
        active: false,
        createdAt: '2026-12-01T05:00:00Z',
        version: 1,
      },
    ];
    const empUi = renderWithAuth(<EmployeesPage />, staffAuth, {
      employees: async () => employees,
      branches: async () => [
        {
          id: 'br-1',
          name: 'Asosiy',
          address: 'Toshkent',
          phone: '+998990824411',
          latitude: 41.3,
          longitude: 69.2,
          openingHours: '08:00 - 23:00',
          active: true,
          archived: false,
          deliveryEnabled: true,
          pickupEnabled: true,
          deliveryFee: 0,
          employeeNames: [],
          version: 1,
        },
      ],
    });
    expect((await screen.findAllByText('Nozim', {}, { timeout: 3000 })).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Faollashtirish' })).not.toBeInTheDocument();
    empUi.unmount();

    const addonUi = renderWithAuth(<AddonsPage />, staffAuth, { addons: async () => [] });
    fireEvent.click(await screen.findByRole('button', { name: /Yangi qo'shimcha/i }));
    const addonDialog = screen.getByRole('dialog');
    expect(within(addonDialog).queryByRole('option', { name: /Shakar/i })).not.toBeInTheDocument();
    addonUi.unmount();

    const sampleOrder: OrderDetail = {
      id: 'ord-1',
      number: '101',
      customerName: 'Dilnoza',
      customerPhone: '+998901234567',
      branchId: 'br-1',
      branchName: 'Asosiy',
      status: 'NEW',
      paymentStatus: 'UNPAID',
      paymentMethod: 'CASH',
      subtotal: 25000,
      orderSurcharge: 10000,
      deliveryFee: 0,
      discountAmount: 0,
      bonusUsed: 0,
      total: 35000,
      createdAt: '2026-12-01T05:00:00Z',
      fulfillment: 'DELIVERY',
      customerId: 'c-1',
      prepMinutes: 10,
      instructions: 'Eshik yonida',
      lines: [],
      timeline: [],
      geo: {
        fulfillment: 'DELIVERY',
        address: 'Toshkent',
        latitude: 41.3,
        longitude: 69.2,
        landmark: null,
        entrance: null,
        apartment: null,
        deliveryInstructions: null,
        branchName: 'Asosiy',
        customerPhone: '+998901234567',
      },
      paymentId: 'p-1',
      receiptPath: null,
      allowedActions: ['ACCEPT', 'CANCEL'],
      canEdit: true,
      version: 1,
    };
    renderWithAuth(
      <Routes>
        <Route path="/buyurtmalar/:id" element={<OrderDetailPage />} />
      </Routes>,
      staffAuth,
      { order: async () => sampleOrder },
      '/buyurtmalar/ord-1',
    );
    fireEvent.click(await screen.findByRole('button', { name: /Izohni tahrirlash/i }));
    const orderDialog = screen.getByRole('dialog');
    expect(within(orderDialog).queryByLabelText('Filial')).not.toBeInTheDocument();
    expect(within(orderDialog).queryByLabelText('Manzil')).not.toBeInTheDocument();
    expect(within(orderDialog).getByLabelText('Buyurtma izohi')).toBeInTheDocument();
  });
});
