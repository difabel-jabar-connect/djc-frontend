import { Link, useLocation, useRouteError } from 'react-router';
import { useEffect } from 'react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PATHS } from '@/routes/paths';

/**
 * `errorElement` rute: pesan ramah bila halaman gagal dirender, tanpa stack trace mentah.
 * Detail teknis hanya ditulis ke konsol. `standalone` = dipasang di luar layout, sehingga
 * halaman ini menyediakan <main> sendiri.
 */
export default function RouteErrorPage({
  title = 'Halaman belum bisa ditampilkan',
  message = 'Terjadi kendala saat membuka halaman ini. Data Anda tetap aman.',
  backTo = PATHS.home,
  backLabel = 'Kembali ke beranda',
  standalone = false,
}) {
  const error = useRouteError();
  const { pathname } = useLocation();
  useDocumentTitle(title);

  useEffect(() => {
    console.error('Halaman gagal dirender:', pathname, error);
  }, [error, pathname]);

  const content = (
    <section className="container page" aria-labelledby="page-title">
      <div role="alert">
        <h1 id="page-title">{title}</h1>
        <p className="lead">{message}</p>
      </div>
      <p className="page__actions">
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
          Muat ulang halaman
        </button>
        <Link to={backTo} className="btn btn--outline">
          {backLabel}
        </Link>
      </p>
    </section>
  );

  return standalone ? <main id="main-content">{content}</main> : content;
}
