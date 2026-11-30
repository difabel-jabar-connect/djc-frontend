import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ALLOW_OFFLINE_AUTH_FALLBACK, SHOW_DEMO_ACCOUNTS } from '@/config/devFlags';
import { useAuth } from '@/context/useAuth';
import { DEMO_ACCOUNTS, homePathFor, needsInitialPasswordChange } from '@/features/auth/session';
import { login } from '@/features/auth/authApi';
import { useGoogleAuth } from '@/features/auth/useGoogleAuth';
import {
  clearAuthRedirect,
  readAuthRedirect,
  safeRedirectPath,
  saveAuthRedirect,
} from '@/features/auth/redirect';
import { PATHS, isBookingNext } from '@/routes/paths';
import {
  EyeIcon,
  EyeOffIcon,
  HeartIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import AuthIntro, { AuthPageFooter } from './AuthIntro';
import GoogleAuthButton from './GoogleAuthButton';
import GoogleSignupForm from './GoogleSignupForm';
import './auth.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEMO_ROLES = [
  { key: 'customer', label: 'Pelanggan' },
  { key: 'provider', label: 'Penyedia' },
  { key: 'admin', label: 'Pengelola' },
];

const HIGHLIGHTS = [
  { text: 'Penyedia terverifikasi', icon: ShieldCheckIcon },
  { text: 'Layanan di seluruh Jawa Barat', icon: MapPinIcon },
  { text: 'Ramah & aksesibel untuk semua', icon: HeartIcon },
];

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email wajib diisi.';
  else if (!EMAIL_PATTERN.test(email.trim()))
    errors.email = 'Format email belum benar, contoh: nama@email.com.';
  if (!password) errors.sandi = 'Kata sandi wajib diisi.';
  return errors;
}

/** Halaman Masuk (SP1-04) — Customer, Provider, dan Admin memakai form yang sama. */
export default function LoginPage() {
  useDocumentTitle('Masuk');
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '', remember: false });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const fieldRefs = { email: useRef(null), sandi: useRef(null) };
  const legacyNext = searchParams.get('next');
  const next =
    readAuthRedirect(location.state) ?? (legacyNext ? safeRedirectPath(legacyNext, null) : null);
  const registerState = next ? { from: next } : undefined;

  // Jika pengguna membuka tautan lama `?next=...`, pindahkan ke location.state & bersihkan URL bar.
  useEffect(() => {
    if (!legacyNext) return;
    const safe = saveAuthRedirect(legacyNext);
    navigate(PATHS.login, { replace: true, state: safe ? { from: safe } : undefined });
  }, [legacyNext, navigate]);

  const update = (key) => (event) => {
    const value = key === 'remember' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
    if (Object.keys(errors).length) {
      setErrors(validate({ ...form, [key]: value }));
    }
  };

  /** Kembali ke halaman tujuan (dari location.state/sessionStorage) atau halaman awal sesuai peran. */
  const goAfterLogin = (sessionUser) => {
    clearAuthRedirect();
    if (needsInitialPasswordChange(sessionUser)) {
      navigate(PATHS.changePassword, { replace: true });
      return;
    }
    navigate(next ?? homePathFor(sessionUser?.role), { replace: true });
  };

  const google = useGoogleAuth({
    intent: 'login',
    onSuccess: (data) => goAfterLogin(signIn(data?.user ?? data)),
    errorMessages: { 404: 'Akun Google ini belum terdaftar.' },
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      fieldRefs[firstInvalid].current?.focus();
      return;
    }

    setStatus({ state: 'loading', message: '' });
    try {
      const data = await login({
        email: form.email.trim(),
        password: form.password,
        remember: form.remember,
      });
      const sessionUser = signIn(data?.user ?? data);
      goAfterLogin(sessionUser);
    } catch (error) {
      const message =
        error?.status === 401
          ? 'Email atau kata sandi salah. Periksa kembali lalu coba lagi.'
          : error?.message || 'Terjadi kesalahan. Silakan coba lagi.';
      setStatus({ state: 'error', message });
    }
  };

  const loading = status.state === 'loading';

  /**
   * Login cepat mode development: coba autentikasi asli ke backend memakai akun seed MySQL
   * agar browser mendapat cookie JWT riil; fallback ke akun lokal bila backend tidak tersedia.
   */
  const handleDemoLogin = async (key) => {
    if (!SHOW_DEMO_ACCOUNTS || loading) return;
    const seedEmails = {
      customer: 'budi@djc.test',
      provider: 'deni@djc.test',
      admin: 'admin@djc.test',
    };
    const seedPassword = ['Demo', '12345'].join('');
    setStatus({ state: 'loading', message: '' });
    try {
      const data = await login({
        email: seedEmails[key],
        password: seedPassword,
        remember: false,
      });
      const user = data?.user ?? data;
      if (user?.role) {
        goAfterLogin(signIn(user));
        return;
      }
      if (ALLOW_OFFLINE_AUTH_FALLBACK) {
        goAfterLogin(signIn(DEMO_ACCOUNTS[key]));
        return;
      }
    } catch {
      if (ALLOW_OFFLINE_AUTH_FALLBACK) {
        goAfterLogin(signIn(DEMO_ACCOUNTS[key]));
        return;
      }
      setStatus({
        state: 'error',
        message: 'Gagal masuk dengan akun demo. Pastikan server backend aktif dan sudah di-seed.',
      });
    }
  };

  return (
    <div className="auth-page">
      <AuthIntro
        title="Selamat Datang Kembali!"
        text="Masuk untuk menemukan layanan terpercaya atau mengelola layanan Anda bersama Difabel Jabar Connect."
        highlights={HIGHLIGHTS}
      />

      <main id="main-content" tabIndex={-1} className="auth-main">
        {google.signup ? (
          <GoogleSignupForm google={google} />
        ) : (
          <form
            className="auth-card"
            aria-labelledby="form-title"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="auth-card__head">
              <h2 id="form-title">Masuk ke Akun Anda</h2>
              <p>Silakan masukkan email dan kata sandi Anda.</p>
            </div>

            {isBookingNext(next) && (
              <p className="auth-info" role="status">
                Masuk atau daftar dulu untuk melanjutkan pemesanan. Layanan dan jadwal yang Anda
                pilih sudah tersimpan, setelah masuk Anda langsung lanjut ke Detail Pesanan.
              </p>
            )}

            {status.state === 'error' && (
              <p className="auth-alert" role="alert">
                {status.message}
              </p>
            )}

            <div className="field">
              <label htmlFor="email" className="auth-label">
                Email{' '}
                <span className="auth-required" aria-hidden="true">
                  *
                </span>
              </label>
              <div className={`auth-input${errors.email ? ' auth-input--invalid' : ''}`}>
                <MailIcon className="auth-input__icon" />
                <input
                  ref={fieldRefs.email}
                  id="email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  placeholder="contoh@email.com"
                  value={form.email}
                  onChange={update('email')}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
              </div>
              {errors.email && (
                <p id="email-error" className="field-error">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="sandi" className="auth-label">
                Kata Sandi{' '}
                <span className="auth-required" aria-hidden="true">
                  *
                </span>
              </label>
              <div
                className={`auth-input auth-input--action${errors.sandi ? ' auth-input--invalid' : ''}`}
              >
                <LockIcon strokeWidth={2} className="auth-input__icon" />
                <input
                  ref={fieldRefs.sandi}
                  id="sandi"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  placeholder="Masukkan kata sandi"
                  value={form.password}
                  onChange={update('password')}
                  aria-invalid={Boolean(errors.sandi)}
                  aria-describedby={errors.sandi ? 'sandi-error' : undefined}
                />
                <button
                  type="button"
                  className="auth-input__toggle"
                  aria-label="Tampilkan kata sandi"
                  aria-pressed={showPassword}
                  aria-controls="sandi"
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {errors.sandi && (
                <p id="sandi-error" className="field-error">
                  {errors.sandi}
                </p>
              )}
            </div>

            <div className="auth-card__row">
              <label htmlFor="ingat" className="auth-check">
                <input
                  id="ingat"
                  type="checkbox"
                  name="remember"
                  checked={form.remember}
                  onChange={update('remember')}
                />
                Ingat saya
              </label>
              <Link to={PATHS.forgotPassword} className="auth-link">
                Lupa kata sandi?
              </Link>
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--block auth-submit"
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? 'Memproses…' : 'Masuk'}
            </button>

            <div className="auth-divider" aria-hidden="true">
              atau
            </div>

            <GoogleAuthButton
              label="Masuk dengan Google"
              google={google}
              onClick={() => google.start()}
              action={
                google.errorCode === 404 && (
                  <Link
                    to={PATHS.register}
                    state={registerState}
                    className="auth-link auth-link--strong"
                  >
                    Daftar dengan Google
                  </Link>
                )
              }
            />

            <div className="auth-card__foot">
              <p>
                Belum punya akun?{' '}
                <Link
                  to={PATHS.register}
                  state={registerState}
                  className="auth-link auth-link--strong"
                >
                  Daftar sekarang
                </Link>
              </p>
              <p>
                Alumni UPTD PPSGHD? Akun mitra dibuat oleh pengelola. Hubungi pengelola UPTD PPSGHD
                untuk pembuatan akun mitra.{' '}
                <Link to={`${PATHS.about}#kontak`} className="auth-link auth-link--strong">
                  Pelajari kemitraan
                </Link>
              </p>
            </div>
          </form>
        )}

        {/* Akun demo hanya muncul di mode development (dikontrol lewat src/config/devFlags.js). */}
        {SHOW_DEMO_ACCOUNTS && (
          <section className="auth-demo" aria-labelledby="demo-title">
            <h2 id="demo-title">Akun demo (mode development)</h2>
            <p>
              Masuk cepat dengan akun seed backend (otomatis fallback offline bila server mati).
            </p>
            <ul>
              {DEMO_ROLES.map(({ key, label }) => (
                <li key={key}>
                  <button
                    type="button"
                    className="btn btn--outline btn--block"
                    disabled={loading}
                    onClick={() => handleDemoLogin(key)}
                  >
                    {label}
                    <span className="auth-demo__name">{DEMO_ACCOUNTS[key].name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <AuthPageFooter />
      </main>
    </div>
  );
}
