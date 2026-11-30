export const PROVIDER_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PROVIDER_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

/** Validasi tipe dan ukuran file gambar (maks 5 MB) sebelum dibaca sebagai data URI. */
export function validateProviderImageFile(file) {
  if (!file) return 'Pilih berkas gambar terlebih dahulu.';
  if (!PROVIDER_IMAGE_TYPES.includes(file.type)) {
    return 'Format gambar harus JPG, PNG, WebP, GIF, atau AVIF.';
  }
  if (file.size > PROVIDER_IMAGE_MAX_BYTES) {
    return 'Ukuran gambar maksimal 5 MB.';
  }
  return '';
}

/** Membaca objek File menjadi data URI base64. */
export function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
