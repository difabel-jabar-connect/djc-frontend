import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { saveAuthRedirect } from '@/features/auth/redirect';
import { homePathFor } from '@/features/auth/session';
import { PATHS } from './paths';

/**
 * Lindungi rute untuk peran tertentu. Selama sesi tab baru masih diverifikasi ke backend
 * (`status === 'checking'`), tampilkan status pemeriksaan alih-alih mengarahkan ke halaman Masuk.
 * Untuk rute di bawah `StandaloneLayout`, set `standalone` agar landmark `<main id="main-content">`
 * dan `<h1>` tetap tersedia bagi `SkipLink` dan pembaca layar.
 * Belum masuk atau sesi kedaluwarsa (401) → ke halaman Masuk sambil membawa tujuan lewat
 * `location.state` + sessionStorage (bukan `?next=` di URL). Jika pengguna klik Keluar saat
 * halaman terlindungi sedang terbuka (`signedOut` dan sesi pernah aktif di halaman ini), arahkan
 * ke Beranda tanpa menyimpan tujuan lama; membuka halaman terlindungi lagi sesudahnya tetap
 * meminta Masuk.
 */
export default function RequireAuth({ allow, standalone = false }) {
  const { user, status, signedOut } = useAuth();
  const location = useLocation();
  // Sesi pernah aktif selama rute terlindungi ini terbuka (tab baru: setelah GET /auth/me berhasil).
  const [openedSignedIn, setOpenedSignedIn] = useState(Boolean(user));
  if (user && !openedSignedIn) setOpenedSignedIn(true);

  if (!user && status === 'checking') {
    if (standalone) {
      return (
        <main id="main-content" tabIndex={-1} aria-busy="true">
          <h1 className="visually-hidden">Memeriksa sesi</h1>
          <p className="route-checking" role="status">
            Memeriksa sesi Anda…
          </p>
        </main>
      );
    }
    return (
      <p className="route-checking" role="status" aria-busy="true">
        Memeriksa sesi Anda…
      </p>
    );
  }
  if (!user) {
    // Keluar dari halaman yang sedang terbuka → Beranda. Membuka rute terlindungi lagi setelah Keluar
    // (instance baru, belum pernah melihat sesi aktif) tetap meminta Masuk.
    if (signedOut && openedSignedIn) return <Navigate to={PATHS.home} replace />;
    const from = `${location.pathname}${location.search}${location.hash}`;
    saveAuthRedirect(from);
    return <Navigate to={PATHS.login} state={{ from }} replace />;
  }
  if (allow && user.role !== allow) {
    return <Navigate to={homePathFor(user.role)} replace />;
  }
  return <Outlet />;
}
