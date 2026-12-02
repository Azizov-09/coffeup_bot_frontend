import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock3, Edit3, Receipt } from 'lucide-react';
import {
  Button,
  ConfirmationDialog,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import {
  FulfillmentBadge,
  PaymentMethodBadge,
  StatusBadge,
} from '../../components/StatusBadge';
import { LocationCard } from '../../components/LocationCard';
import { ReceiptPreview } from '../../components/Media';
import { useAuth } from '../auth/authContext';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate, formatMoney } from '../../lib/format';
import { orderLabels } from '../../lib/labels';
import type { OrderActionType, OrderDetail } from './types';

const actionMeta: Record<
  Exclude<OrderActionType, 'CANCEL'>,
  { label: string; variant: 'primary' | 'secondary' }
> = {
  ACCEPT: { label: 'Qabul qilish', variant: 'primary' },
  START_PREP: { label: 'Tayyorlashni boshlash', variant: 'primary' },
  READY: { label: 'Tayyor', variant: 'primary' },
  DISPATCH: { label: 'Yetkazishga chiqarish', variant: 'primary' },
  COMPLETE: { label: 'Yakunlash', variant: 'primary' },
};

export function OrderDetailPage() {
  const { id = '' } = useParams();
  const gateway = useBusiness();
  const { session } = useAuth();
  const client = useQueryClient();
  const notify = useNotify();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [branchId, setBranchId] = useState('');
  const [instructions, setInstructions] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [entrance, setEntrance] = useState('');
  const [apartment, setApartment] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.order(id),
    queryFn: ({ signal }) => gateway.order(id, signal),
    enabled: gateway.available && !!id,
    refetchInterval: 10000,
  });

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available && editOpen,
  });

  const actionMutation = useMutation({
    mutationFn: ({
      order,
      action,
      reason,
    }: {
      order: OrderDetail;
      action: OrderActionType;
      reason?: string;
    }) =>
      gateway.orderAction(
        order.id,
        action,
        { ...(reason ? { reason } : {}), version: order.version },
        `order:${order.id}:${action}:v${order.version}`,
      ),
    onSuccess: async (updated, variables) => {
      finishLogicalOperation(
        `order:${variables.order.id}:${variables.action}:v${variables.order.version}`,
      );
      client.setQueryData(queryKeys.order(id), updated);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.order(id) }),
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['payments'] }),
        client.invalidateQueries({ queryKey: ['deliveries'] }),
        client.invalidateQueries({ queryKey: queryKeys.kitchen }),
        client.invalidateQueries({ queryKey: ['overview'] }),
        client.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      notify('Buyurtma holati yangilandi.');
    },
    onError: failure => {
      if (failure instanceof ApiError && failure.status === 409) {
        void query.refetch();
      }
      notify(errorMessage(failure), 'error');
    },
  });

  const editMutation = useMutation({
    mutationFn: (order: OrderDetail) =>
      gateway.updateOrder(
        order.id,
        {
          branchId,
          instructions: instructions.trim() || null,
          address: address.trim() || null,
          landmark: landmark.trim() || null,
          entrance: entrance.trim() || null,
          apartment: apartment.trim() || null,
          deliveryInstructions: deliveryInstructions.trim() || null,
          version: order.version,
        },
        `order:edit:${order.id}:v${order.version}`,
      ),
    onSuccess: async updated => {
      finishLogicalOperation(`order:edit:${updated.id}:v${updated.version - 1}`);
      client.setQueryData(queryKeys.order(id), updated);
      await client.invalidateQueries({ queryKey: ['orders'] });
      setEditOpen(false);
      notify("Buyurtma ma'lumotlari yangilandi.");
    },
    onError: failure => {
      if (failure instanceof ApiError && failure.status === 409) {
        void query.refetch();
      }
      setEditError(errorMessage(failure));
    },
  });

  function openEdit(order: OrderDetail) {
    setBranchId(order.branchId);
    setInstructions(order.instructions ?? '');
    setAddress(order.geo.address ?? '');
    setLandmark(order.geo.landmark ?? '');
    setEntrance(order.geo.entrance ?? '');
    setApartment(order.geo.apartment ?? '');
    setDeliveryInstructions(order.geo.deliveryInstructions ?? '');
    setEditError(null);
    setEditOpen(true);
  }

  const order = query.data;

  return (
    <>
      <PageHeader
        title={order ? `Buyurtma #${order.number}` : 'Buyurtma tafsilotlari'}
        description="Mahsulotlar, tayyorlash jarayoni, manzil va to'lov tafsilotlari."
        action={
          <Link
            className="button button-secondary"
            to={
              session?.role === 'OPERATOR' || session?.role === 'WAITER'
                ? '/faol-buyurtmalar'
                : '/buyurtmalar'
            }
          >
            <ArrowLeft size={16} />
            Ro'yxatga qaytish
          </Link>
        }
      />

      {!gateway.available ? (
        <section className="panel resource-panel">
          <Unavailable />
        </section>
      ) : query.isPending ? (
        <section className="panel">
          <Skeleton rows={6} />
        </section>
      ) : query.isError || !order ? (
        <section className="panel">
          <ErrorState
            message={query.isError ? errorMessage(query.error) : "Buyurtma topilmadi."}
            onRetry={() => void query.refetch()}
          />
        </section>
      ) : (
        <div className="detail-layout">
          <div className="detail-main">
            <section className="panel detail-card">
              <div className="panel-heading">
                <div>
                  <h2>Jarayon va amallar</h2>
                  <p>
                    Yaratilgan: {formatDate(order.createdAt)}
                    {order.prepMinutes !== null ? ` · Tayyorlash: ~${order.prepMinutes} daq` : ''}
                  </p>
                </div>
                <div className="button-row">
                  <StatusBadge status={order.status} />
                  <FulfillmentBadge type={order.fulfillment} />
                </div>
              </div>

              <div className="detail-actions-bar">
                {order.allowedActions
                  .filter((action): action is Exclude<OrderActionType, 'CANCEL'> => action !== 'CANCEL')
                  .map(action => (
                    <Button
                      key={action}
                      variant={actionMeta[action].variant}
                      loading={actionMutation.isPending}
                      onClick={() => actionMutation.mutate({ order, action })}
                    >
                      {actionMeta[action].label}
                    </Button>
                  ))}
                {order.canEdit && session?.role !== 'WAITER' && (
                  <Button variant="secondary" onClick={() => openEdit(order)}>
                    <Edit3 size={16} />
                    Tahrirlash / Filial
                  </Button>
                )}
                {order.allowedActions.includes('CANCEL') && (
                  <Button
                    variant="danger"
                    disabled={actionMutation.isPending}
                    onClick={() => setCancelOpen(true)}
                  >
                    Bekor qilish
                  </Button>
                )}
              </div>
            </section>

            <section className="panel detail-card">
              <div className="panel-heading">
                <div>
                  <h2>Buyurtma tarkibi</h2>
                  <p>{order.lines.length} xil pozitsiya</p>
                </div>
              </div>
              <ul className="order-detail-lines">
                {order.lines.map((line, index) => (
                  <li key={index} className="order-detail-line">
                    <span className="quantity">{line.quantity}×</span>
                    <div className="line-body">
                      <strong>{line.name}</strong>
                      <p className="text-muted">
                        {[line.size, line.flavor, line.temperature, line.sugar]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {line.additions.length > 0 && (
                        <p className="text-muted">Qo'shimchalar: {line.additions.join(', ')}</p>
                      )}
                      {line.instructions && <p className="instruction">{line.instructions}</p>}
                    </div>
                    <strong className="money">
                      {line.lineTotal !== undefined ? formatMoney(line.lineTotal) : '—'}
                    </strong>
                  </li>
                ))}
              </ul>
              {order.instructions && (
                <div className="order-note">Umumiy izoh: {order.instructions}</div>
              )}
            </section>

            <section className="panel detail-card">
              <div className="panel-heading">
                <div>
                  <h2>Buyurtma tarixi</h2>
                  <p>Holat o'zgarishlari xronologiyasi</p>
                </div>
                <Clock3 size={18} />
              </div>
              <ol className="timeline-list">
                {order.timeline.map((step, index) => (
                  <li key={index}>
                    <StatusBadge status={step.status} />
                    <div>
                      <strong>{orderLabels[step.status]}</strong>
                      <p className="text-muted">
                        {formatDate(step.at)} · {step.actorName}
                      </p>
                      {step.note && <p>{step.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="detail-side">
            <section className="panel detail-card">
              <div className="panel-heading">
                <div>
                  <h2>To'lov xulosasi</h2>
                  <p>Backend hisoblagan yakuniy qiymatlar</p>
                </div>
                <StatusBadge status={order.paymentStatus} />
              </div>
              <dl className="summary-list">
                <div>
                  <dt>Usul</dt>
                  <dd>
                    <PaymentMethodBadge method={order.paymentMethod} />
                  </dd>
                </div>
                <div>
                  <dt>Mahsulotlar summasi</dt>
                  <dd>{formatMoney(order.subtotal)}</dd>
                </div>
                {typeof order.orderSurcharge === 'number' && order.orderSurcharge > 0 && (
                  <div>
                    <dt>Buyurtma ustamasi</dt>
                    <dd>{formatMoney(order.orderSurcharge)}</dd>
                  </div>
                )}
                <div>
                  <dt>Yetkazib berish</dt>
                  <dd>
                    {order.deliveryFee === 0 ? (
                      <span className="status-badge status-success">BEPUL</span>
                    ) : (
                      formatMoney(order.deliveryFee)
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Chegirma</dt>
                  <dd>-{formatMoney(order.discountAmount)}</dd>
                </div>
                <div>
                  <dt>Ishlatilgan bonus</dt>
                  <dd>-{formatMoney(order.bonusUsed)}</dd>
                </div>
                <div className="summary-total">
                  <dt>Jami to'lov</dt>
                  <dd>{formatMoney(order.total)}</dd>
                </div>
              </dl>
              <div className="detail-actions-bar">
                {order.receiptPath && (
                  <Button variant="secondary" onClick={() => setReceiptOpen(true)}>
                    <Receipt size={16} />
                    Chekni ko'rish
                  </Button>
                )}
                {session?.role !== 'WAITER' && (
                  <Link className="button button-ghost" to="/tolovlar">
                    To'lovlar bo'limi
                  </Link>
                )}
              </div>
            </section>

            <section className="panel detail-card">
              <div className="panel-heading">
                <div>
                  <h2>Mijoz</h2>
                  <p>{order.customerName}</p>
                </div>
                {order.customerId && (
                  <Link className="text-link" to={`/mijozlar?id=${encodeURIComponent(order.customerId)}`}>
                    Profil
                  </Link>
                )}
              </div>
              <LocationCard info={order.geo} />
            </section>
          </aside>
        </div>
      )}

      {order && (
        <>
          <ConfirmationDialog
            open={cancelOpen}
            title={`Buyurtma #${order.number} ni bekor qilish`}
            description="Buyurtmani bekor qilish sababini kiriting. Ushbu amal qaytarilmaydi."
            requireReason
            reasonLabel="Bekor qilish sababi"
            confirmLabel="Buyurtmani bekor qilish"
            danger
            onClose={() => setCancelOpen(false)}
            onConfirm={async reason => {
              await actionMutation.mutateAsync({ order, action: 'CANCEL', reason });
            }}
          />

          <Dialog
            open={receiptOpen}
            title={`Chek — #${order.number}`}
            onClose={() => setReceiptOpen(false)}
          >
            <ReceiptPreview path={order.receiptPath} />
          </Dialog>

          <Dialog
            open={editOpen}
            title={`Buyurtmani tahrirlash — #${order.number}`}
            onClose={() => setEditOpen(false)}
          >
            <form
              onSubmit={event => {
                event.preventDefault();
                setEditError(null);
                editMutation.mutate(order);
              }}
            >
              <Field label="Filial" htmlFor="edit-branch">
                <select
                  id="edit-branch"
                  value={branchId}
                  onChange={event => setBranchId(event.target.value)}
                >
                  {(branchesQuery.data ?? [])
                    .filter(item => !item.archived)
                    .map(item => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </Field>
              {order.fulfillment === 'DELIVERY' && (
                <>
                  <Field label="Manzil" htmlFor="edit-address">
                    <input
                      id="edit-address"
                      value={address}
                      onChange={event => setAddress(event.target.value)}
                    />
                  </Field>
                  <div className="form-grid-3">
                    <Field label="Mo'ljal" htmlFor="edit-landmark">
                      <input
                        id="edit-landmark"
                        value={landmark}
                        onChange={event => setLandmark(event.target.value)}
                      />
                    </Field>
                    <Field label="Pod'ezd" htmlFor="edit-entrance">
                      <input
                        id="edit-entrance"
                        value={entrance}
                        onChange={event => setEntrance(event.target.value)}
                      />
                    </Field>
                    <Field label="Xonadon" htmlFor="edit-apt">
                      <input
                        id="edit-apt"
                        value={apartment}
                        onChange={event => setApartment(event.target.value)}
                      />
                    </Field>
                  </div>
                  <Field label="Yetkazish izohi" htmlFor="edit-del-note">
                    <input
                      id="edit-del-note"
                      value={deliveryInstructions}
                      onChange={event => setDeliveryInstructions(event.target.value)}
                    />
                  </Field>
                </>
              )}
              <Field label="Buyurtma izohi" htmlFor="edit-instructions">
                <textarea
                  id="edit-instructions"
                  value={instructions}
                  onChange={event => setInstructions(event.target.value)}
                />
              </Field>
              {editError && (
                <p className="form-error" role="alert">
                  {editError}
                </p>
              )}
              <div className="dialog-actions">
                <Button variant="secondary" onClick={() => setEditOpen(false)}>
                  Bekor qilish
                </Button>
                <Button type="submit" loading={editMutation.isPending}>
                  Saqlash
                </Button>
              </div>
            </form>
          </Dialog>
        </>
      )}
    </>
  );
}
