import { useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import logo from '@/assets/icons/logo.svg';
import loginIcon from '@/assets/icons/login.svg';
import { useAuth } from '@/context/useAuth';
import { homePathFor } from '@/features/auth/session';
import { useCustomer } from '@/context/useCustomer';
import { bookingProvider } from '@/features/booking/bookingProvider';
import { PATHS, buildBookingDetailPath } from '@/routes/paths';
import UserMenu, { Disclosure } from '@/components/ui/UserMenu';
import { BellIcon, ChevronDownIcon } from '@/components/ui/icons';
import { useScrollOverflow } from '@/hooks/useScrollOverflow';

const NAV_ITEMS = [
  { to: PATHS.home, label: 'Beranda', end: true },
  // Profil penyedia & pemesanan adalah bagian dari alur Cari Layanan.
  { to: PATHS.services, label: 'Cari Layanan', sections: ['/provider/', '/pesan/'] },
  { to: PATHS.about, label: 'Tentang' },
];

/** Pelanggan yang sudah masuk mendapat menu "Pesanan Saya" (desain Beranda login). */
const CUSTOMER_NAV_ITEMS = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  { to: PATHS.customerBookings, label: 'Pesanan Saya' },
  NAV_ITEMS[2],
];

/** Penyedia tidak berbelanja jasa: menu utama hanya Dasbor dan Tentang. */
const PROVIDER_NAV_ITEMS = [
  { to: PATHS.providerDashboard, label: 'Dasbor Penyedia' },
  NAV_ITEMS[2],
];

const ROLE_MENU = {
  customer: [
    { label: 'Profil Saya', to: PATHS.profile },
    { label: 'Pesanan Saya', to: PATHS.customerBookings },
  ],
  provider: [{ label: 'Dashboard Penyedia', to: PATHS.providerDashboard }],
  admin: [{ label: 'Dashboard Pengelola', to: PATHS.adminDashboard }],
};

const NOTIFICATION_TEXT = {
  diterima: (name) => `${name} menerima pesanan Anda`,
  berjalan: (name) => `${name} mulai mengerjakan pesanan Anda`,
};

/** Notifikasi pembaruan pesanan (sementara dari flag `unread` data contoh). */
function Notifications() {
  const { bookings } = useCustomer();
  const unread = bookings.filter((b) => b.unread && NOTIFICATION_TEXT[b.status]);

  return (
    <Disclosure
      className="notif-menu"
      buttonProps={{
        'aria-label': unread.length
          ? `Notifikasi, ${unread.length} belum dibaca`
          : 'Notifikasi, tidak ada yang baru',
      }}
      buttonContent={
        <>
          <BellIcon size={22} />
          {unread.length > 0 && (
            <span className="notif-menu__badge" aria-hidden="true">
              {unread.length}
            </span>
          )}
        </>
      }
    >
      {(close) => (
        <>
          <p className="notif-menu__title">Notifikasi</p>
          {unread.length ? (
            <ul className="notif-menu__list">
              {unread.map((b) => (
                <li key={b.code}>
                  <Link to={buildBookingDetailPath(b.code)} onClick={close}>
                    <strong>{NOTIFICATION_TEXT[b.status](bookingProvider(b).name)}</strong>
                    <span>
                      {b.code} · {b.service}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="notif-menu__empty">Belum ada notifikasi baru.</p>
          )}
        </>
      )}
    </Disclosure>
  );
}

function AccountActions({ user }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate(PATHS.home, { replace: true });
  };

  return (
    <>
      {user.role === 'customer' && <Notifications />}
      <UserMenu
        className="account-menu"
        buttonContent={
          <>
            <span className="account-menu__avatar" aria-hidden="true">
              {user.avatar_url ? <img src={user.avatar_url} alt="" /> : user.initials}
            </span>
            {/* Nama aksesibel tetap ada saat nama disembunyikan di layar kecil. */}
            <span className="visually-hidden">Menu akun {user.name}</span>
            <span className="account-menu__name" aria-hidden="true">
              {user.name}
            </span>
            <ChevronDownIcon />
          </>
        }
        items={[...(ROLE_MENU[user.role] ?? []), { label: 'Keluar', onClick: handleLogout }]}
      />
    </>
  );
}

export default function Header() {
  const { pathname } = useLocation();
  const { user, status } = useAuth();
  const navItems =
    user?.role === 'customer'
      ? CUSTOMER_NAV_ITEMS
      : user?.role === 'provider'
        ? PROVIDER_NAV_ITEMS
        : NAV_ITEMS;
  const navListRef = useRef(null);
  useScrollOverflow(navListRef, pathname);

  return (
    <header className={`app-header${user ? ' app-header--signed-in' : ''}`}>
      <div className="container app-header__inner">
        <Link to={homePathFor(user?.role)} className="brand">
          <img src={logo} alt="" width="44" height="44" className="brand__logo" />
          <span className="brand__text">
            <span className="brand__name">Difabel Jabar</span>{' '}
            <span className="brand__tagline">Connect</span>
          </span>
          <span className="visually-hidden">, ke beranda</span>
        </Link>
        <nav className="app-header__nav" aria-label="Navigasi utama">
          <ul ref={navListRef} className="nav-list">
            {navItems.map((item) => (
              <li key={item.to}>
                {item.sections?.some((prefix) => pathname.startsWith(prefix)) ? (
                  <Link to={item.to} className="nav-link active" aria-current="true">
                    {item.label}
                  </Link>
                ) : (
                  <NavLink to={item.to} end={item.end} className="nav-link">
                    {item.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <div className="app-header__actions">
          {user ? (
            <AccountActions user={user} />
          ) : status === 'checking' ? null : (
            <Link to={PATHS.login} className="btn btn--outline">
              <img src={loginIcon} alt="" width="20" height="20" />
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
