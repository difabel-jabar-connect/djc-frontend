import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { renderAt } from '@/test/renderWithRouter';

const customer = { user: DEMO_ACCOUNTS.customer };

beforeEach(() => {
  // Beranda umum memanggil /health (ApiStatus); beranda pelanggan tidak.
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}')));
});

describe('Beranda setelah pelanggan masuk', () => {
  it('menyapa pengguna dan menampilkan pesanan aktif dengan progres', () => {
    renderAt('/', customer);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Halo, Budi!Butuh layanan apa hari ini?',
    );
    expect(
      screen.getByRole('button', { name: /bandung, jawa barat · ubah lokasi/i }),
    ).toBeVisible();
    expect(screen.getByLabelText('Lokasi')).toHaveValue('Bandung');

    const active = within(screen.getByRole('region', { name: 'Pesanan Aktif' }));
    expect(active.getByText('Deni Setiawan')).toBeInTheDocument();
    expect(active.getByText('Sab, 24 Okt 2026 · 10.00–12.00')).toBeInTheDocument();
    expect(active.getByText('Dibayar, menunggu jadwal')).toBeInTheDocument();
    const progress = active.getByRole('list', { name: 'Progres pesanan' });
    const steps = within(progress).getAllByRole('listitem');
    expect(steps.map((step) => step.querySelector('.order-progress__label')?.textContent)).toEqual([
      'Dipesan',
      'Dibayar',
      'Dikerjakan',
      'Selesai',
    ]);
    const current = steps.find((step) => step.getAttribute('aria-current') === 'step');
    expect(current).toHaveTextContent('Dibayar');
    expect(active.getByRole('link', { name: 'Lihat detail pesanan BK-0011' })).toHaveAttribute(
      'href',
      '/bookings/BK-0011',
    );
    expect(
      active.getByRole('link', { name: /1 pesanan lain menunggu pembayaran/i }),
    ).toHaveAttribute('href', '/bookings?status=menunggu_bayar');
  });

  it('hitungan menunggu pembayaran hanya menghitung pesanan menunggu_bayar yang masih bisa dibayar', () => {
    renderAt('/', {
      ...customer,
      bookings: [
        {
          code: 'BK-0091',
          providerId: 'rizki-maulana',
          service: 'Layanan Kebersihan Rumah',
          status: 'menunggu_bayar',
          mode: 'Penyedia datang ke lokasi Anda',
          date: '2026-10-27',
          start: 9,
          hours: 2,
          unitPrice: 50000,
          unit: 'jam',
          quantity: 2,
          price: { total: 100000 },
          payDueAt: '2028-10-27T02:00:00.000Z',
          allowedActions: ['pay', 'cancel'],
          history: [{ status: 'menunggu_bayar', by: 'Anda', at: '2026-10-22T19:10' }],
        },
        {
          code: 'BK-0092',
          providerId: 'rizki-maulana',
          service: 'Layanan Kebersihan Rumah',
          status: 'menunggu_bayar',
          mode: 'Penyedia datang ke lokasi Anda',
          date: '2026-10-28',
          start: 9,
          hours: 2,
          unitPrice: 50000,
          unit: 'jam',
          quantity: 2,
          price: { total: 100000 },
          payDueAt: '2020-01-01T02:00:00.000Z',
          allowedActions: ['pay'],
          history: [{ status: 'menunggu_bayar', by: 'Anda', at: '2026-10-22T19:10' }],
        },
      ],
    });

    const active = within(screen.getByRole('region', { name: 'Pesanan Aktif' }));
    expect(active.getByRole('link', { name: /1 pesanan menunggu pembayaran/i })).toHaveAttribute(
      'href',
      '/bookings?status=menunggu_bayar',
    );
  });

  it('pencarian hanya menerima kategori layanan (bukan nama penyedia)', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/', customer);
    const search = within(screen.getByRole('search', { name: 'Cari layanan' }));
    const input = search.getByRole('combobox', { name: 'Kategori layanan' });

    // Nama penyedia tidak dikenali sebagai kategori.
    await user.type(input, 'Rizki Maulana');
    await user.click(search.getByRole('button', { name: /cari layanan/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/kategori layanan tidak ditemukan/i);
    expect(router.state.location.pathname).toBe('/');

    // Kata jenis layanan → saran kategori; pilih dengan keyboard.
    await user.clear(input);
    await user.type(input, 'kipas');
    const listbox = screen.getByRole('listbox', { name: 'Saran kategori layanan' });
    expect(
      within(listbox)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Servis Elektronik']);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(input).toHaveValue('Servis Elektronik');
    await user.click(search.getByRole('button', { name: /cari layanan/i }));
    expect(router.state.location.pathname).toBe('/services');
    expect(router.state.location.search).toBe('?kategori=servis-elektronik&lokasi=Bandung');
  });

  it('urutan section mengikuti Beranda umum', () => {
    renderAt('/', customer);
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    const order = [
      /peta sebaran layanan/i,
      /rute mudah menggunakan layanan/i,
      /penyedia layanan unggulan/i,
      /penyedia terdekat/i,
      /ramah & aksesibel/i,
    ].map((name) => titles.findIndex((title) => name.test(title)));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  it('tombol Ubah lokasi memindahkan fokus ke pilihan lokasi', async () => {
    const user = userEvent.setup();
    renderAt('/', customer);
    await user.click(screen.getByRole('button', { name: /ubah lokasi/i }));
    expect(screen.getByLabelText('Lokasi')).toHaveFocus();

    await user.selectOptions(screen.getByLabelText('Lokasi'), 'Bogor');
    expect(screen.getByRole('button', { name: /bogor, jawa barat · ubah lokasi/i })).toBeVisible();
  });

  it('penyedia terdekat menampilkan jarak & kecamatan, dan bisa disimpan ke favorit', async () => {
    const user = userEvent.setup();
    renderAt('/', customer);
    const nearby = within(screen.getByRole('region', { name: 'Penyedia Terdekat dari Anda' }));

    expect(nearby.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Rizki Maulana',
      'Agus Setiawan',
      'Rina Agustina',
    ]);
    expect(nearby.getByText('1,2 km dari Anda')).toBeInTheDocument();
    expect(nearby.getByText('Sukajadi, Bandung')).toBeInTheDocument();

    const heart = nearby.getByRole('button', { name: 'Simpan Rina Agustina ke favorit' });
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    await user.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('djc.favorites'))).toEqual(['rina-agustina']);
  });

  it('aktivitas: pesan lagi & ulasan cepat membuka form ulasan dengan bintang terpilih', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/', customer);
    const reorder = within(screen.getByRole('region', { name: 'Pesan Lagi' }));
    expect(reorder.getAllByRole('link').map((link) => link.getAttribute('aria-label'))).toEqual([
      'Pesan lagi Jahit & Permak Pakaian dari Siti Nurjanah',
      'Pesan lagi Layanan Kebersihan Rumah dari Rizki Maulana',
      'Pesan lagi Servis Elektronik dari Deni Setiawan',
    ]);

    const review = within(screen.getByRole('region', { name: 'Beri Ulasan' }));
    expect(review.getByText(/selesai 19 okt 2026/i)).toBeInTheDocument();
    await user.click(review.getByRole('radio', { name: '4 bintang' }));
    await user.click(review.getByRole('button', { name: 'Tulis Ulasan' }));

    expect(router.state.location.pathname).toBe('/bookings/BK-0009');
    const dialog = await screen.findByRole('dialog', { name: 'Beri Ulasan' });
    expect(within(dialog).getByRole('radio', { name: '4 bintang, Baik' })).toBeChecked();
  });

  it('juga memuat bagian Cara menggunakan (rute) dan Aksesibilitas', () => {
    renderAt('/', customer);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Rute Mudah Menggunakan Layanan' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /ilustrasi rute/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Ramah & Aksesibel untuk Semua' }),
    ).toBeInTheDocument();
  });

  it('peta sebaran memakai peta SIG penyedia', async () => {
    renderAt('/', customer);
    expect(
      await screen.findByRole('region', { name: /peta sig penyedia layanan di jawa barat/i }),
    ).toBeInTheDocument();
  });
});

describe('Header setelah masuk', () => {
  it('menampilkan Pesanan Saya, notifikasi, dan menu akun', async () => {
    const user = userEvent.setup();
    renderAt('/', customer);
    const nav = within(screen.getByRole('navigation', { name: /navigasi utama/i }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Beranda',
      'Cari Layanan',
      'Pesanan Saya',
      'Tentang',
    ]);
    expect(screen.queryByRole('link', { name: 'Masuk' })).not.toBeInTheDocument();

    const bell = screen.getByRole('button', { name: 'Notifikasi, 1 belum dibaca' });
    await user.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    await user.click(
      screen.getByRole('link', { name: /agus setiawan mulai mengerjakan pesanan anda/i }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: /BK-0010/ })).toBeVisible();
    // Notifikasi pesanan yang sudah dibuka tidak dihitung lagi.
    expect(
      screen.getByRole('button', { name: 'Notifikasi, tidak ada yang baru' }),
    ).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Pesanan Saya' })).toHaveAttribute('aria-current', 'page');
  });

  it('Keluar mengakhiri sesi dan kembali ke beranda umum', async () => {
    const user = userEvent.setup();
    renderAt('/bookings', customer);

    await user.click(screen.getByRole('button', { name: 'Menu akun Budi Santoso' }));
    await user.click(screen.getByRole('button', { name: 'Keluar' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /jasa alumni difabel jabar/i }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Masuk' })).toBeInTheDocument();
  });
});
