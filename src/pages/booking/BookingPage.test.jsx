import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { openExternal } from '@/lib/externalNavigation';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';

vi.mock('@/lib/externalNavigation', () => ({
  openExternal: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  openExternal.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 19, 9)); // Senin, 19 Oktober 2026
});

afterEach(() => vi.useRealTimers());

const customer = { user: DEMO_ACCOUNTS.customer };
const summary = () => screen.getByRole('region', { name: /ringkasan pesanan/i });
const stepper = () => screen.getByRole('navigation', { name: /langkah pemesanan/i });
const next = (user) => user.click(screen.getByRole('button', { name: 'Lanjut' }));
/** Tunggu profil penyedia (GET /providers/:id, backend tiruan) selesai dimuat. */
const loaded = () => screen.findByRole('heading', { level: 1, name: 'Pesan Layanan' });
const bookingRequests = () =>
  fakeApi.calls.filter((call) => call.method === 'POST' && call.path === '/bookings');
const payRequests = () =>
  fakeApi.calls.filter(
    (call) => call.method === 'POST' && /^\/bookings\/[^/]+\/pay$/.test(call.path),
  );

/** Langkah 4: tekan tombol Bayar. */
const pay = (user) => user.click(screen.getByRole('button', { name: /^bayar rp/i }));

/** Isi langkah 1–4 dengan jadwal Rabu 21 Okt 10.00 lalu tekan Bayar. */
async function fillAndSend(user) {
  await next(user);
  await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
  await next(user);
  await next(user);
  await user.click(await screen.findByRole('checkbox', { name: /saya menyetujui/i }));
  await pay(user);
}

/** Pop-up Tambah Alamat: isi alamat lengkap lalu simpan. */
async function addAddress(user, text) {
  await user.click(screen.getAllByRole('button', { name: /tambah alamat/i })[0]);
  const dialog = await screen.findByRole('dialog', { name: 'Tambah Alamat' });
  await user.type(within(dialog).getByLabelText(/alamat lengkap/i), text);
  await user.click(within(dialog).getByRole('button', { name: 'Simpan Alamat' }));
}

describe('Pesan Layanan', () => {
  it('tamu bisa memilih layanan & jadwal, lalu masuk dan lanjut ke Detail Pesanan', async () => {
    sessionStorage.clear();
    const user = userEvent.setup();
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21');

    // Langkah 1 & 2 terbuka untuk tamu.
    expect(await loaded()).toBeVisible();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    expect(screen.getByRole('note')).toHaveTextContent(/masuk untuk melanjutkan/i);
    expect(screen.queryByRole('button', { name: 'Lanjut' })).not.toBeInTheDocument();

    // Langkah 3 lewat URL tetap ditahan di langkah 2 selama belum masuk.
    await user.click(screen.getByRole('button', { name: /masuk untuk lanjut/i }));
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toEqual({
      from: '/pesan/rizki-maulana?langkah=3',
    });
    expect(screen.getByRole('status')).toHaveTextContent(/melanjutkan pemesanan/i);
    expect(screen.getByRole('link', { name: 'Daftar sekarang' })).toHaveAttribute(
      'href',
      '/register',
    );

    // Setelah masuk → kembali ke Detail Pesanan dengan jadwal yang tadi dipilih.
    const demo = within(screen.getByRole('region', { name: /akun demo/i }));
    await user.click(demo.getByRole('button', { name: /pelanggan/i }));
    expect(await screen.findByRole('heading', { level: 2, name: /detail pesanan/i })).toBeVisible();
    expect(router.state.location.search).toBe('?langkah=3');
    expect(screen.getByRole('radio', { name: /rumah/i })).toBeChecked();
    expect(within(summary()).getByText('Rabu, 21 Oktober 2026')).toBeInTheDocument();
    expect(within(summary()).getByText(/10\.00–12\.00 WIB/)).toBeInTheDocument();
  });

  it('tamu yang membuka langkah 3 lewat URL tetap di langkah Jadwal', async () => {
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21&langkah=3');
    expect(
      await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i }),
    ).toBeInTheDocument();
  });

  it('alur lengkap 4 langkah → tanpa pilihan metode bayar, mengirim POST /bookings tanpa payment_method lalu membuka halaman bayar', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/pesan/rizki-maulana', customer);

    // Langkah 1 — Pilih Layanan (paket = layanan penyedia dari GET /providers/:id)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Memuat profil');
    expect(await loaded()).toBeVisible();
    expect(stepper()).toHaveTextContent('Pilih LayananSedang diisi');
    expect(screen.getByRole('radio', { name: /layanan kebersihan rumah/i })).toBeChecked();
    await next(user);

    // Langkah 2 — Jadwal: wajib tanggal & jam mulai
    const stepTitle = await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i });
    expect(stepTitle).toHaveFocus();
    expect(router.state.location.search).toBe('?langkah=2');
    expect(stepper()).toHaveTextContent('Pilih LayananSelesai');
    expect(stepper()).toHaveTextContent('Langkah 2 dari 4 · Jadwal');

    await next(user);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Periksa kembali 2 isian berikut');
    expect(within(alert).getByRole('link', { name: 'Pilih jam mulai layanan.' })).toHaveAttribute(
      'href',
      '#booking-time',
    );

    // Jam mulai dari jadwal penyedia (08.00–12.00 & 13.00–17.00): tanpa 12.00 & 17.00.
    expect(screen.getByText(/pilih tanggal terlebih dahulu/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /selasa, 20 oktober 2026/i }));
    expect(screen.getByRole('button', { name: /minggu, 25 oktober 2026, libur/i })).toBeDisabled();
    expect(
      within(screen.getByRole('group', { name: /pilih waktu mulai/i }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['08.00', '09.00', '10.00', '11.00', '13.00', '14.00', '15.00', '16.00']);
    await user.click(screen.getByRole('button', { name: '09.00 WIB' }));
    expect(screen.getByRole('button', { name: '09.00 WIB' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Durasi: default 2 jam, dari 09.00 maksimal 3 jam (slot pagi tutup 12.00).
    expect(screen.getByText('2 jam', { selector: 'output' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tambah durasi' }));
    expect(screen.getByRole('button', { name: 'Tambah durasi' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Kurangi durasi' }));
    expect(screen.getByText(/terpilih:/i)).toHaveTextContent(
      'Selasa, 20 Oktober 2026 · 09.00–11.00 WIB (2 jam)',
    );
    expect(within(summary()).getByText('Rp100.000')).toBeInTheDocument();
    expect(within(summary()).getByText('Selasa, 20 Oktober 2026')).toBeInTheDocument();
    await next(user);

    // Langkah 3 — Detail Pesanan: data pemesan & alamat utama terisi otomatis
    expect(await screen.findByRole('heading', { level: 2, name: /detail pesanan/i })).toHaveFocus();
    expect(screen.getByText('Budi Santoso', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /rumah/i })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('Dalam area layanan penyedia (±3 km)');
    expect(within(summary()).getByText(/jl\. cigadung raya no\. 12/i)).toBeInTheDocument();

    // Tambah alamat lewat pop-up (peta + alamat lengkap) → langsung terpilih.
    await addAddress(user, 'Jl. Dago No. 5, Bandung');
    expect(screen.queryByRole('dialog', { name: 'Tambah Alamat' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /jl\. dago no\. 5/i })).toBeChecked();
    expect(
      fakeApi.calls.find((call) => call.method === 'POST' && call.path === '/me/addresses').body,
    ).toMatchObject({ label: 'Rumah', address: 'Jl. Dago No. 5, Bandung' });
    expect(screen.queryByRole('heading', { name: 'Pembayaran' })).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: /catatan untuk penyedia/i }), 'Ada kucing');
    expect(screen.getByText('10/300 karakter')).toBeInTheDocument();
    await next(user);

    // Langkah 4 — Tinjau & Bayar: tanpa pilihan COD/Transfer/QRIS, hanya persetujuan S&K
    expect(
      await screen.findByRole('heading', { level: 2, name: /periksa kembali pesanan anda/i }),
    ).toHaveFocus();
    expect(stepper()).toHaveTextContent('Tinjau & BayarSedang diisi');
    const review = screen.getByRole('region', { name: 'Ringkasan pesanan' });
    expect(review).toHaveTextContent('Selasa, 20 Oktober 2026 · 09.00–11.00 WIB (2 jam)');
    expect(review).toHaveTextContent('Jl. Dago No. 5, Bandung');
    expect(review).toHaveTextContent('Budi Santoso · +62 812-3456-7890');
    expect(
      screen.queryByRole('group', { name: /pilih metode pembayaran/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /cod|transfer|qris/i })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Pembayaran' })).toHaveTextContent(
      /selesaikan dalam 30 menit/i,
    );

    await pay(user);
    expect(screen.getByRole('alert')).toHaveTextContent(/centang persetujuan/i);
    expect(bookingRequests()).toHaveLength(0);

    await user.click(screen.getByRole('checkbox', { name: /saya menyetujui/i }));
    await pay(user);

    await vi.waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1));
    expect(bookingRequests()).toHaveLength(1);
    expect(bookingRequests()[0].body).toEqual({
      service_id: 'rizki-maulana--kebersihan-rumah',
      scheduled_date: '2026-10-20',
      start_time: '09:00',
      service_mode: 'at_customer',
      quantity: 2,
      location_area: 'Bandung',
      location_address: 'Jl. Dago No. 5, Bandung',
      location_lat: expect.any(Number),
      location_lng: expect.any(Number),
      customer_note: 'Ada kucing',
    });
    expect(bookingRequests()[0].body).not.toHaveProperty('payment_method');
    expect(payRequests()).toHaveLength(1);
    expect(openExternal).toHaveBeenCalledWith('https://pay.test/inv_booking-1');
    expect(router.state.location.pathname).toBe('/bookings/DJC-TEST0001/pembayaran');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('tombol Bayar membuat pesanan, meminta link bayar, lalu membuka halaman bayar', async () => {
    const baseFetch = globalThis.fetch;
    let releasePay;
    const payGate = new Promise((resolve) => {
      releasePay = resolve;
    });
    vi.stubGlobal('fetch', async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if ((init?.method ?? 'GET').toUpperCase() === 'POST' && /\/bookings\/[^/]+\/pay$/.test(url)) {
        await payGate;
      }
      return baseFetch(input, init);
    });

    const user = userEvent.setup();
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await next(user);
    await user.click(await screen.findByRole('checkbox', { name: /saya menyetujui/i }));

    const payButton = screen.getByRole('button', { name: 'Bayar Rp100.000' });
    await user.click(payButton);

    // Saat proses: tombol nonaktif, aria-busy="true", teks berubah; klik ganda tidak buat 2 pesanan.
    const busyButton = await screen.findByRole('button', { name: 'Memproses pembayaran…' });
    expect(busyButton).toBeDisabled();
    expect(busyButton).toHaveAttribute('aria-busy', 'true');
    await user.click(busyButton);
    expect(bookingRequests()).toHaveLength(1);

    releasePay();
    await vi.waitFor(() => expect(openExternal).toHaveBeenCalledTimes(1));
    expect(openExternal).toHaveBeenCalledWith('https://pay.test/inv_booking-1');
    expect(router.state.location.pathname).toBe('/bookings/DJC-TEST0001/pembayaran');
    expect(payRequests()).toHaveLength(1);
  });

  it('link bayar gagal → pindah ke halaman Menunggu Pembayaran dengan pesan', async () => {
    fakeApi.payError = [
      { error: { code: 'PAYMENT_UNAVAILABLE', message: 'Layanan pembayaran sedang sibuk.' } },
      503,
    ];
    const user = userEvent.setup();
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await fillAndSend(user);

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/bookings/DJC-TEST0001/pembayaran'),
    );
    expect(openExternal).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menunggu pembayaran' }),
    ).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('Layanan pembayaran sedang sibuk.');
  });

  it('Ubah di langkah 4 kembali ke langkah terkait', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await next(user);
    await user.click(await screen.findByRole('button', { name: 'Ubah jadwal' }));
    expect(await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i })).toHaveFocus();
    expect(router.state.location.search).toBe('?tanggal=2026-10-21&langkah=2');
  });

  it('langkah yang prasyaratnya belum lengkap dikembalikan ke langkah pertama yang kurang', async () => {
    renderAt('/pesan/rizki-maulana?langkah=4', customer);
    expect(
      await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i }),
    ).toBeInTheDocument();
  });

  it('tombol Kembali di langkah 1 kembali ke halaman asal (mis. Cari Layanan)', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/services?q=kebersihan', customer);
    await router.navigate('/pesan/rizki-maulana');
    expect(await loaded()).toBeVisible();
    const back = screen.getByRole('link', { name: 'Kembali' });
    expect(back).toHaveAttribute('href', '/services?q=kebersihan');
    await user.click(back);
    expect(router.state.location.pathname).toBe('/services');
    expect(router.state.location.search).toBe('?q=kebersihan');
  });

  it('membaca paket & tanggal dari query (tautan profil penyedia)', async () => {
    renderAt(
      '/pesan/siti-nurjanah?paket=siti-nurjanah--busana-muslim&tanggal=2026-10-21',
      customer,
    );
    expect(await screen.findByRole('radio', { name: /jahit busana muslim/i })).toBeChecked();
    expect(within(summary()).getByText('Jahit Busana Muslim')).toBeInTheDocument();
    expect(within(summary()).getByText('Rabu, 21 Oktober 2026')).toBeInTheDocument();
  });

  it('akun tanpa nomor HP & alamat tersimpan wajib mengisinya di langkah 3', async () => {
    fakeApi.account.addresses = [];
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', {
      user: { name: 'Rina Amalia', email: 'rina@gmail.com', role: 'customer' },
    });
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '08.00 WIB' }));
    await next(user);
    await screen.findByRole('heading', { level: 2, name: /detail pesanan/i });

    await next(user);
    expect(screen.getByRole('alert')).toHaveTextContent('Periksa kembali 2 isian berikut');
    expect(screen.getByRole('alert')).toHaveTextContent('Pilih atau tambahkan alamat');
    await user.type(screen.getByLabelText(/nomor hp/i), '0812 9999 1111');
    await addAddress(user, 'Jl. Riau No. 1, Bandung');
    expect(screen.getByRole('radio', { name: /jl\. riau no\. 1/i })).toBeChecked();
    await next(user);
    expect(await screen.findByRole('region', { name: 'Ringkasan pesanan' })).toHaveTextContent(
      'Rina Amalia · +62 81299991111',
    );
  });

  it('alamat tanpa titik peta menahan pesanan di langkah Detail Pesanan hingga alamat bertitik peta dipilih', async () => {
    fakeApi.account.addresses = [
      {
        id: 'rumah',
        label: 'Rumah',
        address: 'Jl. Cigadung Raya No. 12, Cibeunying Kaler, Bandung',
        detail: null,
        area: 'Cibeunying Kaler',
        lat: null,
        lng: null,
        is_primary: true,
      },
    ];
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await screen.findByRole('heading', { level: 2, name: /detail pesanan/i });
    expect(await screen.findByText('Belum ada titik peta')).toBeInTheDocument();

    await next(user);
    expect(screen.getByRole('alert')).toHaveTextContent('belum memiliki titik lokasi di peta');
    expect(screen.getByRole('heading', { level: 2, name: /detail pesanan/i })).toBeVisible();
    const addressGroup = screen.getByRole('radiogroup', { name: /pilih alamat/i });
    expect(addressGroup).toHaveAttribute('aria-invalid', 'true');
    expect(addressGroup).toHaveAccessibleDescription(/belum memiliki titik lokasi di peta/i);
    expect(bookingRequests()).toHaveLength(0);

    // Tambah alamat baru bertitik peta → error hilang & bisa lanjut ke langkah 4.
    await addAddress(user, 'Jl. Dago Baru No. 9, Bandung');
    await next(user);
    expect(await screen.findByRole('region', { name: 'Ringkasan pesanan' })).toBeVisible();
  });

  it('alamat di luar radius wajib mencentang pernyataan jarak', async () => {
    fakeApi.account.addresses = [
      {
        id: 'jauh',
        label: 'Rumah Jauh',
        address: 'Jl. Raya Lembang No. 99, Bandung Barat',
        detail: null,
        area: 'Bandung Barat',
        lat: -6.75,
        lng: 107.634,
        is_primary: true,
      },
    ];
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await screen.findByRole('heading', { level: 2, name: /detail pesanan/i });

    const checkbox = await screen.findByRole('checkbox', {
      name: /saya mengerti lokasi saya di luar area layanan penyedia/i,
    });
    expect(checkbox).not.toBeChecked();

    await next(user);
    expect(screen.getByRole('heading', { level: 2, name: /detail pesanan/i })).toBeVisible();
    const alert = screen.getByRole('alert');
    expect(within(alert).getByRole('link', { name: /centang pernyataan jarak/i })).toHaveAttribute(
      'href',
      '#booking-distance',
    );
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox).toHaveAccessibleDescription(/centang pernyataan jarak/i);

    await user.click(checkbox);
    await next(user);
    expect(
      await screen.findByRole('heading', { level: 2, name: /periksa kembali pesanan anda/i }),
    ).toBeVisible();
  });

  it('alamat dalam radius tidak menampilkan pernyataan jarak', async () => {
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await screen.findByRole('heading', { level: 2, name: /detail pesanan/i });

    expect(await screen.findByRole('status')).toHaveTextContent(/dalam area layanan penyedia/i);
    expect(
      screen.queryByRole('checkbox', { name: /saya mengerti lokasi saya/i }),
    ).not.toBeInTheDocument();
  });

  it('error backend titik lokasi (lat/lng) mengarah ke Detail Pesanan dengan pesan tetap tampil', async () => {
    const user = userEvent.setup();
    fakeApi.bookingResponse = [
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Data yang dikirim belum valid.',
          details: [
            {
              field: 'location_lat',
              message: 'Pilih titik lokasi di peta (pin) untuk layanan di lokasi customer.',
            },
            {
              field: 'location_lng',
              message: 'Pilih titik lokasi di peta (pin) untuk layanan di lokasi customer.',
            },
          ],
        },
      },
      400,
    ];
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await fillAndSend(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Pilih titik lokasi di peta (pin)');
    await user.click(within(alert).getByRole('button', { name: 'Ubah detail pesanan' }));
    expect(await screen.findByRole('heading', { level: 2, name: /detail pesanan/i })).toBeVisible();
    expect(new URLSearchParams(router.state.location.search).get('langkah')).toBe('3');
    const addressGroup = screen.getByRole('radiogroup', { name: /pilih alamat/i });
    expect(addressGroup).toHaveAttribute('aria-invalid', 'true');
    expect(addressGroup).toHaveAccessibleDescription(/pilih titik lokasi di peta/i);
  });

  it('layanan di tempat penyedia (at_provider) tetap bisa lanjut tanpa titik peta', async () => {
    fakeApi.account.addresses = [
      {
        id: 'rumah',
        label: 'Rumah',
        address: 'Jl. Cigadung Raya No. 12, Bandung',
        detail: null,
        area: 'Bandung',
        lat: null,
        lng: null,
        is_primary: true,
      },
    ];
    const baseFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (input, init) => {
      const response = await baseFetch(input, init);
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/providers/rizki-maulana')) {
        const payload = await response.json();
        payload.data.services = payload.data.services.map((service) => ({
          ...service,
          service_mode: 'at_provider',
        }));
        return new Response(JSON.stringify(payload), {
          status: response.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return response;
    });
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await screen.findByRole('heading', { level: 2, name: /detail pesanan/i });
    expect(screen.queryByText('Belum ada titik peta')).not.toBeInTheDocument();

    await next(user);
    expect(await screen.findByRole('region', { name: 'Ringkasan pesanan' })).toBeVisible();
  });

  it('layanan di tempat penyedia tanpa alamat tersimpan tidak meminta alamat (#68)', async () => {
    fakeApi.account.addresses = [];
    const baseFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (input, init) => {
      const response = await baseFetch(input, init);
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/providers/rizki-maulana')) {
        const payload = await response.json();
        payload.data.services = payload.data.services.map((service) => ({
          ...service,
          service_mode: 'at_provider',
        }));
        return new Response(JSON.stringify(payload), {
          status: response.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return response;
    });
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await next(user);
    await user.click(await screen.findByRole('button', { name: '10.00 WIB' }));
    await next(user);
    await screen.findByRole('heading', { level: 2, name: /detail pesanan/i });
    const lokasi = screen.getByRole('region', { name: 'Lokasi Layanan' });
    expect(lokasi).toHaveTextContent(/anda datang ke lokasi penyedia/i);
    expect(
      within(lokasi).queryByRole('button', { name: /tambah alamat/i }),
    ).not.toBeInTheDocument();

    await next(user);
    const ringkasan = await screen.findByRole('region', { name: 'Ringkasan pesanan' });
    expect(ringkasan).toBeVisible();
    expect(
      screen.getByText(/datang ke lokasi penyedia/i, { selector: '.review-value' }),
    ).toBeVisible();
  });

  it('error validasi dari backend ditampilkan beserta tombol menuju langkah terkait', async () => {
    const user = userEvent.setup();
    fakeApi.bookingResponse = [
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Data yang dikirim belum valid.',
          details: [{ field: 'start_time', message: 'Jam yang dipilih sudah lewat.' }],
        },
      },
      400,
    ];
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await fillAndSend(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Pesanan belum terkirim');
    expect(alert).toHaveTextContent('Jam yang dipilih sudah lewat.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(within(alert).getByRole('button', { name: 'Ubah jadwal' }));
    expect(await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i })).toBeVisible();
    expect(new URLSearchParams(router.state.location.search).get('langkah')).toBe('2');
  });

  it('sesi server habis (401) → ke halaman Masuk lalu kembali ke langkah 4', async () => {
    const user = userEvent.setup();
    fakeApi.bookingResponse = [{ error: { code: 'UNAUTHORIZED', message: 'Sesi habis.' } }, 401];
    const { router } = renderAt('/pesan/rizki-maulana?tanggal=2026-10-21', customer);
    await loaded();
    await fillAndSend(user);

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toEqual({
      from: '/pesan/rizki-maulana?langkah=4',
    });
  });

  it('jam yang sudah terisi dinonaktifkan dengan label terisi dan membatasi durasi', async () => {
    fakeApi.bookedSlots['2026-10-21'] = [{ start_time: '10:00', end_time: '12:00' }];
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21&langkah=2', customer);

    expect(await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i })).toBeVisible();
    const booked10 = await screen.findByRole('button', { name: '10.00 WIB, terisi' });
    expect(booked10).toBeDisabled();
    expect(booked10).toHaveTextContent('Terisi');
    // Default durasi 2 jam → 09.00–11.00 bertumpuk dengan 10.00–12.00 sehingga 09.00 ikut terisi.
    expect(screen.getByRole('button', { name: '09.00 WIB, terisi' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '11.00 WIB, terisi' })).toBeDisabled();

    // Pilih 08.00 (durasi default 2 jam → 08.00–10.00 aman), tombol Tambah durasi nonaktif agar tidak menabrak 10.00.
    const slot08 = screen.getByRole('button', { name: '08.00 WIB' });
    expect(slot08).toBeEnabled();
    await user.click(slot08);
    expect(screen.getByRole('button', { name: 'Tambah durasi' })).toBeDisabled();
  });

  it('pilihan jam yang ternyata terisi dikosongkan dengan pesan status', async () => {
    fakeApi.bookedSlots['2026-10-20'] = [];
    fakeApi.bookedSlots['2026-10-21'] = [{ start_time: '10:00', end_time: '12:00' }];
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-20&langkah=2', customer);

    await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i });
    const slot10 = await screen.findByRole('button', { name: '10.00 WIB' });
    await user.click(slot10);
    expect(slot10).toHaveAttribute('aria-pressed', 'true');

    // Pindah ke tanggal yang jam 10.00-nya sudah terisi → pilihan dikosongkan & tampil pesan status.
    await user.click(screen.getByRole('button', { name: /rabu, 21 oktober 2026/i }));
    const conflict = await screen.findByText('Jam 10.00 baru saja terisi. Pilih jam lain.');
    expect(conflict).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: '10.00 WIB, terisi' })).toBeDisabled();
    expect(screen.getByText(/terpilih:/i)).toHaveTextContent('belum lengkap');
  });

  it('kalender memakai roving tabindex: satu tanggal tabIndex 0, panah memindahkan fokus tanpa memilih, Enter memilih', async () => {
    const user = userEvent.setup();
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21&langkah=2', customer);

    expect(await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i })).toBeVisible();
    const calendar = screen.getByRole('group', { name: /pilih tanggal/i });
    expect(calendar).toHaveAccessibleDescription(
      'Gunakan tombol panah untuk berpindah tanggal, Enter untuk memilih.',
    );

    const dayButtons = within(calendar).getAllByRole('button');
    const tabbable = dayButtons.filter((button) => button.tabIndex === 0);
    expect(tabbable).toHaveLength(1);
    expect(tabbable[0]).toHaveAccessibleName(/rabu, 21 oktober 2026/i);

    tabbable[0].focus();
    await user.keyboard('{ArrowRight}');

    const thu22 = within(calendar).getByRole('button', { name: /kamis, 22 oktober 2026/i });
    expect(thu22).toHaveFocus();
    expect(thu22).toHaveAttribute('aria-pressed', 'false');
    expect(tabbable[0]).toHaveAttribute('aria-pressed', 'true');
    expect(dayButtons.filter((button) => button.tabIndex === 0)).toEqual([thu22]);

    await user.keyboard('{Enter}');
    expect(thu22).toHaveAttribute('aria-pressed', 'true');
    expect(within(summary()).getByText('Kamis, 22 Oktober 2026')).toBeInTheDocument();

    // Lewati hari libur (Minggu, 25 Oktober 2026) saat menekan ArrowRight dari Sabtu, 24 Oktober.
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    const mon26 = within(calendar).getByRole('button', { name: /senin, 26 oktober 2026/i });
    expect(mon26).toHaveFocus();
    expect(mon26).toHaveAttribute('aria-pressed', 'false');
  });

  it('server tidak bisa dihubungi saat memuat profil → Coba Lagi', async () => {
    const user = userEvent.setup();
    fakeApi.offline = true;
    renderAt('/pesan/rizki-maulana', customer);
    expect(
      await screen.findByRole('heading', { level: 1, name: /belum bisa dimuat/i }),
    ).toBeVisible();
    fakeApi.offline = false;
    await user.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(await loaded()).toBeVisible();
  });

  it('bar langkah menampilkan total untuk pelanggan', async () => {
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21&langkah=2', customer);

    expect(await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i })).toBeVisible();
    const navSummary = document.querySelector('.step-nav__summary');
    expect(navSummary).not.toBeNull();
    expect(navSummary).toHaveTextContent('Total');
    expect(navSummary).toHaveTextContent(/Rp[\d.]+/);
  });

  it('tamu di langkah jadwal tidak mendapat ringkasan total', async () => {
    renderAt('/pesan/rizki-maulana?tanggal=2026-10-21&langkah=2');

    expect(await screen.findByRole('heading', { level: 2, name: /pilih jadwal/i })).toBeVisible();
    expect(document.querySelector('.step-nav__summary')).toBeNull();
  });
});
