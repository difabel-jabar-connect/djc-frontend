import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useAuth } from '@/context/useAuth';
import { apiErrorMessage } from '@/lib/api/client';
import { homePathFor } from '@/features/auth/session';
import { useGoogleAuth } from '@/features/auth/useGoogleAuth';
import { register } from '@/features/auth/authApi';
import { PASSWORD_MIN, passwordStrength } from '@/features/auth/password';
import { PHONE_PATTERN, normalizePhone } from '@/features/auth/phone';
import { PATHS, isBookingNext } from '@/routes/paths';
import {
  clearAuthRedirect,
  readAuthRedirect,
  safeRedirectPath,
  saveAuthRedirect,
} from '@/features/auth/redirect';
import {
  CircleCheckIcon,
  HeartIcon,
  MailIcon,
  MapIcon,
  ShieldCheckIcon,
  UserIcon,
} from '@/components/ui/icons';
import AuthIntro, { AuthPageFooter } from './AuthIntro';
import GoogleAuthButton from './GoogleAuthButton';
import { AuthField, PasswordField } from './AuthFields';
import './auth.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HIGHLIGHTS = [
  { text: 'Gratis dan mudah didaftarkan', icon: CircleCheckIcon },
  { text: 'Temukan layanan terdekat lewat peta', icon: MapIcon },
  { text: 'Dukung kemandirian alumni difabel', icon: HeartIcon },
];

/** Pendaftaran mandiri hanya untuk Pengguna (API-04): akun Mitra dibuat oleh pengelola UPTD PPSGHD. */
const API_ROLE = 'customer';

const FIELD_ORDER = ['nama', 'email', 'wa', 'sandi', 'sandi2', 'setuju'];

function validate(form) {
  const errors = {};
  const trimmedName = form.name.trim();
  if (!trimmedName) errors.nama = 'Nama lengkap wajib diisi.';
  else if (trimmedName.length < 2) errors.nama = 'Nama lengkap minimal 2 karakter.';
  else if (trimmedName.length > 100) errors.nama = 'Nama lengkap maksimal 100 karakter.';
  if (!form.email.trim()) errors.email = 'Email wajib diisi.';
  else if (form.email.trim().length > 255) errors.email = 'Email maksimal 255 karakter.';
  else if (!EMAIL_PATTERN.test(form.email.trim()))
    errors.email = 'Format email belum benar, contoh: nama@email.com.';
  if (!form.phone) errors.wa = 'Nomor HP wajib diisi.';
  else if (!PHONE_PATTERN.test(normalizePhone(form.phone)))
    errors.wa = 'Nomor HP belum valid, contoh: 81234567890.';
  if (!form.password) errors.sandi = 'Kata sandi wajib diisi.';
  else if (form.password.length < PASSWORD_MIN)
    errors.sandi = `Kata sandi minimal ${PASSWORD_MIN} karakter.`;
  else if (form.password.length > 72) errors.sandi = 'Kata sandi maksimal 72 karakter.';
  if (!form.confirm) errors.sandi2 = 'Ulangi kata sandi Anda.';
  else if (form.confirm !== form.password) errors.sandi2 = 'Konfirmasi kata sandi tidak sama.';
  if (!form.agree)
    errors.setuju = 'Anda perlu menyetujui Syarat & Ketentuan dan Kebijakan Privasi.';
  return errors;
}

/** Isian yang tetap wajib saat daftar dengan Google (nomor HP wajib di backend POST /auth/google). */
const GOOGLE_REQUIRED = ['wa', 'setuju'];

function StrengthMeter({ password }) {
  const strength = passwordStrength(password);
  return (
    <div className="strength" aria-live="polite">
      <div className={`strength__bars strength__bars--${strength.tone}`} aria-hidden="true">
        {[1, 2, 3].map((level) => (
          <span key={level} className={level <= strength.score ? 'is-on' : undefined} />
        ))}
      </div>
      <span className="strength__text">
        Kekuatan sandi: <strong>{strength.label}</strong> · gunakan huruf, angka, dan simbol.
      </span>
    </div>
  );
}

/** Halaman Daftar Akun (US-CUST-01) — khusus Pengguna; akun Mitra dibuat oleh pengelola (API-04). */
export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();
  const [searchParams] = useSearchParams();
  // Tujuan setelah akun siap (mis. lanjut pemesanan) — dibawa lewat location.state, bukan `?next=`.
  const legacyNext = searchParams.get('next');
  const legacyRole = searchParams.get('peran');
  const next =
    readAuthRedirect(location.state) ?? (legacyNext ? safeRedirectPath(legacyNext, null) : null);
  const loginState = next ? { from: next } : undefined;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!legacyNext && !legacyRole) return;
    const safe = legacyNext ? saveAuthRedirect(legacyNext) : next;
    const cleanParams = new URLSearchParams(searchParams);
    cleanParams.delete('next');
    cleanParams.delete('peran');
    const qs = cleanParams.toString();
    navigate(qs ? `${PATHS.register}?${qs}` : PATHS.register, {
      replace: true,
      state: safe ? { from: safe } : undefined,
    });
  }, [legacyNext, legacyRole, navigate, next, searchParams]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
    agree: false,
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  useDocumentTitle('Daftar Akun');

  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    const next = { ...form, [key]: value };
    setForm(next);
    if (Object.keys(errors).length) setErrors(validate(next));
  };

  const google = useGoogleAuth({
    intent: 'register',
    errorMessages: { 409: 'Akun Google ini sudah terdaftar.' },
    onSuccess: (data) => {
      if (!mountedRef.current) return;
      const user = data?.user ?? data;
      clearAuthRedirect();
      navigate(next ?? homePathFor(signIn(user)?.role), { replace: true });
    },
  });

  const loading = status.state === 'loading';
  const busy = loading || google.loading;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const nextErrors = validate(form);
    setErrors(nextErrors);
    const firstInvalid = FIELD_ORDER.find((key) => nextErrors[key]);
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setStatus({ state: 'loading', message: '' });
    try {
      const email = form.email.trim();
      await register({
        role: API_ROLE,
        name: form.name.trim(),
        email,
        phone: `+62${normalizePhone(form.phone)}`,
        password: form.password,
      });
      if (!mountedRef.current) return;
      navigate(PATHS.registerSuccess, { state: { email, from: next } });
    } catch (error) {
      if (!mountedRef.current) return;
      const message =
        error?.status === 409
          ? 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.'
          : apiErrorMessage(error, 'Terjadi kesalahan. Silakan coba lagi.');
      setStatus({ state: 'error', message });
    }
  };

  const handleGoogle = () => {
    if (busy) return;
    const allErrors = validate(form);
    const nextErrors = Object.fromEntries(
      Object.entries(allErrors).filter(([key]) => GOOGLE_REQUIRED.includes(key)),
    );
    setErrors(nextErrors);
    const firstInvalid = FIELD_ORDER.find((key) => nextErrors[key]);
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    google.start({
      role: API_ROLE,
      phone: `+62${normalizePhone(form.phone)}`,
    });
  };

  return (
    <div className="auth-page">
      <AuthIntro
        title="Mulai Terhubung Bersama Kami!"
        text="Daftar sekarang untuk mencari dan memesan layanan dari alumni difabel UPTD PPSGHD di sekitar Anda."
        highlights={HIGHLIGHTS}
      />

      <main id="main-content" tabIndex={-1} className="auth-main">
        <form
          className="auth-card auth-card--wide"
          aria-labelledby="form-title"
          noValidate
          onSubmit={handleSubmit}
        >
          <div className="auth-card__head">
            <h2 id="form-title">Daftar Akun Baru</h2>
            <p>Lengkapi data berikut untuk membuat akun.</p>
          </div>

          {isBookingNext(next) && (
            <p className="auth-info" role="status">
              Setelah akun dibuat dan Anda masuk, pemesanan dilanjutkan ke Detail Pesanan. Layanan
              dan jadwal yang Anda pilih sudah tersimpan.
            </p>
          )}

          {status.state === 'error' && (
            <p className="auth-alert" role="alert">
              {status.message}
            </p>
          )}

          <div className="auth-notice" id="info-mitra">
            <span className="icon-tile icon-tile--primary" aria-hidden="true">
              <ShieldCheckIcon size={18} />
            </span>
            <p>
              <strong>Ingin menjadi Mitra Penyedia Layanan?</strong> Akun mitra khusus alumni UPTD
              PPSGHD Jawa Barat dan dibuat oleh pengelola UPTD PPSGHD. Hubungi pengelola UPTD PPSGHD
              untuk pembuatan akun mitra.{' '}
              <Link to={`${PATHS.about}#kontak`} className="auth-link auth-link--strong">
                Pelajari kemitraan
              </Link>
            </p>
          </div>

          <AuthField id="nama" label="Nama Lengkap" icon={UserIcon} error={errors.nama}>
            {({ describedBy, invalid }) => (
              <input
                id="nama"
                type="text"
                autoComplete="name"
                maxLength={100}
                required
                placeholder="Masukkan nama lengkap"
                value={form.name}
                onChange={update('name')}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </AuthField>

          <AuthField id="email" label="Email" icon={MailIcon} error={errors.email}>
            {({ describedBy, invalid }) => (
              <input
                id="email"
                type="email"
                autoComplete="email"
                maxLength={255}
                required
                placeholder="contoh@email.com"
                value={form.email}
                onChange={update('email')}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </AuthField>

          <AuthField
            id="wa"
            label="Nomor HP"
            error={errors.wa}
            help={
              <p className="field-hint">
                Wajib diisi untuk mendaftar (termasuk lewat Google) sebagai kontak pesanan.
              </p>
            }
            prefix={
              <span className="auth-input__prefix" aria-hidden="true">
                +62
              </span>
            }
          >
            {({ describedBy, invalid }) => (
              <input
                id="wa"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                placeholder="81234567890"
                value={form.phone}
                onChange={update('phone')}
                aria-invalid={invalid}
                aria-describedby={describedBy ? `${describedBy} wa-prefix` : 'wa-prefix'}
              />
            )}
          </AuthField>
          <span id="wa-prefix" className="visually-hidden">
            Kode negara +62 sudah ditambahkan otomatis.
          </span>

          <PasswordField
            id="sandi"
            label="Kata Sandi"
            toggleLabel="Tampilkan kata sandi"
            placeholder={`Minimal ${PASSWORD_MIN} karakter`}
            value={form.password}
            onChange={update('password')}
            error={errors.sandi}
            help={<StrengthMeter password={form.password} />}
          />

          <PasswordField
            id="sandi2"
            label="Konfirmasi Kata Sandi"
            toggleLabel="Tampilkan konfirmasi kata sandi"
            placeholder="Ulangi kata sandi"
            value={form.confirm}
            onChange={update('confirm')}
            error={errors.sandi2}
          />

          <div className="field">
            <div className="auth-agree">
              <input
                id="setuju"
                type="checkbox"
                required
                checked={form.agree}
                onChange={update('agree')}
                aria-invalid={Boolean(errors.setuju)}
                aria-describedby={errors.setuju ? 'setuju-error' : undefined}
              />
              <label htmlFor="setuju">
                Saya menyetujui <Link to={`${PATHS.about}#syarat`}>Syarat &amp; Ketentuan</Link> dan{' '}
                <Link to={`${PATHS.about}#privasi`}>Kebijakan Privasi</Link>
              </label>
            </div>
            {errors.setuju && (
              <p id="setuju-error" className="field-error">
                {errors.setuju}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn--primary btn--block auth-submit"
            disabled={busy}
            aria-busy={loading}
          >
            {loading ? 'Memproses…' : 'Daftar'}
          </button>

          <div className="auth-divider" aria-hidden="true">
            atau
          </div>

          <GoogleAuthButton
            label="Daftar dengan Google"
            google={google}
            disabled={loading}
            onClick={handleGoogle}
            action={
              google.errorCode === 409 && (
                <Link to={PATHS.login} state={loginState} className="auth-link auth-link--strong">
                  Masuk
                </Link>
              )
            }
          />

          <div className="auth-card__foot">
            <p>
              Sudah punya akun?{' '}
              <Link to={PATHS.login} state={loginState} className="auth-link auth-link--strong">
                Masuk
              </Link>
            </p>
          </div>
        </form>

        <AuthPageFooter />
      </main>
    </div>
  );
}
