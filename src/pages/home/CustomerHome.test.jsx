import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { fakeApi } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

const customer = { user: DEMO_ACCOUNTS.customer };

const makeService = ({ id, name, city, district, lat, lng, rating = 4.8 }) => ({
  id: `svc-${id}`,
  title: 'Servis Rumah Tangga',
  description: 'Layanan rapi dan tepat waktu.',
  pricing_type: 'hourly',
  price_amount: 50000,
  min_hours: 1,
  duration_estimate_min: null,
  service_mode: 'at_customer',
  created_at: '2026-10-01T00:00:00.000Z',
  category: { id: 'cat-kebersihan', name: 'Layanan Kebersihan', slug: 'kebersihan' },
  provider: {
    id,
    display_name: name,
    photo_url: null,
    photo_alt: null,
    city,
    district,
    public_lat: lat,
    public_lng: lng,
    rating_avg: rating,
    rating_count: 18,
  },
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

  it('penyedia terdekat diambil dari API sesuai jarak dari alamat utama & bisa disimpan ke favorit', async () => {
    fakeApi.services = [
      makeService({
        id: 'prov-far',
        name: 'Yanto Putra',
        city: 'Kota Bandung',
        district: 'Buahbatu',
        lat: -6.95,
        lng: 107.65,
      }),
      makeService({
        id: 'prov-mid',
        name: 'Mila Sari',
        city: 'Kota Bandung',
        district: 'Coblong',
        lat: -6.8915,
        lng: 107.6107,
      }),
      makeService({
        id: 'prov-near',
        name: 'Hendra Wijaya',
        city: 'Kota Bandung',
        district: 'Cibeunying Kaler',
        lat: -6.883,
        lng: 107.634,
      }),
      makeService({
        id: 'prov-third',
        name: 'Taufik Rahman',
        city: 'Kota Bandung',
        district: 'Sukajadi',
        lat: -6.887,
        lng: 107.596,
      }),
      makeService({
        id: 'prov-nocoord',
        name: 'Tanpa Koordinat',
        city: 'Kota Bandung',
        district: 'Cicendo',
        lat: null,
        lng: null,
      }),
    ];

    const user = userEvent.setup();
    renderAt('/', customer);
    const nearby = within(screen.getByRole('region', { name: 'Penyedia Terdekat dari Anda' }));

    expect(await nearby.findByRole('heading', { level: 3, name: 'Hendra Wijaya' })).toBeVisible();
    expect(
      nearby.getByText('Dihitung dari alamat Rumah Anda (Cibeunying Kaler).'),
    ).toBeInTheDocument();
    expect(nearby.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Hendra Wijaya',
      'Mila Sari',
      'Taufik Rahman',
    ]);
    expect(nearby.queryByText('Rizki Maulana')).not.toBeInTheDocument();
    expect(nearby.queryByText('Yanto Putra')).not.toBeInTheDocument();
    expect(nearby.queryByText('Tanpa Koordinat')).not.toBeInTheDocument();
    expect(nearby.getByText('1 km dari Anda')).toBeInTheDocument();
    expect(nearby.getByText('Sukajadi, Bandung')).toBeInTheDocument();

    const heart = nearby.getByRole('button', { name: 'Simpan Taufik Rahman ke favorit' });
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    await user.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('djc.favorites'))).toEqual(['prov-third']);
  });

  it('penyedia terdekat menampilkan ajakan Atur alamat bila belum ada alamat ber-koordinat', async () => {
    fakeApi.account.addresses = [];
    renderAt('/', {
      user: { ...DEMO_ACCOUNTS.customer, addresses: [] },
    });
    const nearby = within(screen.getByRole('region', { name: 'Penyedia Terdekat dari Anda' }));

    expect(
      await nearby.findByText(
        'Tambahkan alamat dengan titik peta di Profil Saya untuk melihat penyedia terdekat.',
      ),
    ).toBeVisible();
    expect(nearby.getByRole('link', { name: 'Atur alamat' })).toHaveAttribute('href', '/profil');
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
