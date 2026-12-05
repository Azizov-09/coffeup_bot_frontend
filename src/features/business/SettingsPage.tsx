import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Phone, ShieldAlert } from 'lucide-react';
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
import { useAuth } from '../auth/authContext';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import {
  formatDate,
  formatUzbekPhone,
  normalizeUzbekPhone,
  sanitizePhoneHref,
} from '../../lib/format';
import { roleLabels } from '../../lib/labels';
import { PaymentSettingsSection } from './PaymentSettingsSection';
import type { BusinessSettingsData } from './types';

function ContactSettingsSection({ settings }: { settings: BusinessSettingsData }) {
  const gateway = useBusiness();
  const { session } = useAuth();
  const client = useQueryClient();
  const notify = useNotify();

  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  const isAdmin = session?.role === 'ADMIN';
  const contactAvailable = settings.contactPhoneAvailable ?? true;
  const savedPhone = settings.supportPhone.trim();
  const formattedPhone = savedPhone ? formatUzbekPhone(savedPhone) : '—';
  const phoneHref = sanitizePhoneHref(savedPhone);
  const phoneValue = phoneDraft ?? (savedPhone ? formatUzbekPhone(savedPhone) : '');

  const contactMutation = useMutation({
    mutationFn: (normalizedPhone: string) =>
      gateway.saveBusinessSettings(
        { ...settings, supportPhone: normalizedPhone },
        `contact-phone:v${settings.version}`,
      ),
    onSuccess: async updated => {
      finishLogicalOperation(`contact-phone:v${settings.version}`);
      client.setQueryData(queryKeys.settings, updated);
      setPhoneDraft(null);
      setContactError(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.bonuses }),
        client.invalidateQueries({ queryKey: queryKeys.referrals }),
        client.invalidateQueries({ queryKey: ['auditLogs'] }),
      ]);
      notify("Aloqa ma'lumotlari saqlandi va Telegram bot bilan sinxronlashtirildi.");
    },
    onError: failure => {
      const message = errorMessage(failure);
      setContactError(message);
      notify(message, 'error');
    },
  });

  function handleContactSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!isAdmin) {
      const message = "Aloqa raqamini faqat administrator o'zgartira oladi.";
      setContactError(message);
      notify(message, 'error');
      return;
    }
    if (!contactAvailable) {
      const message = "Backend aloqa raqami shartnomasi hali mavjud emas.";
      setContactError(message);
      notify(message, 'error');
      return;
    }
    if (!phoneValue.trim()) {
      const message = 'Telefon raqamini kiriting.';
      setContactError(message);
      notify(message, 'error');
      return;
    }
    const normalized = normalizeUzbekPhone(phoneValue);
    if (!normalized) {
      const message = "To'g'ri O'zbekiston telefon raqamini kiriting (+998 XX XXX-XX-XX).";
      setContactError(message);
      notify(message, 'error');
      return;
    }
    setContactError(null);
    contactMutation.mutate(normalized);
  }

  return (
    <form className="panel detail-card" onSubmit={handleContactSubmit} noValidate>
      <div className="panel-heading">
        <div>
          <h2>Aloqa ma'lumotlari</h2>
          <p>
            Mijozlarni qo'llab-quvvatlash uchun rasmiy telefon raqami. Saqlanganda Telegram mijozlar
            boti bilan sinxronlanadi.
          </p>
        </div>
        {contactAvailable ? (
          <span className="status-badge status-success">Telegram bot bilan sinxron</span>
        ) : (
          <span className="status-badge status-muted">Shartnoma kutilmoqda</span>
        )}
      </div>

      <dl className="summary-list">
        <div>
          <dt>Joriy rasmiy qo'llab-quvvatlash raqami</dt>
          <dd>{phoneHref ? <a href={phoneHref}>{formattedPhone}</a> : formattedPhone}</dd>
        </div>
      </dl>

      <div className="form-section">
        {!contactAvailable && (
          <div className="notice" role="status">
            <Phone size={18} />
            <span>
              Backend API hozircha <code>contact_phone</code> maydonini qaytarmadi. Backend
              yangilanishi joylashtirilgach rasmiy raqam shu yerda ko'rinadi va tahrirlash ishlaydi.
            </span>
          </div>
        )}

        {!isAdmin && (
          <div className="notice" role="status">
            <ShieldAlert size={18} />
            <span>Aloqa raqamini faqat administrator tahrirlashi mumkin.</span>
          </div>
        )}

        <Field
          label="Qo'llab-quvvatlash telefoni (+998)"
          htmlFor="contact-phone"
          error={contactError ?? undefined}
          hint="O'zbekiston raqami formati: +998 (XX) XXX-XX-XX. Saqlangandan so'ng Telegram botda darhol yangilanadi."
        >
          <input
            id="contact-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+998 (__) ___-__-__"
            value={phoneValue}
            disabled={!isAdmin || !contactAvailable || contactMutation.isPending}
            onChange={event => {
              setPhoneDraft(event.target.value);
              if (contactError) setContactError(null);
            }}
          />
        </Field>
      </div>

      <div className="dialog-actions">
        <Button
          type="submit"
          loading={contactMutation.isPending}
          disabled={!isAdmin || !contactAvailable}
        >
          Aloqa raqamini saqlash
        </Button>
      </div>
    </form>
  );
}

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
    onError: failure => {
      const message = errorMessage(failure);
      setFormError(message);
      notify(message, 'error');
    },
  });

  if (!gateway.available) return <Unavailable />;
  if (query.isPending || !form) return <Skeleton rows={5} />;
  if (query.isError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <div className="settings-stack">
      <ContactSettingsSection settings={query.data} />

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
            <h2>Biznes, brend va yetkazish</h2>
            <p>Asosiy korporativ rekvizitlar va xizmat ko'rsatish parametrlari</p>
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
          <Field label="Aloqa email" htmlFor="set-email">
            <input
              id="set-email"
              type="email"
              value={form.supportEmail}
              onChange={event => setDraft({ ...form, supportEmail: event.target.value })}
            />
          </Field>
          <Field label="Bosh ofis manzili" htmlFor="set-addr">
            <input
              id="set-addr"
              value={form.address}
              onChange={event => setDraft({ ...form, address: event.target.value })}
            />
          </Field>
        </div>

        <div className="form-grid-2">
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
        <div className="notice">
          <span>
            Yetkazib berish barcha buyurtmalarda <strong>BEPUL (0 UZS)</strong>. Buyurtma boshiga bir
            marta 10 000 UZS ustama qo'shiladi.
          </span>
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
    </div>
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
