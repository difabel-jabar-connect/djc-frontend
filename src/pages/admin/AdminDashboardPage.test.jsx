import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { fakeApi, fakeFetch } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

const adminSession = { user: DEMO_ACCOUNTS.admin };
const LIVE_ADMIN = {
  id: '99999999-9999-4999-8999-999999999999',
  role: 'admin',
  name: 'Pengelola UPTD PPSGHD',
  email: 'admin@djc.test',
};

describe('Dashboard Admin', () => {
  beforeEach(() => fakeApi.reset());
  afterEach(() => vi.unstubAllGlobals());

  it('melindungi /admin dengan RequireAuth role admin', () => {
    const guest = renderAt('/admin');
    expect(guest.router.state.location.pathname).toBe('/login');
    guest.unmount();

    const customer = renderAt('/admin', { user: DEMO_ACCOUNTS.customer });
    expect(customer.router.state.location.pathname).toBe('/');
    customer.unmount();

    const provider = renderAt('/admin', { user: DEMO_ACCOUNTS.provider });
    expect(provider.router.state.location.pathname).toBe('/dashboard/provider');
  });

  it('menampilkan sapaan, ringkasan, antrean, aktivitas, dan grafik beraksesibel', () => {
    renderAt('/admin', adminSession);
    expect(
      screen.getByRole('heading', { level: 1, name: /selamat datang, andi pratama/i }),
    ).toBeVisible();

    const stats = within(screen.getByRole('region', { name: /ringkasan platform/i }));
    expect(stats.getByText('10')).toBeInTheDocument();
    expect(stats.getByText('2.346')).toBeInTheDocument();
    expect(stats.getByRole('link', { name: /tinjau sekarang/i })).toHaveAttribute(
      'href',
      '/admin/verifikasi',
    );

    // Antrean verifikasi: terlama di atas, maksimal 5 baris.
    const queue = within(screen.getByRole('table', { name: /antrean verifikasi/i }));
    const rows = queue.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent('Rudi Hartono');
    expect(queue.getByRole('link', { name: 'Tinjau pendaftaran Rudi Hartono' })).toHaveAttribute(
      'href',
      '/admin/verifikasi',
    );

    const activity = within(screen.getByRole('region', { name: /aktivitas terbaru/i }));
    expect(activity.getAllByRole('listitem')[0]).toHaveTextContent(
      /andi pratama menyetujui yuni astuti sebagai penyedia/i,
    );

    expect(
      screen.getByRole('img', {
        name: /pesanan harian 28 sep 2026 sampai 27 okt 2026, .*tertinggi 10 pesanan pada 17 okt/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/207 pesanan/)).toBeInTheDocument();

    const todo = within(screen.getByRole('region', { name: /perlu tindakan/i }));
    expect(todo.getByRole('link', { name: 'Buka: Ulasan dilaporkan, 2' })).toHaveAttribute(
      'href',
      '/admin/ulasan?tab=dilaporkan',
    );
    expect(
      todo.getByRole('link', { name: 'Buka: Pesanan menunggu pembayaran, 2' }),
    ).toHaveAttribute('href', '/admin/pesanan?status=menunggu_bayar');
  });

  it('rentang waktu mengubah grafik tren pesanan', async () => {
    const user = userEvent.setup();
    renderAt('/admin', adminSession);
    await user.selectOptions(screen.getByLabelText('Rentang waktu'), '7');
    expect(screen.getByText(/total 7 hari/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /pesanan harian 21 okt 2026 sampai 27 okt 2026/i }),
    ).toBeInTheDocument();
  });

  it('sidebar menandai halaman aktif dan berpindah ke halaman admin lain', async () => {
    const user = userEvent.setup();
    renderAt('/admin', adminSession);
    const nav = screen.getByRole('navigation', { name: /menu admin/i });
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      within(nav).getByRole('link', { name: 'Verifikasi Penyedia 10 menunggu' }),
    ).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Pengaturan' })).toHaveAttribute(
      'href',
      '/admin/pengaturan',
    );

    await user.click(within(nav).getByRole('link', { name: 'Kelola User' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Kelola User' })).toBeVisible();
    expect(within(nav).getByRole('link', { name: 'Kelola User' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('menu akun membuka dan menutup dengan Escape', async () => {
    const user = userEvent.setup();
    renderAt('/admin', adminSession);
    const button = screen.getByRole('button', { name: /andi pratama/i });
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('mode live API: error Tambah Mitra muncul di kolomnya dan fokus ke kolom pertama yang salah', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/admin/user', { user: LIVE_ADMIN });
    await user.click(await screen.findByRole('button', { name: /tambah mitra penyedia/i }));
    const dialog = within(screen.getByRole('dialog', { name: 'Tambah Akun Mitra Penyedia' }));

    await user.type(dialog.getByLabelText(/nama lengkap/i), 'Agus Salim');
    await user.type(dialog.getByLabelText(/email/i), 'agus@djc.test');
    const phone = dialog.getByLabelText(/nomor whatsapp/i);
    // Kolom awal kosong sehingga ketikan tidak tergabung dengan isian bawaan.
    expect(phone).toHaveValue('');
    expect(dialog.getByLabelText(/kota/i)).toHaveValue('');
    await user.type(phone, '0812');
    await user.click(dialog.getByRole('button', { name: 'Buat Akun Mitra' }));

    expect(phone).toBeInvalid();
    expect(phone).toHaveAccessibleDescription(/nomor belum valid/i);
    await waitFor(() => expect(phone).toHaveFocus());
    expect(dialog.getByLabelText(/kata sandi awal/i)).toHaveAccessibleDescription(
      'Kata sandi awal minimal 8 karakter.',
    );
    expect(dialog.getByLabelText(/nama lengkap/i)).toBeValid();
  });

  it('mode live API: Setujui terkunci dengan alasan jelas bila NIK atau titik lokasi belum lengkap', async () => {
    Object.assign(fakeApi.admin.providers[0], { has_nik: false, has_location: false });
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/admin/verifikasi', { user: LIVE_ADMIN });

    expect(await screen.findByText('Kurang: NIK, alamat & titik lokasi peta')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tinjau pendaftaran Yusuf Hidayat' }));
    const drawer = within(screen.getByRole('dialog', { name: 'Yusuf Hidayat' }));
    const approve = drawer.getByRole('button', { name: 'Setujui' });
    expect(approve).toHaveAttribute('aria-disabled', 'true');
    expect(approve).toHaveAccessibleDescription(
      /belum bisa disetujui.*NIK dan alamat & titik lokasi peta/i,
    );
    await user.click(approve);
    expect(screen.queryByRole('dialog', { name: 'Setujui penyedia?' })).not.toBeInTheDocument();
    expect(fakeApi.calls.some((c) => c.path.endsWith('/verify'))).toBe(false);
    // Menolak tetap bisa.
    expect(drawer.getByRole('button', { name: 'Tolak' })).not.toHaveAttribute('aria-disabled');
  });

  it('mode live API: antrean verifikasi diperbarui otomatis tanpa muat ulang halaman', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    renderAt('/admin/verifikasi', { user: LIVE_ADMIN });
    await screen.findByRole('button', { name: 'Tinjau pendaftaran Yusuf Hidayat' });
    expect(screen.queryByText('Mitra Baru Datang')).not.toBeInTheDocument();

    // Pengajuan baru masuk di backend, lalu admin kembali ke tab ini.
    fakeApi.admin.providers = [
      {
        ...fakeApi.admin.providers[0],
        id: '77777777-7777-4777-8777-777777777777',
        display_name: 'Mitra Baru Datang',
        user: { ...fakeApi.admin.providers[0].user, id: 'u-new', name: 'Mitra Baru Datang' },
      },
      ...fakeApi.admin.providers,
    ];
    document.dispatchEvent(new Event('visibilitychange'));
    expect(await screen.findByText('Mitra Baru Datang')).toBeInTheDocument();
  });

  it('mode live API: memuat metrik database, verifikasi penyedia, kelola kategori, moderasi ulasan, dan suspensi user', async () => {
    fakeApi.admin.audit = [
      {
        id: 'aud-1',
        action: 'verify_provider',
        target_type: 'provider_profile',
        target_id: 'aaaa2222-2222-4222-8222-222222222222',
        note: 'Dokumen lengkap.',
        created_at: '2026-10-20T09:00:00.000Z',
        admin: { id: LIVE_ADMIN.id, name: LIVE_ADMIN.name },
      },
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/admin', { user: LIVE_ADMIN });

    // 1. Dashboard memuat metrik dari GET /admin/dashboard dan distribusi 7 status pesanan baru
    expect(await screen.findByText('Yusuf Hidayat')).toBeVisible();
    const stats = within(screen.getByRole('region', { name: /ringkasan platform/i }));
    expect(stats.getByText('7')).toBeInTheDocument();
    expect(stats.getByText('Ditolak: 0')).toBeInTheDocument();
    expect(stats.getByText(/rating 4,8/i)).toBeInTheDocument();
    const activity = within(screen.getByRole('region', { name: /aktivitas terbaru/i }));
    expect((await activity.findAllByRole('listitem'))[0]).toHaveTextContent(
      /pengelola uptd ppsghd menyetujui deni setiawan sebagai penyedia/i,
    );
    const breakdown = within(
      screen.getByRole('list', { name: /distribusi status pesanan database/i }),
    );
    expect(breakdown.getByText('Menunggu pembayaran')).toBeVisible();
    expect(breakdown.getByText('Dibayar, menunggu jadwal')).toBeVisible();
    expect(breakdown.getByText('Sedang dikerjakan')).toBeVisible();
    expect(breakdown.getByText('Selesai')).toBeVisible();
    expect(breakdown.getByText('Pembayaran kedaluwarsa')).toBeVisible();
    expect(breakdown.getByText('Dibatalkan')).toBeVisible();
    expect(breakdown.getByText('Dana dikembalikan')).toBeVisible();
    expect(breakdown.queryByText('Menunggu Konfirmasi')).not.toBeInTheDocument();
    expect(screen.getByText('Pesanan Batal').closest('.ad-mini-stat')).toHaveTextContent('2');
    expect(screen.queryByText(/207 pesanan/)).not.toBeInTheDocument();

    // 2. Verifikasi penyedia → GET /admin/providers/:id/nik & PUT /admin/providers/:id/verify
    const nav = screen.getByRole('navigation', { name: /menu admin/i });
    await user.click(within(nav).getByRole('link', { name: /verifikasi penyedia/i }));
    await user.click(
      await screen.findByRole('button', { name: 'Tinjau pendaftaran Yusuf Hidayat' }),
    );
    const drawer = within(screen.getByRole('dialog', { name: 'Yusuf Hidayat' }));
    await user.click(drawer.getByRole('button', { name: 'Lihat NIK Yusuf Hidayat' }));
    expect(await drawer.findByText('3275011205950001')).toBeVisible();
    await user.click(drawer.getByRole('button', { name: 'Sembunyikan' }));
    expect(drawer.queryByText('3275011205950001')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Setujui' }));
    const verifyDialog = within(screen.getByRole('dialog', { name: 'Setujui penyedia?' }));
    await user.click(verifyDialog.getByRole('button', { name: 'Ya, Setujui' }));
    expect(
      await screen.findByText(/yusuf hidayat disetujui sebagai penyedia/i),
    ).toBeInTheDocument();

    // 3. Kategori layanan → POST /admin/categories & PUT /admin/categories/:id
    await user.click(within(nav).getByRole('link', { name: 'Kategori Layanan' }));
    expect(await screen.findByText('Servis Elektronik')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Tambah Kategori' }));
    const catDialog = within(screen.getByRole('dialog', { name: 'Tambah Kategori' }));
    await user.type(catDialog.getByRole('textbox', { name: /nama kategori/i }), 'Fotografi');
    await user.click(catDialog.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText(/kategori “fotografi” ditambahkan/i)).toBeInTheDocument();

    // 4. Moderasi ulasan → PUT /admin/reviews/:id/moderate
    await user.click(within(nav).getByRole('link', { name: /moderasi ulasan/i }));
    await user.click(await screen.findByRole('button', { name: /sembunyikan ulasan djc-0004/i }));
    const revDialog = within(screen.getByRole('dialog', { name: 'Sembunyikan ulasan?' }));
    await user.type(
      revDialog.getByRole('textbox', { name: /alasan/i }),
      'Ulasan mengandung spam promosi.',
    );
    await user.click(revDialog.getByRole('button', { name: 'Ya, Sembunyikan' }));
    expect(await screen.findByText(/ulasan djc-0004 disembunyikan/i)).toBeInTheDocument();

    // 5. Tambah Mitra Penyedia → POST /admin/providers & Suspensi akun → PUT /admin/users/:id/suspend
    await user.click(within(nav).getByRole('link', { name: 'Kelola User' }));
    await user.click(screen.getByRole('button', { name: /tambah mitra penyedia/i }));
    const addProvDialog = within(
      screen.getByRole('dialog', { name: 'Tambah Akun Mitra Penyedia' }),
    );
    await user.type(addProvDialog.getByLabelText(/nama lengkap/i), 'Agus Salim');
    await user.type(addProvDialog.getByLabelText(/email/i), 'agus@djc.test');
    await user.type(addProvDialog.getByLabelText(/nomor whatsapp/i), '+62 0812-3456-7899');
    await user.selectOptions(addProvDialog.getByLabelText(/kota/i), 'Kota Bandung');
    await user.type(addProvDialog.getByLabelText(/nomor registrasi alumni/i), 'AL-2026-099');
    await user.type(addProvDialog.getByLabelText(/kata sandi awal/i), 'Rahasia123');
    await user.click(addProvDialog.getByRole('button', { name: 'Buat Akun Mitra' }));
    expect(await screen.findByText(/akun mitra agus salim berhasil dibuat/i)).toBeInTheDocument();
    expect(
      fakeApi.calls.find((c) => c.method === 'POST' && c.path === '/admin/providers').body,
    ).toMatchObject({ phone: '+6281234567899', city: 'Kota Bandung' });

    const budiRow = (await screen.findByText('Budi Santoso')).closest('tr');
    await user.click(within(budiRow).getByRole('button', { name: 'Aksi lain untuk Budi Santoso' }));
    await user.click(screen.getByRole('menuitem', { name: 'Suspensi akun' }));
    const suspDialog = within(screen.getByRole('dialog', { name: 'Suspensi akun?' }));
    await user.type(
      suspDialog.getByRole('textbox', { name: /alasan/i }),
      'Terindikasi pesanan palsu berulang.',
    );
    await user.click(suspDialog.getByRole('button', { name: 'Ya, Suspensi' }));
    expect(await screen.findByText(/akun budi santoso disuspensi/i)).toBeInTheDocument();

    const called = fakeApi.calls.map((c) => `${c.method} ${c.path}`);
    expect(called).toEqual(
      expect.arrayContaining([
        'GET /admin/dashboard',
        'GET /admin/audit',
        'GET /admin/providers',
        'GET /admin/providers/aaaa1111-1111-4111-8111-111111111111/nik',
        'POST /admin/providers',
        'GET /admin/categories',
        'GET /admin/reviews',
        'GET /admin/users',
        'PUT /admin/providers/aaaa1111-1111-4111-8111-111111111111/verify',
        'POST /admin/categories',
        'PUT /admin/reviews/dddd1111-1111-4111-8111-111111111111/moderate',
        'PUT /admin/users/bbbb3333-3333-4333-8333-333333333333/suspend',
      ]),
    );
  });
});
