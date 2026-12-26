import { useId, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { MailIcon, XIcon } from '@/components/ui/icons';
import { apiErrorMessage, apiFieldErrors } from '@/lib/api/client';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Perbaiki email akun yang salah ketik (`PUT /admin/users/:id/email`). Dipakai mis. saat
 * OTP rekening penyedia tidak sampai karena email akun mitra keliru.
 */
export default function EditEmailDialog({ user, onClose, onSave }) {
  const id = useId();
  const [email, setEmail] = useState(user?.email ?? '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (!busy) onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = email.trim().toLowerCase();
    setSubmitError('');
    if (!EMAIL_PATTERN.test(next)) {
      setError('Format email tidak valid, contoh nama@gmail.com.');
      document.getElementById(`${id}-email`)?.focus();
      return;
    }
    if (next === String(user.email).toLowerCase()) {
      setError('Email baru sama dengan email saat ini.');
      document.getElementById(`${id}-email`)?.focus();
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onSave(next, reason.trim());
      onClose();
    } catch (err) {
      const fields = apiFieldErrors(err, ['email']);
      if (fields.email || err?.code === 'CONFLICT') {
        setError(fields.email ?? err.message);
        document.getElementById(`${id}-email`)?.focus();
      } else {
        setSubmitError(apiErrorMessage(err, 'Email belum bisa diubah. Coba lagi.'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(user)}
      onClose={close}
      closeOnBackdrop={false}
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--xs"
    >
      {user && (
        <form className="dialog__form" noValidate onSubmit={handleSubmit}>
          <div className="dialog__head">
            <span
              className="dialog__icon dialog__icon--sm dialog__icon--primary"
              aria-hidden="true"
            >
              <MailIcon size={22} strokeWidth={2.25} />
            </span>
            <div className="dialog__head-text">
              <h2 id={`${id}-title`} className="dialog__title ad-dialog-title">
                Ubah email akun
              </h2>
              <p id={`${id}-desc`} className="dialog__desc">
                Perbaiki email {user.name} yang salah ketik. Email ini dipakai untuk masuk, reset
                kata sandi, dan kode OTP rekening. Perubahan tercatat di Audit Log.
              </p>
            </div>
            <button
              type="button"
              className="dialog__close"
              aria-label="Tutup dialog"
              onClick={close}
              disabled={busy}
            >
              <XIcon size={20} strokeWidth={2} />
            </button>
          </div>

          <div className="form-field">
            <label htmlFor={`${id}-email`} className="form-label">
              Email baru *
            </label>
            <input
              id={`${id}-email`}
              className="form-input"
              type="email"
              autoComplete="off"
              value={email}
              disabled={busy}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-email-error` : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
            />
            {error && (
              <p id={`${id}-email-error`} className="form-field__error">
                {error}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor={`${id}-reason`} className="form-label">
              Catatan (opsional)
            </label>
            <input
              id={`${id}-reason`}
              className="form-input"
              type="text"
              maxLength={300}
              placeholder="Mis. salah ketik saat pendaftaran"
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>

          {submitError && (
            <p className="ad-callout tone-danger" role="alert">
              {submitError}
            </p>
          )}

          <div className="dialog__actions ad-actions-end">
            <button
              type="button"
              className="btn btn--outline btn--md"
              onClick={close}
              disabled={busy}
            >
              Batal
            </button>
            <button type="submit" className="btn btn--primary btn--md" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan Email'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
