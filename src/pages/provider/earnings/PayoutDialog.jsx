import { useId, useRef, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { XIcon } from '@/components/ui/icons';
import { newIdempotencyKey, requestPayout } from '@/features/earnings/earningsApi';
import { formatMoney } from '@/features/earnings/earningsFormat';
import { apiErrorMessage } from '@/lib/api/client';

/** Dialog 2 langkah untuk mengajukan pencairan dana dengan kunci idempotensi tetap per pembukaan. */
export default function PayoutDialog({ summary, bankAccount, onClose, onSuccess }) {
  const id = useId();
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const [step, setStep] = useState(1);
  const [amountText, setAmountText] = useState(() => String(summary?.available ?? ''));
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [networkError, setNetworkError] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const amountRef = useRef(null);

  const minimum = Number(summary?.minimum ?? 0);
  const available = Number(summary?.available ?? 0);
  const fee = Number(summary?.fee ?? 0);
  const parsedAmount = Number(amountText.trim());
  const netAmount = parsedAmount - fee;

  const bankLabel = bankAccount
    ? `${bankAccount.bank_name} ${bankAccount.masked} a.n. ${bankAccount.holder_name}`
    : 'Rekening aktif';
  const bankShort = bankAccount ? `${bankAccount.bank_name} ${bankAccount.masked}` : 'rekeningmu';

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  const handleContinue = (event) => {
    event.preventDefault();
    const trimmed = amountText.trim();
    if (!/^\d+$/.test(trimmed)) {
      setFieldError('Masukkan jumlah dalam angka bulat tanpa tanda baca.');
      amountRef.current?.focus();
      return;
    }
    const value = Number(trimmed);
    if (value < minimum) {
      setFieldError(`Minimal pencairan ${formatMoney(minimum)}.`);
      amountRef.current?.focus();
      return;
    }
    if (value > available) {
      setFieldError(`Jumlah melebihi dana siap dicairkan (${formatMoney(available)}).`);
      amountRef.current?.focus();
      return;
    }
    setFieldError('');
    setSubmitError('');
    setNetworkError(false);
    setStep(2);
  };

  const submitPayout = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setSubmitError('');
    setNetworkError(false);
    try {
      const result = await requestPayout({ amount: parsedAmount, idempotencyKey });
      onSuccess(result);
    } catch (err) {
      const isNetworkOrServer =
        err?.code === 'ERR_NET_FAIL' || err?.status === 0 || Number(err?.status) >= 500;
      if (err?.status === 422 || err?.code === 'PAYOUT_REJECTED') {
        setSubmitError(err?.message || 'Pencairan tidak dapat diproses.');
      } else if (isNetworkOrServer) {
        setNetworkError(true);
        setSubmitError('Gangguan koneksi. Coba lagi; pencairan tidak akan tercatat dua kali.');
      } else {
        setSubmitError(apiErrorMessage(err, 'Pencairan gagal diproses. Silakan coba lagi.'));
      }
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={handleClose}
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--sm"
    >
      <div className="dialog__form">
        <div className="dialog__head">
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title">
              {step === 1 ? 'Cairkan dana' : 'Konfirmasi pencairan'}
            </h2>
            <p id={`${id}-desc`} className="dialog__desc">
              {step === 1
                ? 'Tentukan jumlah pendapatan yang ingin dicairkan ke rekening aktif.'
                : 'Periksa kembali rincian pencairan sebelum dilanjutkan.'}
            </p>
          </div>
          <button
            type="button"
            className="dialog__close"
            aria-label="Tutup dialog"
            onClick={handleClose}
            disabled={busy}
          >
            <XIcon size={20} />
          </button>
        </div>

        {step === 1 ? (
          <form className="dialog__form" noValidate onSubmit={handleContinue}>
            <div className="earnings-field">
              <label htmlFor={`${id}-amount`}>Jumlah dicairkan</label>
              <input
                ref={amountRef}
                id={`${id}-amount`}
                type="text"
                inputMode="numeric"
                className="earnings-input"
                value={amountText}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? `${id}-amount-err` : `${id}-amount-hint`}
                onChange={(event) => {
                  setAmountText(event.target.value);
                  if (fieldError) setFieldError('');
                }}
              />
              <p id={`${id}-amount-hint`} className="earnings-field__hint">
                Minimal {formatMoney(minimum)}, maksimal {formatMoney(available)}.
              </p>
              {fieldError && (
                <p id={`${id}-amount-err`} className="earnings-field__error" role="alert">
                  {fieldError}
                </p>
              )}
            </div>

            <p className="earnings-dialog__summary">
              Rekening tujuan: <strong>{bankLabel}</strong>
            </p>

            <div className="dialog__actions">
              <button type="button" className="btn btn--outline" onClick={handleClose}>
                Batal
              </button>
              <button type="submit" className="btn btn--primary">
                Lanjut
              </button>
            </div>
          </form>
        ) : (
          <div className="dialog__form">
            <p className="earnings-dialog__summary">
              Kamu menarik {formatMoney(parsedAmount)}, biaya {formatMoney(fee)}, diterima{' '}
              {formatMoney(netAmount)} ke {bankShort}.
            </p>

            {submitError && (
              <div className="earnings-banner earnings-banner--danger" role="alert">
                <p>{submitError}</p>
                {networkError && (
                  <div className="earnings-banner__actions">
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={submitPayout}
                      disabled={busy}
                    >
                      Coba lagi
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="dialog__actions">
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => {
                  setSubmitError('');
                  setNetworkError(false);
                  setStep(1);
                }}
                disabled={busy}
              >
                Kembali
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={submitPayout}
                disabled={busy}
                aria-busy={busy ? 'true' : undefined}
              >
                {busy ? 'Memproses…' : 'Cairkan Sekarang'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
