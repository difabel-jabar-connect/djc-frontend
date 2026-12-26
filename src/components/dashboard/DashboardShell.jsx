import { useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import logo from '@/assets/icons/logo.svg';
import { useRouteFocus } from '@/hooks/useRouteFocus';
import { useScrollOverflow } from '@/hooks/useScrollOverflow';
import { useAuth } from '@/context/useAuth';
import { homePathFor } from '@/features/auth/session';
import { PATHS } from '@/routes/paths';
import UserMenu from '@/components/ui/UserMenu';
import { BellIcon, ChevronDownIcon, LogOutIcon } from '@/components/ui/icons';
import './dashboard.css';

/** Lonceng notifikasi: `to` = rute SPA, `href` = anchor di halaman. */
function NotificationButton({ count, to, href }) {
  const props = {
    className: 'dash-icon-button',
    'aria-label': `Notifikasi, ${count} belum dibaca`,
  };
  const content = (
    <>
      <BellIcon size={22} />
      {count > 0 && (
        <span className="dash-icon-button__badge" aria-hidden="true">
          {count}
        </span>
      )}
    </>
  );
  return to ? (
    <Link to={to} {...props}>
      {content}
    </Link>
  ) : (
    <a href={href} {...props}>
      {content}
    </a>
  );
}

/**
 * Kerangka dashboard (Provider & Pengelola): topbar, sidebar, dan konten utama.
 * Item sidebar: `href` = lompat ke bagian di halaman, `to` = halaman lain (NavLink,
 * `aria-current="page"` otomatis; `end` = cocok persis), tanpa keduanya = fitur belum
 * tersedia (ditandai "Segera"). Notifikasi: `to` (rute SPA) atau `href` (anchor).
 */
export default function DashboardShell({
  subtitle,
  navLabel,
  navItems,
  tabItems,
  user,
  userMenuItems = [],
  notifications,
  sidebarNote,
  footer,
  children,
}) {
  const mainRef = useRef(null);
  const sideRef = useRef(null);
  const { pathname, hash } = useLocation();
  // Di HP menu samping jadi satu baris geser: item aktif digeser ke tengah + petunjuk gradasi.
  useScrollOverflow(sideRef, `${pathname}${hash}`);
  const navigate = useNavigate();
  const { signOut, user: authUser } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  useRouteFocus(mainRef);

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
    navigate(PATHS.login, { replace: true });
  };

  return (
    <div className="dash">
      <header className="dash-topbar">
        <Link to={homePathFor(authUser?.role)} className="dash-brand">
          <img src={logo} alt="" width="40" height="40" />
          <span>
            <strong>Difabel Jabar Connect</strong> <span>{subtitle}</span>
          </span>
          <span className="visually-hidden">, ke beranda</span>
        </Link>
        <div className="dash-topbar__actions">
          {notifications && (
            <>
              <NotificationButton {...notifications} />
              <span className="dash-topbar__divider" aria-hidden="true" />
            </>
          )}
          <UserMenu
            className="dash-user"
            buttonContent={
              <>
                <span
                  className="dash-avatar"
                  style={{ backgroundColor: user.color }}
                  aria-hidden="true"
                >
                  {user.initials}
                </span>
                <span className="dash-user__text">
                  <strong>{user.name}</strong>
                  <span>{user.role}</span>
                </span>
                <ChevronDownIcon />
              </>
            }
            items={[...userMenuItems, { label: 'Keluar', onClick: handleLogout }]}
          />
        </div>
      </header>

      <div className="dash-body">
        <nav ref={sideRef} className="dash-side" aria-label={navLabel}>
          <ul className="dash-side__list">
            {navItems.map(
              ({ label, icon: Icon, href, to, end, current, badge, badgeTone, badgeLabel }) => {
                const content = (
                  <>
                    <Icon size={22} />
                    <span className="dash-side__label">{label}</span>
                    {badge > 0 && (
                      // Angka yang terlihat ikut membentuk nama tautan (WCAG 2.5.3 Label in Name).
                      <span className={`dash-count dash-count--${badgeTone ?? 'danger'}`}>
                        {badge}
                        <span className="visually-hidden"> {badgeLabel}</span>
                      </span>
                    )}
                  </>
                );
                return (
                  <li key={label}>
                    {to ? (
                      <NavLink to={to} end={end} className="dash-side__item">
                        {content}
                      </NavLink>
                    ) : href ? (
                      <a
                        href={href}
                        className="dash-side__item"
                        aria-current={current ? 'page' : undefined}
                      >
                        {content}
                      </a>
                    ) : (
                      <span className="dash-side__item dash-side__item--soon" aria-disabled="true">
                        {content}
                        <span className="dash-soon">Segera</span>
                      </span>
                    )}
                  </li>
                );
              },
            )}
          </ul>

          <div className="dash-side__bottom">
            <div className="dash-side__note">
              <p>{sidebarNote.text}</p>
              {sidebarNote.art}
            </div>
            <button
              type="button"
              className="dash-logout"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOutIcon size={22} />
              {loggingOut ? 'Keluar…' : 'Keluar'}
            </button>
          </div>
        </nav>

        <main id="main-content" ref={mainRef} tabIndex={-1} className="dash-main">
          {children}
        </main>
      </div>

      {tabItems?.length > 0 && (
        <nav className="dash-tabbar" aria-label="Menu bawah">
          <ul className="dash-tabbar__list">
            {tabItems.map(({ label, icon: Icon, to, end, plain, badge, badgeLabel }) => {
              const content = (
                <>
                  <span className="dash-tabbar__icon" aria-hidden="true">
                    <Icon size={22} />
                    {badge > 0 && <span className="dash-tabbar__badge">{badge}</span>}
                  </span>
                  <span className="dash-tabbar__label">{label}</span>
                </>
              );
              const ariaLabel = badge > 0 ? `${label}, ${badge} ${badgeLabel}` : undefined;
              return (
                <li key={label}>
                  {plain ? (
                    <Link to={to} className="dash-tabbar__link" aria-label={ariaLabel}>
                      {content}
                    </Link>
                  ) : (
                    <NavLink to={to} end={end} className="dash-tabbar__link" aria-label={ariaLabel}>
                      {content}
                    </NavLink>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {footer}
    </div>
  );
}
