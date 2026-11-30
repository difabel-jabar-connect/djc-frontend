import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { changePassword } from '@/features/account/accountApi';
import { checkPasswordRequirements } from '@/features/auth/password';
import { homePathFor } from '@/features/auth/session';
import { fieldErrorsFrom } from '@/pages/account/accountUtils';
import { PATHS } from '@/routes/paths';
import { KeyIcon, LogOutIcon, ShieldCheckIcon, SpinnerIcon } from '@/components/ui/icons';
import { PasswordField, PasswordRequirements } from './AuthFields';
import AuthIntro, { AuthPageFooter } from './AuthIntro';
import './auth.css';

const HIGHLIGHTS = [
  { text: 'Kata sandi sementara hanya untuk masuk pertama', icon: KeyIcon },
  { text: 'Kata sandi baru langsung berlaku', icon: ShieldCheckIcon },
];

const FIELD_IDS = {
  current: 'sandi-sementara',
  next: 'sandi-baru',
  confirm: 'sandi-ulang',
};

/** Ganti kata sandi awal (wajib) untuk akun ber-kata sandi sementara (QA-02 R-10). */
export default function ChangeInitialPasswordPage() {
  useDocumentTitle('Ganti Kata Sandi');
  const navigate = useNavigate();
  const { user, signIn, signOut } = useAuth();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', message: '' });
  const check = checkPasswordRequirements(form.next);
  const loading = status.state === 'loading';

  if (!user.must_change_password) return <Navigate to={homePathFor(user.role)} replace />;

  const update = (key) => (event) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.current) next.current = 'Kata sandi sementara wajib diisi.';
    if (!form.next) next.next = 'Kata sandi baru wajib diisi.';
    else if (!check.valid) next.next = 'Kata sandi baru belum memenuhi semua syarat di bawah.';
    else if (form.next === form.current) {
      next.next = 'Kata sandi baru harus berbeda dari kata sandi sementara.';
    }
    if (!form.confirm) next.confirm = 'Ulangi kata sandi baru.';
    else if (form.confirm !== form.next) next.confirm = 'Kata sandi tidak sama.';
    return next;
  };

  const focusFirst = (fields) => {
    const key = ['current', 'next', 'confirm'].find((k) => fields[k]);
    if (key) document.getElementById(FIELD_IDS[key])?.focus();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    const hasil = validate();
    setErrors(hasil);
    if (Object.keys(hasil).length) {
      setStatus({ state: 'idle', message: '' });
      focusFirst(hasil);
      return;
    }
    setStatus({ state: 'loading', message: '' });
    try {
      await changePassword({ currentPassword: form.current, newPassword: form.next });
      signIn({ ...user, must_change_password: false });
      navigate(homePathFor(user.role), { replace: true });
    } catch (error) {
      const api = fieldErrorsFrom(error);
      const fields = { current: api.current_password, next: api.new_password };
      setErrors(fields);
      setStatus({
        state: 'error',
        message:
          fields.current || fields.next
            ? 'Periksa lagi isian yang ditandai.'
            : error?.message || 'Kata sandi gagal diganti. Silakan coba lagi.',
      });
      focusFirst(fields);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate(PATHS.home, { replace: true });
  };

  return (
    <div className="auth-page">
      <AuthIntro
        titleAs="p"
        title="Amankan Akun Anda"
        text="Akun Anda dibuat oleh pengelola dengan kata sandi sementara. Ganti dengan kata sandi milik Anda sendiri sebelum mulai memakai Difabel Jabar Connect."
        highlights={HIGHLIGHTS}
      />
      <main id="main-content" tabIndex={-1} className="auth-main">
        <form
          className="auth-card auth-card--reset"
          aria-labelledby="form-title"
          noValidate
          onSubmit={handleSubmit}
        >
          <div className="auth-card__head auth-card__head--center">
            <span className="auth-card__icon" aria-hidden="true">
              <KeyIcon size={30} />
            </span>
            <h1 id="form-title">Ganti Kata Sandi Awal</h1>
            <p>Masukkan kata sandi sementara dari pengelola, lalu buat kata sandi baru.</p>
          </div>
          {status.state === 'error' && (
            <p className="auth-alert" role="alert">
              {status.message}
            </p>
          )}
          <PasswordField
            id="sandi-sementara"
            label="Kata Sandi Sementara"
            toggleLabel="Tampilkan kata sandi sementara"
            placeholder="Kata sandi dari pengelola"
            value={form.current}
            onChange={update('current')}
            error={errors.current}
          />
          <PasswordField
            id="sandi-baru"
            label="Kata Sandi Baru"
            toggleLabel="Tampilkan kata sandi baru"
            placeholder="Minimal 8 karakter"
            value={form.next}
            onChange={update('next')}
            error={errors.next}
            help={<PasswordRequirements check={check} />}
          />
          <PasswordField
            id="sandi-ulang"
            label="Konfirmasi Kata Sandi Baru"
            toggleLabel="Tampilkan konfirmasi kata sandi baru"
            placeholder="Ulangi kata sandi baru"
            value={form.confirm}
            onChange={update('confirm')}
            error={errors.confirm}
          />
          <button
            type="submit"
            className="btn btn--primary btn--block auth-submit"
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? (
              <>
                <SpinnerIcon className="spin" />
                Menyimpan…
              </>
            ) : (
              'Simpan Kata Sandi Baru'
            )}
          </button>
          <button
            type="button"
            className="btn btn--outline btn--block"
            onClick={handleLogout}
            disabled={loading}
          >
            <LogOutIcon size={18} />
            Keluar
          </button>
        </form>
        <AuthPageFooter />
      </main>
    </div>
  );
}
