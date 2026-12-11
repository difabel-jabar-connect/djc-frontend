import { formatRupiah } from '@/lib/format';

/** Tanda minus tipografis U+2212 untuk nominal negatif. */
const MINUS = '\u2212';

/** Label jenis transaksi pendapatan penyedia. */
export const TRANSACTION_LABELS = {
  earning: 'Pendapatan pesanan',
  commission: 'Komisi platform (10%)',
  payout: 'Pencairan dana',
  payout_reversal: 'Pencairan gagal, dana dikembalikan',
  refund_clawback: 'Potongan refund',
};

/** Label dan nada tampilan untuk status pencairan dana. */
export const PAYOUT_STATUS = {
  requested: { label: 'Diminta', tone: 'info' },
  processing: { label: 'Diproses', tone: 'warning' },
  succeeded: { label: 'Berhasil', tone: 'success' },
  failed: { label: 'Gagal', tone: 'danger' },
};

/** Format Rupiah standar dengan tanda minus U+2212 di depan "Rp" bila negatif. */
export function formatMoney(amount) {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value) || value === 0) return formatRupiah(0);
  if (value < 0) return `${MINUS}${formatRupiah(Math.abs(value))}`;
  return formatRupiah(value);
}

/** Format Rupiah bertanda: `+Rp135.000`, `−Rp15.000` (U+2212), atau `Rp0`. */
export function signedRupiah(amount) {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value) || value === 0) return formatRupiah(0);
  if (value > 0) return `+${formatRupiah(value)}`;
  return `${MINUS}${formatRupiah(Math.abs(value))}`;
}

const wibDateWithWeekdayFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const wibTimePartsFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function wibHourMinute(date) {
  const parts = wibTimePartsFormatter.formatToParts(date);
  const rawHour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const hour = rawHour === '24' ? '00' : rawHour.padStart(2, '0');
  return `${hour}.${minute.padStart(2, '0')}`;
}

/** Format jam saja dalam WIB, mis. "14.30 WIB". */
export function formatWibTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${wibHourMinute(date)} WIB`;
}

/** Format jadwal pencairan otomatis: "Senin, 14 Desember 2026 pukul 08.00 WIB". */
export function nextPayoutLabel(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${wibDateWithWeekdayFormatter.format(date)} pukul ${wibHourMinute(date)} WIB`;
}
