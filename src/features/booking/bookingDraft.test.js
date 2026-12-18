import {
  BOOKING_STEPS,
  bookableSlots,
  createDraft,
  draftToApiPayload,
  draftToBooking,
  firstIncompleteStep,
  hasPin,
  validateStep,
} from './bookingDraft';

const AVAILABILITY = [{ day_of_week: 3, start_time: '08:00', end_time: '17:00' }];

const profile = (serviceMode) => ({
  id: 'rizki-maulana',
  name: 'Rizki Maulana',
  initials: 'RM',
  avatarColor: '#0b3c6e',
  city: 'Bandung',
  rating: 4.9,
  reviewCount: 20,
  category: 'Kebersihan',
  categorySlug: 'kebersihan',
  packages: [
    {
      id: 'paket-1',
      title: 'Kebersihan Rumah',
      priceFrom: 50000,
      priceUnit: 'jam',
      minHours: 2,
      serviceMode,
    },
  ],
  workDays: [3],
  availability: AVAILABILITY,
});
const userWith = (address) => ({
  id: 'u-uji-pin',
  name: 'Uji Pin',
  city: 'Bandung',
  phone: '+6281234567890',
  addresses: [{ id: 'rumah', label: 'Rumah', text: 'Jl. Uji No. 1, Bandung', ...address }],
});
const draft = {
  packageId: 'paket-1',
  date: '2026-10-21',
  start: '10.00',
  duration: 2,
  addressId: 'rumah',
  note: '',
  phone: '',
  agree: false,
};

describe('Validasi titik peta alamat (#52)', () => {
  it('hasPin hanya benar bila lat dan lng berupa angka valid dalam rentang koordinat', () => {
    expect(hasPin({ lat: -6.9, lng: 107.6 })).toBe(true);
    expect(hasPin({ lat: 0, lng: 0 })).toBe(true);
    expect(hasPin({ lat: -90, lng: -180 })).toBe(true);
    expect(hasPin({ lat: 90, lng: 180 })).toBe(true);
    expect(hasPin({ lat: 91, lng: 107.6 })).toBe(false);
    expect(hasPin({ lat: -91, lng: 107.6 })).toBe(false);
    expect(hasPin({ lat: -6.9, lng: 181 })).toBe(false);
    expect(hasPin({ lat: -6.9, lng: -181 })).toBe(false);
    expect(hasPin({ lat: Number.NaN, lng: 107.6 })).toBe(false);
    expect(hasPin({ lat: Number.POSITIVE_INFINITY, lng: 107.6 })).toBe(false);
    expect(hasPin({ lat: '-6.9', lng: '107.6' })).toBe(false);
    expect(hasPin({ lat: null, lng: 107.6 })).toBe(false);
    expect(hasPin({ lat: -6.9 })).toBe(false);
    expect(hasPin(undefined)).toBe(false);
  });

  it('layanan di lokasi pelanggan (termasuk mode both) menolak alamat tanpa titik peta', () => {
    expect(
      validateStep(3, { draft, profile: profile('at_customer'), user: userWith({}) })[
        'booking-address'
      ],
    ).toBe(
      'Alamat "Rumah" belum memiliki titik lokasi di peta. Tambahkan alamat dengan titik peta, atau atur titiknya di Profil Saya.',
    );
    expect(
      validateStep(3, { draft, profile: profile('both'), user: userWith({}) })['booking-address'],
    ).toContain('belum memiliki titik lokasi di peta');
  });

  it('alamat tanpa label memakai teks fallback yang rapi', () => {
    expect(
      validateStep(3, {
        draft,
        profile: profile('at_customer'),
        user: userWith({ label: '' }),
      })['booking-address'],
    ).toBe(
      'Alamat terpilih belum memiliki titik lokasi di peta. Tambahkan alamat dengan titik peta, atau atur titiknya di Profil Saya.',
    );
  });

  it('layanan di lokasi pelanggan menerima alamat bertitik peta', () => {
    expect(
      validateStep(3, {
        draft,
        profile: profile('at_customer'),
        user: userWith({ lat: -6.874, lng: 107.634 }),
      }),
    ).toEqual({});
  });

  it('layanan di tempat penyedia tidak mewajibkan titik peta', () => {
    expect(validateStep(3, { draft, profile: profile('at_provider'), user: userWith({}) })).toEqual(
      {},
    );
  });

  it('layanan di tempat penyedia tidak meminta alamat pelanggan sama sekali (#68)', () => {
    expect(
      validateStep(3, {
        draft: { ...draft, addressId: '' },
        profile: profile('at_provider'),
        user: { ...userWith({}), addresses: [] },
      }),
    ).toEqual({});
  });

  it('tanpa alamat terpilih tetap meminta memilih alamat', () => {
    expect(
      validateStep(3, {
        draft: { ...draft, addressId: '' },
        profile: profile('at_customer'),
        user: userWith({ lat: -6.874, lng: 107.634 }),
      })['booking-address'],
    ).toBe('Pilih atau tambahkan alamat lokasi layanan.');
  });

  it('firstIncompleteStep menahan di langkah 3 saat alamat at_customer belum bertitik peta', () => {
    const today = new Date(2026, 9, 19);
    expect(
      firstIncompleteStep({ draft, profile: profile('at_customer'), user: userWith({}), today }),
    ).toBe(3);
    expect(
      firstIncompleteStep({
        draft,
        profile: profile('at_customer'),
        user: userWith({ lat: -6.874, lng: 107.634 }),
        today,
      }),
    ).toBe(4);
  });

  it('draftToApiPayload menyertakan location_lat/lng untuk at_customer bertitik peta (termasuk 0, 0)', () => {
    expect(
      draftToApiPayload({
        draft,
        profile: profile('at_customer'),
        user: userWith({ lat: 0, lng: 0 }),
      }),
    ).toMatchObject({
      service_mode: 'at_customer',
      location_lat: 0,
      location_lng: 0,
    });

    const withoutPin = draftToApiPayload({
      draft,
      profile: profile('at_customer'),
      user: userWith({}),
    });
    expect(withoutPin).not.toHaveProperty('location_lat');
    expect(withoutPin).not.toHaveProperty('location_lng');

    const atProvider = draftToApiPayload({
      draft,
      profile: profile('at_provider'),
      user: userWith({ lat: -6.9, lng: 107.6 }),
    });
    expect(atProvider.service_mode).toBe('at_provider');
    expect(atProvider).not.toHaveProperty('location_lat');
    expect(atProvider).not.toHaveProperty('location_address');
  });
});

describe('Alur bayar dulu (bookingDraft)', () => {
  it('BOOKING_STEPS terakhir bernama Tinjau & Bayar dan draf awal tanpa paymentMethod', () => {
    expect(BOOKING_STEPS.at(-1)).toBe('Tinjau & Bayar');
    const initial = createDraft({
      profile: profile('at_customer'),
      user: userWith({ lat: -6.9, lng: 107.6 }),
    });
    expect(initial).not.toHaveProperty('paymentMethod');
  });

  it('draftToApiPayload tidak menyertakan payment_method', () => {
    const payload = draftToApiPayload({
      draft,
      profile: profile('at_customer'),
      user: userWith({ lat: -6.9, lng: 107.6 }),
    });
    expect(payload).not.toHaveProperty('payment_method');
  });

  it('validasi langkah 4 hanya memeriksa persetujuan Syarat & Ketentuan', () => {
    const errUnchecked = validateStep(4, {
      draft: { ...draft, agree: false },
      profile: profile('at_customer'),
      user: userWith({ lat: -6.9, lng: 107.6 }),
    });
    expect(Object.keys(errUnchecked)).toEqual(['booking-agree']);

    const errChecked = validateStep(4, {
      draft: { ...draft, agree: true },
      profile: profile('at_customer'),
      user: userWith({ lat: -6.9, lng: 107.6 }),
    });
    expect(errChecked).toEqual({});
  });

  it('draftToBooking menghasilkan status menunggu_bayar dengan price, payDueAt, dan allowedActions', () => {
    const mapped = draftToBooking(
      {
        draft: { ...draft, agree: true },
        profile: profile('at_customer'),
        user: userWith({ lat: -6.9, lng: 107.6 }),
      },
      {
        id: 'booking-1',
        code: 'DJC-0001',
        unit_price_snapshot: 50000,
        quantity: 2,
        price: { total: 100000, commission: null, net: null },
        payment: { due_at: '2026-10-19T02:30:00.000Z' },
        allowed_actions: ['pay', 'cancel'],
      },
    );

    expect(mapped.status).toBe('menunggu_bayar');
    expect(mapped.price).toEqual({ total: 100000 });
    expect(mapped.payDueAt).toBe('2026-10-19T02:30:00.000Z');
    expect(mapped.allowedActions).toEqual(['pay', 'cancel']);
    expect(mapped).not.toHaveProperty('autoCancelHours');
    expect(mapped).not.toHaveProperty('payment');
  });
});

describe('bookableSlots sesuai estimasi durasi paket non-per-jam', () => {
  const schedProfile = {
    availability: [{ day_of_week: 3, start_time: '09:00', end_time: '17:00' }],
  };
  const schedDraft = { date: '2026-10-21' };
  const now = new Date(2026, 9, 19, 8, 0);

  it('paket non-per-jam estimasi 240 menit pada jadwal 09:00–17:00 → jam mulai terakhir 13.00', () => {
    const slots = bookableSlots({
      draft: schedDraft,
      profile: schedProfile,
      pkg: { id: 'p-fixed', priceUnit: null, durationMin: 240 },
      now,
    });
    expect(slots.at(-1)?.slot).toBe('13.00');
  });

  it('paket non-per-jam estimasi 90 menit pada jadwal 09:00–17:00 → jam mulai terakhir 15.00', () => {
    const slots = bookableSlots({
      draft: schedDraft,
      profile: schedProfile,
      pkg: { id: 'p-90', priceUnit: null, durationMin: 90 },
      now,
    });
    expect(slots.at(-1)?.slot).toBe('15.00');
  });

  it('paket non-per-jam tanpa estimasi → jam mulai terakhir 16.00', () => {
    const slots = bookableSlots({
      draft: schedDraft,
      profile: schedProfile,
      pkg: { id: 'p-none', priceUnit: null, durationMin: null },
      now,
    });
    expect(slots.at(-1)?.slot).toBe('16.00');
  });

  it('paket per jam tetap memakai minHoursOf(pkg)', () => {
    const slots = bookableSlots({
      draft: schedDraft,
      profile: schedProfile,
      pkg: { id: 'p-hourly', priceUnit: 'jam', minHours: 2, durationMin: 240 },
      now,
    });
    expect(slots.at(-1)?.slot).toBe('15.00');
  });
});
