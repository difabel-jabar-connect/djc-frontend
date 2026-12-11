import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { saveAccounts, saveAdminId } from '@/features/dev/devSimApi';
import { fakeApi } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

const LIVE_ADMIN = {
  id: '99999999-9999-4999-8999-999999999999',
  role: 'admin',
  name: 'Pengelola UPTD PPSGHD',
  email: 'admin@djc.test',
};

const LIVE_CUSTOMER = {
  id: 'bbbb3333-3333-4333-8333-333333333333',
  role: 'customer',
  name: 'Budi Santoso',
  email: 'budi@djc.test',
};

describe('DevSimulationPage (/dev/simulasi)', () => {
  it('menampilkan state simulasi lengkap untuk admin (jam, job, pembayaran menunggu, pencairan, OTP)', async () => {
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Simulasi Pengujian (khusus development)',
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Halaman ini tidak ada di versi produksi. Semua tindakan mengubah data lokal.',
      ),
    ).toBeVisible();

    // Jam aplikasi
    expect(await screen.findByText(/Sekarang \(jam aplikasi\):/i)).toBeVisible();
    expect(screen.getByText('Dimajukan 0 jam')).toBeVisible();

    // Job otomatis
    expect(screen.getByRole('button', { name: 'Kedaluwarsakan pembayaran' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Konfirmasi otomatis' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Pencairan terjadwal (Senin 08.00)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tandai pencairan macet' })).toBeVisible();

    // Pembayaran menunggu
    const paymentsTable = screen.getByRole('table', { name: 'Pembayaran menunggu' });
    expect(within(paymentsTable).getByText('DJC-SIM-0001')).toBeVisible();
    expect(within(paymentsTable).getByText('Rp150.000')).toBeVisible();

    // Pencairan
    const payoutsTable = screen.getByRole('table', { name: 'Pencairan' });
    expect(within(payoutsTable).getByText('Deni Setiawan')).toBeVisible();
    expect(within(payoutsTable).getByText('Rp135.000')).toBeVisible();
    expect(within(payoutsTable).getByText('Rp132.500')).toBeVisible();

    // OTP rekening
    const otpTable = screen.getByRole('table', { name: 'OTP rekening' });
    expect(within(otpTable).getByText('BCA ****5678')).toBeVisible();
    expect(within(otpTable).getByText('654321')).toBeVisible();
  });

  it('tombol +72 jam mengirim { hours: 72 } dan memuat ulang jam', async () => {
    const user = userEvent.setup();
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    const btn = await screen.findByRole('button', { name: '+72 jam' });
    await user.click(btn);

    await waitFor(() => {
      expect(
        fakeApi.calls.find((c) => c.method === 'POST' && c.path === '/dev/sim/clock/advance'),
      ).toMatchObject({ body: { hours: 72 } });
    });
    expect(await screen.findByText('Dimajukan 72 jam')).toBeVisible();
  });

  it('menjalankan job menampilkan "Diproses: N" dan alasan skipped bila ada', async () => {
    const user = userEvent.setup();
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    await user.click(await screen.findByRole('button', { name: 'Kedaluwarsakan pembayaran' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Diproses: 2/);

    await user.click(screen.getByRole('button', { name: 'Pencairan terjadwal (Senin 08.00)' }));
    await waitFor(() => {
      const status = screen.getByRole('status');
      expect(status).toHaveTextContent(/Diproses: 0/);
      expect(status).toHaveTextContent(/di luar jendela Senin 08\.00 WIB/);
    });
  });

  it('Sukses + centang Notifikasi ganda mengirim { outcome: "success", duplicate: true }', async () => {
    const user = userEvent.setup();
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    const table = await screen.findByRole('table', { name: 'Pembayaran menunggu' });
    const row = within(table).getByText('DJC-SIM-0001').closest('tr');

    await user.click(within(row).getByLabelText('Notifikasi ganda'));
    await user.click(within(row).getByRole('button', { name: 'Sukses' }));

    await waitFor(() => {
      expect(
        fakeApi.calls.find(
          (c) => c.method === 'POST' && c.path === '/dev/sim/bookings/sim-bk-1/pay',
        ),
      ).toMatchObject({ body: { outcome: 'success', duplicate: true } });
    });
    expect(await screen.findByText('Tidak ada pesanan yang menunggu pembayaran.')).toBeVisible();
  });

  it('Paksa gagal mengirim { outcome: "failed" } ke payout yang benar', async () => {
    const user = userEvent.setup();
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    const table = await screen.findByRole('table', { name: 'Pencairan' });
    const row = within(table).getByText('Deni Setiawan').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Paksa gagal' }));

    await waitFor(() => {
      expect(
        fakeApi.calls.find(
          (c) => c.method === 'POST' && c.path === '/dev/sim/payouts/sim-payout-1/force',
        ),
      ).toMatchObject({ body: { outcome: 'failed' } });
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/dipaksa gagal/i);
  });

  it('Refund setelah cair memakai konfirmasi dua langkah dan mengumumkan potongan pendapatan', async () => {
    const user = userEvent.setup();
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    const table = await screen.findByRole('table', { name: 'Refund setelah cair' });
    const row = within(table).getByText('DJC-SIM-0002').closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Refund' }));

    expect(fakeApi.calls.some((c) => c.path.endsWith('/refund-after-payout'))).toBe(false);

    await user.click(within(row).getByRole('button', { name: 'Yakin? Klik lagi untuk refund' }));

    await waitFor(() => {
      expect(
        fakeApi.calls.find(
          (c) =>
            c.method === 'POST' && c.path === '/dev/sim/bookings/sim-bk-done-1/refund-after-payout',
        ),
      ).toBeTruthy();
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Potongan pendapatan Rp180.000');
  });

  it('Reset nonaktif sampai RESET diketik, lalu mengirim confirm RESET', async () => {
    const user = userEvent.setup();
    renderAt('/dev/simulasi', { user: LIVE_ADMIN });

    const resetButton = await screen.findByRole('button', { name: 'Reset' });
    expect(resetButton).toBeDisabled();

    const input = screen.getByLabelText('Ketik RESET untuk konfirmasi');
    await user.type(input, 'reset');
    expect(resetButton).toBeDisabled();

    await user.clear(input);
    await user.type(input, 'RESET');
    expect(resetButton).toBeEnabled();

    await user.click(resetButton);

    await waitFor(() => {
      expect(
        fakeApi.calls.find((c) => c.method === 'POST' && c.path === '/dev/sim/reset'),
      ).toMatchObject({ body: { confirm: 'RESET' } });
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Dihapus 3 pesanan.');
  });

  it('non-admin melihat hanya Ganti akun dan pesan khusus admin', async () => {
    saveAccounts(fakeApi.devSim.accounts);
    saveAdminId(LIVE_ADMIN.id);

    renderAt('/dev/simulasi', { user: LIVE_CUSTOMER });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Simulasi Pengujian (khusus development)',
      }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Ganti akun aktif' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Kembali ke admin' })).toBeVisible();
    expect(screen.getByText('Kontrol simulasi hanya untuk admin.')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Jam aplikasi' })).not.toBeInTheDocument();
    expect(fakeApi.calls.some((c) => c.path === '/dev/sim/state')).toBe(false);
  });

  it('tamu tanpa daftar akun tersimpan melihat ajakan masuk admin dan tautan Masuk', async () => {
    renderAt('/dev/simulasi', { user: null });

    expect(
      await screen.findByText(/Masuk sebagai admin sekali untuk memuat daftar akun\./i),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Masuk' })).toHaveAttribute('href', '/login');
    expect(screen.getByText('Kontrol simulasi hanya untuk admin.')).toBeVisible();
  });

  it('Masuk sebagai memanggil POST /dev/sim/login-as dan window.location.assign', async () => {
    const user = userEvent.setup();
    const originalLocation = window.location;
    const assignMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign: assignMock },
    });

    try {
      renderAt('/dev/simulasi', { user: LIVE_ADMIN });

      const switchBtn = await screen.findByRole('button', { name: 'Masuk sebagai Deni Setiawan' });
      await user.click(switchBtn);

      await waitFor(() => {
        expect(
          fakeApi.calls.find((c) => c.method === 'POST' && c.path === '/dev/sim/login-as'),
        ).toMatchObject({ body: { user_id: 'bbbb2222-2222-4222-8222-222222222222' } });
      });
      expect(assignMock).toHaveBeenCalledWith('/dashboard/provider');
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
