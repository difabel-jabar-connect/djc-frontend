import { PATHS } from '@/routes/paths';

export const SESSION_STORAGE_KEY = 'djc.session';

/**
 * Akun demo untuk mode development (backend auth belum tersedia).
 * Tidak dipakai di build production.
 */
export const DEMO_ACCOUNTS = {
  customer: {
    id: 'u-budi',
    name: 'Budi Santoso',
    email: 'budi.santoso@contoh.id',
    phone: '+62 812-3456-7890',
    role: 'customer',
    city: 'Bandung',
    // Alamat tersimpan (contoh). TODO(API): ambil dari profil pengguna.
    addresses: [
      {
        id: 'rumah',
        label: 'Rumah',
        primary: true,
        text: 'Jl. Cigadung Raya No. 12, Cibeunying Kaler, Bandung',
        lat: -6.874,
        lng: 107.634,
        distanceKm: 3,
      },
      {
        id: 'kantor',
        label: 'Kantor',
        text: 'Jl. Asia Afrika No. 88, Sumur Bandung, Bandung',
        lat: -6.9214,
        lng: 107.6097,
        distanceKm: 4,
      },
    ],
  },
  provider: { id: 'deni-setiawan', name: 'Deni Setiawan', role: 'provider', city: 'Bekasi' },
  admin: { id: 'u-andi', name: 'Andi Pratama', role: 'admin', city: 'Bandung' },
};

/**
 * Lengkapi profil sesi dari respons API (nama tampilan, nama depan, inisial).
 * Respons tanpa `role` dianggap bukan profil pengguna.
 */
export function toSessionUser(raw) {
  if (!raw?.role) return null;
  const name = String(raw.name || raw.email?.split('@')[0] || 'Pengguna').trim();
  const words = name.split(/\s+/);
  return {
    ...raw,
    name,
    firstName: words[0],
    initials: (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase(),
  };
}

/** Halaman awal setelah masuk, sesuai peran. */
export const homePathFor = (role) =>
  ({ provider: PATHS.providerDashboard, admin: PATHS.adminDashboard })[role] ?? PATHS.home;

/**
 * Apakah akun wajib mengganti kata sandi awal sebelum memakai aplikasi (QA-02 R-10)?
 * Akun `suspended` dikecualikan agar tidak terjebak di /ganti-kata-sandi (backend `PUT /me/password`
 * menolak akun suspended dengan 403 ACCOUNT_SUSPENDED).
 */
export const needsInitialPasswordChange = (user) =>
  Boolean(user?.must_change_password && user.status !== 'suspended');
