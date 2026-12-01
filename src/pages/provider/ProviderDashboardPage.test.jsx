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
    expect(within(nav).getByRole('link', { name: 'Pesanan Masuk, 2 baru' })).toHaveAttribute(
      'href',
      '#pesanan',
    );
    expect(within(nav).getByRole('link', { name: /profil saya/i })).toHaveAttribute(
      'href',
      '#profil',
    );
    expect(within(nav).getByRole('link', { name: /ulasan/i })).toHaveAttribute('href', '#ulasan');
    expect(within(nav).getByRole('link', { name: /layanan saya/i })).toHaveAttribute(
      'href',
      '#layanan',
    );
    expect(screen.getByRole('link', { name: 'Notifikasi, 4 belum dibaca' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /kelengkapan profil/i })).toHaveAttribute(
      'aria-valuenow',
      '85',
    );
  });

  it('memproses alur pesanan penuh dari requested → accepted → in_progress → completed ke API backend', async () => {
    fakeApi.bookings = [
      {
        id: '22222222-2222-4222-8222-222222222222',
        code: 'DJC-20261019-0001',
        status: 'requested',
        service: { id: 'svc-1', title: 'Servis Kipas Angin' },
        provider: { id: 'prov-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
        customer: { name: 'Budi S.', phone: null },
        scheduled_date: '2026-10-19',
        start_time: '10:00',
        service_mode: 'at_customer',
        location: { area: 'Bekasi Selatan', address: null },
        customer_note: 'Kipas tidak menyala',
        pricing_type_snapshot: 'starting_from',
        unit_price_snapshot: 50000,
        quantity: 1,
        estimated_total: 50000,
        actual_quantity: null,
        final_total: null,
        created_at: '2026-10-19T01:00:00.000Z',
      },
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    expect(await ordersTable().findByText('Budi S.')).toBeVisible();

    // 1. Terima (requested → accepted)
    await user.click(
      ordersTable().getByRole('button', { name: 'Terima pesanan Budi S., DJC-20261019-0001' }),
    );
    expect(await screen.findByText(/kini berstatus diterima/i)).toBeInTheDocument();

    // 2. Mulai (accepted → in_progress)
    await user.click(ordersTable().getByRole('button', { name: /mulai pesanan budi/i }));
    expect(await screen.findByText(/kini berstatus diproses/i)).toBeInTheDocument();

    // 3. Selesai (in_progress → completed dengan final_total)
    await user.click(ordersTable().getByRole('button', { name: /selesai pesanan budi/i }));
    const dialog = within(screen.getByRole('dialog', { name: /selesaikan pesanan/i }));
    const totalInput = dialog.getByLabelText(/total biaya akhir/i);
    await user.clear(totalInput);
    await user.type(totalInput, '85000');
    await user.click(dialog.getByRole('button', { name: 'Konfirmasi Selesai' }));

    expect(await screen.findByText(/kini berstatus selesai/i)).toBeInTheDocument();
    expect(fakeApi.calls.map((c) => `${c.method} ${c.path}`)).toEqual(
      expect.arrayContaining([
        'PUT /bookings/22222222-2222-4222-8222-222222222222/accept',
        'PUT /bookings/22222222-2222-4222-8222-222222222222/start',
        'PUT /bookings/22222222-2222-4222-8222-222222222222/complete',
      ]),
    );
    const completeCall = fakeApi.calls.find((c) => c.path.endsWith('/complete'));
    expect(completeCall.body).toEqual({ final_total: 85000 });
  });

  it('menampilkan peta & tautan rute ke titik pelanggan hanya untuk pesanan yang sudah diterima', async () => {
    const base = {
      service: { id: 'svc-1', title: 'Servis Kipas Angin' },
      provider: { id: 'prov-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
      scheduled_date: '2026-10-19',
      start_time: '10:00',
      service_mode: 'at_customer',
      customer_note: '',
      pricing_type_snapshot: 'fixed',
      unit_price_snapshot: 50000,
      quantity: 1,
      estimated_total: 50000,
      actual_quantity: null,
      final_total: null,
      created_at: '2026-10-19T01:00:00.000Z',
    };
    fakeApi.bookings = [
      {
        ...base,
        id: '33333333-3333-4333-8333-333333333333',
        code: 'DJC-20261019-0002',
        status: 'accepted',
        customer: { name: 'Ani Wijaya', phone: '+6281200000011' },
        location: {
          area: 'Bekasi Selatan',
          address: 'Jl. Melati No. 5, Bekasi',
          lat: -6.238321,
          lng: 106.975612,
        },
      },
      {
        ...base,
        id: '33333333-3333-4333-8333-333333333334',
        code: 'DJC-20261019-0004',
        status: 'in_progress',
        customer: { name: 'Bambang H.', phone: '+6281200000022' },
        location: {
          area: 'Bekasi Utara',
          address: 'Jl. Kenanga No. 8, Bekasi',
          lat: -6.21,
          lng: 106.99,
          navigation_url: 'https://www.google.com/maps/dir/?api=1&destination=-6.21,106.99',
        },
      },
      {
        ...base,
        id: '44444444-4444-4444-8444-444444444444',
        code: 'DJC-20261019-0003',
        status: 'requested',
        customer: { name: 'Citra P.', phone: null },
        location: { area: 'Bekasi Timur', address: null, lat: null, lng: null },
      },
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

    // Pesanan yang belum diterima: titik pelanggan masih privat, jadi tidak ada peta/rute.
    await user.click(
      ordersTable().getByRole('button', { name: /^lihat pesanan citra p\., djc-/i }),
    );
    expect(screen.queryByRole('link', { name: /buka rute di google maps/i })).toBeNull();
  });

  it('menolak pesanan dengan alasan minimal 10 karakter ke API backend', async () => {
    fakeApi.bookings = [
      {
        id: '33333333-3333-4333-8333-333333333333',
        code: 'DJC-20261019-0002',
        status: 'requested',
        service: { id: 'svc-1', title: 'Servis TV' },
        provider: { id: 'prov-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
        customer: { name: 'Ani W.', phone: null },
        scheduled_date: '2026-10-19',
        start_time: '13:00',
        service_mode: 'at_customer',
        location: { area: 'Bekasi Timur', address: null },
        customer_note: '',
        pricing_type_snapshot: 'fixed',
        unit_price_snapshot: 100000,
        quantity: 1,
        estimated_total: 100000,
        created_at: '2026-10-19T01:00:00.000Z',
      },
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));

    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    await ordersTable().findByText('Ani W.');

    await user.click(ordersTable().getByRole('button', { name: /^tolak pesanan ani w\., djc-/i }));
    const dialog = within(screen.getByRole('dialog', { name: /tolak pesanan/i }));
    const reasonField = dialog.getByRole('textbox', { name: /alasan penolakan/i });
    expect(reasonField).toHaveAttribute('aria-invalid', 'false');
    await user.type(dialog.getByLabelText(/alasan penolakan/i), 'Singkat');
    await user.click(dialog.getByRole('button', { name: 'Ya, Tolak Pesanan' }));
    expect(dialog.getByText(/minimal 10 karakter/i)).toBeInTheDocument();

    await user.clear(dialog.getByLabelText(/alasan penolakan/i));
    await user.type(dialog.getByLabelText(/alasan penolakan/i), 'Jadwal penuh pada jam tersebut.');
    await user.click(dialog.getByRole('button', { name: 'Ya, Tolak Pesanan' }));

    expect(await screen.findByText(/pesanan ani w\. telah ditolak/i)).toBeInTheDocument();
    // KB-07: tombol Tolak sudah hilang, jadi fokus kembali ke kontrol di baris yang sama.
    await waitFor(() =>
      expect(ordersTable().getByRole('button', { name: /^lihat pesanan ani w\./i })).toHaveFocus(),
    );
    const rejectCall = fakeApi.calls.find((c) => c.path.endsWith('/reject'));
    expect(rejectCall.body).toEqual({ reason: 'Jadwal penuh pada jam tersebut.' });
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
    expect(await screen.findByText(/jadwal operasional mingguan berhasil disimpan/i)).toBeVisible();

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
    await user.click(portfolioSection.getByRole('button', { name: 'Hapus karya Servis Kipas' }));
    await waitFor(() => expect(portfolioSection.queryByText('Servis Kipas')).toBeNull());
  });

  it('dialog tolak: error terhubung ke kolom, dan Escape mengembalikan fokus ke tombol pembuka', async () => {
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: DEMO_ACCOUNTS.provider });
    const opener = ordersTable().getAllByRole('button', { name: /^tolak pesanan/i })[0];
    opener.focus();
    await user.click(opener);

    const dialogEl = screen.getByRole('dialog', { name: /tolak pesanan/i });
    const dialog = within(dialogEl);
    await user.click(dialog.getByRole('button', { name: 'Ya, Tolak Pesanan' }));
    const field = dialog.getByRole('textbox', { name: /alasan penolakan/i });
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

  it('konfirmasi lunas lewat POST /bookings/:id/confirm-payment', async () => {
    fakeApi.bookings = [
      {
        id: '55555555-5555-4555-8555-555555555501',
        code: 'DJC-PAY-1',
        status: 'in_progress',
        service: { id: 'svc-1', title: 'Servis Kipas Angin' },
        provider: { id: 'prov-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
        customer: { name: 'Ani Wijaya', phone: null },
        scheduled_date: '2026-10-19',
        start_time: '10:00',
        service_mode: 'at_customer',
        location: { area: 'Bekasi Selatan', address: null },
        pricing_type_snapshot: 'fixed',
        unit_price_snapshot: 50000,
        quantity: 1,
        estimated_total: 50000,
        payment: { method: 'transfer', status: 'unpaid', paid_at: null, accounts: null },
        created_at: '2026-10-19T01:00:00.000Z',
      },
      {
        id: '55555555-5555-4555-8555-555555555502',
        code: 'DJC-PAY-2',
        status: 'requested',
        service: { id: 'svc-1', title: 'Servis Kipas Angin' },
        customer: { name: 'Budi S.', phone: null },
        scheduled_date: '2026-10-19',
        start_time: '13:00',
        payment: { method: 'cod', status: 'unpaid', paid_at: null, accounts: null },
      },
    ];
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    await user.click(await ordersTable().findByRole('button', { name: /^lihat pesanan ani/i }));
    expect(ordersTable().getByText('Transfer · Belum dibayar')).toBeVisible();
    await user.click(ordersTable().getByRole('button', { name: /^konfirmasi lunas pesanan ani/i }));
    const dialog = within(
      screen.getByRole('alertdialog', { name: 'Konfirmasi pembayaran diterima?' }),
    );
    await user.click(dialog.getByRole('button', { name: 'Ya, Sudah Lunas' }));

    expect(await screen.findByText(/pembayaran pesanan ani wijaya.*ditandai lunas/i)).toBeVisible();
    expect(ordersTable().getByText('Transfer · Lunas')).toBeVisible();
    expect(
      ordersTable().queryByRole('button', { name: /^konfirmasi lunas/i }),
    ).not.toBeInTheDocument();
    expect(
      fakeApi.calls.some(
        (c) =>
          c.method === 'POST' &&
          c.path === '/bookings/55555555-5555-4555-8555-555555555501/confirm-payment',
      ),
    ).toBe(true);

    // Pesanan yang belum diterima tidak bisa ditandai lunas.
    await user.click(ordersTable().getByRole('button', { name: /^lihat pesanan budi/i }));
    expect(
      ordersTable().queryByRole('button', { name: /^konfirmasi lunas/i }),
    ).not.toBeInTheDocument();
  });

  it('dialog konfirmasi lunas menghapus error lama saat ditutup lalu dibuka ulang', async () => {
    fakeApi.bookings = [
      {
        id: '55555555-5555-4555-8555-555555555501',
        code: 'DJC-PAY-ERR',
        status: 'in_progress',
        service: { id: 'svc-1', title: 'Servis Kipas Angin' },
        provider: { id: 'prov-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
        customer: { name: 'Ani Wijaya', phone: null },
        scheduled_date: '2026-10-19',
        start_time: '10:00',
        service_mode: 'at_customer',
        location: { area: 'Bekasi Selatan', address: null },
        pricing_type_snapshot: 'fixed',
        unit_price_snapshot: 50000,
        quantity: 1,
        estimated_total: 50000,
        payment: { method: 'transfer', status: 'unpaid', paid_at: null, accounts: null },
        created_at: '2026-10-19T01:00:00.000Z',
      },
    ];
    let failOnce = true;
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        if (failOnce && String(input).includes('/confirm-payment')) {
          failOnce = false;
          return Promise.resolve(
            new Response(
              JSON.stringify({
                error: { code: 'CONFLICT', message: 'Koneksi ke server sedang sibuk.' },
              }),
              { status: 409, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return fakeFetch(input, init);
      }),
    );
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });

    await user.click(await ordersTable().findByRole('button', { name: /^lihat pesanan ani/i }));
    await user.click(ordersTable().getByRole('button', { name: /^konfirmasi lunas pesanan ani/i }));
    const dialog = () =>
      within(screen.getByRole('alertdialog', { name: 'Konfirmasi pembayaran diterima?' }));
    await user.click(dialog().getByRole('button', { name: 'Ya, Sudah Lunas' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('Koneksi ke server sedang sibuk.');

    await user.click(dialog().getByRole('button', { name: 'Batal' }));
    await user.click(ordersTable().getByRole('button', { name: /^konfirmasi lunas pesanan ani/i }));
    expect(dialog().queryByRole('alert')).not.toBeInTheDocument();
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

  it('mengelola tujuan pembayaran: validasi, tambah rekening & QRIS, dan hapus', async () => {
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    const user = userEvent.setup();
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    const panel = within(screen.getByRole('region', { name: 'Tujuan Pembayaran' }));
    expect(await panel.findByText(/belum ada tujuan pembayaran/i)).toBeVisible();

    await user.click(panel.getByRole('button', { name: 'Tambah Tujuan' }));
    await user.type(panel.getByLabelText('Nama bank *'), 'BCA');
    await user.type(panel.getByLabelText('Nomor rekening *'), '12ab');
    await user.click(panel.getByRole('button', { name: 'Simpan Tujuan' }));
    expect(panel.getByLabelText('Nomor rekening *')).toBeInvalid();
    expect(panel.getByLabelText('Nomor rekening *')).toHaveAccessibleDescription(/6–30 angka/);
    expect(panel.getByLabelText('Nama pemilik *')).toBeInvalid();

    await user.clear(panel.getByLabelText('Nomor rekening *'));
    await user.type(panel.getByLabelText('Nomor rekening *'), '1234 5678-90');
    await user.type(panel.getByLabelText('Nama pemilik *'), 'Deni Setiawan');
    await user.click(panel.getByRole('button', { name: 'Simpan Tujuan' }));
    expect(await panel.findByText('BCA · 1234567890')).toBeVisible();

    await user.click(panel.getByRole('button', { name: 'Tambah Tujuan' }));
    await user.selectOptions(panel.getByLabelText('Jenis tujuan *'), 'qris');
    await user.type(panel.getByLabelText(/nama qris/i), 'A');
    await user.upload(
      panel.getByLabelText(/gambar qris/i),
      new File(['x'], 'qris.png', { type: 'image/png' }),
    );
    await user.click(panel.getByRole('button', { name: 'Simpan Tujuan' }));
    expect(panel.getByLabelText(/nama qris/i)).toBeInvalid();
    await user.clear(panel.getByLabelText(/nama qris/i));
    await user.click(panel.getByRole('button', { name: 'Simpan Tujuan' }));
    expect(await panel.findByRole('img', { name: 'Kode QRIS' })).toBeVisible();
    const posts = fakeApi.calls.filter(
      (c) => c.method === 'POST' && c.path === '/provider/payment-accounts',
    );
    expect(posts[0].body).toEqual({
      type: 'bank',
      provider_name: 'BCA',
      account_number: '1234567890',
      account_holder: 'Deni Setiawan',
    });
    expect(posts[1].body).toEqual({
      type: 'qris',
      image: expect.stringMatching(/^data:image\/png;base64,/),
    });

    await user.click(panel.getByRole('button', { name: 'Hapus BCA 1234567890' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ya, Hapus' }),
    );
    await waitFor(() => expect(panel.queryByText('BCA · 1234567890')).not.toBeInTheDocument());
    expect(fakeApi.calls.some((c) => c.method === 'DELETE' && c.path.endsWith('/acc-1'))).toBe(
      true,
    );
  });

  it('tujuan pembayaran dibatasi 5', async () => {
    fakeApi.provider.paymentAccounts = Array.from({ length: 5 }, (_, i) => ({
      id: `acc-${i}`,
      type: 'bank',
      provider_name: `Bank ${i}`,
      account_number: `12345678${i}`,
      account_holder: 'Deni',
      qris_image_url: null,
    }));
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    renderAt('/dashboard/provider', { user: LIVE_PROVIDER });
    const panel = within(screen.getByRole('region', { name: 'Tujuan Pembayaran' }));
    expect(await panel.findByText('Bank 4 · 123456784')).toBeVisible();
    expect(panel.getByRole('button', { name: 'Tambah Tujuan' })).toBeDisabled();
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
});
