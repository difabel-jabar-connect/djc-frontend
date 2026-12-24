import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';
import { SAMPLE_BOOKINGS } from '@/features/booking/customerBookings';

const customer = { user: DEMO_ACCOUNTS.customer };
const backendCustomer = {
  user: {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Ani Wijaya',
    email: 'ani@djc.test',
    role: 'customer',
  },
};
const bookingList = () => screen.getByRole('list', { name: /daftar pesanan/i });
const cardLinks = () =>
  within(bookingList())
    .getAllByRole('heading', { level: 2 })
    .map((heading) => within(heading).getByRole('link'));

describe('Halaman Pesanan Saya', () => {
  it('meminta masuk dulu bila belum login, lalu kembali ke halaman ini tanpa ?next= di URL', () => {
    sessionStorage.clear();
    const { router } = renderAt('/bookings?status=selesai');
    expect(
      screen.getByRole('heading', { level: 1, name: /selamat datang kembali/i }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toEqual({ from: '/bookings?status=selesai' });
  });

  it('menampilkan tab status beserta jumlah dan 5 pesanan pertama', () => {
    renderAt('/bookings', customer);
    expect(screen.getByRole('heading', { level: 1, name: 'Pesanan Saya' })).toBeVisible();

    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual([
      'Semua, 8 pesanan',
      'Menunggu pembayaran, 1 pesanan',
      'Dibayar, 1 pesanan',
      'Berjalan, 1 pesanan',
      'Selesai, 3 pesanan',
      'Dibatalkan/Kedaluwarsa, 2 pesanan',
    ]);
    expect(screen.getByRole('tab', { name: /^semua/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName(/^semua/i);

    expect(bookingList()).toHaveAccessibleName('Daftar pesanan, 5 dari 8 ditampilkan');
    expect(cardLinks().map((link) => link.textContent)).toEqual([
      'Layanan Kebersihan Rumah, BK-0012, status Menunggu pembayaran',
      'Servis Elektronik, BK-0011, status Dibayar, menunggu jadwal',
      'Desain Grafis, BK-0010, status Sedang dikerjakan',
      'Jahit & Permak Pakaian, BK-0009, status Selesai',
      'Kue & Kuliner Rumahan, BK-0008, status Dibatalkan',
    ]);
    expect(screen.queryByText(/batal otomatis dalam/i)).not.toBeInTheDocument();
    expect(screen.getByText(/bayar sebelum .* wib/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /bayar sekarang.*BK-0012/i })).toHaveAttribute(
      'href',
      '/bookings/BK-0012/pembayaran',
    );
    expect(screen.getByText('Sel, 27 Okt 2026 · 09.00 WIB')).toBeInTheDocument();
    expect(screen.getByText('Total Rp105.000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Beri ulasan untuk Siti Nurjanah' })).toHaveAttribute(
      'href',
      '/bookings/BK-0009',
    );
  });

  it('Muat lebih banyak menampilkan sisa pesanan dan memindahkan fokus ke item baru', async () => {
    const user = userEvent.setup();
    renderAt('/bookings', customer);

    await user.click(screen.getByRole('button', { name: /muat lebih banyak/i }));
    expect(bookingList()).toHaveAccessibleName('Daftar pesanan, 8 dari 8 ditampilkan');
    expect(cardLinks()[5]).toHaveFocus();
    expect(screen.queryByRole('button', { name: /muat lebih banyak/i })).not.toBeInTheDocument();
    expect(screen.getByText('Menampilkan 8 dari 8 pesanan')).toBeInTheDocument();
  });

  it('tab bisa dipilih dengan panah kiri/kanan dan tersimpan di URL', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/bookings', customer);

    screen.getByRole('tab', { name: /^semua/i }).focus();
    await user.keyboard('{ArrowLeft}');
    const batal = screen.getByRole('tab', { name: /^dibatalkan\/kedaluwarsa/i });
    expect(batal).toHaveFocus();
    expect(batal).toHaveAttribute('aria-selected', 'true');
    expect(batal).toHaveAttribute('tabindex', '0');
    expect(router.state.location.search).toBe('?status=batal');
    expect(cardLinks().map((link) => link.textContent)).toEqual([
      'Kue & Kuliner Rumahan, BK-0008, status Dibatalkan',
      'Terapi Pijat, BK-0005, status Pembayaran kedaluwarsa',
    ]);

    await user.keyboard('{Home}{ArrowRight}');
    expect(screen.getByRole('tab', { name: /^menunggu pembayaran/i })).toHaveFocus();
    expect(router.state.location.search).toBe('?status=menunggu_bayar');
    expect(cardLinks()).toHaveLength(1);
  });

  it('membaca filter dari URL (?status=menunggu_bayar, ?status=selesai, dan nilai lama ke Semua)', () => {
    const { unmount } = renderAt('/bookings?status=menunggu_bayar', customer);
    expect(screen.getByRole('tab', { name: /^menunggu pembayaran/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(cardLinks()).toHaveLength(1);
    expect(screen.getByRole('link', { name: /bayar sekarang.*BK-0012/i })).toHaveAttribute(
      'href',
      '/bookings/BK-0012/pembayaran',
    );
    unmount();

    const second = renderAt('/bookings?status=selesai', customer);
    expect(screen.getByRole('tab', { name: /^selesai/i })).toHaveAttribute('aria-selected', 'true');
    expect(cardLinks()).toHaveLength(3);
    expect(screen.getAllByRole('link', { name: /^beri ulasan/i })).toHaveLength(1);
    second.unmount();

    renderAt('/bookings?status=tidak_dikenal', customer);
    expect(screen.getByRole('tab', { name: /^semua/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('pesanan ke penyedia dari backend (bukan data contoh) tetap tampil tanpa error', () => {
    const base = SAMPLE_BOOKINGS[0];
    const bookings = [
      {
        ...base,
        code: 'BK-0021',
        providerId: '6f1c2a9e-1111-4c2b-9d3e-000000000001',
        provider: { name: 'Asep Gunawan', initials: 'AG', avatarColor: '#3b7dd8', city: 'Bandung' },
      },
      { ...base, code: 'BK-0020', providerId: '6f1c2a9e-1111-4c2b-9d3e-000000000002' },
    ];
    renderAt('/bookings', { ...customer, bookings });
    expect(cardLinks().map((link) => link.textContent)).toEqual([
      'Layanan Kebersihan Rumah, BK-0021, status Menunggu pembayaran',
      'Layanan Kebersihan Rumah, BK-0020, status Menunggu pembayaran',
    ]);
    expect(within(bookingList()).getByText('Asep Gunawan · Penyedia')).toBeInTheDocument();
    expect(within(bookingList()).getByText('Penyedia layanan · Penyedia')).toBeInTheDocument();
  });

  it('kartu berjalan dengan provider_done_at menampilkan teks dan tautan Konfirmasi', async () => {
    fakeApi.bookings = [
      {
        id: '22222222-2222-4222-8222-222222222209',
        code: 'DJC-0009',
        status: 'in_progress',
        service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
        provider: {
          id: '44444444-4444-4444-8444-444444444401',
          display_name: 'Siti Rahmawati',
          city: 'Kota Bandung',
        },
        scheduled_date: '2026-12-10',
        start_time: '10:00',
        service_mode: 'at_provider',
        pricing_type_snapshot: 'fixed',
        unit_price_snapshot: 35000,
        quantity: 1,
        estimated_total: 35000,
        price: { total: 35000 },
        provider_done_at: '2026-12-10T05:00:00.000Z',
        confirm_due_at: '2026-12-11T05:00:00.000Z',
        allowed_actions: ['confirm'],
        can_review: false,
        created_at: '2026-12-09T03:00:00.000Z',
      },
    ];

    renderAt('/bookings', backendCustomer);
    expect(await screen.findByText('DJC-0009')).toBeInTheDocument();
    expect(cardLinks().map((link) => link.textContent)).toEqual([
      'Permak celana, DJC-0009, status Menunggu konfirmasimu',
    ]);
    expect(
      screen.getByText(/penyedia menandai selesai\. konfirmasi sebelum .* wib\./i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Konfirmasi pesanan DJC-0009' })).toHaveAttribute(
      'href',
      '/bookings/DJC-0009',
    );
  });

  it('akun backend (UUID) memuat riwayat dari GET /bookings dan menangani error + coba lagi', async () => {
    const user = userEvent.setup();
    fakeApi.bookings = [
      {
        id: '22222222-2222-4222-8222-222222222202',
        code: 'DJC-0002',
        status: 'paid',
        service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
        provider: {
          id: '44444444-4444-4444-8444-444444444401',
          display_name: 'Siti Rahmawati',
          city: 'Kota Bandung',
          phone: '+6281234567891',
          address_detail: 'Jl. Dago No. 10',
        },
        scheduled_date: '2026-11-28',
        start_time: '10:00',
        service_mode: 'at_provider',
        pricing_type_snapshot: 'fixed',
        unit_price_snapshot: 35000,
        quantity: 1,
        estimated_total: 35000,
        price: { total: 35000 },
        payment: {
          due_at: '2026-11-25T03:30:00.000Z',
          paid_at: '2026-11-25T03:10:00.000Z',
          refunded_at: null,
          pay_url: null,
        },
        allowed_actions: ['cancel'],
        can_review: false,
        created_at: '2026-11-25T03:00:00.000Z',
      },
    ];

    fakeApi.offline = true;
    renderAt('/bookings', backendCustomer);
    expect(await screen.findByRole('alert')).toHaveTextContent(/tidak dapat terhubung ke server/i);

    fakeApi.offline = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(await screen.findByText('DJC-0002')).toBeInTheDocument();
    expect(cardLinks().map((link) => link.textContent)).toEqual([
      'Permak celana, DJC-0002, status Dibayar, menunggu jadwal',
    ]);
    expect(fakeApi.calls.some((c) => c.method === 'GET' && c.path === '/bookings')).toBe(true);
  });

  it('real-time: status yang diubah penyedia tampil tanpa muat ulang halaman', async () => {
    const row = {
      id: '22222222-2222-4222-8222-222222222203',
      code: 'DJC-0003',
      status: 'paid',
      service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
      provider: {
        id: '44444444-4444-4444-8444-444444444401',
        display_name: 'Siti Rahmawati',
        city: 'Kota Bandung',
      },
      scheduled_date: '2026-11-28',
      start_time: '10:00',
      service_mode: 'at_provider',
      pricing_type_snapshot: 'fixed',
      unit_price_snapshot: 35000,
      quantity: 1,
      estimated_total: 35000,
      price: { total: 35000 },
      allowed_actions: ['cancel'],
      can_review: false,
      created_at: '2026-11-25T03:00:00.000Z',
    };
    fakeApi.bookings = [row];
    renderAt('/bookings', backendCustomer);
    expect(await screen.findByText('DJC-0003')).toBeInTheDocument();
    expect(cardLinks()[0]).toHaveTextContent(/status Dibayar/);

    // Penyedia menekan Mulai; pelanggan kembali ke tab ini.
    fakeApi.bookings = [{ ...row, status: 'in_progress', allowed_actions: [] }];
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(cardLinks()[0]).toHaveTextContent(/status Sedang dikerjakan/i));
  });

  it('pesanan expired dengan alasan Pembayaran gagal. berlabel Pembayaran gagal di daftar', async () => {
    fakeApi.bookings = [
      {
        id: '22222222-2222-4222-8222-222222222210',
        code: 'DJC-0010',
        status: 'expired',
        status_reason: 'Pembayaran gagal.',
        service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
        provider: {
          id: '44444444-4444-4444-8444-444444444401',
          display_name: 'Siti Rahmawati',
          city: 'Kota Bandung',
        },
        scheduled_date: '2026-12-10',
        start_time: '10:00',
        service_mode: 'at_provider',
        pricing_type_snapshot: 'fixed',
        unit_price_snapshot: 35000,
        quantity: 1,
        estimated_total: 35000,
        price: { total: 35000 },
        allowed_actions: [],
        can_review: false,
        created_at: '2026-12-09T03:00:00.000Z',
      },
    ];

    renderAt('/bookings', backendCustomer);
    expect(await screen.findByText('DJC-0010')).toBeInTheDocument();
    expect(cardLinks().map((link) => link.textContent)).toEqual([
      'Permak celana, DJC-0010, status Pembayaran gagal',
    ]);
  });
});
