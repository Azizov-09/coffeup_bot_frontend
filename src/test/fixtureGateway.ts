import type { AuthGateway, LoginValues, Session } from '../features/auth/model';
import type { BusinessGateway } from '../features/business/model';
import type {
  AuditLogEntry,
  BonusOverview,
  Branch,
  BusinessSettingsData,
  Campaign,
  Category,
  CustomerDetail,
  Employee,
  KitchenOrder,
  OrderDetail,
  PaymentRecord,
  PaymentSettingsData,
  Product,
  ProductAddon,
  PromoCode,
  ReferralOverview,
  ReportsData,
  SupportThreadDetail,
} from '../features/business/types';

export const TEST_SESSIONS: Record<'admin' | 'operator' | 'barista', Session> = {
  admin: {
    id: 'staff-admin-1',
    displayName: 'Aziza Karimova',
    username: 'admin',
    role: 'ADMIN',
    branchId: null,
    branchName: null,
    csrfToken: 'test-csrf-admin',
  },
  operator: {
    id: 'staff-op-1',
    displayName: 'Sardor Alimov',
    username: 'operator',
    role: 'OPERATOR',
    branchId: 'br-chilonzor',
    branchName: 'Chilonzor filiali',
    csrfToken: 'test-csrf-operator',
  },
  barista: {
    id: 'staff-bar-1',
    displayName: 'Dilshod Tursunov',
    username: 'barista',
    role: 'BARISTA',
    branchId: 'br-chilonzor',
    branchName: 'Chilonzor filiali',
    csrfToken: 'test-csrf-barista',
  },
};

export interface FixtureState {
  currentSession: Session | null;
  branches: Branch[];
  categories: Category[];
  addons: ProductAddon[];
  products: Product[];
  orders: OrderDetail[];
  payments: PaymentRecord[];
  employees: Employee[];
  customers: CustomerDetail[];
  promos: PromoCode[];
  bonuses: BonusOverview;
  referrals: ReferralOverview;
  campaigns: Campaign[];
  supportThreads: SupportThreadDetail[];
  businessSettings: BusinessSettingsData;
  paymentSettings: PaymentSettingsData;
  auditLogs: AuditLogEntry[];
}

export function createInitialFixtureState(initialSession: Session | null = null): FixtureState {
  const now = '2026-12-01T09:15:00+05:00';
  const branches: Branch[] = [
    {
      id: 'br-chilonzor',
      name: 'Chilonzor filiali',
      address: 'Toshkent, Chilonzor 9-kvartal, 12-uy',
      phone: '+998901112233',
      latitude: 41.2858,
      longitude: 69.2036,
      openingHours: '08:00 - 23:00',
      active: true,
      archived: false,
      deliveryEnabled: true,
      pickupEnabled: true,
      deliveryFee: 15000,
      minOrderAmount: 30000,
      employeeNames: ['Sardor Alimov', 'Dilshod Tursunov'],
      version: 1,
    },
    {
      id: 'br-amir-temur',
      name: 'Amir Temur filiali',
      address: 'Toshkent, Amir Temur shoh ko‘chasi, 45',
      phone: '+998901112244',
      latitude: 41.3111,
      longitude: 69.2797,
      openingHours: '07:30 - 23:30',
      active: true,
      archived: false,
      deliveryEnabled: true,
      pickupEnabled: true,
      deliveryFee: 12000,
      minOrderAmount: 25000,
      employeeNames: ['Aziza Karimova'],
      version: 1,
    },
  ];

  const categories: Category[] = [
    { id: 'cat-espresso', name: 'Espresso va klassika', sortOrder: 1, active: true, archived: false, productCount: 2, version: 1 },
    { id: 'cat-cold', name: 'Sovuq ichimliklar', sortOrder: 2, active: true, archived: false, productCount: 1, version: 1 },
  ];

  const addons: ProductAddon[] = [
    { id: 'add-vanilla', kind: 'SYRUP', name: 'Vanil siropi', price: 5000, active: true, archived: false, version: 1 },
    { id: 'add-caramel', kind: 'SYRUP', name: 'Karamel siropi', price: 5000, active: true, archived: false, version: 1 },
    { id: 'add-cream', kind: 'TOPPING', name: 'Ko‘pirtirilgan qaymoq', price: 6000, active: true, archived: false, version: 1 },
    { id: 'add-oat', kind: 'INGREDIENT', name: 'Suli suti', price: 8000, active: true, archived: false, version: 1 },
  ];

  const products: Product[] = [
    {
      id: 'prod-latte',
      name: 'Karamel Latte',
      description: 'Yumshoq espresso va ipakdek bug‘langan sut.',
      categoryId: 'cat-espresso',
      categoryName: 'Espresso va klassika',
      imageUrl: null,
      active: true,
      archived: false,
      hotAvailable: true,
      coldAvailable: true,
      variants: [
        { size: 'S', enabled: true, price: 24000 },
        { size: 'M', enabled: true, price: 28000 },
        { size: 'L', enabled: true, price: 32000 },
      ],
      sugarLevels: ['0%', '50%', '100%'],
      addonIds: ['add-caramel', 'add-oat'],
      branchIds: ['br-chilonzor', 'br-amir-temur'],
      version: 1,
    },
    {
      id: 'prod-americano',
      name: 'Americano',
      description: 'Ikki karra espresso va toza issiq suv.',
      categoryId: 'cat-espresso',
      categoryName: 'Espresso va klassika',
      imageUrl: null,
      active: true,
      archived: false,
      hotAvailable: true,
      coldAvailable: true,
      variants: [
        { size: 'S', enabled: true, price: 18000 },
        { size: 'M', enabled: true, price: 22000 },
        { size: 'L', enabled: false, price: 26000 },
      ],
      sugarLevels: ['0%', '50%'],
      addonIds: ['add-vanilla'],
      branchIds: ['br-chilonzor'],
      version: 1,
    },
  ];

  const orders: OrderDetail[] = [
    {
      id: 'ord-101',
      number: '1042',
      customerId: 'cust-1',
      customerName: 'Madina Rahimova',
      customerPhone: '+998901234567',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      status: 'NEW',
      paymentStatus: 'PENDING_VERIFICATION',
      paymentMethod: 'CARD_TRANSFER',
      subtotal: 61000,
      deliveryFee: 15000,
      discountAmount: 0,
      bonusUsed: 0,
      total: 76000,
      createdAt: now,
      fulfillment: 'DELIVERY',
      prepMinutes: 12,
      instructions: 'Eshik qo‘ng‘irog‘ini chalmasdan qo‘ng‘iroq qiling',
      lines: [
        {
          name: 'Karamel Latte',
          quantity: 2,
          size: 'M',
          temperature: 'Issiq',
          sugar: '50%',
          additions: ['Vanil siropi'],
          instructions: 'Kam ko‘pik',
          unitPrice: 30500,
          lineTotal: 61000,
        },
      ],
      timeline: [
        {
          status: 'NEW',
          at: now,
          actorName: 'Mijoz',
          note: 'Buyurtma yaratildi',
        },
      ],
      geo: {
        fulfillment: 'DELIVERY',
        address: 'Chilonzor 5-kvartal, 18-uy',
        latitude: 41.2891,
        longitude: 69.2102,
        landmark: 'Novza metro yonida',
        entrance: '2',
        apartment: '14',
        deliveryInstructions: 'Domofon 14#',
        branchName: 'Chilonzor filiali',
        customerPhone: '+998901234567',
      },
      paymentId: 'pay-101',
      receiptPath: '/api/v1/payments/pay-101/receipt',
      allowedActions: ['ACCEPT', 'CANCEL'],
      canEdit: true,
      version: 1,
    },
    {
      id: 'ord-102',
      number: '1041',
      customerId: 'cust-2',
      customerName: 'Jasur Bekmurodov',
      customerPhone: '+998935554433',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      status: 'ACCEPTED',
      paymentStatus: 'PAID',
      paymentMethod: 'QR_TRANSFER',
      subtotal: 28000,
      deliveryFee: 0,
      discountAmount: 0,
      bonusUsed: 0,
      total: 28000,
      createdAt: '2026-12-01T09:05:00+05:00',
      fulfillment: 'PICKUP',
      prepMinutes: 8,
      instructions: null,
      lines: [
        {
          name: 'Karamel Latte',
          quantity: 1,
          size: 'L',
          temperature: 'Sovuq',
          sugar: '0%',
          additions: ['Suli suti'],
          instructions: null,
          unitPrice: 28000,
          lineTotal: 28000,
        },
      ],
      timeline: [
        { status: 'NEW', at: '2026-12-01T09:05:00+05:00', actorName: 'Mijoz', note: null },
        { status: 'ACCEPTED', at: '2026-12-01T09:06:00+05:00', actorName: 'Sardor Alimov', note: null },
      ],
      geo: {
        fulfillment: 'PICKUP',
        address: null,
        latitude: null,
        longitude: null,
        landmark: null,
        entrance: null,
        apartment: null,
        deliveryInstructions: null,
        branchName: 'Chilonzor filiali',
        customerPhone: '+998935554433',
      },
      paymentId: 'pay-102',
      receiptPath: '/api/v1/payments/pay-102/receipt',
      allowedActions: ['START_PREP', 'CANCEL'],
      canEdit: false,
      version: 1,
    },
    {
      id: 'ord-103',
      number: '1040',
      customerId: 'cust-1',
      customerName: 'Madina Rahimova',
      customerPhone: '+998901234567',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      status: 'READY',
      paymentStatus: 'PAID',
      paymentMethod: 'CASH',
      subtotal: 36000,
      deliveryFee: 15000,
      discountAmount: 0,
      bonusUsed: 0,
      total: 51000,
      createdAt: '2026-12-01T08:40:00+05:00',
      fulfillment: 'DELIVERY',
      prepMinutes: 10,
      instructions: null,
      lines: [
        {
          name: 'Americano',
          quantity: 2,
          size: 'S',
          temperature: 'Issiq',
          sugar: '0%',
          additions: [],
          instructions: null,
          unitPrice: 18000,
          lineTotal: 36000,
        },
      ],
      timeline: [
        { status: 'NEW', at: '2026-12-01T08:40:00+05:00', actorName: 'Mijoz', note: null },
        { status: 'READY', at: '2026-12-01T08:52:00+05:00', actorName: 'Dilshod Tursunov', note: null },
      ],
      geo: {
        fulfillment: 'DELIVERY',
        address: 'Chilonzor 5-kvartal, 18-uy',
        latitude: 41.2891,
        longitude: 69.2102,
        landmark: 'Novza metro yonida',
        entrance: '2',
        apartment: '14',
        deliveryInstructions: null,
        branchName: 'Chilonzor filiali',
        customerPhone: '+998901234567',
      },
      paymentId: 'pay-103',
      receiptPath: null,
      allowedActions: ['DISPATCH', 'CANCEL'],
      canEdit: false,
      version: 1,
    },
  ];

  const payments: PaymentRecord[] = [
    {
      id: 'pay-101',
      orderId: 'ord-101',
      orderNumber: '1042',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      customerName: 'Madina Rahimova',
      method: 'CARD_TRANSFER',
      status: 'PENDING_VERIFICATION',
      expectedAmount: 76000,
      submittedAt: now,
      receiptPath: '/api/v1/payments/pay-101/receipt',
      ocrAmount: 76000,
      ocrReference: 'TRX-89412',
      duplicateReceiptWarning: false,
      amountMismatchWarning: false,
      verifiedByName: null,
      verifiedAt: null,
      rejectionReason: null,
      refundReason: null,
      version: 1,
    },
    {
      id: 'pay-102',
      orderId: 'ord-102',
      orderNumber: '1041',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      customerName: 'Jasur Bekmurodov',
      method: 'QR_TRANSFER',
      status: 'PAID',
      expectedAmount: 28000,
      submittedAt: '2026-12-01T09:05:00+05:00',
      receiptPath: '/api/v1/payments/pay-102/receipt',
      ocrAmount: 28000,
      ocrReference: 'QR-7731',
      duplicateReceiptWarning: false,
      amountMismatchWarning: false,
      verifiedByName: 'Sardor Alimov',
      verifiedAt: '2026-12-01T09:06:00+05:00',
      rejectionReason: null,
      refundReason: null,
      version: 1,
    },
  ];

  const employees: Employee[] = [
    {
      id: 'staff-admin-1',
      fullName: 'Aziza Karimova',
      username: 'admin',
      phone: '+998901000001',
      role: 'ADMIN',
      branchId: null,
      branchName: null,
      active: true,
      createdAt: '2026-01-10T10:00:00+05:00',
      version: 1,
    },
    {
      id: 'staff-op-1',
      fullName: 'Sardor Alimov',
      username: 'operator',
      phone: '+998901000002',
      role: 'OPERATOR',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      active: true,
      createdAt: '2026-02-10T10:00:00+05:00',
      version: 1,
    },
    {
      id: 'staff-bar-1',
      fullName: 'Dilshod Tursunov',
      username: 'barista',
      phone: '+998901000003',
      role: 'BARISTA',
      branchId: 'br-chilonzor',
      branchName: 'Chilonzor filiali',
      active: true,
      createdAt: '2026-03-10T10:00:00+05:00',
      version: 1,
    },
  ];

  const customers: CustomerDetail[] = [
    {
      id: 'cust-1',
      fullName: 'Madina Rahimova',
      phone: '+998901234567',
      ordersCount: 8,
      totalSpent: 485000,
      bonusBalance: 24000,
      lastOrderAt: now,
      orders: [orders[0]!],
      bonusTransactions: [
        {
          id: 'btx-1',
          customerName: 'Madina Rahimova',
          type: 'EARN',
          amount: 4000,
          orderNumber: '1040',
          createdAt: '2026-12-01T08:55:00+05:00',
          note: 'Buyurtma uchun keshbek',
        },
      ],
      referrals: [
        {
          id: 'ref-1',
          referrerName: 'Madina Rahimova',
          refereeName: 'Nigora Saidova',
          status: 'REWARDED',
          rewardAmount: 15000,
          createdAt: '2026-11-20T12:00:00+05:00',
        },
      ],
      reviews: [
        {
          id: 'rev-1',
          customerName: 'Madina Rahimova',
          orderNumber: '1040',
          rating: 5,
          comment: 'Juda tez va mazali!',
          createdAt: '2026-12-01T09:00:00+05:00',
        },
      ],
      supportThreads: [],
    },
  ];

  const promos: PromoCode[] = [
    {
      id: 'promo-1',
      code: 'KUSH15',
      discountType: 'PERCENT',
      discountValue: 15,
      minOrderAmount: 40000,
      usageLimit: 100,
      usedCount: 12,
      expiresAt: '2026-12-31T23:59:59+05:00',
      branchIds: ['br-chilonzor'],
      branchNames: ['Chilonzor filiali'],
      active: true,
      version: 1,
    },
  ];

  const supportThreads: SupportThreadDetail[] = [
    {
      id: 'sup-1',
      customerId: 'cust-1',
      customerName: 'Madina Rahimova',
      customerPhone: '+998901234567',
      subject: 'Buyurtma yetkazilishi haqida',
      status: 'OPEN',
      unreadCount: 1,
      lastMessageAt: now,
      lastMessagePreview: 'Kuryer qancha vaqtda yetib keladi?',
      version: 1,
      messages: [
        {
          id: 'msg-1',
          senderType: 'CUSTOMER',
          senderName: 'Madina Rahimova',
          body: 'Assalomu alaykum, kuryer qancha vaqtda yetib keladi?',
          createdAt: now,
        },
      ],
    },
  ];

  return {
    currentSession: initialSession,
    branches,
    categories,
    addons,
    products,
    orders,
    payments,
    employees,
    customers,
    promos,
    bonuses: {
      enabled: true,
      earnPercent: 5,
      maxRedeemPercent: 30,
      welcomeBonus: 10000,
      version: 1,
      transactions: customers[0]!.bonusTransactions,
    },
    referrals: {
      enabled: true,
      referrerReward: 15000,
      refereeDiscount: 10000,
      version: 1,
      history: customers[0]!.referrals,
      reviews: customers[0]!.reviews,
    },
    campaigns: [
      {
        id: 'camp-1',
        title: 'Qishki latte haftaligi',
        message: 'Barcha karamel ichimliklarga 15% chegirma!',
        imageUrl: null,
        consentFilter: 'ALL_CONSENTED',
        status: 'DRAFT',
        sentCount: 0,
        deliveredCount: 0,
        failedCount: 0,
        createdAt: now,
      },
    ],
    supportThreads,
    businessSettings: {
      businessName: 'COFFEEUP.UZ',
      brandTagline: 'Har kuni. Har bir finjonda.',
      supportPhone: '+998712000000',
      supportEmail: 'info@coffeeup.uz',
      address: 'Toshkent, Chilonzor 9',
      deliveryEnabled: true,
      defaultDeliveryFee: 15000,
      defaultMinOrder: 30000,
      prepTimeMinutes: 10,
      version: 1,
    },
    paymentSettings: {
      recipientCard: '8600123456789012',
      recipientName: 'COFFEEUP MCHJ',
      cashEnabled: true,
      cardTransferEnabled: true,
      qrTransferEnabled: true,
      qrImageUrl: '/api/v1/settings/payment/qr-preview',
      branchSettings: branches.map(item => ({
        branchId: item.id,
        branchName: item.name,
        cashEnabled: true,
        cardTransferEnabled: true,
        qrTransferEnabled: true,
      })),
      auditHistory: [
        {
          id: 'pa-1',
          at: '2026-11-30T14:00:00+05:00',
          actorName: 'Aziza Karimova',
          summary: 'Asosiy qabul qiluvchi karta yangilandi',
        },
      ],
      version: 1,
    },
    auditLogs: [
      {
        id: 'aud-1',
        at: now,
        actorName: 'Aziza Karimova',
        actorRole: 'ADMIN',
        action: 'UPDATE',
        resource: 'PaymentSettings',
        details: 'Qabul qiluvchi karta tasdiqlandi',
      },
    ],
  };
}

export function createFixtureGateways(state: FixtureState): {
  authGateway: AuthGateway;
  businessGateway: BusinessGateway;
} {
  let seq = 200;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;

  const authGateway: AuthGateway = {
    available: true,
    async restore() {
      return state.currentSession;
    },
    async login(values: LoginValues) {
      const id = values.identifier.trim().toLowerCase();
      if (id === 'admin' && values.password === 'Admin123!') {
        state.currentSession = TEST_SESSIONS.admin;
        return state.currentSession;
      }
      if (id === 'operator' && values.password === 'Operator123!') {
        state.currentSession = TEST_SESSIONS.operator;
        return state.currentSession;
      }
      if (id === 'barista' && values.password === 'Barista123!') {
        state.currentSession = TEST_SESSIONS.barista;
        return state.currentSession;
      }
      throw new Error('Login yoki parol noto‘g‘ri.');
    },
    async logout() {
      state.currentSession = null;
    },
    async changePassword() {
      return;
    },
  };

  function scopedOrders() {
    const branchId = state.currentSession?.branchId;
    return branchId ? state.orders.filter(o => o.branchId === branchId) : state.orders;
  }

  const businessGateway: BusinessGateway = {
    available: true,
    async overview(filters) {
      const orders = filters.branch
        ? state.orders.filter(o => o.branchId === filters.branch)
        : scopedOrders();
      const revenue = orders
        .filter(o => o.paymentStatus === 'PAID')
        .reduce((acc, o) => acc + o.total, 0);
      return {
        revenue,
        totalOrders: orders.length,
        activeOrders: orders.filter(
          o => o.status !== 'COMPLETED' && o.status !== 'CANCELLED',
        ).length,
        completedOrders: orders.filter(o => o.status === 'COMPLETED').length,
        pendingPayments: state.payments.filter(p => p.status === 'PENDING_VERIFICATION').length,
        revenueSeries: [{ label: '01.12', amount: revenue }],
        popularProducts: [{ id: 'prod-latte', name: 'Karamel Latte', quantity: 3 }],
        recentOrders: orders.slice(0, 5),
      };
    },
    async branches(search) {
      const q = search.trim().toLowerCase();
      return state.branches.filter(
        b => !q || b.name.toLowerCase().includes(q) || b.address.toLowerCase().includes(q),
      );
    },
    async saveBranch(input) {
      if (input.id) {
        const idx = state.branches.findIndex(b => b.id === input.id);
        if (idx >= 0) {
          const updated: Branch = {
            ...state.branches[idx]!,
            ...input,
            version: state.branches[idx]!.version + 1,
          };
          state.branches[idx] = updated;
          return updated;
        }
      }
      const created: Branch = {
        ...input,
        id: nextId('br'),
        archived: false,
        employeeNames: [],
        version: 1,
      };
      state.branches.push(created);
      return created;
    },
    async archiveBranch(id) {
      state.branches = state.branches.map(b =>
        b.id === id ? { ...b, archived: true, active: false } : b,
      );
    },
    async orders(filters) {
      const q = filters.search.trim().toLowerCase();
      const filtered = scopedOrders().filter(o => {
        if (filters.branch && o.branchId !== filters.branch) return false;
        if (filters.status === 'ACTIVE') {
          if (!['ACCEPTED', 'PREPARING', 'READY', 'DELIVERING'].includes(o.status)) return false;
        } else if (filters.status && o.status !== filters.status) {
          return false;
        }
        if (filters.paymentStatus && o.paymentStatus !== filters.paymentStatus) return false;
        if (filters.paymentMethod && o.paymentMethod !== filters.paymentMethod) return false;
        if (
          q &&
          !o.number.toLowerCase().includes(q) &&
          !o.customerName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
      return { items: filtered, page: 1, pages: 1, total: filtered.length };
    },
    async order(id) {
      const found = state.orders.find(o => o.id === id);
      if (!found) throw new Error('Buyurtma topilmadi.');
      return found;
    },
    async createOrder(input) {
      const branch = state.branches.find(b => b.id === input.branchId);
      const created: OrderDetail = {
        id: nextId('ord'),
        number: String(1050 + seq),
        customerId: null,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        branchId: input.branchId,
        branchName: branch?.name ?? 'Filial',
        status: 'NEW',
        paymentStatus: 'UNPAID',
        paymentMethod: input.paymentMethod,
        subtotal: 28000,
        deliveryFee: input.fulfillment === 'DELIVERY' ? 15000 : 0,
        discountAmount: 0,
        bonusUsed: 0,
        total: input.fulfillment === 'DELIVERY' ? 43000 : 28000,
        createdAt: new Date().toISOString(),
        fulfillment: input.fulfillment,
        prepMinutes: 10,
        instructions: input.instructions,
        lines: input.items.map(it => ({
          name: state.products.find(p => p.id === it.productId)?.name ?? 'Ichimlik',
          quantity: it.quantity,
          size: it.size,
          temperature: it.temperature === 'COLD' ? 'Sovuq' : 'Issiq',
          sugar: it.sugar,
          additions: [],
          instructions: it.instructions,
          unitPrice: 28000,
          lineTotal: 28000 * it.quantity,
        })),
        timeline: [{ status: 'NEW', at: new Date().toISOString(), actorName: 'Xodim', note: null }],
        geo: {
          fulfillment: input.fulfillment,
          address: input.address,
          latitude: null,
          longitude: null,
          landmark: null,
          entrance: null,
          apartment: null,
          deliveryInstructions: null,
          branchName: branch?.name ?? 'Filial',
          customerPhone: input.customerPhone,
        },
        paymentId: null,
        receiptPath: null,
        allowedActions: ['ACCEPT', 'CANCEL'],
        canEdit: true,
        version: 1,
      };
      state.orders.unshift(created);
      return created;
    },
    async updateOrder(id, input) {
      const idx = state.orders.findIndex(o => o.id === id);
      if (idx < 0) throw new Error('Buyurtma topilmadi.');
      const cur = state.orders[idx]!;
      const branch = state.branches.find(b => b.id === input.branchId);
      const updated: OrderDetail = {
        ...cur,
        branchId: input.branchId,
        branchName: branch?.name ?? cur.branchName,
        instructions: input.instructions,
        geo: {
          ...cur.geo,
          branchName: branch?.name ?? cur.branchName,
          address: input.address,
          landmark: input.landmark,
          entrance: input.entrance,
          apartment: input.apartment,
          deliveryInstructions: input.deliveryInstructions,
        },
        version: cur.version + 1,
      };
      state.orders[idx] = updated;
      return updated;
    },
    async orderAction(id, action, payload) {
      const idx = state.orders.findIndex(o => o.id === id);
      if (idx < 0) throw new Error('Buyurtma topilmadi.');
      const cur = state.orders[idx]!;
      const nextMap: Record<typeof action, OrderDetail['status']> = {
        ACCEPT: 'ACCEPTED',
        START_PREP: 'PREPARING',
        READY: 'READY',
        DISPATCH: 'DELIVERING',
        COMPLETE: 'COMPLETED',
        CANCEL: 'CANCELLED',
      };
      const nextStatus = nextMap[action];
      const allowedByStatus: Record<OrderDetail['status'], OrderDetail['allowedActions']> = {
        NEW: ['ACCEPT', 'CANCEL'],
        ACCEPTED: ['START_PREP', 'CANCEL'],
        PREPARING: ['READY', 'CANCEL'],
        READY: cur.fulfillment === 'DELIVERY' ? ['DISPATCH', 'CANCEL'] : ['COMPLETE', 'CANCEL'],
        DELIVERING: ['COMPLETE', 'CANCEL'],
        COMPLETED: [],
        CANCELLED: [],
      };
      const updated: OrderDetail = {
        ...cur,
        status: nextStatus,
        allowedActions: allowedByStatus[nextStatus],
        timeline: [
          ...cur.timeline,
          {
            status: nextStatus,
            at: new Date().toISOString(),
            actorName: state.currentSession?.displayName ?? 'Xodim',
            note: payload.reason ?? null,
          },
        ],
        version: cur.version + 1,
      };
      state.orders[idx] = updated;
      return updated;
    },
    async deliveries(branch, search) {
      const q = search.trim().toLowerCase();
      return scopedOrders().filter(
        o =>
          o.fulfillment === 'DELIVERY' &&
          (o.status === 'READY' || o.status === 'DELIVERING') &&
          (!branch || o.branchId === branch) &&
          (!q || o.number.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)),
      );
    },
    async kitchen(): Promise<KitchenOrder[]> {
      return scopedOrders()
        .filter(
          (o): o is OrderDetail & { status: 'ACCEPTED' | 'PREPARING' | 'READY' } =>
            o.status === 'ACCEPTED' || o.status === 'PREPARING' || o.status === 'READY',
        )
        .map(o => ({
          id: o.id,
          number: o.number,
          status: o.status,
          createdAt: o.createdAt,
          lines: o.lines,
          instructions: o.instructions,
          allowedActions:
            o.status === 'ACCEPTED' ? ['START'] : o.status === 'PREPARING' ? ['READY'] : [],
          version: o.version,
        }));
    },
    async kitchenAction(id, action, version) {
      await businessGateway.orderAction(
        id,
        action === 'START' ? 'START_PREP' : 'READY',
        { version },
        `kitchen:${id}`,
      );
    },
    async categories() {
      return state.categories;
    },
    async saveCategory(input) {
      if (input.id) {
        const idx = state.categories.findIndex(c => c.id === input.id);
        if (idx >= 0) {
          const updated = { ...state.categories[idx]!, ...input, version: state.categories[idx]!.version + 1 };
          state.categories[idx] = updated;
          return updated;
        }
      }
      const created: Category = { ...input, id: nextId('cat'), archived: false, productCount: 0, version: 1 };
      state.categories.push(created);
      return created;
    },
    async archiveCategory(id) {
      state.categories = state.categories.map(c => (c.id === id ? { ...c, archived: true } : c));
    },
    async addons(kind) {
      return state.addons.filter(a => !kind || a.kind === kind);
    },
    async saveAddon(input) {
      if (input.id) {
        const idx = state.addons.findIndex(a => a.id === input.id);
        if (idx >= 0) {
          const updated = { ...state.addons[idx]!, ...input, version: state.addons[idx]!.version + 1 };
          state.addons[idx] = updated;
          return updated;
        }
      }
      const created: ProductAddon = { ...input, id: nextId('add'), archived: false, version: 1 };
      state.addons.push(created);
      return created;
    },
    async archiveAddon(id) {
      state.addons = state.addons.map(a => (a.id === id ? { ...a, archived: true } : a));
    },
    async products(filters) {
      const q = filters.search.trim().toLowerCase();
      return state.products.filter(p => {
        if (q && !p.name.toLowerCase().includes(q)) return false;
        if (filters.categoryId && p.categoryId !== filters.categoryId) return false;
        if (filters.active === 'true' && !p.active) return false;
        if (filters.active === 'false' && p.active) return false;
        if (filters.branchId && !p.branchIds.includes(filters.branchId)) return false;
        return true;
      });
    },
    async saveProduct(input) {
      const categoryName =
        state.categories.find(c => c.id === input.categoryId)?.name ?? 'Kategoriya';
      if (input.id) {
        const idx = state.products.findIndex(p => p.id === input.id);
        if (idx >= 0) {
          const updated: Product = {
            ...state.products[idx]!,
            ...input,
            categoryName,
            version: state.products[idx]!.version + 1,
          };
          state.products[idx] = updated;
          return updated;
        }
      }
      const created: Product = {
        ...input,
        id: nextId('prod'),
        categoryName,
        imageUrl: null,
        archived: false,
        version: 1,
      };
      state.products.push(created);
      return created;
    },
    async archiveProduct(id) {
      state.products = state.products.map(p => (p.id === id ? { ...p, archived: true } : p));
    },
    async payments(filters) {
      const q = filters.search.trim().toLowerCase();
      const filtered = state.payments.filter(p => {
        if (filters.status && p.status !== filters.status) return false;
        if (filters.method && p.method !== filters.method) return false;
        if (filters.branch && p.branchId !== filters.branch) return false;
        if (
          q &&
          !p.orderNumber.toLowerCase().includes(q) &&
          !p.customerName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
      return { items: filtered, page: 1, pages: 1, total: filtered.length };
    },
    async paymentAction(id, action, payload) {
      const idx = state.payments.findIndex(p => p.id === id);
      if (idx < 0) throw new Error('To‘lov topilmadi.');
      const cur = state.payments[idx]!;
      const nextStatus: Record<typeof action, PaymentRecord['status']> = {
        APPROVE: 'PAID',
        CONFIRM_CASH: 'PAID',
        REJECT: 'REJECTED',
        REFUND: 'REFUNDED',
      };
      const updated: PaymentRecord = {
        ...cur,
        status: nextStatus[action],
        verifiedByName: state.currentSession?.displayName ?? 'Xodim',
        verifiedAt: new Date().toISOString(),
        rejectionReason: action === 'REJECT' ? payload.reason ?? null : cur.rejectionReason,
        refundReason: action === 'REFUND' ? payload.reason ?? null : cur.refundReason,
        version: cur.version + 1,
      };
      state.payments[idx] = updated;
      state.orders = state.orders.map(o =>
        o.id === cur.orderId ? { ...o, paymentStatus: updated.status } : o,
      );
      return updated;
    },
    async employees(filters) {
      const q = filters.search.trim().toLowerCase();
      return state.employees.filter(e => {
        if (filters.role && e.role !== filters.role) return false;
        if (filters.branchId && e.branchId !== filters.branchId) return false;
        if (
          q &&
          !e.fullName.toLowerCase().includes(q) &&
          !e.username.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
    },
    async saveEmployee(input) {
      const branchName =
        state.branches.find(b => b.id === input.branchId)?.name ?? null;
      if (input.id) {
        const idx = state.employees.findIndex(e => e.id === input.id);
        if (idx >= 0) {
          const updated: Employee = {
            ...state.employees[idx]!,
            fullName: input.fullName,
            username: input.username,
            phone: input.phone,
            role: input.role,
            branchId: input.branchId,
            branchName,
            active: input.active,
            version: state.employees[idx]!.version + 1,
          };
          state.employees[idx] = updated;
          return updated;
        }
      }
      const created: Employee = {
        id: nextId('emp'),
        fullName: input.fullName,
        username: input.username,
        phone: input.phone,
        role: input.role,
        branchId: input.branchId,
        branchName,
        active: input.active,
        createdAt: new Date().toISOString(),
        version: 1,
      };
      state.employees.push(created);
      return created;
    },
    async setEmployeeActive(id, active) {
      const idx = state.employees.findIndex(e => e.id === id);
      if (idx < 0) throw new Error('Xodim topilmadi.');
      const updated = { ...state.employees[idx]!, active, version: state.employees[idx]!.version + 1 };
      state.employees[idx] = updated;
      return updated;
    },
    async customers(search) {
      const q = search.trim().toLowerCase();
      const filtered = state.customers.filter(
        c =>
          !q ||
          c.fullName.toLowerCase().includes(q) ||
          (c.phone ?? '').toLowerCase().includes(q),
      );
      return { items: filtered, page: 1, pages: 1, total: filtered.length };
    },
    async customer(id) {
      const found = state.customers.find(c => c.id === id);
      if (!found) throw new Error('Mijoz topilmadi.');
      return found;
    },
    async promos(search) {
      const q = search.trim().toLowerCase();
      return state.promos.filter(p => !q || p.code.toLowerCase().includes(q));
    },
    async savePromo(input) {
      const branchNames = state.branches
        .filter(b => input.branchIds.includes(b.id))
        .map(b => b.name);
      if (input.id) {
        const idx = state.promos.findIndex(p => p.id === input.id);
        if (idx >= 0) {
          const updated: PromoCode = {
            ...state.promos[idx]!,
            ...input,
            branchNames,
            version: state.promos[idx]!.version + 1,
          };
          state.promos[idx] = updated;
          return updated;
        }
      }
      const created: PromoCode = {
        ...input,
        id: nextId('promo'),
        usedCount: 0,
        branchNames,
        version: 1,
      };
      state.promos.push(created);
      return created;
    },
    async deactivatePromo(id) {
      state.promos = state.promos.map(p => (p.id === id ? { ...p, active: false } : p));
    },
    async bonuses() {
      return state.bonuses;
    },
    async saveBonusSettings(input) {
      state.bonuses = { ...state.bonuses, ...input, version: state.bonuses.version + 1 };
      return state.bonuses;
    },
    async referrals() {
      return state.referrals;
    },
    async saveReferralSettings(input) {
      state.referrals = { ...state.referrals, ...input, version: state.referrals.version + 1 };
      return state.referrals;
    },
    async campaigns() {
      return state.campaigns;
    },
    async createCampaign(input) {
      const created: Campaign = {
        id: nextId('camp'),
        title: input.title,
        message: input.message,
        imageUrl: null,
        consentFilter: input.consentFilter,
        status: 'DRAFT',
        sentCount: 0,
        deliveredCount: 0,
        failedCount: 0,
        createdAt: new Date().toISOString(),
      };
      state.campaigns.unshift(created);
      return created;
    },
    async sendCampaign(id) {
      const idx = state.campaigns.findIndex(c => c.id === id);
      if (idx < 0) throw new Error('Aksiya topilmadi.');
      const updated: Campaign = {
        ...state.campaigns[idx]!,
        status: 'SENT',
        sentCount: 25,
        deliveredCount: 24,
        failedCount: 1,
      };
      state.campaigns[idx] = updated;
      return updated;
    },
    async supportThreads(status) {
      return state.supportThreads.filter(t => !status || t.status === status);
    },
    async supportThread(id) {
      const found = state.supportThreads.find(t => t.id === id);
      if (!found) throw new Error('Murojaat topilmadi.');
      return found;
    },
    async replySupport(id, body) {
      const idx = state.supportThreads.findIndex(t => t.id === id);
      if (idx < 0) throw new Error('Murojaat topilmadi.');
      const cur = state.supportThreads[idx]!;
      const updated: SupportThreadDetail = {
        ...cur,
        unreadCount: 0,
        lastMessageAt: new Date().toISOString(),
        lastMessagePreview: body,
        messages: [
          ...cur.messages,
          {
            id: nextId('msg'),
            senderType: 'STAFF',
            senderName: state.currentSession?.displayName ?? 'Operator',
            body,
            createdAt: new Date().toISOString(),
          },
        ],
        version: cur.version + 1,
      };
      state.supportThreads[idx] = updated;
      return updated;
    },
    async closeSupport(id) {
      const idx = state.supportThreads.findIndex(t => t.id === id);
      if (idx < 0) throw new Error('Murojaat topilmadi.');
      const updated: SupportThreadDetail = {
        ...state.supportThreads[idx]!,
        status: 'CLOSED',
        version: state.supportThreads[idx]!.version + 1,
      };
      state.supportThreads[idx] = updated;
      return updated;
    },
    async reports(): Promise<ReportsData> {
      const paidRevenue = state.orders
        .filter(o => o.paymentStatus === 'PAID')
        .reduce((acc, o) => acc + o.total, 0);
      return {
        dailyRevenue: paidRevenue,
        weeklyRevenue: paidRevenue,
        monthlyRevenue: paidRevenue,
        totalOrders: state.orders.length,
        completedOrders: state.orders.filter(o => o.status === 'COMPLETED').length,
        cancelledOrders: state.orders.filter(o => o.status === 'CANCELLED').length,
        averageOrderValue: state.orders.length ? Math.round(paidRevenue / state.orders.length) : 0,
        pendingPaymentsCount: state.payments.filter(p => p.status === 'PENDING_VERIFICATION').length,
        pendingPaymentsAmount: state.payments
          .filter(p => p.status === 'PENDING_VERIFICATION')
          .reduce((acc, p) => acc + p.expectedAmount, 0),
        refundTotal: 0,
        discountTotal: 0,
        bonusUsedTotal: 0,
        revenueSeries: [{ label: '01.12', amount: paidRevenue, orders: state.orders.length }],
        bestsellers: [{ id: 'prod-latte', name: 'Karamel Latte', quantity: 3, revenue: 89000 }],
        paymentBreakdown: [
          { method: 'QR_TRANSFER', count: 1, amount: 28000 },
          { method: 'CASH', count: 1, amount: 51000 },
        ],
        branchPerformance: [
          {
            branchId: 'br-chilonzor',
            branchName: 'Chilonzor filiali',
            orders: state.orders.length,
            revenue: paidRevenue,
            cancelled: 0,
          },
        ],
      };
    },
    async businessSettings() {
      return state.businessSettings;
    },
    async saveBusinessSettings(input) {
      state.businessSettings = { ...input, version: state.businessSettings.version + 1 };
      return state.businessSettings;
    },
    async paymentSettings() {
      return state.paymentSettings;
    },
    async savePaymentSettings(input) {
      state.paymentSettings = {
        ...state.paymentSettings,
        recipientCard: input.recipientCard,
        recipientName: input.recipientName,
        cashEnabled: input.cashEnabled,
        cardTransferEnabled: input.cardTransferEnabled,
        qrTransferEnabled: input.qrTransferEnabled,
        branchSettings: input.branchSettings,
        auditHistory: [
          {
            id: nextId('pa'),
            at: new Date().toISOString(),
            actorName: state.currentSession?.displayName ?? 'Admin',
            summary: 'To‘lov rekvizitlari yangilandi',
          },
          ...state.paymentSettings.auditHistory,
        ],
        version: state.paymentSettings.version + 1,
      };
      return state.paymentSettings;
    },
    async auditLogs() {
      return { items: state.auditLogs, page: 1, pages: 1, total: state.auditLogs.length };
    },
  };

  return { authGateway, businessGateway };
}
