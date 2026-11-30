import { Navigate, Outlet } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { needsInitialPasswordChange } from '@/features/auth/session';
import { PATHS } from './paths';

/**
 * Akun dengan kata sandi sementara (`user.must_change_password`, mis. mitra buatan admin) wajib menggantinya
 * sebelum membuka halaman terlindungi (QA-02 R-10). Backend hanya mengirim penanda; penegakannya di sini.
 */
export default function RequirePasswordChange() {
  const { user } = useAuth();
  if (needsInitialPasswordChange(user)) return <Navigate to={PATHS.changePassword} replace />;
  return <Outlet />;
}
