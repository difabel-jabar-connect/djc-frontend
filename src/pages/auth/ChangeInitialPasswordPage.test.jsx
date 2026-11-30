import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { SESSION_STORAGE_KEY } from '@/features/auth/session';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';

const tempProvider = {
  id: '22222222-2222-4222-8222-222222222201',
  name: 'Deni Setiawan',
  email: 'deni@djc.test',
  role: 'provider',
  must_change_password: true,
};

const tempCustomer = {
  id: '11111111-1111-4111-8111-111111111101',
  name: 'Ani Wijaya',
  email: 'ani@djc.test',
  role: 'customer',
  must_change_password: true,
};

const tempAdmin = {
  id: '33333333-3333-4333-8333-333333333301',
  name: 'Sari Pengelola',
  email: 'admin@djc.test',
  role: 'admin',
  must_change_password: true,
};

const putPasswordCalls = () =>
  fakeApi.calls.filter((c) => c.method === 'PUT' && c.path === '/me/password');

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('Ganti kata sandi awal (#55, QA-02 R-10)', () => {
  it('mengarahkan akun bersandi sementara dari dasbor penyedia, pelanggan, admin, pengelola, dan booking ke halaman Ganti Kata Sandi', async () => {
    const providerRun = renderAt('/dashboard/provider', { user: tempProvider });
    await waitFor(() =>
      expect(providerRun.router.state.location.pathname).toBe('/ganti-kata-sandi'),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Ganti Kata Sandi Awal' })).toBeVisible();
    // Tidak ada tautan keluar ke Beranda di footer saat sandi wajib diganti.
    expect(screen.queryByRole('link', { name: /kembali ke beranda/i })).not.toBeInTheDocument();
    providerRun.unmount();

    const customerRun = renderAt('/bookings', { user: tempCustomer });
    await waitFor(() =>
      expect(customerRun.router.state.location.pathname).toBe('/ganti-kata-sandi'),
    );
    customerRun.unmount();

    const bookingRun = renderAt('/pesan/rizki-maulana', { user: tempCustomer });
    await waitFor(() =>
      expect(bookingRun.router.state.location.pathname).toBe('/ganti-kata-sandi'),
    );
    bookingRun.unmount();

    const adminRun = renderAt('/admin', { user: tempAdmin });
    await waitFor(() => expect(adminRun.router.state.location.pathname).toBe('/ganti-kata-sandi'));
    adminRun.unmount();

    const pengelolaRun = renderAt('/pengelola', { user: tempAdmin });
    await waitFor(() =>
      expect(pengelolaRun.router.state.location.pathname).toBe('/ganti-kata-sandi'),
    );
    pengelolaRun.unmount();
  });

  it('login akun bersandi sementara langsung diarahkan ke /ganti-kata-sandi', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ data: { user: tempProvider } }, 200)),
    );
    const user = userEvent.setup();
    const { router } = renderAt({
      pathname: '/login',
      state: { from: '/pesan/rizki-maulana' },
    });

    await user.type(screen.getByLabelText(/^email/i), 'deni@djc.test');
    await user.type(screen.getByLabelText(/^kata sandi/i), 'Sementara123');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/ganti-kata-sandi'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ganti Kata Sandi Awal' }),
    ).toBeVisible();
  });

  it('akun suspended dengan must_change_password tidak terjebak deadlock di /ganti-kata-sandi', async () => {
    const suspendedProvider = { ...tempProvider, status: 'suspended' };
    const { router } = renderAt('/ganti-kata-sandi', { user: suspendedProvider });
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/provider'));
  });

  it('memvalidasi isian kosong, sandi lemah, sandi sama, dan konfirmasi tidak cocok', async () => {
    const user = userEvent.setup();
    renderAt('/ganti-kata-sandi', { user: tempProvider });

    const currentInput = screen.getByLabelText(/^kata sandi sementara/i);
    const nextInput = screen.getByLabelText(/^kata sandi baru/i);
    const confirmInput = screen.getByLabelText(/^konfirmasi kata sandi baru/i);

    expect(currentInput).toHaveAttribute('autocomplete', 'current-password');
    expect(currentInput).toHaveAttribute('maxlength', '72');
    expect(nextInput).toHaveAttribute('maxlength', '72');

    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));
    expect(screen.getByText('Kata sandi sementara wajib diisi.')).toBeInTheDocument();
    expect(screen.getByText('Kata sandi baru wajib diisi.')).toBeInTheDocument();
    expect(screen.getByText('Ulangi kata sandi baru.')).toBeInTheDocument();
    expect(currentInput).toHaveFocus();

    // Sandi lemah & konfirmasi tidak sama; mengetik menghapus error field terkait.
    await user.type(currentInput, 'Sementara123');
    expect(screen.queryByText('Kata sandi sementara wajib diisi.')).not.toBeInTheDocument();
    await user.type(nextInput, 'lemah');
    await user.type(confirmInput, 'beda');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));
    expect(
      screen.getByText('Kata sandi baru belum memenuhi semua syarat di bawah.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Kata sandi tidak sama.')).toBeInTheDocument();

    // Sandi baru sama dengan sandi sementara.
    await user.clear(nextInput);
    await user.clear(confirmInput);
    await user.type(nextInput, 'Sementara123');
    await user.type(confirmInput, 'Sementara123');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));
    expect(
      screen.getByText('Kata sandi baru harus berbeda dari kata sandi sementara.'),
    ).toBeInTheDocument();
    expect(putPasswordCalls()).toHaveLength(0);
  });

  it('berhasil mengganti lalu masuk ke dasbor penyedia', async () => {
    fakeApi.account.password = 'Sementara123';
    const user = userEvent.setup();
    const { router } = renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.type(screen.getByLabelText(/^kata sandi sementara/i), 'Sementara123');
    await user.type(screen.getByLabelText(/^kata sandi baru/i), 'BaruSekali9');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi baru/i), 'BaruSekali9');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/provider'));
    expect(putPasswordCalls()[0].body).toEqual({
      current_password: 'Sementara123',
      new_password: 'BaruSekali9',
    });
    expect(fakeApi.account.password).toBe('BaruSekali9');
    expect(JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY)).must_change_password).toBe(
      false,
    );
  });

  it('kata sandi sementara salah menandai aria-invalid, memfokuskan field, dan tetap di halaman', async () => {
    fakeApi.account.password = 'Sementara123';
    const user = userEvent.setup();
    const { router } = renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.type(screen.getByLabelText(/^kata sandi sementara/i), 'SalahSekali1');
    await user.type(screen.getByLabelText(/^kata sandi baru/i), 'BaruSekali9');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi baru/i), 'BaruSekali9');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));

    expect(await screen.findByText('Kata sandi saat ini salah.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Periksa lagi isian yang ditandai.');
    const currentInput = screen.getByLabelText(/^kata sandi sementara/i);
    expect(currentInput).toHaveAttribute('aria-invalid', 'true');
    expect(currentInput).toHaveFocus();
    expect(router.state.location.pathname).toBe('/ganti-kata-sandi');
  });

  it('respons 401 saat simpan mengeluarkan sesi dan mengarahkan ke halaman Masuk', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: tempProvider } }, 200);
        if (url.endsWith('/me/password') && init?.method === 'PUT') {
          return jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Sesi habis.' } }, 401);
        }
        return jsonResponse({ data: { ok: true } }, 200);
      }),
    );
    const user = userEvent.setup();
    const { router } = renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.type(screen.getByLabelText(/^kata sandi sementara/i), 'Sementara123');
    await user.type(screen.getByLabelText(/^kata sandi baru/i), 'BaruSekali9');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi baru/i), 'BaruSekali9');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    await waitFor(() => expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull());
  });

  it('error non-field (429 / PASSWORD_NOT_SET) memfokuskan alert dan memberi jalan keluar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.endsWith('/auth/me')) return jsonResponse({ data: { user: tempProvider } }, 200);
        return jsonResponse(
          {
            error: {
              code: 'PASSWORD_NOT_SET',
              message: 'Akun ini belum memiliki kata sandi.',
            },
          },
          400,
        );
      }),
    );
    const user = userEvent.setup();
    renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.type(screen.getByLabelText(/^kata sandi sementara/i), 'Sementara123');
    await user.type(screen.getByLabelText(/^kata sandi baru/i), 'BaruSekali9');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi baru/i), 'BaruSekali9');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/belum memiliki kata sandi/i);
    expect(screen.getByRole('link', { name: /lupa kata sandi/i })).toHaveAttribute(
      'href',
      '/lupa-kata-sandi',
    );
    await waitFor(() => expect(alert).toHaveFocus());
  });

  it('tombol Keluar mengakhiri sesi dan mengarahkan ke Beranda', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.click(screen.getByRole('button', { name: 'Keluar' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(
      fakeApi.calls.some((call) => call.method === 'POST' && call.path === '/auth/logout'),
    ).toBe(true);
  });

  it('akun tanpa penanda yang membuka halaman ini diarahkan ke halaman awal perannya', async () => {
    const { router } = renderAt('/ganti-kata-sandi', {
      user: { ...tempProvider, must_change_password: false },
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/provider'));
  });

  it('tamu yang membuka halaman ini diminta masuk', async () => {
    const { router } = renderAt('/ganti-kata-sandi');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});
