import { useMemo } from 'react';
import { Outlet } from 'react-router';
import SkipLink from '@/components/common/SkipLink';
import { useNavigationTrail } from '@/hooks/useNavigationTrail';
import { useRouteFocus } from '@/hooks/useRouteFocus';

/**
 * Layout layar penuh tanpa header & footer situs: halaman autentikasi (Masuk)
 * dan dashboard. Halaman menyediakan <main id="main-content"> sendiri.
 */
export default function StandaloneLayout() {
  const mainRef = useMemo(
    () => ({
      get current() {
        return document.getElementById('main-content');
      },
    }),
    [],
  );
  useRouteFocus(mainRef);
  useNavigationTrail();
  return (
    <div className="auth-shell">
      <SkipLink targetId="main-content" />
      <Outlet />
    </div>
  );
}
