import { Link, useLocation } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { maskEmail } from '@/features/auth/password';
import { PATHS } from '@/routes/paths';
import { readAuthRedirect, safeRedirectPath } from '@/features/auth/redirect';
import { ArrowRightIcon } from '@/components/ui/icons';
import AuthIntro, { AuthPageFooter } from './AuthIntro';
import './auth.css';

function AccountReadyArt() {
  return (
    <svg width="180" height="136" viewBox="0 0 180 136" aria-hidden="true" focusable="false">
      <circle cx="90" cy="70" r="64" fill="#eaeff5" />
      <circle cx="90" cy="56" r="20" fill="#0b3c6e" />
      <path d="M50 114 C50 92 68 82 90 82 C112 82 130 92 130 114 Z" fill="#0b3c6e" />
      <circle cx="126" cy="48" r="22" fill="#15803d" stroke="#fff" strokeWidth="4" />
      <path
        d="m116 48.5 7 7 13-14"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Pendaftaran Berhasil. Email diterima dari halaman Daftar lewat state navigasi
 * (tidak lewat URL agar email tidak tersimpan di riwayat).
 */
export default function RegisterSuccessPage() {
  useDocumentTitle('Pendaftaran Berhasil');
  const { state } = useLocation();
  const email = state?.email ?? '';
  // Daftar di tengah pemesanan → setelah masuk langsung lanjut ke pemesanan (via state, bukan URL).
  const next = readAuthRedirect(state) ?? (state?.next ? safeRedirectPath(state.next, null) : null);

  return (
    <div className="auth-page">
      <AuthIntro
        titleAs="p"
        title="Selamat bergabung!"
        text="Satu langkah lagi untuk mulai terhubung dengan masyarakat dan alumni difabel di Jawa Barat."
      />

      <main id="main-content" tabIndex={-1} className="auth-main">
        <section className="auth-card auth-card--wide auth-success" aria-labelledby="sukses-title">
          <AccountReadyArt />
          <div className="auth-success__text">
            <h1 id="sukses-title">Pendaftaran Berhasil!</h1>
            <p>
              Akun Anda sudah aktif.{' '}
              {email ? (
                <>
                  Silakan masuk dengan email <strong>{maskEmail(email)}</strong>.
                </>
              ) : (
                'Silakan masuk dengan email dan kata sandi Anda.'
              )}
            </p>
          </div>

          <Link
            to={PATHS.login}
            state={next ? { from: next } : undefined}
            className="btn btn--primary btn--block auth-submit"
          >
            Masuk Sekarang
            <ArrowRightIcon size={18} />
          </Link>
        </section>

        <AuthPageFooter />
      </main>
    </div>
  );
}
