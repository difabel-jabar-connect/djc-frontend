import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useCustomer } from '@/context/useCustomer';
import {
  BOOKING_STATUS,
  CANCELLABLE,
  CONTACT_VISIBLE,
  bookingTotal,
  findBooking,
  formatBookingLong,
  formatStamp,
  isPaymentFailed,
} from '@/features/booking/customerBookings';
import { formatWib } from '@/features/booking/payment';
import { bookingProvider } from '@/features/booking/bookingProvider';
import { formatRating, formatRupiah } from '@/lib/format';
import {
  PATHS,
  buildBookingChatPath,
  buildBookingPath,
  buildBookingPaymentPath,
  buildProviderPath,
} from '@/routes/paths';
import { CHAT_OPEN_STATUSES, getThread, unreadCount } from '@/features/chat/chatStore';
import { useChatStore } from '@/features/chat/useChat';
import RatingStars from '@/components/ui/RatingStars';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarIcon,
  ChatIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  HistoryIcon,
  InfoIcon,
  LockIcon,
  MapPinIcon,
  NoteIcon,
  PencilIcon,
  PhoneIcon,
  ReceiptIcon,
  RotateCcwIcon,
  RouteIcon,
  TagIcon,
  WalletIcon,
  XCircleIcon,
} from '@/components/ui/icons';
import { isBackendBooking, isPayable } from '@/features/booking/bookingAdapters';
import { CancelBookingDialog, ConfirmCompletionDialog, ReviewDialog } from './BookingDialogs';
import { ProviderAvatar, StatusBadge, StatusIcon } from './BookingParts';
import './customer.css';

const comesToCustomer = (booking) => booking.mode.startsWith('Penyedia datang');

function isAutoConfirmed(booking) {
  if (booking?.status !== 'selesai') return false;
  const last = booking.history?.at(-1);
  return last?.status === 'selesai' && last?.by === 'Sistem';
}

/** Judul & penjelasan banner status (desain Detail Pesanan per status). */
function bannerCopy(booking, provider) {
  const last = booking.history.at(-1);
  switch (booking.status) {
    case 'menunggu_bayar':
      if (isPayable(booking)) {
        return {
          title: 'Menunggu pembayaran',
          text: `Selesaikan pembayaran sebelum ${formatWib(booking.payDueAt)}. Jadwal ditahan untukmu sampai saat itu.`,
        };
      }
      return {
        title: 'Batas pembayaran lewat',
        text: 'Pesanan akan dibatalkan otomatis.',
      };
    case 'dibayar':
      return {
        title: 'Pembayaran diterima',
        text: `${provider.name} ${comesToCustomer(booking) ? 'akan datang' : 'siap melayani'} sesuai jadwal. ${booking.contact?.address ? 'Kontak dan alamat penyedia' : 'Kontak penyedia'} sudah bisa dilihat.`,
      };
    case 'berjalan':
      if (booking.providerDoneAt) {
        return {
          title: 'Menunggu konfirmasimu',
          text: booking.confirmDueAt
            ? `${provider.name} menandai layanan selesai. Konfirmasi bila sudah sesuai; otomatis selesai pada ${formatWib(booking.confirmDueAt)}.`
            : `${provider.name} menandai layanan selesai. Konfirmasi bila sudah sesuai.`,
        };
      }
      return {
        title: 'Layanan sedang dikerjakan',
        text: `${provider.name} sedang mengerjakan pesananmu.`,
      };
    case 'selesai': {
      const reviewTail = booking.reviewed
        ? 'Terima kasih sudah memberi ulasan.'
        : 'Bagikan pengalaman Anda lewat ulasan.';
      return {
        title: 'Layanan selesai',
        text: isAutoConfirmed(booking)
          ? `Dikonfirmasi otomatis oleh sistem pada ${formatStamp(last?.at)} karena batas konfirmasi 24 jam terlewat. ${reviewTail}`
          : `Selesai pada ${formatStamp(last?.at)}. ${reviewTail}`,
      };
    }
    case 'kedaluwarsa':
      if (isPaymentFailed(booking.status, booking.expiredReason)) {
        return {
          title: 'Pembayaran gagal',
          text: 'Pembayaran tidak berhasil. Jadwal sudah dilepas; kamu bisa memesan ulang.',
        };
      }
      return {
        title: 'Pembayaran kedaluwarsa',
        text: `${booking.expiredReason ?? 'Pembayaran tidak diterima sampai batas waktu.'} Kamu bisa memesan ulang jadwal lain.`,
      };
    case 'dibatalkan': {
      const actor = last?.by === 'Anda' ? 'Anda' : last?.by === 'Sistem' ? 'sistem' : 'penyedia';
      return {
        title: 'Pesanan dibatalkan',
        text: `Dibatalkan oleh ${actor} pada ${formatStamp(last?.at)}.${booking.cancelReason ? ` Alasan: “${booking.cancelReason}”` : ''}`,
      };
    }
    case 'dikembalikan': {
      const refundedStamp = booking.refundedAt
        ? formatWib(booking.refundedAt)
        : formatStamp(last?.at);
      return {
        title: 'Dana dikembalikan',
        text: `Dana ${formatRupiah(bookingTotal(booking))} dikembalikan penuh pada ${refundedStamp}.${booking.cancelReason ? ` Alasan: “${booking.cancelReason}”` : ''}`,
      };
    }
    default:
      return { title: '', text: '' };
  }
}

const LOCKED_TEXT = {
  menunggu_bayar: 'Alamat penyedia terbuka setelah pembayaran diterima.',
  selesai: 'Alamat ditutup kembali setelah layanan selesai, untuk menjaga privasi penyedia.',
  kedaluwarsa: 'Alamat tidak ditampilkan untuk pesanan yang tidak berjalan.',
  dibatalkan: 'Alamat tidak ditampilkan untuk pesanan yang tidak berjalan.',
  dikembalikan: 'Alamat tidak ditampilkan untuk pesanan yang tidak berjalan.',
};

function DetailRow({ icon: Icon, label, children, note = false }) {
  return (
    <div className="detail-list__row">
      <dt>
        <span className="detail-list__icon" aria-hidden="true">
          <Icon />
        </span>
        {label}
      </dt>
      <dd className={note ? 'detail-list__note' : undefined}>{children}</dd>
    </div>
  );
}

function StatusTimeline({ history }) {
  const items = [...history].reverse();
  return (
    <ol className="timeline">
      {items.map((entry, index) => {
        const latest = index === 0;
        const meta = BOOKING_STATUS[entry.status];
        const label = isPaymentFailed(entry.status, entry.reason)
          ? 'Pembayaran gagal'
          : (meta?.label ?? entry.status);
        const tone = meta?.tone ?? 'neutral';
        return (
          <li
            key={`${entry.status}-${entry.at}-${index}`}
            className={`timeline__item tone-${tone}${latest ? ' timeline__item--latest' : ''}`}
          >
            <span className="timeline__dot" aria-hidden="true" />
            <div className="timeline__body">
              <div className="timeline__head">
                <span className="timeline__status">
                  <StatusIcon status={entry.status} size={18} />
                  {label}
                </span>
                <span className={`actor-badge${entry.by === 'Anda' ? ' actor-badge--self' : ''}`}>
                  <span className="visually-hidden">Oleh </span>
                  {entry.by}
                </span>
                {latest && <span className="timeline__latest">· Terbaru</span>}
              </div>
              <time dateTime={entry.at}>{formatStamp(entry.at)}</time>
              {entry.reason && <p className="timeline__reason">{entry.reason}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Chat real-time dengan penyedia (pengganti WhatsApp); setelah pesanan ditutup = riwayat. */
function ChatButton({ booking, provider, hint = true }) {
  useChatStore();
  const unread = unreadCount(getThread(booking.code), 'customer');
  const open = CHAT_OPEN_STATUSES.includes(booking.status);
  return (
    <>
      <Link
        to={buildBookingChatPath(booking.code)}
        className={`btn btn--block ${open ? 'btn--teal' : 'btn--outline'} chat-button`}
        aria-label={`${open ? 'Chat Penyedia' : 'Riwayat Chat dengan'} ${provider.name}${unread ? `, ${unread} pesan belum dibaca` : ''}`}
      >
        <ChatIcon />
        {open ? 'Chat Penyedia' : 'Riwayat Chat'}
        {unread > 0 && (
          <span className="chat-button__badge" aria-hidden="true">
            {unread}
          </span>
        )}
      </Link>
      {open && hint && (
        <p className="detail-aside__hint">
          Tanya jadwal, lokasi, atau detail pekerjaan langsung lewat chat. Pesan masuk secara
          real-time.
        </p>
      )}
    </>
  );
}

function QuickContact({ booking, provider }) {
  if (!CHAT_OPEN_STATUSES.includes(booking.status)) return null;
  const phone = CONTACT_VISIBLE.includes(booking.status) ? booking.contact?.phone : null;
  return (
    <div className="detail-quick-contact">
      <ChatButton booking={booking} provider={provider} hint={false} />
      {phone && (
        <a
          href={`tel:${phone}`}
          className="btn btn--outline detail-quick-contact__phone"
          aria-label={`Telepon ${provider.name}, ${phone}`}
        >
          <PhoneIcon />
        </a>
      )}
    </div>
  );
}

function CancelHelp({ booking, onCancel }) {
  return (
    <section className="detail-help" aria-labelledby="detail-help-title">
      <h2 id="detail-help-title" className="detail-help__title">
        Perlu membatalkan?
      </h2>
      <p className="detail-help__text">{cancelHint(booking)}</p>
      <button
        type="button"
        className="link-button link-button--flush link-button--danger"
        aria-label={`Batalkan pesanan ${booking.code}`}
        onClick={onCancel}
      >
        <XCircleIcon size={18} />
        Batalkan pesanan
      </button>
    </section>
  );
}

function ContactCard({ booking, provider }) {
  const hasContact = Boolean(booking.contact?.phone || booking.contact?.address);
  const visible = CONTACT_VISIBLE.includes(booking.status) && hasContact;
  return (
    <section className="detail-card" aria-labelledby="contact-title">
      <h2 id="contact-title" className="contact-card__title">
        Kontak &amp; Lokasi
      </h2>
      <ChatButton booking={booking} provider={provider} />
      {visible ? (
        <>
          {booking.contact.phone && (
            <div className="contact-row contact-row--split">
              <span className="contact-row__icon" aria-hidden="true">
                <PhoneIcon />
              </span>
              <div>
                <span className="contact-row__label">Nomor telepon penyedia</span>
                <a href={`tel:${booking.contact.phone}`} className="contact-row__address">
                  {booking.contact.phone}
                </a>
              </div>
            </div>
          )}
          {booking.contact.address && (
            <div className="contact-row contact-row--split">
              <span className="contact-row__icon" aria-hidden="true">
                <MapPinIcon />
              </span>
              <div>
                <span className="contact-row__label">Alamat penyedia</span>
                <span className="contact-row__address">{booking.contact.address}</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.contact.address)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Buka di peta
                  <span className="visually-hidden"> (membuka tab baru)</span>
                </a>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="contact-locked">
          <span className="contact-locked__icon" aria-hidden="true">
            <LockIcon strokeWidth={2} />
          </span>
          <div>
            <span className="contact-locked__city">
              <MapPinIcon size={16} />
              {provider.city ? `${provider.city}, Jawa Barat` : 'Jawa Barat'}
            </span>
            <span className="contact-locked__text">
              <span className="visually-hidden">Terkunci. </span>
              {LOCKED_TEXT[booking.status]}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}

function paymentStatusText(booking) {
  if (booking.status === 'dikembalikan' || booking.refundedAt) {
    return booking.refundedAt ? `Dikembalikan ${formatWib(booking.refundedAt)}` : 'Dikembalikan';
  }
  if (booking.paidAt || ['dibayar', 'berjalan', 'selesai'].includes(booking.status)) {
    return booking.paidAt ? `Dibayar ${formatWib(booking.paidAt)}` : 'Dibayar';
  }
  if (booking.status === 'menunggu_bayar') {
    return booking.payDueAt
      ? `Belum dibayar · bayar sebelum ${formatWib(booking.payDueAt)}`
      : 'Belum dibayar';
  }
  return 'Tidak dibayar';
}

/** Kartu Pembayaran (alur bayar dulu lewat platform). */
function PaymentCard({ booking }) {
  const payable = booking.status === 'menunggu_bayar' && isPayable(booking);
  return (
    <section className="detail-card" aria-labelledby="detail-payment">
      <h2 id="detail-payment" className="detail-card__title">
        <span className="detail-card__title-icon" aria-hidden="true">
          <WalletIcon />
        </span>
        Pembayaran
      </h2>
      <dl className="cost-list">
        <div>
          <dt>Status pembayaran</dt>
          <dd className="payment-card__status">{paymentStatusText(booking)}</dd>
        </div>
      </dl>
      {payable && (
        <Link
          to={buildBookingPaymentPath(booking.code)}
          className="btn btn--primary payment-card__action"
        >
          Lanjutkan Pembayaran
          <ArrowRightIcon />
        </Link>
      )}
    </section>
  );
}

function cancelHint(booking) {
  if (booking.status === 'dibayar') {
    return `Dana ${formatRupiah(bookingTotal(booking))} akan dikembalikan penuh.`;
  }
  if (booking.status === 'menunggu_bayar') {
    return 'Pesanan dibatalkan tanpa biaya.';
  }
  return 'Pembatalan akan memberi tahu penyedia secara otomatis.';
}

/** Blok aksi utama pesanan; dipakai di atas banner (HP ≤ 900 px) dan di kolom samping (desktop). */
function BookingActions({
  booking,
  provider,
  canPay,
  canConfirm,
  canReview,
  onOpenDialog,
  className = '',
}) {
  const canReorder = ['selesai', 'kedaluwarsa', 'dibatalkan', 'dikembalikan'].includes(
    booking.status,
  );
  const showReviewedNote = booking.status === 'selesai' && booking.reviewed;
  if (!canPay && !canConfirm && !canReview && !canReorder && !showReviewedNote) {
    return null;
  }
  return (
    <div className={`detail-aside__actions${className ? ` ${className}` : ''}`}>
      {canPay && (
        <Link to={buildBookingPaymentPath(booking.code)} className="btn btn--primary btn--block">
          Lanjutkan Pembayaran
          <ArrowRightIcon />
        </Link>
      )}
      {canConfirm && (
        <>
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => onOpenDialog('confirm')}
          >
            <CheckCircleIcon />
            Konfirmasi Selesai
          </button>
          {booking.confirmDueAt && (
            <p className="detail-aside__hint">
              Otomatis selesai pada {formatWib(booking.confirmDueAt)}.
            </p>
          )}
        </>
      )}
      {canReview && (
        <>
          <button
            type="button"
            className="btn btn--primary btn--block"
            aria-label={`Beri ulasan untuk ${provider.name}`}
            onClick={() => onOpenDialog('review')}
          >
            <PencilIcon />
            Beri Ulasan
          </button>
          <p className="detail-aside__hint">Bagikan pengalamanmu agar pelanggan lain terbantu.</p>
        </>
      )}
      {showReviewedNote && (
        <p className="detail-aside__hint">
          {booking.review
            ? `Ulasan Anda: ${booking.review.rating} dari 5 bintang.`
            : 'Anda sudah memberi ulasan untuk pesanan ini.'}
        </p>
      )}
      {canReorder && (
        <Link
          to={buildBookingPath(provider.id)}
          className="btn btn--outline btn--block"
          aria-label={`Pesan lagi ${booking.service} dari ${provider.name}`}
        >
          <RotateCcwIcon />
          Pesan Lagi
        </Link>
      )}
    </div>
  );
}

function BookingNotFound({ code }) {
  return (
    <div className="customer-page">
      <div className="container customer-page__inner">
        <div className="booking-empty">
          <XCircleIcon size={32} />
          <h1 className="dialog__title">Pesanan tidak ditemukan</h1>
          <p>
            Tidak ada pesanan dengan kode <strong>{code}</strong> di akun Anda.
          </p>
          <Link to={PATHS.customerBookings} className="btn btn--primary">
            Kembali ke Pesanan Saya
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Halaman Detail Pesanan pelanggan (desain Detail Pesanan, Batalkan, Beri Ulasan). */
export default function BookingDetailPage() {
  const { code } = useParams();
  const {
    bookings,
    bookingsStatus,
    loadBookingDetail,
    cancelBooking,
    confirmBooking,
    reviewBooking,
    markRead,
  } = useCustomer();
  const booking = findBooking(bookings, code) ?? bookings.find((b) => b.id === code);
  useDocumentTitle(booking ? `Pesanan ${booking.code}` : 'Pesanan tidak ditemukan');

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isRemote = isBackendBooking(booking);
  const hasExplicitActions = isRemote || Array.isArray(booking?.allowedActions);
  const actions = Array.isArray(booking?.allowedActions) ? booking.allowedActions : [];
  const canPay = hasExplicitActions
    ? actions.includes('pay') && isPayable(booking)
    : booking?.status === 'menunggu_bayar' && isPayable(booking);
  const canConfirm = hasExplicitActions ? actions.includes('confirm') : false;
  const canCancel = hasExplicitActions
    ? actions.includes('cancel')
    : Boolean(booking && CANCELLABLE.includes(booking.status));
  const canReview = hasExplicitActions
    ? actions.includes('review') && !booking?.reviewed
    : booking?.status === 'selesai' && !booking?.reviewed;
  const askedRating = Number(location.state?.reviewRating ?? searchParams.get('ulasan'));
  const wantsReview = Boolean(location.state?.openReview) || searchParams.has('ulasan');
  const [dialog, setDialog] = useState(() =>
    canReview && wantsReview
      ? { type: 'review', rating: askedRating >= 1 && askedRating <= 5 ? askedRating : 0, key: 1 }
      : { type: null, key: 0 },
  );

  // Bersihkan parameter lama `?ulasan=` dari address bar setelah dibaca ke state.
  useEffect(() => {
    if (searchParams.has('ulasan')) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [flash, setFlash] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const flashRef = useRef(null);

  // Muat detail lengkap (riwayat status & status kontak terbaru) dari GET /bookings/:id.
  const bookingId = booking?.id ?? null;
  useEffect(() => {
    if (!loadBookingDetail) return undefined;
    if (!isRemote && bookingsStatus === 'ready') return undefined;
    const controller = new AbortController();
    let ignore = false;
    setDetailLoading(true);
    loadBookingDetail(bookingId ?? code, { signal: controller.signal })
      .catch(() => {
        // Tetap tampilkan data ringkas dari daftar jika detail sementara gagal.
      })
      .finally(() => {
        if (!ignore) setDetailLoading(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [bookingId, isRemote, code, bookingsStatus, loadBookingDetail]);

  useEffect(() => {
    if (booking?.unread) markRead(booking.code);
  }, [booking?.unread, booking?.code, markRead]);

  useEffect(() => {
    if (flash) flashRef.current?.focus();
  }, [flash]);

  if (!booking && (bookingsStatus === 'loading' || detailLoading)) {
    return (
      <div className="customer-page">
        <div className="container customer-page__inner">
          <div className="booking-empty" role="status" aria-live="polite">
            <p>Memuat detail pesanan…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!booking) return <BookingNotFound code={code} />;

  const provider = bookingProvider(booking);
  const banner = bannerCopy(booking, provider);
  const tone = BOOKING_STATUS[booking.status]?.tone ?? 'neutral';

  const openDialog = (type) => setDialog((d) => ({ type, rating: 0, key: d.key + 1 }));
  const closeDialog = () => {
    setDialog((d) => ({ ...d, type: null }));
    if (searchParams.has('ulasan')) setSearchParams({}, { replace: true });
  };

  const handleConfirm = async () => {
    await confirmBooking(booking.code);
    closeDialog();
    setFlash('Pesanan dikonfirmasi selesai. Terima kasih!');
  };

  const handleCancel = async (reason) => {
    const wasPaid = booking.status === 'dibayar';
    await cancelBooking(booking.code, reason);
    closeDialog();
    setFlash(
      wasPaid
        ? `Pesanan ${booking.code} berhasil dibatalkan. Dana ${formatRupiah(bookingTotal(booking))} akan dikembalikan penuh.`
        : `Pesanan ${booking.code} berhasil dibatalkan.`,
    );
  };

  const handleReview = async (review) => {
    await reviewBooking(booking.code, review);
    closeDialog();
    setFlash(`Terima kasih! Ulasan Anda untuk ${provider.name} sudah terkirim.`);
  };

  return (
    <div className="customer-page">
      <div className="container customer-page__inner customer-page__inner--tight">
        <nav aria-label="Breadcrumb">
          <ol className="breadcrumb breadcrumb--chevron customer-breadcrumb">
            <li>
              <Link to={PATHS.home}>Beranda</Link>
            </li>
            <li aria-hidden="true">
              <ChevronRightIcon size={16} />
            </li>
            <li>
              <Link to={PATHS.customerBookings}>Pesanan Saya</Link>
            </li>
            <li aria-hidden="true">
              <ChevronRightIcon size={16} />
            </li>
            <li aria-current="page">{booking.code}</li>
          </ol>
        </nav>

        <Link to={PATHS.customerBookings} className="back-link">
          <ArrowLeftIcon />
          Kembali ke Pesanan Saya
        </Link>

        <div className="booking-detail">
          <div className="booking-detail__main">
            <div className="booking-detail__title">
              <div>
                <h1>
                  <span className="visually-hidden">Detail pesanan </span>
                  {booking.code}
                </h1>
                <StatusBadge status={booking.status} booking={booking} large />
              </div>
              <p className="booking-detail__created">
                Dibuat {formatStamp(booking.history[0]?.at)}
              </p>
            </div>

            {flash && (
              <p ref={flashRef} tabIndex={-1} className="booking-flash" role="status">
                {flash}
              </p>
            )}

            <section className={`status-banner tone-${tone}`} aria-label="Status pesanan">
              <span className="status-banner__icon" aria-hidden="true">
                <StatusIcon status={booking.status} size={30} />
              </span>
              <div className="status-banner__text">
                <p className="status-banner__title">{banner.title}</p>
                <p>{banner.text}</p>
              </div>
            </section>

            <BookingActions
              booking={booking}
              provider={provider}
              canPay={canPay}
              canConfirm={canConfirm}
              canReview={canReview}
              onOpenDialog={openDialog}
              className="detail-actions--mobile"
            />

            <QuickContact booking={booking} provider={provider} />

            <section className="detail-card detail-card--tight" aria-labelledby="detail-service">
              <h2 id="detail-service" className="detail-card__title">
                <span className="detail-card__title-icon" aria-hidden="true">
                  <BriefcaseIcon />
                </span>
                Rincian Layanan
              </h2>
              <dl className="detail-list">
                <DetailRow icon={BriefcaseIcon} label="Nama layanan">
                  {booking.service}
                </DetailRow>
                <DetailRow icon={TagIcon} label="Kategori">
                  {provider.category}
                </DetailRow>
                <DetailRow icon={RouteIcon} label="Mode layanan">
                  {booking.mode}
                </DetailRow>
                {booking.serviceMode === 'at_customer' &&
                  (booking.serviceLocation?.address || booking.serviceLocation?.area) && (
                    <DetailRow icon={MapPinIcon} label="Alamat layanan">
                      {booking.serviceLocation.address ?? booking.serviceLocation.area}
                    </DetailRow>
                  )}
                <DetailRow icon={CalendarIcon} label="Tanggal & jam">
                  {formatBookingLong(booking)}
                </DetailRow>
                <DetailRow icon={NoteIcon} label="Catatan dari Anda" note>
                  {booking.note ? `“${booking.note}”` : 'Tidak ada catatan.'}
                </DetailRow>
              </dl>
            </section>

            <section className="detail-card" aria-labelledby="detail-cost">
              <h2 id="detail-cost" className="detail-card__title">
                <span className="detail-card__title-icon" aria-hidden="true">
                  <ReceiptIcon />
                </span>
                Rincian Biaya
              </h2>
              <dl className="cost-list">
                <div>
                  <dt>Harga satuan saat dipesan</dt>
                  <dd>
                    {formatRupiah(booking.unitPrice)} / {booking.unit}
                  </dd>
                </div>
                <div>
                  <dt>Jumlah / durasi</dt>
                  <dd>
                    {booking.quantity} {booking.unit}
                  </dd>
                </div>
                <div className="cost-list__total">
                  <dt>Total</dt>
                  <dd>{formatRupiah(bookingTotal(booking))}</dd>
                </div>
              </dl>
              <p className="cost-note">
                <InfoIcon />
                <span>
                  Dibayar lewat platform. Dana diteruskan ke penyedia setelah layanan selesai.
                </span>
              </p>
            </section>

            <PaymentCard booking={booking} />

            <section className="detail-card" aria-labelledby="detail-history">
              <h2 id="detail-history" className="detail-card__title">
                <span className="detail-card__title-icon" aria-hidden="true">
                  <HistoryIcon />
                </span>
                Riwayat Status
              </h2>
              <StatusTimeline history={booking.history} />
            </section>
          </div>

          <aside className="detail-aside" aria-label="Penyedia dan tindakan">
            <section className="detail-card" aria-labelledby="detail-provider">
              <h2 id="detail-provider" className="detail-aside__eyebrow">
                Penyedia
              </h2>
              <div className="provider-mini">
                <ProviderAvatar provider={provider} size={72} />
                <div>
                  <p className="provider-mini__name">{provider.name}</p>
                  <p className="provider-mini__rating">
                    {provider.reviewCount > 0 ? (
                      <>
                        <RatingStars value={provider.rating} />
                        <strong>{formatRating(provider.rating)}</strong>({provider.reviewCount}{' '}
                        ulasan)
                      </>
                    ) : (
                      'Belum ada ulasan'
                    )}
                  </p>
                </div>
              </div>
              <span className="category-pill">
                <TagIcon size={16} />
                {provider.category}
              </span>
              <Link
                to={buildProviderPath(provider.id)}
                className="link-arrow"
                aria-label={`Lihat profil ${provider.name}`}
              >
                Lihat Profil
                <ArrowRightIcon size={18} />
              </Link>
            </section>

            <ContactCard booking={booking} provider={provider} />

            <BookingActions
              booking={booking}
              provider={provider}
              canPay={canPay}
              canConfirm={canConfirm}
              canReview={canReview}
              onOpenDialog={openDialog}
              className="detail-actions--desktop"
            />

            {canCancel && <CancelHelp booking={booking} onCancel={() => openDialog('cancel')} />}
          </aside>
        </div>
      </div>

      {canConfirm && (
        <ConfirmCompletionDialog
          key={`confirm-${dialog.key}`}
          open={dialog.type === 'confirm'}
          provider={provider}
          onClose={closeDialog}
          onConfirm={handleConfirm}
        />
      )}
      {canCancel && (
        <CancelBookingDialog
          key={`cancel-${dialog.key}`}
          open={dialog.type === 'cancel'}
          booking={booking}
          provider={provider}
          onClose={closeDialog}
          onConfirm={handleCancel}
        />
      )}
      {canReview && (
        <ReviewDialog
          key={`review-${dialog.key}`}
          open={dialog.type === 'review'}
          booking={booking}
          provider={provider}
          initialRating={dialog.rating}
          onClose={closeDialog}
          onSubmit={handleReview}
        />
      )}
    </div>
  );
}
