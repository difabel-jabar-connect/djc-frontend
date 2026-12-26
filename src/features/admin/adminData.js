/**
 * Data contoh area Admin (desain HTML Admin: Dashboard, Verifikasi, Kelola User,
 * Kategori, Moderasi Ulasan, Monitoring Pesanan, Audit Log).
 * Semua waktu ISO dengan zona WIB (+07:00). Ganti dengan API admin setelah tersedia.
 */

export const ADMIN_ME = {
  id: 'u-andi',
  name: 'Andi Pratama',
  initials: 'AP',
  color: '#0b3c6e',
  roleLabel: 'Admin UPTD PPSGHD',
};

/* ———————————————————————— Statistik platform ———————————————————————— */

/** Angka agregat seluruh platform (bukan hanya data contoh di tabel). */
export const PLATFORM_STATS = {
  providers: { value: 124, trend: '+8%' },
  users: { value: 2346, trend: '+12%' },
  ordersThisMonth: { value: 192, trend: '+24%' },
};

/** Pesanan harian 28 Sep – 27 Okt 2026. */
export const ORDER_TREND = {
  end: '2026-10-27T12:00:00+07:00',
  values: [
    4, 6, 5, 7, 6, 8, 5, 7, 9, 6, 8, 7, 5, 6, 8, 9, 7, 6, 8, 10, 7, 6, 5, 7, 8, 6, 7, 9, 8, 7,
  ],
  completed: { value: 160, trend: '+18%' },
  cancelled: 4,
};

/* ———————————————————————— Kategori ———————————————————————— */

/** Ikon yang bisa dipilih untuk kategori (kunci → label untuk pembaca layar). */
export const CATEGORY_ICON_LABELS = {
  sparkle: 'Kilau',
  wrench: 'Kunci pas',
  scissors: 'Gunting',
  food: 'Sendok garpu',
  palette: 'Palet',
  hand: 'Tangan',
  gift: 'Hadiah',
  home: 'Rumah',
  briefcase: 'Tas kerja',
  calendar: 'Kalender',
  heart: 'Hati',
  tag: 'Label',
};

export const SAMPLE_CATEGORIES = [
  {
    id: 'kebersihan',
    name: 'Kebersihan',
    icon: 'sparkle',
    description: 'Bersih-bersih rumah, kantor, dan kos.',
    services: 18,
    active: true,
    updatedAt: '2026-10-20T10:00:00+07:00',
  },
  {
    id: 'servis-elektronik',
    name: 'Servis Elektronik',
    icon: 'wrench',
    description: 'Perbaikan kipas, rice cooker, TV, dan lainnya.',
    services: 22,
    active: true,
    updatedAt: '2026-10-22T09:18:00+07:00',
  },
  {
    id: 'jahit',
    name: 'Jahit & Permak',
    icon: 'scissors',
    description: 'Permak, jahit custom, dan busana muslim.',
    services: 15,
    active: true,
    updatedAt: '2026-10-15T14:00:00+07:00',
  },
  {
    id: 'kuliner',
    name: 'Kue & Kuliner',
    icon: 'food',
    description: 'Kue rumahan, katering kecil, dan camilan.',
    services: 20,
    active: true,
    updatedAt: '2026-10-12T08:30:00+07:00',
  },
  {
    id: 'desain',
    name: 'Desain Grafis',
    icon: 'palette',
    description: 'Logo, poster, dan materi promosi.',
    services: 12,
    active: true,
    updatedAt: '2026-10-10T11:00:00+07:00',
  },
  {
    id: 'terapi',
    name: 'Terapi Pijat',
    icon: 'hand',
    description: 'Pijat refleksi dan relaksasi.',
    services: 9,
    active: true,
    updatedAt: '2026-10-02T13:20:00+07:00',
  },
  {
    id: 'kerajinan',
    name: 'Kerajinan',
    icon: 'gift',
    description: 'Anyaman, rajutan, dan suvenir handmade.',
    services: 0,
    active: false,
    updatedAt: '2026-10-26T11:05:00+07:00',
  },
];

/* ———————————————————————— Verifikasi penyedia ———————————————————————— */

export const CHECKLIST_ITEMS = [
  { key: 'portfolio', label: 'Foto hasil kerja (portofolio)' },
  { key: 'data', label: 'Data diri lengkap' },
  { key: 'alumni', label: 'Bukti alumni PPSGHD terunggah' },
  { key: 'service', label: 'Minimal 1 layanan dengan harga' },
  { key: 'location', label: 'Titik lokasi ditentukan' },
  { key: 'schedule', label: 'Jadwal ketersediaan diisi' },
];

/** Jumlah item kelengkapan yang terpenuhi. */
export const completeness = (item) => Object.values(item.checklist).filter(Boolean).length;

/**
 * Syarat wajib verifikasi di backend (AD3) yang belum dipenuhi penyedia: alamat + titik peta
 * dan NIK. Data demo lokal (`hasNik` tidak ada) tidak punya syarat ini.
 */
export function verificationBlockers(item) {
  if (item?.hasNik === undefined) return [];
  return [!item.hasNik && 'NIK', !item.checklist.location && 'alamat & titik lokasi peta'].filter(
    Boolean,
  );
}

const checklist = (...missing) =>
  Object.fromEntries(CHECKLIST_ITEMS.map(({ key }) => [key, !missing.includes(key)]));

export const VERIFICATION_STATUS = {
  menunggu: { label: 'Menunggu Verifikasi', short: 'Menunggu', tone: 'warning' },
  disetujui: { label: 'Disetujui', short: 'Disetujui', tone: 'success' },
  ditolak: { label: 'Ditolak', short: 'Ditolak', tone: 'danger' },
  perbaikan: { label: 'Perlu Perbaikan Data', short: 'Perlu Perbaikan', tone: 'orange' },
};

/** Alasan cepat saat menolak pendaftaran. */
export const REJECT_QUICK_REASONS = [
  'Data tidak lengkap',
  'Bukti alumni tidak valid',
  'Lokasi tidak sesuai',
];

const provider = (data) => ({
  workDays: [1, 2, 3, 4, 5, 6],
  hours: '08.00 – 16.00 WIB',
  status: 'menunggu',
  decision: null,
  ...data,
});

export const SAMPLE_VERIFICATIONS = [
  provider({
    id: 'v-rudi',
    name: 'Rudi Hartono',
    initials: 'RH',
    color: '#3d5a80',
    category: 'servis-elektronik',
    city: 'Cimahi',
    registeredAt: '2026-10-18T08:10:00+07:00',
    email: 'rudi.hartono@email.com',
    phone: '+62 812-7788-1020',
    alumni: {
      file: 'Sertifikat alumni PPSGHD.pdf',
      detail: 'Angkatan 2021 · Program Elektronika · 388 KB',
    },
    services: [
      { name: 'Servis Kipas Angin', price: 'Rp40.000 / unit' },
      { name: 'Servis Rice Cooker', price: 'Rp50.000 / unit' },
    ],
    address: 'Jl. Kolonel Masturi No. 21, Cimahi Utara, Kota Cimahi, Jawa Barat',
    description:
      'Melayani servis alat elektronik rumah tangga. Lulusan pelatihan elektronika UPTD PPSGHD 2021.',
    checklist: checklist(),
  }),
  provider({
    id: 'v-nur',
    name: 'Nur Aisyah',
    initials: 'NA',
    color: '#3d5a80',
    category: 'jahit',
    city: 'Bandung',
    registeredAt: '2026-10-20T13:20:00+07:00',
    email: 'nur.aisyah@email.com',
    phone: '+62 857-2211-3344',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2022 · Program Menjahit · 412 KB',
    },
    services: [
      { name: 'Permak Pakaian', price: 'Rp25.000 / potong' },
      { name: 'Jahit Gamis', price: 'Rp120.000 / potong' },
    ],
    address: 'Jl. Sukaluyu No. 8, Cibeunying Kaler, Kota Bandung, Jawa Barat',
    workDays: [1, 2, 3, 4, 6],
    description:
      'Menerima permak dan jahit pakaian wanita. Lulusan pelatihan menjahit UPTD PPSGHD 2022, berpengalaman 3 tahun melayani tetangga sekitar.',
    checklist: checklist('portfolio'),
  }),
  provider({
    id: 'v-yusuf',
    name: 'Yusuf Ramadhan',
    initials: 'YR',
    color: '#0b3c6e',
    category: 'desain',
    city: 'Bogor',
    registeredAt: '2026-10-22T10:05:00+07:00',
    email: 'yusuf.ramadhan@email.com',
    phone: '+62 813-9090-1212',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2023 · Program Desain Grafis · 296 KB',
    },
    services: [
      { name: 'Desain Logo UMKM', price: 'Rp150.000 / paket' },
      { name: 'Desain Poster', price: 'Rp75.000 / desain' },
    ],
    address: 'Jl. Pajajaran No. 45, Bogor Tengah, Kota Bogor, Jawa Barat',
    workDays: [1, 2, 3, 4, 5],
    description: 'Membuat logo, poster, dan materi promosi untuk usaha kecil. Bekerja dari rumah.',
    checklist: checklist(),
  }),
  provider({
    id: 'v-dewi',
    name: 'Dewi Lestari',
    initials: 'DL',
    color: '#26324a',
    category: 'kuliner',
    city: 'Bekasi',
    registeredAt: '2026-10-24T09:30:00+07:00',
    email: 'dewi.lestari@email.com',
    phone: '+62 821-4455-6677',
    alumni: {
      file: 'Bukti alumni PPSGHD.jpg',
      detail: 'Angkatan 2020 · Program Tata Boga · 1,2 MB',
    },
    services: [{ name: 'Kue Kering Lebaran', price: 'Rp85.000 / toples' }],
    address: 'Jl. Kemakmuran No. 3, Bekasi Timur, Kota Bekasi, Jawa Barat',
    description: 'Membuat kue kering dan kue basah pesanan untuk acara keluarga.',
    checklist: checklist('portfolio', 'location'),
  }),
  provider({
    id: 'v-ahmad',
    name: 'Ahmad Fauzi',
    initials: 'AF',
    color: '#1d5a9e',
    category: 'terapi',
    city: 'Garut',
    registeredAt: '2026-10-25T14:00:00+07:00',
    email: 'ahmad.fauzi@email.com',
    phone: '+62 852-1010-2020',
    alumni: {
      file: 'Sertifikat alumni PPSGHD.pdf',
      detail: 'Angkatan 2019 · Program Pijat Refleksi · 350 KB',
    },
    services: [
      { name: 'Pijat Refleksi', price: 'Rp80.000 / sesi' },
      { name: 'Pijat Relaksasi', price: 'Rp100.000 / sesi' },
    ],
    address: 'Jl. Ciledug No. 17, Garut Kota, Kabupaten Garut, Jawa Barat',
    workDays: [1, 2, 3, 4, 5, 6, 0],
    hours: '09.00 – 20.00 WIB',
    description: 'Terapis pijat tunanetra bersertifikat, melayani panggilan ke rumah.',
    checklist: checklist(),
  }),
  provider({
    id: 'v-maya',
    name: 'Maya Sari',
    initials: 'MS',
    color: '#b45309',
    category: 'kerajinan',
    city: 'Tasikmalaya',
    registeredAt: '2026-10-26T11:15:00+07:00',
    email: 'maya.sari@email.com',
    phone: '+62 878-3030-4040',
    alumni: { file: 'Bukti alumni PPSGHD.pdf', detail: 'Angkatan 2022 · Program Kriya · 240 KB' },
    services: [],
    address: 'Jl. Cikalang No. 11, Tawang, Kota Tasikmalaya, Jawa Barat',
    workDays: [],
    hours: 'Belum diisi',
    description: 'Membuat anyaman pandan dan suvenir handmade.',
    checklist: checklist('portfolio', 'service', 'schedule'),
  }),
  provider({
    id: 'v-fajar',
    name: 'Fajar Nugraha',
    initials: 'FN',
    color: '#0b3c6e',
    category: 'kebersihan',
    city: 'Cirebon',
    registeredAt: '2026-10-26T16:40:00+07:00',
    email: 'fajar.nugraha@email.com',
    phone: '+62 811-2244-6688',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2023 · Program Tata Graha · 310 KB',
    },
    services: [{ name: 'Bersih Rumah', price: 'Rp50.000 / jam' }],
    address: 'Jl. Kesambi No. 9, Kesambi, Kota Cirebon, Jawa Barat',
    workDays: [],
    hours: 'Belum diisi',
    description: 'Jasa bersih-bersih rumah dan kos, membawa peralatan sendiri.',
    checklist: checklist('schedule'),
  }),
  provider({
    id: 'v-hendra',
    name: 'Hendra Gunawan',
    initials: 'HG',
    color: '#26324a',
    category: 'servis-elektronik',
    city: 'Sukabumi',
    registeredAt: '2026-10-27T08:20:00+07:00',
    email: 'hendra.gunawan@email.com',
    phone: '+62 819-5566-7788',
    alumni: null,
    services: [],
    address: 'Belum ditentukan',
    description: 'Servis TV dan radio.',
    checklist: checklist('portfolio', 'alumni', 'service', 'location'),
  }),
  provider({
    id: 'v-wulan',
    name: 'Wulan Sari',
    initials: 'WS',
    color: '#3d5a80',
    category: 'jahit',
    city: 'Depok',
    registeredAt: '2026-10-27T13:05:00+07:00',
    email: 'wulan.sari@email.com',
    phone: '+62 856-7070-8080',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2021 · Program Menjahit · 380 KB',
    },
    services: [{ name: 'Jahit Seragam Sekolah', price: 'Rp90.000 / stel' }],
    address: 'Jl. Margonda Raya No. 120, Beji, Kota Depok, Jawa Barat',
    description: 'Menjahit seragam sekolah dan kantor dengan ukuran badan.',
    checklist: checklist(),
  }),
  provider({
    id: 'v-bayu',
    name: 'Bayu Pratama',
    initials: 'BP',
    color: '#1d5a9e',
    category: 'desain',
    city: 'Karawang',
    registeredAt: '2026-10-27T19:45:00+07:00',
    email: 'bayu.pratama@email.com',
    phone: '+62 822-9191-3030',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2024 · Program Desain Grafis · 205 KB',
    },
    services: [{ name: 'Desain Undangan Digital', price: 'Rp60.000 / desain' }],
    address: 'Jl. Tuparev No. 70, Karawang Barat, Kabupaten Karawang, Jawa Barat',
    description: 'Desain undangan digital, kartu nama, dan feed media sosial.',
    checklist: checklist('portfolio'),
  }),
  provider({
    id: 'v-yuni',
    name: 'Yuni Astuti',
    initials: 'YA',
    color: '#1d5a9e',
    category: 'kuliner',
    city: 'Bandung',
    registeredAt: '2026-10-21T10:00:00+07:00',
    email: 'yuni.astuti@email.com',
    phone: '+62 812-6060-7070',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2021 · Program Tata Boga · 330 KB',
    },
    services: [{ name: 'Nasi Kotak Acara', price: 'Rp25.000 / kotak' }],
    address: 'Jl. Antapani No. 5, Antapani, Kota Bandung, Jawa Barat',
    description: 'Katering kecil untuk arisan dan pengajian.',
    checklist: checklist(),
    status: 'disetujui',
    decision: {
      by: 'Andi Pratama',
      at: '2026-10-27T09:42:00+07:00',
      note: 'Data lengkap dan bukti alumni valid.',
    },
  }),
  provider({
    id: 'v-rahmat',
    name: 'Rahmat Hidayat',
    initials: 'RH',
    color: '#0b3c6e',
    category: 'kebersihan',
    city: 'Bekasi',
    registeredAt: '2026-10-10T09:00:00+07:00',
    email: 'rahmat.hidayat@email.com',
    phone: '+62 813-1414-1515',
    alumni: {
      file: 'Bukti alumni PPSGHD.pdf',
      detail: 'Angkatan 2020 · Program Tata Graha · 290 KB',
    },
    services: [{ name: 'Cuci Sofa', price: 'Rp120.000 / set' }],
    address: 'Jl. Juanda No. 12, Bekasi Timur, Kota Bekasi, Jawa Barat',
    description: 'Cuci sofa, kasur, dan karpet di tempat.',
    checklist: checklist(),
    status: 'disetujui',
    decision: { by: 'Rina Kartika', at: '2026-10-15T10:30:00+07:00', note: '' },
  }),
  provider({
    id: 'v-bambang',
    name: 'Bambang Irawan',
    initials: 'BI',
    color: '#26324a',
    category: 'servis-elektronik',
    city: 'Karawang',
    registeredAt: '2026-10-19T15:00:00+07:00',
    email: 'bambang.irawan@email.com',
    phone: '+62 815-8080-9090',
    alumni: { file: 'Bukti alumni.pdf', detail: 'Program tidak disebutkan · 120 KB' },
    services: [{ name: 'Servis AC', price: 'Rp150.000 / unit' }],
    address: 'Jl. Kertabumi No. 4, Karawang Barat, Kabupaten Karawang, Jawa Barat',
    description: 'Servis dan cuci AC.',
    checklist: checklist('portfolio'),
    status: 'ditolak',
    decision: {
      by: 'Andi Pratama',
      at: '2026-10-23T15:30:00+07:00',
      note: 'Bukti alumni tidak valid: nama berbeda dengan data PPSGHD.',
    },
  }),
];

/* ———————————————————————— Kelola User ———————————————————————— */

export const USER_ROLES = {
  pengguna: { label: 'Pengguna', tone: 'navy' },
  penyedia: { label: 'Penyedia', tone: 'teal' },
  pengelola: { label: 'Pengelola', tone: 'indigo' },
};

export const USER_STATUS = {
  aktif: { label: 'Aktif', tone: 'success' },
  menunggu: { label: 'Menunggu Aktivasi', tone: 'warning' },
  disuspensi: { label: 'Disuspensi', tone: 'danger' },
};

const user = (data) => ({ phone: '', position: '', suspension: null, invite: null, ...data });

export const SAMPLE_USERS = [
  user({
    id: 'u-andi',
    name: 'Andi Pratama',
    initials: 'AP',
    color: '#0b3c6e',
    email: 'andi.pratama@uptdppsghd.id',
    phone: '+62 813-2244-6677',
    role: 'pengelola',
    position: 'Koordinator Layanan Alumni',
    city: 'Bandung',
    region: 'Kota Bandung',
    status: 'aktif',
    joinedAt: '2026-01-12T08:00:00+07:00',
    lastActiveAt: null,
  }),
  user({
    id: 'u-rina-k',
    name: 'Rina Kartika',
    initials: 'RK',
    color: '#1d5a9e',
    email: 'rina.kartika@uptdppsghd.id',
    phone: '+62 812-9988-7766',
    role: 'pengelola',
    position: 'Staf Verifikasi Mitra',
    city: 'Bandung',
    status: 'aktif',
    joinedAt: '2026-01-12T08:30:00+07:00',
    lastActiveAt: '2026-10-27T17:30:00+07:00',
  }),
  user({
    id: 'u-budi',
    name: 'Budi Santoso',
    initials: 'BS',
    color: '#0b3c6e',
    email: 'budi.santoso@email.com',
    phone: '+62 812-3456-7890',
    role: 'pengguna',
    city: 'Bandung',
    status: 'aktif',
    joinedAt: '2026-03-03T10:00:00+07:00',
    lastActiveAt: '2026-10-27T08:15:00+07:00',
  }),
  user({
    id: 'deni-setiawan',
    name: 'Deni Setiawan',
    initials: 'DS',
    color: '#3d5a80',
    email: 'deni.setiawan@email.com',
    phone: '+62 813-2020-3030',
    role: 'penyedia',
    city: 'Bekasi',
    status: 'aktif',
    joinedAt: '2026-02-14T09:00:00+07:00',
    lastActiveAt: '2026-10-27T07:50:00+07:00',
  }),
  user({
    id: 'u-joko',
    name: 'Joko Susilo',
    initials: 'JS',
    color: '#26324a',
    email: 'joko.susilo@email.com',
    phone: '+62 857-1111-2222',
    role: 'pengguna',
    city: 'Depok',
    status: 'disuspensi',
    joinedAt: '2026-04-09T11:00:00+07:00',
    lastActiveAt: '2026-10-24T21:03:00+07:00',
    suspension: {
      reason: 'Spam pesanan fiktif: 6 pesanan dalam 2 hari tanpa konfirmasi.',
      by: 'Rina Kartika',
      at: '2026-10-25T14:05:00+07:00',
    },
  }),
  user({
    id: 'siti-nurjanah',
    name: 'Siti Nurjanah',
    initials: 'SN',
    color: '#1d5a9e',
    email: 'siti.nurjanah@email.com',
    phone: '+62 856-4040-5050',
    role: 'penyedia',
    city: 'Depok',
    status: 'aktif',
    joinedAt: '2026-01-20T13:00:00+07:00',
    lastActiveAt: '2026-10-26T19:20:00+07:00',
  }),
  user({
    id: 'lina-kurnia',
    name: 'Lina Kurnia',
    initials: 'LK',
    color: '#26324a',
    email: 'lina.kurnia@email.com',
    phone: '+62 878-1212-3434',
    role: 'penyedia',
    city: 'Cimahi',
    status: 'aktif',
    joinedAt: '2026-02-02T10:00:00+07:00',
    lastActiveAt: '2026-10-25T10:02:00+07:00',
  }),
  user({
    id: 'u-rina-a',
    name: 'Rina Agustina',
    initials: 'RA',
    color: '#3d5a80',
    email: 'rina.agustina@email.com',
    phone: '+62 821-7878-9090',
    role: 'pengguna',
    city: 'Bandung',
    status: 'aktif',
    joinedAt: '2026-05-18T15:00:00+07:00',
    lastActiveAt: '2026-10-22T16:40:00+07:00',
  }),
  user({
    id: 'tono-wibowo',
    name: 'Tono Wibowo',
    initials: 'TW',
    color: '#0b3c6e',
    email: 'tono.wibowo@email.com',
    phone: '+62 819-3434-5656',
    role: 'penyedia',
    city: 'Bogor',
    status: 'disuspensi',
    joinedAt: '2026-06-07T09:00:00+07:00',
    lastActiveAt: '2026-10-19T11:11:00+07:00',
    suspension: {
      reason: 'Laporan penipuan harga dari 3 pengguna berbeda.',
      by: 'Andi Pratama',
      at: '2026-10-19T13:00:00+07:00',
    },
  }),
  user({
    id: 'rizki-maulana',
    name: 'Rizki Maulana',
    initials: 'RM',
    color: '#0b3c6e',
    email: 'rizki.maulana@email.com',
    phone: '+62 812-5050-6060',
    role: 'penyedia',
    city: 'Bandung',
    status: 'aktif',
    joinedAt: '2026-01-15T09:00:00+07:00',
    lastActiveAt: '2026-10-27T12:10:00+07:00',
  }),
  user({
    id: 'agus-setiawan',
    name: 'Agus Setiawan',
    initials: 'AS',
    color: '#1d5a9e',
    email: 'agus.setiawan@email.com',
    phone: '+62 853-6767-8989',
    role: 'penyedia',
    city: 'Bandung',
    status: 'aktif',
    joinedAt: '2026-03-21T14:00:00+07:00',
    lastActiveAt: '2026-10-26T09:00:00+07:00',
  }),
  user({
    id: 'fahri-hidayat',
    name: 'Fahri Hidayat',
    initials: 'FH',
    color: '#3d5a80',
    email: 'fahri.hidayat@email.com',
    phone: '+62 858-2323-4545',
    role: 'penyedia',
    city: 'Sukabumi',
    status: 'aktif',
    joinedAt: '2026-04-02T10:00:00+07:00',
    lastActiveAt: '2026-10-20T15:45:00+07:00',
  }),
];

/* ———————————————————————— Moderasi ulasan ———————————————————————— */

export const REVIEW_STATUS = {
  dilaporkan: { label: 'Dilaporkan', tone: 'warning' },
  ditampilkan: { label: 'Ditampilkan', tone: 'success' },
  disembunyikan: { label: 'Disembunyikan', tone: 'neutral' },
};

export const SAMPLE_REVIEWS = [
  {
    id: 'r-0005',
    bookingCode: 'BK-0005',
    author: { name: 'Joko Susilo', initials: 'JS', color: '#26324a' },
    provider: 'Deni Setiawan',
    category: 'Servis Elektronik',
    rating: 1,
    text: 'Kerjanya lambat banget, dasar ****. Gak recommended sama sekali.',
    createdAt: '2026-10-24T20:11:00+07:00',
    status: 'dilaporkan',
    report: 'bahasa tidak pantas',
    moderation: null,
  },
  {
    id: 'r-0006',
    bookingCode: 'BK-0006',
    author: { name: 'Rina Agustina', initials: 'RA', color: '#3d5a80' },
    provider: 'Siti Nurjanah',
    category: 'Jahit & Permak',
    rating: 2,
    text: 'Jahitannya lumayan, tapi selesai sehari lebih lambat dari janji.',
    createdAt: '2026-10-11T18:40:00+07:00',
    status: 'dilaporkan',
    report: 'ulasan tidak sesuai pesanan',
    moderation: null,
  },
  {
    id: 'r-0009',
    bookingCode: 'BK-0009',
    author: { name: 'Budi Santoso', initials: 'BS', color: '#0b3c6e' },
    provider: 'Siti Nurjanah',
    category: 'Jahit & Permak',
    rating: 5,
    text: 'Permak celana rapi dan cepat, ukurannya pas. Terima kasih Bu Siti!',
    createdAt: '2026-10-20T09:15:00+07:00',
    status: 'ditampilkan',
    report: null,
    moderation: null,
  },
  {
    id: 'r-0003',
    bookingCode: 'BK-0003',
    author: { name: 'Dimas Prakoso', initials: 'DP', color: '#0b3c6e' },
    provider: 'Rizki Maulana',
    category: 'Kebersihan',
    rating: 2,
    text: 'Promo jasa kebersihan murah, hubungi 0812xxxx di luar aplikasi saja biar lebih hemat!',
    createdAt: '2026-10-22T09:40:00+07:00',
    status: 'disembunyikan',
    report: null,
    moderation: {
      by: 'Andi Pratama',
      at: '2026-10-24T10:12:00+07:00',
      reason: 'Berisi promosi dan nomor kontak di luar platform.',
    },
  },
  {
    id: 'r-0002',
    bookingCode: 'BK-0002',
    author: { name: 'Rina Agustina', initials: 'RA', color: '#3d5a80' },
    provider: 'Deni Setiawan',
    category: 'Servis Elektronik',
    rating: 4,
    text: 'Kipas angin sudah normal lagi, penjelasannya jelas. Datang tepat waktu.',
    createdAt: '2026-10-18T17:25:00+07:00',
    status: 'ditampilkan',
    report: null,
    moderation: null,
  },
  {
    id: 'r-0001',
    bookingCode: 'BK-0001',
    author: { name: 'Joko Susilo', initials: 'JS', color: '#26324a' },
    provider: 'Lina Kurnia',
    category: 'Kue & Kuliner',
    rating: 1,
    text: 'Kuenya keras, penjualnya **** dan ****!',
    createdAt: '2026-10-16T19:02:00+07:00',
    status: 'disembunyikan',
    report: 'bahasa tidak pantas',
    moderation: {
      by: 'Andi Pratama',
      at: '2026-10-26T16:20:00+07:00',
      reason: 'Ulasan mengandung kata kasar yang dilaporkan penyedia.',
    },
  },
  {
    id: 'r-0004',
    bookingCode: 'BK-0004',
    author: { name: 'Budi Santoso', initials: 'BS', color: '#0b3c6e' },
    provider: 'Siti Nurjanah',
    category: 'Jahit & Permak',
    rating: 5,
    text: 'Kemeja batik untuk kondangan pas sekali di badan. Bu Siti sabar saat fitting ulang dan hasilnya rapi.',
    createdAt: '2026-08-30T15:02:00+07:00',
    status: 'ditampilkan',
    report: null,
    moderation: null,
  },
];

/* ———————————————————————— Monitoring pesanan ———————————————————————— */

const MINUTE = 60 * 1000;
const shiftMinutes = (iso, minutes) =>
  new Date(new Date(iso).getTime() + minutes * MINUTE).toISOString();

const order = (data) => {
  const qty = data.qty ?? 2;
  const unitPrice = data.unitPrice ?? 50000;
  const total = unitPrice * qty;
  const commission = Math.round(total * 0.1);
  const net = total - commission;
  const isPaid = ['dibayar', 'berjalan', 'selesai', 'dikembalikan'].includes(data.status);
  return {
    hours: 2,
    unitPrice,
    unit: 'jam',
    qty,
    mode: 'Penyedia datang ke lokasi',
    total,
    price: { total, commission, net },
    payDueAt: shiftMinutes(data.createdAt, 30),
    paidAt: isPaid ? shiftMinutes(data.createdAt, 10) : null,
    refundedAt: data.status === 'dikembalikan' ? shiftMinutes(data.createdAt, 180) : null,
    ...data,
  };
};

export const SAMPLE_ORDERS = [
  order({
    code: 'BK-0014',
    customer: 'Rina Agustina',
    provider: 'Lina Kurnia',
    service: 'Kue Ulang Tahun',
    category: 'kuliner',
    city: 'Bandung',
    address: 'Rumah · Antapani, Bandung',
    start: '2026-10-29T10:00:00+07:00',
    hours: 1,
    unitPrice: 150000,
    unit: 'paket',
    qty: 1,
    mode: 'Diambil di lokasi penyedia',
    status: 'kedaluwarsa',
    createdAt: '2026-10-25T08:00:00+07:00',
  }),
  order({
    code: 'BK-0013',
    customer: 'Rina Agustina',
    provider: 'Rizki Maulana',
    service: 'Kebersihan Rumah',
    category: 'kebersihan',
    city: 'Bandung',
    address: 'Rumah · Antapani, Bandung',
    start: '2026-11-03T09:00:00+07:00',
    status: 'menunggu_bayar',
    createdAt: '2026-10-27T10:20:00+07:00',
  }),
  order({
    code: 'BK-0012',
    customer: 'Budi Santoso',
    provider: 'Rizki Maulana',
    service: 'Layanan Kebersihan Rumah',
    category: 'kebersihan',
    city: 'Bandung',
    address: 'Rumah · Cibeunying Kaler, Bandung',
    start: '2026-10-27T09:00:00+07:00',
    status: 'menunggu_bayar',
    createdAt: '2026-10-23T07:40:00+07:00',
  }),
  order({
    code: 'BK-0011',
    customer: 'Budi Santoso',
    provider: 'Deni Setiawan',
    service: 'Servis Elektronik',
    category: 'servis-elektronik',
    city: 'Bekasi',
    address: 'Rumah · Cibeunying Kaler, Bandung',
    start: '2026-10-24T10:00:00+07:00',
    hours: 1,
    unitPrice: 60000,
    unit: 'unit',
    qty: 1,
    status: 'dibayar',
    createdAt: '2026-10-22T09:10:00+07:00',
  }),
  order({
    code: 'BK-0010',
    customer: 'Budi Santoso',
    provider: 'Agus Setiawan',
    service: 'Desain Grafis',
    category: 'desain',
    city: 'Bandung',
    address: 'Daring · tanpa alamat',
    start: '2026-10-23T09:00:00+07:00',
    hours: 3,
    unitPrice: 150000,
    unit: 'paket',
    qty: 1,
    mode: 'Dikerjakan dari jarak jauh',
    status: 'berjalan',
    createdAt: '2026-10-20T14:00:00+07:00',
  }),
  order({
    code: 'BK-0009',
    customer: 'Budi Santoso',
    provider: 'Siti Nurjanah',
    service: 'Jahit & Permak',
    category: 'jahit',
    city: 'Depok',
    address: 'Lokasi penyedia · Beji, Depok',
    start: '2026-10-19T10:00:00+07:00',
    hours: 1,
    unitPrice: 25000,
    unit: 'potong',
    qty: 3,
    mode: 'Diantar ke lokasi penyedia',
    status: 'selesai',
    createdAt: '2026-10-17T08:30:00+07:00',
  }),
  order({
    code: 'BK-0008',
    customer: 'Budi Santoso',
    provider: 'Lina Kurnia',
    service: 'Kue & Kuliner',
    category: 'kuliner',
    city: 'Cimahi',
    address: 'Rumah · Cibeunying Kaler, Bandung',
    start: '2026-10-16T15:00:00+07:00',
    hours: 1,
    unitPrice: 85000,
    unit: 'toples',
    qty: 2,
    mode: 'Diantar ke lokasi pelanggan',
    status: 'dibatalkan',
    createdAt: '2026-10-14T11:00:00+07:00',
  }),
  order({
    code: 'BK-0007',
    customer: 'Budi Santoso',
    provider: 'Fahri Hidayat',
    service: 'Terapi Pijat',
    category: 'terapi',
    city: 'Sukabumi',
    address: 'Rumah · Cibeunying Kaler, Bandung',
    start: '2026-10-13T16:00:00+07:00',
    hours: 1,
    unitPrice: 100000,
    unit: 'sesi',
    qty: 1,
    status: 'dikembalikan',
    createdAt: '2026-10-12T09:00:00+07:00',
  }),
  order({
    code: 'BK-0006',
    customer: 'Rina Agustina',
    provider: 'Siti Nurjanah',
    service: 'Jahit & Permak',
    category: 'jahit',
    city: 'Depok',
    address: 'Lokasi penyedia · Beji, Depok',
    start: '2026-10-10T13:00:00+07:00',
    hours: 1,
    unitPrice: 120000,
    unit: 'potong',
    qty: 1,
    mode: 'Diantar ke lokasi penyedia',
    status: 'selesai',
    createdAt: '2026-10-07T10:00:00+07:00',
  }),
  order({
    code: 'BK-0005',
    customer: 'Joko Susilo',
    provider: 'Deni Setiawan',
    service: 'Servis Elektronik',
    category: 'servis-elektronik',
    city: 'Bekasi',
    address: 'Rumah · Beji, Depok',
    start: '2026-10-08T10:00:00+07:00',
    hours: 1,
    unitPrice: 60000,
    unit: 'unit',
    qty: 1,
    status: 'selesai',
    createdAt: '2026-10-06T16:00:00+07:00',
  }),
  order({
    code: 'BK-0003',
    customer: 'Dimas Prakoso',
    provider: 'Rizki Maulana',
    service: 'Kebersihan Rumah',
    category: 'kebersihan',
    city: 'Bandung',
    address: 'Kos · Coblong, Bandung',
    start: '2026-10-20T08:00:00+07:00',
    status: 'selesai',
    createdAt: '2026-10-18T19:00:00+07:00',
  }),
  order({
    code: 'BK-0002',
    customer: 'Rina Agustina',
    provider: 'Deni Setiawan',
    service: 'Servis Kipas Angin',
    category: 'servis-elektronik',
    city: 'Bekasi',
    address: 'Rumah · Antapani, Bandung',
    start: '2026-10-17T13:00:00+07:00',
    hours: 1,
    unitPrice: 40000,
    unit: 'unit',
    qty: 1,
    status: 'selesai',
    createdAt: '2026-10-15T07:30:00+07:00',
  }),
  order({
    code: 'BK-0001',
    customer: 'Joko Susilo',
    provider: 'Lina Kurnia',
    service: 'Kue & Kuliner',
    category: 'kuliner',
    city: 'Cimahi',
    address: 'Rumah · Beji, Depok',
    start: '2026-10-14T16:00:00+07:00',
    hours: 1,
    unitPrice: 85000,
    unit: 'toples',
    qty: 1,
    mode: 'Diantar ke lokasi pelanggan',
    status: 'selesai',
    createdAt: '2026-10-12T20:00:00+07:00',
  }),
  order({
    code: 'BK-0004',
    customer: 'Budi Santoso',
    provider: 'Siti Nurjanah',
    service: 'Jahit Custom',
    category: 'jahit',
    city: 'Depok',
    address: 'Lokasi penyedia · Beji, Depok',
    start: '2026-08-29T13:00:00+07:00',
    hours: 1,
    unitPrice: 180000,
    unit: 'potong',
    qty: 1,
    mode: 'Diantar ke lokasi penyedia',
    status: 'selesai',
    createdAt: '2026-08-25T10:00:00+07:00',
  }),
];

const HOUR = 60 * 60 * 1000;
const shift = (iso, hours) => new Date(new Date(iso).getTime() + hours * HOUR).toISOString();

/**
 * Riwayat status pesanan (terbaru di atas), disusun dari status saat ini.
 * TODO(API): ganti dengan riwayat status asli dari backend.
 */
export function orderHistory(item) {
  const events = [
    {
      label: 'Pesanan dibuat · Menunggu pembayaran',
      by: item.customer,
      at: item.createdAt,
      tone: 'warning',
    },
  ];
  const paid = {
    label: 'Pembayaran diterima',
    by: 'Sistem',
    at: item.paidAt ?? shiftMinutes(item.createdAt, 10),
    tone: 'info',
  };
  switch (item.status) {
    case 'menunggu_bayar':
      break;
    case 'dibayar':
      events.push(paid);
      break;
    case 'berjalan':
      events.push(paid, {
        label: 'Layanan dimulai',
        by: item.provider,
        at: item.start,
        tone: 'teal',
      });
      break;
    case 'selesai':
      events.push(
        paid,
        { label: 'Layanan dimulai', by: item.provider, at: item.start, tone: 'teal' },
        {
          label: 'Pesanan selesai',
          by: item.customer,
          at: shift(item.start, item.hours),
          tone: 'success',
        },
      );
      break;
    case 'kedaluwarsa':
      events.push({
        label: 'Pembayaran kedaluwarsa · batas waktu terlewat',
        by: 'Sistem',
        at: item.payDueAt ?? shiftMinutes(item.createdAt, 30),
        tone: 'neutral',
      });
      break;
    case 'dibatalkan':
      events.push({
        label: 'Dibatalkan pengguna',
        by: item.customer,
        at: shiftMinutes(item.createdAt, 15),
        tone: 'neutral',
      });
      break;
    case 'dikembalikan':
      events.push(paid, {
        label: 'Dana dikembalikan',
        by: 'Sistem',
        at: item.refundedAt ?? shift(item.createdAt, 3),
        tone: 'neutral',
      });
      break;
    default:
  }
  return events.reverse();
}

/* ———————————————————————— Audit log ———————————————————————— */

/** Jenis aksi yang dicatat: label badge, warna, dan kalimat aktivitas. */
export const AUDIT_ACTIONS = {
  setujui_penyedia: {
    label: 'Setujui Penyedia',
    tone: 'success',
    verb: 'menyetujui {t} sebagai penyedia',
  },
  tolak_penyedia: { label: 'Tolak Penyedia', tone: 'danger', verb: 'menolak pendaftaran {t}' },
  buat_akun: { label: 'Buat Akun', tone: 'teal', verb: 'membuat akun {t}' },
  kirim_undangan: {
    label: 'Kirim Ulang Undangan',
    tone: 'teal',
    verb: 'mengirim ulang undangan ke {t}',
  },
  suspensi_akun: { label: 'Suspensi Akun', tone: 'danger', verb: 'menyuspensi akun {t}' },
  aktifkan_akun: { label: 'Aktifkan Akun', tone: 'success', verb: 'mengaktifkan kembali akun {t}' },
  sembunyikan_ulasan: {
    label: 'Sembunyikan Ulasan',
    tone: 'neutral',
    verb: 'menyembunyikan ulasan pada {t}',
  },
  tampilkan_ulasan: {
    label: 'Tampilkan Ulasan',
    tone: 'success',
    verb: 'menampilkan lagi ulasan pada {t}',
  },
  abaikan_laporan: {
    label: 'Abaikan Laporan',
    tone: 'info',
    verb: 'mengabaikan laporan ulasan pada {t}',
  },
  lihat_nik: { label: 'Lihat NIK', tone: 'warning', verb: 'melihat NIK {t}' },
  lainnya: { label: 'Aksi Lain', tone: 'neutral', verb: 'melakukan aksi pada {t}' },
  tambah_kategori: { label: 'Tambah Kategori', tone: 'info', verb: 'menambah kategori {t}' },
  ubah_kategori: { label: 'Ubah Kategori', tone: 'info', verb: 'mengubah kategori {t}' },
  nonaktifkan_kategori: {
    label: 'Nonaktifkan Kategori',
    tone: 'neutral',
    verb: 'menonaktifkan kategori {t}',
  },
  aktifkan_kategori: {
    label: 'Aktifkan Kategori',
    tone: 'success',
    verb: 'mengaktifkan kategori {t}',
  },
  hapus_kategori: { label: 'Hapus Kategori', tone: 'danger', verb: 'menghapus kategori {t}' },
  ubah_profil: { label: 'Ubah Profil', tone: 'info', verb: 'memperbarui profil {t}' },
  ubah_email: { label: 'Ubah Email', tone: 'info', verb: 'mengubah email akun {t}' },
  ubah_sandi: { label: 'Ubah Kata Sandi', tone: 'info', verb: 'mengubah kata sandi akun {t}' },
  keluarkan_sesi: { label: 'Keluarkan Sesi', tone: 'warning', verb: 'mengeluarkan sesi {t}' },
  ubah_info_platform: {
    label: 'Ubah Informasi Platform',
    tone: 'info',
    verb: 'mengubah informasi platform {t}',
  },
  minta_perbaikan: {
    label: 'Minta Perbaikan',
    tone: 'orange',
    verb: 'meminta {t} memperbaiki data',
  },
  sembunyikan_layanan: {
    label: 'Sembunyikan Layanan',
    tone: 'neutral',
    verb: 'menyembunyikan layanan {t}',
  },
  tampilkan_layanan: {
    label: 'Tampilkan Layanan',
    tone: 'success',
    verb: 'menampilkan kembali layanan {t}',
  },
  buat_laporan: { label: 'Buat Laporan', tone: 'info', verb: 'membuat laporan {t}' },
  batal_otomatis: {
    label: 'Batal Otomatis',
    tone: 'warning',
    verb: 'membatalkan otomatis pesanan {t}',
  },
  refund_pesanan: {
    label: 'Refund Pesanan',
    tone: 'danger',
    verb: 'me-refund pesanan {t}',
  },
};

export const SYSTEM_ACTOR = { name: 'Sistem', system: true };
const ANDI = { name: 'Andi Pratama', initials: 'AP', color: '#0b3c6e' };
const RINA = { name: 'Rina Kartika', initials: 'RK', color: '#1d5a9e' };

export const SAMPLE_AUDIT_LOG = [
  {
    id: 'LOG-2026-10-27-00418',
    at: '2026-10-27T09:42:00+07:00',
    actor: ANDI,
    action: 'setujui_penyedia',
    target: { type: 'verifikasi', label: 'Yuni Astuti' },
    reason: 'Data lengkap dan bukti alumni valid.',
    change: {
      field: 'Status',
      before: 'Menunggu',
      beforeTone: 'warning',
      after: 'Disetujui',
      afterTone: 'success',
    },
  },
  {
    id: 'LOG-2026-10-26-00417',
    at: '2026-10-26T16:20:00+07:00',
    actor: ANDI,
    action: 'sembunyikan_ulasan',
    target: { type: 'ulasan', label: 'BK-0001' },
    reason: 'Ulasan mengandung kata kasar yang dilaporkan penyedia.',
    change: {
      field: 'Ulasan',
      before: 'Dilaporkan',
      beforeTone: 'warning',
      after: 'Disembunyikan',
      afterTone: 'neutral',
    },
  },
  {
    id: 'LOG-2026-10-26-00416',
    at: '2026-10-26T11:05:00+07:00',
    actor: RINA,
    action: 'nonaktifkan_kategori',
    target: { type: 'kategori', label: 'Kerajinan' },
    reason: 'Belum ada penyedia aktif di kategori ini.',
    change: {
      field: 'Status',
      before: 'Aktif',
      beforeTone: 'success',
      after: 'Nonaktif',
      afterTone: 'neutral',
    },
  },
  {
    id: 'LOG-2026-10-26-00415',
    at: '2026-10-26T08:00:00+07:00',
    actor: SYSTEM_ACTOR,
    action: 'batal_otomatis',
    target: { type: 'pesanan', label: 'BK-0014' },
    reason: 'Pembayaran tidak diterima sampai batas waktu.',
    change: {
      field: 'Status',
      before: 'Menunggu pembayaran',
      beforeTone: 'warning',
      after: 'Pembayaran kedaluwarsa',
      afterTone: 'neutral',
    },
  },
  {
    id: 'LOG-2026-10-25-00412',
    at: '2026-10-25T14:05:00+07:00',
    actor: RINA,
    action: 'suspensi_akun',
    target: { type: 'user', label: 'Joko Susilo' },
    reason:
      'Membuat 6 pesanan fiktif dalam 2 hari dan tidak merespons konfirmasi penyedia sama sekali.',
    change: {
      field: 'Status',
      before: 'Aktif',
      beforeTone: 'success',
      after: 'Disuspensi',
      afterTone: 'danger',
    },
  },
  {
    id: 'LOG-2026-10-24-00409',
    at: '2026-10-24T10:12:00+07:00',
    actor: ANDI,
    action: 'sembunyikan_ulasan',
    target: { type: 'ulasan', label: 'BK-0003' },
    reason: 'Berisi promosi dan nomor kontak di luar platform.',
    change: {
      field: 'Ulasan',
      before: 'Ditampilkan',
      beforeTone: 'success',
      after: 'Disembunyikan',
      afterTone: 'neutral',
    },
  },
  {
    id: 'LOG-2026-10-23-00405',
    at: '2026-10-23T15:30:00+07:00',
    actor: ANDI,
    action: 'tolak_penyedia',
    target: { type: 'verifikasi', label: 'Bambang Irawan' },
    reason: 'Bukti alumni tidak valid: nama berbeda dengan data PPSGHD.',
    change: {
      field: 'Status',
      before: 'Menunggu',
      beforeTone: 'warning',
      after: 'Ditolak',
      afterTone: 'danger',
    },
  },
  {
    id: 'LOG-2026-10-22-00401',
    at: '2026-10-22T09:18:00+07:00',
    actor: RINA,
    action: 'ubah_kategori',
    target: { type: 'kategori', label: 'Servis Elektronik' },
    reason: 'Memperbarui deskripsi kategori.',
    change: null,
  },
  {
    id: 'LOG-2026-10-19-00388',
    at: '2026-10-19T13:00:00+07:00',
    actor: ANDI,
    action: 'suspensi_akun',
    target: { type: 'user', label: 'Tono Wibowo' },
    reason: 'Laporan penipuan harga dari 3 pengguna berbeda.',
    change: {
      field: 'Status',
      before: 'Aktif',
      beforeTone: 'success',
      after: 'Disuspensi',
      afterTone: 'danger',
    },
  },
  {
    id: 'LOG-2026-10-15-00371',
    at: '2026-10-15T10:30:00+07:00',
    actor: RINA,
    action: 'setujui_penyedia',
    target: { type: 'verifikasi', label: 'Rahmat Hidayat' },
    reason: '',
    change: {
      field: 'Status',
      before: 'Menunggu',
      beforeTone: 'warning',
      after: 'Disetujui',
      afterTone: 'success',
    },
  },
];
