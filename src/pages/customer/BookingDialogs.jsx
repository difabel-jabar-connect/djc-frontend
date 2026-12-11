import { useId, useRef, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import StarRatingInput from '@/components/ui/StarRatingInput';
import {
  CANCEL_REASON_MAX,
  RATING_LABELS,
  REVIEW_MAX,
  bookingTotal,
  formatBookingDate,
} from '@/features/booking/customerBookings';
import { formatRupiah } from '@/lib/format';
import { AlertIcon, CalendarIcon, CheckCircleIcon, HeartIcon, XIcon } from '@/components/ui/icons';
import { ProviderAvatar } from './BookingParts';

function CloseButton({ label, onClick }) {
  return (
    <button type="button" className="dialog__close" aria-label={label} onClick={onClick}>
      <XIcon size={22} strokeWidth={2} />
    </button>
  );
}

/** Dialog "Batalkan pesanan?" — alasan wajib diisi (maks. 200 karakter). */
export function CancelBookingDialog({ open, booking, provider, onClose, onConfirm }) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fieldRef = useRef(null);

  const close = () => {
    if (submitting) return;
    setReason('');
    setError('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!reason.trim()) {
      setError('Tuliskan alasan pembatalan terlebih dahulu.');
      fieldRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(reason.trim());
      setReason('');
    } catch (err) {
      setError(err?.message || 'Pesanan belum dapat dibatalkan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const refundInfo =
    booking.status === 'dibayar'
      ? `Dana ${formatRupiah(bookingTotal(booking))} akan dikembalikan penuh.`
      : booking.status === 'menunggu_bayar'
        ? 'Pesanan dibatalkan tanpa biaya.'
        : null;

  return (
    <Dialog
      open={open}
      onClose={close}
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--sm"
    >
      <form className="dialog__form" noValidate onSubmit={handleSubmit}>
        <div className="dialog__head">
          <span className="dialog__icon dialog__icon--danger" aria-hidden="true">
            <AlertIcon size={26} strokeWidth={2.25} />
          </span>
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title">
              Batalkan pesanan?
            </h2>
            <p id={`${id}-desc`} className="dialog__desc">
              Pesanan{' '}
              <strong>
                {booking.code} · {booking.service}
              </strong>{' '}
              bersama {provider.name}{' '}
              {booking.status === 'menunggu_bayar'
                ? 'akan dibatalkan dan jadwalnya dilepas. Penyedia belum menerima pesanan ini karena belum dibayar. Tindakan ini tidak bisa diurungkan.'
                : 'akan dibatalkan dan penyedia diberi tahu. Tindakan ini tidak bisa diurungkan.'}
              {refundInfo ? ` ${refundInfo}` : ''}
            </p>
          </div>
          <CloseButton label="Tutup dialog" onClick={close} />
        </div>

        <div className="form-field">
          <label htmlFor={`${id}-reason`} className="form-label">
            Alasan pembatalan{' '}
            <span className="form-required" aria-hidden="true">
              *
            </span>
            <span className="visually-hidden">(wajib)</span>
          </label>
          <textarea
            ref={fieldRef}
            id={`${id}-reason`}
            className="form-textarea"
            required
            maxLength={CANCEL_REASON_MAX}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (error && event.target.value.trim()) setError('');
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={`${error ? `${id}-error ` : ''}${id}-count`}
          />
          <div className="form-field__foot">
            {error && (
              <p id={`${id}-error`} className="form-field__error">
                {error}
              </p>
            )}
            <span id={`${id}-count`} className="form-counter">
              {reason.length}/{CANCEL_REASON_MAX} karakter
            </span>
          </div>
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn btn--outline" disabled={submitting} onClick={close}>
            Kembali
          </button>
          <button type="submit" className="btn btn--danger-solid" disabled={submitting}>
            {submitting ? 'Membatalkan…' : 'Ya, Batalkan'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Dialog "Konfirmasi layanan selesai?" — meneruskan pembayaran ke penyedia. */
export function ConfirmCompletionDialog({ open, provider, onClose, onConfirm }) {
  const id = useId();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const close = () => {
    if (submitting) return;
    setError('');
    onClose();
  };

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(err?.message || 'Konfirmasi belum bisa diproses. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--sm"
    >
      <div className="dialog__form">
        <div className="dialog__head">
          <span className="dialog__icon dialog__icon--success" aria-hidden="true">
            <CheckCircleIcon size={26} strokeWidth={2.25} />
          </span>
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title">
              Konfirmasi layanan selesai?
            </h2>
            <p id={`${id}-desc`} className="dialog__desc">
              Pastikan layanan dari {provider.name} sudah selesai sesuai pesanan. Setelah
              dikonfirmasi, pembayaran diteruskan ke penyedia dan pesanan tidak bisa dibatalkan.
            </p>
          </div>
          <CloseButton label="Tutup dialog" onClick={close} />
        </div>

        {error && (
          <p className="form-field__error" role="alert">
            {error}
          </p>
        )}

        <div className="dialog__actions">
          <button type="button" className="btn btn--outline" disabled={submitting} onClick={close}>
            Belum
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={submitting}
            aria-busy={submitting}
            onClick={handleConfirm}
          >
            {submitting ? 'Memproses…' : 'Ya, Sudah Selesai'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/** Dialog "Beri Ulasan" — bintang wajib, cerita opsional (maks. 500 karakter). */
export function ReviewDialog({ open, booking, provider, initialRating = 0, onClose, onSubmit }) {
  const id = useId();
  const [rating, setRating] = useState(initialRating);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const close = () => {
    if (submitting) return;
    setText('');
    setError('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!rating || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ rating, text: text.trim() });
      setText('');
    } catch (err) {
      setError(err?.message || 'Ulasan gagal dikirim. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} labelledBy={`${id}-title`}>
      <form className="dialog__form" noValidate onSubmit={handleSubmit}>
        <div className="dialog__head">
          <h2 id={`${id}-title`} className="dialog__title">
            Beri Ulasan
          </h2>
          <CloseButton label="Tutup form ulasan" onClick={close} />
        </div>

        <div className="review-summary">
          <ProviderAvatar provider={provider} />
          <div>
            <span className="review-summary__service">{booking.service}</span>
            <span className="review-summary__provider">{provider.name}</span>
            <span className="review-summary__date">
              <CalendarIcon size={16} />
              {formatBookingDate(booking)}
            </span>
          </div>
        </div>

        <fieldset className="form-fieldset">
          <legend id={`${id}-legend`}>
            Penilaian Anda{' '}
            <span className="form-required" aria-hidden="true">
              *
            </span>
            <span className="visually-hidden">(wajib)</span>
          </legend>
          <div className="rating-row">
            <StarRatingInput value={rating} onChange={setRating} labelledBy={`${id}-legend`} />
            <span
              className={`rating-row__value${rating ? ' rating-row__value--set' : ''}`}
              aria-live="polite"
            >
              {rating ? `${rating} · ${RATING_LABELS[rating - 1]}` : 'Pilih jumlah bintang'}
            </span>
          </div>
          <p className="form-tip">Tip: gunakan tombol panah kiri/kanan untuk mengubah nilai.</p>
        </fieldset>

        <div className="form-field">
          <label htmlFor={`${id}-text`} className="form-label">
            Ceritakan pengalaman Anda <span className="form-label__optional">(opsional)</span>
          </label>
          <textarea
            id={`${id}-text`}
            className="form-textarea"
            maxLength={REVIEW_MAX}
            placeholder="Apa yang paling Anda sukai dari layanan ini?"
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-describedby={`${id}-count`}
          />
          <span id={`${id}-count`} className="form-counter">
            {text.length}/{REVIEW_MAX}
          </span>
        </div>

        <p className="review-encourage">
          <HeartIcon size={18} />
          Ulasan Anda membantu alumni difabel berkembang.
        </p>

        {error && (
          <p className="form-field__error" role="alert">
            {error}
          </p>
        )}

        <div className="dialog__actions">
          <button type="button" className="btn btn--outline" disabled={submitting} onClick={close}>
            Batal
          </button>
          <button type="submit" className="btn btn--primary" disabled={!rating || submitting}>
            {submitting ? 'Mengirim…' : 'Kirim Ulasan'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
