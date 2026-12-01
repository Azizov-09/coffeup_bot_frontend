import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import {
  Button,
  Checkbox,
  DataTable,
  ErrorState,
  Field,
  PageHeader,
  Skeleton,
  Tabs,
  Unavailable,
} from '../../components/ui';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate, formatMoney } from '../../lib/format';

interface ReferralForm {
  enabled: boolean;
  referrerReward: number;
  refereeDiscount: number;
}

export function ReferralsPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [tab, setTab] = useState<'history' | 'reviews'>('history');
  const [draft, setDraft] = useState<ReferralForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.referrals,
    queryFn: ({ signal }) => gateway.referrals(signal),
    enabled: gateway.available,
  });

  const form: ReferralForm = draft ?? {
    enabled: query.data?.enabled ?? true,
    referrerReward: query.data?.referrerReward ?? 15000,
    refereeDiscount: query.data?.refereeDiscount ?? 10000,
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!query.data) throw new Error('Referral sozlamalari yuklanmagan.');
      return gateway.saveReferralSettings(
        { ...form, version: query.data.version },
        `referral-settings:v${query.data.version}`,
      );
    },
    onSuccess: async updated => {
      finishLogicalOperation(`referral-settings:v${updated.version - 1}`);
      client.setQueryData(queryKeys.referrals, updated);
      setDraft(null);
      notify('Referral sozlamalari saqlandi.');
    },
    onError: failure => setFormError(errorMessage(failure)),
  });

  return (
    <>
      <PageHeader
        title="Referral"
        description="Takliflar dasturi mukofotlari, natijalar va mijozlar sharhlari."
      />

      {!gateway.available ? (
        <section className="panel resource-panel">
          <Unavailable />
        </section>
      ) : query.isPending ? (
        <section className="panel">
          <Skeleton rows={5} />
        </section>
      ) : query.isError ? (
        <section className="panel">
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        </section>
      ) : (
        <div className="settings-stack">
          <form
            className="panel detail-card"
            onSubmit={event => {
              event.preventDefault();
              setFormError(null);
              saveMutation.mutate();
            }}
          >
            <div className="panel-heading">
              <div>
                <h2>Referral sozlamalari</h2>
                <p>Taklif qiluvchi va yangi mijoz mukofotlari</p>
              </div>
            </div>
            <div className="form-grid-2">
              <Field label="Taklif qiluvchi mukofoti (UZS)" htmlFor="ref-reward">
                <input
                  id="ref-reward"
                  type="number"
                  min={0}
                  step={1000}
                  value={form.referrerReward}
                  onChange={event =>
                    setDraft({
                      ...form,
                      referrerReward: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                    })
                  }
                />
              </Field>
              <Field label="Yangi mijoz chegirmasi (UZS)" htmlFor="ref-discount">
                <input
                  id="ref-discount"
                  type="number"
                  min={0}
                  step={1000}
                  value={form.refereeDiscount}
                  onChange={event =>
                    setDraft({
                      ...form,
                      refereeDiscount: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                    })
                  }
                />
              </Field>
            </div>
            <Checkbox
              label="Referral dasturi faol"
              checked={form.enabled}
              onChange={enabled => setDraft({ ...form, enabled })}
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

          <section className="panel">
            <div className="panel-toolbar">
              <Tabs
                value={tab}
                onChange={setTab}
                items={[
                  { key: 'history', label: 'Takliflar tarixi', count: query.data.history.length },
                  { key: 'reviews', label: 'Mijozlar sharhlari', count: query.data.reviews.length },
                ]}
              />
            </div>

            {tab === 'history' ? (
              <DataTable
                rows={query.data.history}
                rowKey={row => row.id}
                columns={[
                  { key: 'referrer', title: 'TAKLIF QILUVCHI', render: row => row.referrerName },
                  { key: 'referee', title: 'YANGI MIJOZ', render: row => row.refereeName },
                  {
                    key: 'status',
                    title: 'HOLAT',
                    render: row => (
                      <span
                        className={`status-badge ${
                          row.status === 'REWARDED' ? 'status-success' : 'status-warning'
                        }`}
                      >
                        {row.status === 'REWARDED' ? "Mukofot to'langan" : 'Kutilmoqda'}
                      </span>
                    ),
                  },
                  {
                    key: 'reward',
                    title: 'MUKOFOT',
                    render: row => formatMoney(row.rewardAmount),
                  },
                  { key: 'date', title: 'SANA', render: row => formatDate(row.createdAt) },
                ]}
                mobileCard={row => (
                  <>
                    <div className="card-row">
                      <strong>{row.referrerName}</strong>
                      <span>{formatMoney(row.rewardAmount)}</span>
                    </div>
                    <p className="text-muted">Taklif: {row.refereeName}</p>
                  </>
                )}
              />
            ) : (
              <DataTable
                rows={query.data.reviews}
                rowKey={row => row.id}
                columns={[
                  { key: 'customer', title: 'MIJOZ', render: row => row.customerName },
                  { key: 'order', title: 'BUYURTMA', render: row => `#${row.orderNumber}` },
                  {
                    key: 'rating',
                    title: 'BAHO',
                    render: row => (
                      <span className="rating-pill">
                        <Star size={14} /> {row.rating}/5
                      </span>
                    ),
                  },
                  { key: 'comment', title: 'SHARH', render: row => row.comment },
                  { key: 'date', title: 'SANA', render: row => formatDate(row.createdAt) },
                ]}
                mobileCard={row => (
                  <>
                    <div className="card-row">
                      <strong>{row.customerName}</strong>
                      <span>{row.rating}/5</span>
                    </div>
                    <p>{row.comment}</p>
                  </>
                )}
              />
            )}
          </section>
        </div>
      )}
    </>
  );
}
