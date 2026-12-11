/**
 * Data contoh Pengaturan Admin (desain Pengaturan: Profil, Keamanan, Notifikasi,
 * Informasi Platform, Aturan Sistem). Ganti dengan API pengaturan setelah tersedia.
 */
import { PAYMENT_WINDOW_MINUTES } from '@/features/booking/payment';
import { formatRupiah } from '@/lib/format';
import { INVITE_HOURS } from './accountForm';

export const CONFIRM_HOURS = 24;
export const COMMISSION_PERCENT = 10;
export const PAYOUT_MIN = 50000;
export const PAYOUT_FEE = 2500;
export const HOLD_HOURS = 72;

export const AVATAR_COLOR_OPTIONS = [
  // Palet A: semua pilihan dari keluarga warna merek (navy, biru, slate, hijau, amber).
  { value: '#0b3c6e', label: 'Navy' },
  { value: '#1d5a9e', label: 'Biru' },
  { value: '#3d5a80', label: 'Biru baja' },
  { value: '#26324a', label: 'Slate' },
  { value: '#1e6b3a', label: 'Hijau' },
  { value: '#92400e', label: 'Amber' },
];

/** Sesi masuk akun admin. `current` = perangkat yang sedang dipakai. */
export const SAMPLE_SESSIONS = [
  {
    id: 's-chrome',
    device: 'Chrome · Windows 11',
    type: 'laptop',
    city: 'Kota Bandung',
    lastActiveAt: null,
    current: true,
  },
  {
    id: 's-iphone',
    device: 'Safari · iPhone',
    type: 'phone',
    city: 'Kota Bandung',
    lastActiveAt: '2026-10-27T21:14:00+07:00',
  },
  {
    id: 's-edge',
    device: 'Edge · Windows 10',
    type: 'laptop',
    city: 'Kota Cimahi',
    lastActiveAt: '2026-10-24T09:02:00+07:00',
  },
];

/** Preferensi notifikasi. `app: null` = hanya tersedia lewat email. */
export const SAMPLE_NOTIFICATION_PREFS = [
  {
    id: 'verifikasi',
    label: 'Penyedia baru menunggu verifikasi',
    description: 'Saat ada pendaftaran mitra baru.',
    app: true,
    email: true,
  },
  {
    id: 'ulasan',
    label: 'Ulasan dilaporkan',
    description: 'Saat penyedia melaporkan ulasan.',
    app: true,
    email: true,
  },
  {
    id: 'pesanan',
    label: 'Pencairan dana gagal atau macet',
    description: 'Saat transfer ke rekening penyedia gagal atau tertahan lebih dari 24 jam.',
    app: true,
    email: false,
  },
  {
    id: 'akun',
    label: 'Akun baru dibuat oleh pengelola lain',
    description: 'Termasuk akun Pengelola dan Pengguna.',
    app: true,
    email: false,
  },
  {
    id: 'ringkasan',
    label: 'Ringkasan harian aktivitas platform',
    description: 'Dikirim setiap hari pukul 07.00 WIB.',
    app: null,
    email: true,
  },
];

export const TAGLINE_MAX = 80;
export const PLATFORM_DESCRIPTION_MAX = 300;
export const ADDRESS_MAX = 200;

export const SAMPLE_PLATFORM_INFO = {
  name: 'Difabel Jabar Connect',
  tagline: 'Talenta Difabel, untuk Jawa Barat yang Lebih Inklusif',
  description:
    'Layanan on-demand berbasis peta yang menghubungkan masyarakat dengan penyedia layanan alumni difabel UPTD PPSGHD Jawa Barat.',
  email: 'bantuan@difabeljabar.id',
  phone: '81122334455',
  hours: 'Senin–Jumat, 08.00–15.00 WIB',
  address: 'Jl. Pagarsih No. 8, Cibadak, Astanaanyar, Kota Bandung, Jawa Barat 40241',
  partners: [
    {
      id: 'p-alumni',
      name: 'Alumni PPSGHD',
      description: 'Penyedia layanan, lulusan pelatihan keterampilan UPTD PPSGHD.',
      icon: 'users',
    },
    {
      id: 'p-uptd',
      name: 'UPTD PPSGHD Jawa Barat',
      description: 'Pembina alumni dan pengelola platform.',
      icon: 'building',
    },
  ],
};

/** Label field Informasi Platform untuk ringkasan perubahan. */
export const PLATFORM_FIELDS = {
  name: { label: 'Nama Platform', section: 'Identitas Platform' },
  tagline: { label: 'Tagline', section: 'Identitas Platform' },
  description: { label: 'Deskripsi singkat', section: 'Identitas Platform' },
  email: { label: 'Email Bantuan', section: 'Kontak Bantuan' },
  phone: { label: 'Nomor WhatsApp Bantuan', section: 'Kontak Bantuan' },
  hours: { label: 'Jam Layanan', section: 'Kontak Bantuan' },
  address: { label: 'Alamat Kantor', section: 'Kontak Bantuan' },
  partners: { label: 'Mitra Kolaborasi', section: 'Mitra Kolaborasi' },
};

/** Aturan sistem (hanya baca) — mengikuti SRS. */
export const SYSTEM_RULES = [
  {
    icon: 'clock',
    label: 'Batas pembayaran',
    value: `${PAYMENT_WINDOW_MINUTES} menit`,
    note: 'Pesanan yang belum dibayar kedaluwarsa otomatis dan jadwalnya dilepas.',
  },
  {
    icon: 'clock',
    label: 'Konfirmasi pelanggan',
    value: `${CONFIRM_HOURS} jam`,
    note: 'Setelah penyedia menandai selesai. Bila tidak dikonfirmasi, pesanan selesai otomatis.',
  },
  {
    icon: 'phone',
    label: 'Kontak & alamat penyedia',
    value: 'Setelah dibayar',
    note: 'Terbuka setelah pembayaran diterima dan ditutup lagi setelah layanan selesai.',
  },
  {
    icon: 'review',
    label: 'Ulasan',
    value: '1 kali per pesanan',
    note: 'Hanya bisa ditulis setelah status Selesai.',
  },
  {
    icon: 'wallet',
    label: 'Pembayaran',
    value: 'Lewat platform',
    note: `Pelanggan membayar di muka. Komisi platform ${COMMISSION_PERCENT}%.`,
  },
  {
    icon: 'wallet',
    label: 'Pencairan dana',
    value: `Min. ${formatRupiah(PAYOUT_MIN)}`,
    note: `Dana bisa dicairkan ${HOLD_HOURS} jam setelah pesanan selesai. Biaya transfer ${formatRupiah(PAYOUT_FEE)}; pencairan otomatis tiap Senin 08.00 WIB.`,
  },
  {
    icon: 'mail',
    label: 'Masa berlaku undangan akun',
    value: `${INVITE_HOURS} jam`,
    note: 'Setelah itu undangan perlu dikirim ulang.',
  },
  {
    icon: 'map',
    label: 'Peta',
    value: 'OpenStreetMap',
    note: 'Titik tengah default: Kota Bandung.',
  },
];
