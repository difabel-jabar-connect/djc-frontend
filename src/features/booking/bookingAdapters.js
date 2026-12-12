import { getCategory } from '@/features/search/catalog';
import { isBackendId } from '@/features/chat/chatSync';

/**
 * Adapter respons booking backend (`djc-backend` src/routes/bookings.js `toBooking`)
 * ke bentuk objek booking yang dipakai UI Pelanggan (`CustomerBookingsPage`,
 * `BookingDetailPage`, `PaymentStatusPage`, `CustomerHome`, `BookingChatPage`).
 */

export const STATUS_FROM_API = {
  pending_payment: 'menunggu_bayar',
  paid: 'dibayar',
  in_progress: 'berjalan',
  completed: 'selesai',
  expired: 'kedaluwarsa',
  cancelled: 'dibatalkan',
  refunded: 'dikembalikan',
};

/** Status lama yang masih mungkin muncul di riwayat pesanan terdahulu. */
const LEGACY_STATUS_FROM_API = {
  requested: 'menunggu_bayar',
  accepted: 'dibayar',
  rejected: 'dibatalkan',
};

const mapStatus = (raw, fallback = 'menunggu_bayar') =>
  STATUS_FROM_API[raw] ?? LEGACY_STATUS_FROM_API[raw] ?? fallback;

const MODE_LABEL = {
  at_customer: 'Penyedia datang ke lokasi Anda',
  at_provider: 'Anda datang ke lokasi penyedia',
};

const ACTOR_LABEL = {
  customer: 'Anda',
  provider: 'Penyedia',
  admin: 'Admin',
  system: 'Sistem',
};

const AVATAR_PALETTE = ['#0b3c6e', '#3b7dd8', '#1d4ed8', '#1e4f86', '#7c2d12', '#4c1d95'];

function avatarColorFor(id) {
  let hash = 0;
  for (const ch of String(id ?? '')) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function initialsOf(name) {
  return String(name ?? 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

/** "Kota Bandung" → "Bandung" agar konsisten dengan label kota di UI. */
function cityLabel(city) {
  return String(city ?? '')
    .replace(/^(Kota|Kabupaten|Kab\.)\s+/i, '')
    .trim();
}

/**
 * Stempel ISO UTC dari backend (`2026-10-22T07:30:00.000Z`) → `YYYY-MM-DDTHH:mm` WIB.
 * Jika sudah berupa stempel lokal (`YYYY-MM-DDTHH:mm`), dikembalikan apa adanya.
 */
export function toWibStamp(iso) {
  if (!iso) return '';
  const text = String(iso);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return text;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text.slice(0, 16);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export const isBackendBooking = (booking) => isBackendId(booking?.id);

/** Perkiraan waktu server saat ini (ms) berdasarkan selisih jam perangkat dan `server_now`. */
export function serverNowMs(booking, nowMs = Date.now()) {
  const offset = Number(booking?.clockOffsetMs);
  return nowMs + (Number.isFinite(offset) ? offset : 0);
}

/** Apakah pesanan masih bisa dibayar oleh pelanggan saat `nowMs`? */
export function isPayable(booking, nowMs = Date.now()) {
  if (!booking?.allowedActions?.includes('pay') || !booking.payDueAt) return false;
  const dueMs = new Date(booking.payDueAt).getTime();
  return !Number.isNaN(dueMs) && dueMs > serverNowMs(booking, nowMs);
}

/**
 * Mengubah satu objek booking dari `GET /bookings`, `GET /bookings/:id`, atau
 * aksi status menjadi model tampilan pelanggan.
 */
export function fromApiBooking(row, nowMs = Date.now()) {
  const serverNow = row.server_now ?? null;
  const parsedServerNow = serverNow ? Date.parse(serverNow) : Number.NaN;
  const clockOffsetMs = Number.isFinite(parsedServerNow) ? parsedServerNow - nowMs : 0;
  const status = mapStatus(row.status, 'menunggu_bayar');
  const hourly = row.pricing_type_snapshot === 'hourly';
  const startTime = String(row.start_time ?? '09:00').slice(0, 5);
  const start = Number(startTime.slice(0, 2)) || 9;
  const quantity = Number(row.quantity) || 1;
  const unitPrice = Number(row.unit_price_snapshot) || 0;
  const estimatedTotal =
    row.estimated_total != null ? Number(row.estimated_total) : Math.round(unitPrice * quantity);
  const finalTotal = row.final_total != null ? Number(row.final_total) : null;

  const providerName = row.provider?.display_name || 'Penyedia layanan';
  const category = row.service?.category;
  const categorySlug = category?.slug ?? '';
  const categoryLabel = category?.name ?? getCategory(categorySlug)?.label ?? 'Layanan';

  // Privasi kontak (BE-07 / NFR-SEC-03): backend hanya mengirim phone / address_detail
  // saat status `paid` atau `in_progress`. Selain itu keduanya bernilai null.
  const phone = row.provider?.phone ?? null;
  const address = row.provider?.address_detail ?? null;
  const contact = phone || address ? { phone, address } : null;

  const createdAtWib = toWibStamp(row.created_at);
  const history =
    Array.isArray(row.history) && row.history.length
      ? row.history.map((entry) => ({
          status: mapStatus(entry.to_status, status),
          by: ACTOR_LABEL[entry.changed_by_role] ?? 'Sistem',
          at: toWibStamp(entry.created_at),
          reason: entry.reason ?? null,
        }))
      : [
          {
            status,
            by: row.cancelled_by ? (ACTOR_LABEL[row.cancelled_by] ?? 'Sistem') : 'Anda',
            at: createdAtWib,
            reason: row.status_reason ?? null,
          },
        ];

  return {
    id: row.id,
    code: row.code,
    status,
    providerId: row.provider?.id ?? '',
    provider: {
      id: row.provider?.id ?? '',
      name: providerName,
      initials: initialsOf(providerName),
      avatarColor: avatarColorFor(row.provider?.id ?? providerName),
      photoUrl: row.provider?.photo_url ?? null,
      photoAlt: row.provider?.photo_alt ?? null,
      city: cityLabel(row.provider?.city),
      district: row.provider?.district ?? null,
      rating: Number(row.provider?.rating_avg) || 0,
      reviewCount: Number(row.provider?.rating_count) || 0,
      category: categoryLabel,
      categorySlug,
    },
    service: row.service?.title ?? 'Layanan',
    mode: MODE_LABEL[row.service_mode] ?? 'Penyedia datang ke lokasi Anda',
    serviceMode: row.service_mode ?? 'at_customer',
    date: String(row.scheduled_date ?? '').slice(0, 10),
    start,
    startTime,
    hours: hourly ? quantity : 1,
    unitPrice,
    unit: hourly ? 'jam' : 'layanan',
    quantity,
    estimatedTotal,
    finalTotal,
    price: { total: Number(row.price?.total ?? row.estimated_total ?? 0) },
    payDueAt: row.payment?.due_at ?? null,
    payUrl: row.payment?.pay_url ?? null,
    paidAt: row.payment?.paid_at ?? null,
    refundedAt: row.payment?.refunded_at ?? null,
    serverNow,
    clockOffsetMs,
    providerDoneAt: row.provider_done_at ?? null,
    confirmDueAt: row.confirm_due_at ?? null,
    completedAt: row.completed_at ?? null,
    allowedActions: Array.isArray(row.allowed_actions) ? row.allowed_actions : [],
    serviceLocation: {
      area: row.location?.area ?? null,
      address: row.location?.address ?? null,
    },
    note: row.customer_note ?? '',
    contact,
    reviewed: status === 'selesai' ? !row.can_review : false,
    canReview: Boolean(row.can_review),
    cancelReason:
      status === 'dibatalkan' || status === 'dikembalikan'
        ? (row.status_reason ?? undefined)
        : undefined,
    expiredReason: status === 'kedaluwarsa' ? (row.status_reason ?? undefined) : undefined,
    cancelledBy: row.cancelled_by ?? null,
    unread: false,
    hasFullHistory: Array.isArray(row.history) && row.history.length > 0,
    history,
  };
}
