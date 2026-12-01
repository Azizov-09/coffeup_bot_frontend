import { Suspense, lazy, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  CheckCheck,
  Clock3,
  Coffee,
  CreditCard,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  BranchFilter,
  DateRangeFilter,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { useAuth } from '../auth/authContext';
import { useBusiness } from './businessContext';
import { queryKeys } from '../../lib/query';
import { errorMessage } from '../../lib/http';
import { formatMoney } from '../../lib/format';
import { OrderTable } from './OrderTable';

const RevenueAreaChart = lazy(() =>
  import('./RevenueChart').then(m => ({ default: m.RevenueAreaChart })),
);

export function DashboardPage() {
  const gateway = useBusiness();
  const { session } = useAuth();
  const admin = session?.role === 'ADMIN';
  const [branch, setBranch] = useState(session?.branchId ?? '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const validDates = !from || !to || from <= to;

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available && admin,
  });

  const query = useQuery({
    queryKey: queryKeys.overview(branch, from, to),
    queryFn: ({ signal }) => gateway.overview({ branch, from, to }, signal),
    enabled: gateway.available && validDates,
    refetchInterval: 30000,
  });

  const data = query.data;
  const stats = [
    ...(admin
      ? [
          {
            label: "Yig'ilgan tushum",
            value: formatMoney(data?.revenue ?? null),
            icon: Wallet,
            tone: 'brown',
            note: "Faqat tasdiqlangan to'lovlar",
          },
        ]
      : []),
    {
      label: 'Buyurtmalar',
      value: data?.totalOrders ?? '—',
      icon: ShoppingBag,
      tone: 'blue',
      note: "Tanlangan davr bo'yicha",
    },
    {
      label: 'Faol buyurtmalar',
      value: data?.activeOrders ?? '—',
      icon: Clock3,
      tone: 'amber',
      note: 'Jamoa nazoratida',
    },
    {
      label: 'Yakunlangan',
      value: data?.completedOrders ?? '—',
      icon: CheckCheck,
      tone: 'green',
      note: 'Muvaffaqiyatli buyurtmalar',
    },
    ...(!admin
      ? [
          {
            label: 'Chek tasdigʻi kutilmoqda',
            value: data?.pendingPayments ?? '—',
            icon: CreditCard,
            tone: 'brown',
            note: "To'lovlarni tekshirish",
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Bosh sahifa"
        description={`Xush kelibsiz${session ? `, ${session.displayName}` : ''}. Ish kuningizni bir joyda boshqaring.`}
        action={
          <div className="toolbar-actions">
            {admin && (
              <BranchFilter
                value={branch}
                branches={branchesQuery.data ?? []}
                onChange={setBranch}
                disabled={!gateway.available}
              />
            )}
            <DateRangeFilter
              from={from}
              to={to}
              onFromChange={setFrom}
              onToChange={setTo}
              disabled={!gateway.available}
            />
          </div>
        }
      />

      {!validDates && (
        <p className="form-error" role="alert">
          Boshlanish sanasi tugash sanasidan keyin bo'lmasin.
        </p>
      )}
      {!gateway.available && (
        <div className="integration-banner">
          <span className="connection-dot" />
          <span>Ulanish kutilmoqda</span>
          <p>Haqiqiy ko'rsatkichlar xizmat ishga tushgach ko'rinadi.</p>
        </div>
      )}
      {query.isError && (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      )}

      <div className="quick-actions">
        <Link className="button button-primary" to={admin ? '/buyurtmalar?yangi=1' : '/yangi-buyurtmalar'}>
          <Plus size={16} />
          {admin ? "Qo'lda buyurtma yaratish" : 'Yangi buyurtmalar'}
        </Link>
        <Link className="button button-secondary" to="/tolovlar">
          <CreditCard size={16} />
          Cheklarni tekshirish
          {typeof data?.pendingPayments === 'number' && data.pendingPayments > 0 && (
            <span className="count-badge">{data.pendingPayments}</span>
          )}
        </Link>
        {admin ? (
          <Link className="button button-secondary" to="/mahsulotlar">
            <Coffee size={16} />
            Mahsulotlar katalogi
          </Link>
        ) : (
          <Link className="button button-secondary" to="/yetkazib-berish">
            <Truck size={16} />
            Yetkazib berish
          </Link>
        )}
      </div>

      <section className="stats-grid" aria-label="Asosiy ko'rsatkichlar">
        {stats.map(stat => (
          <article className="stat-card" key={stat.label}>
            <div className="stat-top">
              <span>{stat.label}</span>
              <span className={`stat-icon ${stat.tone}`}>
                <stat.icon size={19} />
              </span>
            </div>
            <div className="stat-value">
              {query.isFetching && !data ? (
                <span className="skeleton inline-skeleton" />
              ) : (
                stat.value
              )}
            </div>
            <p>{stat.note}</p>
          </article>
        ))}
      </section>

      <div className="dashboard-main-grid">
        <section className="panel revenue-panel">
          <div className="panel-heading">
            <div>
              <h2>{admin ? 'Tushum dinamikasi' : 'Buyurtmalar nazorati'}</h2>
              <p>{admin ? "Tasdiqlangan mablag'lar bo'yicha" : 'Joriy jarayonlar holati'}</p>
            </div>
            <span className="panel-label">{admin ? 'UZS' : 'BUYURTMALAR'}</span>
          </div>
          {query.isFetching && !data ? (
            <Skeleton rows={4} />
          ) : !gateway.available ? (
            <div className="chart-unavailable">
              <div className="chart-grid" aria-hidden="true" />
              <Unavailable compact />
            </div>
          ) : admin && data?.revenueSeries.length ? (
            <Suspense fallback={<Skeleton rows={4} />}>
              <RevenueAreaChart data={data.revenueSeries} />
            </Suspense>
          ) : (
            <EmptyState
              title={admin ? "Bu davrda tushum yo'q" : "Faoliyat shu yerda ko'rinadi"}
              description="Boshqa davrni tanlang yoki yangi buyurtmalarni kuting."
            />
          )}
        </section>

        <section className="panel attention-panel">
          <div className="panel-heading">
            <div>
              <h2>E'tibor talab qiladi</h2>
              <p>Kunlik ishlar nazorati</p>
            </div>
            <SlidersHorizontal size={18} />
          </div>
          <Link to="/tolovlar" className="attention-item">
            <span className="attention-icon">
              <CreditCard size={21} />
            </span>
            <div>
              <strong>To'lovlarni tekshirish</strong>
              <p>Tasdiq kutilayotgan cheklar</p>
            </div>
            <span className="count-badge">{data?.pendingPayments ?? '—'}</span>
          </Link>
          <Link to={admin ? '/buyurtmalar' : '/yangi-buyurtmalar'} className="attention-item">
            <span className="attention-icon">
              <ShoppingBag size={21} />
            </span>
            <div>
              <strong>Buyurtmalar</strong>
              <p>Jarayonlarni kuzatish</p>
            </div>
            <span className="count-badge">{data?.activeOrders ?? '—'}</span>
          </Link>
          <div className="daily-note">
            <Coffee size={24} />
            <h3>Har bir buyurtma muhim.</h3>
            <p>Yaxshi xizmat — tafsilotlarga e'tibordan boshlanadi.</p>
          </div>
        </section>
      </div>

      <div className="dashboard-bottom-grid">
        <section className="panel recent-orders">
          <div className="panel-heading">
            <div>
              <h2>So'nggi buyurtmalar</h2>
              <p>Eng yangi buyurtmalar holati</p>
            </div>
            <Link className="text-link" to={admin ? '/buyurtmalar' : '/faol-buyurtmalar'}>
              Barchasini ko'rish
            </Link>
          </div>
          {query.isFetching && !data ? (
            <Skeleton />
          ) : !gateway.available ? (
            <Unavailable />
          ) : (
            <OrderTable orders={data?.recentOrders ?? []} />
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Ommabop mahsulotlar</h2>
              <p>Mijozlar tanlovi</p>
            </div>
            <Coffee size={20} />
          </div>
          {!gateway.available ? (
            <Unavailable />
          ) : data?.popularProducts.length ? (
            <div className="popular-list">
              {data.popularProducts.map(product => (
                <div className="popular-item" key={product.id}>
                  <span className="product-thumb">
                    <Coffee size={23} />
                  </span>
                  <strong>{product.name}</strong>
                  <span>{product.quantity} dona</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Sotuvlar hali yo'q"
              description="Mahsulotlar bo'yicha natijalar shu yerda ko'rinadi."
            />
          )}
        </section>
      </div>
    </>
  );
}
