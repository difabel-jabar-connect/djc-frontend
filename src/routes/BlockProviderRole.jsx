import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { PATHS } from './paths';

/**
 * Halaman belanja jasa (Beranda, Cari Layanan, Peta, Pesan) hanya untuk tamu & pelanggan.
 * Akun penyedia diarahkan ke dasbornya agar antar-penyedia tidak saling membeli jasa
 * (backend juga menolak POST /bookings dari peran selain customer).
 */
export default function BlockProviderRole() {
  const { user } = useAuth();
  if (user?.role === 'provider') return <Navigate to={PATHS.providerDashboard} replace />;
  return <Outlet />;
}
