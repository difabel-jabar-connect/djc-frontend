import { StrictMode, useRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router';
import StandaloneLayout from '@/layouts/StandaloneLayout';
import { useRouteFocus } from './useRouteFocus';

function OtherLayout() {
  const mainRef = useRef(null);
  useRouteFocus(mainRef);
  return (
    <div>
      <main id="main-content" ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

function createTestRouter(initialPath) {
  return createMemoryRouter(
    [
      {
        element: <StandaloneLayout />,
        children: [
          {
            path: '/masuk',
            element: (
              <main id="main-content" tabIndex={-1}>
                <h1>Masuk</h1>
                <Link to="/beranda">Ke Beranda</Link>
                <Link to="/berhasil">Ke Berhasil</Link>
              </main>
            ),
          },
          {
            path: '/berhasil',
            element: (
              <main id="main-content" tabIndex={-1}>
                <h1>Pendaftaran Berhasil</h1>
              </main>
            ),
          },
        ],
      },
      {
        element: <OtherLayout />,
        children: [
          {
            path: '/beranda',
            element: (
              <>
                <h1>Beranda</h1>
                <Link to="/masuk">Ke Masuk</Link>
              </>
            ),
          },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  );
}

describe('useRouteFocus', () => {
  it('render awal (POP) tidak memindahkan fokus ke main', () => {
    const router = createTestRouter('/beranda');
    render(<RouterProvider router={router} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Beranda' })).toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveFocus();
  });

  it('render awal (POP) di StandaloneLayout tidak memindahkan fokus ke main', () => {
    const router = createTestRouter('/masuk');
    render(<RouterProvider router={router} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Masuk' })).toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveFocus();
  });

  it('navigasi PUSH ke rute dengan layout lain memfokuskan main (termasuk di StrictMode)', async () => {
    const user = userEvent.setup();
    const router = createTestRouter('/masuk');
    render(
      <StrictMode>
        <RouterProvider router={router} />
      </StrictMode>,
    );

    await user.click(screen.getByRole('link', { name: 'Ke Beranda' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Beranda' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();

    await user.click(screen.getByRole('link', { name: 'Ke Masuk' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Masuk' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('navigasi PUSH antar-halaman di dalam StandaloneLayout memfokuskan main baru', async () => {
    const user = userEvent.setup();
    const router = createTestRouter('/masuk');
    render(<RouterProvider router={router} />);

    await user.click(screen.getByRole('link', { name: 'Ke Berhasil' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pendaftaran Berhasil' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
