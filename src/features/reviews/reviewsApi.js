import { api } from '@/lib/api/client';

/**
 * Memberikan ulasan dan rating untuk pesanan yang sudah berstatus 'completed' (R1).
 * Hanya dapat dipanggil satu kali oleh customer pemilik pesanan.
 *
 * @param {string} bookingId - UUID booking
 * @param {Object} payload
 * @param {number} payload.rating - Integer 1 hingga 5
 * @param {string} [payload.comment] - Komentar ulasan (opsional, maks. 500 karakter)
 */
export async function submitReview(bookingId, { rating, comment }) {
  const res = await api.post(`/bookings/${bookingId}/reviews`, {
    rating: Number(rating),
    comment: comment?.trim() || undefined,
  });
  return res?.data;
}

const toPage = (res) => ({
  items: Array.isArray(res?.data) ? res.data : [],
  page: Number(res?.meta?.page ?? 1),
  totalItems: Number(res?.meta?.total_items ?? 0),
  totalPages: Number(res?.meta?.total_pages ?? 1),
});

/** Ulasan publik penyedia, terbaru dulu (P4 `GET /providers/:id/reviews`). */
export async function listProviderReviews(providerId, { page = 1, limit = 6, signal } = {}) {
  return toPage(
    await api.get(
      `/providers/${encodeURIComponent(providerId)}/reviews?page=${page}&limit=${limit}`,
      { signal },
    ),
  );
}

/** Riwayat ulasan milik penyedia yang masuk, termasuk yang disembunyikan (P10). */
export async function listOwnReviews({ page = 1, limit = 10, signal } = {}) {
  return toPage(await api.get(`/provider/reviews?page=${page}&limit=${limit}`, { signal }));
}
