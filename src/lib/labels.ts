export type StaffRole = 'ADMIN' | 'OPERATOR' | 'BARISTA' | 'WAITER';

export type OrderStatus =
  | 'NEW'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERING'
  | 'COMPLETED'
  | 'CANCELLED';

export type PaymentMethod = 'CASH' | 'CARD_TRANSFER' | 'QR_TRANSFER';

export type PaymentStatus =
  | 'UNPAID'
  | 'PENDING_VERIFICATION'
  | 'PAID'
  | 'REJECTED'
  | 'REFUNDED';

export type FulfillmentType = 'DELIVERY' | 'PICKUP';

export const roleLabels: Readonly<Record<StaffRole, string>> = {
  ADMIN: 'Administrator',
  OPERATOR: 'Operator',
  BARISTA: 'Barista',
  WAITER: 'Ofitsiant',
};

export const orderLabels: Readonly<Record<OrderStatus, string>> = {
  NEW: 'Yangi',
  ACCEPTED: 'Qabul qilindi',
  PREPARING: 'Tayyorlanmoqda',
  READY: 'Tayyor',
  DELIVERING: 'Yetkazilmoqda',
  COMPLETED: 'Yakunlandi',
  CANCELLED: 'Bekor qilindi',
};

export const paymentLabels: Readonly<Record<PaymentStatus, string>> = {
  UNPAID: "To'lanmagan",
  PENDING_VERIFICATION: 'Tekshirilmoqda',
  PAID: "To'langan",
  REJECTED: 'Rad etilgan',
  REFUNDED: 'Qaytarilgan',
};

export const paymentMethodLabels: Readonly<Record<PaymentMethod, string>> = {
  CASH: 'Naqd pul',
  CARD_TRANSFER: "Kartaga o'tkazma",
  QR_TRANSFER: "QR orqali o'tkazma",
};

export const fulfillmentLabels: Readonly<Record<FulfillmentType, string>> = {
  DELIVERY: 'Yetkazib berish',
  PICKUP: 'Olib ketish',
};

export const badgeTones: Readonly<Record<OrderStatus | PaymentStatus, string>> = {
  NEW: 'info',
  ACCEPTED: 'info',
  PREPARING: 'warning',
  READY: 'success',
  DELIVERING: 'info',
  COMPLETED: 'success',
  CANCELLED: 'danger',
  UNPAID: 'muted',
  PENDING_VERIFICATION: 'warning',
  PAID: 'success',
  REJECTED: 'danger',
  REFUNDED: 'muted',
};
