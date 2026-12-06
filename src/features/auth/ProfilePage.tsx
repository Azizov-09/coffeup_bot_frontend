import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from './authContext';
import { roleLabels } from '../../lib/labels';
import { Button, Field, PageHeader, Unavailable } from '../../components/ui';
import { useNotify } from '../../components/toastContext';
import { errorMessage } from '../../lib/http';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Joriy parolni kiriting.'),
    newPassword: z
      .string()
      .min(12, "Yangi parol kamida 12 ta belgidan iborat bo'lishi kerak.")
      .max(128, 'Parol 128 belgidan oshmasin.'),
    confirmPassword: z.string().min(1, 'Parolni tasdiqlang.'),
  })
  .refine(value => value.newPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Parollar mos kelmadi.',
  });

export function ProfilePage() {
  const auth = useAuth();
  const notify = useNotify();
  const [error, setError] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function submit(values: z.infer<typeof schema>) {
    try {
      setError(null);
      await auth.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      form.reset();
      notify('Parol yangilandi. Qayta kiring.');
    } catch (failure) {
      setError(errorMessage(failure));
      form.resetField('currentPassword');
    }
  }

  return (
    <>
      <PageHeader title="Mening profilim" description="Hisobingiz va shaxsiy xavfsizlik." />
      <div className="profile-grid">
        <section className="panel profile-details">
          <span className="avatar avatar-large">
            {auth.session?.displayName.slice(0, 1).toLocaleUpperCase('uz-UZ')}
          </span>
          <h2>{auth.session?.displayName}</h2>
          <p>{auth.session ? roleLabels[auth.session.role] : ''}</p>
          <dl>
            <dt>Foydalanuvchi nomi</dt>
            <dd>{auth.session?.username ?? '—'}</dd>
            <dt>Ish joyi</dt>
            <dd>{auth.session?.branchName ?? 'Barcha filiallar'}</dd>
          </dl>
        </section>

        <div className="profile-main-col">
        <section className="panel profile-password">
          <div className="panel-heading">
            <div>
              <h2>Parolni o'zgartirish</h2>
              <p>Parolingizni hech kimga bermang.</p>
            </div>
            <Button
              variant="ghost"
              onClick={() => setShowPasswords(current => !current)}
              aria-pressed={showPasswords}
            >
              {showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}
              {showPasswords ? 'Yashirish' : "Ko'rsatish"}
            </Button>
          </div>
          {!auth.available ? (
            <Unavailable />
          ) : (
            <form onSubmit={form.handleSubmit(submit)} noValidate>
              {(
                [
                  {
                    name: 'currentPassword',
                    label: 'Joriy parol',
                    autoComplete: 'current-password',
                  },
                  { name: 'newPassword', label: 'Yangi parol', autoComplete: 'new-password' },
                  {
                    name: 'confirmPassword',
                    label: 'Yangi parolni tasdiqlang',
                    autoComplete: 'new-password',
                  },
                ] as const
              ).map(field => (
                <Field
                  key={field.name}
                  label={field.label}
                  htmlFor={field.name}
                  error={form.formState.errors[field.name]?.message}
                >
                  <input
                    id={field.name}
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete={field.autoComplete}
                    {...form.register(field.name)}
                  />
                </Field>
              ))}
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              <Button type="submit" loading={form.formState.isSubmitting}>
                Parolni yangilash
              </Button>
            </form>
          )}
        </section>

        <section className="panel profile-telegram">
          <div className="panel-heading">
            <div>
              <h2>Telegram integratsiyasi</h2>
              <p>Xodim hisobi va Telegram administrator bog'lanishi.</p>
            </div>
            {auth.session?.telegramLinked === true ? (
              <span className="status-badge status-success">Telegram ulangan</span>
            ) : (
              <span className="status-badge status-muted">Telegram ulanmagan</span>
            )}
          </div>
          <dl>
            <dt>Ulanish holati</dt>
            <dd>
              {auth.session?.telegramLinked === true ? 'Telegram ulangan' : 'Telegram ulanmagan'}
            </dd>
            {auth.session?.telegramLinked === true && (
              <>
                <dt>Ulangan Telegram hisobi</dt>
                <dd>{auth.session.telegramUsername || 'Tasdiqlangan Telegram ID'}</dd>
              </>
            )}
          </dl>
          {auth.session?.telegramLinked !== true && (
            <p className="text-muted">
              Telegram administrator hisobi faqat server CLI orqali yaratilgan bir martalik xavfsiz
              havola bilan bog'lanadi; tasdiqlanmagan username avtomatik ulanmaydi.
            </p>
          )}
        </section>
        </div>
      </div>
    </>
  );
}
