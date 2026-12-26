import { useEffect, useId, useRef, useState } from 'react';
import { formatWib } from '@/features/booking/payment';
import { BANKS, submitBankAccount, verifyBankOtp } from '@/features/earnings/earningsApi';
import { formatWibTime } from '@/features/earnings/earningsFormat';
import { apiErrorMessage, apiFieldErrors } from '@/lib/api/client';

/** Tab Rekening: tampilan rekening aktif, form tambah/ganti rekening, dan verifikasi OTP 6 digit. */
export default function BankAccountPanel({
  bankData,
  loading,
  error,
  startAdding = false,
  onStartAddingHandled,
  onRetry,
  onUpdated,
}) {
  const id = useId();
  const [formOpen, setFormOpen] = useState(false);
  const [bankCode, setBankCode] = useState(BANKS[0].code);
  const [accountNumber, setAccountNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [otpSentTo, setOtpSentTo] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpFieldError, setOtpFieldError] = useState('');
  const [otpBannerError, setOtpBannerError] = useState('');
  const [canResendOtp, setCanResendOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Simpan salinan data kiriman terakhir hanya di memori (tidak pernah ditampilkan) untuk "Kirim kode baru".
  const lastSubmissionRef = useRef(null);
  const bankSelectRef = useRef(null);
  const shouldFocusBankRef = useRef(false);

  useEffect(() => {
    if (!startAdding || loading || error || bankData == null) return;
    shouldFocusBankRef.current = true;
    setFieldErrors({});
    setFormError('');
    setFormOpen(true);
    onStartAddingHandled?.();
  }, [startAdding, loading, error, bankData, onStartAddingHandled]);

  useEffect(() => {
    if (!formOpen || !shouldFocusBankRef.current) return;
    shouldFocusBankRef.current = false;
    bankSelectRef.current?.focus();
  }, [formOpen, startAdding]);

  if (loading && !bankData) {
    return (
      <div className="earnings-state" aria-busy="true">
        <p>Memuat informasi rekening…</p>
      </div>
    );
  }

  if (error && !bankData) {
    return (
      <div className="earnings-banner earnings-banner--danger" role="alert">
        <p>{error}</p>
        <div className="earnings-banner__actions">
          <button type="button" className="btn btn--outline btn--sm" onClick={onRetry}>
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  const active = bankData?.active ?? null;
  const pending = bankData?.pending ?? null;

  const validateBankForm = () => {
    const errs = {};
    if (!BANKS.some((b) => b.code === bankCode)) {
      errs.bank_code = 'Pilih bank yang tersedia.';
    }
    const cleanAcc = accountNumber.trim();
    if (!/^\d{6,20}$/.test(cleanAcc)) {
      errs.account_number = 'Nomor rekening harus terdiri dari 6 hingga 20 digit angka.';
    }
    const cleanHolder = holderName.trim();
    if (cleanHolder.length < 3 || cleanHolder.length > 100) {
      errs.holder_name = 'Nama pemilik rekening harus 3 hingga 100 karakter.';
    }
    return errs;
  };

  const handleSubmitAccount = async (event) => {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');
    const errs = validateBankForm();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});
    const payload = {
      bank_code: bankCode,
      account_number: accountNumber.trim(),
      holder_name: holderName.trim(),
    };
    setSubmitting(true);
    try {
      const res = await submitBankAccount(payload);
      lastSubmissionRef.current = payload;
      setAccountNumber('');
      setHolderName('');
      setFormOpen(false);
      setOtpCode('');
      setOtpFieldError('');
      setOtpBannerError('');
      setCanResendOtp(false);
      setOtpExpiresAt(res?.otp_expires_at ?? null);
      setOtpSentTo(res?.otp_sent_to ?? null);
      onUpdated({ active, pending: res?.pending ?? pending }, { refreshSummary: false });
    } catch (err) {
      const mapped = apiFieldErrors(err, ['bank_code', 'account_number', 'holder_name']);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setFormError(apiErrorMessage(err, 'Gagal menyimpan rekening. Silakan coba lagi.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setOtpFieldError('');
    setOtpBannerError('');
    setCanResendOtp(false);
    setSuccessMessage('');
    const cleanCode = otpCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setOtpFieldError('Masukkan 6 digit kode verifikasi.');
      return;
    }
    setVerifying(true);
    try {
      const res = await verifyBankOtp(cleanCode);
      lastSubmissionRef.current = null;
      setOtpCode('');
      setOtpExpiresAt(null);
      const usableFrom = res?.active?.usable_from;
      setSuccessMessage(
        usableFrom
          ? `Rekening aktif. Bisa dipakai mulai ${formatWib(usableFrom)}.`
          : 'Rekening aktif.',
      );
      onUpdated(
        { active: res?.active ?? null, pending: res?.pending ?? null },
        { refreshSummary: true },
      );
    } catch (err) {
      if (err?.code === 'OTP_INVALID' || err?.status === 400) {
        setOtpFieldError(err?.message || 'Kode verifikasi salah.');
      } else if (
        err?.code === 'OTP_EXPIRED' ||
        err?.code === 'OTP_LOCKED' ||
        err?.status === 410 ||
        err?.status === 429
      ) {
        setOtpBannerError(err?.message || 'Kode verifikasi sudah tidak berlaku.');
        setCanResendOtp(true);
      } else {
        setOtpBannerError(apiErrorMessage(err, 'Verifikasi gagal. Silakan coba lagi.'));
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (!lastSubmissionRef.current) {
      setFormOpen(true);
      return;
    }
    setResending(true);
    setOtpBannerError('');
    setOtpFieldError('');
    setCanResendOtp(false);
    try {
      const res = await submitBankAccount(lastSubmissionRef.current);
      setOtpCode('');
      setOtpExpiresAt(res?.otp_expires_at ?? null);
      setOtpSentTo(res?.otp_sent_to ?? null);
      onUpdated({ active, pending: res?.pending ?? pending }, { refreshSummary: false });
    } catch (err) {
      setOtpBannerError(apiErrorMessage(err, 'Gagal mengirim ulang kode verifikasi.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="earnings-panel">
      {successMessage && (
        <div className="earnings-banner earnings-banner--success" role="status">
          <p>{successMessage}</p>
        </div>
      )}

      <section className="earnings-bank-card" aria-label="Rekening pencairan aktif">
        <div className="earnings-bank-card__info">
          <h2 className="earnings-bank-card__title">Rekening pencairan</h2>
          {active ? (
            <>
              <p className="earnings-bank-card__meta">
                <strong>
                  {active.bank_name} {active.masked}
                </strong>{' '}
                a.n. {active.holder_name}
              </p>
              {!active.usable_now && active.usable_from && (
                <p className="earnings-bank-card__cooldown">
                  Rekening baru bisa dipakai mulai {formatWib(active.usable_from)}
                </p>
              )}
            </>
          ) : (
            <p className="earnings-bank-card__meta">Belum ada rekening pencairan.</p>
          )}
        </div>

        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={() => {
            const next = !formOpen;
            if (next) shouldFocusBankRef.current = true;
            setFormOpen(next);
            setFieldErrors({});
            setFormError('');
          }}
        >
          {active ? 'Ganti rekening' : 'Tambah rekening'}
        </button>
      </section>

      {formOpen && (
        <form className="earnings-form" noValidate onSubmit={handleSubmitAccount}>
          <h2>{active ? 'Ganti rekening pencairan' : 'Tambah rekening pencairan'}</h2>
          <p className="earnings-form__note">
            Kode verifikasi dikirim ke email akunmu. Rekening baru bisa dipakai 24 jam setelah
            diverifikasi.
          </p>

          {formError && (
            <div className="earnings-banner earnings-banner--danger" role="alert">
              <p>{formError}</p>
            </div>
          )}

          <div className="earnings-field">
            <label htmlFor={`${id}-bank`}>Bank</label>
            <select
              ref={bankSelectRef}
              id={`${id}-bank`}
              className="earnings-select"
              value={bankCode}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.bank_code)}
              aria-describedby={fieldErrors.bank_code ? `${id}-bank-err` : undefined}
              onChange={(event) => {
                setBankCode(event.target.value);
                setFieldErrors((prev) => ({ ...prev, bank_code: undefined }));
              }}
            >
              {BANKS.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
                </option>
              ))}
            </select>
            {fieldErrors.bank_code && (
              <p id={`${id}-bank-err`} className="earnings-field__error" role="alert">
                {fieldErrors.bank_code}
              </p>
            )}
          </div>

          <div className="earnings-field">
            <label htmlFor={`${id}-account`}>Nomor rekening</label>
            <input
              id={`${id}-account`}
              type="text"
              inputMode="numeric"
              className="earnings-input"
              value={accountNumber}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.account_number)}
              aria-describedby={fieldErrors.account_number ? `${id}-account-err` : undefined}
              onChange={(event) => {
                setAccountNumber(event.target.value);
                setFieldErrors((prev) => ({ ...prev, account_number: undefined }));
              }}
            />
            {fieldErrors.account_number && (
              <p id={`${id}-account-err`} className="earnings-field__error" role="alert">
                {fieldErrors.account_number}
              </p>
            )}
          </div>

          <div className="earnings-field">
            <label htmlFor={`${id}-holder`}>Nama pemilik rekening</label>
            <input
              id={`${id}-holder`}
              type="text"
              className="earnings-input"
              value={holderName}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.holder_name)}
              aria-describedby={fieldErrors.holder_name ? `${id}-holder-err` : undefined}
              onChange={(event) => {
                setHolderName(event.target.value);
                setFieldErrors((prev) => ({ ...prev, holder_name: undefined }));
              }}
            />
            {fieldErrors.holder_name && (
              <p id={`${id}-holder-err`} className="earnings-field__error" role="alert">
                {fieldErrors.holder_name}
              </p>
            )}
          </div>

          <div className="earnings-form__actions">
            <button
              type="submit"
              className="btn btn--primary btn--sm"
              disabled={submitting}
              aria-busy={submitting ? 'true' : undefined}
            >
              {submitting ? 'Mengirim…' : 'Kirim kode verifikasi'}
            </button>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {pending && (
        <form className="earnings-form" noValidate onSubmit={handleVerifyOtp}>
          <h2>Verifikasi rekening baru</h2>
          <p className="earnings-form__note">
            Menunggu verifikasi untuk{' '}
            <strong>
              {pending.bank_name} {pending.masked}
            </strong>{' '}
            a.n. {pending.holder_name}.
          </p>
          <p className="earnings-form__note">
            Masukkan kode 6 digit yang dikirim ke{' '}
            {otpSentTo ? <strong>{otpSentTo}</strong> : 'email'}.
            {otpExpiresAt ? ` Berlaku sampai ${formatWibTime(otpExpiresAt)}.` : ''}
            {otpSentTo &&
              ' Email itu bukan milikmu atau salah? Hubungi admin untuk memperbaikinya.'}
          </p>

          {otpBannerError && (
            <div className="earnings-banner earnings-banner--danger" role="alert">
              <p>{otpBannerError}</p>
              {canResendOtp && (
                <div className="earnings-banner__actions">
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={handleResendOtp}
                    disabled={resending}
                  >
                    {resending ? 'Mengirim…' : 'Kirim kode baru'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="earnings-field">
            <label htmlFor={`${id}-otp`}>Kode verifikasi</label>
            <input
              id={`${id}-otp`}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="earnings-input"
              value={otpCode}
              disabled={verifying}
              aria-invalid={Boolean(otpFieldError)}
              aria-describedby={otpFieldError ? `${id}-otp-err` : undefined}
              onChange={(event) => {
                setOtpCode(event.target.value);
                if (otpFieldError) setOtpFieldError('');
              }}
            />
            {otpFieldError && (
              <p id={`${id}-otp-err`} className="earnings-field__error" role="alert">
                {otpFieldError}
              </p>
            )}
          </div>

          <div className="earnings-form__actions">
            <button
              type="submit"
              className="btn btn--primary btn--sm"
              disabled={verifying}
              aria-busy={verifying ? 'true' : undefined}
            >
              {verifying ? 'Memverifikasi…' : 'Verifikasi'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
