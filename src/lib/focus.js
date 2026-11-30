const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Catat elemen yang sedang fokus beserta leluhurnya, untuk dipulihkan dengan `restoreFocus`. */
export function captureFocus() {
  const chain = [];
  for (let node = document.activeElement; node && node !== document.body;) {
    chain.push(node);
    node = node.parentElement;
  }
  return chain;
}

/**
 * Kembalikan fokus ke elemen yang dicatat. Bila elemen itu sudah hilang atau nonaktif (mis.
 * tombol "Tolak" lenyap setelah pesanan ditolak), pakai kontrol pertama di leluhur terdekat
 * yang masih ada supaya fokus tidak jatuh ke <body>.
 */
export function restoreFocus(chain) {
  for (const [index, node] of (chain ?? []).entries()) {
    if (!node.isConnected) continue;
    const target = index === 0 ? node : node.querySelector(FOCUSABLE);
    if (!target) continue;
    target.focus();
    if (document.activeElement === target) return;
  }
}
