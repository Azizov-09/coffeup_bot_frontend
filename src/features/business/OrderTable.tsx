import { Link } from 'react-router-dom';
import { DataTable } from '../../components/ui';
import {
  FulfillmentBadge,
  PaymentMethodBadge,
  StatusBadge,
} from '../../components/StatusBadge';
import { formatDate, formatMoney } from '../../lib/format';
import type { OfficeOrder } from './types';

export function OrderTable({ orders }: { orders: OfficeOrder[] }) {
  return (
    <DataTable
      rows={orders}
      rowKey={row => row.id}
      emptyDescription="Buyurtmalar hozircha topilmadi."
      columns={[
        {
          key: 'number',
          title: 'BUYURTMA',
          render: row => (
            <Link className="order-link" to={`/buyurtmalar/${encodeURIComponent(row.id)}`}>
              #{row.number}
            </Link>
          ),
        },
        {
          key: 'customer',
          title: 'MIJOZ',
          render: row => (
            <div className="table-person">
              <span className="small-avatar">{row.customerName.slice(0, 1)}</span>
              <span>
                <strong>{row.customerName}</strong>
                <small>{row.customerPhone ?? 'Telefon berkitilgan'}</small>
              </span>
            </div>
          ),
        },
        {
          key: 'fulfillment',
          title: 'USUL',
          render: row => <FulfillmentBadge type={row.fulfillment} />,
        },
        { key: 'branch', title: 'FILIAL', render: row => row.branchName },
        {
          key: 'total',
          title: 'SUMMA',
          render: row => <strong className="money">{formatMoney(row.total)}</strong>,
        },
        { key: 'status', title: 'HOLAT', render: row => <StatusBadge status={row.status} /> },
        {
          key: 'payment',
          title: "TO'LOV",
          render: row => (
            <div className="stack-xs">
              <StatusBadge status={row.paymentStatus} />
              <PaymentMethodBadge method={row.paymentMethod} />
            </div>
          ),
        },
        {
          key: 'created',
          title: 'VAQT',
          render: row => <span className="text-muted">{formatDate(row.createdAt)}</span>,
        },
      ]}
      mobileCard={row => (
        <>
          <div className="card-row">
            <Link className="order-link" to={`/buyurtmalar/${encodeURIComponent(row.id)}`}>
              #{row.number}
            </Link>
            <StatusBadge status={row.status} />
          </div>
          <div className="card-row">
            <strong>{row.customerName}</strong>
            <strong className="money">{formatMoney(row.total)}</strong>
          </div>
          <div className="card-row">
            <span>{row.branchName}</span>
            <StatusBadge status={row.paymentStatus} />
          </div>
          <small>{formatDate(row.createdAt)}</small>
        </>
      )}
    />
  );
}
