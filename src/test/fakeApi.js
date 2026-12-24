import { SAMPLE_PROVIDERS } from '@/features/providers/sampleProviders';
import { getProviderProfile as getSampleProfile } from '@/features/providers/providerProfiles';
import { CATEGORIES, getCategory } from '@/features/search/catalog';

/**
 * Backend tiruan untuk test: menjawab GET /services, GET /providers/:id, POST /bookings, dan
 * endpoint Akun Saya (/me, /me/addresses untuk akun demo pelanggan)
 * dengan bentuk respons djc-backend, memakai data contoh lokal (SAMPLE_PROVIDERS) sebagai
 * isi database. Aturan filter mengikuti backend (src/repositories/serviceRepository.js).
 * Endpoint lain dijawab 404 (test yang butuh endpoint lain memasang fetch sendiri).
 */

const BASE = 'http://api.test/api/v1';

/** Jadwal contoh: hari kerja penyedia, 08.00–12.00 dan 13.00–17.00 (jeda istirahat). */
const availabilityOf = (workDays) =>
  workDays.flatMap((day) => [
    { day_of_week: day, start_time: '08:00', end_time: '12:00' },
    { day_of_week: day, start_time: '13:00', end_time: '17:00' },
  ]);

const providerOf = (sample) => ({
  id: sample.id,
  display_name: sample.name,
  photo_url: null,
  photo_alt: null,
  city: sample.city,
  district: sample.district ?? null,
  public_lat: sample.lat,
  public_lng: sample.lng,
  rating_avg: sample.rating,
  rating_count: sample.reviewCount,
});

/** Satu layanan per paket profil contoh. */
function servicesOf(sample) {
  const profile = getSampleProfile(sample.id);
  const categoryName = getCategory(sample.categorySlug)?.label ?? sample.category;
  return profile.packages.map((pkg, index) => {
    const hourly = pkg.priceUnit === 'jam';
    return {
      id: `${sample.id}--${pkg.id}`,
      title: pkg.title,
      description: index === 0 ? sample.description : pkg.description,
      pricing_type: hourly ? 'hourly' : 'starting_from',
      price_amount: pkg.priceFrom,
      min_hours: hourly ? 1 : null,
      duration_estimate_min: null,
      service_mode: 'at_customer',
      created_at: '2026-10-01T00:00:00.000Z',
      category: { id: `cat-${sample.categorySlug}`, name: categoryName, slug: sample.categorySlug },
      provider: providerOf(sample),
      workDays: profile.workDays,
    };
  });
}

const SERVICES = SAMPLE_PROVIDERS.flatMap(servicesOf);

/** `workDays` hanya bantu filter hari di tiruan ini, tidak ada di respons backend. */
function withoutWorkDays(service) {
  const copy = { ...service };
  delete copy.workDays;
  return copy;
}

const lower = (text) => String(text ?? '').toLocaleLowerCase('id-ID');

const SORTS = {
  newest: () => 0,
  price_asc: (a, b) => a.price_amount - b.price_amount,
  price_desc: (a, b) => b.price_amount - a.price_amount,
  rating_desc: (a, b) =>
    b.provider.rating_avg - a.provider.rating_avg ||
    b.provider.rating_count - a.provider.rating_count,
};

function searchServices(params) {
  const words = lower(params.get('q')).split(/\s+/).filter(Boolean);
  const category = params.get('category');
  const city = params.get('city');
  const minPrice = params.has('min_price') ? Number(params.get('min_price')) : null;
  const maxPrice = params.has('max_price') ? Number(params.get('max_price')) : null;
  const minRating = params.has('min_rating') ? Number(params.get('min_rating')) : null;
  const day = params.has('day_of_week') ? Number(params.get('day_of_week')) : null;
  const sort = SORTS[params.get('sort') ?? 'newest'] ?? SORTS.newest;
  const page = Number(params.get('page') ?? 1);
  const limit = Number(params.get('limit') ?? 12);

  const source = fakeApi.services ?? SERVICES;
  const matches = source
    .filter((service) => {
      const haystack = [
        service.title,
        service.description,
        service.provider.display_name,
        service.category.name,
      ].map(lower);
      return (
        words.every((word) => haystack.some((field) => field.includes(word))) &&
        (!category || service.category.slug === category) &&
        (!city || service.provider.city === city) &&
        (minPrice === null || service.price_amount >= minPrice) &&
        (maxPrice === null || service.price_amount <= maxPrice) &&
        (minRating === null || service.provider.rating_avg >= minRating) &&
        (day === null || service.workDays?.includes(day))
      );
    })
    .sort(sort);

  const items = matches.slice((page - 1) * limit, page * limit).map(withoutWorkDays);
  return {
    data: items,
    meta: {
      page,
      limit,
      total_items: matches.length,
      total_pages: Math.ceil(matches.length / limit),
    },
  };
}

function providerProfile(id) {
  const sample = SAMPLE_PROVIDERS.find((provider) => provider.id === id);
  if (!sample) return null;
  const services = servicesOf(sample);
  return {
    ...providerOf(sample),
    bio: sample.description,
    communication_prefs: ['chat'],
    service_radius_km: 5,
    skills: [],
    // eslint-disable-next-line no-unused-vars
    services: services.map(({ provider, description, created_at, workDays, ...rest }) => rest),
    availability: availabilityOf(getSampleProfile(id).workDays),
    portfolio: [],
  };
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const notFound = (message) => json({ error: { code: 'NOT_FOUND', message } }, 404);

/** Alamat tersimpan akun demo pelanggan (GET /me/addresses), bentuk respons backend. */
export const demoAddresses = () => [
  {
    id: 'rumah',
    label: 'Rumah',
    address: 'Jl. Cigadung Raya No. 12, Cibeunying Kaler, Bandung',
    detail: null,
    area: 'Cibeunying Kaler',
    lat: -6.874,
    lng: 107.634,
    is_primary: true,
  },
  {
    id: 'kantor',
    label: 'Kantor',
    address: 'Jl. Asia Afrika No. 88, Sumur Bandung, Bandung',
    detail: null,
    area: 'Sumur Bandung',
    lat: -6.9214,
    lng: 107.6097,
    is_primary: false,
  },
];

/** Akun yang sedang "masuk" di backend tiruan (endpoint /me). */
const demoAccount = () => ({
  user: {
    id: 'u-budi',
    role: 'customer',
    name: 'Budi Santoso',
    email: 'budi.santoso@contoh.id',
    phone: '+6281234567890',
    avatar_url: null,
    has_password: true,
    email_verified: true,
    status: 'active',
  },
  password: 'Demo12345',
  addresses: demoAddresses(),
});

const demoProviderState = () => ({
  profile: {
    id: '44444444-4444-4444-8444-444444444444',
    display_name: 'Deni Setiawan',
    photo_url: null,
    photo_alt: null,
    bio: 'Alumni pelatihan servis elektronik.',
    communication_prefs: ['chat', 'call'],
    disability_type: null,
    alumni_reg_no: 'AL-2024-001',
    address_detail: 'Jl. Ahmad Yani No. 12, Bekasi Selatan',
    city: 'Kota Bekasi',
    district: 'Bekasi Selatan',
    lat: -6.2383,
    lng: 106.9756,
    public_lat: -6.24,
    public_lng: 106.98,
    service_radius_km: 10,
    verification_status: 'verified',
    rating_avg: 4.8,
    rating_count: 12,
    has_nik: false,
    nik_submitted_at: null,
    phone: '+6281234567890',
  },
  services: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      title: 'Servis Kipas Angin',
      description: 'Perbaikan kipas angin rumah tangga.',
      pricing_type: 'starting_from',
      price_amount: 50000,
      min_hours: null,
      duration_estimate_min: 60,
      service_mode: 'at_customer',
      is_active: true,
      category: {
        id: 'cat-servis-elektronik',
        name: 'Servis Elektronik',
        slug: 'servis-elektronik',
        is_active: true,
      },
    },
  ],
  availability: [
    { day_of_week: 1, start_time: '08:00', end_time: '17:00' },
    { day_of_week: 2, start_time: '08:00', end_time: '17:00' },
  ],
  portfolio: [],
  paymentAccounts: [],
  reviews: [],
});

const demoAdminState = () => ({
  bookings: [],
  audit: [],
  refundError: null,
  providers: [
    {
      id: 'aaaa1111-1111-4111-8111-111111111111',
      display_name: 'Yusuf Hidayat',
      alumni_reg_no: 'AL-2024-006',
      city: 'Kota Cimahi',
      district: 'Cimahi Utara',
      has_location: true,
      has_nik: true,
      nik_submitted_at: '2026-10-18T08:05:00.000Z',
      nik_plain: '3275011205950001',
      verification_status: 'pending',
      verified_at: null,
      rating_avg: 0,
      rating_count: 0,
      created_at: '2026-10-18T08:00:00.000Z',
      user: {
        id: 'bbbb1111-1111-4111-8111-111111111111',
        name: 'Yusuf Hidayat',
        email: 'yusuf@djc.test',
        phone: '+6281234567891',
        status: 'active',
      },
    },
    {
      id: 'aaaa2222-2222-4222-8222-222222222222',
      display_name: 'Deni Setiawan',
      alumni_reg_no: 'AL-2024-001',
      city: 'Kota Bekasi',
      district: 'Bekasi Selatan',
      has_location: true,
      has_nik: true,
      nik_submitted_at: '2026-09-20T08:05:00.000Z',
      nik_plain: '3275011205950002',
      verification_status: 'verified',
      verified_at: '2026-10-01T08:00:00.000Z',
      rating_avg: 4.8,
      rating_count: 2,
      created_at: '2026-09-20T08:00:00.000Z',
      user: {
        id: 'bbbb2222-2222-4222-8222-222222222222',
        name: 'Deni Setiawan',
        email: 'deni@djc.test',
        phone: '+6281234567892',
        status: 'active',
      },
    },
  ],
  categories: [
    {
      id: 'cccc1111-1111-4111-8111-111111111111',
      name: 'Servis Elektronik',
      slug: 'servis-elektronik',
      icon: 'wrench',
      sort_order: 1,
      is_active: true,
      services_count: 3,
    },
    {
      id: 'cccc2222-2222-4222-8222-222222222222',
      name: 'Kerajinan',
      slug: 'kerajinan',
      icon: 'gift',
      sort_order: 2,
      is_active: false,
      services_count: 0,
    },
  ],
  reviews: [
    {
      id: 'dddd1111-1111-4111-8111-111111111111',
      booking_id: 'eeee1111-1111-4111-8111-111111111111',
      booking_code: 'DJC-0004',
      rating: 5,
      comment: 'Sangat rapi dan tepat waktu.',
      is_hidden: false,
      hidden_reason: null,
      created_at: '2026-10-20T10:00:00.000Z',
      provider: { id: 'aaaa2222-2222-4222-8222-222222222222', display_name: 'Deni Setiawan' },
      customer: { id: 'bbbb3333-3333-4333-8333-333333333333', name: 'Budi Santoso' },
    },
  ],
  users: [
    {
      id: 'bbbb3333-3333-4333-8333-333333333333',
      role: 'customer',
      name: 'Budi Santoso',
      email: 'budi@djc.test',
      phone: '+6281234567890',
      status: 'active',
      created_at: '2026-09-15T08:00:00.000Z',
    },
    {
      id: 'bbbb2222-2222-4222-8222-222222222222',
      role: 'provider',
      name: 'Deni Setiawan',
      email: 'deni@djc.test',
      phone: '+6281234567892',
      status: 'active',
      created_at: '2026-09-10T08:00:00.000Z',
    },
  ],
});

const validationError = (field, message) =>
  json(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data yang dikirim belum valid.',
        details: [{ field, message }],
      },
    },
    400,
  );

let addressSeq = 0;

/** Endpoint Akun Saya (/me). Mengembalikan null bila path bukan milik /me. */
function accountRoute(method, path, body) {
  const account = fakeApi.account;
  const sorted = () =>
    [...account.addresses].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
  const userResponse = () => json({ data: { user: { ...account.user } } });

  if (method === 'PATCH' && path === '/me') {
    if (body.name !== undefined) account.user.name = body.name.trim();
    if (body.phone !== undefined) account.user.phone = body.phone;
    return userResponse();
  }
  if (method === 'PUT' && path === '/me/password') {
    if (!account.user.has_password) {
      return json(
        { error: { code: 'PASSWORD_NOT_SET', message: 'Akun ini belum punya kata sandi.' } },
        409,
      );
    }
    if (body.current_password !== account.password) {
      return validationError('current_password', 'Kata sandi saat ini salah.');
    }
    account.password = body.new_password;
    return json({ data: { password_changed: true } });
  }
  if (path === '/me/photo') {
    account.user.avatar_url = method === 'PUT' ? 'https://res.cloudinary.test/foto.webp' : null;
    return userResponse();
  }
  if (method === 'GET' && path === '/me/addresses') return json({ data: sorted() });
  if (method === 'POST' && path === '/me/addresses') {
    if (account.addresses.length >= 10) {
      return json({ error: { code: 'CONFLICT', message: 'Maksimal 10 alamat tersimpan.' } }, 409);
    }
    addressSeq += 1;
    const primary = Boolean(body.is_primary) || account.addresses.length === 0;
    if (primary) account.addresses.forEach((a) => (a.is_primary = false));
    const row = {
      id: `alamat-${addressSeq}`,
      label: body.label,
      address: body.address,
      detail: body.detail || null,
      area: body.area || null,
      lat: body.lat,
      lng: body.lng,
      is_primary: primary,
    };
    account.addresses.unshift(row);
    return json({ data: row }, 201);
  }
  const one = /^\/me\/addresses\/([^/]+)$/.exec(path);
  if (one) {
    const row = account.addresses.find((a) => a.id === decodeURIComponent(one[1]));
    if (!row) return notFound('Alamat tidak ditemukan.');
    if (method === 'DELETE') {
      account.addresses = account.addresses.filter((a) => a !== row);
      if (row.is_primary && account.addresses[0]) account.addresses[0].is_primary = true;
      return json({ data: { deleted: true } });
    }
    if (method === 'PATCH') {
      if (body.is_primary === true) account.addresses.forEach((a) => (a.is_primary = false));
      Object.assign(row, {
        ...(body.label !== undefined && { label: body.label }),
        ...(body.address !== undefined && { address: body.address }),
        ...(body.detail !== undefined && { detail: body.detail || null }),
        ...(body.area !== undefined && { area: body.area || null }),
        ...(body.lat !== undefined && { lat: body.lat, lng: body.lng }),
        ...(body.is_primary === true && { is_primary: true }),
      });
      return json({ data: row });
    }
  }
  return null;
}

/** Potongan halaman + meta seperti backend. */
function pageOf(rows, params) {
  const page = Number(params.get('page') ?? 1);
  const limit = Number(params.get('limit') ?? 10);
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: {
      page,
      limit,
      total_items: rows.length,
      total_pages: Math.ceil(rows.length / limit),
    },
  };
}

const EARNINGS_BANK_NAMES = {
  BCA: 'BCA',
  BNI: 'BNI',
  BRI: 'BRI',
  MANDIRI: 'Bank Mandiri',
  BSI: 'Bank Syariah Indonesia',
  CIMB: 'CIMB Niaga',
  PERMATA: 'Bank Permata',
  BJB: 'Bank BJB',
};

const demoEarningsState = () => ({
  summary: {
    held: 135000,
    held_days: 3,
    next_release_at: '2026-12-15T03:00:00.000Z',
    available: 270000,
    processing: 0,
    paid_out: 450000,
    minimum: 50000,
    fee: 2500,
    next_scheduled_payout_at: '2026-12-14T01:00:00.000Z',
    can_withdraw: true,
    reason: null,
    reason_message: null,
    reason_detail: null,
    last_failed_payout: null,
  },
  transactions: [
    {
      id: 'tx-1',
      type: 'earning',
      amount: 150000,
      available_at: '2026-12-13T05:00:00.000Z',
      note: null,
      created_at: '2026-12-10T05:00:00.000Z',
      booking_id: 'booking-earn-1',
      booking_code: 'DJC-20261210-0001',
      service_title: 'Servis Kipas Angin',
      payout_id: null,
      status: 'held',
    },
    {
      id: 'tx-2',
      type: 'commission',
      amount: -15000,
      available_at: '2026-12-13T05:00:00.000Z',
      note: null,
      created_at: '2026-12-10T05:00:00.000Z',
      booking_id: 'booking-earn-1',
      booking_code: 'DJC-20261210-0001',
      service_title: 'Servis Kipas Angin',
      payout_id: null,
      status: 'held',
    },
  ],
  bookingDetails: {},
  payouts: [],
  bank: {
    active: {
      id: 'bank-1',
      bank_code: 'BCA',
      bank_name: 'BCA',
      masked: '****1234',
      holder_name: 'Deni Setiawan',
      usable_from: '2026-12-01T01:00:00.000Z',
      usable_now: true,
      status: 'active',
    },
    pending: null,
  },
  otpCode: '123456',
  otpAttemptsLeft: 5,
  payoutError: null,
  otpError: null,
  idempotencyMap: {},
});

let payoutSeq = 0;
let bankSeq = 0;

/** Endpoint pendapatan, pencairan, dan rekening bank penyedia. */
function earningsRoute(method, path, params, body, idempotencyKey) {
  const e = fakeApi.earnings;
  if (method === 'GET' && path === '/provider/earnings/summary') {
    return json({ data: { ...e.summary } });
  }
  if (method === 'GET' && path === '/provider/earnings/transactions') {
    const type = params.get('type');
    const status = params.get('status');
    const rows = e.transactions.filter(
      (tx) => (!type || tx.type === type) && (!status || tx.status === status),
    );
    return json(pageOf(rows, params));
  }
  const bookingEarn = /^\/provider\/earnings\/bookings\/([^/]+)$/.exec(path);
  if (method === 'GET' && bookingEarn) {
    const bookingId = decodeURIComponent(bookingEarn[1]);
    if (e.bookingDetails?.[bookingId]) {
      return json({ data: e.bookingDetails[bookingId] });
    }
    const related = e.transactions.filter((tx) => tx.booking_id === bookingId);
    if (related.length === 0) return notFound('Rincian pendapatan pesanan tidak ditemukan.');
    const earningTx = related.find((tx) => tx.type === 'earning') ?? related[0];
    const commissionTx = related.find((tx) => tx.type === 'commission');
    const clawbackTx = related.find((tx) => tx.type === 'refund_clawback');
    const priceTotal = Math.abs(Number(earningTx?.amount ?? 0));
    const commission = Math.abs(Number(commissionTx?.amount ?? Math.round(priceTotal * 0.1)));
    const clawback = clawbackTx ? Math.abs(Number(clawbackTx.amount)) : 0;
    return json({
      data: {
        booking_id: bookingId,
        booking_code: earningTx.booking_code ?? bookingId,
        service_title: earningTx.service_title ?? 'Layanan',
        price_total: priceTotal,
        commission,
        net: priceTotal - commission,
        available_at: earningTx.available_at ?? null,
        status: earningTx.status ?? 'available',
        clawback,
      },
    });
  }
  if (method === 'GET' && path === '/provider/payouts') {
    return json(pageOf(e.payouts, params));
  }
  if (method === 'POST' && path === '/provider/payouts') {
    if (e.payoutError) return json(...e.payoutError);
    if (!idempotencyKey || !/^[A-Za-z0-9_-]{8,80}$/.test(idempotencyKey)) {
      return json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Header Idempotency-Key tidak valid.',
          },
        },
        400,
      );
    }
    if (e.idempotencyMap[idempotencyKey]) {
      return json({ data: e.idempotencyMap[idempotencyKey] }, 200);
    }
    const amount = body?.amount ?? e.summary.available;
    if (!e.summary.can_withdraw) {
      return json(
        {
          error: {
            code: 'PAYOUT_REJECTED',
            message: e.summary.reason_message || 'Pencairan belum dapat dilakukan.',
            details: [{ reason: e.summary.reason || 'REJECTED' }],
          },
        },
        422,
      );
    }
    if (amount < e.summary.minimum) {
      return json(
        {
          error: {
            code: 'PAYOUT_REJECTED',
            message: `Minimal pencairan Rp${e.summary.minimum}.`,
            details: [{ reason: 'BELOW_MINIMUM' }],
          },
        },
        422,
      );
    }
    if (amount > e.summary.available) {
      return json(
        {
          error: {
            code: 'PAYOUT_REJECTED',
            message: 'Jumlah melebihi dana siap dicairkan.',
            details: [{ reason: 'EXCEEDS_AVAILABLE' }],
          },
        },
        422,
      );
    }
    payoutSeq += 1;
    const fee = Number(e.summary.fee ?? 0);
    const activeBank = e.bank.active;
    const created = {
      id: `payout-${payoutSeq}`,
      status: 'requested',
      amount,
      fee,
      net_amount: amount - fee,
      bank: activeBank
        ? {
            bank_code: activeBank.bank_code,
            bank_name: activeBank.bank_name,
            masked: activeBank.masked,
          }
        : null,
      failure_reason: null,
      requested_at: '2026-12-10T06:30:00.000Z',
      completed_at: null,
      source: 'manual',
    };
    e.summary.available -= amount;
    e.summary.processing += amount;
    if (e.summary.available < e.summary.minimum) {
      e.summary.can_withdraw = false;
      e.summary.reason = 'BELOW_MINIMUM';
      e.summary.reason_message = 'Minimal pencairan Rp50.000.';
      e.summary.reason_detail = { minimum: e.summary.minimum };
    }
    e.payouts.unshift(created);
    e.idempotencyMap[idempotencyKey] = created;
    return json({ data: created }, 201);
  }
  if (method === 'GET' && path === '/provider/bank-account') {
    return json({ data: { active: e.bank.active, pending: e.bank.pending } });
  }
  if (method === 'POST' && path === '/provider/bank-account') {
    const bankName = EARNINGS_BANK_NAMES[body?.bank_code];
    if (!bankName) return validationError('bank_code', 'Bank tidak didukung.');
    const acc = String(body?.account_number ?? '');
    if (!/^\d{6,20}$/.test(acc)) {
      return validationError('account_number', 'Nomor rekening harus 6–20 digit angka.');
    }
    const holder = String(body?.holder_name ?? '').trim();
    if (holder.length < 3 || holder.length > 100) {
      return validationError('holder_name', 'Nama pemilik rekening harus 3–100 karakter.');
    }
    bankSeq += 1;
    const pending = {
      id: `bank-pending-${bankSeq}`,
      bank_code: body.bank_code,
      bank_name: bankName,
      masked: `****${acc.slice(-4)}`,
      holder_name: holder,
      usable_from: null,
      usable_now: false,
      status: 'pending',
    };
    e.bank.pending = pending;
    e.otpAttemptsLeft = 5;
    return json(
      {
        data: {
          pending,
          otp_expires_at: '2026-12-10T06:45:00.000Z',
          otp_sent_to: 'de***@djc.test',
        },
      },
      202,
    );
  }
  if (method === 'POST' && path === '/provider/bank-account/verify-otp') {
    if (e.otpError) return json(...e.otpError);
    if (!e.bank.pending) return notFound('Tidak ada permintaan verifikasi rekening.');
    if (body?.code !== e.otpCode) {
      e.otpAttemptsLeft = Math.max(0, (e.otpAttemptsLeft ?? 5) - 1);
      if (e.otpAttemptsLeft === 0) {
        return json(
          {
            error: {
              code: 'OTP_LOCKED',
              message: 'Terlalu banyak percobaan salah. Silakan kirim kode baru.',
            },
          },
          429,
        );
      }
      return json(
        {
          error: {
            code: 'OTP_INVALID',
            message: `Kode verifikasi salah. Sisa ${e.otpAttemptsLeft} percobaan.`,
          },
        },
        400,
      );
    }
    const activated = {
      ...e.bank.pending,
      status: 'active',
      usable_now: false,
      usable_from: '2026-12-11T06:30:00.000Z',
    };
    e.bank.active = activated;
    e.bank.pending = null;
    e.summary.can_withdraw = false;
    e.summary.reason = 'BANK_ACCOUNT_COOLDOWN';
    e.summary.reason_message =
      'Rekening baru bisa dipakai mulai Jumat, 11 Desember 2026 13.30 WIB.';
    e.summary.reason_detail = { usable_from: activated.usable_from };
    return json({ data: { active: activated, pending: null } }, 200);
  }
  return null;
}

const demoDevSimState = () => ({
  clock: {
    now: '2026-12-10T06:00:00.000Z',
    offset_ms: 0,
    offset_hours: 0,
  },
  mock: {
    next_transfer_outcome: null,
  },
  accounts: [
    {
      id: '99999999-9999-4999-8999-999999999999',
      full_name: 'Pengelola UPTD PPSGHD',
      email: 'admin@djc.test',
      role: 'admin',
      status: 'active',
    },
    {
      id: 'bbbb2222-2222-4222-8222-222222222222',
      full_name: 'Deni Setiawan',
      email: 'deni@djc.test',
      role: 'provider',
      status: 'active',
    },
    {
      id: 'bbbb3333-3333-4333-8333-333333333333',
      full_name: 'Budi Santoso',
      email: 'budi@djc.test',
      role: 'customer',
      status: 'active',
    },
  ],
  pending_payments: [
    {
      booking_id: 'sim-bk-1',
      code: 'DJC-SIM-0001',
      customer_name: 'Budi Santoso',
      provider_name: 'Deni Setiawan',
      price_total: 150000,
      payment_due_at: '2026-12-10T06:30:00.000Z',
      invoice_id: 'inv-sim-1',
    },
  ],
  recent_payouts: [
    {
      id: 'sim-payout-1',
      provider_name: 'Deni Setiawan',
      amount: 135000,
      net_amount: 132500,
      status: 'processing',
      gateway_transfer_id: 'trf-sim-1',
      failure_reason: null,
      flagged_at: null,
      requested_at: '2026-12-10T05:00:00.000Z',
    },
  ],
  pending_bank_accounts: [
    {
      id: 'sim-bank-1',
      provider_name: 'Deni Setiawan',
      bank_code: 'BCA',
      account_last4: '5678',
      created_at: '2026-12-10T05:30:00.000Z',
      otp: {
        code: '654321',
        expires_at: '2026-12-10T06:15:00.000Z',
      },
    },
  ],
  recent_completed: [
    {
      booking_id: 'sim-bk-done-1',
      code: 'DJC-SIM-0002',
      provider_name: 'Deni Setiawan',
      price_total: 200000,
      completed_at: '2026-12-09T09:00:00.000Z',
    },
  ],
  jobs: ['expire-payments', 'auto-confirm', 'scheduled-payouts', 'flag-stuck-payouts'],
  jobResults: {
    'expire-payments': { processed: 2 },
    'auto-confirm': { processed: 1 },
    'scheduled-payouts': { processed: 0, skipped: 'outside_window' },
    'flag-stuck-payouts': { processed: 0 },
  },
  deletedBookingsCount: 3,
});

/** Endpoint simulasi pengujian (/dev/sim/*, khusus development). */
function devSimRoute(method, path, body) {
  const s = fakeApi.devSim;
  if (method === 'POST' && path === '/dev/sim/login-as') {
    const account = s.accounts.find((acc) => acc.id === body?.user_id);
    if (!account) return notFound('Akun tidak ditemukan.');
    const user = {
      id: account.id,
      name: account.full_name,
      email: account.email,
      role: account.role,
      status: account.status,
    };
    fakeApi.sessionUser = user;
    return json({
      data: {
        user,
        token: 'dev-sim-token',
        expires_at: '2026-12-11T06:00:00.000Z',
      },
    });
  }
  if (method === 'GET' && path === '/dev/sim/state') {
    return json({
      data: {
        clock: { ...s.clock },
        mock: { ...s.mock },
        accounts: s.accounts,
        pending_payments: s.pending_payments,
        recent_payouts: s.recent_payouts,
        pending_bank_accounts: s.pending_bank_accounts,
        recent_completed: s.recent_completed,
        jobs: s.jobs,
      },
    });
  }
  if (method === 'POST' && path === '/dev/sim/clock/advance') {
    const hours = Number(body?.hours);
    const deltaMs = Math.round(hours * 3600 * 1000);
    s.clock.offset_ms += deltaMs;
    s.clock.offset_hours += hours;
    s.clock.now = new Date(new Date(s.clock.now).getTime() + deltaMs).toISOString();
    return json({ data: { now: s.clock.now, offset_ms: s.clock.offset_ms } });
  }
  if (method === 'POST' && path === '/dev/sim/clock/reset') {
    s.clock = { now: '2026-12-10T06:00:00.000Z', offset_ms: 0, offset_hours: 0 };
    return json({ data: { now: s.clock.now, offset_ms: 0 } });
  }
  const jobRun = /^\/dev\/sim\/jobs\/([^/]+)\/run$/.exec(path);
  if (method === 'POST' && jobRun) {
    const name = decodeURIComponent(jobRun[1]);
    const result = s.jobResults?.[name] ?? { processed: 0 };
    return json({ data: { name, result } });
  }
  const simPay = /^\/dev\/sim\/bookings\/([^/]+)\/pay$/.exec(path);
  if (method === 'POST' && simPay) {
    const bookingId = decodeURIComponent(simPay[1]);
    const row = s.pending_payments.find((item) => item.booking_id === bookingId);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    const outcome = body?.outcome;
    const status =
      outcome === 'success' ? 'paid' : outcome === 'expired' ? 'expired' : 'pending_payment';
    if (outcome === 'success' || outcome === 'expired') {
      s.pending_payments = s.pending_payments.filter((item) => item.booking_id !== bookingId);
    }
    return json({
      data: {
        booking: { id: bookingId, code: row.code, status },
        event_id: 'evt-sim-1',
      },
    });
  }
  if (method === 'POST' && path === '/dev/sim/payouts/next-outcome') {
    s.mock.next_transfer_outcome = body?.outcome ?? null;
    return json({ data: { next_transfer_outcome: s.mock.next_transfer_outcome } });
  }
  const forcePayoutMatch = /^\/dev\/sim\/payouts\/([^/]+)\/force$/.exec(path);
  if (method === 'POST' && forcePayoutMatch) {
    const payoutId = decodeURIComponent(forcePayoutMatch[1]);
    const row = s.recent_payouts.find((item) => item.id === payoutId);
    if (!row) return notFound('Pencairan tidak ditemukan.');
    if (!row.gateway_transfer_id) {
      return json(
        { error: { code: 'CONFLICT', message: 'Pencairan belum dikirim ke gateway.' } },
        409,
      );
    }
    row.status = body?.outcome === 'failed' ? 'failed' : 'succeeded';
    if (row.status === 'failed') {
      row.failure_reason = 'Dipaksa gagal di simulasi';
    }
    return json({
      data: { event: { id: 'evt-payout-1', payout_id: row.id, outcome: row.status } },
    });
  }
  const simRefund = /^\/dev\/sim\/bookings\/([^/]+)\/refund-after-payout$/.exec(path);
  if (method === 'POST' && simRefund) {
    const bookingId = decodeURIComponent(simRefund[1]);
    const row = s.recent_completed.find((item) => item.booking_id === bookingId);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    s.recent_completed = s.recent_completed.filter((item) => item.booking_id !== bookingId);
    const clawback = Math.round(Number(row.price_total ?? 0) * 0.9);
    return json({ data: { status: 'refunded', clawback } });
  }
  if (method === 'POST' && path === '/dev/sim/reset') {
    if (body?.confirm !== 'RESET') {
      return validationError('confirm', 'Ketik RESET untuk konfirmasi.');
    }
    const deleted = Number(s.deletedBookingsCount ?? 0);
    s.pending_payments = [];
    s.recent_payouts = [];
    s.pending_bank_accounts = [];
    s.recent_completed = [];
    s.clock = { now: '2026-12-10T06:00:00.000Z', offset_ms: 0, offset_hours: 0 };
    s.mock = { next_transfer_outcome: null };
    return json({ data: { deleted_bookings: deleted } });
  }
  return null;
}

/** Status tiruan yang bisa diatur test. */
export const fakeApi = {
  /** Semua permintaan yang diterima: { method, path, body }. */
  calls: [],
  /** true → setiap permintaan gagal seperti server mati (ERR_NET_FAIL di klien). */
  offline: false,
  /** Pengguna di balik cookie sesi untuk GET /auth/me (format backend), atau null = belum masuk (401). */
  sessionUser: null,
  /** Respons kustom untuk POST /bookings (mis. error validasi), atau null. */
  bookingResponse: null,
  /** Daftar layanan kustom untuk GET /services, atau null untuk memakai bawaan. */
  services: null,
  /** Daftar booking mentah (format backend) untuk GET/PUT /bookings & POST /reviews. */
  bookings: [],
  /** Respons error kustom untuk cancel/confirm/review/pay, atau null. */
  cancelError: null,
  confirmError: null,
  reviewError: null,
  payError: null,
  /** Akun di balik endpoint /me; test bisa mengubah isinya (mis. `addresses = []`). */
  account: demoAccount(),
  /** Ulasan publik per id penyedia untuk GET /providers/:id/reviews. */
  providerReviews: {},
  /** Rentang jam terisi per tanggal (`YYYY-MM-DD`) untuk GET /providers/:id/booked-slots. */
  bookedSlots: {},
  /** Data milik provider di balik endpoint /provider/*. */
  provider: demoProviderState(),
  /** Data pendapatan, pencairan, dan rekening penyedia. */
  earnings: demoEarningsState(),
  /** Data milik admin di balik endpoint /admin/*. */
  admin: demoAdminState(),
  /** Data simulasi pengujian development di balik endpoint /dev/sim/*. */
  devSim: demoDevSimState(),
  reset() {
    this.calls = [];
    this.offline = false;
    this.sessionUser = null;
    this.bookingResponse = null;
    this.services = null;
    this.bookings = [];
    this.cancelError = null;
    this.confirmError = null;
    this.reviewError = null;
    this.payError = null;
    this.account = demoAccount();
    this.providerReviews = {};
    this.bookedSlots = {};
    this.provider = demoProviderState();
    this.earnings = demoEarningsState();
    this.admin = demoAdminState();
    this.devSim = demoDevSimState();
    bookingSeq = 0;
    addressSeq = 0;
    providerServiceSeq = 0;
    adminCategorySeq = 0;
    payoutSeq = 0;
    bankSeq = 0;
  },
};

let bookingSeq = 0;
let providerServiceSeq = 0;
let adminCategorySeq = 0;

export async function fakeFetch(input, init = {}) {
  const url = new URL(typeof input === 'string' ? input : input.url);
  const method = (init.method ?? 'GET').toUpperCase();
  const path = url.href.startsWith(BASE) ? url.pathname.replace('/api/v1', '') : url.pathname;
  const body = init.body ? JSON.parse(init.body) : undefined;
  const rawHeaders = init.headers ?? {};
  const idempotencyKey =
    rawHeaders instanceof Headers
      ? rawHeaders.get('Idempotency-Key')
      : (rawHeaders['Idempotency-Key'] ?? rawHeaders['idempotency-key'] ?? null);
  fakeApi.calls.push({
    method,
    path,
    search: url.search,
    body,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });

  if (fakeApi.offline) throw new TypeError('Failed to fetch');

  if (method === 'GET' && path === '/health') return json({ data: { status: 'ok' } });
  if (method === 'GET' && path === '/auth/me') {
    return fakeApi.sessionUser
      ? json({
          data: {
            user: fakeApi.sessionUser,
            ...(fakeApi.sessionUser.role === 'provider' ? { provider_profile: null } : {}),
          },
        })
      : json(
          { error: { code: 'UNAUTHENTICATED', message: 'Silakan masuk terlebih dahulu.' } },
          401,
        );
  }
  if (method === 'POST' && path === '/auth/logout') {
    fakeApi.sessionUser = null;
    return json({ data: { logged_out: true } });
  }
  if (method === 'GET' && path === '/categories') {
    return json({
      data: CATEGORIES.map((c, idx) => ({
        id: `cat-${c.slug}`,
        slug: c.slug,
        name: c.label,
        sort_order: idx + 1,
      })),
    });
  }
  if (method === 'GET' && path === '/services') return json(searchServices(url.searchParams));

  const provider = /^\/providers\/([^/]+)$/.exec(path);
  if (method === 'GET' && provider) {
    const profile = providerProfile(decodeURIComponent(provider[1]));
    return profile ? json({ data: profile }) : notFound('Penyedia jasa tidak ditemukan.');
  }

  const bookedSlots = /^\/providers\/([^/]+)\/booked-slots$/.exec(path);
  if (method === 'GET' && bookedSlots) {
    const date = url.searchParams.get('date') ?? '';
    return json({ data: fakeApi.bookedSlots[date] ?? [] });
  }

  const publicReviews = /^\/providers\/([^/]+)\/reviews$/.exec(path);
  if (method === 'GET' && publicReviews) {
    const id = decodeURIComponent(publicReviews[1]);
    return json(pageOf(fakeApi.providerReviews[id] ?? [], url.searchParams));
  }

  if (path === '/me' || path.startsWith('/me/')) {
    const response = accountRoute(method, path, body ?? {});
    if (response) return response;
  }

  if (path.startsWith('/dev/sim/')) {
    const response = devSimRoute(method, path, body ?? {});
    if (response) return response;
  }

  if (path === '/admin/dashboard' && method === 'GET') {
    const a = fakeApi.admin;
    const providers = {
      pending: a.providers.filter((p) => p.verification_status === 'pending').length,
      verified: a.providers.filter((p) => p.verification_status === 'verified').length,
      rejected: a.providers.filter((p) => p.verification_status === 'rejected').length,
    };
    return json({
      data: {
        users: {
          total: a.users.length,
          customers: a.users.filter((u) => u.role === 'customer').length,
          providers: a.users.filter((u) => u.role === 'provider').length,
          admins: 1,
          suspended: a.users.filter((u) => u.status === 'suspended').length,
        },
        providers,
        bookings: {
          total: 7,
          pending_payment: 1,
          paid: 1,
          in_progress: 1,
          completed: 1,
          expired: 1,
          cancelled: 1,
          refunded: 1,
        },
        reviews: {
          total: a.reviews.length,
          hidden: a.reviews.filter((r) => r.is_hidden).length,
          average_rating: 4.8,
        },
      },
    });
  }
  if (path === '/admin/providers' && method === 'GET') {
    return json({
      data: fakeApi.admin.providers,
      meta: { page: 1, limit: 50, total_items: fakeApi.admin.providers.length, total_pages: 1 },
    });
  }
  if (path === '/admin/providers' && method === 'POST') {
    const newUserId = `u-prov-${Date.now().toString(36)}`;
    const newProfileId = `p-prov-${Date.now().toString(36)}`;
    const userObj = {
      id: newUserId,
      role: 'provider',
      name: body?.name,
      email: body?.email,
      phone: body?.phone,
      status: 'active',
      created_at: '2026-11-25T08:00:00.000Z',
    };
    const providerObj = {
      id: newProfileId,
      display_name: body?.name,
      alumni_reg_no: body?.alumni_reg_no,
      city: body?.city,
      district: null,
      has_location: false,
      has_nik: false,
      nik_submitted_at: null,
      verification_status: 'pending',
      verified_at: null,
      rating_avg: 0,
      rating_count: 0,
      created_at: '2026-11-25T08:00:00.000Z',
      user: userObj,
    };
    fakeApi.admin.users = [userObj, ...fakeApi.admin.users];
    fakeApi.admin.providers = [providerObj, ...fakeApi.admin.providers];
    return json(
      {
        data: {
          user: userObj,
          provider_profile: { id: newProfileId, verification_status: 'pending' },
        },
      },
      201,
    );
  }
  const adminNik = /^\/admin\/providers\/([^/]+)\/nik$/.exec(path);
  if (adminNik && method === 'GET') {
    const id = decodeURIComponent(adminNik[1]);
    const row = fakeApi.admin.providers.find((p) => p.id === id);
    if (!row) return notFound('Penyedia jasa tidak ditemukan.');
    if (!row.has_nik || !row.nik_plain) return notFound('Penyedia jasa ini belum mengisi NIK.');
    return json({ data: { nik: row.nik_plain, submitted_at: row.nik_submitted_at } });
  }
  const adminVerify = /^\/admin\/providers\/([^/]+)\/verify$/.exec(path);
  if (adminVerify && method === 'PUT') {
    const id = decodeURIComponent(adminVerify[1]);
    const row = fakeApi.admin.providers.find((p) => p.id === id);
    if (!row) return notFound('Penyedia jasa tidak ditemukan.');
    row.verification_status = body?.status ?? 'verified';
    row.verified_at = '2026-11-25T08:00:00.000Z';
    return json({
      data: {
        id: row.id,
        display_name: row.display_name,
        verification_status: row.verification_status,
        verified_at: row.verified_at,
      },
    });
  }
  if (path === '/admin/categories') {
    if (method === 'GET') return json({ data: fakeApi.admin.categories });
    if (method === 'POST') {
      adminCategorySeq += 1;
      const slug = String(body?.name ?? 'kategori')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const created = {
        id: `cat-admin-${adminCategorySeq}`,
        name: body?.name,
        slug,
        icon: body?.icon ?? null,
        sort_order: body?.sort_order ?? 0,
        is_active: body?.is_active ?? true,
        services_count: 0,
      };
      fakeApi.admin.categories = [...fakeApi.admin.categories, created];
      return json({ data: created }, 201);
    }
  }
  const adminCatOne = /^\/admin\/categories\/([^/]+)$/.exec(path);
  if (adminCatOne && method === 'PUT') {
    const id = decodeURIComponent(adminCatOne[1]);
    const row = fakeApi.admin.categories.find((c) => c.id === id);
    if (!row) return notFound('Kategori tidak ditemukan.');
    Object.assign(row, body ?? {});
    return json({ data: { ...row } });
  }
  if (path === '/admin/reviews' && method === 'GET') {
    return json({
      data: fakeApi.admin.reviews,
      meta: { page: 1, limit: 50, total_items: fakeApi.admin.reviews.length, total_pages: 1 },
    });
  }
  const adminReviewMod = /^\/admin\/reviews\/([^/]+)\/moderate$/.exec(path);
  if (adminReviewMod && method === 'PUT') {
    const id = decodeURIComponent(adminReviewMod[1]);
    const row = fakeApi.admin.reviews.find((r) => r.id === id);
    if (!row) return notFound('Ulasan tidak ditemukan.');
    row.is_hidden = Boolean(body?.is_hidden);
    row.hidden_reason = row.is_hidden ? (body?.reason ?? null) : null;
    return json({ data: { ...row } });
  }
  if (path === '/admin/bookings' && method === 'GET') {
    const params = url.searchParams;
    const statuses = params.get('status')?.split(',') ?? null;
    const q = lower(params.get('q'));
    const rows = fakeApi.admin.bookings.filter(
      (b) =>
        (!statuses || statuses.includes(b.status)) &&
        (!q ||
          [b.code, b.customer.name, b.provider.display_name, b.service.title].some((text) =>
            lower(text).includes(q),
          )) &&
        (!params.get('date_from') || b.scheduled_date >= params.get('date_from')) &&
        (!params.get('date_to') || b.scheduled_date <= params.get('date_to')),
    );
    return json(pageOf(rows, params));
  }
  const adminRefund = /^\/admin\/bookings\/([^/]+)\/refund$/.exec(path);
  if (adminRefund && method === 'POST') {
    if (fakeApi.admin.refundError) return json(...fakeApi.admin.refundError);
    const id = decodeURIComponent(adminRefund[1]);
    const reason = String(body?.reason ?? '').trim();
    if (reason.length < 10) {
      return validationError('reason', 'Alasan minimal 10 karakter.');
    }
    if (reason.length > 500) {
      return validationError('reason', 'Alasan maksimal 500 karakter.');
    }
    const row = fakeApi.admin.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (row.status !== 'completed') {
      return json(
        {
          error: {
            code: 'INVALID_TRANSITION',
            message: 'Hanya pesanan selesai yang bisa direfund admin.',
          },
        },
        409,
      );
    }
    const refundedAt = '2026-11-25T09:00:00.000Z';
    row.status = 'refunded';
    row.status_reason = reason;
    row.payment = { ...(row.payment ?? {}), refunded_at: refundedAt };
    const detailRow = fakeApi.bookings.find((b) => b.id === id);
    if (detailRow) {
      detailRow.status = 'refunded';
      detailRow.status_reason = reason;
      detailRow.payment = { ...(detailRow.payment ?? {}), refunded_at: refundedAt };
      detailRow.history = [
        ...(detailRow.history ?? []),
        {
          from_status: 'completed',
          to_status: 'refunded',
          changed_by_role: 'admin',
          reason,
          created_at: refundedAt,
        },
      ];
    }
    const total = Number(row.price?.total ?? row.final_total ?? row.estimated_total ?? 0);
    const commission =
      row.price?.commission != null ? Number(row.price.commission) : Math.round(total * 0.1);
    const net = row.price?.net != null ? Number(row.price.net) : total - commission;
    return json({
      data: {
        id: row.id,
        code: row.code,
        status: 'refunded',
        refunded_at: refundedAt,
        clawback: net,
      },
    });
  }
  if (path === '/admin/audit' && method === 'GET') {
    const params = url.searchParams;
    const rows = fakeApi.admin.audit.filter(
      (row) =>
        (!params.get('action') || row.action === params.get('action')) &&
        (!params.get('target_type') || row.target_type === params.get('target_type')) &&
        (!params.get('admin_id') || row.admin.id === params.get('admin_id')),
    );
    return json(pageOf(rows, params));
  }
  if (path === '/admin/users' && method === 'GET') {
    return json({
      data: fakeApi.admin.users,
      meta: { page: 1, limit: 50, total_items: fakeApi.admin.users.length, total_pages: 1 },
    });
  }
  const adminUserStatus = /^\/admin\/users\/([^/]+)\/(suspend|activate)$/.exec(path);
  if (adminUserStatus && method === 'PUT') {
    const id = decodeURIComponent(adminUserStatus[1]);
    const action = adminUserStatus[2];
    const row = fakeApi.admin.users.find((u) => u.id === id);
    if (!row) return notFound('Pengguna tidak ditemukan.');
    row.status = action === 'suspend' ? 'suspended' : 'active';
    return json({ data: { user: { ...row }, cancelled_bookings: 0 } });
  }

  if (path === '/provider/profile') {
    if (method === 'GET') return json({ data: fakeApi.provider.profile });
    if (method === 'PUT') {
      fakeApi.provider.profile = { ...fakeApi.provider.profile, ...(body ?? {}) };
      return json({ data: fakeApi.provider.profile });
    }
  }
  if (path === '/provider/nik' && method === 'PUT') {
    if (fakeApi.provider.profile.verification_status === 'verified') {
      return json(
        {
          error: {
            code: 'CONFLICT',
            message: 'NIK untuk akun yang sudah terverifikasi tidak dapat diubah.',
          },
        },
        409,
      );
    }
    const nik = String(body?.nik ?? '');
    const nikMasked = `${nik.slice(0, 4)}••••••••${nik.slice(-4)}`;
    const now = '2026-11-30T05:50:00.000Z';
    fakeApi.provider.profile = {
      ...fakeApi.provider.profile,
      has_nik: true,
      nik_masked: nikMasked,
      nik_submitted_at: now,
    };
    return json({
      data: {
        has_nik: true,
        nik_masked: nikMasked,
        nik_submitted_at: now,
      },
    });
  }
  if (path === '/provider/cover' && (method === 'PUT' || method === 'DELETE')) {
    const url = method === 'PUT' ? 'https://res.cloudinary.test/provider-cover.webp' : null;
    const alt = method === 'PUT' ? (body?.image_alt ?? '') : null;
    fakeApi.provider.profile = { ...fakeApi.provider.profile, cover_url: url, cover_alt: alt };
    return json({ data: { cover_url: url, cover_alt: alt } });
  }
  const serviceImage = /^\/provider\/services\/([^/]+)\/image$/.exec(path);
  if (serviceImage && (method === 'PUT' || method === 'DELETE')) {
    const row = fakeApi.provider.services.find((s) => s.id === decodeURIComponent(serviceImage[1]));
    if (!row) return notFound('Layanan tidak ditemukan.');
    Object.assign(
      row,
      method === 'PUT'
        ? {
            image_url: `https://res.cloudinary.test/service-${row.id}.webp`,
            image_alt: body?.image_alt,
          }
        : { image_url: null, image_alt: null },
    );
    return json({ data: { ...row } });
  }

  if (path === '/provider/photo' && method === 'PUT') {
    const url = 'https://res.cloudinary.test/provider-photo.webp';
    fakeApi.provider.profile = {
      ...fakeApi.provider.profile,
      photo_url: url,
      photo_alt: body?.image_alt ?? '',
    };
    return json({ data: { photo_url: url, photo_alt: body?.image_alt ?? '' } });
  }
  if (path === '/provider/availability') {
    if (method === 'GET') return json({ data: fakeApi.provider.availability });
    if (method === 'PUT') {
      fakeApi.provider.availability = body?.availability ?? [];
      return json({ data: fakeApi.provider.availability });
    }
  }
  if (path === '/provider/portfolio') {
    if (method === 'GET') return json({ data: fakeApi.provider.portfolio });
    if (method === 'POST') {
      const created = {
        id: `pf-${Date.now().toString(36)}`,
        title: body?.title,
        description: body?.description ?? null,
        item_type: body?.item_type,
        image_url: 'https://res.cloudinary.test/portfolio.webp',
        image_alt: body?.image_alt ?? '',
        sort_order: fakeApi.provider.portfolio.length,
      };
      fakeApi.provider.portfolio = [...fakeApi.provider.portfolio, created];
      return json({ data: created }, 201);
    }
  }
  const providerPortfolioOne = /^\/provider\/portfolio\/([^/]+)$/.exec(path);
  if (providerPortfolioOne && method === 'DELETE') {
    const id = decodeURIComponent(providerPortfolioOne[1]);
    fakeApi.provider.portfolio = fakeApi.provider.portfolio.filter((p) => p.id !== id);
    return json({ data: { deleted: true } });
  }
  if (path === '/provider/services') {
    if (method === 'GET') return json({ data: fakeApi.provider.services });
    if (method === 'POST') {
      providerServiceSeq += 1;
      const cat = CATEGORIES.find((c) => `cat-${c.slug}` === body?.category_id);
      const created = {
        id: `svc-created-${providerServiceSeq}`,
        ...body,
        is_active: body?.is_active ?? true,
        category: {
          id: body?.category_id,
          name: cat?.label ?? 'Layanan',
          slug: cat?.slug ?? 'lainnya',
          is_active: true,
        },
      };
      fakeApi.provider.services = [created, ...fakeApi.provider.services];
      return json({ data: created }, 201);
    }
  }
  if (path === '/provider/services/active' && method === 'PUT') {
    const changed = fakeApi.provider.services.filter((s) => s.is_active !== body.is_active).length;
    fakeApi.provider.services = fakeApi.provider.services.map((s) => ({
      ...s,
      is_active: body.is_active,
    }));
    return json({ data: { changed, items: fakeApi.provider.services } });
  }
  if (path === '/provider/reviews' && method === 'GET') {
    return json(pageOf(fakeApi.provider.reviews, url.searchParams));
  }
  if (path === '/provider/payment-accounts') {
    if (method === 'GET') return json({ data: fakeApi.provider.paymentAccounts });
    if (method === 'POST') {
      const created = {
        id: `acc-${fakeApi.provider.paymentAccounts.length + 1}`,
        type: body.type,
        provider_name: body.provider_name ?? 'QRIS',
        account_number: body.account_number ?? null,
        account_holder: body.account_holder ?? null,
        qris_image_url: body.image ? 'https://res.cloudinary.test/qris.webp' : null,
      };
      fakeApi.provider.paymentAccounts = [...fakeApi.provider.paymentAccounts, created];
      return json({ data: created }, 201);
    }
  }
  const paymentAccountOne = /^\/provider\/payment-accounts\/([^/]+)$/.exec(path);
  if (paymentAccountOne && method === 'DELETE') {
    const id = decodeURIComponent(paymentAccountOne[1]);
    fakeApi.provider.paymentAccounts = fakeApi.provider.paymentAccounts.filter((a) => a.id !== id);
    return json({ data: { deleted: true } });
  }
  const ownServiceOne = /^\/provider\/services\/([^/]+)$/.exec(path);
  if (ownServiceOne && method === 'PUT') {
    const id = decodeURIComponent(ownServiceOne[1]);
    const row = fakeApi.provider.services.find((s) => s.id === id);
    if (!row) return notFound('Layanan tidak ditemukan.');
    Object.assign(row, body ?? {});
    return json({ data: { ...row } });
  }

  if (
    path.startsWith('/provider/earnings') ||
    path === '/provider/payouts' ||
    path.startsWith('/provider/bank-account')
  ) {
    const response = earningsRoute(method, path, url.searchParams, body, idempotencyKey);
    if (response) return response;
  }

  const bookingPay = /^\/bookings\/([^/]+)\/pay$/.exec(path);
  if (method === 'POST' && bookingPay) {
    if (fakeApi.payError) return json(...fakeApi.payError);
    const id = decodeURIComponent(bookingPay[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (row.status !== 'pending_payment') {
      return json(
        {
          error: {
            code: 'INVALID_TRANSITION',
            message: 'Pesanan tidak dalam status menunggu pembayaran.',
          },
        },
        409,
      );
    }
    const payUrl = `https://pay.test/inv_${row.id}`;
    return json({
      data: {
        pay_url: payUrl,
        expires_at: row.payment?.due_at ?? null,
        booking: row,
      },
    });
  }

  const bookingFinish = /^\/bookings\/([^/]+)\/finish$/.exec(path);
  if (method === 'POST' && bookingFinish) {
    const id = decodeURIComponent(bookingFinish[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (row.status !== 'in_progress' || row.provider_done_at) {
      return json(
        {
          error: {
            code: 'INVALID_TRANSITION',
            message: 'Pesanan tidak dapat ditandai selesai saat ini.',
          },
        },
        409,
      );
    }
    row.provider_done_at = new Date().toISOString();
    row.confirm_due_at = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    row.allowed_actions = [];
    return json({ data: { ...row } });
  }

  const bookingStart = /^\/bookings\/([^/]+)\/start$/.exec(path);
  if ((method === 'POST' || method === 'PUT') && bookingStart) {
    const id = decodeURIComponent(bookingStart[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (row.status !== 'paid') {
      return json(
        {
          error: {
            code: 'INVALID_TRANSITION',
            message: 'Hanya pesanan yang sudah dibayar yang dapat dimulai.',
          },
        },
        409,
      );
    }
    row.status = 'in_progress';
    row.allowed_actions = ['finish', 'cancel'];
    return json({ data: { ...row } });
  }

  const bookingConfirm = /^\/bookings\/([^/]+)\/confirm$/.exec(path);
  if (method === 'POST' && bookingConfirm) {
    if (fakeApi.confirmError) return json(...fakeApi.confirmError);
    const id = decodeURIComponent(bookingConfirm[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (row.status !== 'in_progress' || !row.provider_done_at) {
      return json(
        {
          error: {
            code: 'INVALID_TRANSITION',
            message: 'Pesanan belum bisa dikonfirmasi selesai.',
          },
        },
        409,
      );
    }
    const now = new Date().toISOString();
    row.status = 'completed';
    row.completed_at = now;
    row.can_review = true;
    row.allowed_actions = ['review'];
    if (row.provider) {
      row.provider = { ...row.provider, phone: null, address_detail: null };
    }
    row.history = [
      ...(row.history ?? []),
      {
        from_status: 'in_progress',
        to_status: 'completed',
        changed_by_role: 'customer',
        reason: null,
        created_at: now,
      },
    ];
    return json({ data: { ...row } });
  }

  const bookingAction = /^\/bookings\/([^/]+)\/(accept|reject|start|complete)$/.exec(path);
  if ((method === 'PUT' || method === 'POST') && bookingAction) {
    const id = decodeURIComponent(bookingAction[1]);
    const action = bookingAction[2];
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (action === 'accept') {
      row.status = 'accepted';
    } else if (action === 'reject') {
      row.status = 'rejected';
      row.status_reason = body?.reason ?? null;
    } else if (action === 'start') {
      row.status = 'in_progress';
    } else if (action === 'complete') {
      row.status = 'completed';
      if (body?.actual_quantity !== undefined) {
        row.actual_quantity = body.actual_quantity;
        row.final_total = Math.round(Number(row.unit_price_snapshot ?? 0) * body.actual_quantity);
      } else if (body?.final_total !== undefined) {
        row.final_total = body.final_total;
      } else {
        row.final_total = Number(row.estimated_total ?? 0);
      }
    }
    return json({ data: { ...row } });
  }

  const confirmPayment = /^\/bookings\/([^/]+)\/confirm-payment$/.exec(path);
  if (method === 'POST' && confirmPayment) {
    const row = fakeApi.bookings.find((b) => b.id === decodeURIComponent(confirmPayment[1]));
    if (!row) return notFound('Pesanan tidak ditemukan.');
    row.payment = { ...row.payment, status: 'paid', paid_at: '2026-10-19T05:00:00.000Z' };
    return json({ data: { ...row } });
  }

  if (method === 'GET' && path === '/bookings') {
    return json({
      data: fakeApi.bookings,
      meta: {
        page: 1,
        limit: 50,
        total_items: fakeApi.bookings.length,
        total_pages: fakeApi.bookings.length ? 1 : 0,
      },
    });
  }

  const bookingOne = /^\/bookings\/([^/]+)$/.exec(path);
  if (method === 'GET' && bookingOne) {
    const id = decodeURIComponent(bookingOne[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    return row ? json({ data: row }) : notFound('Pesanan tidak ditemukan.');
  }

  const bookingCancel = /^\/bookings\/([^/]+)\/cancel$/.exec(path);
  if ((method === 'PUT' || method === 'POST') && bookingCancel) {
    if (fakeApi.cancelError) return json(...fakeApi.cancelError);
    const id = decodeURIComponent(bookingCancel[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    if (row.status === 'in_progress' && row.provider_done_at) {
      return json(
        {
          error: {
            code: 'INVALID_TRANSITION',
            message: 'Pesanan yang sudah ditandai selesai tidak dapat dibatalkan.',
          },
        },
        409,
      );
    }
    const prevStatus = row.status;
    const nextStatus =
      prevStatus === 'paid' || prevStatus === 'in_progress' ? 'refunded' : 'cancelled';
    const actor =
      fakeApi.sessionUser?.role === 'provider' || prevStatus === 'in_progress'
        ? 'provider'
        : 'customer';
    const now = '2026-11-25T07:30:00.000Z';
    row.status = nextStatus;
    row.cancelled_by = actor;
    row.status_reason = body?.reason ?? null;
    row.allowed_actions = [];
    if (nextStatus === 'refunded') {
      row.payment = {
        ...(row.payment ?? {}),
        refunded_at: now,
      };
    }
    if (row.provider) {
      row.provider = { ...row.provider, phone: null, address_detail: null };
    }
    row.history = [
      ...(row.history ?? []),
      {
        from_status: prevStatus,
        to_status: nextStatus,
        changed_by_role: actor,
        reason: body?.reason ?? null,
        created_at: now,
      },
    ];
    return json({ data: row });
  }

  const bookingReview = /^\/bookings\/([^/]+)\/reviews?$/.exec(path);
  if (method === 'POST' && bookingReview) {
    if (fakeApi.reviewError) return json(...fakeApi.reviewError);
    const id = decodeURIComponent(bookingReview[1]);
    const row = fakeApi.bookings.find((b) => b.id === id);
    if (!row) return notFound('Pesanan tidak ditemukan.');
    row.can_review = false;
    // Seperti backend: rating penyedia dihitung ulang setelah ulasan baru.
    if (row.provider && Number.isFinite(row.provider.rating_count) && body?.rating) {
      const count = row.provider.rating_count + 1;
      const avg = (row.provider.rating_avg * row.provider.rating_count + body.rating) / count;
      row.provider = { ...row.provider, rating_count: count, rating_avg: avg };
    }
    return json(
      {
        data: {
          id: 'rev-1',
          booking_id: row.id,
          rating: body?.rating,
          comment: body?.comment ?? null,
        },
      },
      201,
    );
  }

  if (method === 'POST' && path === '/bookings') {
    if (fakeApi.bookingResponse) return json(...fakeApi.bookingResponse);
    bookingSeq += 1;
    const service = SERVICES.find((item) => item.id === body.service_id);
    const quantity = body.quantity ?? 1;
    const total = (service?.price_amount ?? 0) * quantity;
    const dueAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const row = {
      id: `booking-${bookingSeq}`,
      code: `DJC-TEST${String(bookingSeq).padStart(4, '0')}`,
      status: 'pending_payment',
      service: { id: service?.id, title: service?.title },
      provider: service?.provider ?? null,
      scheduled_date: body.scheduled_date,
      start_time: body.start_time,
      service_mode: body.service_mode,
      unit_price_snapshot: service?.price_amount ?? 0,
      quantity,
      estimated_total: total,
      price: { total, commission: null, net: null },
      payment: {
        due_at: dueAt,
        paid_at: null,
        refunded_at: null,
        pay_url: null,
      },
      provider_done_at: null,
      confirm_due_at: null,
      completed_at: null,
      allowed_actions: ['pay', 'cancel'],
      created_at: new Date().toISOString(),
    };
    fakeApi.bookings.unshift(row);
    return json({ data: row }, 201);
  }

  return notFound('Endpoint tidak tersedia di backend tiruan.');
}
