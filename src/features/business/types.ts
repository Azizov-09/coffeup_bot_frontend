import type { GeoInfo } from '../../components/LocationCard';
import type {
  FulfillmentType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  StaffRole,
} from '../../lib/labels';

export interface Page<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  latitude: number | null;
  longitude: number | null;
  openingHours: string;
  active: boolean;
  archived: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;
  minOrderAmount: number;
  employeeNames: string[];
  version: number;
}

export interface BranchInput {
  id?: string;
  name: string;
  address: string;
  phone: string;
  latitude: number | null;
  longitude: number | null;
  openingHours: string;
  active: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;
  minOrderAmount: number;
  version?: number;
}

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  active: boolean;
  archived: boolean;
  productCount: number;
  version: number;
}

export interface CategoryInput {
  id?: string;
  name: string;
  sortOrder: number;
  active: boolean;
  version?: number;
}

export type AddonKind = 'SYRUP' | 'TOPPING' | 'INGREDIENT' | 'SUGAR';

export interface ProductAddon {
  id: string;
  kind: AddonKind;
  name: string;
  price: number;
  active: boolean;
  archived: boolean;
  version: number;
}

export interface ProductAddonInput {
  id?: string;
  kind: AddonKind;
  name: string;
  price: number;
  active: boolean;
  version?: number;
}

export type ProductSize = 'S' | 'M' | 'L';

export interface ProductVariant {
  size: ProductSize;
  enabled: boolean;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  imageUrl: string | null;
  active: boolean;
  archived: boolean;
  hotAvailable: boolean;
  coldAvailable: boolean;
  variants: ProductVariant[];
  sugarLevels: string[];
  flavors?: string[] | undefined;
  addonIds: string[];
  branchIds: string[];
  version: number;
}

export interface ProductInput {
  id?: string;
  name: string;
  description: string;
  categoryId: string;
  active: boolean;
  hotAvailable: boolean;
  coldAvailable: boolean;
  variants: ProductVariant[];
  sugarLevels: string[];
  flavors?: string[] | undefined;
  addonIds: string[];
  branchIds: string[];
  imageFile?: File | null;
  version?: number;
}

export interface OrderLine {
  name: string;
  quantity: number;
  size: string | null;
  flavor?: string | null | undefined;
  temperature: string | null;
  sugar: string | null;
  additions: string[];
  instructions: string | null;
  unitPrice?: number;
  lineTotal?: number;
}

export interface KitchenOrder {
  id: string;
  number: string;
  status: 'ACCEPTED' | 'PREPARING' | 'READY';
  createdAt: string;
  lines: OrderLine[];
  instructions: string | null;
  allowedActions: ('START' | 'READY')[];
  version: number;
}

export interface OfficeOrder {
  id: string;
  number: string;
  customerName: string;
  customerPhone: string | null;
  branchId: string;
  branchName: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  orderSurcharge?: number | null | undefined;
  total: number;
  createdAt: string;
  fulfillment: FulfillmentType;
}

export type OrderActionType =
  | 'ACCEPT'
  | 'START_PREP'
  | 'READY'
  | 'DISPATCH'
  | 'COMPLETE'
  | 'CANCEL';

export interface OrderTimelineItem {
  status: OrderStatus;
  at: string;
  actorName: string;
  note: string | null;
}

export interface OrderDetail extends OfficeOrder {
  customerId: string | null;
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  bonusUsed: number;
  prepMinutes: number | null;
  instructions: string | null;
  lines: OrderLine[];
  timeline: OrderTimelineItem[];
  geo: GeoInfo;
  paymentId: string | null;
  receiptPath: string | null;
  allowedActions: OrderActionType[];
  canEdit: boolean;
  version: number;
}

export interface ManualOrderItemInput {
  productId: string;
  size: ProductSize;
  quantity: number;
  temperature: 'HOT' | 'COLD' | null;
  sugar: string | null;
  addonIds: string[];
  instructions: string | null;
}

export interface ManualOrderInput {
  branchId: string;
  customerName: string;
  customerPhone: string;
  fulfillment: FulfillmentType;
  paymentMethod: PaymentMethod;
  address: string | null;
  instructions: string | null;
  items: ManualOrderItemInput[];
}

export interface OrderEditInput {
  branchId: string;
  instructions: string | null;
  address: string | null;
  landmark: string | null;
  entrance: string | null;
  apartment: string | null;
  deliveryInstructions: string | null;
  version: number;
}

export interface OrderFilters {
  search: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  branch: string;
  from: string;
  to: string;
  page: number;
}

export interface OverviewFilters {
  from: string;
  to: string;
  branch: string;
}

export interface Overview {
  revenue: number;
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  pendingPayments: number;
  revenueSeries: { label: string; amount: number }[];
  popularProducts: { id: string; name: string; quantity: number }[];
  recentOrders: OfficeOrder[];
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  branchId: string;
  branchName: string;
  customerName: string;
  method: PaymentMethod;
  status: PaymentStatus;
  expectedAmount: number;
  submittedAt: string;
  receiptPath: string | null;
  ocrAmount: number | null;
  ocrReference: string | null;
  duplicateReceiptWarning: boolean;
  amountMismatchWarning: boolean;
  verifiedByName: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  refundReason: string | null;
  version: number;
}

export interface PaymentFilters {
  status: string;
  method: string;
  branch: string;
  search: string;
  page: number;
}

export type PaymentActionType = 'APPROVE' | 'REJECT' | 'CONFIRM_CASH' | 'REFUND';

export interface Employee {
  id: string;
  fullName: string;
  username: string;
  phone: string;
  role: StaffRole;
  branchId: string | null;
  branchName: string | null;
  active: boolean;
  createdAt: string;
  version: number;
}

export interface EmployeeInput {
  id?: string;
  fullName: string;
  username: string;
  phone: string;
  role: StaffRole;
  branchId: string | null;
  active: boolean;
  initialPassword?: string;
  version?: number;
}

export interface CustomerSummary {
  id: string;
  fullName: string;
  phone: string | null;
  ordersCount: number;
  totalSpent: number;
  bonusBalance: number;
  lastOrderAt: string | null;
}

export interface BonusTransaction {
  id: string;
  customerName: string;
  type: 'EARN' | 'REDEEM' | 'ADJUST' | 'REFERRAL';
  amount: number;
  orderNumber: string | null;
  createdAt: string;
  note: string | null;
}

export interface ReferralRecord {
  id: string;
  referrerName: string;
  refereeName: string;
  status: 'PENDING' | 'REWARDED';
  rewardAmount: number;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  customerName: string;
  orderNumber: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  senderType: 'CUSTOMER' | 'STAFF';
  senderName: string;
  body: string;
  createdAt: string;
}

export interface SupportThreadSummary {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  subject: string;
  status: 'OPEN' | 'CLOSED';
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
}

export interface SupportThreadDetail extends SupportThreadSummary {
  messages: SupportMessage[];
  version: number;
}

export interface CustomerDetail extends CustomerSummary {
  orders: OfficeOrder[];
  bonusTransactions: BonusTransaction[];
  referrals: ReferralRecord[];
  reviews: ReviewRecord[];
  supportThreads: SupportThreadSummary[];
}

export interface PromoCode {
  id: string;
  code: string;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  minOrderAmount: number;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: string | null;
  branchIds: string[];
  branchNames: string[];
  active: boolean;
  version: number;
}

export interface PromoCodeInput {
  id?: string;
  code: string;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  minOrderAmount: number;
  usageLimit: number | null;
  expiresAt: string | null;
  branchIds: string[];
  active: boolean;
  version?: number;
}

export interface BonusOverview {
  enabled: boolean;
  earnPercent: number;
  maxRedeemPercent: number;
  welcomeBonus: number;
  version: number;
  transactions: BonusTransaction[];
}

export interface ReferralOverview {
  enabled: boolean;
  referrerReward: number;
  refereeDiscount: number;
  version: number;
  history: ReferralRecord[];
  reviews: ReviewRecord[];
}

export interface Campaign {
  id: string;
  title: string;
  message: string;
  imageUrl: string | null;
  consentFilter: 'ALL_CONSENTED' | 'ACTIVE_30_DAYS' | 'LOYALTY_ONLY';
  status: 'DRAFT' | 'SENT';
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  createdAt: string;
}

export interface CampaignInput {
  title: string;
  message: string;
  consentFilter: Campaign['consentFilter'];
  imageFile?: File | null;
}

export interface ReportsData {
  dailyRevenue: number;
  weeklyRevenue: number;
  monthlyRevenue: number;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  pendingPaymentsCount: number;
  pendingPaymentsAmount: number;
  paidOrders?: number | undefined;
  activeCustomers?: number | undefined;
  refundTotal: number;
  orderSurchargeTotal?: number | null | undefined;
  discountTotal: number;
  bonusUsedTotal: number;
  revenueSeries: { label: string; amount: number; orders: number }[];
  bestsellers: { id: string; name: string; quantity: number; revenue: number }[];
  paymentBreakdown: { method: PaymentMethod; count: number; amount: number }[];
  branchPerformance: {
    branchId: string;
    branchName: string;
    orders: number;
    revenue: number;
    cancelled: number;
  }[];
}

export interface PaymentSettingsData {
  recipientCard: string;
  recipientName: string;
  cashEnabled: boolean;
  cardTransferEnabled: boolean;
  qrTransferEnabled: boolean;
  qrImageUrl: string | null;
  branchSettings: {
    branchId: string;
    branchName: string;
    cashEnabled: boolean;
    cardTransferEnabled: boolean;
    qrTransferEnabled: boolean;
  }[];
  auditHistory: { id: string; at: string; actorName: string; summary: string }[];
  version: number;
}

export interface PaymentSettingsInput {
  recipientCard: string;
  recipientName: string;
  cashEnabled: boolean;
  cardTransferEnabled: boolean;
  qrTransferEnabled: boolean;
  branchSettings: PaymentSettingsData['branchSettings'];
  qrFile?: File | null;
  version: number;
}

export interface BusinessSettingsData {
  businessName: string;
  brandTagline: string;
  supportPhone: string;
  contactPhoneAvailable?: boolean;
  supportEmail: string;
  address: string;
  deliveryEnabled: boolean;
  defaultDeliveryFee: number;
  defaultMinOrder: number;
  prepTimeMinutes: number;
  version: number;
}

export interface AuditLogEntry {
  id: string;
  at: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  resource: string;
  details: string;
}
