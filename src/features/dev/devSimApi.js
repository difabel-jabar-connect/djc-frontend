import { api } from '@/lib/api/client';

const ACCOUNTS_KEY = 'djc:dev-sim:accounts';
const ADMIN_ID_KEY = 'djc:dev-sim:admin-id';

/** Simpan daftar akun terakhir ke localStorage agar tetap tersedia saat beralih ke non-admin. */
export function saveAccounts(accounts) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(Array.isArray(accounts) ? accounts : []));
  } catch {
    // Abaikan bila localStorage tidak tersedia (mode privat / diblokir).
  }
}

/** Muat daftar akun tersimpan dari localStorage. */
export function loadAccounts() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Simpan id admin terakhir yang membuka halaman simulasi. */
export function saveAdminId(adminId) {
  try {
    if (typeof localStorage === 'undefined' || !adminId) return;
    localStorage.setItem(ADMIN_ID_KEY, String(adminId));
  } catch {
    // Abaikan bila localStorage tidak tersedia.
  }
}

/** Muat id admin terakhir yang tersimpan di localStorage. */
export function loadAdminId() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(ADMIN_ID_KEY) || null;
  } catch {
    return null;
  }
}

/** POST /dev/sim/login-as — ganti sesi aktif tanpa kata sandi (khusus development). */
export async function loginAs(userId) {
  const res = await api.post('/dev/sim/login-as', { user_id: userId });
  return res?.data;
}

/** GET /dev/sim/state — muat status jam, mock, akun, antrean pembayaran, pencairan, OTP, dan job. */
export async function getSimState({ signal } = {}) {
  const res = await api.get('/dev/sim/state', { signal });
  const data = res?.data;
  if (Array.isArray(data?.accounts)) {
    saveAccounts(data.accounts);
  }
  return data;
}

/** POST /dev/sim/clock/advance — majukan jam aplikasi sebanyak `hours` jam (> 0, ≤ 2000, kelipatan 0,25). */
export async function advanceClock(hours) {
  const res = await api.post('/dev/sim/clock/advance', { hours });
  return res?.data;
}

/** POST /dev/sim/clock/reset — kembalikan jam aplikasi ke waktu nyata. */
export async function resetClock() {
  const res = await api.post('/dev/sim/clock/reset');
  return res?.data;
}

/** POST /dev/sim/jobs/:name/run — jalankan job otomatis secara manual. */
export async function runJob(name) {
  const res = await api.post(`/dev/sim/jobs/${encodeURIComponent(name)}/run`);
  return res?.data;
}

/** POST /dev/sim/bookings/:bookingId/pay — simulasi hasil webhook pembayaran untuk satu pesanan. */
export async function simulatePay(bookingId, { outcome, duplicate = false }) {
  const res = await api.post(`/dev/sim/bookings/${encodeURIComponent(bookingId)}/pay`, {
    outcome,
    duplicate: Boolean(duplicate),
  });
  return res?.data;
}

/** POST /dev/sim/payouts/next-outcome — atur hasil simulasi transfer pencairan berikutnya. */
export async function setNextTransferOutcome(outcome) {
  const res = await api.post('/dev/sim/payouts/next-outcome', { outcome });
  return res?.data;
}

/** POST /dev/sim/payouts/:payoutId/force — paksa hasil pencairan yang sedang berjalan. */
export async function forcePayout(payoutId, outcome) {
  const res = await api.post(`/dev/sim/payouts/${encodeURIComponent(payoutId)}/force`, {
    outcome,
  });
  return res?.data;
}

/** POST /dev/sim/bookings/:bookingId/refund-after-payout — refund pesanan selesai setelah dana cair. */
export async function refundAfterPayout(bookingId, reason) {
  const body = reason ? { reason } : {};
  const res = await api.post(
    `/dev/sim/bookings/${encodeURIComponent(bookingId)}/refund-after-payout`,
    body,
  );
  return res?.data;
}

/** POST /dev/sim/reset — hapus seluruh data transaksi lokal (memerlukan confirm: 'RESET'). */
export async function resetData(confirm = 'RESET') {
  const res = await api.post('/dev/sim/reset', { confirm });
  return res?.data;
}
