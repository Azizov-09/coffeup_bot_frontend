import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Edit3, ExternalLink, MapPin, Plus } from 'lucide-react';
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
import {
  formatMoney,
  isValidCoordinates,
  mapLinks,
  normalizeUzbekPhone,
} from '../../lib/format';
import type { Branch } from './types';

function normalizeOpeningHours(value: string): string | null {
  const match = value
    .trim()
    .match(/^([01]\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return `${match[1]}:${match[2]} - ${match[3]}:${match[4]}`;
}

interface BranchForm {
  name: string;
  address: string;
  phone: string;
  latitude: string;
  longitude: string;
  openingHours: string;
  active: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  minOrderAmount: number;
}

const emptyBranch = (): BranchForm => ({
  name: '',
  address: '',
  phone: '',
  latitude: '',
  longitude: '',
  openingHours: '08:00 - 23:00',
  active: true,
  deliveryEnabled: true,
  pickupEnabled: true,
  minOrderAmount: 0,
});

export function BranchesPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [form, setForm] = useState<BranchForm>(emptyBranch);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Branch | null>(null);

  const query = useQuery({
    queryKey: queryKeys.branches(search),
    queryFn: ({ signal }) => gateway.branches(search, signal),
    enabled: gateway.available,
  });

  const saveMutation = useMutation({
    mutationFn: (payload: {
      lat: number;
      lng: number;
      phone: string;
      openingHours: string;
    }) =>
      gateway.saveBranch(
        {
          ...(editing ? { id: editing.id, version: editing.version } : {}),
          name: form.name.trim(),
          address: form.address.trim(),
          phone: payload.phone,
          latitude: payload.lat,
          longitude: payload.lng,
          openingHours: payload.openingHours,
          active: form.active,
          deliveryEnabled: true,
          pickupEnabled: true,
          deliveryFee: 0,
          minOrderAmount: form.minOrderAmount,
        },
        `branch:save:${editing?.id ?? 'new'}`,
      ),
    onSuccess: async () => {
      finishLogicalOperation(`branch:save:${editing?.id ?? 'new'}`);
      await client.invalidateQueries({ queryKey: ['branches'] });
      setOpen(false);
      notify(editing ? 'Filial yangilandi.' : 'Yangi filial yaratildi.');
    },
    onError: failure => {
      if (failure instanceof ApiError && [400, 403, 404, 422].includes(failure.status)) {
        finishLogicalOperation(`branch:save:${editing?.id ?? 'new'}`);
      }
      setFormError(errorMessage(failure));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (branch: Branch) =>
      gateway.archiveBranch(branch.id, branch.version, `branch:archive:${branch.id}`),
    onSuccess: async (_, branch) => {
      finishLogicalOperation(`branch:archive:${branch.id}`);
      await client.invalidateQueries({ queryKey: ['branches'] });
      notify('Filial arxivlandi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyBranch());
    setFormError(null);
    setOpen(true);
  }

  function openEdit(branch: Branch) {
    setEditing(branch);
    setForm({
      name: branch.name,
      address: branch.address,
      phone: branch.phone,
      latitude: branch.latitude === null ? '' : String(branch.latitude),
      longitude: branch.longitude === null ? '' : String(branch.longitude),
      openingHours: branch.openingHours,
      active: branch.active,
      deliveryEnabled: branch.deliveryEnabled,
      pickupEnabled: branch.pickupEnabled,
      minOrderAmount: branch.minOrderAmount,
    });
    setFormError(null);
    setOpen(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.address.trim()) {
      setFormError('Filial nomi va manzilini kiriting.');
      return;
    }
    const rawPhone = form.phone.trim();
    let normalizedPhone = '';
    if (rawPhone && rawPhone !== '+998') {
      const checked = normalizeUzbekPhone(rawPhone);
      if (!checked) {
        setFormError("Telefon raqamini +998 XX XXX-XX-XX formatida kiriting.");
        return;
      }
      normalizedPhone = checked;
    }
    const lat = form.latitude.trim() ? Number(form.latitude) : null;
    const lng = form.longitude.trim() ? Number(form.longitude) : null;
    if (lat === null || lng === null || !isValidCoordinates(lat, lng)) {
      setFormError("GPS kenglik va uzunlik koordinatalarini to'g'ri kiriting (kenglik -90..90, uzunlik -180..180).");
      return;
    }
    const openingHours = normalizeOpeningHours(form.openingHours);
    if (!openingHours) {
      setFormError("Ish vaqtini HH:MM - HH:MM ko'rinishida kiriting (masalan: 08:00 - 23:00).");
      return;
    }
    setFormError(null);
    saveMutation.mutate({ lat, lng, phone: normalizedPhone, openingHours });
  }

  return (
    <>
      <PageHeader
        title="Filiallar"
        description="Jamoangiz ishlaydigan manzillar, ish vaqti va xodimlar."
        action={
          <Button onClick={openCreate} disabled={!gateway.available}>
            <Plus size={17} />
            Yangi filial
          </Button>
        }
      />

      <section className="panel">
        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filial nomi yoki manzil…"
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
              {
                key: 'name',
                title: 'FILIAL',
                render: row => (
                  <div>
                    <strong>{row.name}</strong>
                    <div className="text-muted">{row.address}</div>
                  </div>
                ),
              },
              {
                key: 'hours',
                title: 'ISH VAQTI VA ALOQA',
                render: row => (
                  <div>
                    <div>{row.openingHours}</div>
                    <small className="text-muted">{row.phone}</small>
                  </div>
                ),
              },
              {
                key: 'delivery',
                title: 'XIZMATLAR',
                render: row => (
                  <div>
                    <div>
                      {[
                        row.deliveryEnabled ? 'Yetkazish' : null,
                        row.pickupEnabled ? 'Olib ketish' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    <small className="text-muted">
                      Yetkazish: {row.deliveryFee === 0 ? 'BEPUL' : formatMoney(row.deliveryFee)} ·
                      Min: {formatMoney(row.minOrderAmount)}
                    </small>
                  </div>
                ),
              },
              {
                key: 'staff',
                title: 'XODIMLAR',
                render: row =>
                  row.employeeNames.length ? row.employeeNames.join(', ') : 'Biriktirilmagan',
              },
              {
                key: 'status',
                title: 'HOLAT',
                render: row => <ActiveBadge active={row.active} archived={row.archived} />,
              },
              {
                key: 'actions',
                title: 'AMALLAR',
                render: row => {
                  const links = mapLinks(row.latitude, row.longitude);
                  return (
                    <div className="button-row">
                      {links && (
                        <a
                          className="button button-ghost"
                          href={links.google}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MapPin size={15} />
                          Xarita
                          <ExternalLink size={13} />
                        </a>
                      )}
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
                  );
                },
              },
            ]}
            mobileCard={row => (
              <>
                <div className="card-row">
                  <strong>{row.name}</strong>
                  <ActiveBadge active={row.active} archived={row.archived} />
                </div>
                <p className="text-muted">{row.address}</p>
                <p>
                  {row.openingHours} · {row.phone}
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
        title={editing ? 'Filialni tahrirlash' : 'Yangi filial'}
        onClose={() => setOpen(false)}
        wide
      >
        <form onSubmit={submit} noValidate>
          <div className="form-grid-2">
            <Field label="Filial nomi" htmlFor="branch-name">
              <input
                id="branch-name"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>
            <Field label="Telefon raqam" htmlFor="branch-phone">
              <input
                id="branch-phone"
                type="tel"
                inputMode="tel"
                placeholder="+998990824411"
                value={form.phone}
                onChange={event => setForm({ ...form, phone: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Manzil" htmlFor="branch-address">
            <input
              id="branch-address"
              value={form.address}
              onChange={event => setForm({ ...form, address: event.target.value })}
              required
            />
          </Field>
          <div className="form-grid-3">
            <Field label="Kenglik (Latitude)" htmlFor="branch-lat">
              <input
                id="branch-lat"
                type="number"
                step="any"
                value={form.latitude}
                onChange={event => setForm({ ...form, latitude: event.target.value })}
                placeholder="41.311081"
              />
            </Field>
            <Field label="Uzunlik (Longitude)" htmlFor="branch-lng">
              <input
                id="branch-lng"
                type="number"
                step="any"
                value={form.longitude}
                onChange={event => setForm({ ...form, longitude: event.target.value })}
                placeholder="69.240562"
              />
            </Field>
            <Field label="Ish vaqti" htmlFor="branch-hours">
              <input
                id="branch-hours"
                value={form.openingHours}
                onChange={event => setForm({ ...form, openingHours: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Minimal buyurtma summasi (UZS)" htmlFor="branch-min">
            <input
              id="branch-min"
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
          <div className="notice">
            <span>
              Yetkazib berish barcha filiallarda <strong>BEPUL (0 UZS)</strong>, olib ketish barcha
              faol filiallarda ishlaydi. Buyurtma boshiga bir marta 10 000 UZS ustama qo'shiladi.
            </span>
          </div>
          <div className="checkbox-row">
            <Checkbox
              label="Filial faol"
              checked={form.active}
              onChange={active => setForm({ ...form, active })}
            />
          </div>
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
        title="Filialni arxivlash"
        description={`"${archiveTarget?.name ?? ''}" filialini arxivlashni tasdiqlaysizmi?`}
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
