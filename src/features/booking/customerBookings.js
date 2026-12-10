import { MONTH_SHORT, WEEKDAY_SHORT, formatLongDate, parseISODate } from './schedule';

/**
 * Model status dan data contoh pesanan milik pelanggan demo.
 * Status: menunggu_bayar → dibayar → berjalan → selesai, atau kedaluwarsa/dibatalkan/dikembalikan.
 * `history` diurutkan dari yang paling lama.
 */

export const BOOKING_STATUS = {
  menunggu_bayar: { label: 'Menunggu pembayaran', tone: 'warning', tab: 'menunggu_bayar' },
  dibayar: { label: 'Dibayar, menunggu jadwal', tone: 'info', tab: 'dibayar' },
  berjalan: { label: 'Sedang dikerjakan', tone: 'teal', tab: 'berjalan' },
  selesai: { label: 'Selesai', tone: 'success', tab: 'selesai' },
  kedaluwarsa: { label: 'Pembayaran kedaluwarsa', tone: 'neutral', tab: 'batal' },
  dibatalkan: { label: 'Dibatalkan', tone: 'neutral', tab: 'batal' },
  dikembalikan: { label: 'Dana dikembalikan', tone: 'neutral', tab: 'batal' },
};

// Alias non-enumerable untuk kunci lama agar halaman di luar cakupan (AboutPage → StatusBadge)
// tidak melempar TypeError sebelum diperbarui di tugas berikutnya; Object.keys tetap 7 kunci baru.
Object.defineProperties(BOOKING_STATUS, {
  menunggu: { value: BOOKING_STATUS.menunggu_bayar, enumerable: false },
  diterima: { value: BOOKING_STATUS.dibayar, enumerable: false },
  ditolak: { value: BOOKING_STATUS.dibatalkan, enumerable: false },
});

export const PAYMENT_FAILED_REASON = 'Pembayaran gagal.';

/** Apakah pesanan kedaluwarsa karena pembayaran gagal (bukan lewat batas waktu). */
export const isPaymentFailed = (statusKey, reason) =>
  statusKey === 'kedaluwarsa' && reason === PAYMENT_FAILED_REASON;

/** Label status yang mempertimbangkan kondisi penyedia sudah selesai atau pembayaran gagal. */
export function statusLabel(booking) {
  if (booking?.status === 'berjalan' && booking?.providerDoneAt) {
    return 'Menunggu konfirmasimu';
  }
  if (isPaymentFailed(booking?.status, booking?.expiredReason)) {
    return 'Pembayaran gagal';
  }
  return BOOKING_STATUS[booking?.status]?.label ?? booking?.status;
}

export const BOOKING_TABS = [
  { value: 'semua', label: 'Semua' },
  { value: 'menunggu_bayar', label: 'Menunggu pembayaran' },
  { value: 'dibayar', label: 'Dibayar' },
  { value: 'berjalan', label: 'Berjalan' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'batal', label: 'Dibatalkan/Kedaluwarsa' },
];

export const RATING_LABELS = ['Sangat Buruk', 'Buruk', 'Cukup', 'Baik', 'Sangat Baik'];

export const REVIEW_MAX = 500;
export const CANCEL_REASON_MAX = 200;

/** Status yang masih boleh dibatalkan pelanggan. */
export const CANCELLABLE = ['menunggu_bayar', 'dibayar'];

/** Alamat penyedia hanya terbuka selama pesanan aktif (komunikasi lewat chat). */
export const CONTACT_VISIBLE = ['dibayar', 'berjalan'];

export const SAMPLE_BOOKINGS = [
  {
    code: 'BK-0012',
    providerId: 'rizki-maulana',
    service: 'Layanan Kebersihan Rumah',
    status: 'menunggu_bayar',
    mode: 'Penyedia datang ke lokasi Anda',
    date: '2026-10-27',
    start: 9,
    hours: 2,
    unitPrice: 50000,
    unit: 'jam',
    quantity: 2,
    price: { total: 100000 },
    payDueAt: '2028-10-27T02:00:00.000Z',
    allowedActions: ['pay', 'cancel'],
    note: 'Fokus bersihkan dapur dan kamar mandi.',
    unread: false,
    history: [{ status: 'menunggu_bayar', by: 'Anda', at: '2026-10-22T19:10' }],
  },
  {
    code: 'BK-0011',
    providerId: 'deni-setiawan',
    service: 'Servis Elektronik',
    status: 'dibayar',
    mode: 'Penyedia datang ke lokasi Anda',
    date: '2026-10-24',
    start: 10,
    hours: 2,
    unitPrice: 60000,
    unit: 'jam',
    quantity: 2,
    price: { total: 120000 },
    paidAt: '2026-10-22T09:05:00.000Z',
    allowedActions: ['cancel'],
    note: 'Kipas angin berdiri tidak mau berputar dan berbunyi mendengung.',
    contact: {
      address: 'Jl. Cikutra No. 112, Cibeunying Kidul, Kota Bandung, Jawa Barat 40124',
    },
    unread: true,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-10-22T14:30' },
      { status: 'dibayar', by: 'Sistem', at: '2026-10-22T16:05' },
    ],
  },
  {
    code: 'BK-0010',
    providerId: 'agus-setiawan',
    service: 'Desain Grafis',
    status: 'berjalan',
    mode: 'Dikerjakan jarak jauh, hasil dikirim lewat chat',
    date: '2026-10-23',
    start: 9,
    hours: 2,
    unitPrice: 100000,
    unit: 'desain',
    quantity: 1,
    price: { total: 100000 },
    paidAt: '2026-10-20T06:15:00.000Z',
    allowedActions: [],
    note: 'Logo untuk usaha kue rumahan, warna hijau toska.',
    contact: {
      address: 'Jl. Dipatiukur No. 35, Coblong, Kota Bandung, Jawa Barat 40132',
    },
    unread: true,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-10-20T10:00' },
      { status: 'dibayar', by: 'Sistem', at: '2026-10-20T13:15' },
      { status: 'berjalan', by: 'Penyedia', at: '2026-10-23T09:05' },
    ],
  },
  {
    code: 'BK-0009',
    providerId: 'siti-nurjanah',
    service: 'Jahit & Permak Pakaian',
    status: 'selesai',
    mode: 'Anda datang ke lokasi penyedia',
    date: '2026-10-19',
    start: 10,
    hours: 1,
    unitPrice: 35000,
    unit: 'potong',
    quantity: 3,
    price: { total: 105000 },
    paidAt: '2026-10-17T02:02:00.000Z',
    completedAt: '2026-10-19T04:40:00.000Z',
    allowedActions: ['review'],
    note: 'Permak 3 celana panjang, dipotong 4 cm.',
    reviewed: false,
    unread: false,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-10-17T08:20' },
      { status: 'dibayar', by: 'Sistem', at: '2026-10-17T09:02' },
      { status: 'berjalan', by: 'Penyedia', at: '2026-10-19T10:05' },
      { status: 'selesai', by: 'Anda', at: '2026-10-19T11:40' },
    ],
  },
  {
    code: 'BK-0008',
    providerId: 'lina-kurnia',
    service: 'Kue & Kuliner Rumahan',
    status: 'dibatalkan',
    mode: 'Penyedia mengantar ke lokasi Anda',
    date: '2026-10-16',
    start: 15,
    hours: 1,
    unitPrice: 25000,
    unit: 'pesanan',
    quantity: 4,
    price: { total: 100000 },
    allowedActions: [],
    note: 'Snack box untuk arisan.',
    cancelReason: 'Acara arisan diundur ke bulan depan.',
    unread: false,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-10-12T09:30' },
      { status: 'dibayar', by: 'Sistem', at: '2026-10-12T11:00' },
      { status: 'dibatalkan', by: 'Anda', at: '2026-10-14T18:45' },
    ],
  },
  {
    code: 'BK-0007',
    providerId: 'rizki-maulana',
    service: 'Layanan Kebersihan Rumah',
    status: 'selesai',
    mode: 'Penyedia datang ke lokasi Anda',
    date: '2026-10-12',
    start: 8,
    hours: 3,
    unitPrice: 50000,
    unit: 'jam',
    quantity: 3,
    price: { total: 150000 },
    allowedActions: [],
    note: '',
    reviewed: true,
    unread: false,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-10-09T20:00' },
      { status: 'dibayar', by: 'Sistem', at: '2026-10-10T07:30' },
      { status: 'berjalan', by: 'Penyedia', at: '2026-10-12T08:02' },
      { status: 'selesai', by: 'Anda', at: '2026-10-12T11:10' },
    ],
  },
  {
    code: 'BK-0006',
    providerId: 'deni-setiawan',
    service: 'Servis Elektronik',
    status: 'selesai',
    mode: 'Penyedia datang ke lokasi Anda',
    date: '2026-09-29',
    start: 13,
    hours: 1,
    unitPrice: 75000,
    unit: 'servis',
    quantity: 1,
    price: { total: 75000 },
    allowedActions: [],
    note: 'Rice cooker tidak panas.',
    reviewed: true,
    unread: false,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-09-27T16:20' },
      { status: 'dibayar', by: 'Sistem', at: '2026-09-27T17:00' },
      { status: 'berjalan', by: 'Penyedia', at: '2026-09-29T13:05' },
      { status: 'selesai', by: 'Anda', at: '2026-09-29T14:00' },
    ],
  },
  {
    code: 'BK-0005',
    providerId: 'fahri-hidayat',
    service: 'Terapi Pijat',
    status: 'kedaluwarsa',
    mode: 'Penyedia datang ke lokasi Anda',
    date: '2026-09-21',
    start: 16,
    hours: 1,
    unitPrice: 60000,
    unit: 'jam',
    quantity: 1,
    price: { total: 60000 },
    allowedActions: [],
    note: '',
    expiredReason: 'Batas waktu pembayaran sudah lewat.',
    unread: false,
    history: [
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-09-19T12:00' },
      { status: 'kedaluwarsa', by: 'Sistem', at: '2026-09-19T12:30' },
    ],
  },
];

export const bookingTotal = (booking) =>
  booking.price?.total ??
  booking.finalTotal ??
  booking.estimatedTotal ??
  booking.unitPrice * booking.quantity;

/** Pesanan selesai terakhir per penyedia (untuk "Pesan Lagi"). */
export function lastCompletedPerProvider(bookings) {
  const seen = new Set();
  return bookings
    .filter((b) => b.status === 'selesai')
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((b) => (seen.has(b.providerId) ? false : seen.add(b.providerId)));
}

/** Pesanan yang sedang aktif untuk kartu "Pesanan Aktif" di Beranda. */
export const findActiveBooking = (bookings) =>
  bookings.find((b) => b.status === 'dibayar' || b.status === 'berjalan');

export const findBooking = (bookings, code) =>
  bookings.find((b) => b.code.toLowerCase() === String(code).toLowerCase());

/** Pesanan selesai yang belum diulas (untuk "Beri Ulasan" di Beranda). */
export const findReviewable = (bookings) =>
  bookings.find((b) => b.status === 'selesai' && !b.reviewed);

const hourLabel = (hour) => `${String(hour).padStart(2, '0')}.00`;
const startLabel = (b) =>
  b.startTime && /^\d{2}:\d{2}/.test(b.startTime)
    ? b.startTime.slice(0, 5).replace(':', '.')
    : hourLabel(b.start);

/** "27 Okt 2026" */
export function formatDay(iso) {
  const date = parseISODate(iso.slice(0, 10));
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

/** "Sel, 27 Okt 2026" */
const formatShortDay = (iso) => `${WEEKDAY_SHORT[parseISODate(iso).getDay()]}, ${formatDay(iso)}`;

/** "Sel, 27 Okt 2026 · 09.00 WIB" */
export const formatBookingDate = (b) => `${formatShortDay(b.date)} · ${startLabel(b)} WIB`;

/** "Sel, 27 Okt 2026 · 09.00–11.00" */
export const formatBookingRange = (b) =>
  `${formatShortDay(b.date)} · ${startLabel(b)}–${hourLabel(b.start + b.hours)}`;

/** "Senin, 19 Oktober 2026 · 10.00 WIB" */
export const formatBookingLong = (b) =>
  `${formatLongDate(parseISODate(b.date))} · ${startLabel(b)} WIB`;

/** "19 Okt 2026, 11.40 WIB" (dari stempel `YYYY-MM-DDTHH:mm`) */
export const formatStamp = (at) =>
  at ? `${formatDay(at)}, ${at.slice(11, 13)}.${at.slice(14, 16)} WIB` : '';

/** Kode pesanan berikutnya: BK-0012 → BK-0013. TODO(API): kode dibuat backend. */
export function nextBookingCode(bookings) {
  const max = Math.max(0, ...bookings.map((b) => Number(b.code.replace(/\D/g, '')) || 0));
  return `BK-${String(max + 1).padStart(4, '0')}`;
}
