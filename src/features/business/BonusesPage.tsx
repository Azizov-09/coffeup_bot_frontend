import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Checkbox,
  DataTable,
  ErrorState,
  Field,
  PageHeader,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate, formatMoney } from '../../lib/format';

interface BonusForm {
  enabled: boolean;
  earnPercent: number;
  maxRedeemPercent: number;
  welcomeBonus: number;
}

export function BonusesPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const query = useQuery({
    queryKey: queryKeys.bonuses,
    queryFn: ({ signal }) => gateway.bonuses(signal),
    enabled: gateway.available,
  });

  const [draft, setDraft] = useState<BonusForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const form: BonusForm = draft ?? {
    enabled: query.data?.enabled ?? true,
    earnPercent: query.data?.earnPercent ?? 5,
    maxRedeemPercent: query.data?.maxRedeemPercent ?? 30,
    welcomeBonus: query.data?.welcomeBonus ?? 10000,
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!query.data) throw new Error('Bonus sozlamalari yuklanmagan.');
      return gateway.saveBonusSettings(
        { ...form, version: query.data.version },
        `bonus-settings:v${query.data.version}`,
      );
    },
    onSuccess: async updated => {
      finishLogicalOperation(`bonus-settings:v${updated.version - 1}`);
      client.setQueryData(queryKeys.bonuses, updated);
      setDraft(null);
      notify('Bonus sozlamalari saqlandi.');
    },
    onError: failure => setFormError(errorMessage(failure)),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (
      form.earnPercent < 0 ||
      form.earnPercent > 50 ||
      form.maxRedeemPercent < 0 ||
      form.maxRedeemPercent > 100
    ) {
      setFormError('Foiz qiymatlarini tekshiring.');
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  }

  return (
    <>
      <PageHeader
        title="Bonuslar"
        description="Sodiqlik dasturi sozlamalari va haqiqiy bonus tranzaksiyalari."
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
          <form className="panel detail-card" onSubmit={submit} noValidate>
            <div className="panel-heading">
              <div>
                <h2>Bonus tizimi qoidalari</h2>
                <p>Bonus hisoblash va chegirma backend tomonidan amalga oshiriladi.</p>
              </div>
            </div>
            <div className="form-grid-3">
              <Field label="Keshbek foizi (%)" htmlFor="bonus-earn">
                <input
                  id="bonus-earn"
                  type="number"
                  min={0}
                  max={50}
                  value={form.earnPercent}
                  onChange={event =>
                    setDraft({
                      ...form,
                      earnPercent: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                    })
                  }
                />
              </Field>
              <Field label="Maksimal to'lash foizi (%)" htmlFor="bonus-redeem">
                <input
                  id="bonus-redeem"
                  type="number"
                  min={0}
                  max={100}
                  value={form.maxRedeemPercent}
                  onChange={event =>
                    setDraft({
                      ...form,
                      maxRedeemPercent: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                    })
                  }
                />
              </Field>
              <Field label="Ro'yxatdan o'tish bonusi (UZS)" htmlFor="bonus-welcome">
                <input
                  id="bonus-welcome"
                  type="number"
                  min={0}
                  step={1000}
                  value={form.welcomeBonus}
                  onChange={event =>
                    setDraft({
                      ...form,
                      welcomeBonus: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                    })
                  }
                />
              </Field>
            </div>
            <Checkbox
              label="Bonus tizimi faol"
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
                Sozlamalarni saqlash
              </Button>
            </div>
          </form>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Bonus tranzaksiyalari</h2>
                <p>Mijozlar hisobidagi harakatlar</p>
              </div>
            </div>
            <DataTable
              rows={query.data.transactions}
              rowKey={row => row.id}
              columns={[
                {
                  key: 'customer',
                  title: 'MIJOZ',
                  render: row => <strong>{row.customerName}</strong>,
                },
                { key: 'type', title: 'TURI', render: row => row.type },
                {
                  key: 'amount',
                  title: 'MIQDOR',
                  render: row => <strong className="money">{formatMoney(row.amount)}</strong>,
                },
                {
                  key: 'order',
                  title: 'BUYURTMA',
                  render: row => (row.orderNumber ? `#${row.orderNumber}` : '—'),
                },
                { key: 'note', title: 'IZOH', render: row => row.note ?? '—' },
                { key: 'date', title: 'VAQT', render: row => formatDate(row.createdAt) },
              ]}
              mobileCard={row => (
                <>
                  <div className="card-row">
                    <strong>{row.customerName}</strong>
                    <strong className="money">{formatMoney(row.amount)}</strong>
                  </div>
                  <p className="text-muted">
                    {row.type} · {formatDate(row.createdAt)}
                  </p>
                </>
              )}
            />
          </section>
        </div>
      )}
    </>
  );
}
