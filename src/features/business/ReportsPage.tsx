import { Suspense, lazy, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  BranchFilter,
  Button,
  DataTable,
  DateRangeFilter,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { PaymentMethodBadge } from '../../components/StatusBadge';
import { useBusiness } from './businessContext';
import { queryKeys } from '../../lib/query';
import { errorMessage } from '../../lib/http';
import { formatMoney } from '../../lib/format';
import { downloadCsv } from '../../lib/files';
import { paymentMethodLabels } from '../../lib/labels';

const RevenueAreaChart = lazy(() =>
  import('./RevenueChart').then(m => ({ default: m.RevenueAreaChart })),
);
const BestsellersBarChart = lazy(() =>
  import('./RevenueChart').then(m => ({ default: m.BestsellersBarChart })),
);

export function ReportsPage() {
  const gateway = useBusiness();
  const [branch, setBranch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const validDates = !from || !to || from <= to;

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available,
  });

  const query = useQuery({
    queryKey: queryKeys.reports(branch, from, to),
    queryFn: ({ signal }) => gateway.reports({ branch, from, to }, signal),
    enabled: gateway.available && validDates,
    refetchInterval: 30000,
  });

  const data = query.data;

  function exportReportCsv() {
    if (!data) return;
    downloadCsv(
      `coffeeup-hisobot-${from || 'barchasi'}-${to || 'bugun'}.csv`,
      ['Filial', 'Buyurtmalar', 'Bekor qilingan', 'Tasdiqlangan tushum (UZS)'],
      data.branchPerformance.map(row => [
        row.branchName,
        row.orders,
        row.cancelled,
        row.revenue,
      ]),
    );
  }

  return (
    <>
      <PageHeader
        title="Hisobotlar"
        description="Faqat tasdiqlangan to'lovlar asosida moliyaviy va filial ko'rsatkichlari."
        action={
          <div className="toolbar-actions">
            <BranchFilter
              value={branch}
              branches={(branchesQuery.data ?? []).filter(item => !item.archived)}
              onChange={setBranch}
              disabled={!gateway.available}
            />
            <DateRangeFilter
              from={from}
              to={to}
              onFromChange={setFrom}
              onToChange={setTo}
              disabled={!gateway.available}
            />
            <Button variant="secondary" disabled={!data} onClick={exportReportCsv}>
              <Download size={16} />
              CSV eksport
            </Button>
          </div>
        }
      />

      {!validDates && (
        <p className="form-error" role="alert">
          Boshlanish sanasi tugash sanasidan keyin bo'lmasin.
        </p>
      )}

      {!gateway.available ? (
        <section className="panel resource-panel">
          <Unavailable />
        </section>
      ) : query.isPending ? (
        <section className="panel">
          <Skeleton rows={6} />
        </section>
      ) : query.isError ? (
        <section className="panel">
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        </section>
      ) : (
        data && (
          <div className="settings-stack">
            <section className="stats-grid">
              <article className="stat-card">
                <div className="stat-top">Kunlik tushum</div>
                <div className="stat-value">{formatMoney(data.dailyRevenue)}</div>
                <p>Tasdiqlangan to'lovlar</p>
              </article>
              <article className="stat-card">
                <div className="stat-top">Haftalik tushum</div>
                <div className="stat-value">{formatMoney(data.weeklyRevenue)}</div>
                <p>Oxirgi 7 kun</p>
              </article>
              <article className="stat-card">
                <div className="stat-top">Oylik tushum</div>
                <div className="stat-value">{formatMoney(data.monthlyRevenue)}</div>
                <p>Oxirgi 30 kun</p>
              </article>
              <article className="stat-card">
                <div className="stat-top">O'rtacha chek</div>
                <div className="stat-value">{formatMoney(data.averageOrderValue)}</div>
                <p>
                  Jami: {data.totalOrders} · Yakunlandi: {data.completedOrders} · Bekor:{' '}
                  {data.cancelledOrders}
                </p>
              </article>
            </section>

            <section className="stats-grid">
              <article className="stat-card">
                <div className="stat-top">Tekshirilayotgan to'lovlar</div>
                <div className="stat-value">{formatMoney(data.pendingPaymentsAmount)}</div>
                <p>{data.pendingPaymentsCount} ta chek (tushumga kiritilmagan)</p>
              </article>
              <article className="stat-card">
                <div className="stat-top">Qaytarishlar</div>
                <div className="stat-value">{formatMoney(data.refundTotal)}</div>
                <p>Tasdiqlangan qaytarishlar</p>
              </article>
              <article className="stat-card">
                <div className="stat-top">Promo chegirmalar</div>
                <div className="stat-value">{formatMoney(data.discountTotal)}</div>
                <p>Promo-kodlar orqali</p>
              </article>
              <article className="stat-card">
                <div className="stat-top">Sarflangan bonuslar</div>
                <div className="stat-value">{formatMoney(data.bonusUsedTotal)}</div>
                <p>Mijozlar bonusi</p>
              </article>
              {typeof data.orderSurchargeTotal === 'number' && (
                <article className="stat-card">
                  <div className="stat-top">Buyurtma ustamasi</div>
                  <div className="stat-value">{formatMoney(data.orderSurchargeTotal)}</div>
                  <p>Backend hisoblagan ustama</p>
                </article>
              )}
            </section>

            <div className="dashboard-main-grid">
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Tushum dinamikasi</h2>
                    <p>Faqat tasdiqlangan (PAID) to'lovlar</p>
                  </div>
                </div>
                {data.revenueSeries.length ? (
                  <Suspense fallback={<Skeleton rows={4} />}>
                    <RevenueAreaChart data={data.revenueSeries} stroke="#3B2418" fill="#EEDFCC" />
                  </Suspense>
                ) : (
                  <EmptyState title="Grafik ma'lumotlari yo'q" />
                )}
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Eng ko'p sotilgan mahsulotlar</h2>
                    <p>Miqdor bo'yicha reyting</p>
                  </div>
                </div>
                {data.bestsellers.length ? (
                  <Suspense fallback={<Skeleton rows={4} />}>
                    <BestsellersBarChart data={data.bestsellers.slice(0, 6)} />
                  </Suspense>
                ) : (
                  <EmptyState title="Sotuvlar yo'q" />
                )}
              </section>
            </div>

            <div className="dashboard-bottom-grid">
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Filiallar samaradorligi</h2>
                    <p>Buyurtmalar va tasdiqlangan tushum</p>
                  </div>
                </div>
                <DataTable
                  rows={data.branchPerformance}
                  rowKey={row => row.branchId}
                  columns={[
                    { key: 'name', title: 'FILIAL', render: row => <strong>{row.branchName}</strong> },
                    { key: 'orders', title: 'BUYURTMALAR', render: row => row.orders },
                    { key: 'cancelled', title: 'BEKOR', render: row => row.cancelled },
                    {
                      key: 'revenue',
                      title: 'TUSHUM',
                      render: row => <strong className="money">{formatMoney(row.revenue)}</strong>,
                    },
                  ]}
                  mobileCard={row => (
                    <>
                      <div className="card-row">
                        <strong>{row.branchName}</strong>
                        <strong className="money">{formatMoney(row.revenue)}</strong>
                      </div>
                      <p className="text-muted">
                        Buyurtmalar: {row.orders} · Bekor: {row.cancelled}
                      </p>
                    </>
                  )}
                />
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>To'lov usullari</h2>
                    <p>Tasdiqlangan tushum taqsimoti</p>
                  </div>
                </div>
                <DataTable
                  rows={data.paymentBreakdown}
                  rowKey={row => row.method}
                  columns={[
                    {
                      key: 'method',
                      title: 'USUL',
                      render: row => <PaymentMethodBadge method={row.method} />,
                    },
                    { key: 'count', title: 'SONI', render: row => (row.count > 0 ? row.count : '—') },
                    {
                      key: 'amount',
                      title: 'SUMMA',
                      render: row => <strong className="money">{formatMoney(row.amount)}</strong>,
                    },
                  ]}
                  mobileCard={row => (
                    <div className="card-row">
                      <span>{paymentMethodLabels[row.method]}</span>
                      <strong className="money">{formatMoney(row.amount)}</strong>
                    </div>
                  )}
                />
              </section>
            </div>
          </div>
        )
      )}
    </>
  );
}
