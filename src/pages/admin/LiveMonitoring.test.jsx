import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeApi, fakeFetch } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

const LIVE_ADMIN = {
  id: '99999999-9999-4999-8999-999999999999',
  role: 'admin',
  name: 'Admin PPSGHD',
  initials: 'AP',
  email: 'admin@djc.test',
};

const booking = (n, overrides = {}) => ({
  id: `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`,
  code: `DJC-${String(n).padStart(4, '0')}`,
  status: 'requested',
  scheduled_date: '2026-11-20',
  start_time: '09:00',
  service_mode: 'at_customer',
  location_area: 'Coblong, Kota Bandung',
  pricing_type_snapshot: 'fixed',
  estimated_total: 50000,
  final_total: null,
  payment: { method: 'cod', status: 'unpaid', paid_at: null },
  cancelled_by: null,
  status_reason: null,
  created_at: '2026-11-18T03:00:00.000Z',
  service: { id: 's-1', title: 'Servis kipas angin' },
  category: { id: 'c-1', name: 'Servis Elektronik' },
  provider: { id: 'p-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
  customer: { id: 'u-1', name: 'Budi Santoso' },
  ...overrides,
});
const lastCall = (path) => fakeApi.calls.filter((c) => c.path === path).at(-1);
const table = () => within(screen.getByRole('table', { name: /daftar pesanan/i }));

beforeEach(() => vi.stubGlobal('fetch', vi.fn(fakeFetch)));

describe('Monitoring Pesanan live (AD10)', () => {
  it('memuat daftar dari GET /admin/bookings dengan paginasi dan filter di server', async () => {
    const user = userEvent.setup();
    fakeApi.admin.bookings = Array.from({ length: 12 }, (_, i) =>
      booking(i + 1, i === 11 ? { status: 'completed', final_total: 75000 } : {}),
    );
    renderAt('/admin/pesanan', { user: LIVE_ADMIN });

    expect(await screen.findByText('Menampilkan 1–10 dari 12 pesanan')).toBeInTheDocument();
    expect(table().getAllByText('Servis Elektronik')).toHaveLength(10);
    await user.click(screen.getByRole('link', { name: /halaman 2/i }));
    expect(await screen.findByText('Menampilkan 11–12 dari 12 pesanan')).toBeInTheDocument();
    expect(lastCall('/admin/bookings').search).toContain('page=2');

    // Filter kembali ke halaman 1 dan dikirim sebagai status backend.
    await user.selectOptions(screen.getByLabelText('Status:'), 'selesai');
    expect(await screen.findByText('Menampilkan 1–1 dari 1 pesanan')).toBeInTheDocument();
    expect(lastCall('/admin/bookings').search).toContain('status=completed');
    expect(lastCall('/admin/bookings').search).toContain('page=1');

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

  it('drawer memuat riwayat status dari GET /bookings/:id', async () => {
    const user = userEvent.setup();
    const row = booking(1, { status: 'cancelled', status_reason: 'Jadwal bentrok.' });
    fakeApi.admin.bookings = [row];
    fakeApi.bookings = [
      {
        ...row,
        history: [
          {
            from_status: null,
            to_status: 'requested',
            changed_by_role: 'customer',
            reason: null,
            created_at: '2026-11-18T03:00:00.000Z',
          },
          {
            from_status: 'requested',
            to_status: 'cancelled',
            changed_by_role: 'customer',
            reason: 'Jadwal bentrok.',
            created_at: '2026-11-18T05:00:00.000Z',
          },
        ],
      },
    ];
    renderAt('/admin/pesanan', { user: LIVE_ADMIN });
    await user.click(await screen.findByRole('button', { name: 'Detail pesanan DJC-0001' }));
    const drawer = within(screen.getByRole('dialog', { name: 'DJC-0001' }));
    expect(drawer.getByText('Servis Elektronik')).toBeInTheDocument();
    expect(drawer.getByText(/tunai \(cod\) · belum dibayar/i)).toBeInTheDocument();
    const events = within(await drawer.findByRole('list')).getAllByRole('listitem');
    expect(events[0]).toHaveTextContent(/dibatalkan.*pengguna.*terbaru.*alasan: jadwal bentrok/i);
    expect(events).toHaveLength(2);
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
});

describe('Audit Log live (AD11)', () => {
  it('memuat jejak dari GET /admin/audit, mengenali target, dan memfilter aksi', async () => {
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
    ];
    renderAt('/admin/audit', { user: LIVE_ADMIN });

    const log = within(await screen.findByRole('table', { name: /audit log/i }));
    const rows = log.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent(/admin ppsghd.*lihat nik.*yusuf hidayat/i);
    expect(within(rows[0]).getByRole('link', { name: 'Yusuf Hidayat' })).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent(/suspensi akun.*akun 12345678.*pesanan palsu berulang/i);
    expect(within(rows[1]).queryByRole('link')).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Aksi:'), 'suspend_user');
    await waitFor(() => expect(screen.queryByText('Yusuf Hidayat')).not.toBeInTheDocument());
    expect(lastCall('/admin/audit').search).toContain('action=suspend_user');
  });
});
