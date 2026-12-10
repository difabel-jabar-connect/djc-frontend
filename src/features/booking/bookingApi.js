import { api } from '@/lib/api/client';

/**
 * Membuat pesanan booking baru (B1) dengan status awal `pending_payment`.
 * Hanya dapat dipanggil oleh customer yang sudah terverifikasi/aktif.
 *
 * @param {Object} payload
 * @param {string} payload.service_id - UUID layanan
 * @param {string} payload.scheduled_date - Format 'YYYY-MM-DD'
 * @param {string} payload.start_time - Format 'HH:mm'
 * @param {'at_customer'|'at_provider'} payload.service_mode
 * @param {number} [payload.quantity=1] - Durasi/jumlah unit
 * @param {string} [payload.location_area] - Area layanan (wajib jika service_mode === 'at_customer')
 * @param {string} [payload.location_address] - Alamat lengkap (wajib jika service_mode === 'at_customer')
 * @param {number} [payload.location_lat]
 * @param {number} [payload.location_lng]
 * @param {string} [payload.customer_note]
 */
export async function createBooking(payload) {
  const res = await api.post('/bookings', payload);
  return res?.data;
}

/**
 * Meminta tautan halaman pembayaran untuk pesanan berstatus `pending_payment`.
 * Mengembalikan `{ pay_url, expires_at, booking }`.
 *
 * @param {string} id - UUID booking
 */
export async function payBooking(id) {
  const res = await api.post(`/bookings/${encodeURIComponent(id)}/pay`, {});
  return res?.data;
}

/**
 * Mengambil daftar pesanan milik pengguna yang sedang login (B2).
 * Untuk customer: pesanan miliknya.
 * Untuk provider: pesanan yang masuk.
 *
 * @param {Object} [filters]
 * @param {string} [filters.status] - Filter status ('pending_payment', 'paid', 'in_progress', 'completed', 'expired', 'cancelled', 'refunded')
 * @param {number} [filters.page]
 * @param {number} [filters.limit]
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function getBookings(filters = {}, { signal } = {}) {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'semua') {
    params.set('status', filters.status);
  }
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const query = params.toString();
  const path = query ? `/bookings?${query}` : '/bookings';
  const res = await api.get(path, { signal });
  return res?.data ?? [];
}

const MAX_BOOKING_PAGES = 4;
const BOOKINGS_PAGE_LIMIT = 50;

/**
 * Mengambil seluruh daftar pesanan pelanggan (maks. 4 halaman × 50 item) dari GET /bookings.
 */
export async function listCustomerBookings({ signal } = {}) {
  const items = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await api.get(`/bookings?page=${page}&limit=${BOOKINGS_PAGE_LIMIT}`, { signal });
    const batch = res?.data ?? [];
    items.push(...batch);
    totalPages = Number(res?.meta?.total_pages ?? 1);
    page += 1;
  } while (page <= Math.min(totalPages, MAX_BOOKING_PAGES));
  return items;
}

/**
 * Mengambil detail pesanan berdasarkan ID (B3).
 * Kontak & alamat lawan transaksi hanya dibuka jika status pesanan adalah `paid` atau `in_progress`.
 *
 * @param {string} id - UUID booking
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function getBookingDetail(id, { signal } = {}) {
  const res = await api.get(`/bookings/${encodeURIComponent(id)}`, { signal });
  return res?.data;
}

/**
 * Membatalkan pesanan.
 * Customer dapat membatalkan saat `pending_payment` atau `paid`.
 * Provider dapat membatalkan saat `paid` dengan alasan wajib (min. 10 karakter).
 *
 * @param {string} id - UUID booking
 * @param {string} [reason] - Alasan pembatalan
 */
export async function cancelBooking(id, reason) {
  const res = await api.post(`/bookings/${encodeURIComponent(id)}/cancel`, { reason });
  return res?.data;
}

/**
 * Customer mengonfirmasi layanan sudah selesai dikerjakan.
 * Mengubah status dari `in_progress` menjadi `completed`.
 *
 * @param {string} id - UUID booking
 */
export async function confirmBooking(id) {
  const res = await api.post(`/bookings/${encodeURIComponent(id)}/confirm`, {});
  return res?.data;
}

/**
 * Provider memulai pengerjaan pesanan.
 * Mengubah status dari `paid` menjadi `in_progress`.
 *
 * @param {string} id - UUID booking
 */
export async function startBooking(id) {
  const res = await api.post(`/bookings/${encodeURIComponent(id)}/start`, {});
  return res?.data;
}

/**
 * Provider menandai pengerjaan pesanan sudah selesai (menunggu konfirmasi customer).
 *
 * @param {string} id - UUID booking
 */
export async function finishBooking(id) {
  const res = await api.post(`/bookings/${encodeURIComponent(id)}/finish`, {});
  return res?.data;
}

/**
 * @deprecated Endpoint sudah dihapus backend; dihapus bersama dasbor penyedia (FE-PAY-2).
 */
export async function acceptBooking(id) {
  const res = await api.put(`/bookings/${id}/accept`);
  return res?.data;
}

/**
 * @deprecated Endpoint sudah dihapus backend; dihapus bersama dasbor penyedia (FE-PAY-2).
 */
export async function rejectBooking(id, reason) {
  const res = await api.put(`/bookings/${id}/reject`, { reason });
  return res?.data;
}

/**
 * @deprecated Endpoint sudah dihapus backend; dihapus bersama dasbor penyedia (FE-PAY-2).
 */
export async function completeBooking(id, data = {}) {
  const res = await api.put(`/bookings/${id}/complete`, data);
  return res?.data;
}
