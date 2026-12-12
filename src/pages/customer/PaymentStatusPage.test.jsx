import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { openExternal } from '@/lib/externalNavigation';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';

vi.mock('@/lib/externalNavigation', () => ({
  openExternal: vi.fn(),
}));

const BASE_TIME = new Date('2026-12-10T07:00:00.000Z'); // 14.00 WIB

const backendCustomer = {
  user: {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'Ani Wijaya',
    email: 'ani@djc.test',
    role: 'customer',
  },
};

const apiBooking = (overrides = {}) => ({
  id: '22222222-2222-4222-8222-222222222202',
  code: 'DJC-0002',
  status: 'pending_payment',
  service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
  provider: {
    id: '44444444-4444-4444-8444-444444444401',
    display_name: 'Siti Rahmawati',
    city: 'Kota Bandung',
    district: 'Coblong',
    phone: null,
    address_detail: null,
  },
  scheduled_date: '2026-12-12',
  start_time: '10:00',
  service_mode: 'at_provider',
  customer_note: '',
  pricing_type_snapshot: 'fixed',
  unit_price_snapshot: 35000,
  quantity: 1,
  estimated_total: 35000,
  final_total: null,
  price: { total: 35000, commission: null, net: null },
  payment: {
    due_at: '2026-12-10T07:30:00.000Z', // 14.30 WIB (30 menit dari BASE_TIME)
    paid_at: null,
    refunded_at: null,
    pay_url: 'https://pay.test/inv_22222222-2222-4222-8222-222222222202',
  },
  provider_done_at: null,
  confirm_due_at: null,
  completed_at: null,
  allowed_actions: ['pay', 'cancel'],
  cancelled_by: null,
  status_reason: null,
  can_review: false,
  created_at: '2026-12-10T07:00:00.000Z',
  ...overrides,
});

beforeEach(() => {
  openExternal.mockClear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(BASE_TIME);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Halaman Menunggu Pembayaran', () => {
  it('menampilkan hitung mundur dan tombol Buka Halaman Bayar memanggil payBooking + openExternal', async () => {
    fakeApi.bookings = [apiBooking()];
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();
    expect(screen.getByText('DJC-0002')).toBeInTheDocument();
    expect(screen.getByText('Permak celana')).toBeInTheDocument();
    expect(screen.getByText('Siti Rahmawati')).toBeInTheDocument();
    expect(screen.getByText('Rp35.000')).toBeInTheDocument();
    expect(screen.getByText('30:00')).toBeInTheDocument();
    expect(screen.getByText(/bayar sebelum.*wib/i)).toBeInTheDocument();
    expect(screen.getByText('Sisa waktu 30 menit')).toBeInTheDocument();
    expect(
      screen.getByText(/status diperbarui otomatis setelah pembayaran dikonfirmasi/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Lihat Pesanan Saya' })).toHaveAttribute(
      'href',
      '/bookings',
    );

    await user.click(screen.getByRole('button', { name: 'Buka Halaman Bayar' }));

    await vi.waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1));
    expect(openExternal).toHaveBeenCalledWith(
      'https://pay.test/inv_22222222-2222-4222-8222-222222222202',
    );
    expect(
      fakeApi.calls.some(
        (call) =>
          call.method === 'POST' &&
          call.path === '/bookings/22222222-2222-4222-8222-222222222202/pay',
      ),
    ).toBe(true);
  });

  it('polling: status berubah ke paid setelah 3 detik → tampil Pembayaran berhasil dan fokus ke judul', async () => {
    fakeApi.bookings = [apiBooking()];

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();

    // Ubah status di backend tiruan ke paid sebelum tick polling berikutnya.
    fakeApi.bookings[0] = apiBooking({
      status: 'paid',
      payment: {
        due_at: '2026-12-10T07:30:00.000Z',
        paid_at: '2026-12-10T07:00:02.000Z',
        refunded_at: null,
        pay_url: null,
      },
      allowed_actions: ['cancel'],
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    const heading = await screen.findByRole('heading', { level: 1, name: 'Pembayaran berhasil' });
    expect(heading).toBeVisible();
    expect(heading).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2, name: 'Selanjutnya' })).toBeInTheDocument();
    expect(document.querySelector('.payment-status__lead')).toHaveTextContent(/pada/i);
    const chatLink = screen.getByRole('link', { name: 'Chat Penyedia' });
    const detailLink = screen.getByRole('link', { name: 'Lihat Detail Pesanan' });
    expect(detailLink).toHaveAttribute('href', '/bookings/DJC-0002');
    expect(chatLink).toHaveAttribute('href', '/bookings/DJC-0002/chat');
    expect(
      chatLink.compareDocumentPosition(detailLink) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Polling berhenti setelah status berubah.
    const detailCallsAfterPaid = fakeApi.calls.filter(
      (call) =>
        call.method === 'GET' && call.path === '/bookings/22222222-2222-4222-8222-222222222202',
    ).length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(
      fakeApi.calls.filter(
        (call) =>
          call.method === 'GET' && call.path === '/bookings/22222222-2222-4222-8222-222222222202',
      ),
    ).toHaveLength(detailCallsAfterPaid);
  });

  it('status expired menampilkan Pembayaran kedaluwarsa, alasan, dan tombol Pesan Ulang', async () => {
    fakeApi.bookings = [
      apiBooking({
        status: 'expired',
        status_reason: 'Batas waktu pembayaran habis.',
        allowed_actions: [],
      }),
    ];

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pembayaran kedaluwarsa' }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Pembayaran tidak diterima sampai batas waktu. Jadwal sudah dilepas; kamu bisa memesan ulang.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pesan Ulang' })).toHaveAttribute(
      'href',
      '/pesan/44444444-4444-4444-8444-444444444401',
    );
    expect(screen.getByRole('link', { name: 'Lihat Pesanan Saya' })).toHaveAttribute(
      'href',
      '/bookings',
    );
  });

  it('status expired dengan alasan gagal menampilkan judul Pembayaran gagal', async () => {
    fakeApi.bookings = [
      apiBooking({
        status: 'expired',
        status_reason: 'Pembayaran gagal.',
        allowed_actions: [],
      }),
    ];

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pembayaran gagal' }),
    ).toBeVisible();
    expect(
      screen.getByText('Pembayaran tidak berhasil. Jadwal sudah dilepas; kamu bisa memesan ulang.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pesan Ulang' })).toHaveAttribute(
      'href',
      '/pesan/44444444-4444-4444-8444-444444444401',
    );
  });

  it('hitung mundur memakai offset jam server (server_now), bukan jam perangkat', async () => {
    // Jam perangkat (BASE_TIME = 07:00Z) meleset +10 menit dibanding server (06:50Z).
    // Batas pembayaran 07:20Z → sisa waktu menurut server = 30:00 (bukan 20:00).
    fakeApi.bookings = [
      apiBooking({
        server_now: '2026-12-10T06:50:00.000Z',
        payment: {
          due_at: '2026-12-10T07:20:00.000Z',
          paid_at: null,
          refunded_at: null,
          pay_url: 'https://pay.test/inv_22222222-2222-4222-8222-222222222202',
        },
      }),
    ];

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();
    expect(screen.getByText('30:00')).toBeInTheDocument();
  });

  it('polling melambat ke 10 detik setelah 60 detik dan berhenti saat tab hidden', async () => {
    fakeApi.bookings = [apiBooking()];
    const countDetailCalls = () =>
      fakeApi.calls.filter(
        (call) =>
          call.method === 'GET' && call.path === '/bookings/22222222-2222-4222-8222-222222222202',
      ).length;

    const setVisibility = (value) => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => value,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    };

    try {
      renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
      ).toBeVisible();

      // Lewati 60 detik (20 polling @ 3 detik).
      for (let i = 0; i < 20; i += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(3000);
        });
      }
      const callsAt60s = countDetailCalls();

      // Setelah 60 detik: 3 dtk dan 9 dtk belum memicu polling baru.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(9000);
      });
      expect(countDetailCalls()).toBe(callsAt60s);

      // Pada detik ke-10: baru memicu 1 polling.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(countDetailCalls()).toBe(callsAt60s + 1);

      // Tab disembunyikan → polling berhenti walau waktu maju 30 detik.
      const callsBeforeHide = countDetailCalls();
      await act(async () => {
        setVisibility('hidden');
        await vi.advanceTimersByTimeAsync(30000);
      });
      expect(countDetailCalls()).toBe(callsBeforeHide);

      // Tab terlihat kembali → langsung memuat sekali.
      await act(async () => {
        setVisibility('visible');
        await Promise.resolve();
      });
      await vi.waitFor(() => expect(countDetailCalls()).toBe(callsBeforeHide + 1));
    } finally {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
    }
  });

  it('batas pembayaran lewat saat status masih pending menampilkan Batas pembayaran lewat', async () => {
    fakeApi.bookings = [
      apiBooking({
        status: 'pending_payment',
        payment: {
          due_at: '2026-12-10T06:55:00.000Z', // sudah lewat 5 menit
          paid_at: null,
          refunded_at: null,
          pay_url: null,
        },
        allowed_actions: ['pay', 'cancel'],
      }),
    ];

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Batas pembayaran lewat' }),
    ).toBeVisible();
    expect(screen.getByText('Pesanan akan dibatalkan otomatis.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pesan Ulang' })).toHaveAttribute(
      'href',
      '/pesan/44444444-4444-4444-8444-444444444401',
    );
    expect(screen.queryByRole('button', { name: 'Buka Halaman Bayar' })).not.toBeInTheDocument();
  });

  it('kode pesanan tidak ada menampilkan pesan tidak ditemukan dan tautan Pesanan Saya', async () => {
    fakeApi.bookings = [];

    renderAt('/bookings/DJC-9999/pembayaran', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pesanan tidak ditemukan' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Lihat Pesanan Saya' })).toHaveAttribute(
      'href',
      '/bookings',
    );
  });

  it('polling berhenti setelah 3 kali gagal berturut-turut dan menampilkan tombol Coba lagi', async () => {
    fakeApi.bookings = [apiBooking()];
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();

    fakeApi.offline = true;
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3000);
      });
    }

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/tidak dapat terhubung|belum bisa diperbarui/i);
    const retryButton = screen.getByRole('button', { name: 'Coba lagi' });
    expect(retryButton).toBeVisible();

    // Pulihkan koneksi & ubah ke paid, lalu tekan Coba lagi → langsung memperbarui status.
    fakeApi.offline = false;
    fakeApi.bookings[0] = apiBooking({ status: 'paid', allowed_actions: ['cancel'] });
    await user.click(retryButton);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pembayaran berhasil' }),
    ).toBeVisible();
  });

  it('pengumuman pembaca layar memakai floor menit dan pesan kurang dari 1 menit', async () => {
    fakeApi.bookings = [
      apiBooking({
        payment: {
          due_at: '2026-12-10T07:27:01.000Z', // 27:01 tersisa
          paid_at: null,
          refunded_at: null,
          pay_url: 'https://pay.test/inv_22222222-2222-4222-8222-222222222202',
        },
      }),
    ];

    const view = renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();
    expect(screen.getByText('Sisa waktu 27 menit')).toBeInTheDocument();
    view.unmount();

    fakeApi.bookings = [
      apiBooking({
        payment: {
          due_at: '2026-12-10T07:00:45.000Z', // 00:45 tersisa (< 1 menit)
          paid_at: null,
          refunded_at: null,
          pay_url: 'https://pay.test/inv_22222222-2222-4222-8222-222222222202',
        },
      }),
    ];

    renderAt('/bookings/DJC-0002/pembayaran', backendCustomer);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();
    expect(screen.getByText('Sisa waktu kurang dari 1 menit')).toBeInTheDocument();
  });
});
