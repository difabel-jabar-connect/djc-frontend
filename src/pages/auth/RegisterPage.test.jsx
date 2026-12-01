import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderAt } from '@/test/renderWithRouter';

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

async function fillCommon(user, { password = 'Rahasia123!' } = {}) {
  await user.type(screen.getByLabelText(/nama lengkap/i), 'Rina Amalia');
  await user.type(screen.getByLabelText(/^email/i), 'rina.amalia@gmail.com');
  await user.type(screen.getByLabelText(/nomor hp/i), '081234567890');
  await user.type(screen.getByLabelText(/^kata sandi/i), password);
  await user.type(screen.getByLabelText(/^konfirmasi kata sandi/i), password);
  await user.click(screen.getByRole('checkbox', { name: /saya menyetujui/i }));
}

describe('Halaman Daftar', () => {
  it('hanya formulir Pengguna dengan informasi cara menjadi mitra', () => {
    renderAt('/register');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/kota\/kabupaten domisili/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Daftar' })).toBeInTheDocument();
    expect(screen.getByText(/dibuat oleh pengelola uptd ppsghd/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pelajari kemitraan' })).toHaveAttribute(
      'href',
      '/tentang#kontak',
    );
  });

  it('tautan lama ?peran=mitra tetap menampilkan formulir Pengguna', () => {
    renderAt('/register?peran=mitra');
    expect(screen.queryByLabelText(/kota\/kabupaten domisili/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/kategori keahlian/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Daftar sebagai Mitra' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Daftar' })).toBeInTheDocument();
    expect(screen.getByText(/dibuat oleh pengelola uptd ppsghd/i)).toBeInTheDocument();
  });

  it('memvalidasi isian dan memfokuskan field pertama yang salah', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt('/register');

    await user.click(screen.getByRole('button', { name: 'Daftar' }));
    expect(screen.getByText('Nama lengkap wajib diisi.')).toBeInTheDocument();
    expect(screen.queryByText('Pilih kategori keahlian.')).not.toBeInTheDocument();
    expect(screen.getByText(/perlu menyetujui/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/nama lengkap/i)).toHaveFocus();

    await user.type(screen.getByLabelText(/^kata sandi/i), 'abc');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi/i), 'abd');
    expect(screen.getByText('Kata sandi minimal 8 karakter.')).toBeInTheDocument();
    expect(screen.getByText('Konfirmasi kata sandi tidak sama.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('menampilkan kekuatan kata sandi', async () => {
    const user = userEvent.setup();
    renderAt('/register');
    expect(screen.getByText(/kekuatan sandi/i)).toHaveTextContent('belum diisi');
    await user.type(screen.getByLabelText(/^kata sandi/i), 'abcdefg1');
    expect(screen.getByText(/kekuatan sandi/i)).toHaveTextContent('sedang');
    await user.type(screen.getByLabelText(/^kata sandi/i), '!');
    expect(screen.getByText(/kekuatan sandi/i)).toHaveTextContent('kuat');
  });

  it('tautan lama ?peran=mitra mendaftar sebagai customer tanpa kota dan kategori', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { id: 7 } }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const { router } = renderAt('/register?peran=mitra');

    await fillCommon(user);
    await user.click(screen.getByRole('button', { name: 'Daftar' }));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/auth/register');
    expect(JSON.parse(init.body)).toEqual({
      role: 'customer',
      name: 'Rina Amalia',
      email: 'rina.amalia@gmail.com',
      phone: '+6281234567890',
      password: 'Rahasia123!',
    });
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/register/berhasil'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pendaftaran Berhasil!' }),
    ).toBeVisible();
    expect(screen.getByText('rina•••@gmail.com')).toBeInTheDocument();
    expect(screen.queryByText(/menunggu verifikasi pengelola/i)).not.toBeInTheDocument();
  });

  it('daftar Pengguna tidak menampilkan kotak khusus Mitra; email terdaftar → pesan 409', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'EMAIL_TAKEN', message: 'Email exists' } }, 409),
        )
        .mockResolvedValueOnce(jsonResponse({ data: { id: 8 } }, 201)),
    );
    const user = userEvent.setup();
    renderAt('/register');
    await fillCommon(user);

    await user.click(screen.getByRole('button', { name: 'Daftar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/email ini sudah terdaftar/i);

    await user.click(screen.getByRole('button', { name: 'Daftar' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pendaftaran Berhasil!' }),
    ).toBeVisible();
    expect(screen.queryByText(/menunggu verifikasi pengelola/i)).not.toBeInTheDocument();
  });

  it('menolak nama 1 huruf dan menampilkan rincian error validasi backend (400)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Input tidak valid.',
            details: [{ field: 'phone', message: 'Format nomor HP tidak sesuai.' }],
          },
        },
        400,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderAt('/register');

    await user.type(screen.getByLabelText(/nama lengkap/i), 'A');
    await user.click(screen.getByRole('button', { name: 'Daftar' }));
    expect(screen.getByText('Nama lengkap minimal 2 karakter.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/nama lengkap/i), 'hmad');
    await user.type(screen.getByLabelText(/^email/i), 'ahmad@gmail.com');
    await user.type(screen.getByLabelText(/nomor hp/i), '081234567890');
    await user.type(screen.getByLabelText(/^kata sandi/i), 'Rahasia123!');
    await user.type(screen.getByLabelText(/^konfirmasi kata sandi/i), 'Rahasia123!');
    await user.click(screen.getByRole('checkbox', { name: /saya menyetujui/i }));
    await user.click(screen.getByRole('button', { name: 'Daftar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/format nomor hp tidak sesuai/i);
  });

  it('meneruskan redirect pemesanan (state.from) sampai tombol Masuk di halaman berhasil', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ data: { id: 9 } }, 201)));
    const user = userEvent.setup();
    const { router } = renderAt({
      pathname: '/register',
      state: { from: '/pesan/deni-setiawan' },
    });

    expect(screen.getByText(/pemesanan dilanjutkan ke detail pesanan/i)).toBeInTheDocument();
    await fillCommon(user);
    await user.click(screen.getByRole('button', { name: 'Daftar' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/register/berhasil'));
    await user.click(await screen.findByRole('link', { name: /masuk sekarang/i }));
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.state).toEqual({ from: '/pesan/deni-setiawan' });
  });
});

describe('Halaman Pendaftaran Berhasil', () => {
  it('dibuka langsung tanpa data pendaftaran menampilkan teks umum', () => {
    renderAt('/register/berhasil');
    expect(screen.getByText(/akun anda sudah aktif/i)).toBeInTheDocument();
    // Backend tidak mengirim email verifikasi saat registrasi (issue #45).
    expect(document.body).not.toHaveTextContent(/tautan verifikasi/i);
    expect(screen.queryByRole('button', { name: /kirim ulang/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /masuk sekarang/i })).toHaveAttribute('href', '/login');
  });
});
