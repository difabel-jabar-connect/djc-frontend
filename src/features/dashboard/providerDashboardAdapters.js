import { addDays, startOfDay, toISODate } from '@/features/booking/schedule';

const AVATAR_COLORS = ['#0b3c6e', '#1d5a9e', '#26324a', '#3d5a80', '#2f5d8c', '#5c4b7d'];

export function initialsOf(name = '') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'P';
  return (words[0][0] + (words[1]?.[0] ?? '')).toUpperCase();
}

export function colorOf(name = '') {
  const sum = [...String(name)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

/** Status pesanan pada Dashboard Penyedia mengikuti status resmi backend. */
export const PROVIDER_ORDER_STATUS = {
  pending_payment: { label: 'Menunggu pembayaran', tone: 'neutral' },
  paid: { label: 'Baru dibayar', tone: 'danger' },
  in_progress: { label: 'Dikerjakan', tone: 'info' },
  completed: { label: 'Selesai', tone: 'success' },
  expired: { label: 'Kedaluwarsa', tone: 'neutral' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
  refunded: { label: 'Dana dikembalikan', tone: 'neutral' },
};

/** Label status pesanan penyedia, termasuk saat sudah ditandai selesai dan menunggu pelanggan. */
export function providerOrderLabel(order) {
  if (order?.status === 'in_progress' && order?.providerDoneAt) {
    return 'Menunggu konfirmasi pelanggan';
  }
  return PROVIDER_ORDER_STATUS[order?.status]?.label ?? order?.status ?? '';
}

export const PRICING_TYPE_LABELS = {
  fixed: 'Harga tetap',
  starting_from: 'Mulai dari',
  hourly: 'Per jam',
};

export const SERVICE_MODE_LABELS = {
  at_customer: 'Ke lokasi pelanggan',
  at_provider: 'Di tempat penyedia',
  both: 'Keduanya',
};

export const COMMUNICATION_PREF_OPTIONS = [
  { value: 'chat', label: 'Chat aplikasi' },
  { value: 'call', label: 'Telepon' },
  { value: 'video_call', label: 'Video call' },
  { value: 'bisindo', label: 'Bahasa Isyarat (BISINDO)' },
];

const DEMO_STATUS_MAP = {
  baru: 'paid',
  menunggu: 'paid',
  diterima: 'paid',
  diproses: 'in_progress',
  selesai: 'completed',
  ditolak: 'cancelled',
};

const COUNTED_STATUSES = ['paid', 'in_progress', 'completed'];

function parseLocalDate(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate ?? ''));
  if (!match) return startOfDay(new Date());
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function parseStartHour(time) {
  const hour = Number(String(time ?? '09:00').slice(0, 2));
  return Number.isFinite(hour) ? hour : 9;
}

/** Mengubah booking dari respons API backend (`GET /bookings`) ke bentuk tabel Dashboard Penyedia. */
export function fromApiProviderBooking(row) {
  const customerName = row.customer?.name || 'Pelanggan';
  const startTime = String(row.start_time ?? '09:00').slice(0, 5);
  const quantity = Number(row.quantity ?? 1) || 1;
  const pricingType = row.pricing_type_snapshot ?? 'fixed';
  const hours = pricingType === 'hourly' ? Math.max(1, Math.ceil(quantity)) : 2;
  const area =
    row.location?.area || (row.service_mode === 'at_provider' ? 'Di tempat penyedia' : '');
  const address =
    row.location?.address ||
    (row.service_mode === 'at_provider'
      ? row.provider?.address_detail || 'Di lokasi penyedia jasa'
      : area || 'Alamat terlihat setelah pesanan dibayar');
  const estimatedTotal = Number(row.estimated_total ?? 0);
  const total = Number(row.price?.total ?? estimatedTotal);
  const commission =
    row.price?.commission != null ? Number(row.price.commission) : Math.round(total * 0.1);
  const net = row.price?.net != null ? Number(row.price.net) : total - commission;

  return {
    id: row.id,
    code: row.code,
    status: row.status,
    customer: customerName,
    customerPhone: row.customer?.phone ?? null,
    initials: initialsOf(customerName),
    color: colorOf(customerName),
    city: area || row.provider?.city || '',
    service: row.service?.title || 'Layanan',
    serviceId: row.service?.id ?? null,
    date: parseLocalDate(row.scheduled_date),
    scheduledDate: String(row.scheduled_date ?? '').slice(0, 10),
    startTime,
    start: parseStartHour(startTime),
    hours,
    serviceMode: row.service_mode ?? 'at_customer',
    address,
    // Titik pelanggan & tautan navigasi: backend hanya mengisinya saat pesanan dibayar/berjalan (BE-07, PR #45).
    lat: Number.isFinite(row.location?.lat) ? row.location.lat : null,
    lng: Number.isFinite(row.location?.lng) ? row.location.lng : null,
    navigationUrl:
      typeof row.location?.navigation_url === 'string' &&
      row.location.navigation_url.startsWith('https://')
        ? row.location.navigation_url
        : null,
    note: row.customer_note || '',
    pricingType,
    unitPrice: Number(row.unit_price_snapshot ?? 0),
    quantity,
    estimatedTotal,
    price: { total, commission, net },
    paidAt: row.payment?.paid_at ?? null,
    refundedAt: row.payment?.refunded_at ?? null,
    providerDoneAt: row.provider_done_at ?? null,
    confirmDueAt: row.confirm_due_at ?? null,
    completedAt: row.completed_at ?? null,
    allowedActions: Array.isArray(row.allowed_actions) ? row.allowed_actions : [],
    statusReason: row.status_reason || '',
    cancelledBy: row.cancelled_by ?? null,
    createdAt: row.created_at ?? null,
  };
}

/** Menyelaraskan pesanan contoh lokal ke bentuk status backend yang sama. */
export function fromSampleProviderOrder(order) {
  const status = DEMO_STATUS_MAP[order.status] ?? order.status;
  const total = Number(order.price?.total ?? order.estimatedTotal ?? 75000);
  const commission =
    order.price?.commission != null ? Number(order.price.commission) : Math.round(total * 0.1);
  const net = order.price?.net != null ? Number(order.price.net) : total - commission;
  const providerDoneAt = order.providerDoneAt ?? null;
  const allowedActions = Array.isArray(order.allowedActions)
    ? order.allowedActions
    : status === 'paid'
      ? ['start', 'cancel']
      : status === 'in_progress' && !providerDoneAt
        ? ['finish', 'cancel']
        : [];
  const isPaidFlow = COUNTED_STATUSES.includes(status);

  return {
    ...order,
    code: order.code ?? `DEMO-${order.id.toUpperCase()}`,
    status,
    scheduledDate: toISODate(order.date),
    startTime: `${String(order.start).padStart(2, '0')}:00`,
    serviceMode: 'at_customer',
    pricingType: order.pricingType ?? 'starting_from',
    unitPrice: order.unitPrice ?? 75000,
    quantity: order.quantity ?? 1,
    estimatedTotal: total,
    price: { total, commission, net },
    paidAt: order.paidAt ?? (isPaidFlow ? order.date.toISOString() : null),
    refundedAt: order.refundedAt ?? (status === 'refunded' ? order.date.toISOString() : null),
    providerDoneAt,
    confirmDueAt: order.confirmDueAt ?? null,
    completedAt: order.completedAt ?? (status === 'completed' ? order.date.toISOString() : null),
    allowedActions,
    statusReason: order.statusReason ?? '',
    cancelledBy: order.cancelledBy ?? null,
    createdAt: order.date.toISOString(),
  };
}

/** Hitung ringkasan statistik, tren 7 hari, dan kelengkapan profil dari data live penyedia. */
export function computeProviderMetrics({ orders, services, profile, portfolio = [], today }) {
  const baseToday = startOfDay(today ?? new Date());
  const currentMonth = baseToday.getMonth();
  const currentYear = baseToday.getFullYear();

  const isCountedOrder = (o) => COUNTED_STATUSES.includes(o.status);
  const orderNet = (o) => Number(o.price?.net ?? Math.round(Number(o.estimatedTotal ?? 0) * 0.9));

  const monthOrders = orders.filter(
    (o) =>
      isCountedOrder(o) &&
      o.date.getMonth() === currentMonth &&
      o.date.getFullYear() === currentYear,
  );
  const completedOrders = orders.filter((o) => o.status === 'completed');
  const monthIncome = completedOrders
    .filter((o) => o.date.getMonth() === currentMonth && o.date.getFullYear() === currentYear)
    .reduce((sum, o) => sum + orderNet(o), 0);
  const totalIncome = completedOrders.reduce((sum, o) => sum + orderNet(o), 0);

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const iso = toISODate(addDays(baseToday, i - 6));
    return orders.filter((o) => isCountedOrder(o) && toISODate(o.date) === iso).length;
  });

  const activeServices = services.filter((s) => s.is_active).length;

  const checklist = [
    {
      label: 'Foto/Avatar profil',
      weight: 20,
      done: Boolean(profile?.photo_url),
      href: '#foto-profil',
    },
    {
      label: 'Informasi dasar & alamat',
      weight: 30,
      done: Boolean(
        profile?.display_name &&
        profile?.city &&
        profile?.address_detail &&
        profile?.phone &&
        profile?.lat != null &&
        profile?.lng != null,
      ),
      href: '#profil',
    },
    { label: 'Layanan aktif', weight: 35, done: activeServices > 0, href: '#layanan' },
    {
      label: 'Portofolio hasil kerja',
      weight: 15,
      done: portfolio.length > 0,
      href: '#portofolio',
    },
  ];
  const completeness = checklist.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);

  return {
    monthOrderCount: monthOrders.length,
    totalOrderCount: orders.filter(isCountedOrder).length,
    monthIncome,
    totalIncome,
    activeServices,
    totalServices: services.length,
    last7Days,
    checklist,
    completeness,
  };
}

/** Sesi operasional terpanjang dalam jam (0 bila jadwal kosong). Pesanan harus muat di satu sesi. */
export function longestSessionHours(availability = []) {
  const minutes = (time) =>
    Number(String(time).slice(0, 2)) * 60 + Number(String(time).slice(3, 5));
  return availability.reduce(
    (max, slot) => Math.max(max, (minutes(slot.end_time) - minutes(slot.start_time)) / 60),
    0,
  );
}
