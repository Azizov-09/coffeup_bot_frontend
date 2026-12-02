import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, BellOff, Plus, Trash2 } from 'lucide-react';
import {
  BranchFilter,
  Button,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import {
  fulfillmentLabels,
  orderLabels,
  paymentLabels,
  paymentMethodLabels,
  type FulfillmentType,
  type PaymentMethod,
} from '../../lib/labels';
import { useAuth } from '../auth/authContext';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { OrderTable } from './OrderTable';
import type { ManualOrderItemInput, Product, ProductSize } from './types';

function createEmptyItem(product?: Product): ManualOrderItemInput {
  const size = product?.variants.find(v => v.enabled)?.size ?? 'M';
  const temperature = product
    ? product.hotAvailable
      ? 'HOT'
      : product.coldAvailable
        ? 'COLD'
        : 'HOT'
    : 'HOT';
  return {
    productId: product?.id ?? '',
    size,
    quantity: 1,
    temperature,
    sugar: product?.sugarLevels[0] ?? '0',
    addonIds: [],
    instructions: null,
  };
}

export function OrdersPage() {
  const gateway = useBusiness();
  const { session } = useAuth();
  const client = useQueryClient();
  const notify = useNotify();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const incoming = location.pathname === '/yangi-buyurtmalar';
  const activeView = location.pathname === '/faol-buyurtmalar';
  const admin = session?.role === 'ADMIN';

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(
    incoming ? 'NEW' : activeView ? 'ACTIVE' : '',
  );
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [branch, setBranch] = useState(session?.branchId ?? '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const [createOpen, setCreateOpen] = useState(searchParams.get('yangi') === '1');
  const [manualBranch, setManualBranch] = useState(session?.branchId ?? '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+998');
  const [fulfillment, setFulfillment] = useState<FulfillmentType>('PICKUP');
  const [manualMethod, setManualMethod] = useState<PaymentMethod>('CASH');
  const [address, setAddress] = useState('');
  const [instructions, setInstructions] = useState('');
  const [items, setItems] = useState<ManualOrderItemInput[]>([createEmptyItem()]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => () => {
    void audio.current?.close();
  }, []);

  const validDates = !from || !to || from <= to;

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available,
  });

  const productsQuery = useQuery({
    queryKey: queryKeys.products({ search: '', categoryId: '', active: 'true', branchId: '' }),
    queryFn: ({ signal }) =>
      gateway.products({ search: '', categoryId: '', active: 'true', branchId: '' }, signal),
    enabled: gateway.available && createOpen,
  });

  const query = useQuery({
    queryKey: queryKeys.orders({
      search,
      status,
      paymentStatus,
      paymentMethod,
      branch,
      from,
      to,
      page: String(page),
      view: location.pathname,
    }),
    queryFn: ({ signal }) =>
      gateway.orders(
        { search, status, paymentStatus, paymentMethod, branch, from, to, page },
        signal,
      ),
    enabled: gateway.available && validDates,
    refetchInterval: incoming ? 10000 : 15000,
  });

  useEffect(() => {
    if (!incoming || !query.data) return;
    const fresh = seen.current !== null && query.data.items.some(order => !seen.current?.has(order.id));
    if (seen.current === null) seen.current = new Set();
    query.data.items.forEach(order => seen.current?.add(order.id));
    if (fresh && sound && audio.current?.state === 'running') {
      const oscillator = audio.current.createOscillator();
      const gain = audio.current.createGain();
      oscillator.connect(gain);
      gain.connect(audio.current.destination);
      gain.gain.setValueAtTime(0.06, audio.current.currentTime);
      oscillator.frequency.value = 587;
      oscillator.start();
      oscillator.stop(audio.current.currentTime + 0.18);
    }
  }, [incoming, query.data, sound]);

  const createMutation = useMutation({
    mutationFn: () =>
      gateway.createOrder(
        {
          branchId: manualBranch,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          fulfillment,
          paymentMethod: manualMethod,
          address: fulfillment === 'DELIVERY' ? address.trim() : null,
          instructions: instructions.trim() || null,
          items,
        },
        `order:create:${manualBranch}:${customerPhone}`,
      ),
    onSuccess: async created => {
      finishLogicalOperation(`order:create:${manualBranch}:${customerPhone}`);
      await Promise.all([
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['overview'] }),
        client.invalidateQueries({ queryKey: ['payments'] }),
      ]);
      setCreateOpen(false);
      setSearchParams({});
      notify(`Buyurtma #${created.number} yaratildi.`);
      navigate(`/buyurtmalar/${encodeURIComponent(created.id)}`);
    },
    onError: failure => setFormError(errorMessage(failure)),
  });

  async function toggleSound() {
    try {
      if (!sound) {
        audio.current ??= new AudioContext();
        await audio.current.resume();
      }
      setSound(!sound);
    } catch {
      notify('Brauzer ovozni yoqishga ruxsat bermadi.', 'warning');
    }
  }

  const activeBranches = (branchesQuery.data ?? []).filter(item => !item.archived);
  const activeProducts = (productsQuery.data ?? []).filter(
    item => !item.archived && item.active && item.variants.some(v => v.enabled),
  );

  function openCreateDialog() {
    setManualBranch(session?.branchId ?? branchesQuery.data?.[0]?.id ?? '');
    setCustomerName('');
    setCustomerPhone('+998');
    setFulfillment('PICKUP');
    setManualMethod('CASH');
    setAddress('');
    setInstructions('');
    setItems([createEmptyItem(activeProducts[0])]);
    setFormError(null);
    setCreateOpen(true);
  }

  function submitManualOrder(event: React.FormEvent) {
    event.preventDefault();
    if (!manualBranch) {
      setFormError('Filialni tanlang.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError('Mijoz ismi va telefon raqamini kiriting.');
      return;
    }
    if (fulfillment === 'DELIVERY' && !address.trim()) {
      setFormError('Yetkazib berish manzilini kiriting.');
      return;
    }
    if (!items.length || items.some(item => !item.productId || item.quantity < 1)) {
      setFormError('Kamida bitta mahsulot va miqdorni tanlang.');
      return;
    }
    setFormError(null);
    createMutation.mutate();
  }

  return (
    <>
      <PageHeader
        title={
          incoming
            ? 'Yangi buyurtmalar'
            : activeView
              ? 'Faol buyurtmalar'
              : 'Buyurtmalar'
        }
        description="Buyurtma jarayoni va to'lov holatini alohida kuzating."
        action={
          <div className="button-row">
            {incoming && (
              <Button variant="secondary" onClick={() => void toggleSound()} aria-pressed={sound}>
                {sound ? <Bell size={17} /> : <BellOff size={17} />}
                Ovoz {sound ? 'yoqilgan' : "o'chirilgan"}
              </Button>
            )}
            {incoming && query.data && (
              <span className="status-badge status-info">
                Yangi buyurtmalar: {query.data.total}
              </span>
            )}
            <Button onClick={openCreateDialog} disabled={!gateway.available}>
              <Plus size={17} />
              Qo'lda buyurtma
            </Button>
          </div>
        }
      />

      <section className="panel">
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
          {!incoming && (
            <label>
              <span className="sr-only">Buyurtma holati</span>
              <select
                value={status}
                disabled={!gateway.available}
                onChange={event => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Barcha holatlar</option>
                {Object.entries(orderLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span className="sr-only">To'lov holati</span>
            <select
              value={paymentStatus}
              disabled={!gateway.available}
              onChange={event => {
                setPaymentStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Barcha to'lov holatlari</option>
              {Object.entries(paymentLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">To'lov usuli</span>
            <select
              value={paymentMethod}
              disabled={!gateway.available}
              onChange={event => {
                setPaymentMethod(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Barcha to'lov usullari</option>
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
              branches={activeBranches}
              onChange={value => {
                setBranch(value);
                setPage(1);
              }}
              disabled={!gateway.available}
            />
          )}
          <label className="date-filter">
            Dan
            <input
              type="date"
              value={from}
              onChange={event => {
                setFrom(event.target.value);
                setPage(1);
              }}
              disabled={!gateway.available}
            />
          </label>
          <label className="date-filter">
            Gacha
            <input
              type="date"
              value={to}
              onChange={event => {
                setTo(event.target.value);
                setPage(1);
              }}
              disabled={!gateway.available}
            />
          </label>
        </div>

        {!validDates && (
          <p className="form-error" role="alert">
            Sana oralig'ini tekshiring.
          </p>
        )}

        {!gateway.available ? (
          <Unavailable />
        ) : query.isPending ? (
          <Skeleton rows={5} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <>
            <OrderTable orders={query.data.items} />
            <Pagination page={query.data.page} pages={query.data.pages} onChange={setPage} />
          </>
        )}
      </section>

      <Dialog
        open={createOpen}
        title="Qo'lda buyurtma yaratish"
        onClose={() => {
          setCreateOpen(false);
          setSearchParams({});
        }}
        wide
      >
        <form onSubmit={submitManualOrder} noValidate>
          <div className="notice">
            <span>
              Yetkazib berish BEPUL (0 UZS), buyurtma boshiga bir marta 10 000 UZS ustama qo'shiladi;
              yakuniy summa va chegirmalar server tomonidan hisoblanadi.
            </span>
          </div>
          <div className="form-grid-2">
            <Field label="Filial" htmlFor="manual-branch">
              <select
                id="manual-branch"
                value={manualBranch}
                disabled={!admin && !!session?.branchId}
                onChange={event => setManualBranch(event.target.value)}
              >
                <option value="">Filialni tanlang</option>
                {activeBranches.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Topshirish usuli" htmlFor="manual-fulfillment">
              <select
                id="manual-fulfillment"
                value={fulfillment}
                onChange={event => setFulfillment(event.target.value as FulfillmentType)}
              >
                {Object.entries(fulfillmentLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="form-grid-3">
            <Field label="Mijoz ismi" htmlFor="manual-customer">
              <input
                id="manual-customer"
                value={customerName}
                onChange={event => setCustomerName(event.target.value)}
                required
              />
            </Field>
            <Field label="Telefon raqam" htmlFor="manual-phone">
              <input
                id="manual-phone"
                value={customerPhone}
                onChange={event => setCustomerPhone(event.target.value)}
                required
              />
            </Field>
            <Field label="To'lov usuli" htmlFor="manual-method">
              <select
                id="manual-method"
                value={manualMethod}
                onChange={event => setManualMethod(event.target.value as PaymentMethod)}
              >
                {Object.entries(paymentMethodLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {fulfillment === 'DELIVERY' && (
            <Field label="Yetkazib berish manzili" htmlFor="manual-address">
              <input
                id="manual-address"
                value={address}
                onChange={event => setAddress(event.target.value)}
              />
            </Field>
          )}
          <div className="form-section">
            <div className="section-row">
              <h3>Mahsulotlar</h3>
              <Button
                variant="secondary"
                onClick={() =>
                  setItems(current => [...current, createEmptyItem(activeProducts[0])])
                }
              >
                <Plus size={15} />
                Qator qo'shish
              </Button>
            </div>
            {items.map((item, idx) => {
              const selectedProd = activeProducts.find(p => p.id === item.productId);
              const enabledSizes = selectedProd
                ? selectedProd.variants.filter(v => v.enabled).map(v => v.size)
                : (['S', 'M', 'L'] as ProductSize[]);
              const availableTemps: ('HOT' | 'COLD')[] = selectedProd
                ? [
                    ...(selectedProd.hotAvailable ? (['HOT'] as const) : []),
                    ...(selectedProd.coldAvailable ? (['COLD'] as const) : []),
                  ]
                : ['HOT', 'COLD'];
              return (
                <div className="order-item-row" key={idx}>
                  <select
                    aria-label={`Mahsulot ${idx + 1}`}
                    value={item.productId}
                    onChange={event => {
                      const nextProd = activeProducts.find(p => p.id === event.target.value);
                      const next = [...items];
                      next[idx] = nextProd
                        ? { ...createEmptyItem(nextProd), quantity: item.quantity }
                        : { ...item, productId: event.target.value };
                      setItems(next);
                    }}
                  >
                    <option value="">Mahsulot tanlang</option>
                    {activeProducts.map(prod => (
                      <option key={prod.id} value={prod.id}>
                        {prod.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`O'lcham ${idx + 1}`}
                    value={item.size}
                    onChange={event => {
                      const next = [...items];
                      next[idx] = { ...item, size: event.target.value as ProductSize };
                      setItems(next);
                    }}
                  >
                    {enabledSizes.map(size => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Harorat ${idx + 1}`}
                    value={item.temperature ?? 'HOT'}
                    onChange={event => {
                      const next = [...items];
                      next[idx] = {
                        ...item,
                        temperature: event.target.value as 'HOT' | 'COLD',
                      };
                      setItems(next);
                    }}
                  >
                    {availableTemps.map(temp => (
                      <option key={temp} value={temp}>
                        {temp === 'HOT' ? 'Issiq' : 'Sovuq'}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    aria-label={`Soni ${idx + 1}`}
                    value={item.quantity}
                    onChange={event => {
                      const next = [...items];
                      next[idx] = {
                        ...item,
                        quantity: Math.max(1, Math.trunc(Number(event.target.value) || 1)),
                      };
                      setItems(next);
                    }}
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Qatorni o'chirish"
                      onClick={() => setItems(current => current.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <Field label="Maxsus izoh" htmlFor="manual-instructions">
            <textarea
              id="manual-instructions"
              value={instructions}
              onChange={event => setInstructions(event.target.value)}
            />
          </Field>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Buyurtmani yaratish
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
