import {
  badgeTones,
  fulfillmentLabels,
  orderLabels,
  paymentLabels,
  paymentMethodLabels,
  type FulfillmentType,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from '../lib/labels';

export function StatusBadge({ status }: { status: OrderStatus | PaymentStatus }) {
  const label =
    status in orderLabels
      ? orderLabels[status as OrderStatus]
      : paymentLabels[status as PaymentStatus];
  return <span className={`status-badge status-${badgeTones[status]}`}>{label}</span>;
}

export function PaymentMethodBadge({ method }: { method: PaymentMethod }) {
  return <span className="status-badge status-muted">{paymentMethodLabels[method]}</span>;
}

export function FulfillmentBadge({ type }: { type: FulfillmentType }) {
  return (
    <span className={`status-badge ${type === 'DELIVERY' ? 'status-info' : 'status-muted'}`}>
      {fulfillmentLabels[type]}
    </span>
  );
}

export function ActiveBadge({ active, archived = false }: { active: boolean; archived?: boolean }) {
  if (archived) {
    return <span className="status-badge status-muted">Arxivlangan</span>;
  }
  return (
    <span className={`status-badge ${active ? 'status-success' : 'status-warning'}`}>
      {active ? 'Faol' : 'Nofaol'}
    </span>
  );
}
