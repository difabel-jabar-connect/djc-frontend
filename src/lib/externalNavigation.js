/**
 * Membuka URL eksternal (mis. halaman payment gateway).
 * Dipisah ke modul sendiri agar test dapat me-mock perpindahan ke situs lain.
 */
export function openExternal(url) {
  window.location.assign(url);
}
