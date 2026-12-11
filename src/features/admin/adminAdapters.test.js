import { describe, expect, it } from 'vitest';
import {
  AUDIT_ACTION_FROM_API,
  fromApiAdminBooking,
  fromApiAdminCategory,
  fromApiAdminHistory,
  fromApiAdminProvider,
  fromApiAdminReview,
  fromApiAdminUser,
  fromApiAudit,
} from './adminAdapters';

describe('adminAdapters', () => {
  it('memetakan provider API ke bentuk antrean verifikasi termasuk status lokasi', () => {
    const mapped = fromApiAdminProvider({
      id: 'p-1',
      display_name: 'Yusuf Hidayat',
      alumni_reg_no: 'AL-2024-006',
      city: 'Kota Cimahi',
      district: 'Cimahi Utara',
      address_detail: 'Jl. Cibabat No. 12',
      has_location: true,
      has_portfolio: true,
      has_service: true,
      has_schedule: false,
      has_nik: true,
      nik_submitted_at: '2026-10-18T08:05:00.000Z',
      verification_status: 'pending',
      verified_at: null,
      created_at: '2026-10-18T08:00:00.000Z',
      user: {
        id: 'u-6',
        name: 'Yusuf Hidayat',
        email: 'yusuf@djc.test',
        phone: '+6281234567890',
        status: 'active',
      },
    });

    expect(mapped.status).toBe('menunggu');
    expect(mapped.address).toBe('Jl. Cibabat No. 12');
    expect(mapped.checklist.location).toBe(true);
    expect(mapped.checklist.portfolio).toBe(true);
    expect(mapped.checklist.service).toBe(true);
    expect(mapped.checklist.schedule).toBe(false);
    expect(mapped.checklist.alumni).toBe(true);
    expect(mapped.hasNik).toBe(true);
    expect(mapped.nikSubmittedAt).toBe('2026-10-18T08:05:00.000Z');
    expect(mapped.email).toBe('yusuf@djc.test');
    expect(mapped.decision).toBeNull();
  });

  it('memetakan kategori, ulasan tersembunyi, dan akun pengguna dari API backend', () => {
    const cat = fromApiAdminCategory({
      id: 'c-1',
      name: 'Kebersihan',
      slug: 'kebersihan',
      icon: 'kebersihan',
      sort_order: 1,
      is_active: false,
      services_count: 3,
    });
    expect(cat).toMatchObject({ name: 'Kebersihan', services: 3, active: false, icon: 'sparkle' });

    const rev = fromApiAdminReview({
      booking_code: 'DJC-0004',
      id: 'r-1',
      booking_id: 'abcdef12-3456-4789-8abc-def012345678',
      rating: 2,
      comment: 'Kurang rapi',
      is_hidden: true,
      hidden_reason: 'Bahasa kasar',
      created_at: '2026-10-20T10:00:00.000Z',
      provider: { id: 'p-1', display_name: 'Deni Setiawan' },
      customer: { id: 'u-1', name: 'Budi Santoso' },
    });
    expect(rev.status).toBe('disembunyikan');
    expect(rev.bookingCode).toBe('DJC-0004');
    expect(rev.moderation.reason).toBe('Bahasa kasar');

    const user = fromApiAdminUser({
      id: 'u-1',
      role: 'customer',
      name: 'Budi Santoso',
      email: 'budi@djc.test',
      phone: '+6281234567890',
      status: 'suspended',
      created_at: '2026-10-01T00:00:00.000Z',
    });
    expect(user.role).toBe('pengguna');
    expect(user.status).toBe('disuspensi');
    expect(user.suspension).not.toBeNull();
  });

  it('memetakan booking admin baru (price, waktu pembayaran, canRefund) tanpa field payment lama', () => {
    const base = {
      id: '77777777-7777-4777-8777-000000000001',
      code: 'DJC-0001',
      status: 'completed',
      scheduled_date: '2026-11-20',
      start_time: '09:00',
      service_mode: 'at_customer',
      location_area: 'Coblong, Kota Bandung',
      pricing_type_snapshot: 'fixed',
      estimated_total: 100000,
      final_total: 100000,
      price: { total: 100000, commission: 10000, net: 90000 },
      payment: {
        due_at: '2026-11-18T03:30:00.000Z',
        paid_at: '2026-11-18T03:10:00.000Z',
        refunded_at: null,
      },
      provider_done_at: '2026-11-20T04:00:00.000Z',
      completed_at: '2026-11-20T05:00:00.000Z',
      cancelled_by: null,
      status_reason: null,
      created_at: '2026-11-18T03:00:00.000Z',
      service: { id: 's-1', title: 'Servis kipas angin' },
      category: { id: 'c-1', name: 'Servis Elektronik' },
      provider: { id: 'p-1', display_name: 'Deni Setiawan', city: 'Kota Bekasi' },
      customer: { id: 'u-1', name: 'Budi Santoso' },
    };

    const completed = fromApiAdminBooking(base);
    expect(completed.status).toBe('selesai');
    expect(completed.total).toBe(100000);
    expect(completed.price).toEqual({ total: 100000, commission: 10000, net: 90000 });
    expect(completed.payDueAt).toBe('2026-11-18T03:30:00.000Z');
    expect(completed.paidAt).toBe('2026-11-18T03:10:00.000Z');
    expect(completed.refundedAt).toBeNull();
    expect(completed.providerDoneAt).toBe('2026-11-20T04:00:00.000Z');
    expect(completed.completedAt).toBe('2026-11-20T05:00:00.000Z');
    expect(completed.cancelledBy).toBeNull();
    expect(completed.canRefund).toBe(true);
    expect(completed).not.toHaveProperty('payment');

    // Fallback harga bila `price` tidak dikirim dan `canRefund` false untuk status selain selesai.
    const paid = fromApiAdminBooking({
      ...base,
      status: 'paid',
      price: undefined,
      final_total: null,
      estimated_total: 80000,
    });
    expect(paid.status).toBe('dibayar');
    expect(paid.total).toBe(80000);
    expect(paid.price).toEqual({ total: 80000, commission: 8000, net: 72000 });
    expect(paid.canRefund).toBe(false);

    const refunded = fromApiAdminBooking({
      ...base,
      status: 'refunded',
      cancelled_by: 'admin',
      payment: { ...base.payment, refunded_at: '2026-11-21T02:00:00.000Z' },
    });
    expect(refunded.status).toBe('dikembalikan');
    expect(refunded.refundedAt).toBe('2026-11-21T02:00:00.000Z');
    expect(refunded.cancelledBy).toBe('admin');
    expect(refunded.canRefund).toBe(false);
  });

  it('memetakan riwayat status (termasuk status lama) dan aksi audit refund_booking', () => {
    const history = fromApiAdminHistory([
      {
        to_status: 'requested',
        changed_by_role: 'customer',
        reason: null,
        created_at: '2026-11-18T03:00:00.000Z',
      },
      {
        to_status: 'paid',
        changed_by_role: 'system',
        reason: null,
        created_at: '2026-11-18T03:10:00.000Z',
      },
      {
        to_status: 'refunded',
        changed_by_role: 'admin',
        reason: 'Sengketa layanan tidak selesai.',
        created_at: '2026-11-21T02:00:00.000Z',
      },
    ]);
    expect(history.map((e) => e.status)).toEqual(['dikembalikan', 'dibayar', 'menunggu_bayar']);
    expect(history[0]).toMatchObject({ by: 'Admin', reason: 'Sengketa layanan tidak selesai.' });

    expect(AUDIT_ACTION_FROM_API.refund_booking).toBe('refund_pesanan');
    const audit = fromApiAudit({
      id: 'a-refund-1',
      action: 'refund_booking',
      target_type: 'booking',
      target_id: '77777777-7777-4777-8777-000000000001',
      note: 'Sengketa layanan tidak selesai.',
      created_at: '2026-11-21T02:00:00.000Z',
      admin: { id: 'u-admin', name: 'Admin PPSGHD' },
    });
    expect(audit.action).toBe('refund_pesanan');
    expect(audit.target).toEqual({
      kind: 'Pesanan',
      label: 'Pesanan 77777777',
      known: false,
    });
    expect(audit.reason).toBe('Sengketa layanan tidak selesai.');

    // Backend mengirim kode pesanan untuk target booking: dipakai sebagai label.
    const withCode = fromApiAudit({
      id: 'a-refund-2',
      action: 'refund_booking',
      target_type: 'booking',
      target_id: '77777777-7777-4777-8777-000000000002',
      target_code: 'DJC-48GKDX22',
      note: null,
      created_at: '2026-11-21T03:00:00.000Z',
      admin: { id: 'u-admin', name: 'Admin PPSGHD' },
    });
    expect(withCode.target).toEqual({ kind: 'Pesanan', label: 'DJC-48GKDX22', known: true });
  });
});
