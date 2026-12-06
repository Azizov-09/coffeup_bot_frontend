import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Edit3, Plus } from 'lucide-react';
import {
  Button,
  Checkbox,
  ConfirmationDialog,
  DataTable,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  Skeleton,
  Tabs,
  Unavailable,
} from '../../components/ui';
import { ActiveBadge } from '../../components/StatusBadge';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatMoney } from '../../lib/format';
import type { AddonKind, ProductAddon } from './types';

const kindLabels: Record<AddonKind, string> = {
  SYRUP: 'Sirop',
  TOPPING: 'Topping',
  INGREDIENT: "Qo'shimcha ingredient",
  SUGAR: 'Shakar darajasi',
};

export function AddonsPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [tab, setTab] = useState<'ALL' | AddonKind>('ALL');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProductAddon | null>(null);
  const [kind, setKind] = useState<AddonKind>('SYRUP');
  const [name, setName] = useState('');
  const [price, setPrice] = useState(5000);
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductAddon | null>(null);

  const selectedKind = tab === 'ALL' ? '' : tab;
  const query = useQuery({
    queryKey: queryKeys.addons(selectedKind),
    queryFn: ({ signal }) => gateway.addons(selectedKind, signal),
    enabled: gateway.available,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      gateway.saveAddon(
        {
          ...(editing ? { id: editing.id, version: editing.version } : {}),
          kind,
          name: name.trim(),
          price,
          active,
        },
        `addon:save:${editing?.id ?? 'new'}`,
      ),
    onSuccess: async () => {
      finishLogicalOperation(`addon:save:${editing?.id ?? 'new'}`);
      await client.invalidateQueries({ queryKey: ['addons'] });
      setOpen(false);
      notify(editing ? "Qo'shimcha yangilandi." : "Qo'shimcha qo'shildi.");
    },
    onError: failure => {
      if (failure instanceof ApiError && [400, 403, 404, 422].includes(failure.status)) {
        finishLogicalOperation(`addon:save:${editing?.id ?? 'new'}`);
      }
      setFormError(errorMessage(failure));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (item: ProductAddon) =>
      gateway.archiveAddon(item.id, item.version, `addon:archive:${item.id}`),
    onSuccess: async (_, item) => {
      finishLogicalOperation(`addon:archive:${item.id}`);
      await client.invalidateQueries({ queryKey: ['addons'] });
      notify("Qo'shimcha arxivlandi.");
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function openCreate() {
    setEditing(null);
    setKind(tab === 'ALL' || tab === 'SUGAR' ? 'SYRUP' : tab);
    setName('');
    setPrice(5000);
    setActive(true);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(item: ProductAddon) {
    setEditing(item);
    setKind(item.kind);
    setName(item.name);
    setPrice(item.price);
    setActive(item.active);
    setFormError(null);
    setOpen(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError("Qo'shimcha nomini kiriting.");
      return;
    }
    if (!Number.isSafeInteger(price) || price < 0) {
      setFormError("Narx manfiy bo'lmagan butun son bo'lishi kerak.");
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  }

  return (
    <>
      <PageHeader
        title="Qo'shimchalar"
        description="Siroplar, toppinglar va qo'shimcha ingredientlar (shakar darajalari har bir mahsulot ichida sozlanadi)."
        action={
          <Button onClick={openCreate} disabled={!gateway.available}>
            <Plus size={17} />
            Yangi qo'shimcha
          </Button>
        }
      />

      <section className="panel">
        <div className="panel-toolbar">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { key: 'ALL', label: 'Barchasi' },
              { key: 'SYRUP', label: 'Siroplar' },
              { key: 'TOPPING', label: 'Toppinglar' },
              { key: 'INGREDIENT', label: 'Ingredientlar' },
            ]}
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
              { key: 'name', title: 'NOMI', render: row => <strong>{row.name}</strong> },
              { key: 'kind', title: 'TURI', render: row => kindLabels[row.kind] },
              {
                key: 'price',
                title: 'NARXI',
                render: row => <strong className="money">{formatMoney(row.price)}</strong>,
              },
              {
                key: 'status',
                title: 'HOLAT',
                render: row => <ActiveBadge active={row.active} archived={row.archived} />,
              },
              {
                key: 'actions',
                title: 'AMALLAR',
                render: row => (
                  <div className="button-row">
                    <Button variant="secondary" onClick={() => openEdit(row)}>
                      <Edit3 size={15} />
                      Tahrirlash
                    </Button>
                    {!row.archived && (
                      <Button variant="ghost" onClick={() => setArchiveTarget(row)}>
                        <Archive size={15} />
                        Arxivlash
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            mobileCard={row => (
              <>
                <div className="card-row">
                  <strong>{row.name}</strong>
                  <ActiveBadge active={row.active} archived={row.archived} />
                </div>
                <div className="card-row">
                  <span className="text-muted">{kindLabels[row.kind]}</span>
                  <strong className="money">{formatMoney(row.price)}</strong>
                </div>
                <div className="button-row">
                  <Button variant="secondary" onClick={() => openEdit(row)}>
                    Tahrirlash
                  </Button>
                  {!row.archived && (
                    <Button variant="ghost" onClick={() => setArchiveTarget(row)}>
                      Arxivlash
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
        title={editing ? "Qo'shimchani tahrirlash" : "Yangi qo'shimcha"}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} noValidate>
          <Field label="Turi" htmlFor="addon-kind">
            <select
              id="addon-kind"
              value={kind}
              onChange={event => setKind(event.target.value as AddonKind)}
            >
              {Object.entries(kindLabels)
                .filter(([key]) => key !== 'SUGAR')
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Nomi" htmlFor="addon-name">
            <input
              id="addon-name"
              value={name}
              onChange={event => setName(event.target.value)}
              required
            />
          </Field>
          <Field label="Narxi (UZS)" htmlFor="addon-price">
            <input
              id="addon-price"
              type="number"
              min={0}
              step={500}
              value={price}
              onChange={event => setPrice(Math.max(0, Math.trunc(Number(event.target.value) || 0)))}
            />
          </Field>
          <Checkbox label="Faol" checked={active} onChange={setActive} />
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
        open={archiveTarget !== null}
        title="Qo'shimchani arxivlash"
        description={`"${archiveTarget?.name ?? ''}" qo'shimchasini arxivlashni tasdiqlaysizmi?`}
        confirmLabel="Arxivlash"
        danger
        onClose={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (archiveTarget) await archiveMutation.mutateAsync(archiveTarget);
        }}
      />
    </>
  );
}
