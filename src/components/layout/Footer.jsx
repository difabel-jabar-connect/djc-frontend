import { Link } from 'react-router';
import { appName } from '@/config/env';
import logo from '@/assets/icons/logo-footer.svg';
import { SAMPLE_PLATFORM_INFO } from '@/features/admin/settingsData';
import { CATEGORY_PHOTOS } from '@/features/content/photoCredits';
import { PATHS } from '@/routes/paths';

const FOOTER_MENU = [
  { to: PATHS.home, label: 'Beranda' },
  { to: PATHS.services, label: 'Cari Layanan' },
  { to: PATHS.about, label: 'Tentang' },
  { to: `${PATHS.about}#kontak`, label: 'Kontak' },
];

const formatPhoneDisplay = (raw = '') => {
  const digits = String(raw)
    .replace(/\D/g, '')
    .replace(/^62|^0/, '');
  if (!digits) return '';
  const parts = digits.match(/^(\d{3})(\d{4})(\d+)$/);
  return parts ? `+62 ${parts[1]}-${parts[2]}-${parts[3]}` : `+62 ${digits}`;
};

export default function Footer() {
  const credits = Object.values(CATEGORY_PHOTOS);
  const info = SAMPLE_PLATFORM_INFO;
  const phoneDigits = String(info.phone ?? '')
    .replace(/\D/g, '')
    .replace(/^62|^0/, '');
  const phoneDisplay = formatPhoneDisplay(info.phone);

  return (
    <footer className="app-footer">
      <div className="container">
        <Link
          to={PATHS.home}
          className="brand app-footer__brand"
          aria-label={`${appName}, ke beranda`}
        >
          <img src={logo} alt="" width="40" height="40" className="brand__logo" />
          <span className="brand__name" aria-hidden="true">
            {appName}
          </span>
        </Link>

        <div className="app-footer__grid">
          <nav className="app-footer__col" aria-labelledby="footer-menu-title">
            <h2 id="footer-menu-title" className="app-footer__heading">
              Menu
            </h2>
            <ul className="app-footer__menu">
              {FOOTER_MENU.map((item) => (
                <li key={item.label}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="app-footer__col">
            <h2 className="app-footer__heading">Bekerja sama dengan</h2>
            <ul className="app-footer__menu app-footer__partners">
              {info.partners.map((partner) => (
                <li key={partner.id}>
                  <span>{partner.name}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="app-footer__about">
            <h2 className="app-footer__heading">Tentang {appName}</h2>
            <p className="app-footer__tagline">{info.tagline}</p>
            <p>{info.description}</p>
            <p>Dibuat dengan prinsip desain inklusif sesuai WCAG 2.2 AA.</p>
          </div>

          <address className="app-footer__contact">
            <h2 className="app-footer__heading">Kontak</h2>
            <dl className="app-footer__contact-list">
              <div>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${info.email}`}>{info.email}</a>
                </dd>
              </div>
              {phoneDigits && (
                <div>
                  <dt>WhatsApp / Telepon</dt>
                  <dd>
                    <a href={`tel:+62${phoneDigits}`}>{phoneDisplay}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Jam layanan</dt>
                <dd>{info.hours}</dd>
              </div>
              <div>
                <dt>Alamat kantor</dt>
                <dd>{info.address}</dd>
              </div>
            </dl>
          </address>
        </div>

        <p className="app-footer__credits">
          Foto keahlian:{' '}
          {credits.map((photo, i) => (
            <span key={photo.page}>
              <a href={photo.page} target="_blank" rel="noreferrer">
                {photo.title}
              </a>{' '}
              oleh {photo.creator}, {photo.license}
              {i < credits.length - 1 ? '; ' : '. '}
            </span>
          ))}
          Via Wikimedia Commons.
        </p>

        <div className="app-footer__bottom">
          <p>
            © {new Date().getFullYear()} {appName}. Seluruh hak cipta dilindungi.
          </p>
          <a href="#main-content" className="btn btn--on-dark">
            Kembali ke atas
          </a>
        </div>
      </div>
    </footer>
  );
}
