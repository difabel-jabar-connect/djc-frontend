import { useEffect } from 'react';

const EDGE_TOLERANCE = 1;

/**
 * Untuk daftar navigasi yang bisa digeser mendatar di layar kecil:
 * - menandai `data-overflow-start` / `data-overflow-end` = "true" bila masih ada item tersembunyi
 *   di kiri/kanan, supaya CSS bisa menampilkan gradasi petunjuk geser;
 * - menggeser item aktif (`[aria-current]` atau `[aria-selected="true"]`) ke tengah setiap
 *   `activeKey` berubah, tanpa menggulir halaman.
 */
export function useScrollOverflow(ref, activeKey) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      el.dataset.overflowStart = String(el.scrollLeft > EDGE_TOLERANCE);
      el.dataset.overflowEnd = String(el.scrollLeft < max - EDGE_TOLERANCE);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    const active = el?.querySelector('[aria-current], [aria-selected="true"]');
    if (!active || el.scrollWidth <= el.clientWidth) return;
    const box = el.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    const offset = item.left - box.left + el.scrollLeft;
    el.scrollLeft = Math.max(0, offset - (el.clientWidth - item.width) / 2);
  }, [ref, activeKey]);
}
