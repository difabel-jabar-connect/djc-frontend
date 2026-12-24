import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

describe('Halaman Pendapatan Penyedia', () => {
  it('menampilkan empat kartu ringkasan, info pencairan otomatis, dan menu Pendapatan aktif', async () => {
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    expect(screen.getByRole('heading', { level: 1, name: 'Pendapatan' })).toBeVisible();
    const nav = screen.getByRole('navigation', { name: /menu penyedia/i });
    expect(within(nav).getByRole('link', { name: 'Pendapatan' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    expect(await screen.findByText('Rp270.000')).toBeVisible();
    expect(screen.getByText('Tertahan')).toBeVisible();
    expect(
      screen.getByText(
        /pencairan dana tertahan 3 hari setelah pesanan selesai, untuk memberi waktu pelanggan mengajukan keluhan.*bisa dicairkan mulai selasa, 15 desember 2026 pukul 10\.00 WIB/i,
      ),
    ).toBeVisible();
    expect(screen.getByText('Rp135.000')).toBeVisible();
    expect(screen.getByText('Siap dicairkan')).toBeVisible();
    expect(screen.getByText('Sedang diproses')).toBeVisible();
    expect(screen.getByText('Rp0')).toBeVisible();
    expect(screen.getByText('Sudah dicairkan')).toBeVisible();
    expect(screen.getByText('Rp450.000')).toBeVisible();
    expect(
      screen.getByText('Pencairan otomatis berikutnya: Senin, 14 Desember 2026 pukul 08.00 WIB'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cairkan' })).toBeVisible();

    // Tab Riwayat dan Pencairan belum dimuat sebelum tabnya dibuka.
    expect(fakeApi.calls.some((c) => c.path === '/provider/earnings/transactions')).toBe(false);
    expect(fakeApi.calls.some((c) => c.path === '/provider/payouts')).toBe(false);
  });

  it('tanpa rekening: klik Tambah rekening di Ringkasan membuka tab Rekening, form, dan fokus ke select Bank', async () => {
    fakeApi.earnings.bank.active = null;
    Object.assign(fakeApi.earnings.summary, {
      can_withdraw: false,
      reason: 'NO_BANK_ACCOUNT',
      reason_message: 'Tambahkan rekening terlebih dahulu.',
    });

    const user = userEvent.setup();
    const { router } = renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    const addBankBtn = await screen.findByRole('button', { name: 'Tambah rekening' });
    expect(screen.queryByRole('button', { name: 'Cairkan' })).not.toBeInTheDocument();

    await user.click(addBankBtn);
    expect(screen.getByRole('tab', { name: 'Rekening' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Belum ada rekening pencairan.')).toBeVisible();
    const bankSelect = await screen.findByLabelText('Bank');
    expect(bankSelect).toBeVisible();
    expect(bankSelect).toHaveFocus();
    expect(router.state.location.search).toBe('?tab=rekening');
  });

  it('BANK_ACCOUNT_COOLDOWN menyusun kalimat menunggu memakai formatWib', async () => {
    Object.assign(fakeApi.earnings.summary, {
      can_withdraw: false,
      reason: 'BANK_ACCOUNT_COOLDOWN',
      reason_message: 'Rekening baru bisa dipakai mulai Jumat, 11 Desember 2026 13.30 WIB.',
      reason_detail: { usable_from: '2026-12-11T06:30:00.000Z' },
    });

    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    expect(
      await screen.findByText(
        'Rekening baru bisa dipakai mulai Jumat, 11 Desember 2026 pukul 13.30 WIB.',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cairkan' })).not.toBeInTheDocument();
  });

  it('pendapatan negatif menampilkan banner potongan dan tautan rincian menuju tab Riwayat terfilter', async () => {
    Object.assign(fakeApi.earnings.summary, {
      available: -45000,
      can_withdraw: false,
      reason: 'NEGATIVE_BALANCE',
      reason_message: 'Ada potongan yang belum terlunasi.',
      reason_detail: { amount: 45000 },
    });
    fakeApi.earnings.transactions.push({
      id: 'tx-claw-1',
      type: 'refund_clawback',
      amount: -45000,
      available_at: null,
      note: 'Refund pesanan DJC-20261209-0002',
      created_at: '2026-12-09T05:00:00.000Z',
      booking_id: 'booking-claw-1',
      booking_code: 'DJC-20261209-0002',
      service_title: 'Servis TV',
      payout_id: null,
      status: 'available',
    });

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    expect(
      await screen.findByText(
        'Saldo Siap dicairkan minus Rp45.000 karena ada refund pesanan. Kekurangan ini otomatis dipotong dari pendapatan berikutnya.',
      ),
    ).toBeVisible();
    expect(screen.getByText('\u2212Rp45.000')).toBeVisible();
    expect(
      screen.getByText('Minus karena refund; tertutup dari pendapatan berikutnya.'),
    ).toBeVisible();

    await user.click(screen.getByRole('link', { name: 'Lihat rinciannya' }));
    expect(screen.getByRole('tab', { name: 'Riwayat' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Jenis')).toHaveValue('refund_clawback');
    const row = (await screen.findByText('Refund pesanan DJC-20261209-0002')).closest('tr');
    expect(within(row).getByText('Berlaku')).toBeVisible();
    expect(within(row).queryByText('Siap dicairkan')).not.toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'Rincian' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Rincian transaksi pesanan' }));
    expect(await dialog.findByText('Berlaku')).toBeVisible();
  });

  it('saldo minus tanpa rekening (reason NO_BANK_ACCOUNT) tetap menampilkan penjelasan saldo minus', async () => {
    fakeApi.earnings.bank.active = null;
    Object.assign(fakeApi.earnings.summary, {
      available: -27000,
      can_withdraw: false,
      reason: 'NO_BANK_ACCOUNT',
      reason_message: 'Tambahkan rekening terlebih dahulu.',
    });

    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    expect(
      await screen.findByText(
        'Saldo Siap dicairkan minus Rp27.000 karena ada refund pesanan. Kekurangan ini otomatis dipotong dari pendapatan berikutnya.',
      ),
    ).toBeVisible();
    expect(screen.getByText('\u2212Rp27.000')).toBeVisible();
    expect(
      screen.getByText('Minus karena refund; tertutup dari pendapatan berikutnya.'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tambah rekening' })).toBeVisible();
  });

  it('banner pencairan gagal bisa ditutup dan tidak muncul lagi pada kunjungan berikutnya', async () => {
    fakeApi.earnings.summary.last_failed_payout = {
      id: 'payout-fail-99',
      amount: 100000,
      failure_reason: 'Nomor rekening tidak ditemukan',
      completed_at: '2026-12-09T08:00:00.000Z',
    };

    const user = userEvent.setup();
    const first = renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Pencairan Rp100.000 gagal: Nomor rekening tidak ditemukan. Dana sudah dikembalikan ke Siap dicairkan.',
    );
    expect(within(alert).getByRole('link', { name: 'Lihat pencairan' })).toBeVisible();

    await user.click(within(alert).getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('djc:payout-failed-seen:payout-fail-99')).toBe('1');
    first.unmount();

    // Render ulang: banner untuk id yang sama tidak muncul lagi.
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });
    expect(await screen.findByText('Rp270.000')).toBeVisible();
    expect(screen.queryByText(/Nomor rekening tidak ditemukan/)).not.toBeInTheDocument();
  });

  it('cairkan dana dua langkah menampilkan kalimat konfirmasi persis, klik ganda satu POST, dan sukses pindah ke tab Pencairan', async () => {
    let resolvePayout;
    const baseFetch = fakeFetch;
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        const url = String(typeof input === 'string' ? input : input.url);
        if (url.endsWith('/provider/payouts') && init?.method === 'POST') {
          return new Promise((resolve) => {
            resolvePayout = () => resolve(baseFetch(input, init));
          });
        }
        return baseFetch(input, init);
      }),
    );

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    await user.click(await screen.findByRole('button', { name: 'Cairkan' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Cairkan dana' }));
    expect(dialog.getByLabelText('Jumlah dicairkan')).toHaveValue('270000');
    expect(dialog.getByText(/BCA \*\*\*\*1234 a\.n\. Deni Setiawan/)).toBeVisible();

    await user.click(dialog.getByRole('button', { name: 'Lanjut' }));
    expect(
      dialog.getByText(
        'Kamu menarik Rp270.000, biaya Rp2.500, diterima Rp267.500 ke BCA ****1234.',
      ),
    ).toBeVisible();

    const submitBtn = dialog.getByRole('button', { name: 'Cairkan Sekarang' });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(dialog.getByRole('button', { name: 'Memproses…' })).toBeDisabled();
    expect(dialog.getByRole('button', { name: 'Memproses…' })).toHaveAttribute('aria-busy', 'true');

    resolvePayout();

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Pencairan' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
    expect(screen.getByText('Pencairan diajukan.')).toBeInTheDocument();
    expect(await screen.findByText('Rp267.500')).toBeVisible();

    const postPayouts = fakeApi.calls.filter(
      (c) => c.method === 'POST' && c.path === '/provider/payouts',
    );
    expect(postPayouts).toHaveLength(1);
    expect(postPayouts[0].body).toEqual({ amount: 270000 });
    expect(postPayouts[0].idempotencyKey).toMatch(/^payout-[A-Za-z0-9_-]+$/);
  });

  it('coba ulang setelah error jaringan memakai kunci idempotensi yang sama', async () => {
    let failFirst = true;
    const baseFetch = fakeFetch;
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) => {
        const url = String(typeof input === 'string' ? input : input.url);
        if (url.endsWith('/provider/payouts') && init?.method === 'POST' && failFirst) {
          failFirst = false;
          // Catat juga percobaan gagal lewat fakeFetch saat offline agar kunci tercatat.
          fakeApi.offline = true;
          return baseFetch(input, init).finally(() => {
            fakeApi.offline = false;
          });
        }
        return baseFetch(input, init);
      }),
    );

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    await user.click(await screen.findByRole('button', { name: 'Cairkan' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Cairkan dana' }));
    await user.click(dialog.getByRole('button', { name: 'Lanjut' }));
    await user.click(dialog.getByRole('button', { name: 'Cairkan Sekarang' }));

    expect(
      await dialog.findByText(
        'Gangguan koneksi. Coba lagi; pencairan tidak akan tercatat dua kali.',
      ),
    ).toBeVisible();

    await user.click(dialog.getByRole('button', { name: 'Coba lagi' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: 'Pencairan' })).toHaveAttribute('aria-selected', 'true');

    const postPayouts = fakeApi.calls.filter(
      (c) => c.method === 'POST' && c.path === '/provider/payouts',
    );
    expect(postPayouts).toHaveLength(2);
    expect(postPayouts[0].idempotencyKey).toBeTruthy();
    expect(postPayouts[1].idempotencyKey).toBe(postPayouts[0].idempotencyKey);
  });

  it('penolakan 422 PAYOUT_REJECTED menampilkan pesan di dialog dan tetap di langkah konfirmasi', async () => {
    fakeApi.earnings.payoutError = [
      {
        error: {
          code: 'PAYOUT_REJECTED',
          message: 'Dana siap dicairkan berubah sebelum permintaan diproses.',
          details: [{ reason: 'EXCEEDS_AVAILABLE' }],
        },
      },
      422,
    ];

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    await user.click(await screen.findByRole('button', { name: 'Cairkan' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Cairkan dana' }));
    await user.click(dialog.getByRole('button', { name: 'Lanjut' }));
    await user.click(dialog.getByRole('button', { name: 'Cairkan Sekarang' }));

    expect(
      await dialog.findByText('Dana siap dicairkan berubah sebelum permintaan diproses.'),
    ).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Kembali' })).toBeVisible();
    expect(screen.getByRole('dialog', { name: 'Konfirmasi pencairan' })).toBeVisible();
  });

  it('riwayat mendukung filter jenis via URL dan membuka dialog rincian transaksi pesanan', async () => {
    fakeApi.earnings.bookingDetails['booking-earn-1'] = {
      booking_id: 'booking-earn-1',
      booking_code: 'DJC-20261210-0001',
      service_title: 'Servis Kipas Angin',
      price_total: 150000,
      commission: 15000,
      net: 135000,
      available_at: '2026-12-13T05:00:00.000Z',
      status: 'held',
      clawback: 0,
    };

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan?tab=riwayat&type=earning', { user: LIVE_PROVIDER });

    expect(screen.getByRole('tab', { name: 'Riwayat' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Jenis')).toHaveValue('earning');
    expect(await screen.findByText('+Rp150.000')).toBeVisible();
    expect(screen.queryByText('\u2212Rp15.000')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rincian' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Rincian transaksi pesanan' }));
    expect(await dialog.findByText('Harga jasa')).toBeVisible();
    expect(dialog.getByText('Rp150.000')).toBeVisible();
    expect(dialog.getByText('Potongan komisi (10%)')).toBeVisible();
    expect(dialog.getByText('\u2212Rp15.000')).toBeVisible();
    expect(dialog.getByText('Jumlah diterima')).toBeVisible();
    expect(dialog.getByText('Rp135.000')).toBeVisible();
  });

  it('rekening: tambah rekening, OTP salah menampilkan sisa percobaan, OTP benar mengaktifkan rekening', async () => {
    fakeApi.earnings.bank.active = null;
    fakeApi.earnings.otpCode = '654321';

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan?tab=rekening', { user: LIVE_PROVIDER });

    await user.click(await screen.findByRole('button', { name: 'Tambah rekening' }));
    await user.selectOptions(screen.getByLabelText('Bank'), 'BRI');
    await user.type(screen.getByLabelText('Nomor rekening'), '123456789012');
    await user.type(screen.getByLabelText('Nama pemilik rekening'), 'Deni Setiawan');
    await user.click(screen.getByRole('button', { name: 'Kirim kode verifikasi' }));

    // Nomor rekening penuh tidak pernah ditampilkan setelah dikirim.
    expect(await screen.findByLabelText('Kode verifikasi')).toBeVisible();
    expect(screen.getByText('de***@djc.test')).toBeVisible();
    expect(screen.getByText(/hubungi admin untuk memperbaikinya/i)).toBeVisible();
    expect(screen.queryByText(/123456789012/)).not.toBeInTheDocument();
    expect(screen.getByText(/BRI \*\*\*\*9012/)).toBeVisible();

    // OTP salah → pesan sisa percobaan.
    await user.type(screen.getByLabelText('Kode verifikasi'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verifikasi' }));
    expect(await screen.findByText(/Sisa 4 percobaan/)).toBeVisible();

    // OTP benar → aktif & tampil "Bisa dipakai mulai".
    await user.clear(screen.getByLabelText('Kode verifikasi'));
    await user.type(screen.getByLabelText('Kode verifikasi'), '654321');
    await user.click(screen.getByRole('button', { name: 'Verifikasi' }));

    expect(await screen.findByText(/Rekening aktif\. Bisa dipakai mulai/)).toBeVisible();
    expect(screen.queryByText(/123456789012/)).not.toBeInTheDocument();
  });

  it('tidak ada titik ganda pada alasan pencairan gagal di banner maupun daftar pencairan', async () => {
    fakeApi.earnings.summary.last_failed_payout = {
      id: 'payout-fail-dot',
      amount: 100000,
      failure_reason: 'Transfer gagal (simulasi).',
      completed_at: '2026-12-09T08:00:00.000Z',
    };
    fakeApi.earnings.payouts = [
      {
        id: 'payout-fail-dot',
        status: 'failed',
        amount: 100000,
        fee: 2500,
        net_amount: 97500,
        bank: { bank_code: 'BCA', bank_name: 'BCA', masked: '****1234' },
        failure_reason: 'Transfer gagal (simulasi).',
        requested_at: '2026-12-09T07:00:00.000Z',
        completed_at: '2026-12-09T08:00:00.000Z',
        source: 'manual',
      },
    ];

    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Pencairan Rp100.000 gagal: Transfer gagal (simulasi). Dana sudah dikembalikan ke Siap dicairkan.',
    );
    expect(alert.textContent).not.toContain('..');

    await user.click(screen.getByRole('tab', { name: 'Pencairan' }));
    const note = await screen.findByText(
      'Transfer gagal (simulasi). Dana sudah dikembalikan ke Siap dicairkan.',
    );
    expect(note).toBeVisible();
    expect(note.textContent).not.toContain('..');
  });

  it('berpindah tab menggunakan tombol panah keyboard', async () => {
    const user = userEvent.setup();
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    const ringkasanTab = await screen.findByRole('tab', { name: 'Ringkasan' });
    ringkasanTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Riwayat' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Riwayat' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Pencairan' })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Riwayat' })).toHaveAttribute('aria-selected', 'true');
  });

  it('riwayat tidak menduplikasi catatan yang sama dengan label dan mendahulukan earning pada waktu sama', async () => {
    fakeApi.earnings.transactions = [
      {
        id: 'tx-comm',
        type: 'commission',
        amount: -15000,
        available_at: '2026-12-13T05:00:00.000Z',
        // Catatan asli backend (ledgerRepository) lebih pendek dari label "Komisi platform (10%)".
        note: 'Komisi platform',
        // Dicatat beberapa milidetik setelah pendapatan, seperti di backend.
        created_at: '2026-12-10T05:00:00.004Z',
        booking_id: 'booking-earn-1',
        booking_code: 'DJC-20261210-0001',
        service_title: 'Servis Kipas Angin',
        payout_id: null,
        status: 'held',
      },
      {
        id: 'tx-earn',
        type: 'earning',
        amount: 150000,
        available_at: '2026-12-13T05:00:00.000Z',
        note: 'DJC-20261210-0001 · Servis Kipas Angin',
        created_at: '2026-12-10T05:00:00.000Z',
        booking_id: 'booking-earn-1',
        booking_code: 'DJC-20261210-0001',
        service_title: 'Servis Kipas Angin',
        payout_id: null,
        status: 'held',
      },
    ];

    renderAt('/dashboard/provider/pendapatan?tab=riwayat', { user: LIVE_PROVIDER });

    await screen.findByText('+Rp150.000');
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('Pendapatan pesanan')).toBeVisible();
    expect(within(rows[0]).getAllByText('DJC-20261210-0001 · Servis Kipas Angin')).toHaveLength(1);
    expect(within(rows[1]).getAllByText('Komisi platform (10%)')).toHaveLength(1);
    expect(within(rows[1]).queryByText('Komisi platform')).not.toBeInTheDocument();
  });

  it('akun demo lokal menampilkan pesan khusus tanpa memanggil API', () => {
    renderAt('/dashboard/provider/pendapatan', { user: DEMO_ACCOUNTS.provider });

    expect(
      screen.getByText('Pendapatan hanya tersedia untuk akun yang terhubung ke server.'),
    ).toBeVisible();
    expect(fakeApi.calls).toHaveLength(0);
  });

  it('belum ada pendapatan & profil menunggu admin: ajakan menyebut persetujuan admin, bukan lengkapi profil', async () => {
    Object.assign(fakeApi.earnings.summary, { held: 0, available: 0, processing: 0, paid_out: 0 });
    fakeApi.provider.profile.verification_status = 'pending';
    renderAt('/dashboard/provider/pendapatan', { user: LIVE_PROVIDER });

    expect(
      await screen.findByRole('heading', { name: 'Profil sedang menunggu persetujuan admin' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: /lengkapi profil dan terima pesanan pertama/i }),
    ).not.toBeInTheDocument();
  });
});
