import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Button,
  Checkbox,
  DataTable,
  ErrorState,
  Field,
  PageHeader,
  Pagination,
  Skeleton,
  Tabs,
  Unavailable,
} from '../../components/ui';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate } from '../../lib/format';
import { roleLabels } from '../../lib/labels';
import { PaymentSettingsSection } from './PaymentSettingsSection';
import type { BusinessSettingsData } from './types';

function BusinessSettingsTab() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const query = useQuery({
    queryKey: queryKeys.settings,
    queryFn: ({ signal }) => gateway.businessSettings(signal),
    enabled: gateway.available,
  });

  const [draft, setDraft] = useState<BusinessSettingsData | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const form = draft ?? query.data ?? null;

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!form) throw new Error('Sozlamalar yuklanmagan.');
      return gateway.saveBusinessSettings(form, `business-settings:v${form.version}`);
    },
    onSuccess: async updated => {
      finishLogicalOperation(`business-settings:v${updated.version - 1}`);
      client.setQueryData(queryKeys.settings, updated);
      setDraft(null);
      notify('Biznes sozlamalari saqlandi.');
    },
    onError: failure => setFormError(errorMessage(failure)),
  });

  if (!gateway.available) return <Unavailable />;
  if (query.isPending || !form) return <Skeleton rows={5} />;
  if (query.isError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <form
      className="panel detail-card"
      onSubmit={event => {
        event.preventDefault();
        if (!form.businessName.trim()) {
          setFormError('Biznes nomini kiriting.');
          return;
        }
        setFormError(null);
        saveMutation.mutate();
      }}
      noValidate
    >
      <div className="panel-heading">
        <div>
          <h2>Biznes, brend, aloqa va yetkazib berish</h2>
          <p>Asosiy korporativ rekvizitlar va standart yetkazish parametrlari</p>
        </div>
      </div>

      <div className="form-grid-2">
        <Field label="Biznes nomi" htmlFor="set-name">
          <input
            id="set-name"
            value={form.businessName}
            onChange={event => setDraft({ ...form, businessName: event.target.value })}
          />
        </Field>
        <Field label="Brend shiori" htmlFor="set-tagline">
          <input
            id="set-tagline"
            value={form.brandTagline}
            onChange={event => setDraft({ ...form, brandTagline: event.target.value })}
          />
        </Field>
      </div>

      <div className="form-grid-2">
        <Field label="Qo'llab-quvvatlash telefoni" htmlFor="set-phone">
          <input
            id="set-phone"
            value={form.supportPhone}
            onChange={event => setDraft({ ...form, supportPhone: event.target.value })}
          />
        </Field>
        <Field label="Aloqa email" htmlFor="set-email">
          <input
            id="set-email"
            type="email"
            value={form.supportEmail}
            onChange={event => setDraft({ ...form, supportEmail: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Bosh ofis manzili" htmlFor="set-addr">
        <input
          id="set-addr"
          value={form.address}
          onChange={event => setDraft({ ...form, address: event.target.value })}
        />
      </Field>

      <div className="form-grid-3">
        <Field label="Standart yetkazish narxi (UZS)" htmlFor="set-fee">
          <input
            id="set-fee"
            type="number"
            min={0}
            step={1000}
            value={form.defaultDeliveryFee}
            onChange={event =>
              setDraft({
                ...form,
                defaultDeliveryFee: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
              })
            }
          />
        </Field>
        <Field label="Minimal buyurtma (UZS)" htmlFor="set-min">
          <input
            id="set-min"
            type="number"
            min={0}
            step={1000}
            value={form.defaultMinOrder}
            onChange={event =>
              setDraft({
                ...form,
                defaultMinOrder: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
              })
            }
          />
        </Field>
        <Field label="Tayyorlash vaqti (daq)" htmlFor="set-prep">
          <input
            id="set-prep"
            type="number"
            min={1}
            max={180}
            value={form.prepTimeMinutes}
            onChange={event =>
              setDraft({
                ...form,
                prepTimeMinutes: Math.max(1, Math.trunc(Number(event.target.value) || 10)),
              })
            }
          />
        </Field>
      </div>

      <Checkbox
        label="Yetkazib berish xizmati yoqilgan"
        checked={form.deliveryEnabled}
        onChange={deliveryEnabled => setDraft({ ...form, deliveryEnabled })}
      />

      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <div className="dialog-actions">
        <Button type="submit" loading={saveMutation.isPending}>
          Saqlash
        </Button>
      </div>
    </form>
  );
}

function AuditLogTab() {
  const gateway = useBusiness();
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: queryKeys.auditLogs(page),
    queryFn: ({ signal }) => gateway.auditLogs(page, signal),
    enabled: gateway.available,
  });

  if (!gateway.available) return <Unavailable />;
  if (query.isPending) return <Skeleton rows={5} />;
  if (query.isError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <section className="panel">
      <DataTable
        rows={query.data.items}
        rowKey={row => row.id}
        columns={[
          { key: 'at', title: 'VAQT', render: row => formatDate(row.at) },
          {
            key: 'actor',
            title: 'XODIM',
            render: row => (
              <span>
                <strong>{row.actorName}</strong> ({roleLabels[row.actorRole]})
              </span>
            ),
          },
          { key: 'action', title: 'AMAL', render: row => row.action },
          { key: 'resource', title: 'OBYEKT', render: row => row.resource },
          { key: 'details', title: 'TAFSILOT', render: row => row.details },
        ]}
        mobileCard={row => (
          <>
            <div className="card-row">
              <strong>{row.action}</strong>
              <small>{formatDate(row.at)}</small>
            </div>
            <p>
              {row.actorName} · {row.resource}
            </p>
            <p className="text-muted">{row.details}</p>
          </>
        )}
      />
      <Pagination page={query.data.page} pages={query.data.pages} onChange={setPage} />
    </section>
  );
}

export function SettingsPage() {
  const [tab, setTab] = useState<'business' | 'payment' | 'loyalty' | 'audit'>('business');

  return (
    <>
      <PageHeader
        title="Sozlamalar"
        description="Biznes, brend, yetkazib berish, to'lov rekvizitlari, sodiqlik va audit jurnali."
        action={
          <Link className="button button-secondary" to="/profil">
            Profil va parol
          </Link>
        }
      />

      <div className="panel-toolbar standalone-tabs">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: 'business', label: 'Biznes va yetkazish' },
            { key: 'payment', label: "To'lov va QR" },
            { key: 'loyalty', label: 'Bonus va referral' },
            { key: 'audit', label: 'Audit jurnali' },
          ]}
        />
      </div>

      {tab === 'business' && <BusinessSettingsTab />}
      {tab === 'payment' && <PaymentSettingsSection />}
      {tab === 'loyalty' && (
        <section className="panel detail-card">
          <div className="panel-heading">
            <div>
              <h2>Bonus va referral sozlamalari</h2>
              <p>
                Bonus foizlari, keshbek va taklif mukofotlari alohida bo'limlarda boshqariladi.
              </p>
            </div>
          </div>
          <div className="button-row">
            <Link className="button button-primary" to="/bonuslar">
              Bonus sozlamalariga o'tish
            </Link>
            <Link className="button button-secondary" to="/referral">
              Referral sozlamalariga o'tish
            </Link>
          </div>
        </section>
      )}
      {tab === 'audit' && <AuditLogTab />}
    </>
  );
}
