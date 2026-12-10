import { describe, expect, it } from 'vitest';
import {
  PROVIDER_ORDER_STATUS,
  computeProviderMetrics,
  fromApiProviderBooking,
  fromSampleProviderOrder,
  providerOrderLabel,
} from './providerDashboardAdapters';

describe('providerDashboardAdapters', () => {
  it('menyediakan label dan nada status resmi backend serta providerOrderLabel', () => {
    expect(PROVIDER_ORDER_STATUS).toEqual({
      pending_payment: { label: 'Menunggu pembayaran', tone: 'neutral' },
      paid: { label: 'Baru dibayar', tone: 'danger' },
      in_progress: { label: 'Dikerjakan', tone: 'info' },
      completed: { label: 'Selesai', tone: 'success' },
      expired: { label: 'Kedaluwarsa', tone: 'neutral' },
      cancelled: { label: 'Dibatalkan', tone: 'neutral' },
      refunded: { label: 'Dana dikembalikan', tone: 'neutral' },
    });

    expect(providerOrderLabel({ status: 'paid', providerDoneAt: null })).toBe('Baru dibayar');
    expect(providerOrderLabel({ status: 'in_progress', providerDoneAt: null })).toBe('Dikerjakan');
    expect(
      providerOrderLabel({
        status: 'in_progress',
        providerDoneAt: '2026-11-25T05:00:00.000Z',
      }),
    ).toBe('Menunggu konfirmasi pelanggan');
    expect(providerOrderLabel({ status: 'refunded' })).toBe('Dana dikembalikan');
  });

  it('memetakan booking API backend termasuk price, waktu pembayaran, dan allowedActions', () => {
    const mapped = fromApiProviderBooking({
      id: 'b-1',
      code: 'DJC-20261125-0001',
      status: 'paid',
      service: { id: 's-1', title: 'Servis Kipas Angin' },
      provider: { id: 'p-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
      customer: { name: 'Budi S.', phone: '+6281234567890' },
      scheduled_date: '2026-11-25',
      start_time: '10:00',
      service_mode: 'at_customer',
      location: { area: 'Bekasi Selatan', address: 'Jl. Melati No. 5' },
      customer_note: 'Kipas tidak berputar',
      pricing_type_snapshot: 'starting_from',
      unit_price_snapshot: 50000,
      quantity: 1,
      estimated_total: 50000,
      price: { total: 50000, commission: 5000, net: 45000 },
      payment: {
        due_at: '2026-11-25T02:30:00.000Z',
        paid_at: '2026-11-25T02:05:00.000Z',
        refunded_at: null,
      },
      provider_done_at: null,
      confirm_due_at: null,
      completed_at: null,
      allowed_actions: ['start', 'cancel'],
      created_at: '2026-11-25T02:00:00.000Z',
    });

    expect(mapped.status).toBe('paid');
    expect(mapped.customer).toBe('Budi S.');
    expect(mapped.city).toBe('Bekasi Selatan');
    expect(mapped.start).toBe(10);
    expect(mapped.price).toEqual({ total: 50000, commission: 5000, net: 45000 });
    expect(mapped.paidAt).toBe('2026-11-25T02:05:00.000Z');
    expect(mapped.refundedAt).toBeNull();
    expect(mapped.providerDoneAt).toBeNull();
    expect(mapped.confirmDueAt).toBeNull();
    expect(mapped.completedAt).toBeNull();
    expect(mapped.allowedActions).toEqual(['start', 'cancel']);
    expect(mapped.payment).toBeUndefined();

    // Fallback price & allowedActions saat backend tidak mengirim field tersebut.
    const fallback = fromApiProviderBooking({
      id: 'b-2',
      code: 'DJC-2',
      status: 'in_progress',
      scheduled_date: '2026-11-25',
      start_time: '11:00',
      estimated_total: 125000,
      provider_done_at: '2026-11-25T05:00:00.000Z',
      confirm_due_at: '2026-11-26T05:00:00.000Z',
    });
    expect(fallback.price).toEqual({ total: 125000, commission: 12500, net: 112500 });
    expect(fallback.providerDoneAt).toBe('2026-11-25T05:00:00.000Z');
    expect(fallback.confirmDueAt).toBe('2026-11-26T05:00:00.000Z');
    expect(fallback.allowedActions).toEqual([]);
  });

  it('memetakan pesanan demo lokal ke status baru dan allowedActions sesuai aturan', () => {
    const base = {
      id: 'o1',
      customer: 'Siti Nurjanah',
      initials: 'SN',
      color: '#1d5a9e',
      city: 'Depok',
      service: 'Servis TV',
      date: new Date(2026, 10, 25),
      start: 10,
      hours: 2,
      address: 'Jl. Margonda',
      note: '',
    };

    const baru = fromSampleProviderOrder({ ...base, status: 'baru', estimatedTotal: 100000 });
    expect(baru.status).toBe('paid');
    expect(baru.price).toEqual({ total: 100000, commission: 10000, net: 90000 });
    expect(baru.allowedActions).toEqual(['start', 'cancel']);

    const diterima = fromSampleProviderOrder({ ...base, status: 'diterima' });
    expect(diterima.status).toBe('paid');
    expect(diterima.allowedActions).toEqual(['start', 'cancel']);

    const diproses = fromSampleProviderOrder({ ...base, status: 'diproses' });
    expect(diproses.status).toBe('in_progress');
    expect(diproses.allowedActions).toEqual(['finish', 'cancel']);

    const selesai = fromSampleProviderOrder({ ...base, status: 'selesai' });
    expect(selesai.status).toBe('completed');
    expect(selesai.allowedActions).toEqual([]);

    const ditolak = fromSampleProviderOrder({ ...base, status: 'ditolak' });
    expect(ditolak.status).toBe('cancelled');
    expect(ditolak.allowedActions).toEqual([]);
  });

  it('menghitung metrik bulan ini (paid/in_progress/completed), pendapatan bersih completed, tren 7 hari, dan kelengkapan profil', () => {
    const today = new Date(2026, 10, 25);
    const orders = [
      fromApiProviderBooking({
        id: '1',
        code: 'DJC-1',
        status: 'completed',
        scheduled_date: '2026-11-25',
        start_time: '09:00',
        price: { total: 120000, commission: 12000, net: 108000 },
      }),
      fromApiProviderBooking({
        id: '2',
        code: 'DJC-2',
        status: 'paid',
        scheduled_date: '2026-11-24',
        start_time: '11:00',
        price: { total: 50000, commission: 5000, net: 45000 },
      }),
      fromApiProviderBooking({
        id: '3',
        code: 'DJC-3',
        status: 'in_progress',
        scheduled_date: '2026-11-25',
        start_time: '13:00',
        price: { total: 80000, commission: 8000, net: 72000 },
      }),
      fromApiProviderBooking({
        id: '4',
        code: 'DJC-4',
        status: 'pending_payment',
        scheduled_date: '2026-11-25',
        start_time: '14:00',
        price: { total: 90000, commission: 9000, net: 81000 },
      }),
      fromApiProviderBooking({
        id: '5',
        code: 'DJC-5',
        status: 'refunded',
        scheduled_date: '2026-11-25',
        start_time: '15:00',
        price: { total: 70000, commission: 7000, net: 63000 },
      }),
      fromApiProviderBooking({
        id: '6',
        code: 'DJC-6',
        status: 'cancelled',
        scheduled_date: '2026-11-25',
        start_time: '16:00',
        price: { total: 60000, commission: 6000, net: 54000 },
      }),
      fromApiProviderBooking({
        id: '7',
        code: 'DJC-7',
        status: 'expired',
        scheduled_date: '2026-11-25',
        start_time: '16:30',
        price: { total: 40000, commission: 4000, net: 36000 },
      }),
    ];
    const metrics = computeProviderMetrics({
      orders,
      services: [
        { id: 's1', is_active: true },
        { id: 's2', is_active: false },
      ],
      profile: {
        display_name: 'Deni',
        city: 'Bekasi',
        address_detail: 'Jl. Ahmad Yani',
        phone: '+6281234567890',
        lat: -6.24,
        lng: 106.98,
        photo_url: null,
      },
      portfolio: [{ id: 'pf1' }],
      today,
    });

    expect(metrics.monthOrderCount).toBe(3);
    expect(metrics.totalOrderCount).toBe(3);
    expect(metrics.monthIncome).toBe(108000);
    expect(metrics.totalIncome).toBe(108000);
    expect(metrics.activeServices).toBe(1);
    expect(metrics.totalServices).toBe(2);
    expect(metrics.last7Days).toEqual([0, 0, 0, 0, 0, 1, 2]);
    expect(metrics.completeness).toBe(80);

    const withoutCoords = computeProviderMetrics({
      orders: [],
      services: [],
      profile: { display_name: 'Deni', city: 'Bekasi', address_detail: 'Jl. A', phone: '+62812' },
      portfolio: [],
      today,
    });
    expect(withoutCoords.completeness).toBe(0);
  });
});
