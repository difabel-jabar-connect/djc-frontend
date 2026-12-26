import { Link, NavLink, useLocation } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { PATHS } from '@/routes/paths';
import { HomeIcon, InfoIcon, ReceiptIcon, SearchIcon } from '@/components/ui/icons';

const HIDDEN_PATH_RE = /^\/bookings\/[^/]+\/(pembayaran|chat)/;

const BASE_ITEMS = [
  { to: PATHS.home, label: 'Beranda', icon: HomeIcon, end: true },
  { to: PATHS.services, label: 'Cari', icon: SearchIcon, sections: ['/provider/', '/pesan/'] },
  { to: PATHS.about, label: 'Tentang', icon: InfoIcon },
];

const CUSTOMER_ITEMS = [
  BASE_ITEMS[0],
  BASE_ITEMS[1],
  { to: PATHS.customerBookings, label: 'Pesanan', icon: ReceiptIcon },
  BASE_ITEMS[2],
];

const PROVIDER_ITEMS = [
  { to: PATHS.providerDashboard, label: 'Dasbor', icon: HomeIcon },
  BASE_ITEMS[2],
];

export default function MobileTabBar() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (pathname.startsWith('/pesan/') || HIDDEN_PATH_RE.test(pathname)) {
    return null;
  }

  const items =
    user?.role === 'customer'
      ? CUSTOMER_ITEMS
      : user?.role === 'provider'
        ? PROVIDER_ITEMS
        : BASE_ITEMS;

  return (
    <nav className="tab-bar" aria-label="Menu bawah">
      <ul className="tab-bar__list">
        {items.map(({ to, label, icon: Icon, end, sections }) => {
          const content = (
            <>
              <span className="tab-bar__icon" aria-hidden="true">
                <Icon size={22} />
              </span>
              <span className="tab-bar__label">{label}</span>
            </>
          );

          return (
            <li key={to}>
              {sections?.some((prefix) => pathname.startsWith(prefix)) ? (
                <Link to={to} className="tab-bar__link active" aria-current="page">
                  {content}
                </Link>
              ) : (
                <NavLink to={to} end={end} className="tab-bar__link">
                  {content}
                </NavLink>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
