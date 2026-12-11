import { describe, expect, it } from 'vitest';
import {
  formatMoney,
  formatWibTime,
  nextPayoutLabel,
  PAYOUT_STATUS,
  signedRupiah,
  TRANSACTION_LABELS,
} from './earningsFormat';

describe('earningsFormat', () => {
  it('menyediakan label lengkap untuk semua jenis transaksi dan status pencairan', () => {
    expect(TRANSACTION_LABELS).toEqual({
      earning: 'Pendapatan pesanan',
      commission: 'Komisi platform (10%)',
      payout: 'Pencairan dana',
      payout_reversal: 'Pencairan gagal, dana dikembalikan',
      refund_clawback: 'Potongan refund',
    });

    expect(PAYOUT_STATUS.requested).toEqual({ label: 'Diminta', tone: 'info' });
    expect(PAYOUT_STATUS.processing).toEqual({ label: 'Diproses', tone: 'warning' });
    expect(PAYOUT_STATUS.succeeded).toEqual({ label: 'Berhasil', tone: 'success' });
    expect(PAYOUT_STATUS.failed).toEqual({ label: 'Gagal', tone: 'danger' });
  });

  it('memformat signedRupiah dengan tanda + dan minus U+2212 tanpa desimal', () => {
    expect(signedRupiah(135000)).toBe('+Rp135.000');
    expect(signedRupiah(-15000)).toBe('\u2212Rp15.000');
    expect(signedRupiah(0)).toBe('Rp0');
    expect(formatMoney(-50000)).toBe('\u2212Rp50.000');
    expect(formatMoney(270000)).toBe('Rp270.000');
  });

  it('memformat nextPayoutLabel dalam WIB sesuai format Indonesia', () => {
    // 2026-12-14T01:00:00.000Z = Senin, 14 Desember 2026 08.00 WIB
    expect(nextPayoutLabel('2026-12-14T01:00:00.000Z')).toBe(
      'Senin, 14 Desember 2026 pukul 08.00 WIB',
    );
    expect(formatWibTime('2026-12-14T01:30:00.000Z')).toBe('08.30 WIB');
    expect(nextPayoutLabel(null)).toBe('');
    expect(nextPayoutLabel('bukan-tanggal')).toBe('');
  });
});
