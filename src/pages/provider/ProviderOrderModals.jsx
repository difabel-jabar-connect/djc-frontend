import { useEffect, useId, useRef, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { XIcon } from '@/components/ui/icons';
import { apiErrorMessage } from '@/lib/api/client';

/** Dialog batalkan pesanan oleh penyedia (alasan wajib ≥ 10 karakter). */
export function ProviderReasonModal({ order, note, onClose, onConfirm }) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const fieldRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 10) {
      setError('Alasan wajib diisi minimal 10 karakter.');
      fieldRef.current?.focus();
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onConfirm(trimmed);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal memperbarui pesanan. Silakan coba lagi.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(order)}
      onClose={() => !busy && onClose()}
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--xs"
    >
      {order && (
        <form className="dialog__form" noValidate onSubmit={handleSubmit}>
          <div className="dialog__head">
            <div className="dialog__head-text">
              <h2 id={`${id}-title`} className="dialog__title">
                Batalkan pesanan?
              </h2>
              <p id={`${id}-desc`} className="dialog__desc">
                Pesanan akan dibatalkan dan pelanggan diberi tahu.
              </p>
            </div>
            <button
              type="button"
              className="dialog__close"
              aria-label="Tutup dialog"
              onClick={onClose}
              disabled={busy}
            >
              <XIcon size={20} />
            </button>
          </div>

          <p className="provider-modal__summary">
            <strong>{order.customer}</strong> · {order.service}
          </p>

          {note && <p className="provider-modal__note">{note}</p>}

          <div className="form-field">
            <label htmlFor={`${id}-reason`} className="form-label">
              Alasan pembatalan *
            </label>
            <textarea
              ref={fieldRef}
              id={`${id}-reason`}
              className="form-textarea"
              rows={3}
              required
              minLength={10}
              maxLength={500}
              placeholder="Contoh: Jadwal penuh di hari tersebut atau lokasi di luar jangkauan."
              value={reason}
              disabled={busy}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(event) => setReason(event.target.value)}
            />
            {error && (
              <p id={`${id}-error`} className="form-field__error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="dialog__actions">
            <button
              type="button"
              className="btn btn--outline btn--md"
              onClick={onClose}
              disabled={busy}
            >
              Batal
            </button>
            <button type="submit" className="btn btn--danger-solid btn--md" disabled={busy}>
              {busy ? 'Memproses...' : 'Ya, Batalkan Pesanan'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** Konfirmasi sederhana tanpa isian (tandai pesanan selesai, ubah semua layanan). */
export function ProviderConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  onClose,
  onConfirm,
}) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) setError('');
  }, [open]);

  const close = () => {
    if (busy) return;
    setError('');
    onClose();
  };

  const handleConfirm = async () => {
    setError('');
    setBusy(true);
    try {
      await onConfirm();
    } catch (err) {
      setError(apiErrorMessage(err, 'Permintaan gagal diproses. Silakan coba lagi.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      role="alertdialog"
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--xs"
    >
      <div className="dialog__form">
        <div className="dialog__head">
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title">
              {title}
            </h2>
            <p id={`${id}-desc`} className="dialog__desc">
              {description}
            </p>
          </div>
          <button
            type="button"
            className="dialog__close"
            aria-label="Tutup dialog"
            onClick={close}
            disabled={busy}
          >
            <XIcon size={20} />
          </button>
        </div>
        {error && (
          <p className="form-field__error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog__actions">
          <button
            type="button"
            className="btn btn--outline btn--md"
            onClick={close}
            disabled={busy}
          >
            Batal
          </button>
          <button
            type="button"
            className={`btn btn--md ${danger ? 'btn--danger-solid' : 'btn--primary'}`}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
