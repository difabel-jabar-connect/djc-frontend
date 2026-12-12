import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useCustomer } from '@/context/useCustomer';
import { getBookingDetail, payBooking } from '@/features/booking/bookingApi';
import { isBackendBooking, isPayable, serverNowMs } from '@/features/booking/bookingAdapters';
import {
  BOOKING_STATUS,
  bookingTotal,
  findBooking,
  formatBookingLong,
} from '@/features/booking/customerBookings';
import { bookingProvider } from '@/features/booking/bookingProvider';
import { formatCountdown, formatWib } from '@/features/booking/payment';
import { isBackendId } from '@/features/chat/chatSync';
import { openExternal } from '@/lib/externalNavigation';
import { formatRupiah } from '@/lib/format';
import {
  PATHS,
  buildBookingChatPath,
  buildBookingDetailPath,
  buildBookingPath,
} from '@/routes/paths';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  ChatIcon,
  CheckCircleIcon,
  ClockIcon,
  ReceiptIcon,
  RefreshIcon,
  RotateCcwIcon,
  SpinnerIcon,
  XCircleIcon,
} from '@/components/ui/icons';
import './paymentStatus.css';

const FAST_POLL_INTERVAL_MS = 3000;
const SLOW_POLL_INTERVAL_MS = 10000;
const FAST_POLL_WINDOW_MS = 60000;
const MAX_POLL_FAILURES = 3;
const FAILED_PAYMENT_REASON = 'Pembayaran gagal.';
const PAID_STATUSES = ['dibayar', 'berjalan', 'selesai'];
const CANCELLED_STATUSES = ['dibatalkan', 'dikembalikan'];

function BookingSummary({ booking, provider }) {
  return (
    <dl className="payment-status__summary" aria-label="Ringkasan pesanan">
      <div>
        <dt>Kode pesanan</dt>
        <dd className="payment-status__code">{booking.code}</dd>
      </div>
      <div>
        <dt>Layanan</dt>
        <dd>{booking.service}</dd>
      </div>
      <div>
        <dt>Jadwal</dt>
        <dd>{formatBookingLong(booking)}</dd>
      </div>
      <div>
        <dt>Penyedia</dt>
        <dd>{provider.name}</dd>
      </div>
      <div className="payment-status__total">
        <dt>Total pembayaran</dt>
        <dd>{formatRupiah(bookingTotal(booking))}</dd>
      </div>
    </dl>
  );
}

/**
 * Halaman Menunggu Pembayaran (`/bookings/:code/pembayaran`).
 * Tempat pelanggan kembali dari halaman payment gateway.
 * Status hanya dipercaya dari respons backend (polling tiap 3 detik selama `menunggu_bayar`).
 */
export default function PaymentStatusPage() {
  const { code } = useParams();
  const location = useLocation();
  const { bookings, bookingsStatus, loadBookingDetail, upsertBooking } = useCustomer();

  const booking = findBooking(bookings, code) ?? bookings.find((b) => b.id === code);
  const bookingId = booking?.id ?? null;
  const bookingStatus = booking?.status ?? null;
  const payDueAt = booking?.payDueAt ?? null;
  const isRemote = isBackendBooking(booking);

  const [detailLoading, setDetailLoading] = useState(
    () => !booking && (bookingsStatus === 'loading' || isBackendId(code)),
  );
  const [now, setNow] = useState(() => Date.now());
  const [openedAt] = useState(() => Date.now());
  const [openingPay, setOpeningPay] = useState(false);
  const [payActionError, setPayActionError] = useState(null);
  const [dismissedRouteError, setDismissedRouteError] = useState(false);
  const [pollError, setPollError] = useState(null);
  const [pollRetryKey, setPollRetryKey] = useState(0);

  const titleRef = useRef(null);
  const prevStateRef = useRef(null);

  const payable = bookingStatus === 'menunggu_bayar' && isPayable(booking, now);

  const isPaymentFailed =
    bookingStatus === 'kedaluwarsa' && booking?.expiredReason === FAILED_PAYMENT_REASON;

  const documentTitle = !booking
    ? bookingsStatus === 'loading' || detailLoading
      ? 'Menunggu Pembayaran'
      : 'Pesanan Tidak Ditemukan'
    : PAID_STATUSES.includes(bookingStatus)
      ? 'Pembayaran Berhasil'
      : bookingStatus === 'kedaluwarsa'
        ? isPaymentFailed
          ? 'Pembayaran Gagal'
          : 'Pembayaran Kedaluwarsa'
        : CANCELLED_STATUSES.includes(bookingStatus)
          ? (BOOKING_STATUS[bookingStatus]?.label ?? 'Status Pembayaran')
          : payable
            ? 'Menunggu Pembayaran'
            : 'Batas Pembayaran Lewat';

  useDocumentTitle(documentTitle);

  // Muat detail awal dari backend (sama seperti BookingDetailPage).
  useEffect(() => {
    if (!loadBookingDetail) return undefined;
    if (!isRemote && !isBackendId(code) && bookingsStatus === 'ready') return undefined;
    const controller = new AbortController();
    let ignore = false;
    setDetailLoading(true);
    loadBookingDetail(bookingId ?? code, { signal: controller.signal })
      .catch(() => {
        // Tetap tampilkan data ringkas dari daftar bila muat detail sementara gagal.
      })
      .finally(() => {
        if (!ignore) setDetailLoading(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [bookingId, isRemote, code, bookingsStatus, loadBookingDetail]);

  // Hitung mundur visual diperbarui tiap detik selama status masih menunggu pembayaran.
  useEffect(() => {
    if (bookingStatus !== 'menunggu_bayar' || !payDueAt) return undefined;
    setNow(Date.now());
    const timerId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, [bookingStatus, payDueAt]);

  // Polling status ke backend: 3 dtk selama 60 dtk pertama sejak halaman dibuka, lalu 10 dtk.
  // Berhenti saat tab tidak terlihat dan langsung memuat sekali saat kembali terlihat.
  useEffect(() => {
    if (!bookingId || bookingStatus !== 'menunggu_bayar' || pollError) return undefined;
    let active = true;
    let consecutiveFailures = 0;
    let inFlight = false;
    let controller = null;
    let timerId = null;

    const nextDelay = () =>
      Date.now() - openedAt < FAST_POLL_WINDOW_MS ? FAST_POLL_INTERVAL_MS : SLOW_POLL_INTERVAL_MS;

    const clearTimer = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    const scheduleNext = () => {
      clearTimer();
      if (!active || document.visibilityState === 'hidden') return;
      timerId = window.setTimeout(pollOnce, nextDelay());
    };

    const pollOnce = async () => {
      clearTimer();
      if (!active || document.visibilityState === 'hidden' || inFlight) return;
      inFlight = true;
      const myController = new AbortController();
      controller = myController;
      let failedOut = false;
      try {
        const raw = await getBookingDetail(bookingId, { signal: myController.signal });
        if (!active) return;
        consecutiveFailures = 0;
        if (raw) upsertBooking(raw);
      } catch (error) {
        if (!active || error?.name === 'AbortError') return;
        consecutiveFailures += 1;
        if (consecutiveFailures >= MAX_POLL_FAILURES) {
          failedOut = true;
          setPollError(
            error?.message || 'Status pembayaran belum bisa diperbarui. Periksa koneksi Anda.',
          );
        }
      } finally {
        if (controller === myController) {
          inFlight = false;
          controller = null;
          if (active && !failedOut && document.visibilityState !== 'hidden') {
            scheduleNext();
          }
        }
      }
    };

    const handleVisibilityChange = () => {
      if (!active) return;
      if (document.visibilityState === 'hidden') {
        clearTimer();
        controller?.abort();
        controller = null;
        inFlight = false;
      } else {
        pollOnce();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (document.visibilityState !== 'hidden') {
      if (pollRetryKey > 0) {
        pollOnce();
      } else {
        scheduleNext();
      }
    }

    return () => {
      active = false;
      clearTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      controller?.abort();
    };
  }, [bookingId, bookingStatus, openedAt, pollError, pollRetryKey, upsertBooking]);

  const resolvedState = booking
    ? `${booking.status}:${booking.status === 'menunggu_bayar' ? (payable ? 'open' : 'overdue') : 'final'}`
    : null;

  // Pindahkan fokus ke judul saat status pembayaran berubah (mis. menunggu → berhasil).
  useEffect(() => {
    if (prevStateRef.current !== null && resolvedState && prevStateRef.current !== resolvedState) {
      titleRef.current?.focus();
    }
    if (resolvedState) {
      prevStateRef.current = resolvedState;
    }
  }, [resolvedState]);

  const handleOpenPayment = async () => {
    if (openingPay || !booking?.id) return;
    setOpeningPay(true);
    setPayActionError(null);
    setDismissedRouteError(true);
    try {
      const result = await payBooking(booking.id);
      if (result?.booking) upsertBooking(result.booking);
      if (!result?.pay_url) {
        throw new Error('Link pembayaran tidak tersedia. Coba lagi.');
      }
      openExternal(result.pay_url);
    } catch (error) {
      setPayActionError(error?.message || 'Halaman pembayaran belum bisa dibuka. Coba lagi.');
    } finally {
      setOpeningPay(false);
    }
  };

  const handleRetryPolling = () => {
    setPollError(null);
    setPollRetryKey((key) => key + 1);
  };

  if (!booking && (bookingsStatus === 'loading' || detailLoading)) {
    return (
      <div className="payment-status-page">
        <div className="container">
          <section className="payment-status-card" aria-labelledby="payment-status-title">
            <div className="payment-status__header" role="status" aria-live="polite">
              <span
                className="payment-status__icon payment-status__icon--neutral"
                aria-hidden="true"
              >
                <SpinnerIcon size={32} className="spin" />
              </span>
              <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
                Memuat status pembayaran…
              </h1>
              <p className="payment-status__lead">
                Mohon tunggu sebentar, kami sedang memeriksa status pesanan Anda.
              </p>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="payment-status-page">
        <div className="container">
          <section className="payment-status-card" aria-labelledby="payment-status-title">
            <div className="payment-status__header" role="status" aria-live="polite">
              <span
                className="payment-status__icon payment-status__icon--neutral"
                aria-hidden="true"
              >
                <XCircleIcon size={32} />
              </span>
              <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
                Pesanan tidak ditemukan
              </h1>
              <p className="payment-status__lead">
                Tidak ada pesanan dengan kode <strong>{code}</strong> di akun Anda.
              </p>
            </div>
            <div className="payment-status__actions">
              <Link to={PATHS.customerBookings} className="btn btn--primary">
                Lihat Pesanan Saya
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const provider = bookingProvider(booking);
  const providerId = booking.providerId || provider.id;
  const routePayError = !dismissedRouteError ? location.state?.payError : null;
  const remainingMs = payDueAt ? new Date(payDueAt).getTime() - serverNowMs(booking, now) : 0;
  const remainingMinutes = remainingMs > 0 ? Math.floor(remainingMs / 60000) : 0;

  if (PAID_STATUSES.includes(booking.status)) {
    return (
      <div className="payment-status-page">
        <div className="container">
          <section className="payment-status-card" aria-labelledby="payment-status-title">
            <div className="payment-status__header" role="status" aria-live="polite">
              <span
                className="payment-status__icon payment-status__icon--success"
                aria-hidden="true"
              >
                <CheckCircleIcon size={36} />
              </span>
              <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
                Pembayaran berhasil
              </h1>
              <p className="payment-status__lead">
                Pembayaran sudah dikonfirmasi. {provider.name}{' '}
                {booking.mode?.startsWith('Penyedia datang') ? 'akan datang' : 'menunggumu'} pada{' '}
                {formatBookingLong(booking)}.
              </p>
            </div>

            <BookingSummary booking={booking} provider={provider} />

            <section className="payment-status__next" aria-labelledby="payment-next-title">
              <h2 id="payment-next-title">Selanjutnya</h2>
              <ol>
                <li>{provider.name} sudah menerima pesananmu di dasbornya.</li>
                <li>Ada yang perlu dijelaskan? Kirim lewat chat.</li>
                <li>
                  Setelah layanan selesai, tekan Konfirmasi Selesai di detail pesanan. Dana baru
                  diteruskan ke penyedia.
                </li>
              </ol>
            </section>

            <div className="payment-status__actions">
              <Link to={buildBookingChatPath(booking.code)} className="btn btn--primary">
                <ChatIcon />
                Chat Penyedia
              </Link>
              <Link to={buildBookingDetailPath(booking.code)} className="btn btn--outline">
                <ReceiptIcon />
                Lihat Detail Pesanan
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (booking.status === 'kedaluwarsa') {
    const failed = booking.expiredReason === FAILED_PAYMENT_REASON;
    return (
      <div className="payment-status-page">
        <div className="container">
          <section className="payment-status-card" aria-labelledby="payment-status-title">
            <div className="payment-status__header" role="status" aria-live="polite">
              <span
                className="payment-status__icon payment-status__icon--neutral"
                aria-hidden="true"
              >
                {failed ? <XCircleIcon size={36} /> : <ClockIcon size={36} />}
              </span>
              <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
                {failed ? 'Pembayaran gagal' : 'Pembayaran kedaluwarsa'}
              </h1>
              <p className="payment-status__lead">
                {failed
                  ? 'Pembayaran tidak berhasil. Jadwal sudah dilepas; kamu bisa memesan ulang.'
                  : 'Pembayaran tidak diterima sampai batas waktu. Jadwal sudah dilepas; kamu bisa memesan ulang.'}
              </p>
            </div>

            <BookingSummary booking={booking} provider={provider} />

            <div className="payment-status__actions">
              {providerId && (
                <Link to={buildBookingPath(providerId)} className="btn btn--primary">
                  <RotateCcwIcon />
                  Pesan Ulang
                </Link>
              )}
              <Link to={PATHS.customerBookings} className="btn btn--outline">
                Lihat Pesanan Saya
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (CANCELLED_STATUSES.includes(booking.status)) {
    const label = BOOKING_STATUS[booking.status]?.label ?? booking.status;
    return (
      <div className="payment-status-page">
        <div className="container">
          <section className="payment-status-card" aria-labelledby="payment-status-title">
            <div className="payment-status__header" role="status" aria-live="polite">
              <span
                className="payment-status__icon payment-status__icon--neutral"
                aria-hidden="true"
              >
                <XCircleIcon size={36} />
              </span>
              <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
                {label}
              </h1>
              {booking.cancelReason && (
                <p className="payment-status__lead">{booking.cancelReason}</p>
              )}
            </div>

            <BookingSummary booking={booking} provider={provider} />

            <div className="payment-status__actions">
              <Link to={PATHS.customerBookings} className="btn btn--primary">
                Lihat Pesanan Saya
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (!payable) {
    return (
      <div className="payment-status-page">
        <div className="container">
          <section className="payment-status-card" aria-labelledby="payment-status-title">
            <div className="payment-status__header" role="status" aria-live="polite">
              <span
                className="payment-status__icon payment-status__icon--warning"
                aria-hidden="true"
              >
                <ClockIcon size={36} />
              </span>
              <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
                Batas pembayaran lewat
              </h1>
              <p className="payment-status__lead">Pesanan akan dibatalkan otomatis.</p>
            </div>

            {pollError && (
              <div className="payment-status__alert" role="alert">
                <AlertCircleIcon size={20} />
                <div>
                  <p>{pollError}</p>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={handleRetryPolling}
                  >
                    <RefreshIcon size={16} />
                    Coba lagi
                  </button>
                </div>
              </div>
            )}

            <BookingSummary booking={booking} provider={provider} />

            <div className="payment-status__actions">
              {providerId && (
                <Link to={buildBookingPath(providerId)} className="btn btn--primary">
                  <RotateCcwIcon />
                  Pesan Ulang
                </Link>
              )}
              <Link to={PATHS.customerBookings} className="btn btn--outline">
                Lihat Pesanan Saya
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="payment-status-page">
      <div className="container">
        <section className="payment-status-card" aria-labelledby="payment-status-title">
          <div className="payment-status__header" role="status" aria-live="polite">
            <span className="payment-status__icon payment-status__icon--warning" aria-hidden="true">
              <ClockIcon size={36} />
            </span>
            <h1 id="payment-status-title" ref={titleRef} tabIndex={-1}>
              Menunggu pembayaran
            </h1>
            <p className="payment-status__lead">
              Selesaikan pembayaran sebelum batas waktu berakhir agar jadwal tetap ditahan untukmu.
            </p>
          </div>

          <div className="payment-status__timer">
            <span className="payment-status__timer-label">Sisa waktu pembayaran</span>
            <p className="payment-status__countdown">{formatCountdown(remainingMs)}</p>
            <p className="payment-status__deadline">Bayar sebelum {formatWib(payDueAt)}</p>
          </div>

          {remainingMs > 0 && (
            <p className="visually-hidden" aria-live="polite" aria-atomic="true">
              {remainingMinutes >= 1
                ? `Sisa waktu ${remainingMinutes} menit`
                : 'Sisa waktu kurang dari 1 menit'}
            </p>
          )}

          <BookingSummary booking={booking} provider={provider} />

          {routePayError && (
            <div className="payment-status__alert" role="alert">
              <AlertCircleIcon size={20} />
              <p>{routePayError}</p>
            </div>
          )}

          {pollError && (
            <div className="payment-status__alert" role="alert">
              <AlertCircleIcon size={20} />
              <div>
                <p>{pollError}</p>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={handleRetryPolling}
                >
                  <RefreshIcon size={16} />
                  Coba lagi
                </button>
              </div>
            </div>
          )}

          <div className="payment-status__actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={openingPay}
              aria-busy={openingPay}
              onClick={handleOpenPayment}
            >
              {openingPay ? 'Membuka halaman bayar…' : 'Buka Halaman Bayar'}
              {!openingPay && <ArrowRightIcon />}
            </button>
            {payActionError && (
              <p className="payment-status__error" role="alert">
                {payActionError}
              </p>
            )}
            <Link to={PATHS.customerBookings} className="btn btn--outline">
              Lihat Pesanan Saya
            </Link>
          </div>

          <p className="payment-status__note">
            Status diperbarui otomatis setelah pembayaran dikonfirmasi penyedia pembayaran.
          </p>
        </section>
      </div>
    </div>
  );
}
