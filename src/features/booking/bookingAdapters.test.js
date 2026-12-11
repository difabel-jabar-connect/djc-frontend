import {
  fromApiBooking,
  isPayable,
  serverNowMs,
  STATUS_FROM_API,
  toWibStamp,
} from './bookingAdapters';

const baseRow = (overrides = {}) => ({
  id: '22222222-2222-4222-8222-222222222202',
  code: 'DJC-0002',
  status: 'paid',
  service: { id: '33333333-3333-4333-8333-333333333301', title: 'Permak celana' },
  provider: {
    id: '44444444-4444-4444-8444-444444444401',
    display_name: 'Siti Rahmawati',
    photo_url: 'https://res.cloudinary.test/siti.webp',
    photo_alt: 'Foto Siti',
    city: 'Kota Bandung',
    district: 'Coblong',
    phone: '+6281234567891',
    address_detail: 'Jl. Dago No. 10, Coblong, Kota Bandung',
  },
  customer: { name: 'Ani Wijaya', phone: '+6281111111111' },
  scheduled_date: '2026-11-28',
  start_time: '10:30',
  service_mode: 'at_provider',
  location: { area: null, address: null, lat: null, lng: null },
  customer_note: 'Potong 3 cm.',
  pricing_type_snapshot: 'fixed',
  unit_price_snapshot: 35000,
  quantity: 1,
  estimated_total: 35000,
  final_total: null,
  price: { total: 35000, commission: null, net: null },
  payment: {
    due_at: '2026-11-25T03:30:00.000Z',
    paid_at: '2026-11-25T03:10:00.000Z',
    refunded_at: null,
    pay_url: null,
  },
  provider_done_at: null,
  confirm_due_at: null,
  completed_at: null,
  allowed_actions: ['cancel'],
  cancelled_by: null,
  status_reason: null,
  can_review: false,
  created_at: '2026-11-25T03:00:00.000Z',
  ...overrides,
});

describe('bookingAdapters', () => {
  it('memetakan seluruh 7 status backend baru ke status UI', () => {
    expect(STATUS_FROM_API).toEqual({
      pending_payment: 'menunggu_bayar',
      paid: 'dibayar',
      in_progress: 'berjalan',
      completed: 'selesai',
      expired: 'kedaluwarsa',
      cancelled: 'dibatalkan',
      refunded: 'dikembalikan',
    });

    expect(fromApiBooking(baseRow({ status: 'unknown_status' })).status).toBe('menunggu_bayar');
  });

  it('mengubah stempel UTC backend menjadi WIB (UTC+7)', () => {
    expect(toWibStamp('2026-11-25T03:15:00.000Z')).toBe('2026-11-25T10:15');
  });

  it('memakai nama kategori dari service.category, bukan teks umum', () => {
    const mapped = fromApiBooking(
      baseRow({
        service: {
          id: 's-1',
          title: 'Permak celana',
          category: { id: 'c-1', name: 'Jahit', slug: 'jahit' },
        },
      }),
    );
    expect(mapped.provider).toMatchObject({ category: 'Jahit', categorySlug: 'jahit' });
  });

  it('memetakan field baru (price, payment, timeline aksi, allowedActions, alasan) tanpa field lama', () => {
    const pending = fromApiBooking(
      baseRow({
        status: 'pending_payment',
        price: { total: 100000, commission: null, net: null },
        payment: {
          due_at: '2026-11-25T03:30:00.000Z',
          paid_at: null,
          refunded_at: null,
          pay_url: 'https://pay.test/inv_1',
        },
        allowed_actions: ['pay', 'cancel'],
        provider: { ...baseRow().provider, phone: null, address_detail: null },
      }),
    );

    expect(pending.status).toBe('menunggu_bayar');
    expect(pending.price).toEqual({ total: 100000 });
    expect(pending.payDueAt).toBe('2026-11-25T03:30:00.000Z');
    expect(pending.payUrl).toBe('https://pay.test/inv_1');
    expect(pending.paidAt).toBeNull();
    expect(pending.refundedAt).toBeNull();
    expect(pending.allowedActions).toEqual(['pay', 'cancel']);
    expect(pending.contact).toBeNull();
    expect(pending).not.toHaveProperty('payment');
    expect(pending).not.toHaveProperty('autoCancelHours');
    expect(pending).not.toHaveProperty('rejectReason');

    const inProgress = fromApiBooking(
      baseRow({
        status: 'in_progress',
        provider_done_at: '2026-11-28T05:00:00.000Z',
        confirm_due_at: '2026-11-29T05:00:00.000Z',
        allowed_actions: ['confirm'],
      }),
    );
    expect(inProgress.providerDoneAt).toBe('2026-11-28T05:00:00.000Z');
    expect(inProgress.confirmDueAt).toBe('2026-11-29T05:00:00.000Z');
    expect(inProgress.allowedActions).toEqual(['confirm']);

    const expired = fromApiBooking(
      baseRow({
        status: 'expired',
        status_reason: 'Batas waktu pembayaran habis.',
        allowed_actions: [],
      }),
    );
    expect(expired.status).toBe('kedaluwarsa');
    expect(expired.expiredReason).toBe('Batas waktu pembayaran habis.');
    expect(expired.cancelReason).toBeUndefined();

    const refunded = fromApiBooking(
      baseRow({
        status: 'refunded',
        status_reason: 'Dibatalkan pelanggan.',
        payment: {
          due_at: '2026-11-25T03:30:00.000Z',
          paid_at: '2026-11-25T03:10:00.000Z',
          refunded_at: '2026-11-26T02:00:00.000Z',
          pay_url: null,
        },
        allowed_actions: [],
      }),
    );
    expect(refunded.status).toBe('dikembalikan');
    expect(refunded.cancelReason).toBe('Dibatalkan pelanggan.');
    expect(refunded.refundedAt).toBe('2026-11-26T02:00:00.000Z');
  });

  it('membuka kontak (telepon & alamat) saat backend mengirimnya (paid/in_progress)', () => {
    const paid = fromApiBooking(baseRow());
    expect(paid.status).toBe('dibayar');
    expect(paid.contact).toEqual({
      phone: '+6281234567891',
      address: 'Jl. Dago No. 10, Coblong, Kota Bandung',
    });
    expect(paid.startTime).toBe('10:30');
    expect(paid.provider.city).toBe('Bandung');
    expect(paid.provider.photoUrl).toBe('https://res.cloudinary.test/siti.webp');
    expect(paid.provider.photoAlt).toBe('Foto Siti');
  });

  it('memetakan status lama di riwayat (requested/accepted/rejected) dan status selesai', () => {
    const completed = fromApiBooking(
      baseRow({
        status: 'completed',
        can_review: true,
        final_total: 120000,
        completed_at: '2026-11-21T04:30:00.000Z',
        allowed_actions: ['review'],
        provider: { ...baseRow().provider, phone: null, address_detail: null },
        history: [
          {
            from_status: null,
            to_status: 'requested',
            changed_by_role: 'customer',
            reason: null,
            created_at: '2026-11-20T01:00:00.000Z',
          },
          {
            from_status: 'requested',
            to_status: 'accepted',
            changed_by_role: 'provider',
            reason: null,
            created_at: '2026-11-20T02:00:00.000Z',
          },
          {
            from_status: 'accepted',
            to_status: 'rejected',
            changed_by_role: 'provider',
            reason: 'Jadwal bentrok',
            created_at: '2026-11-20T03:00:00.000Z',
          },
          {
            from_status: 'in_progress',
            to_status: 'completed',
            changed_by_role: 'customer',
            reason: null,
            created_at: '2026-11-21T04:30:00.000Z',
          },
        ],
      }),
    );

    expect(completed.reviewed).toBe(false);
    expect(completed.canReview).toBe(true);
    expect(completed.completedAt).toBe('2026-11-21T04:30:00.000Z');
    expect(completed.contact).toBeNull();
    expect(completed.hasFullHistory).toBe(true);
    expect(completed.history).toEqual([
      { status: 'menunggu_bayar', by: 'Anda', at: '2026-11-20T08:00', reason: null },
      { status: 'dibayar', by: 'Penyedia', at: '2026-11-20T09:00', reason: null },
      { status: 'dibatalkan', by: 'Penyedia', at: '2026-11-20T10:00', reason: 'Jadwal bentrok' },
      { status: 'selesai', by: 'Anda', at: '2026-11-21T11:30', reason: null },
    ]);
  });

  it('isPayable hanya benar jika allowedActions memuat pay dan payDueAt belum lewat', () => {
    const nowMs = new Date('2026-11-25T03:15:00.000Z').getTime();
    expect(
      isPayable({ allowedActions: ['pay', 'cancel'], payDueAt: '2026-11-25T03:30:00.000Z' }, nowMs),
    ).toBe(true);
    expect(
      isPayable({ allowedActions: ['pay'], payDueAt: '2026-11-25T03:15:00.000Z' }, nowMs),
    ).toBe(false);
    expect(
      isPayable({ allowedActions: ['pay'], payDueAt: '2026-11-25T03:00:00.000Z' }, nowMs),
    ).toBe(false);
    expect(
      isPayable({ allowedActions: ['cancel'], payDueAt: '2026-11-25T03:30:00.000Z' }, nowMs),
    ).toBe(false);
    expect(isPayable({ allowedActions: ['pay'], payDueAt: null }, nowMs)).toBe(false);
    expect(isPayable(null, nowMs)).toBe(false);
  });

  it('menghitung clockOffsetMs dari server_now dan memakainya pada serverNowMs serta isPayable', () => {
    const deviceNowMs = Date.parse('2026-11-25T03:35:00.000Z'); // perangkat lebih cepat 10 menit
    const mapped = fromApiBooking(
      baseRow({
        status: 'pending_payment',
        server_now: '2026-11-25T03:25:00.000Z',
        payment: {
          due_at: '2026-11-25T03:30:00.000Z', // 5 menit lagi menurut server, tapi sudah lewat menurut jam perangkat
          paid_at: null,
          refunded_at: null,
          pay_url: null,
        },
        allowed_actions: ['pay', 'cancel'],
      }),
      deviceNowMs,
    );

    expect(mapped.serverNow).toBe('2026-11-25T03:25:00.000Z');
    expect(mapped.clockOffsetMs).toBe(-10 * 60 * 1000);
    expect(serverNowMs(mapped, deviceNowMs)).toBe(Date.parse('2026-11-25T03:25:00.000Z'));
    expect(isPayable(mapped, deviceNowMs)).toBe(true);
    expect(isPayable(mapped, deviceNowMs + 6 * 60 * 1000)).toBe(false);

    const withoutServerNow = fromApiBooking(baseRow(), deviceNowMs);
    expect(withoutServerNow.serverNow).toBeNull();
    expect(withoutServerNow.clockOffsetMs).toBe(0);
    expect(serverNowMs(withoutServerNow, deviceNowMs)).toBe(deviceNowMs);
  });
});
