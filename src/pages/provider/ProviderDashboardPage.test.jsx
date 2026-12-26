import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { fakeApi, fakeFetch } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

const LIVE_PROVIDER = {
  id: '11111111-1111-4111-8111-111111111111',
  role: 'provider',
  name: 'Deni Setiawan',
  email: 'deni@djc.test',
  city: 'Kota Bekasi',
};

const baseBooking = (overrides = {}) => ({
  id: '22222222-2222-4222-8222-222222222222',
  code: 'DJC-20261019-0001',
  status: 'paid',
  service: { id: 'svc-1', title: 'Servis Kipas Angin' },
  provider: { id: 'prov-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
  customer: { name: 'Budi S.', phone: '+6281200000001' },
  scheduled_date: '2026-10-19',
  start_time: '10:00',
  service_mode: 'at_customer',
  location: { area: 'Bekasi Selatan', address: 'Jl. Melati No. 5, Bekasi' },
  customer_note: 'Kipas tidak menyala',
  pricing_type_snapshot: 'fixed',
  unit_price_snapshot: 100000,
  quantity: 1,
  estimated_total: 100000,
  price: { total: 100000, commission: 10000, net: 90000 },
  payment: {
    due_at: '2026-10-19T01:30:00.000Z',
    paid_at: '2026-10-19T01:10:00.000Z',
    refunded_at: null,
  },
  provider_done_at: null,
  confirm_due_at: null,
  completed_at: null,
  allowed_actions: ['start', 'cancel'],
  created_at: '2026-10-19T01:00:00.000Z',
  ...overrides,
});

beforeEach(() => {
  fakeApi.reset();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 19, 9)); // Senin, 19 Oktober 2026 pukul 09.00
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ordersTable = () => within(screen.getByRole('region', { name: /pesanan masuk/i }));

describe('Dashboard Penyedia', () => {
  it('melindungi rute dengan RequireAuth role provider (tamu & customer dialihkan)', () => {
    const guest = renderAt('/dashboard/provider');
    expect(guest.router.state.location.pathname).toBe('/login');
    guest.unmount();

    const customer = renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.customer });
    expect(customer.router.state.location.pathname).toBe('/');
  });

  it('menampilkan sambutan, statistik, dan menu dengan jumlah pesanan baru (mode demo)', () => {
    renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });
    expect(
      screen.getByRole('heading', { level: 1, name: /selamat datang, deni setiawan/i }),
    ).toBeVisible();
    expect(screen.queryByRole('navigation', { name: /navigasi utama/i })).not.toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: /menu penyedia/i });
    const ordersLink = within(nav).getByRole('link', { name: 'Pesanan 4 baru' });
    expect(ordersLink).toHaveAttribute('href', '/dashboard/provider/pesanan');
    // Label in Name: angka yang terlihat ikut menjadi bagian nama tautan.
    expect(ordersLink).not.toHaveAttribute('aria-label');
    expect(within(nav).queryByRole('link', { name: /pembayaran/i })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /profil saya/i })).toHaveAttribute(
      'href',
      '#profil',
    );
    expect(within(nav).getByRole('link', { name: /ulasan/i })).toHaveAttribute('href', '#ulasan');
    expect(within(nav).getByRole('link', { name: /layanan saya/i })).toHaveAttribute(
      'href',
      '#layanan',
    );
    expect(screen.getByRole('link', { name: 'Notifikasi, 5 belum dibaca' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /kelengkapan profil/i })).toHaveAttribute(
      'aria-valuenow',
      '85',
    );
  });

  it('pesanan paid: Mulai memanggil /start lalu tombol Selesai muncul', async () => {
    fakeApi.bookings = [baseBooking()];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    expect(await ordersTable().findByText('Budi S.')).toBeVisible();
    expect(ordersTable().getByText('10.00 WIB')).toBeVisible();
    expect(ordersTable().getByText('Baru dibayar')).toBeVisible();

    await user.click(
      ordersTable().getByRole('button', { name: 'Mulai pesanan Budi S., DJC-20261019-0001' }),
    );

    expect(await screen.findByText(/kini berstatus dikerjakan/i)).toBeInTheDocument();
    expect(ordersTable().getByText('Dikerjakan')).toBeVisible();
    expect(
      ordersTable().getByRole('button', { name: 'Selesai pesanan Budi S., DJC-20261019-0001' }),
    ).toBeVisible();
    expect(
      ordersTable().queryByRole('button', { name: /mulai pesanan budi/i }),
    ).not.toBeInTheDocument();
    expect(
      fakeApi.calls.some(
        (c) =>
          c.method === 'POST' && c.path === '/bookings/22222222-2222-4222-8222-222222222222/start',
      ),
    ).toBe(true);
  });

  it('real-time: pesanan baru yang dibayar muncul tanpa muat ulang dan diumumkan', async () => {
    fakeApi.bookings = [];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() =>
      expect(fakeApi.calls.some((c) => c.path.startsWith('/bookings'))).toBe(true),
    );

    // Pelanggan membayar di tab lain; dasbor menerima pembaruan (tab kembali aktif).
    fakeApi.bookings = [baseBooking()];
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await ordersTable().findByText('Budi S.')).toBeVisible();
    expect(
      await screen.findByText(/pesanan baru DJC-20261019-0001 sudah dibayar/i),
    ).toBeInTheDocument();
  });

  it('Selesai lewat dialog → menunggu konfirmasi pelanggan dengan waktu otomatis selesai', async () => {
    fakeApi.bookings = [
      baseBooking({
        status: 'in_progress',
        allowed_actions: ['finish', 'cancel'],
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    await ordersTable().findByText('Budi S.');
    await user.click(
      ordersTable().getByRole('button', { name: 'Selesai pesanan Budi S., DJC-20261019-0001' }),
    );

    const dialog = within(screen.getByRole('alertdialog', { name: 'Tandai pesanan selesai?' }));
    expect(dialog.getByText(/mengonfirmasi dalam 24 jam/i)).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Ya, Tandai Selesai' }));

    expect(await ordersTable().findByText('Menunggu konfirmasi pelanggan')).toBeVisible();
    expect(ordersTable().getByText(/otomatis selesai .*WIB/i)).toBeVisible();
    expect(
      ordersTable().queryByRole('button', { name: /selesai pesanan budi/i }),
    ).not.toBeInTheDocument();
    expect(
      ordersTable().queryByRole('button', { name: /batalkan pesanan budi/i }),
    ).not.toBeInTheDocument();
    expect(
      fakeApi.calls.some(
        (c) =>
          c.method === 'POST' && c.path === '/bookings/22222222-2222-4222-8222-222222222222/finish',
      ),
    ).toBe(true);
  });

  it('Batalkan wajib alasan ≥ 10 karakter dan menyebut dana dikembalikan', async () => {
    fakeApi.bookings = [
      baseBooking({
        id: '33333333-3333-4333-8333-333333333333',
        code: 'DJC-20261019-0002',
        service: { id: 'svc-1', title: 'Servis TV' },
        customer: { name: 'Ani W.', phone: '+6281200000011' },
        price: { total: 100000, commission: 10000, net: 90000 },
        allowed_actions: ['start', 'cancel'],
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await ordersTable().findByText('Ani W.');

    await user.click(ordersTable().getByRole('button', { name: /^lihat pesanan ani w\., djc-/i }));
    await user.click(
      ordersTable().getByRole('button', { name: /^batalkan pesanan ani w\., djc-/i }),
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Batalkan pesanan?' }));
    expect(dialog.getByText('Dana Rp100.000 dikembalikan penuh ke pelanggan.')).toBeVisible();

    const reasonField = dialog.getByRole('textbox', { name: /alasan pembatalan/i });
    expect(reasonField).toHaveAttribute('aria-invalid', 'false');
    await user.type(reasonField, 'Singkat');
    await user.click(dialog.getByRole('button', { name: 'Ya, Batalkan Pesanan' }));
    expect(dialog.getByText(/minimal 10 karakter/i)).toBeInTheDocument();

    await user.clear(reasonField);
    await user.type(reasonField, 'Jadwal penuh pada jam tersebut.');
    await user.click(dialog.getByRole('button', { name: 'Ya, Batalkan Pesanan' }));

    expect(await screen.findByText(/pesanan ani w\. telah dibatalkan/i)).toBeInTheDocument();
    expect(ordersTable().getByText('Dana dikembalikan')).toBeVisible();
    await waitFor(() =>
      expect(ordersTable().getByRole('button', { name: /^lihat pesanan ani w\./i })).toHaveFocus(),
    );
    const cancelCall = fakeApi.calls.find((c) => c.method === 'POST' && c.path.endsWith('/cancel'));
    expect(cancelCall.body).toEqual({ reason: 'Jadwal penuh pada jam tersebut.' });
  });

  it('pesanan yang tidak pernah dibayar tidak tampil di Pesanan Masuk', async () => {
    fakeApi.bookings = [
      baseBooking({
        id: '44444444-4444-4444-8444-444444444401',
        code: 'DJC-PENDING',
        status: 'pending_payment',
        payment: { due_at: '2026-10-19T01:30:00.000Z', paid_at: null, refunded_at: null },
        customer: { name: 'Belum Bayar', phone: null },
        allowed_actions: [],
      }),
      baseBooking({
        id: '44444444-4444-4444-8444-444444444403',
        code: 'DJC-EXPIRED',
        status: 'expired',
        payment: { due_at: '2026-10-19T01:30:00.000Z', paid_at: null, refunded_at: null },
        customer: { name: 'Kedaluwarsa Bayar', phone: null },
        allowed_actions: [],
      }),
      baseBooking({
        id: '44444444-4444-4444-8444-444444444404',
        code: 'DJC-CANCEL-UNPAID',
        status: 'cancelled',
        payment: { due_at: '2026-10-19T01:30:00.000Z', paid_at: null, refunded_at: null },
        customer: { name: 'Batal Sebelum Bayar', phone: null },
        allowed_actions: [],
      }),
      baseBooking({
        id: '44444444-4444-4444-8444-444444444402',
        code: 'DJC-PAID',
        status: 'paid',
        customer: { name: 'Sudah Bayar', phone: '+6281200000012' },
        allowed_actions: ['start', 'cancel'],
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    expect(await ordersTable().findByText('Sudah Bayar')).toBeVisible();
    expect(ordersTable().queryByText('Belum Bayar')).not.toBeInTheDocument();
    expect(ordersTable().queryByText('Kedaluwarsa Bayar')).not.toBeInTheDocument();
    expect(ordersTable().queryByText('Batal Sebelum Bayar')).not.toBeInTheDocument();
  });

  it('Pesanan Masuk mengurutkan paid (jadwal terdekat) paling atas lalu in_progress lalu sisanya terbaru', async () => {
    fakeApi.bookings = [
      baseBooking({
        id: '55555555-5555-4555-8555-555555555501',
        code: 'DJC-DONE-OLD',
        status: 'completed',
        customer: { name: 'Selesai Lama', phone: null },
        scheduled_date: '2026-10-18',
        start_time: '09:00',
        created_at: '2026-10-17T01:00:00.000Z',
        allowed_actions: [],
      }),
      baseBooking({
        id: '55555555-5555-4555-8555-555555555502',
        code: 'DJC-DONE-NEW',
        status: 'completed',
        customer: { name: 'Selesai Baru', phone: null },
        scheduled_date: '2026-10-19',
        start_time: '08:00',
        created_at: '2026-10-19T02:00:00.000Z',
        allowed_actions: [],
      }),
      baseBooking({
        id: '55555555-5555-4555-8555-555555555503',
        code: 'DJC-WAIT-CONF',
        status: 'in_progress',
        provider_done_at: '2026-10-19T04:00:00.000Z',
        confirm_due_at: '2026-10-20T04:00:00.000Z',
        customer: { name: 'Tunggu Konfirmasi', phone: '+6281200000013' },
        scheduled_date: '2026-10-19',
        start_time: '09:00',
        allowed_actions: [],
      }),
      baseBooking({
        id: '55555555-5555-4555-8555-555555555504',
        code: 'DJC-WORKING',
        status: 'in_progress',
        customer: { name: 'Sedang Dikerjakan', phone: '+6281200000014' },
        scheduled_date: '2026-10-19',
        start_time: '11:00',
        allowed_actions: ['finish', 'cancel'],
      }),
      baseBooking({
        id: '55555555-5555-4555-8555-555555555505',
        code: 'DJC-PAID-LATER',
        status: 'paid',
        customer: { name: 'Paid Besok', phone: '+6281200000015' },
        scheduled_date: '2026-10-20',
        start_time: '10:00',
        allowed_actions: ['start', 'cancel'],
      }),
      baseBooking({
        id: '55555555-5555-4555-8555-555555555506',
        code: 'DJC-PAID-SOON',
        status: 'paid',
        customer: { name: 'Paid Hari Ini', phone: '+6281200000016' },
        scheduled_date: '2026-10-19',
        start_time: '10:00',
        allowed_actions: ['start', 'cancel'],
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await ordersTable().findByText('Paid Hari Ini');

    const rows = [
      ...ordersTable().getByRole('table').querySelectorAll('tbody tr:not(.orders-table__detail)'),
    ].map((tr) => tr.querySelector('td strong')?.textContent);

    expect(rows).toEqual([
      'Paid Hari Ini',
      'Paid Besok',
      'Sedang Dikerjakan',
      'Tunggu Konfirmasi',
      'Selesai Baru',
      'Selesai Lama',
    ]);
  });

  it('rincian menampilkan komisi 10% dan perkiraan pendapatan bersih', async () => {
    fakeApi.bookings = [
      baseBooking({
        price: { total: 150000, commission: 15000, net: 135000 },
        payment: {
          due_at: '2026-10-19T01:30:00.000Z',
          paid_at: '2026-10-19T01:10:00.000Z',
          refunded_at: null,
        },
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    await user.click(
      await ordersTable().findByRole('button', { name: /^lihat pesanan budi s\., djc-/i }),
    );
    const detail = within(document.getElementById('pesanan-22222222-2222-4222-8222-222222222222'));
    expect(detail.getByText(/10\.00 WIB/)).toBeVisible();
    expect(detail.getByText('Harga layanan')).toBeVisible();
    expect(detail.getByText('Rp150.000')).toBeVisible();
    expect(detail.getByText('Komisi platform (10%)')).toBeVisible();
    expect(detail.getByText('−Rp15.000')).toBeVisible();
    expect(detail.getByText('Perkiraan pendapatan bersih')).toBeVisible();
    expect(detail.getByText('Rp135.000')).toBeVisible();
    expect(detail.getByText(/dibayar .*WIB/i)).toBeVisible();
  });

  it('tombol mengikuti allowed_actions (tanpa aksi → tanpa tombol)', async () => {
    fakeApi.bookings = [
      baseBooking({
        id: '66666666-6666-4666-8666-666666666601',
        code: 'DJC-NO-ACT',
        status: 'paid',
        customer: { name: 'Tanpa Aksi', phone: null },
        allowed_actions: [],
      }),
      baseBooking({
        id: '66666666-6666-4666-8666-666666666602',
        code: 'DJC-CANCEL-ONLY',
        status: 'paid',
        customer: { name: 'Hanya Batal', phone: null },
        allowed_actions: ['cancel'],
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await ordersTable().findByText('Tanpa Aksi');

    expect(
      ordersTable().getByRole('button', { name: 'Lihat pesanan Tanpa Aksi, DJC-NO-ACT' }),
    ).toBeVisible();
    expect(
      ordersTable().queryByRole('button', { name: /mulai pesanan tanpa aksi/i }),
    ).not.toBeInTheDocument();
    expect(
      ordersTable().queryByRole('button', { name: /selesai pesanan tanpa aksi/i }),
    ).not.toBeInTheDocument();
    expect(
      ordersTable().queryByRole('button', { name: /batalkan pesanan tanpa aksi/i }),
    ).not.toBeInTheDocument();

    await user.click(
      ordersTable().getByRole('button', { name: 'Lihat pesanan Hanya Batal, DJC-CANCEL-ONLY' }),
    );
    expect(
      ordersTable().getByRole('button', { name: 'Batalkan pesanan Hanya Batal, DJC-CANCEL-ONLY' }),
    ).toBeVisible();
    expect(
      ordersTable().queryByRole('button', { name: /mulai pesanan hanya batal/i }),
    ).not.toBeInTheDocument();
  });

  it('menampilkan peta & tautan rute ke titik pelanggan untuk pesanan paid dan in_progress', async () => {
    fakeApi.bookings = [
      baseBooking({
        id: '33333333-3333-4333-8333-333333333333',
        code: 'DJC-20261019-0002',
        status: 'paid',
        customer: { name: 'Ani Wijaya', phone: '+6281200000011' },
        location: {
          area: 'Bekasi Selatan',
          address: 'Jl. Melati No. 5, Bekasi',
          lat: -6.238321,
          lng: 106.975612,
        },
      }),
      baseBooking({
        id: '33333333-3333-4333-8333-333333333334',
        code: 'DJC-20261019-0004',
        status: 'in_progress',
        customer: { name: 'Bambang H.', phone: '+6281200000022' },
        allowed_actions: ['finish', 'cancel'],
        location: {
          area: 'Bekasi Utara',
          address: 'Jl. Kenanga No. 8, Bekasi',
          lat: -6.21,
          lng: 106.99,
          navigation_url: 'https://www.google.com/maps/dir/?api=1&destination=-6.21,106.99',
        },
      }),
      baseBooking({
        id: '44444444-4444-4444-8444-444444444444',
        code: 'DJC-20261019-0003',
        status: 'completed',
        customer: { name: 'Citra P.', phone: null },
        allowed_actions: [],
        location: { area: 'Bekasi Timur', address: null, lat: null, lng: null },
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    await user.click(
      await ordersTable().findByRole('button', { name: /^lihat pesanan ani wijaya, djc-/i }),
    );
    const route = await screen.findByRole('link', { name: /buka rute di google maps/i });
    expect(route).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=-6.238321,106.975612&travelmode=driving',
    );
    expect(route).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('region', { name: /peta lokasi ani wijaya/i })).toBeInTheDocument();

    // Pesanan dengan navigation_url dari backend (djc-backend#45): pakai tautan dari API.
    await user.click(
      ordersTable().getByRole('button', { name: /^lihat pesanan bambang h\., djc-/i }),
    );
    expect(await screen.findByRole('link', { name: /buka rute di google maps/i })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=-6.21,106.99',
    );

    // Pesanan yang sudah selesai: titik pelanggan tidak lagi dikirim, jadi tidak ada peta/rute.
    await user.click(
      ordersTable().getByRole('button', { name: /^lihat pesanan citra p\., djc-/i }),
    );
    expect(screen.queryByRole('link', { name: /buka rute di google maps/i })).toBeNull();
  });

  it('menambah dan menonaktifkan layanan lewat /provider/services', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    const servicesSection = within(screen.getByRole('region', { name: /layanan saya/i }));
    await servicesSection.findByText('Servis Kipas Angin');

    await user.click(servicesSection.getByRole('button', { name: /tambah layanan/i }));
    const dialog = within(screen.getByRole('dialog', { name: /tambah layanan baru/i }));
    await user.type(dialog.getByLabelText(/judul layanan/i), 'Servis Blender');
    await user.type(dialog.getByLabelText(/harga \(rp\)/i), '60000');
    await user.click(dialog.getByRole('button', { name: 'Simpan Layanan' }));

    expect(await servicesSection.findByText('Servis Blender')).toBeVisible();
    await user.click(
      servicesSection.getByRole('button', { name: 'Nonaktifkan layanan Servis Blender' }),
    );
    await waitFor(() =>
      expect(
        servicesSection.getByRole('button', { name: 'Aktifkan layanan Servis Blender' }),
      ).toBeInTheDocument(),
    );
  });

  it('layanan baru dengan gambar: alt text wajib, lalu gambar diunggah ke /provider/services/:id/image', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    const servicesSection = within(screen.getByRole('region', { name: /layanan saya/i }));
    await servicesSection.findByText('Servis Kipas Angin');
    await user.click(servicesSection.getByRole('button', { name: /tambah layanan/i }));
    const dialog = within(screen.getByRole('dialog', { name: /tambah layanan baru/i }));
    await user.type(dialog.getByLabelText(/judul layanan/i), 'Jahit Kebaya');
    await user.type(dialog.getByLabelText(/harga \(rp\)/i), '250000');
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'kebaya.png', { type: 'image/png' });
    await user.upload(dialog.getByLabelText('Berkas gambar layanan'), png);

    await user.click(dialog.getByRole('button', { name: 'Simpan Layanan' }));
    expect(
      dialog.getByText(/teks alternatif gambar \(alt text\) wajib diisi/i),
    ).toBeInTheDocument();

    await user.type(dialog.getByLabelText(/teks alternatif gambar/i), 'Kebaya bordir merah marun');
    await user.click(dialog.getByRole('button', { name: 'Simpan Layanan' }));

    expect(
      await servicesSection.findByRole('img', { name: 'Kebaya bordir merah marun' }),
    ).toBeVisible();
    const upload = fakeApi.calls.find((c) => /\/provider\/services\/[^/]+\/image$/.test(c.path));
    expect(upload.method).toBe('PUT');
    expect(upload.body).toMatchObject({ image_alt: 'Kebaya bordir merah marun' });
    expect(upload.body.image).toMatch(/^data:image\/png;base64,/);
  });

  it('foto sampul profil: unggah dengan alt text lalu bisa dihapus', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    // Panel profil dipasang ulang setelah data API selesai dimuat.
    await within(screen.getByRole('region', { name: /layanan saya/i })).findByText(
      'Servis Kipas Angin',
    );
    const file = screen.getByLabelText(/berkas foto sampul/i);
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'sampul.png', { type: 'image/png' });
    await user.upload(file, png);
    await user.type(screen.getByLabelText(/teks alternatif foto sampul/i), 'Etalase toko jahit');
    await user.click(screen.getByRole('button', { name: 'Simpan Foto Sampul' }));

    expect(await screen.findByRole('img', { name: 'Etalase toko jahit' })).toBeVisible();
    expect(fakeApi.calls.some((c) => c.method === 'PUT' && c.path === '/provider/cover')).toBe(
      true,
    );

    await user.click(screen.getByRole('button', { name: 'Hapus Foto Sampul' }));
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'Etalase toko jahit' })).not.toBeInTheDocument(),
    );
    expect(fakeApi.calls.some((c) => c.method === 'DELETE' && c.path === '/provider/cover')).toBe(
      true,
    );
  });

  it('mempertahankan multi-sesi jadwal harian saat disimpan dan menampilkan banner verifikasi pending', async () => {
    fakeApi.provider.profile.verification_status = 'pending';
    fakeApi.provider.availability = [
      { day_of_week: 1, start_time: '08:00', end_time: '12:00' },
      { day_of_week: 1, start_time: '13:00', end_time: '17:00' },
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    expect(
      await screen.findByText(/profil anda sedang menunggu verifikasi admin uptd ppsghd/i),
    ).toBeVisible();

    const scheduleSection = within(
      screen.getByRole('region', { name: /pengaturan jadwal operasional/i }),
    );
    expect(scheduleSection.getByLabelText('Jam mulai Senin sesi 1')).toHaveValue('08:00');
    expect(scheduleSection.getByLabelText('Jam mulai Senin sesi 2')).toHaveValue('13:00');

    await user.click(scheduleSection.getByRole('button', { name: 'Simpan Jadwal' }));
    expect(await scheduleSection.findByText('Jadwal tersimpan.')).toBeVisible();

    const putAvail = fakeApi.calls.find(
      (c) => c.method === 'PUT' && c.path === '/provider/availability',
    );
    expect(putAvail.body.availability).toEqual([
      { day_of_week: 1, start_time: '08:00', end_time: '12:00' },
      { day_of_week: 1, start_time: '13:00', end_time: '17:00' },
    ]);
  });

  it('mitra baru memilih titik lokasi di peta dan mengirim lat/lng ke PUT /provider/profile', async () => {
    Object.assign(fakeApi.provider.profile, {
      verification_status: 'pending',
      address_detail: null,
      lat: null,
      lng: null,
    });
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await screen.findByText('Servis Kipas Angin');

    const profileSection = within(screen.getByRole('region', { name: /profil penyedia/i }));
    expect(profileSection.getByText(/titik lokasi peta belum ditentukan/i)).toBeVisible();
    const pick = profileSection.getByRole('button', { name: 'Pilih Titik di Peta' });
    expect(pick).toHaveAccessibleDescription(/privat.*dibulatkan ±1 km/i);

    await user.click(pick);
    const dialog = within(screen.getByRole('dialog', { name: 'Pilih Titik Lokasi' }));
    const address = dialog.getByLabelText(/alamat lengkap/i);
    await user.clear(address);
    await user.type(address, 'Jl. Ahmad Yani No. 12, Bekasi Selatan');
    await user.click(dialog.getByRole('button', { name: /simpan/i }));

    expect(
      await profileSection.findByRole('button', { name: 'Ubah Titik di Peta' }),
    ).toBeInTheDocument();
    const put = fakeApi.calls.find((c) => c.method === 'PUT' && c.path === '/provider/profile');
    expect(put.body).toMatchObject({
      address_detail: 'Jl. Ahmad Yani No. 12, Bekasi Selatan',
      lat: expect.any(Number),
      lng: expect.any(Number),
    });
  });

  it('memvalidasi dan mengirim NIK 16 digit ke PUT /provider/nik', async () => {
    fakeApi.provider.profile.verification_status = 'pending';
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await screen.findByText('Servis Kipas Angin');

    const profileSection = within(screen.getByRole('region', { name: /profil penyedia/i }));
    const nikInput = profileSection.getByLabelText(/nik \(16 digit angka/i);

    await user.type(nikInput, '32750112');
    await user.click(profileSection.getByRole('button', { name: /simpan nik/i }));
    expect(profileSection.getByRole('alert')).toHaveTextContent(/16 digit angka/i);

    await user.clear(nikInput);
    await user.type(nikInput, '3275011205950001');
    await user.click(profileSection.getByRole('button', { name: /simpan nik/i }));

    expect(
      await profileSection.findByText(/3275••••••••0001 tersimpan terenkripsi/i),
    ).toBeVisible();
    const putNik = fakeApi.calls.find((c) => c.method === 'PUT' && c.path === '/provider/nik');
    expect(putNik.body).toEqual({ nik: '3275011205950001' });
  });

  it('mengunci input NIK jika akun penyedia sudah berstatus verified', async () => {
    fakeApi.provider.profile.verification_status = 'verified';
    fakeApi.provider.profile.has_nik = true;
    fakeApi.provider.profile.nik_masked = '3275••••••••0001';
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await screen.findByText('Servis Kipas Angin');

    const profileSection = within(screen.getByRole('region', { name: /profil penyedia/i }));
    expect(profileSection.getByLabelText(/nik \(16 digit angka/i)).toBeDisabled();
    expect(profileSection.getByRole('button', { name: /perbarui nik/i })).toBeDisabled();
    expect(profileSection.getByText(/3275••••••••0001.*tidak dapat diubah/i)).toBeVisible();
  });

  it('tautan Lengkapi mengarah ke bagian masing-masing serta mendukung upload foto & portofolio', async () => {
    fakeApi.provider.profile.photo_url = null;
    fakeApi.provider.services = [];
    fakeApi.provider.portfolio = [];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await screen.findByText(/lengkapi profil anda/i);

    const progress = within(screen.getByRole('region', { name: /lengkapi profil anda/i }));
    await waitFor(() =>
      expect(progress.getByRole('link', { name: 'Lengkapi Layanan aktif' })).toHaveAttribute(
        'href',
        '#layanan',
      ),
    );
    expect(progress.getByRole('link', { name: 'Lengkapi Foto/Avatar profil' })).toHaveAttribute(
      'href',
      '#foto-profil',
    );
    expect(progress.getByRole('link', { name: 'Lengkapi Portofolio hasil kerja' })).toHaveAttribute(
      'href',
      '#portofolio',
    );

    const photoForm = document.getElementById('foto-profil');
    const photoScope = within(photoForm);
    await user.upload(
      photoScope.getByLabelText(/foto\/avatar profil/i),
      new File(['png'], 'foto.png', { type: 'image/png' }),
    );
    await user.type(photoScope.getByLabelText(/teks alternatif foto/i), 'Foto Deni');
    await user.click(photoScope.getByRole('button', { name: /simpan foto/i }));
    expect(await screen.findByText(/foto profil penyedia berhasil diperbarui/i)).toBeVisible();

    const portfolioSection = within(
      screen.getByRole('region', { name: /portofolio hasil kerja/i }),
    );
    await user.click(portfolioSection.getByRole('button', { name: /tambah karya/i }));
    await user.type(portfolioSection.getByLabelText(/judul karya/i), 'Servis Kipas');
    await user.upload(
      portfolioSection.getByLabelText(/foto karya/i),
      new File(['png'], 'karya.png', { type: 'image/png' }),
    );
    await user.type(portfolioSection.getByLabelText(/deskripsi gambar/i), 'Kipas selesai diservis');
    await user.click(portfolioSection.getByRole('button', { name: /simpan karya/i }));

    expect(await portfolioSection.findByText('Servis Kipas')).toBeVisible();

    // Hapus minta konfirmasi dulu; Batal tidak menghapus.
    await user.click(portfolioSection.getByRole('button', { name: 'Hapus karya Servis Kipas' }));
    const cancelDialog = await screen.findByRole('alertdialog', { name: /hapus karya ini\?/i });
    expect(within(cancelDialog).getByText(/servis kipas/i)).toBeVisible();
    await user.click(within(cancelDialog).getByRole('button', { name: 'Batal' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(portfolioSection.getByText('Servis Kipas')).toBeVisible();

    await user.click(portfolioSection.getByRole('button', { name: 'Hapus karya Servis Kipas' }));
    const confirmDialog = await screen.findByRole('alertdialog', { name: /hapus karya ini\?/i });
    await user.click(within(confirmDialog).getByRole('button', { name: /ya, hapus karya/i }));
    await waitFor(() => expect(portfolioSection.queryByText('Servis Kipas')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('catatan aksesibilitas menampilkan penghitung 0/50 dan Simpan Profil menampilkan Profil tersimpan. serta menghapus pesan foto lama', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await screen.findByText('Servis Kipas Angin');

    const profileSection = within(screen.getByRole('region', { name: /profil penyedia/i }));
    const a11yInput = profileSection.getByLabelText('Catatan aksesibilitas (opsional)');
    expect(a11yInput).toHaveAccessibleDescription(
      'Tampil di profil publik dan chat, mis. cara berkomunikasi yang nyaman. 0/50 karakter.',
    );
    await user.type(a11yInput, 'Tunarungu');
    expect(a11yInput).toHaveAccessibleDescription(
      'Tampil di profil publik dan chat, mis. cara berkomunikasi yang nyaman. 9/50 karakter.',
    );

    // Unggah foto dulu agar pesan foto tampil, lalu Simpan Profil harus menggantinya.
    const photoScope = within(document.getElementById('foto-profil'));
    await user.upload(
      photoScope.getByLabelText(/foto\/avatar profil/i),
      new File(['png'], 'foto.png', { type: 'image/png' }),
    );
    await user.type(photoScope.getByLabelText(/teks alternatif foto/i), 'Foto Deni');
    await user.click(photoScope.getByRole('button', { name: /simpan foto/i }));
    expect(await profileSection.findByText('Foto profil berhasil diperbarui.')).toBeVisible();

    await user.click(profileSection.getByRole('button', { name: 'Simpan Profil' }));
    expect(await profileSection.findByText('Profil tersimpan.')).toBeVisible();
    expect(profileSection.queryByText('Foto profil berhasil diperbarui.')).not.toBeInTheDocument();

    // Mengubah kolom profil menghapus pesan sukses sebelumnya.
    await user.type(a11yInput, ' via chat');
    expect(profileSection.queryByText('Profil tersimpan.')).not.toBeInTheDocument();
  });

  it('dialog batalkan: error terhubung ke kolom, dan Escape mengembalikan fokus ke tombol pembuka', async () => {
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });
    await user.click(ordersTable().getAllByRole('button', { name: /^lihat pesanan/i })[0]);
    const opener = ordersTable().getAllByRole('button', { name: /^batalkan pesanan/i })[0];
    opener.focus();
    await user.click(opener);

    const dialogEl = screen.getByRole('dialog', { name: /batalkan pesanan/i });
    const dialog = within(dialogEl);
    await user.click(dialog.getByRole('button', { name: 'Ya, Batalkan Pesanan' }));
    const field = dialog.getByRole('textbox', { name: /alasan pembatalan/i });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription('Alasan wajib diisi minimal 10 karakter.');
    expect(field).toHaveFocus();

    act(() => {
      dialogEl.dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('tombol aksi tiap pesanan punya nama unik (memuat kode pesanan)', () => {
    renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });
    const names = ordersTable()
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(names.length);
  });

  it('menonaktifkan dan mengaktifkan semua layanan sekaligus', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    const section = within(screen.getByRole('region', { name: /layanan saya/i }));
    await section.findByText('Servis Kipas Angin');

    await user.click(section.getByRole('button', { name: 'Nonaktifkan Semua' }));
    await user.click(
      within(screen.getByRole('alertdialog', { name: 'Nonaktifkan semua layanan?' })).getByRole(
        'button',
        { name: 'Ya, Nonaktifkan Semua' },
      ),
    );
    expect(await section.findByText('Nonaktif')).toBeInTheDocument();
    expect(section.queryByRole('button', { name: 'Nonaktifkan Semua' })).not.toBeInTheDocument();

    await user.click(section.getByRole('button', { name: 'Aktifkan Semua' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ya, Aktifkan Semua' }),
    );
    expect(await section.findByText('Aktif')).toBeInTheDocument();
    expect(
      fakeApi.calls.filter((c) => c.path === '/provider/services/active').map((c) => c.body),
    ).toEqual([{ is_active: false }, { is_active: true }]);
  });

  it('riwayat ulasan dari GET /provider/reviews, termasuk yang disembunyikan beserta alasannya', async () => {
    fakeApi.provider.reviews = [
      {
        id: 'r-1',
        rating: 5,
        comment: 'Cepat dan rapi.',
        reviewer_name: 'Citra P.',
        service_title: 'Servis kipas angin',
        booking_code: 'DJC-0004',
        is_hidden: false,
        hidden_reason: null,
        created_at: '2026-10-15T08:00:00.000Z',
      },
      {
        id: 'r-2',
        rating: 1,
        comment: 'Promosi tidak relevan.',
        reviewer_name: 'Ani W.',
        service_title: 'Servis kipas angin',
        booking_code: 'DJC-0005',
        is_hidden: true,
        hidden_reason: 'Ulasan berisi promosi.',
        created_at: '2026-10-14T08:00:00.000Z',
      },
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    const list = within(await screen.findByRole('list', { name: 'Riwayat ulasan' }));
    const [shown, hidden] = list.getAllByRole('listitem');
    expect(shown).toHaveTextContent(/citra p\..*15 oktober 2026.*djc-0004.*tampil publik/i);
    expect(hidden).toHaveTextContent('Disembunyikan admin');
    expect(hidden).toHaveTextContent('Alasan disembunyikan: Ulasan berisi promosi.');
    expect(shown).not.toHaveTextContent(/alasan disembunyikan/i);
  });

  it('form layanan per jam: minimal jam awalnya kosong dan tidak boleh melebihi sesi terpanjang', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    const section = within(screen.getByRole('region', { name: /layanan saya/i }));
    await section.findByText('Servis Kipas Angin');
    await user.click(section.getByRole('button', { name: /tambah layanan/i }));
    const dialog = within(screen.getByRole('dialog', { name: /tambah layanan baru/i }));
    await user.type(dialog.getByLabelText(/judul layanan/i), 'Les komputer');
    await user.type(dialog.getByLabelText(/harga \(rp\)/i), '60000');
    await user.selectOptions(dialog.getByLabelText(/model harga/i), 'hourly');
    const minHours = dialog.getByLabelText(/minimal jam/i);
    expect(minHours).toHaveValue(null);

    // Jadwal tiruan 08.00–17.00 = sesi terpanjang 9 jam.
    await user.type(minHours, '12');
    await user.click(dialog.getByRole('button', { name: 'Simpan Layanan' }));
    expect(minHours).toBeInvalid();
    expect(minHours).toHaveAccessibleDescription(/sesi terpanjang di jadwal Anda \(9 jam\)/i);

    await user.clear(minHours);
    await user.type(minHours, '2');
    await user.click(dialog.getByRole('button', { name: 'Simpan Layanan' }));
    expect(await section.findByText('Les komputer')).toBeVisible();
    expect(
      fakeApi.calls.find((c) => c.method === 'POST' && c.path === '/provider/services').body,
    ).toMatchObject({ pricing_type: 'hourly', min_hours: 2 });
  });

  it('jadwal mingguan: agenda hari terpilih & navigasi minggu', async () => {
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });
    const schedule = within(screen.getByRole('region', { name: /jadwal minggu ini/i }));

    expect(schedule.getByText('19 – 25 Oktober 2026')).toBeInTheDocument();
    expect(
      schedule.getByRole('button', { name: /sen 19 okt, hari ini, ada jadwal/i }),
    ).toHaveAttribute('aria-current', 'date');
    expect(schedule.getByText('Servis TV')).toBeInTheDocument();

    await user.click(schedule.getByRole('button', { name: /sel 20 okt/i }));
    expect(schedule.getByText('Servis Kipas Angin')).toBeInTheDocument();

    await user.click(schedule.getByRole('button', { name: 'Minggu berikutnya' }));
    expect(schedule.getByText('26 Oktober – 1 November 2026')).toBeInTheDocument();
    expect(schedule.getByText(/tidak ada jadwal/i)).toBeInTheDocument();
  });

  it('tombol Keluar memanggil API logout lalu kembali ke halaman Masuk', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const { router } = renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });

    const nav = screen.getByRole('navigation', { name: /menu penyedia/i });
    await user.click(within(nav).getByRole('button', { name: 'Keluar' }));
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/auth/logout');
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('panel Pesanan Masuk punya tautan Lihat semua pesanan', () => {
    renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });
    expect(ordersTable().getByRole('link', { name: 'Lihat semua pesanan' })).toHaveAttribute(
      'href',
      '/dashboard/provider/pesanan',
    );
  });

  it('pesanan di luar radius menampilkan chip jarak', async () => {
    fakeApi.provider.profile.lat = -6.2383;
    fakeApi.provider.profile.lng = 106.9756;
    fakeApi.provider.profile.service_radius_km = 5;
    fakeApi.bookings = [
      baseBooking({
        id: '88888888-8888-4888-8888-888888888801',
        code: 'DJC-JAUH',
        customer: { name: 'Pelanggan Jauh', phone: '+6281200000021' },
        service_mode: 'at_customer',
        location: {
          area: 'Tambun Selatan',
          address: 'Jl. Sultan Hasanudin No. 10, Bekasi',
          lat: -6.3283,
          lng: 106.9756,
        },
      }),
      baseBooking({
        id: '88888888-8888-4888-8888-888888888802',
        code: 'DJC-DEKAT',
        customer: { name: 'Pelanggan Dekat', phone: '+6281200000022' },
        service_mode: 'at_customer',
        location: {
          area: 'Bekasi Selatan',
          address: 'Jl. Ahmad Yani No. 20, Bekasi',
          lat: -6.245,
          lng: 106.9756,
        },
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    expect(await ordersTable().findByText('Pelanggan Jauh')).toBeVisible();
    expect(ordersTable().getByText('Pelanggan Dekat')).toBeVisible();

    const farRow = ordersTable().getByText('Pelanggan Jauh').closest('tr');
    const nearRow = ordersTable().getByText('Pelanggan Dekat').closest('tr');
    expect(within(farRow).getByText(/di luar radius 5 km/)).toBeVisible();
    expect(within(nearRow).queryByText(/di luar radius/)).not.toBeInTheDocument();
  });
});

describe('Halaman Pesanan penyedia', () => {
  it('menampilkan judul Pesanan dan filter Baru aktif', () => {
    renderAt('/dashboard/provider/pesanan', { user: DEMO_ACCOUNTS.provider });
    expect(screen.getByRole('heading', { level: 1, name: 'Pesanan' })).toBeVisible();
    const filterGroup = within(screen.getByRole('group', { name: 'Filter status pesanan' }));
    expect(filterGroup.getByRole('button', { name: /^Baru \(/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('heading', { name: /selamat datang/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /ringkasan bulan ini/i })).not.toBeInTheDocument();
  });

  it('filter Selesai hanya menampilkan pesanan selesai', async () => {
    fakeApi.bookings = [
      baseBooking({
        id: '77777777-7777-4777-8777-777777777701',
        code: 'DJC-BARU-1',
        status: 'paid',
        customer: { name: 'Pelanggan Baru', phone: '+6281200000001' },
      }),
      baseBooking({
        id: '77777777-7777-4777-8777-777777777702',
        code: 'DJC-SELESAI-1',
        status: 'completed',
        customer: { name: 'Pelanggan Selesai 1', phone: null },
        allowed_actions: [],
      }),
      baseBooking({
        id: '77777777-7777-4777-8777-777777777703',
        code: 'DJC-SELESAI-2',
        status: 'completed',
        customer: { name: 'Pelanggan Selesai 2', phone: null },
        allowed_actions: [],
      }),
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pesanan', { user: LIVE_PROVIDER });
    await screen.findByText('Pelanggan Baru');

    const filterGroup = within(screen.getByRole('group', { name: 'Filter status pesanan' }));
    await user.click(filterGroup.getByRole('button', { name: 'Selesai (2)' }));

    const panel = within(screen.getByRole('region', { name: 'Pesanan selesai' }));
    expect(panel.queryByText('Pelanggan Baru')).not.toBeInTheDocument();
    const badges = [...panel.getByRole('table').querySelectorAll('.dash-status')];
    expect(badges).toHaveLength(2);
    badges.forEach((badge) => expect(badge).toHaveTextContent('Selesai'));
  });

  it('tombol Batalkan hanya muncul di rincian setelah Lihat', async () => {
    fakeApi.bookings = [baseBooking()];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pesanan', { user: LIVE_PROVIDER });
    await screen.findByText('Budi S.');

    expect(
      screen.queryByRole('button', { name: 'Batalkan pesanan Budi S., DJC-20261019-0001' }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Lihat pesanan Budi S., DJC-20261019-0001' }),
    );
    expect(
      screen.getByRole('button', { name: 'Batalkan pesanan Budi S., DJC-20261019-0001' }),
    ).toBeVisible();
  });

  it('menu Pesanan dan lonceng mengarah ke halaman Pesanan', () => {
    renderAt('/dashboard/provider/pesanan', { user: DEMO_ACCOUNTS.provider });
    const nav = screen.getByRole('navigation', { name: /menu penyedia/i });
    expect(within(nav).getByRole('link', { name: /^Pesanan/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: /^Notifikasi,/ })).toHaveAttribute(
      'href',
      '/dashboard/provider/pesanan',
    );
  });

  it('tab bawah penyedia berisi Beranda, Pesanan, Jadwal, Chat, Dana', () => {
    renderAt('/dashboard/provider/pesanan', { user: DEMO_ACCOUNTS.provider });
    const tabbar = within(screen.getByRole('navigation', { name: 'Menu bawah' }));
    const links = tabbar.getAllByRole('link');
    expect(links.map((el) => el.querySelector('.dash-tabbar__label')?.textContent)).toEqual([
      'Beranda',
      'Pesanan',
      'Jadwal',
      'Chat',
      'Dana',
    ]);
  });
});

describe('Halaman Jadwal penyedia', () => {
  it('menampilkan judul Jadwal, agenda mingguan, dan pengaturan jam operasional', () => {
    renderAt('/dashboard/provider/jadwal', { user: DEMO_ACCOUNTS.provider });
    expect(screen.getByRole('heading', { level: 1, name: 'Jadwal' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Jadwal Minggu Ini' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Pengaturan Jadwal Operasional' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: /selamat datang/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /profil penyedia/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /profil penyedia/i })).not.toBeInTheDocument();
  });

  it('tab bawah Jadwal aktif dan mengarah ke halaman Jadwal', () => {
    renderAt('/dashboard/provider/jadwal', { user: DEMO_ACCOUNTS.provider });
    const tabbar = within(screen.getByRole('navigation', { name: 'Menu bawah' }));
    const jadwalTab = tabbar.getByRole('link', { name: 'Jadwal' });
    expect(jadwalTab).toHaveAttribute('href', '/dashboard/provider/jadwal');
    expect(jadwalTab).toHaveAttribute('aria-current', 'page');
    expect(tabbar.getByRole('link', { name: 'Beranda' })).not.toHaveAttribute('aria-current');
  });

  it('menu samping Jadwal mengarah ke halaman Jadwal', () => {
    renderAt('/dashboard/provider/jadwal', { user: DEMO_ACCOUNTS.provider });
    const nav = screen.getByRole('navigation', { name: /menu penyedia/i });
    const jadwalLink = within(nav).getByRole('link', { name: 'Jadwal' });
    expect(jadwalLink).toHaveAttribute('href', '/dashboard/provider/jadwal');
    expect(jadwalLink).toHaveAttribute('aria-current', 'page');
  });
});
