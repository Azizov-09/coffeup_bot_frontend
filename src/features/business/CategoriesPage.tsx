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
  Unavailable,
} from '../../components/ui';
import { ActiveBadge } from '../../components/StatusBadge';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import type { Category } from './types';

export function CategoriesPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Category | null>(null);

  const query = useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => gateway.categories(signal),
    enabled: gateway.available,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      gateway.saveCategory(
        {
          ...(editing ? { id: editing.id, version: editing.version } : {}),
          name: name.trim(),
          sortOrder,
          active,
        },
        `category:save:${editing?.id ?? 'new'}`,
      ),
    onSuccess: async () => {
      finishLogicalOperation(`category:save:${editing?.id ?? 'new'}`);
      await client.invalidateQueries({ queryKey: queryKeys.categories });
      setOpen(false);
      notify(editing ? 'Kategoriya yangilandi.' : 'Kategoriya yaratildi.');
    },
    onError: failure => setFormError(errorMessage(failure)),
  });

  const archiveMutation = useMutation({
    mutationFn: (item: Category) =>
      gateway.archiveCategory(item.id, item.version, `category:archive:${item.id}`),
    onSuccess: async (_, item) => {
      finishLogicalOperation(`category:archive:${item.id}`);
      await client.invalidateQueries({ queryKey: queryKeys.categories });
      notify('Kategoriya arxivlandi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function openCreate() {
    setEditing(null);
    setName('');
    setSortOrder((query.data?.length ?? 0) + 1);
    setActive(true);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(item: Category) {
    setEditing(item);
    setName(item.name);
    setSortOrder(item.sortOrder);
    setActive(item.active);
    setFormError(null);
    setOpen(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setFormError('Kategoriya nomini kiriting.');
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  }

  return (
    <>
      <PageHeader
        title="Kategoriyalar"
        description="Menyuni tartibli va tushunarli boshqaring."
        action={
          <Button onClick={openCreate} disabled={!gateway.available}>
            <Plus size={17} />
            Yangi kategoriya
          </Button>
        }
      />

      <section className="panel">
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
              { key: 'order', title: 'TARTIB', render: row => row.sortOrder },
              {
                key: 'count',
                title: 'MAHSULOTLAR',
                render: row => `${row.productCount} ta`,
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
                <p className="text-muted">
                  Tartib: {row.sortOrder} · {row.productCount} ta mahsulot
                </p>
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
        title={editing ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} noValidate>
          <Field label="Kategoriya nomi" htmlFor="cat-name">
            <input
              id="cat-name"
              value={name}
              onChange={event => setName(event.target.value)}
              required
            />
          </Field>
          <Field label="Tartib raqami" htmlFor="cat-order">
            <input
              id="cat-order"
              type="number"
              min={1}
              value={sortOrder}
              onChange={event => setSortOrder(Math.max(1, Number(event.target.value) || 1))}
            />
          </Field>
          <Checkbox label="Faol kategoriya" checked={active} onChange={setActive} />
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
        title="Kategoriyani arxivlash"
        description={`"${archiveTarget?.name ?? ''}" kategoriyasini arxivlashni tasdiqlaysizmi?`}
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
