import { STATUS_FROM_API } from '@/features/booking/bookingAdapters';
import { avatarColor, initialsOf } from './adminFormat';

const PROVIDER_STATUS_MAP = {
  pending: 'menunggu',
  verified: 'disetujui',
  rejected: 'ditolak',
};

const USER_ROLE_MAP = {
  customer: 'pengguna',
  provider: 'penyedia',
  admin: 'pengelola',
};

const USER_STATUS_MAP = {
  active: 'aktif',
  suspended: 'disuspensi',
};

const CATEGORY_ICON_ALIAS = {
  kebersihan: 'sparkle',
  'servis-elektronik': 'wrench',
  jahit: 'scissors',
  kuliner: 'food',
  kerajinan: 'gift',
  desain: 'palette',
  terapi: 'hand',
  lainnya: 'tag',
};

/** Petakan ikon/slug backend ke kunci ikon yang dikenal `CategoryIcon`. */
export function mapCategoryIcon(icon, slug) {
  const key = String(icon || slug || '').toLowerCase();
  return CATEGORY_ICON_ALIAS[key] ?? (icon || 'tag');
}

/** Mengubah baris `GET /admin/providers` ke bentuk item verifikasi di AdminContext. */
export function fromApiAdminProvider(row) {
  const name = row.display_name || row.user?.name || 'Penyedia Jasa';
  const status = PROVIDER_STATUS_MAP[row.verification_status] ?? 'menunggu';
  const hasLocation = Boolean(row.has_location);
  const city = row.city || '-';
  return {
    id: row.id,
    userId: row.user?.id ?? null,
    name,
    initials: initialsOf(name),
    color: avatarColor(name),
    category: '',
    city,
    registeredAt: row.created_at ?? new Date().toISOString(),
    email: row.user?.email || '-',
    phone: row.user?.phone || '-',
    hasNik: Boolean(row.has_nik),
    nikSubmittedAt: row.nik_submitted_at ?? null,
    alumni: row.alumni_reg_no
      ? {
          file: `Nomor Alumni ${row.alumni_reg_no}`,
          detail: `Terdaftar di UPTD PPSGHD · ${city}`,
        }
      : null,
    services: [],
    address: hasLocation
      ? row.address_detail || `${row.district ? `${row.district}, ` : ''}${city}`
      : row.address_detail
        ? `${row.address_detail} (Titik lokasi peta belum dipilih)`
        : 'Alamat & koordinat lokasi belum dilengkapi penyedia.',
    workDays: [1, 2, 3, 4, 5, 6],
    hours: 'Mengikuti jadwal operasional penyedia',
    description: row.district
      ? `Mitra penyedia jasa berdomisili di ${row.district}, ${city}.`
      : `Mitra penyedia jasa berdomisili di ${city}.`,
    status,
    decision:
      status !== 'menunggu'
        ? {
            by: 'Admin UPTD PPSGHD',
            at: row.verified_at ?? row.created_at ?? new Date().toISOString(),
            note: '',
          }
        : null,
    checklist: {
      portfolio: Boolean(row.has_portfolio),
      data: Boolean(row.user?.email && row.user?.phone),
      alumni: Boolean(row.alumni_reg_no),
      service: row.has_service !== undefined ? Boolean(row.has_service) : true,
      location: hasLocation,
      schedule: row.has_schedule !== undefined ? Boolean(row.has_schedule) : true,
    },
  };
}

/** Mengubah baris `GET /admin/categories` ke bentuk item kategori di AdminContext. */
export function fromApiAdminCategory(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: mapCategoryIcon(row.icon, row.slug),
    description: row.slug ? `Slug: ${row.slug}` : '',
    services: Number(row.services_count ?? 0),
    active: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 0),
    updatedAt: row.updated_at ?? new Date().toISOString(),
  };
}

/** Mengubah baris `GET /admin/reviews` ke bentuk item ulasan di AdminContext. */
export function fromApiAdminReview(row) {
  const customerName = row.customer?.name || 'Pelanggan';
  const hidden = Boolean(row.is_hidden);
  return {
    id: row.id,
    bookingCode: row.booking_code ?? '–',
    rating: Number(row.rating ?? 0),
    text: row.comment || '(Tanpa komentar tertulis)',
    status: hidden ? 'disembunyikan' : 'ditampilkan',
    report: null,
    moderation: hidden
      ? {
          by: 'Admin UPTD PPSGHD',
          at: row.created_at ?? new Date().toISOString(),
          reason: row.hidden_reason || 'Disembunyikan oleh admin.',
        }
      : null,
    author: {
      name: customerName,
      initials: initialsOf(customerName),
      color: avatarColor(customerName),
    },
    provider: row.provider?.display_name || 'Penyedia Jasa',
    // AD8 belum mengirim nama layanan/kategori ulasan.
    category: '',
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

/** Mengubah baris `GET /admin/users` ke bentuk item user di AdminContext. */
export function fromApiAdminUser(row) {
  const name = row.name || row.full_name || 'Pengguna';
  const role = USER_ROLE_MAP[row.role] ?? 'pengguna';
  const status = USER_STATUS_MAP[row.status] ?? 'aktif';
  return {
    id: row.id,
    rawRole: row.role,
    name,
    initials: initialsOf(name),
    color: avatarColor(name),
    email: row.email || '-',
    phone: row.phone || '-',
    role,
    position: row.role === 'admin' ? 'Admin UPTD PPSGHD' : '',
    city: 'Jawa Barat',
    region: 'Jawa Barat',
    status,
    joinedAt: row.created_at ?? new Date().toISOString(),
    lastActiveAt: null,
    suspension:
      status === 'disuspensi'
        ? {
            reason: 'Akun dinonaktifkan oleh admin.',
            by: 'Admin UPTD PPSGHD',
            at: row.created_at ?? new Date().toISOString(),
          }
        : null,
    invite: null,
  };
}

const ACTOR_LABEL = {
  customer: 'Pengguna',
  provider: 'Penyedia',
  admin: 'Admin',
  system: 'Sistem',
};
const MODE_LABEL = {
  at_customer: 'Penyedia datang ke lokasi pengguna',
  at_provider: 'Pengguna datang ke lokasi penyedia',
};

const LEGACY_BOOKING_STATUS = {
  requested: 'menunggu_bayar',
  accepted: 'dibayar',
  rejected: 'dibatalkan',
};

const mapBookingStatus = (raw) =>
  STATUS_FROM_API[raw] ?? LEGACY_BOOKING_STATUS[raw] ?? 'menunggu_bayar';

/** Mengubah baris `GET /admin/bookings` (AD10) ke bentuk tabel Monitoring Pesanan. */
export function fromApiAdminBooking(row) {
  const startTime = String(row.start_time ?? '00:00').slice(0, 5);
  const status = mapBookingStatus(row.status);
  const fallbackTotal = Number(row.final_total ?? row.estimated_total ?? 0);
  const total = row.price?.total != null ? Number(row.price.total) : fallbackTotal;
  const commission =
    row.price?.commission != null ? Number(row.price.commission) : Math.round(total * 0.1);
  const net = row.price?.net != null ? Number(row.price.net) : total - commission;
  return {
    id: row.id,
    code: row.code,
    status,
    customer: row.customer?.name ?? 'Pengguna',
    provider: row.provider?.display_name ?? 'Penyedia',
    service: row.service?.title ?? '–',
    category: row.category?.name ?? '–',
    city: row.provider?.city ?? '–',
    start: `${String(row.scheduled_date ?? '').slice(0, 10)}T${startTime}:00+07:00`,
    area: row.location_area ?? '–',
    mode: MODE_LABEL[row.service_mode] ?? '–',
    total,
    price: { total, commission, net },
    isFinal: row.final_total != null,
    paidAt: row.payment?.paid_at ?? null,
    refundedAt: row.payment?.refunded_at ?? null,
    payDueAt: row.payment?.due_at ?? null,
    providerDoneAt: row.provider_done_at ?? null,
    completedAt: row.completed_at ?? null,
    cancelledBy: row.cancelled_by ?? null,
    canRefund: status === 'selesai',
    statusReason: row.status_reason ?? '',
    createdAt: row.created_at,
  };
}

/** Riwayat status detail pesanan (B3 `history`) untuk drawer admin, terbaru dulu. */
export function fromApiAdminHistory(history = []) {
  return history
    .map((entry) => ({
      status: mapBookingStatus(entry.to_status),
      by: ACTOR_LABEL[entry.changed_by_role] ?? 'Sistem',
      reason: entry.reason ?? '',
      at: entry.created_at,
    }))
    .reverse();
}

/** Aksi `admin_actions` backend → aksi Audit Log UI. */
export const AUDIT_ACTION_FROM_API = {
  verify_provider: 'setujui_penyedia',
  reject_provider: 'tolak_penyedia',
  view_provider_nik: 'lihat_nik',
  hide_review: 'sembunyikan_ulasan',
  unhide_review: 'tampilkan_ulasan',
  suspend_user: 'suspensi_akun',
  activate_user: 'aktifkan_akun',
  create_category: 'tambah_kategori',
  update_category: 'ubah_kategori',
  create_provider: 'buat_akun',
  refund_booking: 'refund_pesanan',
  update_user_email: 'ubah_email',
};

const TARGET_LABEL = {
  user: 'Akun',
  provider_profile: 'Penyedia',
  review: 'Ulasan',
  category: 'Kategori',
  booking: 'Pesanan',
};

/**
 * Mengubah baris `GET /admin/audit` (AD11). `names` = Map id target → nama dari data admin yang
 * sudah dimuat; target yang tidak dikenal memakai potongan id.
 */
export function fromApiAudit(row, names = new Map()) {
  const name = row.admin?.name || 'Admin';
  const kind = TARGET_LABEL[row.target_type] ?? 'Target';
  return {
    id: row.id,
    at: row.created_at,
    action: AUDIT_ACTION_FROM_API[row.action] ?? 'lainnya',
    targetType: row.target_type,
    target: {
      kind,
      label:
        names.get(row.target_id) ??
        row.target_code ??
        `${kind} ${String(row.target_id ?? '').slice(0, 8)}`,
      known: names.has(row.target_id) || Boolean(row.target_code),
    },
    reason: row.note ?? '',
    actor: { id: row.admin?.id, name, initials: initialsOf(name), color: avatarColor(name) },
  };
}
