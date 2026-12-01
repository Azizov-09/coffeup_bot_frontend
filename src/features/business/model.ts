import { IntegrationUnavailable } from '../auth/model';
import type {
  AddonKind,
  AuditLogEntry,
  BonusOverview,
  Branch,
  BranchInput,
  BusinessSettingsData,
  Campaign,
  CampaignInput,
  Category,
  CategoryInput,
  CustomerDetail,
  CustomerSummary,
  Employee,
  EmployeeInput,
  KitchenOrder,
  ManualOrderInput,
  OfficeOrder,
  OrderActionType,
  OrderDetail,
  OrderEditInput,
  OrderFilters,
  Overview,
  OverviewFilters,
  Page,
  PaymentActionType,
  PaymentFilters,
  PaymentRecord,
  PaymentSettingsData,
  PaymentSettingsInput,
  Product,
  ProductAddon,
  ProductAddonInput,
  ProductInput,
  PromoCode,
  PromoCodeInput,
  ReferralOverview,
  ReportsData,
  SupportThreadDetail,
  SupportThreadSummary,
} from './types';

export * from './types';

// UI gateway contract. Bound strictly to approved OpenAPI endpoints when available.
export interface BusinessGateway {
  readonly available: boolean;
  overview(filters: OverviewFilters, signal: AbortSignal): Promise<Overview>;
  branches(search: string, signal: AbortSignal): Promise<Branch[]>;
  saveBranch(input: BranchInput, logicalOperation: string): Promise<Branch>;
  archiveBranch(id: string, version: number, logicalOperation: string): Promise<void>;

  orders(filters: OrderFilters, signal: AbortSignal): Promise<Page<OfficeOrder>>;
  order(id: string, signal: AbortSignal): Promise<OrderDetail>;
  createOrder(input: ManualOrderInput, logicalOperation: string): Promise<OrderDetail>;
  updateOrder(id: string, input: OrderEditInput, logicalOperation: string): Promise<OrderDetail>;
  orderAction(
    id: string,
    action: OrderActionType,
    payload: { reason?: string; version: number },
    logicalOperation: string,
  ): Promise<OrderDetail>;
  deliveries(branch: string, search: string, signal: AbortSignal): Promise<OrderDetail[]>;

  kitchen(signal: AbortSignal): Promise<KitchenOrder[]>;
  kitchenAction(
    id: string,
    action: 'START' | 'READY',
    version: number,
    logicalOperation: string,
  ): Promise<void>;

  categories(signal: AbortSignal): Promise<Category[]>;
  saveCategory(input: CategoryInput, logicalOperation: string): Promise<Category>;
  archiveCategory(id: string, version: number, logicalOperation: string): Promise<void>;

  addons(kind: AddonKind | '', signal: AbortSignal): Promise<ProductAddon[]>;
  saveAddon(input: ProductAddonInput, logicalOperation: string): Promise<ProductAddon>;
  archiveAddon(id: string, version: number, logicalOperation: string): Promise<void>;

  products(
    filters: { search: string; categoryId: string; active: string; branchId: string },
    signal: AbortSignal,
  ): Promise<Product[]>;
  saveProduct(input: ProductInput, logicalOperation: string): Promise<Product>;
  archiveProduct(id: string, version: number, logicalOperation: string): Promise<void>;

  payments(filters: PaymentFilters, signal: AbortSignal): Promise<Page<PaymentRecord>>;
  paymentAction(
    id: string,
    action: PaymentActionType,
    payload: { confirmedFundsChecked?: boolean; reason?: string; version: number },
    logicalOperation: string,
  ): Promise<PaymentRecord>;

  employees(
    filters: { search: string; role: string; branchId: string },
    signal: AbortSignal,
  ): Promise<Employee[]>;
  saveEmployee(input: EmployeeInput, logicalOperation: string): Promise<Employee>;
  setEmployeeActive(
    id: string,
    active: boolean,
    version: number,
    logicalOperation: string,
  ): Promise<Employee>;

  customers(search: string, page: number, signal: AbortSignal): Promise<Page<CustomerSummary>>;
  customer(id: string, signal: AbortSignal): Promise<CustomerDetail>;

  promos(search: string, signal: AbortSignal): Promise<PromoCode[]>;
  savePromo(input: PromoCodeInput, logicalOperation: string): Promise<PromoCode>;
  deactivatePromo(id: string, version: number, logicalOperation: string): Promise<void>;

  bonuses(signal: AbortSignal): Promise<BonusOverview>;
  saveBonusSettings(
    input: { enabled: boolean; earnPercent: number; maxRedeemPercent: number; welcomeBonus: number; version: number },
    logicalOperation: string,
  ): Promise<BonusOverview>;

  referrals(signal: AbortSignal): Promise<ReferralOverview>;
  saveReferralSettings(
    input: { enabled: boolean; referrerReward: number; refereeDiscount: number; version: number },
    logicalOperation: string,
  ): Promise<ReferralOverview>;

  campaigns(signal: AbortSignal): Promise<Campaign[]>;
  createCampaign(input: CampaignInput, logicalOperation: string): Promise<Campaign>;
  sendCampaign(id: string, logicalOperation: string): Promise<Campaign>;

  supportThreads(status: string, signal: AbortSignal): Promise<SupportThreadSummary[]>;
  supportThread(id: string, signal: AbortSignal): Promise<SupportThreadDetail>;
  replySupport(id: string, body: string, logicalOperation: string): Promise<SupportThreadDetail>;
  closeSupport(id: string, version: number, logicalOperation: string): Promise<SupportThreadDetail>;

  reports(filters: OverviewFilters, signal: AbortSignal): Promise<ReportsData>;

  businessSettings(signal: AbortSignal): Promise<BusinessSettingsData>;
  saveBusinessSettings(
    input: BusinessSettingsData,
    logicalOperation: string,
  ): Promise<BusinessSettingsData>;

  paymentSettings(signal: AbortSignal): Promise<PaymentSettingsData>;
  savePaymentSettings(
    input: PaymentSettingsInput,
    logicalOperation: string,
  ): Promise<PaymentSettingsData>;

  auditLogs(page: number, signal: AbortSignal): Promise<Page<AuditLogEntry>>;
}

const unavailable = () => Promise.reject(new IntegrationUnavailable());

export const businessGateway: BusinessGateway = {
  available: false,
  overview: unavailable,
  branches: unavailable,
  saveBranch: unavailable,
  archiveBranch: unavailable,
  orders: unavailable,
  order: unavailable,
  createOrder: unavailable,
  updateOrder: unavailable,
  orderAction: unavailable,
  deliveries: unavailable,
  kitchen: unavailable,
  kitchenAction: unavailable,
  categories: unavailable,
  saveCategory: unavailable,
  archiveCategory: unavailable,
  addons: unavailable,
  saveAddon: unavailable,
  archiveAddon: unavailable,
  products: unavailable,
  saveProduct: unavailable,
  archiveProduct: unavailable,
  payments: unavailable,
  paymentAction: unavailable,
  employees: unavailable,
  saveEmployee: unavailable,
  setEmployeeActive: unavailable,
  customers: unavailable,
  customer: unavailable,
  promos: unavailable,
  savePromo: unavailable,
  deactivatePromo: unavailable,
  bonuses: unavailable,
  saveBonusSettings: unavailable,
  referrals: unavailable,
  saveReferralSettings: unavailable,
  campaigns: unavailable,
  createCampaign: unavailable,
  sendCampaign: unavailable,
  supportThreads: unavailable,
  supportThread: unavailable,
  replySupport: unavailable,
  closeSupport: unavailable,
  reports: unavailable,
  businessSettings: unavailable,
  saveBusinessSettings: unavailable,
  paymentSettings: unavailable,
  savePaymentSettings: unavailable,
  auditLogs: unavailable,
};
