import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { fakeApi, fakeFetch } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

const LIVE_ADMIN = {
  id: '99999999-9999-4999-8999-999999999999',
  role: 'admin',
  name: 'Admin PPSGHD',
  initials: 'AP',
  email: 'admin@djc.test',
};

const booking = (n, overrides = {}) => {
  const total =
    overrides.price?.total ?? overrides.final_total ?? overrides.estimated_total ?? 50000;
  const commission = overrides.price?.commission ?? Math.round(total * 0.1);
  const net = overrides.price?.net ?? total - commission;
  return {
    id: `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`,
    code: `DJC-${String(n).padStart(4, '0')}`,
    status: 'pending_payment',
    scheduled_date: '2026-11-20',
    start_time: '09:00',
    service_mode: 'at_customer',
    location_area: 'Coblong, Kota Bandung',
    pricing_type_snapshot: 'fixed',
    estimated_total: total,
    final_total: null,
    price: { total, commission, net },
    payment: {
      due_at: '2026-11-18T03:30:00.000Z',
      paid_at: null,
      refunded_at: null,
    },
    provider_done_at: null,
    completed_at: null,
    cancelled_by: null,
    status_reason: null,
    created_at: '2026-11-18T03:00:00.000Z',
    updated_at: '2026-11-18T03:00:00.000Z',
    service: { id: 's-1', title: 'Servis kipas angin' },
    category: { id: 'c-1', name: 'Servis Elektronik' },
    provider: { id: 'p-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
    customer: { id: 'u-1', name: 'Budi Santoso' },
    ...overrides,
  };
};
const lastCall = (path) => fakeApi.calls.filter((c) => c.path === path).at(-1);
const table = () => within(screen.getByRole('table', { name: /daftar pesanan/i }));

beforeEach(() => {
  fakeApi.reset();
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
});
afterEach(() => vi.unstubAllGlobals());

describe('Monitoring Pesanan live (AD10)', () => {
  it('memuat daftar dari GET /admin/bookings dengan paginasi dan filter status baru di server', async () => {
    const user = userEvent.setup();
    fakeApi.admin.bookings = Array.from({ length: 12 }, (_, i) => {
      if (i === 10) {
        return booking(i + 1, {
          status: 'paid',
          payment: {
            due_at: '2026-11-18T03:30:00.000Z',
            paid_at: '2026-11-18T03:10:00.000Z',
            refunded_at: null,
          },
        });
      }
      if (i === 11) {
        return booking(i + 1, {
          status: 'completed',
          final_total: 75000,
          price: { total: 75000, commission: 7500, net: 67500 },
          payment: {
            due_at: '2026-11-18T03:30:00.000Z',
            paid_at: '2026-11-18T03:10:00.000Z',
            refunded_at: null,
          },
        });
      }
      return booking(i + 1);
    });
    renderAt('/admin/pesanan', { user: LIVE_ADMIN });

    expect(await screen.findByText('Menampilkan 1–10 dari 12 pesanan')).toBeInTheDocument();
    expect(table().getAllByText('Servis Elektronik')).toHaveLength(10);
    await user.click(screen.getByRole('link', { name: /halaman 2/i }));
    expect(await screen.findByText('Menampilkan 11–12 dari 12 pesanan')).toBeInTheDocument();
    expect(lastCall('/admin/bookings').search).toContain('page=2');

    // Filter status baru dikirim sebagai status backend (`paid`, `completed`, `refunded`) dan reset ke halaman 1.
    await user.selectOptions(screen.getByLabelText('Status:'), 'dibayar');
    expect(await screen.findByText('Menampilkan 1–1 dari 1 pesanan')).toBeInTheDocument();
    expect(lastCall('/admin/bookings').search).toContain('status=paid');
    expect(lastCall('/admin/bookings').search).toContain('page=1');

    await user.selectOptions(screen.getByLabelText('Status:'), 'selesai');
    expect(await screen.findByText('Menampilkan 1–1 dari 1 pesanan')).toBeInTheDocument();
    expect(lastCall('/admin/bookings').search).toContain('status=completed');

    await user.type(screen.getByRole('searchbox'), 'tidak ada');
    expect(await screen.findByText('Tidak ada pesanan untuk filter ini')).toBeInTheDocument();
    expect(lastCall('/admin/bookings').search).toContain('q=tidak+ada');
  });

  it('rentang tanggal terbalik ditandai dan tidak dikirim ke server', async () => {
    fakeApi.admin.bookings = [booking(1)];
    renderAt('/admin/pesanan', { user: LIVE_ADMIN });
    await screen.findByText('DJC-0001');

    fireEvent.change(screen.getByLabelText('Jadwal dari:'), { target: { value: '2026-11-30' } });
    await waitFor(() =>
      expect(lastCall('/admin/bookings').search).toContain('date_from=2026-11-30'),
    );
    fireEvent.change(screen.getByLabelText('sampai:'), { target: { value: '2026-11-01' } });
    expect(await screen.findByText(/tanggal awal tidak boleh setelah/i)).toBeVisible();
    expect(screen.getByLabelText('sampai:')).toBeInvalid();
    expect(lastCall('/admin/bookings').search).not.toContain('date_to');
  });

  it('drawer menampilkan rincian biaya/komisi/bersih, status bayar WIB, dan riwayat dari GET /bookings/:id', async () => {
    const user = userEvent.setup();
    const row = booking(1, {
      status: 'paid',
      estimated_total: 100000,
      price: { total: 100000, commission: 10000, net: 90000 },
      payment: {
        due_at: '2026-11-18T03:30:00.000Z',
        paid_at: '2026-11-18T03:10:00.000Z',
        refunded_at: null,
      },
    });
    fakeApi.admin.bookings = [row];
    fakeApi.bookings = [
      {
        ...row,
        history: [
          {
            from_status: null,
            to_status: 'pending_payment',
            changed_by_role: 'customer',
            reason: null,
            created_at: '2026-11-18T03:00:00.000Z',
          },
          {
            from_status: 'pending_payment',
            to_status: 'paid',
            changed_by_role: 'system',
            reason: null,
            created_at: '2026-11-18T03:10:00.000Z',
          },
        ],
      },
    ];
    renderAt('/admin/pesanan', { user: LIVE_ADMIN });
    await user.click(await screen.findByRole('button', { name: 'Detail pesanan DJC-0001' }));
    const drawer = within(screen.getByRole('dialog', { name: 'DJC-0001' }));
    expect(drawer.getByText('Servis Elektronik')).toBeInTheDocument();
    expect(drawer.getByText('Total')).toBeInTheDocument();
    expect(drawer.getByText('Rp100.000')).toBeInTheDocument();
    expect(drawer.getByText('Komisi platform (10%)')).toBeInTheDocument();
    expect(drawer.getByText('Rp10.000')).toBeInTheDocument();
    expect(drawer.getByText('Diteruskan ke penyedia')).toBeInTheDocument();
    expect(drawer.getByText('Rp90.000')).toBeInTheDocument();
    expect(drawer.getByText(/dibayar .*wib/i)).toBeInTheDocument();
    expect(drawer.queryByText(/langsung ke penyedia/i)).not.toBeInTheDocument();
    expect(drawer.queryByRole('button', { name: /refund sengketa/i })).not.toBeInTheDocument();
    const events = within(await drawer.findByRole('list')).getAllByRole('listitem');
    expect(events[0]).toHaveTextContent(/dibayar, menunggu jadwal.*sistem.*terbaru/i);
    expect(events).toHaveLength(2);
  });

  it('refund sengketa: hanya untuk pesanan Selesai, validasi alasan < 10 karakter, dan sukses memperbarui status', async () => {
    const user = userEvent.setup();
    const paidRow = booking(1, {
      status: 'paid',
      payment: {
        due_at: '2026-11-18T03:30:00.000Z',
        paid_at: '2026-11-18T03:10:00.000Z',
        refunded_at: null,
      },
    });
    const completedRow = booking(2, {
      status: 'completed',
      estimated_total: 100000,
      final_total: 100000,
      price: { total: 100000, commission: 10000, net: 90000 },
      payment: {
        due_at: '2026-11-18T03:30:00.000Z',
        paid_at: '2026-11-18T03:10:00.000Z',
        refunded_at: null,
      },
      completed_at: '2026-11-20T05:00:00.000Z',
    });
    fakeApi.admin.bookings = [paidRow, completedRow];
    fakeApi.bookings = [
      { ...paidRow, history: [] },
      { ...completedRow, history: [] },
    ];

    renderAt('/admin/pesanan', { user: LIVE_ADMIN });

    // Pesanan belum selesai tidak menampilkan tombol Refund sengketa.
    await user.click(await screen.findByRole('button', { name: 'Detail pesanan DJC-0001' }));
    const paidDrawer = within(screen.getByRole('dialog', { name: 'DJC-0001' }));
    expect(paidDrawer.queryByRole('button', { name: /refund sengketa/i })).not.toBeInTheDocument();
    await user.click(paidDrawer.getByRole('button', { name: 'Tutup panel' }));

    // Pesanan Selesai menampilkan tombol Refund sengketa.
    await user.click(screen.getByRole('button', { name: 'Detail pesanan DJC-0002' }));
    const completedDrawer = within(screen.getByRole('dialog', { name: 'DJC-0002' }));
    await user.click(completedDrawer.getByRole('button', { name: /refund sengketa/i }));

    const dialog = within(screen.getByRole('dialog', { name: 'Refund pesanan DJC-0002?' }));
    expect(
      dialog.getByText(/dana rp100\.000 dikembalikan penuh ke pelanggan.*dipotong rp90\.000/i),
    ).toBeVisible();

    const reasonInput = dialog.getByRole('textbox', { name: /alasan refund/i });
    await user.type(reasonInput, 'Terlalu');
    await user.click(dialog.getByRole('button', { name: 'Refund Sekarang' }));
    expect(reasonInput).toBeInvalid();
    expect(reasonInput).toHaveAccessibleDescription(/minimal 10 karakter/i);
    expect(fakeApi.calls.some((c) => c.path.endsWith('/refund'))).toBe(false);

    await user.clear(reasonInput);
    await user.type(reasonInput, 'Pelanggan melaporkan pekerjaan tidak sesuai kesepakatan.');
    await user.click(dialog.getByRole('button', { name: 'Refund Sekarang' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Refund pesanan DJC-0002?' }),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('Pesanan DJC-0002 direfund.')).toBeInTheDocument();

    // Drawer dan baris tabel diperbarui ke status Dana dikembalikan.
    const refreshedDrawer = within(screen.getByRole('dialog', { name: 'DJC-0002' }));
    expect(
      refreshedDrawer.getByRole('heading', { name: 'DJC-0002' }).parentElement,
    ).toHaveTextContent('Dana dikembalikan');
    expect(refreshedDrawer.getByText(/dikembalikan .*wib/i)).toBeInTheDocument();
    const timeline = within(await refreshedDrawer.findByRole('list')).getAllByRole('listitem');
    expect(timeline[0]).toHaveTextContent(/dana dikembalikan.*admin.*terbaru/i);
    expect(
      refreshedDrawer.queryByRole('button', { name: /refund sengketa/i }),
    ).not.toBeInTheDocument();

    await user.click(refreshedDrawer.getByRole('button', { name: 'Tutup panel' }));
    const row2 = screen.getByRole('button', { name: 'Detail pesanan DJC-0002' }).closest('tr');
    expect(within(row2).getByText('Dana dikembalikan')).toBeInTheDocument();
  });

  it('refund error 409 dan 502 ditampilkan di dialog dan dialog tetap terbuka', async () => {
    const user = userEvent.setup();
    const completedRow = booking(3, {
      status: 'completed',
      estimated_total: 100000,
      final_total: 100000,
      price: { total: 100000, commission: 10000, net: 90000 },
      payment: {
        due_at: '2026-11-18T03:30:00.000Z',
        paid_at: '2026-11-18T03:10:00.000Z',
        refunded_at: null,
      },
    });
    fakeApi.admin.bookings = [completedRow];
    fakeApi.bookings = [{ ...completedRow, history: [] }];

    renderAt('/admin/pesanan', { user: LIVE_ADMIN });
    await user.click(await screen.findByRole('button', { name: 'Detail pesanan DJC-0003' }));
    const drawer = within(screen.getByRole('dialog', { name: 'DJC-0003' }));
    await user.click(drawer.getByRole('button', { name: /refund sengketa/i }));
    const dialog = within(screen.getByRole('dialog', { name: 'Refund pesanan DJC-0003?' }));
    const reasonInput = dialog.getByRole('textbox', { name: /alasan refund/i });
    await user.type(reasonInput, 'Alasan sengketa valid dari admin.');

    // Error 409 INVALID_TRANSITION
    fakeApi.admin.refundError = [
      {
        error: {
          code: 'INVALID_TRANSITION',
          message: 'Hanya pesanan selesai yang bisa direfund admin.',
        },
      },
      409,
    ];
    await user.click(dialog.getByRole('button', { name: 'Refund Sekarang' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Hanya pesanan selesai yang bisa direfund admin.',
    );
    expect(screen.getByRole('dialog', { name: 'Refund pesanan DJC-0003?' })).toBeInTheDocument();

    // Error 502 GATEWAY_ERROR
    fakeApi.admin.refundError = [
      {
        error: {
          code: 'GATEWAY_ERROR',
          message: 'Refund gagal diproses. Silakan coba lagi.',
        },
      },
      502,
    ];
    await user.click(dialog.getByRole('button', { name: 'Refund Sekarang' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Refund gagal diproses. Silakan coba lagi.',
    );
    expect(screen.getByRole('dialog', { name: 'Refund pesanan DJC-0003?' })).toBeInTheDocument();

    // Error validasi alasan dari backend ditampilkan di isian.
    fakeApi.admin.refundError = [
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Data tidak valid.',
          details: [{ field: 'reason', message: 'Alasan refund tidak valid.' }],
        },
      },
      400,
    ];
    await user.click(dialog.getByRole('button', { name: 'Refund Sekarang' }));
    expect(await dialog.findByText('Alasan refund tidak valid.')).toBeVisible();
    expect(reasonInput).toBeInvalid();
    expect(reasonInput).toHaveAccessibleDescription(/alasan refund tidak valid/i);
  });

  it('gagal memuat → pesan dan Coba Lagi', async () => {
    const user = userEvent.setup();
    let fail = true;
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) =>
        fail && String(input).includes('/admin/bookings')
          ? Promise.reject(new TypeError('Failed to fetch'))
          : fakeFetch(input, init),
      ),
    );
    fakeApi.admin.bookings = [booking(1)];
    renderAt('/admin/pesanan', { user: LIVE_ADMIN });
    expect(await screen.findByText('Pesanan belum bisa dimuat')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(await screen.findByText('DJC-0001')).toBeInTheDocument();
  });

  it('pesanan expired beralasan Pembayaran gagal. berbadge Pembayaran gagal di tabel dan drawer', async () => {
    const user = userEvent.setup();
    const failedRow = booking(9, {
      status: 'expired',
      status_reason: 'Pembayaran gagal.',
    });
    fakeApi.admin.bookings = [failedRow];
    fakeApi.bookings = [{ ...failedRow, history: [] }];

    renderAt('/admin/pesanan', { user: LIVE_ADMIN });
    const codeBtn = await screen.findByRole('button', { name: 'Detail pesanan DJC-0009' });
    const tr = codeBtn.closest('tr');
    expect(within(tr).getByText('Pembayaran gagal')).toBeInTheDocument();
    expect(within(tr).queryByText('Pembayaran kedaluwarsa')).not.toBeInTheDocument();

    await user.click(codeBtn);
    const drawer = within(screen.getByRole('dialog', { name: 'DJC-0009' }));
    expect(drawer.getByRole('heading', { name: 'DJC-0009' }).parentElement).toHaveTextContent(
      'Pembayaran gagal',
    );
    expect(drawer.getByText('Pembayaran gagal.')).toBeInTheDocument();
  });
});

describe('Audit Log live (AD11)', () => {
  it('memuat jejak dari GET /admin/audit termasuk refund_booking, mengenali target, dan memfilter aksi', async () => {
    const user = userEvent.setup();
    const admin = { id: LIVE_ADMIN.id, name: LIVE_ADMIN.name };
    fakeApi.admin.audit = [
      {
        id: 'a-1',
        action: 'view_provider_nik',
        target_type: 'provider_profile',
        target_id: 'aaaa1111-1111-4111-8111-111111111111',
        note: null,
        created_at: '2026-11-20T03:00:00.000Z',
        admin,
      },
      {
        id: 'a-2',
        action: 'suspend_user',
        target_type: 'user',
        target_id: '12345678-0000-4000-8000-000000000000',
        note: 'Pesanan palsu berulang.',
        created_at: '2026-11-19T03:00:00.000Z',
        admin,
      },
      {
        id: 'a-3',
        action: 'refund_booking',
        target_type: 'booking',
        target_id: '77777777-0000-4000-8000-000000000001',
        note: 'Sengketa layanan tidak selesai.',
        created_at: '2026-11-18T03:00:00.000Z',
        admin,
      },
    ];
    renderAt('/admin/audit', { user: LIVE_ADMIN });

    const log = within(await screen.findByRole('table', { name: /audit log/i }));
    const rows = log.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent(/admin ppsghd.*lihat nik.*yusuf hidayat/i);
    expect(within(rows[0]).getByRole('link', { name: 'Yusuf Hidayat' })).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent(/suspensi akun.*akun 12345678.*pesanan palsu berulang/i);
    expect(within(rows[1]).queryByRole('link')).not.toBeInTheDocument();
    expect(rows[2]).toHaveTextContent(
      /refund pesanan.*pesanan 77777777.*sengketa layanan tidak selesai/i,
    );

    await user.selectOptions(screen.getByLabelText('Aksi:'), 'refund_booking');
    await waitFor(() => expect(screen.queryByText('Yusuf Hidayat')).not.toBeInTheDocument());
    expect(lastCall('/admin/audit').search).toContain('action=refund_booking');
  });
});
