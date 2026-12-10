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

/** @deprecated Alur pembayaran langsung dihapus; masih dipakai halaman lain hingga tugas berikutnya. */
export const PAYMENT_METHODS = [
  {
    id: 'cod',
    label: 'Tunai (COD)',
    hint: 'Bayar tunai ke penyedia saat atau setelah layanan.',
  },
  {
    id: 'transfer',
    label: 'Transfer',
    hint: 'Transfer ke rekening bank atau e-wallet penyedia.',
  },
  { id: 'qris', label: 'QRIS', hint: 'Scan kode QRIS milik penyedia.' },
];

/** @deprecated Alur pembayaran langsung dihapus; masih dipakai halaman lain hingga tugas berikutnya. */
export const PAYMENT_STATUS = { unpaid: 'Belum dibayar', paid: 'Lunas' };

/** @deprecated Alur pembayaran langsung dihapus; masih dipakai halaman lain hingga tugas berikutnya. */
export const findPaymentMethod = (id) => PAYMENT_METHODS.find((method) => method.id === id) ?? null;

/** @deprecated Alur pembayaran langsung dihapus; masih dipakai halaman lain hingga tugas berikutnya. */
export const paymentMethodLabel = (id) => findPaymentMethod(id)?.label ?? 'Langsung ke penyedia';

/** @deprecated Alur pembayaran langsung dihapus; masih dipakai halaman lain hingga tugas berikutnya. */
export function fromApiPayment(payment) {
  if (!payment?.method) return null;
  return {
    method: payment.method,
    status: payment.status === 'paid' ? 'paid' : 'unpaid',
    paidAt: payment.paid_at ?? null,
    accounts: Array.isArray(payment.accounts) ? payment.accounts.map(fromApiAccount) : null,
  };
}

/** @deprecated Alur pembayaran langsung dihapus; masih dipakai halaman lain hingga tugas berikutnya. */
export function fromApiAccount(row) {
  const qris = row.qris_image_url;
  return {
    id: row.id,
    type: row.type,
    name: row.provider_name ?? '',
    number: row.account_number ?? '',
    holder: row.account_holder ?? '',
    qrisUrl: typeof qris === 'string' && /^(https:\/\/|data:image\/)/.test(qris) ? qris : null,
  };
}
