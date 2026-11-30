import { hasPin, validateStep } from './bookingDraft';

const profile = (serviceMode) => ({
  packages: [{ id: 'paket-1', serviceMode }],
  workDays: [],
});
const userWith = (address) => ({
  id: 'u-uji-pin',
  name: 'Uji Pin',
  phone: '+6281234567890',
  addresses: [{ id: 'rumah', label: 'Rumah', text: 'Jl. Uji No. 1, Bandung', ...address }],
});
const draft = { packageId: 'paket-1', addressId: 'rumah', phone: '' };

describe('Validasi titik peta alamat (#52)', () => {
  it('hasPin hanya benar bila lat dan lng berupa angka', () => {
    expect(hasPin({ lat: -6.9, lng: 107.6 })).toBe(true);
    expect(hasPin({ lat: 0, lng: 0 })).toBe(true);
    expect(hasPin({ lat: null, lng: 107.6 })).toBe(false);
    expect(hasPin({ lat: -6.9 })).toBe(false);
    expect(hasPin(undefined)).toBe(false);
  });

  it('layanan di lokasi pelanggan menolak alamat tanpa titik peta', () => {
    expect(
      validateStep(3, { draft, profile: profile('at_customer'), user: userWith({}) })[
        'booking-address'
      ],
    ).toBe(
      'Alamat "Rumah" belum memiliki titik lokasi di peta. Tambahkan alamat dengan titik peta, atau atur titiknya di Profil Saya.',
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
});
