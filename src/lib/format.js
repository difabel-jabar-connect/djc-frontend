const ratingFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const numberFormatter = new Intl.NumberFormat('id-ID');

/** 4.9 → "4,9" */
export const formatRating = (value) => ratingFormatter.format(value);

/** 50000 → "Rp50.000" */
export const formatRupiah = (value) => `Rp${numberFormatter.format(value)}`;

const dateWibFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** "2026-10-15T08:00:00.000Z" → "15 Oktober 2026" (WIB); kosong bila tanggal tidak valid. */
export function formatDateWib(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : dateWibFormatter.format(date);
}
