import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Edit3, Plus } from 'lucide-react';
import {
  Button,
  Checkbox,
  ConfirmationDialog,
  DataTable,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  SearchInput,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { ActiveBadge } from '../../components/StatusBadge';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate, formatMoney } from '../../lib/format';
import type { PromoCode } from './types';

interface PromoForm {
  code: string;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  minOrderAmount: number;
  usageLimit: string;
  expiresAt: string;
  branchIds: string[];
  active: boolean;
}

const emptyPromo = (): PromoForm => ({
  code: '',
  discountType: 'PERCENT',
  discountValue: 10,
  minOrderAmount: 30000,
  usageLimit: '100',
  expiresAt: '',
  branchIds: [],
  active: true,
});

export function PromosPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PromoCode | null>(null);
  const [form, setForm] = useState<PromoForm>(emptyPromo);
  const [formError, setFormError] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<PromoCode | null>(null);

  const query = useQuery({
    queryKey: queryKeys.promos(search),
    queryFn: ({ signal }) => gateway.promos(search, signal),
    enabled: gateway.available,
  });

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      gateway.savePromo(
        {
          ...(editing ? { id: editing.id, version: editing.version } : {}),
          code: form.code.trim().toUpperCase(),
          discountType: form.discountType,
          discountValue: form.discountValue,
          minOrderAmount: form.minOrderAmount,
          usageLimit: form.usageLimit.trim() ? Math.trunc(Number(form.usageLimit)) : null,
          expiresAt: form.expiresAt || null,
          branchIds: form.branchIds,
          active: form.active,
        },
        `promo:save:${editing?.id ?? 'new'}`,
      ),
    onSuccess: async () => {
      finishLogicalOperation(`promo:save:${editing?.id ?? 'new'}`);
      await client.invalidateQueries({ queryKey: ['promos'] });
      setOpen(false);
      notify(editing ? 'Promo-kod yangilandi.' : 'Promo-kod yaratildi.');
    },
    onError: failure => {
      if (failure instanceof ApiError && [400, 403, 404, 422].includes(failure.status)) {
        finishLogicalOperation(`promo:save:${editing?.id ?? 'new'}`);
      }
      setFormError(errorMessage(failure));
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (promo: PromoCode) =>
      gateway.deactivatePromo(promo.id, promo.version, `promo:deactivate:${promo.id}`),
    onSuccess: async (_, promo) => {
      finishLogicalOperation(`promo:deactivate:${promo.id}`);
      await client.invalidateQueries({ queryKey: ['promos'] });
      notify("Promo-kod o'chirildi.");
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyPromo());
    setFormError(null);
    setOpen(true);
  }

  function openEdit(promo: PromoCode) {
    setEditing(promo);
    setForm({
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      minOrderAmount: promo.minOrderAmount,
      usageLimit: promo.usageLimit !== null ? String(promo.usageLimit) : '',
      expiresAt: promo.expiresAt ? promo.expiresAt.slice(0, 10) : '',
      branchIds: promo.branchIds,
      active: promo.active,
    });
    setFormError(null);
    setOpen(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.code.trim()) {
      setFormError('Promo-kod matnini kiriting.');
      return;
    }
    if (form.discountType === 'PERCENT' && (form.discountValue < 1 || form.discountValue > 100)) {
      setFormError("Foizli chegirma 1% dan 100% gacha bo'lishi kerak.");
      return;
    }
    if (form.discountType === 'FIXED' && form.discountValue <= 0) {
      setFormError("Chegirma summasi 0 dan katta bo'lishi kerak.");
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  }

  const activeBranches = (branchesQuery.data ?? []).filter(item => !item.archived);

  return (
    <>
      <PageHeader
        title="Promo-kodlar"
        description="Chegirmalar, amal qilish muddati, foydalanish limiti va filiallar cheklovi."
        action={
          <Button onClick={openCreate} disabled={!gateway.available}>
            <Plus size={17} />
            Yangi promo-kod
          </Button>
        }
      />

      <section className="panel">
        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Promo-kod bo'yicha qidirish…"
            disabled={!gateway.available}
          />
        </div>

        {!gateway.available ? (
          <Unavailable />
        ) : query.isPending ? (
          <Skeleton rows={4} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable
            rows={query.data}
            rowKey={row => row.id}
            columns={[
              { key: 'code', title: 'KOD', render: row => <strong>{row.code}</strong> },
              {
                key: 'discount',
                title: 'CHEGIRMA',
                render: row =>
                  row.discountType === 'PERCENT'
                    ? `${row.discountValue}%`
                    : formatMoney(row.discountValue),
              },
              {
                key: 'min',
                title: 'MIN. BUYURTMA',
                render: row => formatMoney(row.minOrderAmount),
              },
              {
                key: 'usage',
                title: 'FOYDALANISH',
                render: row =>
                  `${row.usedCount} / ${row.usageLimit !== null ? row.usageLimit : 'Cheksiz'}`,
              },
              {
                key: 'expires',
                title: 'MUDDAT',
                render: row => formatDate(row.expiresAt),
              },
              {
                key: 'branches',
                title: 'FILIALLAR',
                render: row =>
                  row.branchNames.length ? row.branchNames.join(', ') : 'Barcha filiallar',
              },
              { key: 'status', title: 'HOLAT', render: row => <ActiveBadge active={row.active} /> },
              {
                key: 'actions',
                title: 'AMALLAR',
                render: row => (
                  <div className="button-row">
                    <Button variant="secondary" onClick={() => openEdit(row)}>
                      <Edit3 size={15} />
                      Tahrirlash
                    </Button>
                    {row.active && (
                      <Button variant="ghost" onClick={() => setDeactivateTarget(row)}>
                        <Ban size={15} />
                        Faolsizlantirish
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            mobileCard={row => (
              <>
                <div className="card-row">
                  <strong>{row.code}</strong>
                  <ActiveBadge active={row.active} />
                </div>
                <p>
                  {row.discountType === 'PERCENT'
                    ? `${row.discountValue}%`
                    : formatMoney(row.discountValue)}{' '}
                  · Min: {formatMoney(row.minOrderAmount)}
                </p>
                <div className="button-row">
                  <Button variant="secondary" onClick={() => openEdit(row)}>
                    Tahrirlash
                  </Button>
                  {row.active && (
                    <Button variant="ghost" onClick={() => setDeactivateTarget(row)}>
                      Faolsizlantirish
                    </Button>
                  )}
                </div>
              </>
            )}
          />
        )}
      </section>

      <Dialog
        open={open}
        title={editing ? 'Promo-kodni tahrirlash' : 'Yangi promo-kod'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} noValidate>
          <div className="form-grid-2">
            <Field label="Promo-kod" htmlFor="promo-code">
              <input
                id="promo-code"
                value={form.code}
                onChange={event => setForm({ ...form, code: event.target.value.toUpperCase() })}
                placeholder="COFFEE15"
                required
              />
            </Field>
            <Field label="Chegirma turi" htmlFor="promo-type">
              <select
                id="promo-type"
                value={form.discountType}
                onChange={event =>
                  setForm({ ...form, discountType: event.target.value as 'FIXED' | 'PERCENT' })
                }
              >
                <option value="PERCENT">Foiz (%)</option>
                <option value="FIXED">Qat'iy summa (UZS)</option>
              </select>
            </Field>
          </div>
          <div className="form-grid-2">
            <Field
              label={form.discountType === 'PERCENT' ? 'Chegirma (%)' : 'Chegirma summasi (UZS)'}
              htmlFor="promo-val"
            >
              <input
                id="promo-val"
                type="number"
                min={1}
                value={form.discountValue}
                onChange={event =>
                  setForm({
                    ...form,
                    discountValue: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                  })
                }
              />
            </Field>
            <Field label="Minimal buyurtma (UZS)" htmlFor="promo-min">
              <input
                id="promo-min"
                type="number"
                min={0}
                step={1000}
                value={form.minOrderAmount}
                onChange={event =>
                  setForm({
                    ...form,
                    minOrderAmount: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                  })
                }
              />
            </Field>
          </div>
          <div className="form-grid-2">
            <Field label="Foydalanish limiti" htmlFor="promo-limit" hint="Bo'sh qoldirilsa cheksiz">
              <input
                id="promo-limit"
                type="number"
                min={1}
                value={form.usageLimit}
                onChange={event => setForm({ ...form, usageLimit: event.target.value })}
              />
            </Field>
            <Field label="Tugash sanasi" htmlFor="promo-exp">
              <input
                id="promo-exp"
                type="date"
                value={form.expiresAt}
                onChange={event => setForm({ ...form, expiresAt: event.target.value })}
              />
            </Field>
          </div>
          {activeBranches.length > 0 && (
            <div className="form-section">
              <h3>Filiallar (tanlanmasa barcha filiallar)</h3>
              <div className="checkbox-grid">
                {activeBranches.map(branch => (
                  <Checkbox
                    key={branch.id}
                    label={branch.name}
                    checked={form.branchIds.includes(branch.id)}
                    onChange={checked =>
                      setForm({
                        ...form,
                        branchIds: checked
                          ? [...form.branchIds, branch.id]
                          : form.branchIds.filter(id => id !== branch.id),
                      })
                    }
                  />
                ))}
              </div>
            </div>
          )}
          <Checkbox
            label="Promo-kod faol"
            checked={form.active}
            onChange={active => setForm({ ...form, active })}
          />
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              Saqlash
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmationDialog
        open={deactivateTarget !== null}
        title="Promo-kodni faolsizlantirish"
        description={`"${deactivateTarget?.code ?? ''}" promo-kodini o'chirishni tasdiqlaysizmi?`}
        danger
        onClose={() => setDeactivateTarget(null)}
        onConfirm={async () => {
          if (deactivateTarget) await deactivateMutation.mutateAsync(deactivateTarget);
        }}
      />
    </>
  );
}
