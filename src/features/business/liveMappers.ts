import { z } from 'zod';
import type { components } from '../../types/api.generated';
import type {
  AuditLogEntry,
  BonusTransaction,
  Branch,
  Category,
  CustomerSummary,
  Employee,
  KitchenOrder,
  OfficeOrder,
  OrderActionType,
  OrderDetail,
  OrderLine,
  PaymentRecord,
  Product,
  ProductAddon,
  ProductSize,
  PromoCode,
  ReferralRecord,
  ReviewRecord,
  SupportMessage,
  SupportThreadDetail,
  SupportThreadSummary,
} from './types';

export type ApiOrderOut = Omit<components['schemas']['OrderOut'], 'order_surcharge'> & {
  order_surcharge?: number | null | undefined;
  surcharge?: number | null | undefined;
};
export type ApiBranchOut = components['schemas']['BranchOut'];
export type ApiPaymentOut = components['schemas']['PaymentOut'];
export type ApiReceiptOut = components['schemas']['ReceiptOut'];
export type ApiProductOut = components['schemas']['ProductOut'];
export type ApiCategoryOut = components['schemas']['CategoryOut'];
export type ApiOptionOut = components['schemas']['OptionOut'];
export type ApiUserOut = components['schemas']['UserOut'];
export type ApiPromoOut = components['schemas']['PromoOut'];
export type ApiBonusOut = components['schemas']['BonusOut'];
export type ApiReferralOut = components['schemas']['ReferralOut'];
export type ApiCampaignOut = components['schemas']['CampaignOut'];
export type ApiReviewOut = components['schemas']['ReviewOut'];
export type ApiSupportOut = components['schemas']['SupportOut'];
export type ApiAuditOut = components['schemas']['AuditOut'];
export type ApiHistoryOut = components['schemas']['HistoryOut'];
export type ApiSettingOut = components['schemas']['SettingsOut'];
export type ApiPaymentSettingOut = components['schemas']['PaymentSettingOut'];
export type ApiSummary = components['schemas']['Summary'];
export type ApiMetric = components['schemas']['Metric'];

const anyRecord = z.record(z.string(), z.unknown());

export function pageSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    items: z.array(itemSchema),
    total: z.number().int(),
    page: z.number().int(),
    page_size: z.number().int(),
  });
}

export const branchSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  name: z.string(),
  address: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  phone: z.string().optional().default(''),
  opens_at: z.string().optional().default('08:00'),
  closes_at: z.string().optional().default('23:00'),
  delivery_radius_km: z.number().optional().default(5),
  delivery_fee: z.number().int().optional().default(0),
  minimum_order: z.number().int().optional().default(0),
  active: z.boolean().optional().default(true),
});

export const categorySchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  name: z.string(),
  sort_order: z.number().int().optional().default(1),
  active: z.boolean().optional().default(true),
});

export const optionSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  name: z.string(),
  kind: z.enum(['SYRUP', 'TOPPING', 'INGREDIENT']),
  price: z.number().int(),
  product_ids: z.array(z.string()).optional().default([]),
  active: z.boolean().optional().default(true),
});

export const productSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  category_id: z.string(),
  name: z.string(),
  description: z.string().optional().default(''),
  sort_order: z.number().int().optional().default(0),
  active: z.boolean().optional().default(true),
  menu_visible: z.boolean().optional().default(true),
  price_min: z.number().int().nullable().optional().default(null),
  price_max: z.number().int().nullable().optional().default(null),
  temperatures: z.array(z.enum(['HOT', 'COLD'])).optional().default(['HOT']),
  sugar_levels: z.array(z.number().int()).optional().default([0, 50, 100]),
  flavors: z.array(z.string()).optional().default(['Klassik']),
  variants: z.array(
    z.object({
      size: z.enum(['S', 'M', 'L']),
      price: z.number().int(),
    }),
  ),
  image_url: z.string().nullable().optional().default(null),
});

export const orderItemSchema = z.object({
  id: z.string(),
  product_id: z.string(),
  snapshot: anyRecord,
  quantity: z.number().int(),
  unit_price: z.number().int().nullable(),
});

export const orderOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  number: z.string(),
  customer_id: z.string().nullable(),
  branch_id: z.string(),
  status: z.enum([
    'NEW',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'DELIVERING',
    'COMPLETED',
    'CANCELLED',
  ]),
  fulfillment: z.enum(['DELIVERY', 'PICKUP']),
  address_snapshot: anyRecord.nullable(),
  subtotal: z.number().int().nullable(),
  order_surcharge: z.number().int().nullable().optional(),
  surcharge: z.number().int().nullable().optional(),
  delivery_fee: z.number().int().nullable(),
  discount: z.number().int().nullable(),
  bonus_spent: z.number().int().nullable(),
  total: z.number().int().nullable(),
  notes: z.string(),
  estimated_minutes: z.number().int(),
  payment_id: z.string().nullable(),
  payment_status: z
    .enum(['UNPAID', 'PENDING_VERIFICATION', 'PAID', 'REJECTED', 'REFUNDED'])
    .nullable(),
  items: z.array(orderItemSchema),
});

export const historySchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  actor_id: z.string(),
  status: z.enum([
    'NEW',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'DELIVERING',
    'COMPLETED',
    'CANCELLED',
  ]),
  reason: z.string().optional().default(''),
});

export const paymentOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  order_id: z.string(),
  method: z.enum(['CASH', 'CARD_TRANSFER', 'QR_TRANSFER']),
  status: z.enum(['UNPAID', 'PENDING_VERIFICATION', 'PAID', 'REJECTED', 'REFUNDED']),
  amount: z.number().int(),
  destination_snapshot: anyRecord,
  verifier_id: z.string().nullable(),
  paid_at: z.string().nullable(),
  refunded_at: z.string().nullable(),
  reason: z.string().optional().default(''),
});

export const receiptOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  payment_id: z.string(),
  content_type: z.string(),
  size: z.number().int(),
  status: z.enum(['UNPAID', 'PENDING_VERIFICATION', 'PAID', 'REJECTED', 'REFUNDED']),
  reason: z.string().optional().default(''),
  verifier_id: z.string().nullable(),
  verified_at: z.string().nullable(),
  ocr: anyRecord.optional().default({}),
});

export const userOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  login: z.string().nullable(),
  role: z.enum(['CUSTOMER', 'ADMIN', 'OPERATOR', 'BARISTA', 'WAITER']),
  active: z.boolean(),
  marketing_consent: z.boolean().optional().default(false),
  bonus_balance: z.number().int().optional().default(0),
  telegram_linked: z.boolean().optional().default(false),
  telegram_username: z.string().nullable().optional().default(null),
});

export const promoOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  code: z.string(),
  kind: z.enum(['FIXED', 'PERCENT']),
  value: z.number().int(),
  minimum_order: z.number().int().optional().default(0),
  usage_limit: z.number().int().optional().default(0),
  per_customer_limit: z.number().int().optional().default(1),
  expires_at: z.string(),
  active: z.boolean().optional().default(true),
  uses: z.number().int().optional().default(0),
});

export const bonusOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  user_id: z.string(),
  order_id: z.string().nullable(),
  amount: z.number().int(),
  reason: z.string().optional().default(''),
});

export const referralOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  referrer_id: z.string(),
  customer_id: z.string(),
  rewarded: z.boolean(),
});

export const campaignOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  name: z.string(),
  text: z.string(),
  sent_at: z.string().nullable(),
});

export const reviewOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  order_id: z.string(),
  rating: z.number().int(),
  text: z.string().optional().default(''),
  user_id: z.string(),
});

export const supportOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  text: z.string(),
  user_id: z.string(),
  replies: z.array(anyRecord).optional().default([]),
  closed: z.boolean().optional().default(false),
});

export const auditOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  actor_id: z.string(),
  action: z.string(),
  resource_id: z.string(),
  details: anyRecord,
});

export const settingsOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  bonus_percent: z.number().int(),
  referral_reward: z.number().int(),
  contact_phone: z.string().nullable().optional(),
});

export const paymentSettingOutSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  created_at: z.string(),
  method: z.enum(['CASH', 'CARD_TRANSFER', 'QR_TRANSFER']),
  recipient: z.string(),
  card_number: z.string(),
  qr_url: z.string().nullable().optional().default(null),
  active: z.boolean(),
});

export const summarySchema = z.object({
  orders: z.number().int(),
  collected_revenue: z.number().int(),
  refunded: z.number().int(),
  unpaid: z.number().int(),
  paid_orders: z.number().int().optional(),
  average_order_value: z.number().int().optional(),
  active_customers: z.number().int().optional(),
  discount_total: z.number().int().optional(),
  bonus_spent_total: z.number().int().optional(),
  order_surcharge_total: z.number().int().nullable().optional(),
  surcharge_total: z.number().int().nullable().optional(),
  order_status_counts: z.record(z.string(), z.number().int()).optional(),
  payment_method_revenue: z.record(z.string(), z.number().int()).optional(),
});

export const metricSchema = z.object({
  key: z.string(),
  orders: z.number().int(),
  revenue: z.number().int(),
  quantity: z.number().int().nullable().optional(),
});

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function mapBranch(b: ApiBranchOut): Branch {
  return {
    id: b.id,
    name: b.name,
    address: b.address,
    phone: b.phone ?? '',
    latitude: b.latitude,
    longitude: b.longitude,
    openingHours: `${b.opens_at ?? '08:00'} - ${b.closes_at ?? '23:00'}`,
    active: b.active ?? true,
    archived: !(b.active ?? true),
    deliveryEnabled: true,
    pickupEnabled: true,
    deliveryFee: b.delivery_fee ?? 0,
    minOrderAmount: b.minimum_order ?? 0,
    employeeNames: [],
    version: b.version,
  };
}

export function mapCategory(c: ApiCategoryOut): Category {
  return {
    id: c.id,
    name: c.name,
    sortOrder: c.sort_order ?? 1,
    active: c.active ?? true,
    archived: !(c.active ?? true),
    productCount: 0,
    version: c.version,
  };
}

export function mapAddon(o: ApiOptionOut): ProductAddon {
  return {
    id: o.id,
    kind: o.kind,
    name: o.name,
    price: o.price,
    active: o.active ?? true,
    archived: !(o.active ?? true),
    version: o.version,
  };
}

export function mapProduct(
  p: ApiProductOut,
  categories: Map<string, string>,
  addonsByProduct: Map<string, string[]>,
): Product {
  const sizes: ProductSize[] = ['S', 'M', 'L'];
  const temps = p.temperatures ?? ['HOT'];
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? '',
    categoryId: p.category_id,
    categoryName: categories.get(p.category_id) ?? 'Kategoriya',
    imageUrl: p.image_url ? `/api/v1/products/${encodeURIComponent(p.id)}/image` : null,
    active: p.active ?? true,
    archived: !(p.active ?? true),
    hotAvailable: temps.includes('HOT'),
    coldAvailable: temps.includes('COLD'),
    variants: sizes.map(size => {
      const found = p.variants.find(v => v.size === size);
      return { size, enabled: !!found, price: found?.price ?? 0 };
    }),
    sugarLevels: (p.sugar_levels ?? []).map(s => String(s)),
    flavors: p.flavors ?? ['Klassik'],
    addonIds: addonsByProduct.get(p.id) ?? [],
    branchIds: [],
    version: p.version,
  };
}

export function mapOrderLine(item: ApiOrderOut['items'][number], includePrices: boolean): OrderLine {
  const snap = item.snapshot;
  const rawOptions = snap.options ?? snap.additions;
  const additions = Array.isArray(rawOptions)
    ? rawOptions
        .map(entry =>
          typeof entry === 'string'
            ? entry
            : entry && typeof entry === 'object' && 'name' in entry
              ? str((entry as { name?: unknown }).name)
              : null,
        )
        .filter((x): x is string => x !== null)
    : [];

  const sugarRaw = snap.sugar;
  const sugar =
    typeof sugarRaw === 'number'
      ? `${sugarRaw}%`
      : typeof sugarRaw === 'string'
        ? sugarRaw
        : null;

  return {
    name: str(snap.name) ?? str(snap.product_name) ?? item.product_id,
    quantity: item.quantity,
    size: str(snap.size),
    ...(str(snap.flavor) ? { flavor: str(snap.flavor) } : {}),
    temperature: str(snap.temperature),
    sugar,
    additions,
    instructions: str(snap.notes) ?? str(snap.instructions),
    ...(includePrices && item.unit_price !== null
      ? { unitPrice: item.unit_price, lineTotal: item.unit_price * item.quantity }
      : {}),
  };
}

export function allowedOrderActions(
  status: ApiOrderOut['status'],
  fulfillment: ApiOrderOut['fulfillment'],
): OrderActionType[] {
  switch (status) {
    case 'NEW':
      return ['ACCEPT', 'CANCEL'];
    case 'ACCEPTED':
      return ['START_PREP', 'CANCEL'];
    case 'PREPARING':
      return ['READY', 'CANCEL'];
    case 'READY':
      return fulfillment === 'DELIVERY' ? ['DISPATCH', 'CANCEL'] : ['COMPLETE', 'CANCEL'];
    case 'DELIVERING':
      return ['COMPLETE', 'CANCEL'];
    default:
      return [];
  }
}

export function mapOfficeOrder(
  o: ApiOrderOut,
  branchMap: Map<string, string>,
  paymentMethod: PaymentRecord['method'] = 'CASH',
): OfficeOrder {
  const snap = o.address_snapshot;
  const customerName =
    str(snap?.customer_name) ?? str(snap?.label) ?? str(snap?.name) ?? (o.customer_id ? `Mijoz ${o.customer_id.slice(0, 6)}` : 'Mijoz');
  const customerPhone = str(snap?.phone) ?? str(snap?.customer_phone);
  const orderSurcharge = o.order_surcharge ?? o.surcharge;
  return {
    id: o.id,
    number: o.number,
    customerName,
    customerPhone,
    branchId: o.branch_id,
    branchName: branchMap.get(o.branch_id) ?? o.branch_id,
    status: o.status,
    paymentStatus: o.payment_status ?? 'UNPAID',
    paymentMethod,
    ...(typeof orderSurcharge === 'number' ? { orderSurcharge } : {}),
    total: o.total ?? 0,
    createdAt: o.created_at,
    fulfillment: o.fulfillment,
  };
}

export function mapOrderDetail(
  o: ApiOrderOut,
  branchMap: Map<string, string>,
  history: ApiHistoryOut[],
  payment: ApiPaymentOut | null,
  receipt: ApiReceiptOut | null,
): OrderDetail {
  const office = mapOfficeOrder(o, branchMap, payment?.method ?? 'CASH');
  const snap = o.address_snapshot;
  const branchName = branchMap.get(o.branch_id) ?? o.branch_id;
  return {
    ...office,
    customerId: o.customer_id,
    subtotal: o.subtotal ?? 0,
    deliveryFee: o.delivery_fee ?? 0,
    discountAmount: o.discount ?? 0,
    bonusUsed: o.bonus_spent ?? 0,
    prepMinutes: o.estimated_minutes ?? null,
    instructions: str(o.notes),
    lines: o.items.map(item => mapOrderLine(item, true)),
    timeline: history.length
      ? history.map(h => ({
          status: h.status,
          at: h.created_at,
          actorName: h.actor_id,
          note: str(h.reason),
        }))
      : [{ status: o.status, at: o.created_at, actorName: 'Tizim', note: null }],
    geo: {
      fulfillment: o.fulfillment,
      address: str(snap?.address),
      latitude: num(snap?.latitude),
      longitude: num(snap?.longitude),
      landmark: str(snap?.landmark),
      entrance: str(snap?.entrance),
      apartment: str(snap?.apartment),
      deliveryInstructions: str(snap?.instructions),
      branchName,
      customerPhone: office.customerPhone,
    },
    paymentId: o.payment_id,
    receiptPath: receipt ? `/api/v1/receipts/${encodeURIComponent(receipt.id)}/file` : null,
    allowedActions: allowedOrderActions(o.status, o.fulfillment),
    canEdit: o.status === 'NEW' || o.status === 'ACCEPTED',
    version: o.version,
  };
}

export function mapKitchenOrder(o: ApiOrderOut): KitchenOrder | null {
  if (o.status !== 'ACCEPTED' && o.status !== 'PREPARING' && o.status !== 'READY') {
    return null;
  }
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    createdAt: o.created_at,
    lines: o.items.map(item => mapOrderLine(item, false)),
    instructions: str(o.notes),
    allowedActions:
      o.status === 'ACCEPTED' ? ['START'] : o.status === 'PREPARING' ? ['READY'] : [],
    version: o.version,
  };
}

export function mapPayment(
  p: ApiPaymentOut,
  orderMap: Map<string, { number: string; branchId: string; branchName: string; customerName: string }>,
  receipt: ApiReceiptOut | null,
): PaymentRecord {
  const orderInfo = orderMap.get(p.order_id);
  const ocr = receipt?.ocr;
  const ocrAmount = num(ocr?.amount ?? ocr?.extracted_amount);
  const ocrReference = str(ocr?.reference ?? ocr?.transaction_id);
  const duplicateReceiptWarning = Boolean(ocr?.duplicate ?? ocr?.duplicate_warning);
  const amountMismatchWarning =
    Boolean(ocr?.mismatch ?? ocr?.amount_mismatch) ||
    (ocrAmount !== null && ocrAmount !== p.amount);

  return {
    id: p.id,
    orderId: p.order_id,
    orderNumber: orderInfo?.number ?? p.order_id.slice(0, 8),
    branchId: orderInfo?.branchId ?? '',
    branchName: orderInfo?.branchName ?? '—',
    customerName: orderInfo?.customerName ?? 'Mijoz',
    method: p.method,
    status: p.status,
    expectedAmount: p.amount,
    submittedAt: receipt?.created_at ?? p.created_at,
    receiptPath: receipt ? `/api/v1/receipts/${encodeURIComponent(receipt.id)}/file` : null,
    ocrAmount,
    ocrReference,
    duplicateReceiptWarning,
    amountMismatchWarning,
    verifiedByName: p.verifier_id,
    verifiedAt: receipt?.verified_at ?? p.paid_at ?? p.refunded_at,
    rejectionReason: p.status === 'REJECTED' ? str(p.reason) : null,
    refundReason: p.status === 'REFUNDED' ? str(p.reason) : null,
    version: p.version,
  };
}

export function mapEmployee(u: ApiUserOut): Employee {
  return {
    id: u.id,
    fullName: u.name,
    username: u.login ?? u.phone ?? u.id,
    phone: u.phone ?? '',
    role: u.role === 'CUSTOMER' ? 'OPERATOR' : u.role,
    branchId: null,
    branchName: null,
    active: u.active,
    createdAt: u.created_at,
    version: u.version,
  };
}

export function mapCustomerSummary(u: ApiUserOut): CustomerSummary {
  return {
    id: u.id,
    fullName: u.name,
    phone: u.phone,
    ordersCount: 0,
    totalSpent: 0,
    bonusBalance: u.bonus_balance ?? 0,
    lastOrderAt: null,
  };
}

export function mapPromo(p: ApiPromoOut): PromoCode {
  return {
    id: p.id,
    code: p.code,
    discountType: p.kind,
    discountValue: p.value,
    minOrderAmount: p.minimum_order ?? 0,
    usageLimit: p.usage_limit && p.usage_limit > 0 ? p.usage_limit : null,
    usedCount: p.uses ?? 0,
    expiresAt: p.expires_at,
    branchIds: [],
    branchNames: [],
    active: p.active ?? true,
    version: p.version,
  };
}

export function mapBonusTx(b: ApiBonusOut): BonusTransaction {
  return {
    id: b.id,
    customerName: b.user_id,
    type: b.amount >= 0 ? 'EARN' : 'REDEEM',
    amount: Math.abs(b.amount),
    orderNumber: b.order_id,
    createdAt: b.created_at,
    note: str(b.reason),
  };
}

export function mapReferral(r: ApiReferralOut): ReferralRecord {
  return {
    id: r.id,
    referrerName: r.referrer_id,
    refereeName: r.customer_id,
    status: r.rewarded ? 'REWARDED' : 'PENDING',
    rewardAmount: 0,
    createdAt: r.created_at,
  };
}

export function mapReview(r: ApiReviewOut): ReviewRecord {
  return {
    id: r.id,
    customerName: r.user_id,
    orderNumber: r.order_id,
    rating: r.rating,
    comment: r.text ?? '',
    createdAt: r.created_at,
  };
}

export function mapSupportThread(s: ApiSupportOut): SupportThreadDetail {
  const replies: SupportMessage[] = (s.replies ?? []).map((entry, idx) => ({
    id: str(entry.id) ?? `${s.id}-r-${idx}`,
    senderType: str(entry.sender_type) === 'CUSTOMER' ? 'CUSTOMER' : 'STAFF',
    senderName: str(entry.actor_id) ?? str(entry.sender_name) ?? 'Operator',
    body: str(entry.text) ?? str(entry.body) ?? '',
    createdAt: str(entry.created_at) ?? s.created_at,
  }));
  const messages: SupportMessage[] = [
    {
      id: `${s.id}-init`,
      senderType: 'CUSTOMER',
      senderName: s.user_id,
      body: s.text,
      createdAt: s.created_at,
    },
    ...replies,
  ];
  const last = messages[messages.length - 1]!;
  return {
    id: s.id,
    customerId: s.user_id,
    customerName: s.user_id,
    customerPhone: null,
    subject: s.text.slice(0, 48),
    status: s.closed ? 'CLOSED' : 'OPEN',
    unreadCount: !s.closed && replies.length === 0 ? 1 : 0,
    lastMessageAt: last.createdAt,
    lastMessagePreview: last.body,
    messages,
    version: s.version,
  };
}

export function mapSupportSummary(s: ApiSupportOut): SupportThreadSummary {
  const detail = mapSupportThread(s);
  return {
    id: detail.id,
    customerId: detail.customerId,
    customerName: detail.customerName,
    customerPhone: detail.customerPhone,
    subject: detail.subject,
    status: detail.status,
    unreadCount: detail.unreadCount,
    lastMessageAt: detail.lastMessageAt,
    lastMessagePreview: detail.lastMessagePreview,
  };
}

export function mapAuditLog(a: ApiAuditOut): AuditLogEntry {
  return {
    id: a.id,
    at: a.created_at,
    actorName: a.actor_id,
    actorRole: 'ADMIN',
    action: a.action,
    resource: a.resource_id,
    details: JSON.stringify(a.details),
  };
}
