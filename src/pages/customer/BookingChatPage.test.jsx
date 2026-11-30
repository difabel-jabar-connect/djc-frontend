import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { getThread, sendMessage, unreadCount } from '@/features/chat/chatStore';
import { resetChatSync } from '@/features/chat/chatSync';
import { fakeApi, fakeFetch } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

// Socket tiruan yang tidak pernah tersambung: riwayat chat diambil lewat REST.
vi.mock('@/features/chat/socket', () => {
  const socket = { connected: false, on: vi.fn(), emit: vi.fn(), timeout: () => socket };
  return { connectSocket: () => socket, disconnectSocket: vi.fn() };
});

const customer = { user: DEMO_ACCOUNTS.customer };
const provider = { user: DEMO_ACCOUNTS.provider };

describe('Chat pesanan (pelanggan)', () => {
  it('menampilkan riwayat, mengirim pesan, dan menerima balasan secara real-time', async () => {
    const user = userEvent.setup();
    renderAt('/bookings/BK-0011/chat', customer);

    expect(screen.getByRole('heading', { level: 2, name: 'Deni Setiawan' })).toBeInTheDocument();
    const log = within(screen.getByRole('log', { name: 'Deni Setiawan' }));
    expect(log.getByText(/kemungkinan kapasitornya/i)).toBeInTheDocument();
    // Membuka chat menandai balasan penyedia sudah dibaca.
    expect(unreadCount(getThread('BK-0011'), 'customer')).toBe(0);

    const input = screen.getByLabelText('Tulis pesan untuk Deni Setiawan');
    await user.type(input, 'Baik Pak, saya tunggu jam 10.{Enter}');
    expect(log.getByText('Baik Pak, saya tunggu jam 10.')).toBeInTheDocument();
    expect(input).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Kirim pesan' })).toBeDisabled();

    // Balasan dari penyedia (tab lain) langsung tampil tanpa memuat ulang.
    act(() => {
      sendMessage('BK-0011', 'provider', 'Siap, Pak Budi. Saya berangkat 09.30.');
    });
    expect(log.getByText('Siap, Pak Budi. Saya berangkat 09.30.')).toBeInTheDocument();

    // Balasan cepat hanya muncul saat kolom kosong.
    await user.click(screen.getByRole('button', { name: 'Terima kasih!' }));
    expect(log.getByText('Terima kasih!')).toBeInTheDocument();
  });

  it('pesanan yang sudah selesai hanya menampilkan riwayat chat', () => {
    renderAt('/bookings/BK-0009/chat', customer);
    expect(screen.getByText(/pesanan ini sudah ditutup/i)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('kode pesanan tidak dikenal', () => {
    renderAt('/bookings/BK-9999/chat', customer);
    expect(screen.getByRole('heading', { level: 1, name: 'Chat tidak ditemukan' })).toBeVisible();
  });
});

describe('Chat penyedia', () => {
  it('kotak masuk menampilkan percakapan dan bisa membalas pelanggan', async () => {
    const user = userEvent.setup();
    act(() => {
      sendMessage('BK-0011', 'customer', 'Pak, kipasnya ada dua ya.');
    });
    const { router } = renderAt('/dashboard/provider/chat', provider);

    const nav = within(screen.getByRole('navigation', { name: 'Menu penyedia' }));
    expect(nav.getByRole('link', { name: 'Chat, 1 belum dibaca' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await user.click(screen.getByRole('link', { name: /budi santoso.*1 pesan belum dibaca/i }));
    expect(router.state.location.pathname).toBe('/dashboard/provider/chat/BK-0011');

    const log = within(screen.getByRole('log', { name: 'Budi Santoso' }));
    expect(log.getByText('Pak, kipasnya ada dua ya.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Tulis pesan untuk Budi Santoso'), 'Siap, Pak.');
    await user.click(screen.getByRole('button', { name: 'Kirim pesan' }));
    expect(log.getByText('Siap, Pak.')).toBeInTheDocument();
    expect(getThread('BK-0011').messages.at(-1)).toMatchObject({
      from: 'provider',
      text: 'Siap, Pak.',
    });
  });
});

describe('Chat pesanan dari API (issue #41)', () => {
  const BOOKING_ID = '22222222-2222-4222-8222-222222222202';
  const backendCustomer = {
    user: {
      id: '11111111-1111-4111-8111-111111111101',
      name: 'Ani Wijaya',
      email: 'ani@djc.test',
      role: 'customer',
    },
  };
  const apiBooking = (status) => ({
    id: BOOKING_ID,
    code: 'DJC-0002',
    status,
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
    can_review: false,
    created_at: '2026-11-25T03:00:00.000Z',
  });

  /** Backend tiruan + endpoint chat (riwayat pesan & inbox). */
  function serveChat(status) {
    fakeApi.bookings = [apiBooking(status)];
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        const url = String(input);
        const reply = (body) =>
          Promise.resolve(
            new Response(JSON.stringify(body), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        if (url.includes('/messages/read')) return reply({ data: { updated: 1 } });
        if (url.includes('/messages')) {
          return reply({
            data: {
              booking: {
                id: BOOKING_ID,
                status,
                can_send: ['requested', 'accepted', 'in_progress'].includes(status),
              },
              provider_disability_type: null,
              messages: [
                {
                  id: 'm-1',
                  booking_id: BOOKING_ID,
                  sender_role: 'provider',
                  message_text: 'Celananya bisa diantar besok pagi.',
                  is_read: false,
                  created_at: '2026-11-25T04:00:00.000Z',
                },
              ],
            },
            meta: {},
          });
        }
        if (url.includes('/chat/inbox')) return reply({ data: [] });
        return fakeFetch(input, init);
      }),
    );
  }

  afterEach(() => resetChatSync());

  it.each([
    ['requested', true],
    ['accepted', true],
    ['in_progress', true],
    ['completed', false],
    ['cancelled', false],
    ['rejected', false],
  ])('status %s terbuka tanpa error dan memuat thread dari API', async (status, canReply) => {
    serveChat(status);
    renderAt('/bookings/DJC-0002/chat', backendCustomer);

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Siti Rahmawati' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Celananya bisa diantar besok pagi.')).toBeInTheDocument();
    expect(getThread('DJC-0002')).toMatchObject({ bookingId: BOOKING_ID, loaded: true });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    if (canReply) {
      expect(screen.getByLabelText('Tulis pesan untuk Siti Rahmawati')).toBeInTheDocument();
    } else {
      expect(screen.getByText(/pesanan ini sudah ditutup/i)).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    }
  });

  it('menampilkan status memuat, bukan "tidak ditemukan", selama daftar pesanan diambil', async () => {
    serveChat('accepted');
    renderAt('/bookings/DJC-0002/chat', backendCustomer);
    expect(screen.getByText('Memuat chat…')).toBeInTheDocument();
    expect(screen.queryByText('Chat tidak ditemukan')).not.toBeInTheDocument();
    expect(await screen.findByText('Celananya bisa diantar besok pagi.')).toBeInTheDocument();
  });

  it('error saat render menampilkan pesan ramah, bukan stack trace', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = new Proxy(
      { code: 'BK-0099' },
      {
        get(target, key) {
          if (key === 'status') throw new Error('Rincian teknis rahasia');
          return target[key];
        },
      },
    );
    renderAt('/bookings/BK-0099/chat', { ...customer, bookings: [broken] });

    const alert = screen.getByRole('alert');
    expect(
      within(alert).getByRole('heading', { level: 1, name: 'Chat belum bisa ditampilkan' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Muat ulang halaman' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Kembali ke Pesanan Saya' })).toHaveAttribute(
      'href',
      '/bookings',
    );
    expect(document.body).not.toHaveTextContent(/rincian teknis rahasia|unexpected application/i);
    // Header situs tetap ada karena error ditangkap di rute chat.
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });
});
