import { api } from '@/lib/api/client';

/** Daftar bank tujuan pencairan yang didukung backend. */
export const BANKS = [
  { code: 'BCA', name: 'BCA' },
  { code: 'BNI', name: 'BNI' },
  { code: 'BRI', name: 'BRI' },
  { code: 'MANDIRI', name: 'Bank Mandiri' },
  { code: 'BSI', name: 'Bank Syariah Indonesia' },
  { code: 'CIMB', name: 'CIMB Niaga' },
  { code: 'PERMATA', name: 'Bank Permata' },
  { code: 'BJB', name: 'Bank BJB' },
];

/** Buat kunci idempotensi baru (8–80 karakter `[A-Za-z0-9_-]`) untuk permintaan pencairan. */
export function newIdempotencyKey() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `payout-${globalThis.crypto.randomUUID()}`;
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 24; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `payout-${Date.now().toString(36)}-${suffix}`;
}

/** Ringkasan pendapatan penyedia (`GET /provider/earnings/summary`). */
export async function getEarningsSummary({ signal } = {}) {
  const res = await api.get('/provider/earnings/summary', { signal });
  return res?.data ?? null;
}

/** Riwayat transaksi pendapatan (`GET /provider/earnings/transactions`). */
export async function getEarningsTransactions({ type, status, page = 1, limit = 20, signal } = {}) {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (status) params.set('status', status);
  if (page) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));
  const query = params.toString();
  const path = query
    ? `/provider/earnings/transactions?${query}`
    : '/provider/earnings/transactions';
  const res = await api.get(path, { signal });
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    meta: res?.meta ?? { page, limit, total_items: 0, total_pages: 0 },
  };
}

/** Rincian pendapatan untuk satu pesanan (`GET /provider/earnings/bookings/:bookingId`). */
export async function getBookingEarning(bookingId, { signal } = {}) {
  const res = await api.get(`/provider/earnings/bookings/${encodeURIComponent(bookingId)}`, {
    signal,
  });
  return res?.data ?? null;
}

/** Daftar riwayat pencairan dana (`GET /provider/payouts`). */
export async function getPayouts({ page = 1, limit = 20, signal } = {}) {
  const params = new URLSearchParams();
  if (page) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));
  const query = params.toString();
  const path = query ? `/provider/payouts?${query}` : '/provider/payouts';
  const res = await api.get(path, { signal });
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    meta: res?.meta ?? { page, limit, total_items: 0, total_pages: 0 },
  };
}

/** Ajukan pencairan dana manual (`POST /provider/payouts`) dengan header `Idempotency-Key`. */
export async function requestPayout({ amount, idempotencyKey }) {
  const body = amount !== undefined && amount !== null ? { amount } : {};
  const res = await api.post('/provider/payouts', body, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return res?.data ?? null;
}

/** Rekening aktif dan tertunda milik penyedia (`GET /provider/bank-account`). */
export async function getBankAccounts({ signal } = {}) {
  const res = await api.get('/provider/bank-account', { signal });
  return res?.data ?? { active: null, pending: null };
}

/** Simpan rekening baru/pengganti dan kirim OTP ke email (`POST /provider/bank-account`). */
export async function submitBankAccount(body) {
  const res = await api.post('/provider/bank-account', body);
  return res?.data ?? null;
}

/** Verifikasi kode OTP 6 digit untuk mengaktifkan rekening (`POST /provider/bank-account/verify-otp`). */
export async function verifyBankOtp(code) {
  const res = await api.post('/provider/bank-account/verify-otp', { code });
  return res?.data ?? null;
}
