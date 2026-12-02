import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  CircleCheck,
  Coffee,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from './authContext';
import { homeForRole } from './model';
import { Button, Field } from '../../components/ui';
import { errorMessage } from '../../lib/http';
import wordmarkLight from '../../assets/coffeeup-wordmark-light.png';

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Telefon yoki foydalanuvchi nomini kiriting.')
    .max(150, '150 ta belgidan oshmasin.'),
  password: z
    .string()
    .min(1, 'Parolni kiriting.')
    .max(256, 'Parol juda uzun.'),
});

export function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  if (auth.session) {
    return <Navigate to={homeForRole(auth.session.role)} replace />;
  }

  async function submit(values: z.infer<typeof loginSchema>) {
    setError(null);
    try {
      const session = await auth.login(values);
      form.reset();
      navigate(homeForRole(session.role), { replace: true });
    } catch (failure) {
      setError(errorMessage(failure));
      form.resetField('password');
    }
  }

  return (
    <main className="login-page">
      <section className="login-story" aria-label="COFFEEUP haqida">
        <a className="wordmark wordmark-light" href="/kirish" aria-label="COFFEEUP.UZ">
          <img
            src={wordmarkLight}
            alt="COFFEEUP"
            className="brand-wordmark-img brand-wordmark-lg"
          />
          <span className="wordmark-domain">.UZ</span>
        </a>
        <div className="story-content">
          <div className="eyebrow">
            <span /> HAR KUNI. HAR BIR FINJONDA.
          </div>
          <h1>
            Yaxshi qahva.
            <br />
            Ajoyib jamoa.
            <br />
            <em>Bir tizimda.</em>
          </h1>
          <p>
            Buyurtmadan tayyor finjongacha —
            <br />
            ishingizni bir joyda boshqaring.
          </p>
          <div className="coffee-art" aria-hidden="true">
            <div className="cup-shadow" />
            <div className="saucer">
              <div className="cup-handle" />
              <div className="cup">
                <div className="coffee-surface">
                  <div className="latte-leaf" />
                  <div className="latte-stem" />
                </div>
              </div>
            </div>
            <span className="art-caption">E'TIBOR HAR BIR DETALDA</span>
          </div>
        </div>
        <footer className="story-footer">
          <span>© {new Date().getFullYear()} COFFEEUP.UZ</span>
          <span>Toshkent, O'zbekiston</span>
        </footer>
      </section>

      <section className="login-panel">
        <div className="login-top">
          <span>XODIMLAR UCHUN</span>
          <span className="secure-tag">
            <ShieldCheck size={15} /> Himoyalangan kirish
          </span>
        </div>

        <div className="login-form-wrap">
          <div className="login-symbol">
            <LockKeyhole size={25} />
          </div>
          <div className="eyebrow text-muted">BOSHQARUV TIZIMI</div>
          <h2>Xush kelibsiz.</h2>
          <p className="login-description">Ishni boshlash uchun hisobingizga kiring.</p>

          {auth.expired && (
            <div className="notice notice-warning" role="alert">
              Sessiyangiz tugadi. Davom etish uchun qayta kiring.
            </div>
          )}
          {!auth.available && (
            <div className="notice" role="status">
              <AlertCircle size={19} />
              <div>
                <strong>Tizim ulanishi kutilmoqda</strong>
                <p>Kirish xizmati hozircha mavjud emas. Administrator bilan bog'laning.</p>
              </div>
            </div>
          )}

          <form onSubmit={form.handleSubmit(submit)} noValidate>
            <Field
              label="Telefon yoki foydalanuvchi nomi"
              htmlFor="identifier"
              error={form.formState.errors.identifier?.message}
            >
              <input
                id="identifier"
                autoComplete="username"
                placeholder="Foydalanuvchi nomingiz"
                aria-invalid={!!form.formState.errors.identifier}
                aria-describedby={form.formState.errors.identifier ? 'identifier-error' : undefined}
                {...form.register('identifier')}
              />
            </Field>
            <Field
              label="Parol"
              htmlFor="password"
              error={form.formState.errors.password?.message}
            >
              <div className="password-field">
                <input
                  id="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Parolingizni kiriting"
                  aria-invalid={!!form.formState.errors.password}
                  aria-describedby={form.formState.errors.password ? 'password-error' : undefined}
                  {...form.register('password')}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                  aria-pressed={visible}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="login-submit"
              loading={form.formState.isSubmitting}
              disabled={!auth.available || auth.loading}
            >
              Tizimga kirish
            </Button>
          </form>

          <div className="login-help">
            <CircleCheck size={16} />
            <p>
              Hisobingizga kira olmayapsizmi?
              <br />
              <strong>Filial administratoriga murojaat qiling.</strong>
            </p>
          </div>
        </div>

        <footer className="login-bottom">
          <span>Jamoangiz uchun yaratilgan.</span>
          <Coffee size={18} />
          <span>COFFEEUP.UZ</span>
        </footer>
      </section>
    </main>
  );
}
