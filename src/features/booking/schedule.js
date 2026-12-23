/**
 * Utilitas tanggal, slot waktu, dan harga pemesanan.
 * Semua tanggal diperlakukan sebagai tanggal lokal (tanpa jam).
 */

export const TIME_SLOTS = [
  '08.00',
  '09.00',
  '10.00',
  '11.00',
  '13.00',
  '14.00',
  '15.00',
  '16.00',
  '17.00',
];

/** Slot penuh — contoh statis sesuai desain; nanti dari API ketersediaan penyedia. */
export const SAMPLE_FULL_SLOTS = ['13.00', '15.00'];

export const ADMIN_FEE = 5000;

const pad = (n) => String(n).padStart(2, '0');

export const toISODate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function parseISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toISODate(date) === value ? date : null;
}

export const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const formatLongDate = (date) =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

export const formatShortDate = (date) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }).format(
    date,
  );

export const formatMonthYear = (date) =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date);

export const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

/** `count` hari mulai `start`, ditandai buka/libur sesuai hari kerja penyedia. */
export function upcomingDays(start, workDays, count = 7) {
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      iso: toISODate(date),
      weekday: WEEKDAY_SHORT[date.getDay()],
      label: `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`,
      available: workDays.includes(date.getDay()),
    };
  });
}

/** Sel kalender bulan (Senin di kolom pertama); `null` = sel kosong sebelum tanggal 1. */
export function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const leading = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1)),
  ];
}

/**
 * Pilih slot waktu berurutan. Klik slot di ujung rentang → perpanjang/perpendek;
 * klik slot lain → mulai rentang baru. Rentang tidak boleh melewati slot penuh/jeda.
 */
export function toggleSlot(selected, slot, slots = TIME_SLOTS, full = []) {
  if (full.includes(slot)) return selected;
  const indexes = selected.map((s) => slots.indexOf(s)).sort((a, b) => a - b);
  const index = slots.indexOf(slot);
  if (!indexes.length) return [slot];

  const first = indexes[0];
  const last = indexes[indexes.length - 1];
  const contiguous = (a, b) => hourOf(slots[b]) - hourOf(slots[a]) === b - a;

  if (index === first || index === last) {
    const rest = indexes.filter((i) => i !== index);
    return rest.map((i) => slots[i]);
  }
  if (
    (index === last + 1 && contiguous(last, index)) ||
    (index === first - 1 && contiguous(index, first))
  ) {
    return [...indexes, index].sort((a, b) => a - b).map((i) => slots[i]);
  }
  return [slot];
}

const hourOf = (slot) => Number.parseInt(slot, 10);

/** "09.00–11.00 (2 jam)" dari slot terpilih. */
export function formatSlotRange(selected) {
  if (!selected.length) return '';
  const hours = selected.map(hourOf).sort((a, b) => a - b);
  const end = hours[hours.length - 1] + 1;
  return `${pad(hours[0])}.00–${pad(end)}.00 (${hours.length} jam)`;
}

/** Biaya layanan: tarif per jam dikali durasi; satuan lain dihitung satu kali. */
export function calculateServiceFee(pkg, hours) {
  if (!pkg) return 0;
  return pkg.priceUnit === 'jam' ? pkg.priceFrom * Math.max(hours, 1) : pkg.priceFrom;
}

/* —— Jadwal langkah 2 (desain Pesan Layanan): jam mulai + durasi —— */

/** Jam tutup layanan; jam mulai terakhir = SERVICE_END_HOUR - 1. */
export const SERVICE_END_HOUR = 17;
export const MIN_DURATION = 1;
export const MAX_DURATION = 4;

/** Slot jam mulai yang ditawarkan (08.00–16.00, tanpa jeda istirahat 12.00). */
export const START_SLOTS = TIME_SLOTS.filter((slot) => hourOf(slot) < SERVICE_END_HOUR);

/** Durasi terpanjang dari jam mulai tanpa melewati jeda istirahat, slot penuh, atau jam tutup. */
export function maxDurationFrom(start, full = []) {
  if (!start) return MAX_DURATION;
  const available = new Set(START_SLOTS.filter((slot) => !full.includes(slot)).map(hourOf));
  let hours = 0;
  while (hours < MAX_DURATION && available.has(hourOf(start) + hours)) hours += 1;
  return Math.max(hours, MIN_DURATION);
}

const rangeMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Jadwal "buka 24 jam" disimpan 00:00–23:59: 23:59 = akhir hari (sama dengan backend B1). */
const endOfRange = (time) => {
  const minutes = rangeMinutes(time);
  return minutes >= 23 * 60 + 59 ? 24 * 60 : minutes;
};

/**
 * Jam buka penyedia pada hari `date`, mis. "08.00 – 12.00, 13.00 – 17.00 WIB" atau
 * "Buka 24 jam"; `null` bila penyedia libur di hari itu.
 */
export function dayHoursLabel(availability = [], date) {
  if (!date) return null;
  const ranges = availability
    .filter((range) => range.day_of_week === date.getDay())
    .map((range) => ({ start: rangeMinutes(range.start_time), end: endOfRange(range.end_time) }))
    .sort((a, b) => a.start - b.start);
  if (!ranges.length) return null;
  if (ranges.length === 1 && ranges[0].start === 0 && ranges[0].end === 24 * 60) {
    return 'Buka 24 jam';
  }
  const clock = (m) => (m === 24 * 60 ? '24.00' : `${pad(Math.floor(m / 60))}.${pad(m % 60)}`);
  return `${ranges.map((r) => `${clock(r.start)} – ${clock(r.end)}`).join(', ')} WIB`;
}

/**
 * Jam mulai yang bisa dipesan pada `date` menurut jadwal penyedia (GET /providers/:id →
 * availability: [{ day_of_week, start_time "HH:mm", end_time "HH:mm" }]).
 * Aturan sama dengan validasi backend B1: jam mulai di dalam satu slot dan pesanan
 * (`minHours` jam; layanan non-per-jam dihitung 1 jam) selesai paling lambat saat slot tutup.
 * Jam yang sudah lewat pada hari ini tidak ditawarkan. Setiap slot membawa `maxHours`
 * (durasi terpanjang dari jam itu, dibatasi MAX_DURATION).
 */
export function startSlotsFor(availability = [], date, { minHours = 1, now = new Date() } = {}) {
  if (!date) return [];
  const toMin = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const isToday = toISODate(date) === toISODate(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const slots = new Map();
  for (const range of availability) {
    if (range.day_of_week !== date.getDay()) continue;
    const end = endOfRange(range.end_time);
    for (let m = Math.ceil(toMin(range.start_time) / 60) * 60; m + minHours * 60 <= end; m += 60) {
      if (isToday && m < nowMinutes) continue;
      const slot = `${pad(m / 60)}.00`;
      const maxHours = Math.max(minHours, Math.min(MAX_DURATION, Math.floor((end - m) / 60)));
      slots.set(slot, { slot, maxHours: Math.max(slots.get(slot)?.maxHours ?? 0, maxHours) });
    }
  }
  return [...slots.values()].sort((a, b) => a.slot.localeCompare(b.slot));
}

/** "09.00" → "09:00" (format jam backend). */
export const toApiTime = (slot) => `${pad(hourOf(slot))}:00`;

/** "09.00–11.00" */
export const formatHourRange = (start, hours) =>
  `${pad(hourOf(start))}.00–${pad(hourOf(start) + hours)}.00`;

export const startHourOf = hourOf;
