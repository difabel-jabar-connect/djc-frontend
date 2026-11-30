import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/routes/routes';
import { AuthProvider } from '@/context/AuthContext';
import { CustomerProvider } from '@/context/CustomerContext';
import { fakeApi } from '@/test/fakeApi';

/** Render seperti tab baru: AuthProvider tanpa initialUser sehingga memanggil GET /auth/me. */
function renderFreshTab(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AuthProvider>
      <CustomerProvider>
        <RouterProvider router={router} />
      </CustomerProvider>
    </AuthProvider>,
  );
  return { router };
}

const backendCustomer = {
  id: '11111111-1111-4111-8111-111111111101',
  name: 'Ani Wijaya',
  email: 'ani@djc.test',
  role: 'customer',
};
const backendProvider = {
  id: '22222222-2222-4222-8222-222222222201',
  name: 'Deni Setiawan',
  email: 'deni@djc.test',
  role: 'provider',
};

describe('Rute terlindungi di tab baru (#42)', () => {
  it('menunggu GET /auth/me lalu menampilkan halaman bila cookie sesi masih berlaku', async () => {
    sessionStorage.clear();
    fakeApi.sessionUser = backendCustomer;
    const { router } = renderFreshTab('/bookings');

    expect(screen.getByText('Memeriksa sesi Anda…')).toBeVisible();
    expect(router.state.location.pathname).toBe('/bookings');

    expect(await screen.findByRole('heading', { level: 1, name: 'Pesanan Saya' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/bookings');
    expect(screen.queryByText('Memeriksa sesi Anda…')).toBeNull();
    expect(fakeApi.calls.some((c) => c.method === 'GET' && c.path === '/auth/me')).toBe(true);
  });

  it('mengarahkan ke halaman Masuk setelah /auth/me menolak sesi', async () => {
    sessionStorage.clear();
    const { router } = renderFreshTab('/bookings?status=selesai');

    expect(
      await screen.findByRole('heading', { level: 1, name: /selamat datang kembali/i }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toEqual({ from: '/bookings?status=selesai' });
  });

  it('mengarahkan ke halaman Masuk bila backend tidak terjangkau dan tab belum punya sesi', async () => {
    sessionStorage.clear();
    fakeApi.offline = true;
    const { router } = renderFreshTab('/bookings');

    expect(
      await screen.findByRole('heading', { level: 1, name: /selamat datang kembali/i }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('langsung menampilkan halaman bila tab ini sudah punya cache sesi', () => {
    sessionStorage.setItem('djc.session', JSON.stringify(backendCustomer));
    fakeApi.sessionUser = backendCustomer;
    renderFreshTab('/bookings');

    expect(screen.getByRole('heading', { level: 1, name: 'Pesanan Saya' })).toBeVisible();
    expect(screen.queryByText('Memeriksa sesi Anda…')).toBeNull();
  });

  it('mengarahkan ke dasbor sesuai peran setelah verifikasi bila peran tidak cocok', async () => {
    sessionStorage.clear();
    fakeApi.sessionUser = backendProvider;
    const { router } = renderFreshTab('/bookings');

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/provider'));
  });

  it('Keluar setelah sesi terverifikasi kembali ke Beranda tanpa menyimpan tujuan lama', async () => {
    sessionStorage.clear();
    const user = userEvent.setup();
    fakeApi.sessionUser = backendCustomer;
    const { router } = renderFreshTab('/bookings');

    await screen.findByRole('heading', { level: 1, name: 'Pesanan Saya' });
    await user.click(screen.getByRole('button', { name: /menu akun ani wijaya/i }));
    await user.click(screen.getByRole('button', { name: 'Keluar' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(sessionStorage.getItem('djc.auth.from')).toBeNull();
    expect(fakeApi.calls.some((c) => c.method === 'POST' && c.path === '/auth/logout')).toBe(true);
  });
});
