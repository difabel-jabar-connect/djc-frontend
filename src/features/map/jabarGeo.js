/**
 * Geografi Jawa Barat untuk peta SIG (Leaflet, koordinat WGS84 [lat, lng]).
 * Garis batas disederhanakan (perkiraan) — cukup untuk memfokuskan peta; ganti dengan
 * GeoJSON batas resmi (BIG / BPS) bila tersedia.
 */
export const JABAR_RING = [
  [-6.09, 106.97],
  [-5.93, 107.03],
  [-5.92, 107.2],
  [-6.02, 107.42],
  [-6.1, 107.62],
  [-6.2, 107.85],
  [-6.24, 108.1],
  [-6.22, 108.33],
  [-6.33, 108.4],
  [-6.55, 108.48],
  [-6.7, 108.6],
  [-6.8, 108.8],
  [-6.98, 108.78],
  [-7.13, 108.75],
  [-7.28, 108.7],
  [-7.42, 108.75],
  [-7.62, 108.8],
  [-7.7, 108.64],
  [-7.7, 108.42],
  [-7.76, 108.1],
  [-7.76, 107.8],
  [-7.68, 107.5],
  [-7.52, 107.2],
  [-7.44, 106.92],
  [-7.38, 106.5],
  [-7.2, 106.42],
  [-6.98, 106.45],
  [-6.8, 106.4],
  [-6.6, 106.42],
  [-6.45, 106.55],
  [-6.37, 106.72],
  [-6.37, 106.83],
  [-6.33, 106.92],
  [-6.22, 106.97],
];

/** Kotak batas Jawa Barat: [[selatan, barat], [utara, timur]]. */
export const JABAR_BOUNDS = [
  [-7.82, 106.38],
  [-5.9, 108.84],
];

/** Batas geser peta (sedikit lebih luas agar pin di tepi tetap nyaman dilihat). */
export const JABAR_MAX_BOUNDS = [
  [-8.3, 105.9],
  [-5.4, 109.3],
];

/** Cincin "seluruh dunia" untuk masker di luar Jawa Barat. */
export const WORLD_RING = [
  [-90, -180],
  [-90, 180],
  [90, 180],
  [90, -180],
];

/** Apakah titik berada di dalam kotak batas `{ south, west, north, east }`. */
export const inArea = (point, area) =>
  !area ||
  (point.lat >= area.south &&
    point.lat <= area.north &&
    point.lng >= area.west &&
    point.lng <= area.east);

/** 27 Kota & Kabupaten resmi di Provinsi Jawa Barat (Kemendagri/BPS). */
export const JABAR_CITIES = Object.freeze([
  'Kabupaten Bandung',
  'Kabupaten Bandung Barat',
  'Kabupaten Bekasi',
  'Kabupaten Bogor',
  'Kabupaten Ciamis',
  'Kabupaten Cianjur',
  'Kabupaten Cirebon',
  'Kabupaten Garut',
  'Kabupaten Indramayu',
  'Kabupaten Karawang',
  'Kabupaten Kuningan',
  'Kabupaten Majalengka',
  'Kabupaten Pangandaran',
  'Kabupaten Purwakarta',
  'Kabupaten Subang',
  'Kabupaten Sukabumi',
  'Kabupaten Sumedang',
  'Kabupaten Tasikmalaya',
  'Kota Bandung',
  'Kota Banjar',
  'Kota Bekasi',
  'Kota Bogor',
  'Kota Cimahi',
  'Kota Cirebon',
  'Kota Depok',
  'Kota Sukabumi',
  'Kota Tasikmalaya',
]);

const JABAR_CITY_LOOKUP = (() => {
  const map = new Map();
  for (const name of JABAR_CITIES) {
    const lower = name.toLowerCase();
    map.set(lower, name);
    if (lower.startsWith('kabupaten ')) {
      const bare = lower.slice('kabupaten '.length);
      map.set(`kab. ${bare}`, name);
      map.set(`kab ${bare}`, name);
      map.set(`${bare} regency`, name);
      if (!JABAR_CITIES.some((c) => c.toLowerCase() === `kota ${bare}`)) {
        map.set(bare, name);
      }
    } else if (lower.startsWith('kota ')) {
      const bare = lower.slice('kota '.length);
      map.set(bare, name);
      map.set(`${bare} city`, name);
    }
  }
  map.set('west bandung regency', 'Kabupaten Bandung Barat');
  return map;
})();

/** Menormalkan nama Kota/Kabupaten ke daftar resmi Jawa Barat, atau '' bila tidak valid. */
export function normalizeJabarCity(value) {
  if (typeof value !== 'string') return '';
  const cleaned = value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned) return '';
  return JABAR_CITY_LOOKUP.get(cleaned) ?? '';
}

/** Apakah koordinat (lat, lng) berada dalam batas wilayah Provinsi Jawa Barat. */
export function isPointInJabar(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -7.95 &&
    lat <= -5.85 &&
    lng >= 106.3 &&
    lng <= 108.95
  );
}
