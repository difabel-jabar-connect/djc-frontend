/**
 * Helper alur pembayaran lewat payment gateway (bayar dulu sebelum jadwal ditahan).
 */

/** Durasi batas pembayaran untuk teks tampilan; batas sebenarnya selalu dari `payDueAt` backend. */
export const PAYMENT_WINDOW_MINUTES = 30;

/**
 * Format selisih milidetik menjadi hitung mundur `"mm:ss"` (atau `"h:mm:ss"` bila ≥ 1 jam).
 * Nilai negatif atau tidak valid dikembalikan sebagai `"00:00"`.
 */
export function formatCountdown(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

const wibDateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Format stempel ISO menjadi tanggal & waktu lengkap WIB, mis. "Rabu, 10 Desember 2026 14.30 WIB". */
export function formatWib(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : `${wibDateTimeFormatter.format(date)} WIB`;
}
