import { draftToApiPayload, firstIncompleteStep, hasPin, validateStep } from './bookingDraft';

const AVAILABILITY = [{ day_of_week: 3, start_time: '08:00', end_time: '17:00' }];

const profile = (serviceMode) => ({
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
