import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Pada SPA, pindah halaman tidak memindahkan fokus. Pindahkan fokus ke elemen
 * `ref` (biasanya <main>) agar pengguna keyboard & screen reader tahu konten berganti.
 * Dibandingkan dengan path sebelumnya (bukan flag render pertama) agar effect
 * ganda StrictMode tidak memfokuskan elemen saat halaman baru dibuka.
 */
export function useRouteFocus(ref) {
  const { pathname, hash } = useLocation();
  const previousPathname = useRef(pathname);
  const navigationType = useNavigationType();
  const initialMount = useRef({ navigationType, hash });

  // Layout baru terpasang karena navigasi di dalam aplikasi (mis. Masuk → Beranda):
  // mulai dari atas lalu fokuskan konten utama. Muat ulang/Back (POP) dibiarkan agar
  // browser memulihkan posisi gulir & fokusnya sendiri.
  useEffect(() => {
    const { navigationType: initialNav, hash: initialHash } = initialMount.current;
    if (initialNav === 'POP') return;
    if (!initialHash) window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, [ref]);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    ref.current?.focus();
    window.scrollTo(0, 0);
  }, [pathname, ref]);
}
