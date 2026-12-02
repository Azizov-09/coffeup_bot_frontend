import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Eye, Phone, Star } from 'lucide-react';
import {
  Button,
  DataTable,
  Dialog,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
  Tabs,
  Unavailable,
} from '../../components/ui';
import { useBusiness } from './businessContext';
import { useAuth } from '../auth/authContext';
import { queryKeys } from '../../lib/query';
import { errorMessage } from '../../lib/http';
import { formatDate, formatMoney, sanitizePhoneHref } from '../../lib/format';
import { OrderTable } from './OrderTable';

export function CustomersPage() {
  const gateway = useBusiness();
  const { session } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const selectedId = searchParams.get('id') ?? '';
  const [detailTab, setDetailTab] = useState<'orders' | 'bonuses' | 'referrals' | 'reviews' | 'support'>('orders');

  const listQuery = useQuery({
    queryKey: queryKeys.customers(search, page),
    queryFn: ({ signal }) => gateway.customers(search, page, signal),
    enabled: gateway.available,
  });

  const detailQuery = useQuery({
    queryKey: queryKeys.customer(selectedId),
    queryFn: ({ signal }) => gateway.customer(selectedId, signal),
    enabled: gateway.available && !!selectedId,
  });

  const customer = detailQuery.data;
  const phoneHref = sanitizePhoneHref(customer?.phone);

  return (
    <>
      <PageHeader
        title="Mijozlar"
        description="Mijozlar ro'yxati, buyurtmalar tarixi, bonuslar, takliflar va murojaatlar."
      />

      <section className="panel">
        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={value => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Mijoz ismi yoki telefon raqami…"
            disabled={!gateway.available}
          />
        </div>

        {!gateway.available ? (
          <Unavailable />
        ) : listQuery.isPending ? (
          <Skeleton rows={5} />
        ) : listQuery.isError ? (
          <ErrorState
            message={errorMessage(listQuery.error)}
            onRetry={() => void listQuery.refetch()}
          />
        ) : (
          <>
            <DataTable
              rows={listQuery.data.items}
              rowKey={row => row.id}
              columns={[
                {
                  key: 'name',
                  title: 'MIJOZ',
                  render: row => (
                    <div className="table-person">
                      <span className="small-avatar">{row.fullName.slice(0, 1)}</span>
                      <span>
                        <strong>{row.fullName}</strong>
                        <small>{row.phone ?? 'Telefon berkitilgan'}</small>
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'orders',
                  title: 'BUYURTMALAR',
                  render: row => `${row.ordersCount} ta`,
                },
                {
                  key: 'spent',
                  title: 'UMUMIY XARID',
                  render: row => <strong className="money">{formatMoney(row.totalSpent)}</strong>,
                },
                {
                  key: 'bonus',
                  title: 'BONUS BALANS',
                  render: row => formatMoney(row.bonusBalance),
                },
                {
                  key: 'last',
                  title: 'OXIRGI BUYURTMA',
                  render: row => <span className="text-muted">{formatDate(row.lastOrderAt)}</span>,
                },
                {
                  key: 'actions',
                  title: 'AMALLAR',
                  render: row => (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setDetailTab('orders');
                        setSearchParams({ id: row.id });
                      }}
                    >
                      <Eye size={15} />
                      Ko'rish
                    </Button>
                  ),
                },
              ]}
              mobileCard={row => (
                <>
                  <div className="card-row">
                    <strong>{row.fullName}</strong>
                    <strong className="money">{formatMoney(row.totalSpent)}</strong>
                  </div>
                  <p className="text-muted">
                    {row.phone ?? 'Telefon berkitilgan'} · {row.ordersCount} ta buyurtma
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDetailTab('orders');
                      setSearchParams({ id: row.id });
                    }}
                  >
                    Tafsilotlar
                  </Button>
                </>
              )}
            />
            <Pagination
              page={listQuery.data.page}
              pages={listQuery.data.pages}
              onChange={setPage}
            />
          </>
        )}
      </section>

      <Dialog
        open={!!selectedId}
        title={customer ? customer.fullName : 'Mijoz tafsilotlari'}
        onClose={() => setSearchParams({})}
        wide
      >
        {detailQuery.isPending ? (
          <Skeleton rows={4} />
        ) : detailQuery.isError ? (
          <ErrorState
            message={errorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          customer && (
            <div className="customer-detail-body">
              <div className="customer-metrics-row">
                <div>
                  <span className="text-muted">Telefon</span>
                  <strong>{customer.phone ?? '—'}</strong>
                </div>
                <div>
                  <span className="text-muted">Buyurtmalar</span>
                  <strong>{customer.ordersCount} ta</strong>
                </div>
                <div>
                  <span className="text-muted">Jami xarid</span>
                  <strong>{formatMoney(customer.totalSpent)}</strong>
                </div>
                <div>
                  <span className="text-muted">Bonus balans</span>
                  <strong>{formatMoney(customer.bonusBalance)}</strong>
                </div>
                {phoneHref && (
                  <a className="button button-primary" href={phoneHref}>
                    <Phone size={15} />
                    Qo'ng'iroq
                  </a>
                )}
              </div>

              <Tabs
                value={session?.role === 'WAITER' ? 'orders' : detailTab}
                onChange={setDetailTab}
                items={
                  session?.role === 'WAITER'
                    ? [{ key: 'orders', label: 'Buyurtmalar', count: customer.orders.length }]
                    : [
                        { key: 'orders', label: 'Buyurtmalar', count: customer.orders.length },
                        { key: 'bonuses', label: 'Bonuslar', count: customer.bonusTransactions.length },
                        { key: 'referrals', label: 'Takliflar', count: customer.referrals.length },
                        { key: 'reviews', label: 'Sharhlar', count: customer.reviews.length },
                        { key: 'support', label: 'Murojaatlar', count: customer.supportThreads.length },
                      ]
                }
              />

              {(session?.role === 'WAITER' || detailTab === 'orders') && (
                <OrderTable orders={customer.orders} />
              )}
              {detailTab === 'bonuses' && (
                <DataTable
                  rows={customer.bonusTransactions}
                  rowKey={row => row.id}
                  columns={[
                    { key: 'type', title: 'TURI', render: row => row.type },
                    {
                      key: 'amount',
                      title: 'MIQDOR',
                      render: row => formatMoney(row.amount),
                    },
                    { key: 'order', title: 'BUYURTMA', render: row => row.orderNumber ?? '—' },
                    { key: 'date', title: 'SANA', render: row => formatDate(row.createdAt) },
                  ]}
                  mobileCard={row => (
                    <div className="card-row">
                      <span>{row.type}</span>
                      <strong>{formatMoney(row.amount)}</strong>
                    </div>
                  )}
                />
              )}
              {detailTab === 'referrals' && (
                <DataTable
                  rows={customer.referrals}
                  rowKey={row => row.id}
                  columns={[
                    { key: 'referee', title: 'TAKLIF QILINGAN', render: row => row.refereeName },
                    { key: 'status', title: 'HOLAT', render: row => row.status },
                    {
                      key: 'reward',
                      title: 'MUKOFOT',
                      render: row => formatMoney(row.rewardAmount),
                    },
                    { key: 'date', title: 'SANA', render: row => formatDate(row.createdAt) },
                  ]}
                  mobileCard={row => (
                    <div className="card-row">
                      <span>{row.refereeName}</span>
                      <strong>{formatMoney(row.rewardAmount)}</strong>
                    </div>
                  )}
                />
              )}
              {detailTab === 'reviews' && (
                <DataTable
                  rows={customer.reviews}
                  rowKey={row => row.id}
                  columns={[
                    { key: 'order', title: 'BUYURTMA', render: row => `#${row.orderNumber}` },
                    {
                      key: 'rating',
                      title: 'BAHO',
                      render: row => (
                        <span className="rating-pill">
                          <Star size={14} /> {row.rating}/5
                        </span>
                      ),
                    },
                    { key: 'comment', title: 'IZOH', render: row => row.comment },
                    { key: 'date', title: 'SANA', render: row => formatDate(row.createdAt) },
                  ]}
                  mobileCard={row => (
                    <>
                      <div className="card-row">
                        <strong>#{row.orderNumber}</strong>
                        <span>{row.rating}/5</span>
                      </div>
                      <p>{row.comment}</p>
                    </>
                  )}
                />
              )}
              {detailTab === 'support' && (
                <DataTable
                  rows={customer.supportThreads}
                  rowKey={row => row.id}
                  columns={[
                    { key: 'subject', title: 'MAVZU', render: row => row.subject },
                    { key: 'status', title: 'HOLAT', render: row => row.status },
                    { key: 'msg', title: 'OXIRGI XABAR', render: row => row.lastMessagePreview },
                    { key: 'date', title: 'VAQT', render: row => formatDate(row.lastMessageAt) },
                  ]}
                  mobileCard={row => (
                    <>
                      <strong>{row.subject}</strong>
                      <p>{row.lastMessagePreview}</p>
                    </>
                  )}
                />
              )}
            </div>
          )
        )}
      </Dialog>
    </>
  );
}
