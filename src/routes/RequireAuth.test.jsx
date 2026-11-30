import { StrictMode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/routes/routes';
import { AuthProvider } from '@/context/AuthContext';
import { useAuth } from '@/context/useAuth';
import { CustomerProvider } from '@/context/CustomerContext';
import { fakeApi, fakeFetch } from '@/test/fakeApi';

/** Render seperti tab baru: AuthProvider tanpa initialUser sehingga memanggil GET /auth/me. */
function renderFreshTab(path, { strict = false } = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const tree = (
    <AuthProvider>
      <CustomerProvider>
        <RouterProvider router={router} />
      </CustomerProvider>
    </AuthProvider>
  );
  render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { router };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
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
const backendAdmin = {
  id: '33333333-3333-4333-8333-333333333301',
  name: 'Pengelola UPTD',
  email: 'admin@djc.test',
  role: 'admin',
};

describe('Rute terlindungi di tab baru (#42)', () => {
  it('menunggu GET /auth/me lalu menampilkan halaman bila cookie sesi masih berlaku', async () => {
    sessionStorage.clear();
    fakeApi.sessionUser = backendCustomer;
    const { router } = renderFreshTab('/bookings');

    expect(screen.getByText('Memeriksa sesi Anda…')).toBeVisible();
    expect(router.state.location.pathname).toBe('/bookings');
    expect(screen.queryByRole('link', { name: /masuk/i })).toBeNull();

    expect(await screen.findByRole('heading', { level: 1, name: 'Pesanan Saya' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/bookings');
    expect(screen.queryByText('Memeriksa sesi Anda…')).toBeNull();
    expect(fakeApi.calls.some((c) => c.method === 'GET' && c.path === '/auth/me')).toBe(true);
  });

  it('mengarahkan ke halaman Masuk hanya setelah /auth/me menolak sesi (deferred)', async () => {
    sessionStorage.clear();
    const gate = deferred();
    const fetchSpy = vi.fn((input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/auth/me')) return gate.promise;
      return fakeFetch(input, init);
    });
    vi.stubGlobal('fetch', fetchSpy);

    try {
      const { router } = renderFreshTab('/bookings?status=selesai');
      expect(screen.getByText('Memeriksa sesi Anda…')).toBeVisible();
      expect(router.state.location.pathname).toBe('/bookings');

      gate.resolve(
        new Response(
          JSON.stringify({
            error: { code: 'UNAUTHENTICATED', message: 'Silakan masuk terlebih dahulu.' },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      expect(
        await screen.findByRole('heading', { level: 1, name: /selamat datang kembali/i }),
      ).toBeVisible();
      expect(router.state.location.pathname).toBe('/login');
      expect(router.state.location.search).toBe('');
      expect(router.state.location.state).toEqual({ from: '/bookings?status=selesai' });
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/auth/me'),
        expect.any(Object),
      );
    } finally {
      vi.stubGlobal('fetch', vi.fn(fakeFetch));
    }
  });

  it('mengarahkan ke halaman Masuk bila backend tidak terjangkau dan tab belum punya sesi', async () => {
    sessionStorage.clear();
    const gate = deferred();
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.includes('/auth/me')) return gate.promise;
        return fakeFetch(input, init);
      }),
    );

    try {
      const { router } = renderFreshTab('/bookings');
      expect(screen.getByText('Memeriksa sesi Anda…')).toBeVisible();
      expect(router.state.location.pathname).toBe('/bookings');

      gate.reject(new TypeError('Failed to fetch'));

      expect(
        await screen.findByRole('heading', { level: 1, name: /selamat datang kembali/i }),
      ).toBeVisible();
      expect(router.state.location.pathname).toBe('/login');
    } finally {
      vi.stubGlobal('fetch', vi.fn(fakeFetch));
    }
  });

  it('langsung menampilkan halaman bila tab ini sudah punya cache sesi', async () => {
    sessionStorage.setItem('djc.session', JSON.stringify(backendCustomer));
    fakeApi.sessionUser = backendCustomer;
    renderFreshTab('/bookings');

    expect(screen.getByRole('heading', { level: 1, name: 'Pesanan Saya' })).toBeVisible();
    expect(screen.queryByText('Memeriksa sesi Anda…')).toBeNull();

    await waitFor(() => {
      expect(fakeApi.calls.some((c) => c.method === 'GET' && c.path === '/auth/me')).toBe(true);
      expect(fakeApi.calls.some((c) => c.method === 'GET' && c.path === '/bookings')).toBe(true);
    });
  });

  it('mengarahkan ke /login membawa tujuan jika cache sesi tab ditolak 401 oleh /auth/me', async () => {
    sessionStorage.setItem('djc.session', JSON.stringify(backendCustomer));
    fakeApi.sessionUser = null;
    const { router } = renderFreshTab('/bookings?status=berjalan');

    expect(
      await screen.findByRole('heading', { level: 1, name: /selamat datang kembali/i }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ from: '/bookings?status=berjalan' });
  });

  it('mengarahkan ke dasbor sesuai peran setelah verifikasi bila peran tidak cocok', async () => {
    sessionStorage.clear();
    fakeApi.sessionUser = backendProvider;
    const { router } = renderFreshTab('/bookings');

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/provider'));
  });

  it('tab baru /dashboard/provider dan /admin menjaga landmark main saat checking & terbuka dalam StrictMode', async () => {
    sessionStorage.clear();
    fakeApi.sessionUser = backendProvider;
    const { router: providerRouter } = renderFreshTab('/dashboard/provider', { strict: true });

    expect(document.querySelector('main#main-content')).not.toBeNull();
    expect(screen.getByText('Memeriksa sesi Anda…')).toBeVisible();
    await waitFor(() => expect(providerRouter.state.location.pathname).toBe('/dashboard/provider'));
    expect(await screen.findByRole('heading', { level: 1 })).toBeVisible();

    sessionStorage.clear();
    fakeApi.sessionUser = backendAdmin;
    const { router: adminRouter } = renderFreshTab('/admin', { strict: true });
    await waitFor(() => expect(adminRouter.state.location.pathname).toBe('/admin'));
    expect(await screen.findByRole('navigation', { name: /menu admin/i })).toBeVisible();
  });

  it('tidak menampilkan SAMPLE_BOOKINGS pada tab baru pelanggan backend saat /bookings sedang memuat atau gagal', async () => {
    sessionStorage.clear();
    fakeApi.sessionUser = backendCustomer;
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.includes('/bookings')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Server sibuk.' } }),
              { status: 500, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return fakeFetch(input, init);
      }),
    );

    try {
      renderFreshTab('/bookings');
      expect(await screen.findByRole('heading', { level: 1, name: 'Pesanan Saya' })).toBeVisible();
      expect(await screen.findByRole('alert')).toHaveTextContent(/server sibuk/i);
      expect(screen.queryByText('BK-0012')).toBeNull();
      expect(screen.queryByText('BK-0011')).toBeNull();
    } finally {
      vi.stubGlobal('fetch', vi.fn(fakeFetch));
    }
  });

  it('mencegah race condition: 401 lama tidak menghapus sesi signIn baru dan 200 lama tidak menghidupkan sesi setelah signOut', async () => {
    sessionStorage.clear();
    const me1 = deferred();
    const me2 = deferred();
    let callCount = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.includes('/auth/me')) {
          callCount += 1;
          return callCount === 1 ? me1.promise : me2.promise;
        }
        return fakeFetch(input, init);
      }),
    );

    let apiRef;
    function Harness() {
      apiRef = useAuth();
      return <p data-testid="who">{apiRef.user?.name ?? 'tamu'}</p>;
    }

    try {
      const first = render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );
      act(() => {
        apiRef.signIn(backendCustomer);
      });
      expect(screen.getByTestId('who')).toHaveTextContent('Ani Wijaya');

      await act(async () => {
        me1.resolve(
          new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'Expired' } }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
        await Promise.resolve();
      });
      expect(screen.getByTestId('who')).toHaveTextContent('Ani Wijaya');
      first.unmount();

      sessionStorage.setItem('djc.session', JSON.stringify(backendCustomer));
      render(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );
      await act(async () => {
        await apiRef.signOut();
      });
      expect(screen.getByTestId('who')).toHaveTextContent('tamu');

      await act(async () => {
        me2.resolve(
          new Response(JSON.stringify({ data: { user: backendCustomer } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
        await Promise.resolve();
      });
      expect(screen.getByTestId('who')).toHaveTextContent('tamu');
    } finally {
      vi.stubGlobal('fetch', vi.fn(fakeFetch));
    }
  });

  it('Keluar setelah sesi terverifikasi kembali ke Beranda tanpa singgah di /login', async () => {
    sessionStorage.clear();
    const user = userEvent.setup();
    fakeApi.sessionUser = backendCustomer;
    const { router } = renderFreshTab('/bookings');
    const visited = [];
    const unsubscribe = router.subscribe((state) => visited.push(state.location.pathname));

    try {
      await screen.findByRole('heading', { level: 1, name: 'Pesanan Saya' });
      await user.click(screen.getByRole('button', { name: /menu akun ani wijaya/i }));
      await user.click(screen.getByRole('button', { name: 'Keluar' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(visited).not.toContain('/login');
      expect(sessionStorage.getItem('djc.auth.from')).toBeNull();
      expect(fakeApi.calls.some((c) => c.method === 'POST' && c.path === '/auth/logout')).toBe(
        true,
      );
    } finally {
      unsubscribe();
    }
  });

  it('membuka halaman terlindungi lagi setelah Keluar tanpa reload meminta Masuk', async () => {
    sessionStorage.clear();
    const user = userEvent.setup();
    fakeApi.sessionUser = backendCustomer;
    const { router } = renderFreshTab('/bookings');

    await screen.findByRole('heading', { level: 1, name: 'Pesanan Saya' });
    await user.click(screen.getByRole('button', { name: /menu akun ani wijaya/i }));
    await user.click(screen.getByRole('button', { name: 'Keluar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));

    await act(() => router.navigate('/profil'));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.state).toEqual({ from: '/profil' });
  });
});
