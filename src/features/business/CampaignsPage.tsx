import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Plus, Send } from 'lucide-react';
import {
  Button,
  ConfirmationDialog,
  DataTable,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { ImagePreview, ImageUpload } from '../../components/Media';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate } from '../../lib/format';
import type { Campaign } from './types';

const consentLabels: Record<Campaign['consentFilter'], string> = {
  ALL_CONSENTED: 'Rozilik bergan barcha mijozlar',
  ACTIVE_30_DAYS: 'Oxirgi 30 kunda faol mijozlar (rozilik bilan)',
  LOYALTY_ONLY: 'Sodiqlik dasturi aʼzolari (rozilik bilan)',
};

export function CampaignsPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [consentFilter, setConsentFilter] =
    useState<Campaign['consentFilter']>('ALL_CONSENTED');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sendTarget, setSendTarget] = useState<Campaign | null>(null);

  const query = useQuery({
    queryKey: queryKeys.campaigns,
    queryFn: ({ signal }) => gateway.campaigns(signal),
    enabled: gateway.available,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      gateway.createCampaign(
        {
          title: title.trim(),
          message: message.trim(),
          consentFilter,
          imageFile,
        },
        `campaign:create:${title.trim()}`,
      ),
    onSuccess: async () => {
      finishLogicalOperation(`campaign:create:${title.trim()}`);
      await client.invalidateQueries({ queryKey: queryKeys.campaigns });
      setOpen(false);
      setTitle('');
      setMessage('');
      setImageFile(null);
      notify('Aksiya qoralamasi saqlandi.');
    },
    onError: failure => {
      if (failure instanceof ApiError && [400, 403, 404, 422].includes(failure.status)) {
        finishLogicalOperation(`campaign:create:${title.trim()}`);
      }
      setFormError(errorMessage(failure));
    },
  });

  const sendMutation = useMutation({
    mutationFn: (campaign: Campaign) =>
      gateway.sendCampaign(campaign.id, `campaign:send:${campaign.id}`),
    onSuccess: async (_, campaign) => {
      finishLogicalOperation(`campaign:send:${campaign.id}`);
      await client.invalidateQueries({ queryKey: queryKeys.campaigns });
      notify('Aksiya rozilik bergan mijozlarga yuborildi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      setFormError('Sarlavha va xabar matnini kiriting.');
      return;
    }
    setFormError(null);
    createMutation.mutate();
  }

  return (
    <>
      <PageHeader
        title="Aksiyalar"
        description="Kampaniyalar yaratish, oldindan ko'rish, rozilik filtri va yetkazilish statistikasi."
        action={
          <Button
            onClick={() => {
              setTitle('');
              setMessage('');
              setImageFile(null);
              setFormError(null);
              setOpen(true);
            }}
            disabled={!gateway.available}
          >
            <Plus size={17} />
            Yangi aksiya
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
            emptyDescription="Hozircha aksiyalar mavjud emas."
            columns={[
              {
                key: 'title',
                title: 'AKSIYA',
                render: row => (
                  <div className="table-person">
                    <ImagePreview src={row.imageUrl} alt={row.title} className="product-thumb-img" />
                    <span>
                      <strong>{row.title}</strong>
                      <small>{row.message}</small>
                    </span>
                  </div>
                ),
              },
              {
                key: 'audience',
                title: 'AUDITORIYA',
                render: row => consentLabels[row.consentFilter],
              },
              {
                key: 'status',
                title: 'HOLAT',
                render: row => (
                  <span
                    className={`status-badge ${
                      row.status === 'SENT' ? 'status-success' : 'status-warning'
                    }`}
                  >
                    {row.status === 'SENT' ? 'Yuborilgan' : 'Qoralama'}
                  </span>
                ),
              },
              {
                key: 'stats',
                title: 'STATISTIKA',
                render: row =>
                  row.status === 'SENT'
                    ? `Yuborildi: ${row.sentCount} · Yetdi: ${row.deliveredCount} · Xato: ${row.failedCount}`
                    : 'Hali yuborilmagan',
              },
              {
                key: 'date',
                title: 'VAQT',
                render: row => formatDate(row.createdAt),
              },
              {
                key: 'actions',
                title: 'AMALLAR',
                render: row =>
                  row.status === 'DRAFT' ? (
                    <Button onClick={() => setSendTarget(row)}>
                      <Send size={15} />
                      Yuborish
                    </Button>
                  ) : (
                    <span className="text-muted">Yuborildi</span>
                  ),
              },
            ]}
            mobileCard={row => (
              <>
                <div className="card-row">
                  <strong>{row.title}</strong>
                  <span className="status-badge status-info">{row.status}</span>
                </div>
                <p>{row.message}</p>
                {row.status === 'DRAFT' && (
                  <Button onClick={() => setSendTarget(row)}>Yuborish</Button>
                )}
              </>
            )}
          />
        )}
      </section>

      <Dialog open={open} title="Yangi aksiya yaratish" onClose={() => setOpen(false)} wide>
        <form onSubmit={submit} noValidate>
          <Field label="Aksiya sarlavhasi" htmlFor="camp-title">
            <input
              id="camp-title"
              value={title}
              onChange={event => setTitle(event.target.value)}
              required
            />
          </Field>
          <Field label="Qabul qiluvchilar rozilik filtri" htmlFor="camp-consent">
            <select
              id="camp-consent"
              value={consentFilter}
              onChange={event =>
                setConsentFilter(event.target.value as Campaign['consentFilter'])
              }
            >
              {Object.entries(consentLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Xabar matni" htmlFor="camp-msg">
            <textarea
              id="camp-msg"
              value={message}
              onChange={event => setMessage(event.target.value)}
              required
            />
          </Field>
          <ImageUpload label="Aksiya rasmi (ixtiyoriy)" onChange={setImageFile} />

          <div className="campaign-preview">
            <div className="eyebrow text-muted">OLDINDAN KO'RISH</div>
            <div className="campaign-preview-box">
              <Megaphone size={18} />
              <div>
                <strong>{title || 'Aksiya sarlavhasi'}</strong>
                <p>{message || "Mijozga ko'rinadigan xabar matni shu yerda aks etadi."}</p>
              </div>
            </div>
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
            <Button type="submit" loading={createMutation.isPending}>
              Qoralama sifatida saqlash
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmationDialog
        open={sendTarget !== null}
        title="Aksiyani yuborish"
        description={`"${sendTarget?.title ?? ''}" aksiyasi faqat marketing xabarlariga rozilik bergan mijozlarga yuboriladi.`}
        financial
        financialLabel="Aksiya matni va auditoriya rozilik filtrini tekshirdim."
        confirmLabel="Yuborishni tasdiqlash"
        onClose={() => setSendTarget(null)}
        onConfirm={async () => {
          if (sendTarget) await sendMutation.mutateAsync(sendTarget);
        }}
      />
    </>
  );
}
