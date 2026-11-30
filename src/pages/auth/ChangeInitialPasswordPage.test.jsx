import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';

const tempProvider = {
  id: '22222222-2222-4222-8222-222222222201',
  name: 'Deni Setiawan',
  email: 'deni@djc.test',
  role: 'provider',
  must_change_password: true,
};

const putPasswordCalls = () =>
  fakeApi.calls.filter((c) => c.method === 'PUT' && c.path === '/me/password');

describe('Ganti kata sandi awal (#55, QA-02 R-10)', () => {
  it('mengarahkan akun bersandi sementara dari dasbor penyedia ke halaman Ganti Kata Sandi', async () => {
    const { router } = renderAt('/dashboard/provider', { user: tempProvider });
    await waitFor(() => expect(router.state.location.pathname).toBe('/ganti-kata-sandi'));
    expect(screen.getByRole('heading', { level: 1, name: 'Ganti Kata Sandi Awal' })).toBeVisible();
  });

  it('gerbang juga berlaku untuk rute pelanggan', async () => {
    const { router } = renderAt('/bookings', {
      user: {
        id: '11111111-1111-4111-8111-111111111101',
        name: 'Ani Wijaya',
        email: 'ani@djc.test',
        role: 'customer',
        must_change_password: true,
      },
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/ganti-kata-sandi'));
  });

  it('memvalidasi isian kosong, memfokuskan kata sandi sementara, dan tidak memanggil API', async () => {
    const user = userEvent.setup();
    renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));

    expect(screen.getByText('Kata sandi sementara wajib diisi.')).toBeInTheDocument();
    expect(screen.getByText('Kata sandi baru wajib diisi.')).toBeInTheDocument();
    expect(screen.getByText('Ulangi kata sandi baru.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^kata sandi sementara/i)).toHaveFocus();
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
    expect(JSON.parse(sessionStorage.getItem('djc.session')).must_change_password).toBe(false);
  });

  it('kata sandi sementara salah menampilkan pesan backend dan tetap di halaman', async () => {
    fakeApi.account.password = 'Sementara123';
    const user = userEvent.setup();
    const { router } = renderAt('/ganti-kata-sandi', { user: tempProvider });

    await user.type(screen.getByLabelText(/^kata sandi sementara/i), 'SalahSekali1');
    await user.type(screen.getByLabelText(/^kata sandi baru/i), 'BaruSekali9');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi baru/i), 'BaruSekali9');
    await user.click(screen.getByRole('button', { name: 'Simpan Kata Sandi Baru' }));

    expect(await screen.findByText('Kata sandi saat ini salah.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Periksa lagi isian yang ditandai.');
    expect(router.state.location.pathname).toBe('/ganti-kata-sandi');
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
