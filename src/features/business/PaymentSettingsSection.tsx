import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import {
  Button,
  Checkbox,
  ConfirmationDialog,
  ErrorState,
  Field,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { ImagePreview, ImageUpload } from '../../components/Media';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatDate } from '../../lib/format';
import type { PaymentSettingsData } from './types';

function normalizeCard(value: string): string {
  return value.replace(/\D/g, '').slice(0, 16);
}

interface DraftState {
  recipientCard: string;
  recipientName: string;
  cashEnabled: boolean;
  cardTransferEnabled: boolean;
  qrTransferEnabled: boolean;
  branchSettings: PaymentSettingsData['branchSettings'];
}

export function PaymentSettingsSection() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const query = useQuery({
    queryKey: queryKeys.paymentSettings,
    queryFn: ({ signal }) => gateway.paymentSettings(signal),
    enabled: gateway.available,
  });

  const [draft, setDraft] = useState<DraftState | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const form: DraftState = draft ?? {
    recipientCard: query.data?.recipientCard ?? '',
    recipientName: query.data?.recipientName ?? '',
    cashEnabled: query.data?.cashEnabled ?? true,
    cardTransferEnabled: query.data?.cardTransferEnabled ?? true,
    qrTransferEnabled: query.data?.qrTransferEnabled ?? false,
    branchSettings: query.data?.branchSettings ?? [],
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!query.data) throw new Error("To'lov sozlamalari yuklanmagan.");
      return gateway.savePaymentSettings(
        {
          recipientCard: normalizeCard(form.recipientCard),
          recipientName: form.recipientName.trim(),
          cashEnabled: form.cashEnabled,
          cardTransferEnabled: form.cardTransferEnabled,
          qrTransferEnabled: form.qrTransferEnabled,
          branchSettings: form.branchSettings,
          qrFile,
          version: query.data.version,
        },
        `payment-settings:v${query.data.version}`,
      );
    },
    onSuccess: async updated => {
      finishLogicalOperation(`payment-settings:v${updated.version - 1}`);
      client.setQueryData(queryKeys.paymentSettings, updated);
      setDraft(null);
      setQrFile(null);
      notify("To'lov sozlamalari saqlandi.");
    },
    onError: failure => setFormError(errorMessage(failure)),
  });

  function validateAndAskConfirm(event: React.FormEvent) {
    event.preventDefault();
    const digits = normalizeCard(form.recipientCard);
    if (form.cardTransferEnabled && digits.length !== 16) {
      setFormError("Kartaga o'tkazma yoqilgan bo'lsa, 16 xonali karta raqamini kiriting.");
      return;
    }
    if (form.cardTransferEnabled && !form.recipientName.trim()) {
      setFormError('Karta egasining ism-familiyasini kiriting.');
      return;
    }
    if (form.qrTransferEnabled && !qrFile && !query.data?.qrImageUrl) {
      setFormError("QR orqali o'tkazma yoqilgan bo'lsa, haqiqiy QR rasmni yuklang.");
      return;
    }
    if (!form.cashEnabled && !form.cardTransferEnabled && !form.qrTransferEnabled) {
      setFormError("Kamida bitta to'lov usuli faol bo'lishi kerak.");
      return;
    }
    setFormError(null);
    setConfirmOpen(true);
  }

  if (!gateway.available) return <Unavailable />;
  if (query.isPending) return <Skeleton rows={5} />;
  if (query.isError) {
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  }

  return (
    <div className="settings-stack">
      <form className="panel detail-card" onSubmit={validateAndAskConfirm} noValidate>
        <div className="panel-heading">
          <div>
            <h2>To'lov rekvizitlari va QR</h2>
            <p>Faqat qabul qiluvchi karta raqami, egasi va haqiqiy QR rasm sozlanadi.</p>
          </div>
        </div>

        <div className="notice">
          <ShieldAlert size={18} />
          <span>
            Xavfsizlik qoidasi: hech qachon PIN, CVV yoki SMS OTP kodlarini kiritmang.
          </span>
        </div>

        <div className="form-grid-2">
          <Field
            label="Qabul qiluvchi karta raqami (16 raqam)"
            htmlFor="pay-card"
            hint="Mijozlar faqat ushbu raqamga o'tkazma qiladi."
          >
            <input
              id="pay-card"
              inputMode="numeric"
              maxLength={19}
              placeholder="8600 0000 0000 0000"
              value={form.recipientCard}
              onChange={event =>
                setDraft({ ...form, recipientCard: normalizeCard(event.target.value) })
              }
            />
          </Field>
          <Field label="Qabul qiluvchi ism-familiyasi" htmlFor="pay-owner">
            <input
              id="pay-owner"
              value={form.recipientName}
              onChange={event => setDraft({ ...form, recipientName: event.target.value })}
            />
          </Field>
        </div>

        <div className="form-section">
          <h3>Global to'lov usullari</h3>
          <div className="checkbox-row">
            <Checkbox
              label="Naqd pul"
              checked={form.cashEnabled}
              onChange={cashEnabled => setDraft({ ...form, cashEnabled })}
            />
            <Checkbox
              label="Kartaga o'tkazma"
              checked={form.cardTransferEnabled}
              onChange={cardTransferEnabled => setDraft({ ...form, cardTransferEnabled })}
            />
            <Checkbox
              label="QR orqali o'tkazma"
              checked={form.qrTransferEnabled}
              onChange={qrTransferEnabled => setDraft({ ...form, qrTransferEnabled })}
            />
          </div>
        </div>

        <div className="form-section">
          <h3>To'lov QR rasmi</h3>
          <div className="qr-settings-row">
            {query.data.qrImageUrl && !qrFile && (
              <div>
                <p className="field-hint">Joriy QR rasm</p>
                <ImagePreview
                  src={query.data.qrImageUrl}
                  alt="Joriy to'lov QR kodi"
                  className="qr-preview-img"
                />
              </div>
            )}
            <ImageUpload
              label={query.data.qrImageUrl ? 'QR rasmni almashtirish' : 'QR rasm yuklash'}
              initialPreview={query.data.qrImageUrl}
              onChange={setQrFile}
            />
          </div>
        </div>

        {form.branchSettings.length > 0 && (
          <div className="form-section">
            <h3>Filiallar kesimida to'lov usullari</h3>
            <div className="table-desktop">
              <table>
                <thead>
                  <tr>
                    <th scope="col">FILIAL</th>
                    <th scope="col">NAQD</th>
                    <th scope="col">KARTA</th>
                    <th scope="col">QR</th>
                  </tr>
                </thead>
                <tbody>
                  {form.branchSettings.map((item, idx) => (
                    <tr key={item.branchId}>
                      <td>
                        <strong>{item.branchName}</strong>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${item.branchName} naqd`}
                          checked={item.cashEnabled}
                          onChange={event => {
                            const next = [...form.branchSettings];
                            next[idx] = { ...item, cashEnabled: event.target.checked };
                            setDraft({ ...form, branchSettings: next });
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${item.branchName} karta`}
                          checked={item.cardTransferEnabled}
                          onChange={event => {
                            const next = [...form.branchSettings];
                            next[idx] = { ...item, cardTransferEnabled: event.target.checked };
                            setDraft({ ...form, branchSettings: next });
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${item.branchName} QR`}
                          checked={item.qrTransferEnabled}
                          onChange={event => {
                            const next = [...form.branchSettings];
                            next[idx] = { ...item, qrTransferEnabled: event.target.checked };
                            setDraft({ ...form, branchSettings: next });
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <div className="dialog-actions">
          <Button type="submit" loading={saveMutation.isPending}>
            Rekvizitlarni saqlash
          </Button>
        </div>
      </form>

      {query.data.auditHistory.length > 0 && (
        <section className="panel detail-card">
          <div className="panel-heading">
            <div>
              <h2>To'lov sozlamalari audit tarixi</h2>
              <p>Rekvizit va QR o'zgarishlari jurnali</p>
            </div>
          </div>
          <ul className="audit-list">
            {query.data.auditHistory.map(item => (
              <li key={item.id}>
                <strong>{item.summary}</strong>
                <span className="text-muted">
                  {item.actorName} · {formatDate(item.at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmationDialog
        open={confirmOpen}
        title="To'lov rekvizitlarini o'zgartirish"
        description="To'lov kartasi, QR kodi yoki usullarini yangilashni tasdiqlaysizmi? Yangi buyurtmalar shu rekvizitga yo'naltiriladi."
        financial
        financialLabel="Qabul qiluvchi karta raqami va QR rasmini tekshirdim."
        confirmLabel="Tasdiqlash va saqlash"
        onClose={() => setConfirmOpen(false)}
        onConfirm={async () => {
          await saveMutation.mutateAsync();
        }}
      />
    </div>
  );
}
