import { BOOKING_STATUS, statusLabel } from '@/features/booking/customerBookings';
import {
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  RotateCcwIcon,
  RotateCwIcon,
  XCircleIcon,
} from '@/components/ui/icons';

const STATUS_ICONS = {
  menunggu_bayar: ClockIcon,
  dibayar: CheckIcon,
  berjalan: RotateCwIcon,
  selesai: CheckCircleIcon,
  kedaluwarsa: XCircleIcon,
  dibatalkan: XCircleIcon,
  dikembalikan: RotateCcwIcon,
};

export function StatusIcon({ status, ...props }) {
  const Icon = STATUS_ICONS[status] ?? ClockIcon;
  return <Icon strokeWidth={2.25} {...props} />;
}

/** Tahap pesanan untuk penanda bar (0 = kedaluwarsa/dibatalkan/dikembalikan, tak ada bar terisi). */
const STATUS_STEP = {
  menunggu_bayar: 1,
  dibayar: 2,
  berjalan: 3,
  selesai: 4,
  kedaluwarsa: 0,
  dibatalkan: 0,
  dikembalikan: 0,
};

/**
 * Badge status pesanan: satu gaya netral untuk semua status (warna konsisten) + teks +
 * 4 bar kecil yang terisi sesuai tahap. Status dibaca dari teksnya, bukan dari warna.
 */
export function StatusBadge({ status, booking, large = false }) {
  const effectiveStatus = booking?.status ?? status;
  const label = booking
    ? statusLabel(booking)
    : (BOOKING_STATUS[effectiveStatus]?.label ?? effectiveStatus);
  const step = STATUS_STEP[effectiveStatus] ?? 0;
  return (
    <span
      className={`status-badge${step === 0 ? ' status-badge--off' : ''}${large ? ' status-badge--lg' : ''}`}
    >
      <span className="visually-hidden">Status: </span>
      <span className="status-badge__steps" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <i key={n} className={n <= step ? 'is-on' : undefined} />
        ))}
      </span>
      {label}
    </span>
  );
}

export function ProviderAvatar({ provider, size = 52 }) {
  if (provider?.photoUrl) {
    return (
      <img
        src={provider.photoUrl}
        alt={provider.photoAlt || provider.name}
        className="booking-avatar booking-avatar--img"
        style={{ '--avatar-size': `${size}px` }}
      />
    );
  }
  return (
    <span
      className="booking-avatar"
      style={{ backgroundColor: provider.avatarColor, '--avatar-size': `${size}px` }}
      aria-hidden="true"
    >
      {provider.initials}
    </span>
  );
}
