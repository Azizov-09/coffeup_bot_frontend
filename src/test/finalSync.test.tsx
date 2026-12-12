import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthProvider';
import { useAuth } from '../features/auth/authContext';
import { IntegrationUnavailable, type AuthGateway, type Session, type StaffRole } from '../features/auth/model';
import { ProfilePage } from '../features/auth/ProfilePage';
import { BusinessProvider } from '../features/business/BusinessProvider';
import { BranchesPage } from '../features/business/BranchesPage';
import { OrderDetailPage } from '../features/business/OrderDetailPage';
import { OrdersPage } from '../features/business/OrdersPage';
import { PaymentsPage } from '../features/business/PaymentsPage';
import { ProductsPage } from '../features/business/ProductsPage';
import { ReportsPage } from '../features/business/ReportsPage';
import { SettingsPage } from '../features/business/SettingsPage';
import {
  businessGateway,
  type Branch,
  type BusinessGateway,
  type OrderDetail,
  type PaymentRecord,
  type Product,
  type ReportsData,
} from '../features/business/model';
import { ImagePreview } from '../components/Media';
import { Notifications } from '../components/Notifications';
import { formatMoney } from '../lib/format';
import { ApiError } from '../lib/http';
import { createQueryClient } from '../lib/query';

function makeAuthGateway(role: StaffRole, sessionOverrides?: Partial<Session>): AuthGateway {
  const session: Session = {
    id: 'staff-1',
    displayName: 'Test Staff',
    username: 'staff_user',
    role,
    branchId: 'br-1',
    branchName: 'COFFEEUP · Toshkent',
    ...sessionOverrides,
  };
  return {
    available: true,
    restore: async () => session,
    login: async () => session,
    logout: async () => undefined,
    changePassword: async () => {
      throw new IntegrationUnavailable();
    },
  };
}

function makeBusinessGateway(overrides: Partial<BusinessGateway>): BusinessGateway {
  return {
    ...businessGateway,
    available: true,
    branches: async () => [],
    categories: async () => [],
    addons: async () => [],
    ...overrides,
  };
}

function AuthGate({ children }: { children: ReactNode }) {
  const { loading } = useAuth();
  return loading ? null : <>{children}</>;
}

function renderWithProviders(
  ui: ReactNode,
  {
    role = 'ADMIN',
    sessionOverrides,
    business,
    initialEntry = '/',
  }: {
    role?: StaffRole;
    sessionOverrides?: Partial<Session>;
    business?: Partial<BusinessGateway>;
    initialEntry?: string;
  } = {},
) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false }, mutations: { retry: false } });
  const authGateway = makeAuthGateway(role, sessionOverrides);
  const bizGateway = makeBusinessGateway(business ?? {});
  return {
    ...render(
      <QueryClientProvider client={client}>
        <AuthProvider gateway={authGateway}>
          <BusinessProvider gateway={bizGateway}>
            <Notifications>
              <MemoryRouter initialEntries={[initialEntry]}>
                <AuthGate>{ui}</AuthGate>
              </MemoryRouter>
            </Notifications>
          </BusinessProvider>
        </AuthProvider>
      </QueryClientProvider>,
    ),
    client,
  };
}

const sampleProduct = (overrides: Partial<Product>): Product => ({
  id: 'p-1',
  name: 'Ice Latte',
  description: 'Sovuq sutli qahva',
  categoryId: 'cat-1',
  categoryName: 'Muzdek kofelar',
  imageUrl: null,
  active: true,
  archived: false,
  hotAvailable: false,
  coldAvailable: true,
  variants: [{ size: 'M', enabled: true, price: 28000 }],
  sugarLevels: ['0', '1', '2'],
  addonIds: [],
  branchIds: [],
  version: 1,
  ...overrides,
});

const sampleOrder = (overrides: Partial<OrderDetail>): OrderDetail => ({
  id: 'ord-1',
  number: '2050',
  customerName: 'Dilnoza',
  customerPhone: '+998901234567',
  branchId: 'br-1',
  branchName: 'COFFEEUP · Toshkent',
  status: 'NEW',
  paymentStatus: 'PENDING_VERIFICATION',
  paymentMethod: 'CARD_TRANSFER',
  subtotal: 28000,
  orderSurcharge: 10000,
  deliveryFee: 0,
  discountAmount: 0,
  bonusUsed: 0,
  total: 38000,
  createdAt: '2026-12-02T10:00:00Z',
  fulfillment: 'DELIVERY',
  customerId: 'c-1',
  prepMinutes: 15,
  instructions: null,
  lines: [
    {
      name: 'Ice Latte',
      quantity: 1,
      size: 'M',
      temperature: 'COLD',
      sugar: '1',
      additions: [],
      instructions: null,
      unitPrice: 28000,
      lineTotal: 28000,
    },
  ],
  timeline: [{ status: 'NEW', at: '2026-12-02T10:00:00Z', actorName: 'Tizim', note: null }],
  geo: {
    fulfillment: 'DELIVERY',
    address: 'Toshkent shahri',
    latitude: 41.3,
    longitude: 69.2,
    landmark: null,
    entrance: null,
    apartment: null,
    deliveryInstructions: null,
    branchName: 'COFFEEUP · Toshkent',
    customerPhone: '+998901234567',
  },
  paymentId: 'pay-1',
  receiptPath: null,
  allowedActions: ['ACCEPT', 'CANCEL'],
  canEdit: true,
  version: 1,
  ...overrides,
});

describe('Final backend sync features', () => {
  it('falls back gracefully when a product image URL fails to load', () => {
    render(<ImagePreview src="https://example.invalid/missing.png" alt="Ice Latte" />);
    const img = screen.getByRole('img', { name: 'Ice Latte' });
    fireEvent.error(img);
    expect(screen.queryByRole('img', { name: 'Ice Latte' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Ice Latte')).toHaveClass('preview-placeholder');
  });

  it('shows draft unconfirmed prices without displaying 0 and allows activating confirmed products', async () => {
    const saveProduct = vi.fn(async input =>
      sampleProduct({ id: input.id ?? 'p-2', name: input.name, active: true, version: 2 }),
    );
    const items: Product[] = [
      sampleProduct({ id: 'p-live', name: 'Ice Latte', active: true }),
      sampleProduct({
        id: 'p-inactive',
        name: 'Mocha',
        categoryName: 'Klassik kofelar',
        active: false,
        archived: true,
        variants: [{ size: 'M', enabled: true, price: 32000 }],
      }),
      sampleProduct({
        id: 'p-draft',
        name: 'Kuzgi Maxsus',
        active: false,
        archived: true,
        variants: [{ size: 'S', enabled: true, price: 0 }],
      }),
    ];

    renderWithProviders(<ProductsPage />, {
      business: {
        products: async () => items,
        categories: async () => [
          {
            id: 'cat-1',
            name: 'Muzdek kofelar',
            sortOrder: 1,
            active: true,
            archived: false,
            productCount: 3,
            version: 1,
          },
        ],
        saveProduct,
      },
    });

    expect((await screen.findAllByText('Ice Latte')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Narx tasdiqlanmagan/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Qoralama').length).toBeGreaterThan(0);
    expect(screen.queryByText(formatMoney(0))).not.toBeInTheDocument();

    const activateButtons = screen.getAllByRole('button', { name: 'Faollashtirish' });
    expect(activateButtons.length).toBeGreaterThan(0);
    fireEvent.click(activateButtons[0]!);

    await waitFor(() => {
      expect(saveProduct).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'p-inactive', active: true }),
        'product:activate:p-inactive',
      );
    });
  });

  it('displays single per-order surcharge and BEPUL delivery on new orders while hiding /tolovlar for WAITER', async () => {
    const multiItemOrder = sampleOrder({
      id: 'ord-multi',
      number: '2055',
      subtotal: 84000,
      orderSurcharge: 10000,
      deliveryFee: 0,
      discountAmount: 4000,
      bonusUsed: 0,
      total: 90000,
      lines: [
        {
          name: 'Ice Latte',
          quantity: 3,
          size: 'M',
          temperature: 'COLD',
          sugar: '1',
          additions: [],
          instructions: null,
          unitPrice: 28000,
          lineTotal: 84000,
        },
      ],
    });

    renderWithProviders(
      <Routes>
        <Route path="/buyurtmalar/:id" element={<OrderDetailPage />} />
      </Routes>,
      {
        role: 'WAITER',
        initialEntry: '/buyurtmalar/ord-multi',
        business: {
          order: async () => multiItemOrder,
        },
      },
    );

    expect(await screen.findByRole('heading', { name: 'Buyurtma #2055' })).toBeInTheDocument();
    expect(screen.getByText('Mahsulotlar summasi')).toBeInTheDocument();
    expect(screen.getAllByText(/84\s*000/).length).toBeGreaterThan(0);
    expect(screen.getByText('Buyurtma ustamasi')).toBeInTheDocument();
    expect(screen.getByText(/10\s*000/)).toBeInTheDocument();
    expect(screen.getAllByText('Yetkazib berish').length).toBeGreaterThan(0);
    expect(screen.getByText('BEPUL')).toBeInTheDocument();
    expect(screen.getByText("Jami to'lov")).toBeInTheDocument();
    expect(screen.getByText(/90\s*000/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /To'lovlar bo'limi/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tahrirlash \/ Filial/ })).not.toBeInTheDocument();
  });

  it('preserves historical orders without inventing a surcharge and keeps historical delivery fees', async () => {
    const historicalOrder = sampleOrder({
      id: 'ord-old',
      number: '1001',
      status: 'COMPLETED',
      paymentStatus: 'PAID',
      subtotal: 32000,
      orderSurcharge: 0,
      deliveryFee: 15000,
      discountAmount: 0,
      bonusUsed: 0,
      total: 47000,
    });

    renderWithProviders(
      <Routes>
        <Route path="/buyurtmalar/:id" element={<OrderDetailPage />} />
      </Routes>,
      {
        role: 'ADMIN',
        initialEntry: '/buyurtmalar/ord-old',
        business: {
          order: async () => historicalOrder,
        },
      },
    );

    expect(await screen.findByRole('heading', { name: 'Buyurtma #1001' })).toBeInTheDocument();
    expect(screen.queryByText('Buyurtma ustamasi')).not.toBeInTheDocument();
    expect(screen.getByText(/15\s*000/)).toBeInTheDocument();
    expect(screen.getByText(/47\s*000/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /To'lovlar bo'limi/ })).toBeInTheDocument();
  });

  it('renders BEPUL for free delivery on branch cards', async () => {
    const branches: Branch[] = [
      {
        id: 'br-1',
        name: 'COFFEEUP · Toshkent',
        address: 'Amir Temur 10',
        phone: '+998901234567',
        latitude: 41.31,
        longitude: 69.28,
        openingHours: '08:00 - 23:00',
        active: true,
        archived: false,
        deliveryEnabled: true,
        pickupEnabled: true,
        deliveryFee: 0,
        employeeNames: [],
        version: 1,
      },
    ];

    renderWithProviders(<BranchesPage />, {
      business: {
        branches: async () => branches,
      },
    });

    expect((await screen.findAllByText(/BEPUL/)).length).toBeGreaterThan(0);
  });

  it('renders manual payment methods and recovers safely on 409 concurrent updates', async () => {
    const payments: PaymentRecord[] = [
      {
        id: 'pay-card',
        orderId: 'ord-1',
        orderNumber: '2050',
        branchId: 'br-1',
        branchName: 'COFFEEUP · Toshkent',
        customerName: 'Dilnoza',
        method: 'CARD_TRANSFER',
        status: 'PENDING_VERIFICATION',
        expectedAmount: 38000,
        submittedAt: '2026-12-02T10:00:00Z',
        receiptPath: null,
        ocrAmount: 38000,
        ocrReference: 'TX-1',
        duplicateReceiptWarning: false,
        amountMismatchWarning: false,
        verifiedByName: null,
        verifiedAt: null,
        rejectionReason: null,
        refundReason: null,
        version: 1,
      },
      {
        id: 'pay-qr',
        orderId: 'ord-2',
        orderNumber: '2051',
        branchId: 'br-1',
        branchName: 'COFFEEUP · Toshkent',
        customerName: 'Aziz',
        method: 'QR_TRANSFER',
        status: 'PAID',
        expectedAmount: 42000,
        submittedAt: '2026-12-02T10:05:00Z',
        receiptPath: null,
        ocrAmount: 42000,
        ocrReference: 'QR-2',
        duplicateReceiptWarning: false,
        amountMismatchWarning: false,
        verifiedByName: 'Admin',
        verifiedAt: '2026-12-02T10:06:00Z',
        rejectionReason: null,
        refundReason: null,
        version: 2,
      },
      {
        id: 'pay-cash',
        orderId: 'ord-3',
        orderNumber: '2052',
        branchId: 'br-1',
        branchName: 'COFFEEUP · Toshkent',
        customerName: 'Karim',
        method: 'CASH',
        status: 'UNPAID',
        expectedAmount: 30000,
        submittedAt: '2026-12-02T10:10:00Z',
        receiptPath: null,
        ocrAmount: null,
        ocrReference: null,
        duplicateReceiptWarning: false,
        amountMismatchWarning: false,
        verifiedByName: null,
        verifiedAt: null,
        rejectionReason: null,
        refundReason: null,
        version: 1,
      },
    ];

    const listSpy = vi.fn(async () => ({ items: payments, page: 1, pages: 1, total: 3 }));
    const actionSpy = vi.fn(async () => {
      throw new ApiError(409, "To'lov boshqa administrator tomonidan yangilangan.");
    });

    renderWithProviders(<PaymentsPage />, {
      business: {
        payments: listSpy,
        paymentAction: actionSpy,
      },
    });

    expect((await screen.findAllByText('#2050')).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Kartaga o'tkazma").length).toBeGreaterThan(0);
    expect(screen.getAllByText("QR orqali o'tkazma").length).toBeGreaterThan(0);
    expect(screen.getAllByText('Naqd pul').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/38\s*000/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: 'Tasdiqlash' })[0]!);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(dialog.querySelector('input[type="checkbox"]')!);
    fireEvent.click(screen.getByRole('button', { name: "To'lovni tasdiqlash" }));

    await waitFor(() => {
      expect(actionSpy).toHaveBeenCalledTimes(1);
      expect(listSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('displays backend surcharge totals and daily/weekly/monthly revenue in ReportsPage', async () => {
    const report: ReportsData = {
      dailyRevenue: 94000,
      weeklyRevenue: 280000,
      monthlyRevenue: 540000,
      totalOrders: 12,
      completedOrders: 10,
      cancelledOrders: 1,
      averageOrderValue: 54000,
      pendingPaymentsCount: 1,
      pendingPaymentsAmount: 28000,
      refundTotal: 0,
      orderSurchargeTotal: 120000,
      discountTotal: 15000,
      bonusUsedTotal: 5000,
      revenueSeries: [],
      bestsellers: [],
      paymentBreakdown: [],
      branchPerformance: [],
    };

    renderWithProviders(<ReportsPage />, {
      business: {
        reports: async () => report,
      },
    });

    expect(await screen.findByText('Kunlik tushum')).toBeInTheDocument();
    expect(screen.getByText(/94\s*000/)).toBeInTheDocument();
    expect(screen.getByText(/280\s*000/)).toBeInTheDocument();
    expect(screen.getByText(/540\s*000/)).toBeInTheDocument();
    expect(screen.getByText('Buyurtma ustamasi')).toBeInTheDocument();
    expect(screen.getByText(/120\s*000/)).toBeInTheDocument();
  });

  it('displays actual Telegram linking status without hardcoding an administrator handle', async () => {
    const first = renderWithProviders(<ProfilePage />, {
      sessionOverrides: {
        telegramLinked: false,
        telegramUsername: null,
      },
    });
    expect(await screen.findByText('Telegram integratsiyasi')).toBeInTheDocument();
    expect(screen.getAllByText('Telegram ulanmagan').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('@ibragimov_kh')).not.toBeInTheDocument();
    first.unmount();

    renderWithProviders(<ProfilePage />, {
      sessionOverrides: {
        telegramLinked: true,
        telegramUsername: '@verified_owner',
      },
    });

    expect((await screen.findAllByText('Telegram ulangan')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('@verified_owner')).toBeInTheDocument();
  });

  it('removes delivery pricing and minimum-order inputs from BranchesPage and SettingsPage', async () => {
    const branchUi = renderWithProviders(<BranchesPage />);
    expect(await screen.findByRole('heading', { name: 'Filiallar' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yangi filial' }));
    expect(screen.queryByLabelText(/Yetkazib berish narxi/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/minimal buyurtma/i)).not.toBeInTheDocument();
    expect(screen.getByText(/BEPUL \(0 UZS\)/)).toBeInTheDocument();
    branchUi.unmount();

    const settingsUi = renderWithProviders(<SettingsPage />, {
      business: {
        businessSettings: async () => ({
          businessName: 'COFFEEUP.UZ',
          brandTagline: 'Har kuni',
          supportPhone: '+998901234567',
          supportEmail: 'info@coffeeup.uz',
          address: 'Toshkent',
          deliveryEnabled: true,
          defaultDeliveryFee: 0,
          prepTimeMinutes: 10,
          version: 1,
        }),
      },
    });
    expect(await screen.findByLabelText('Tayyorlash vaqti (daq)')).toBeInTheDocument();
    expect(screen.queryByLabelText(/minimal buyurtma/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Standart yetkazish narxi/i)).not.toBeInTheDocument();
    expect(settingsUi.container.textContent).toContain('BEPUL (0 UZS)');
    settingsUi.unmount();
  });

  it('excludes archived and draft products from manual order creation and matches cold-only temperatures', async () => {
    const catalog: Product[] = [
      {
        id: 'archived-demo',
        name: 'Legacy Demo Coffee',
        description: '',
        categoryId: 'c-1',
        categoryName: 'Kofe',
        imageUrl: null,
        active: false,
        archived: true,
        hotAvailable: true,
        coldAvailable: false,
        variants: [{ size: 'M', enabled: true, price: 22000 }],
        sugarLevels: ['0'],
        addonIds: [],
        branchIds: [],
        version: 1,
      },
      {
        id: 'draft-latte',
        name: 'Draft Latte',
        description: '',
        categoryId: 'c-1',
        categoryName: 'Kofe',
        imageUrl: null,
        active: true,
        archived: false,
        hotAvailable: true,
        coldAvailable: false,
        variants: [],
        sugarLevels: ['0'],
        addonIds: [],
        branchIds: [],
        version: 1,
      },
      {
        id: 'real-iced-latte',
        name: 'Ays latte',
        description: '',
        categoryId: 'c-2',
        categoryName: 'Muzli kofelar',
        imageUrl: null,
        active: true,
        archived: false,
        hotAvailable: false,
        coldAvailable: true,
        variants: [{ size: 'M', enabled: true, price: 25000 }],
        sugarLevels: ['0'],
        addonIds: [],
        branchIds: [],
        version: 1,
      },
    ];

    renderWithProviders(<OrdersPage />, {
      business: {
        products: async () => catalog,
        branches: async () => [],
        orders: async () => ({ items: [], page: 1, pages: 1, total: 0 }),
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: "Qo'lda buyurtma" }));
    expect(await screen.findByRole('option', { name: 'Ays latte' })).toBeInTheDocument();
    const productSelect = screen.getByLabelText('Mahsulot 1');
    expect(productSelect.textContent).not.toContain('Legacy Demo Coffee');
    expect(productSelect.textContent).not.toContain('Draft Latte');

    fireEvent.change(productSelect, { target: { value: 'real-iced-latte' } });
    const tempSelect = screen.getByLabelText('Harorat 1') as HTMLSelectElement;
    expect(tempSelect.value).toBe('COLD');
  });

  it('displays, validates (+998), and saves business contact phone for ADMIN only on SettingsPage', async () => {
    const saveMock = vi.fn(async input => ({
      ...input,
      version: input.version + 1,
    }));

    const adminUi = renderWithProviders(<SettingsPage />, {
      role: 'ADMIN',
      business: {
        businessSettings: async () => ({
          businessName: 'COFFEEUP.UZ',
          brandTagline: 'Har kuni',
          supportPhone: '+998990824411',
          contactPhoneAvailable: true,
          supportEmail: 'info@coffeeup.uz',
          address: 'Toshkent',
          deliveryEnabled: true,
          defaultDeliveryFee: 0,
          prepTimeMinutes: 10,
          version: 1,
        }),
        saveBusinessSettings: saveMock,
      },
    });

    expect(await screen.findByRole('heading', { name: "Aloqa ma'lumotlari" })).toBeInTheDocument();
    const phoneLink = screen.getByRole('link', { name: '+998 (99) 082-44-11' });
    expect(phoneLink).toHaveAttribute('href', 'tel:+998990824411');

    const input = screen.getByLabelText("Qo'llab-quvvatlash telefoni (+998)") as HTMLInputElement;
    const saveButton = screen.getByRole('button', { name: 'Aloqa raqamini saqlash' });

    fireEvent.change(input, { target: { value: '+79001234567' } });
    fireEvent.click(saveButton);
    expect(
      (await screen.findAllByText(/To'g'ri O'zbekiston telefon raqamini kiriting/)).length,
    ).toBeGreaterThanOrEqual(1);
    expect(saveMock).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '+998 (90) 555-22-11' } });
    fireEvent.click(saveButton);

    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(1));
    expect(saveMock.mock.calls[0]?.[0]).toMatchObject({
      supportPhone: '+998905552211',
      version: 1,
    });
    expect(
      await screen.findByText(/Aloqa ma'lumotlari saqlandi va Telegram bot bilan sinxronlashtirildi/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+998 (90) 555-22-11' })).toHaveAttribute(
      'href',
      'tel:+998905552211',
    );
    adminUi.unmount();

    const operatorUi = renderWithProviders(<SettingsPage />, {
      role: 'OPERATOR',
      business: {
        businessSettings: async () => ({
          businessName: 'COFFEEUP.UZ',
          brandTagline: 'Har kuni',
          supportPhone: '+998990824411',
          contactPhoneAvailable: true,
          supportEmail: 'info@coffeeup.uz',
          address: 'Toshkent',
          deliveryEnabled: true,
          defaultDeliveryFee: 0,
          prepTimeMinutes: 10,
          version: 2,
        }),
      },
    });
    expect(await screen.findByRole('heading', { name: "Aloqa ma'lumotlari" })).toBeInTheDocument();
    expect(screen.getByLabelText("Qo'llab-quvvatlash telefoni (+998)")).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Aloqa raqamini saqlash' })).toBeDisabled();
    expect(screen.getByText(/faqat administrator tahrirlashi mumkin/i)).toBeInTheDocument();
    operatorUi.unmount();

    const pendingUi = renderWithProviders(<SettingsPage />, {
      role: 'ADMIN',
      business: {
        businessSettings: async () => ({
          businessName: 'COFFEEUP.UZ',
          brandTagline: 'Har kuni',
          supportPhone: '',
          contactPhoneAvailable: false,
          supportEmail: 'info@coffeeup.uz',
          address: 'Toshkent',
          deliveryEnabled: true,
          defaultDeliveryFee: 0,
          prepTimeMinutes: 10,
          version: 1,
        }),
      },
    });
    expect(await screen.findByText('Shartnoma kutilmoqda')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /\+998/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aloqa raqamini saqlash' })).toBeDisabled();
    pendingUi.unmount();
  });
});
