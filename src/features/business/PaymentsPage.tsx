import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  Check,
  Receipt,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  BranchFilter,
  Button,
  ConfirmationDialog,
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
import { PaymentMethodBadge, StatusBadge } from '../../components/StatusBadge';
import { ReceiptPreview } from '../../components/Media';
import { useAuth } from '../auth/authContext';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate, formatMoney } from '../../lib/format';
import { paymentLabels, paymentMethodLabels } from '../../lib/labels';
import type { PaymentActionType, PaymentRecord } from './types';

interface PendingAction {
  payment: PaymentRecord;
  action: PaymentActionType;
}

export function PaymentsPage() {
  const gateway = useBusiness();
  const { session } = useAuth();
  const client = useQueryClient();
  const notify = useNotify();
  const admin = session?.role === 'ADMIN';

  const [tab, setTab] = useState<'QUEUE' | 'ALL'>('QUEUE');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [branch, setBranch] = useState(session?.branchId ?? '');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [previewPayment, setPreviewPayment] = useState<PaymentRecord | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const effectiveStatus = tab === 'QUEUE' ? 'PENDING_VERIFICATION' : status;

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available && admin,
  });

  const query = useQuery({
    queryKey: queryKeys.payments({
      status: effectiveStatus,
      method,
      branch,
      search,
      page: String(page),
    }),
    queryFn: ({ signal }) =>
      gateway.payments(
        { status: effectiveStatus, method, branch, search, page },
        signal,
      ),
    enabled: gateway.available,
    refetchInterval: 15000,
  });

  const actionMutation = useMutation({
    mutationFn: ({
      payment,
      action,
      reason,
    }: {
      payment: PaymentRecord;
      action: PaymentActionType;
      reason?: string;
    }) =>
      gateway.paymentAction(
        payment.id,
        action,
        {
          ...(action === 'APPROVE' || action === 'CONFIRM_CASH' || action === 'REFUND'
            ? { confirmedFundsChecked: true }
            : {}),
          ...(reason ? { reason } : {}),
          version: payment.version,
        },
        `payment:${payment.id}:${action}:v${payment.version}`,
      ),
    onSuccess: async (_, variables) => {
      finishLogicalOperation(
        `payment:${variables.payment.id}:${variables.action}:v${variables.payment.version}`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ['payments'] }),
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['order', variables.payment.orderId] }),
        client.invalidateQueries({ queryKey: ['deliveries'] }),
        client.invalidateQueries({ queryKey: ['kitchen'] }),
        client.invalidateQueries({ queryKey: ['overview'] }),
        client.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      notify("To'lov holati yangilandi.");
    },
    onError: failure => {
      if (failure instanceof ApiError && failure.status === 409) {
        void query.refetch();
      }
      notify(errorMessage(failure), 'error');
    },
  });

  function dialogConfig(target: PendingAction | null) {
    if (!target) return null;
    const { payment, action } = target;
    switch (action) {
      case 'APPROVE':
        return {
          title: `To'lovni tasdiqlash — #${payment.orderNumber}`,
          description: `Kutilayotgan summa: ${formatMoney(payment.expectedAmount)}.${
            payment.ocrAmount !== null
              ? ` OCR tavsiyaviy summasi: ${formatMoney(payment.ocrAmount)}.`
              : ''
          } Mablag' haqiqatdan ham hisobga tushganini bank ilovasi orqali tekshiring.`,
          financial: true,
          requireReason: false,
          danger: false,
          confirmLabel: "To'lovni tasdiqlash",
        };
      case 'REJECT':
        return {
          title: `Chekni rad etish — #${payment.orderNumber}`,
          description: 'Mijozga tushunarli rad etish sababini kiriting.',
          financial: false,
          requireReason: true,
          danger: true,
          confirmLabel: 'Rad etish',
        };
      case 'CONFIRM_CASH':
        return {
          title: `Naqd to'lovni tasdiqlash — #${payment.orderNumber}`,
          description: `Kassaga ${formatMoney(payment.expectedAmount)} naqd pul qabul qilinganini tasdiqlaysizmi?`,
          financial: true,
          requireReason: false,
          danger: false,
          confirmLabel: 'Naqd pul qabul qilindi',
        };
      case 'REFUND':
        return {
          title: `Qaytarishni rasmiylashtirish — #${payment.orderNumber}`,
          description: `${formatMoney(payment.expectedAmount)} mablag' qaytarilishi sababini kiriting.`,
          financial: true,
          requireReason: true,
          danger: true,
          confirmLabel: 'Qaytarishni saqlash',
        };
    }
  }

  const cfg = dialogConfig(pendingAction);

  return (
    <>
      <PageHeader
        title="To'lovlar va cheklar"
        description="Cheklarni xavfsiz ko'rish, haqiqiy tushumni tekshirish, rad etish va qaytarishlar."
      />

      <section className="panel">
        <div className="panel-toolbar">
          <Tabs
            value={tab}
            onChange={value => {
              setTab(value);
              setPage(1);
            }}
            items={[
              { key: 'QUEUE', label: 'Tekshirish navbati' },
              { key: 'ALL', label: "Barcha to'lovlar" },
            ]}
          />
        </div>

        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={value => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Buyurtma raqami yoki mijoz…"
            disabled={!gateway.available}
          />
          {tab === 'ALL' && (
            <label>
              <span className="sr-only">To'lov holati</span>
              <select
                value={status}
                disabled={!gateway.available}
                onChange={event => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Barcha holatlar</option>
                {Object.entries(paymentLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span className="sr-only">To'lov usuli</span>
            <select
              value={method}
              disabled={!gateway.available}
              onChange={event => {
                setMethod(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Barcha usullar</option>
              {Object.entries(paymentMethodLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {admin && (
            <BranchFilter
              value={branch}
              branches={(branchesQuery.data ?? []).filter(item => !item.archived)}
              onChange={value => {
                setBranch(value);
                setPage(1);
              }}
              disabled={!gateway.available}
            />
          )}
        </div>

        {!gateway.available ? (
          <Unavailable />
        ) : query.isPending ? (
          <Skeleton rows={5} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <>
            <DataTable
              rows={query.data.items}
              rowKey={row => row.id}
              emptyDescription="Tanlangan filtrlar bo'yicha to'lovlar topilmadi."
              columns={[
                {
                  key: 'order',
                  title: 'BUYURTMA',
                  render: row => (
                    <div>
                      <Link
                        className="order-link"
                        to={`/buyurtmalar/${encodeURIComponent(row.orderId)}`}
                      >
                        #{row.orderNumber}
                      </Link>
                      <div className="text-muted">
                        {row.customerName} · {row.branchName}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'method',
                  title: 'USUL VA HOLAT',
                  render: row => (
                    <div className="stack-xs">
                      <PaymentMethodBadge method={row.method} />
                      <StatusBadge status={row.status} />
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  title: 'SUMMA VA OCR',
                  render: row => (
                    <div>
                      <strong className="money">{formatMoney(row.expectedAmount)}</strong>
                      {row.ocrAmount !== null && (
                        <div className="text-muted">
                          OCR (tavsiyaviy): {formatMoney(row.ocrAmount)}
                          {row.ocrReference ? ` · ${row.ocrReference}` : ''}
                        </div>
                      )}
                      {(row.duplicateReceiptWarning || row.amountMismatchWarning) && (
                        <div className="warning-stack">
                          {row.duplicateReceiptWarning && (
                            <span className="status-badge status-danger">
                              <AlertTriangle size={12} /> Takroriy chek ehtimoli
                            </span>
                          )}
                          {row.amountMismatchWarning && (
                            <span className="status-badge status-warning">
                              <AlertTriangle size={12} /> Summa farqi
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'audit',
                  title: 'TEKSHIRUV',
                  render: row => (
                    <div>
                      <div>Yuborildi: {formatDate(row.submittedAt)}</div>
                      {row.verifiedByName && (
                        <small className="text-muted">
                          {row.verifiedByName} · {formatDate(row.verifiedAt)}
                        </small>
                      )}
                      {row.rejectionReason && (
                        <small className="field-error">Sabab: {row.rejectionReason}</small>
                      )}
                      {row.refundReason && (
                        <small className="field-error">Qaytarish: {row.refundReason}</small>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  title: 'AMALLAR',
                  render: row => (
                    <div className="button-row">
                      {row.receiptPath && (
                        <Button variant="secondary" onClick={() => setPreviewPayment(row)}>
                          <Receipt size={15} />
                          Chek
                        </Button>
                      )}
                      {row.status === 'PENDING_VERIFICATION' && (
                        <>
                          <Button
                            onClick={() => setPendingAction({ payment: row, action: 'APPROVE' })}
                          >
                            <Check size={15} />
                            Tasdiqlash
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => setPendingAction({ payment: row, action: 'REJECT' })}
                          >
                            <XCircle size={15} />
                            Rad etish
                          </Button>
                        </>
                      )}
                      {row.method === 'CASH' && row.status === 'UNPAID' && (
                        <Button
                          onClick={() =>
                            setPendingAction({ payment: row, action: 'CONFIRM_CASH' })
                          }
                        >
                          <Banknote size={15} />
                          Naqd qabul
                        </Button>
                      )}
                      {row.status === 'PAID' && (
                        <Button
                          variant="ghost"
                          onClick={() => setPendingAction({ payment: row, action: 'REFUND' })}
                        >
                          <RotateCcw size={15} />
                          Qaytarish
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
              mobileCard={row => (
                <>
                  <div className="card-row">
                    <Link
                      className="order-link"
                      to={`/buyurtmalar/${encodeURIComponent(row.orderId)}`}
                    >
                      #{row.orderNumber}
                    </Link>
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="card-row">
                    <span>{row.customerName}</span>
                    <strong className="money">{formatMoney(row.expectedAmount)}</strong>
                  </div>
                  <div className="card-row">
                    <PaymentMethodBadge method={row.method} />
                    <small>{formatDate(row.submittedAt)}</small>
                  </div>
                  <div className="button-row">
                    {row.receiptPath && (
                      <Button variant="secondary" onClick={() => setPreviewPayment(row)}>
                        Chek
                      </Button>
                    )}
                    {row.status === 'PENDING_VERIFICATION' && (
                      <>
                        <Button
                          onClick={() => setPendingAction({ payment: row, action: 'APPROVE' })}
                        >
                          Tasdiqlash
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => setPendingAction({ payment: row, action: 'REJECT' })}
                        >
                          Rad etish
                        </Button>
                      </>
                    )}
                  </div>
                </>
              )}
            />
            <Pagination page={query.data.page} pages={query.data.pages} onChange={setPage} />
          </>
        )}
      </section>

      <Dialog
        open={previewPayment !== null}
        title={`Chek — #${previewPayment?.orderNumber ?? ''}`}
        onClose={() => setPreviewPayment(null)}
      >
        <ReceiptPreview path={previewPayment?.receiptPath} />
      </Dialog>

      <ConfirmationDialog
        open={cfg !== null}
        title={cfg?.title ?? ''}
        description={cfg?.description ?? ''}
        financial={cfg?.financial ?? false}
        requireReason={cfg?.requireReason ?? false}
        reasonLabel="Sabab"
        confirmLabel={cfg?.confirmLabel ?? 'Tasdiqlash'}
        danger={cfg?.danger ?? false}
        onClose={() => setPendingAction(null)}
        onConfirm={async reason => {
          if (!pendingAction) return;
          await actionMutation.mutateAsync({
            payment: pendingAction.payment,
            action: pendingAction.action,
            ...(reason ? { reason } : {}),
          });
        }}
      />
    </>
  );
}
