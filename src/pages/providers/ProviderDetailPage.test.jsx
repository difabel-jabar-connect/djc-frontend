import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { renderAt } from '@/test/renderWithRouter';
import { fakeApi } from '@/test/fakeApi';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 19, 9)); // Senin, 19 Oktober 2026
});

afterEach(() => vi.useRealTimers());

const providerName = (name) => screen.findByRole('heading', { level: 1, name });

describe('Halaman Profil Penyedia', () => {
  it('memuat profil dari GET /providers/:id: identitas, ringkasan, dan paket layanan', async () => {
    renderAt('/provider/siti-nurjanah');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Memuat profil');

    expect(await providerName('Siti Nurjanah')).toBeInTheDocument();
    expect(fakeApi.calls.some((call) => call.path === '/providers/siti-nurjanah')).toBe(true);
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Jahit');
    const summary = screen.getByRole('complementary', { name: /ringkasan profil/i });
    expect(within(summary).getByText('Depok')).toBeInTheDocument();
    expect(within(summary).getByText('Rp30.000')).toBeInTheDocument();
    expect(summary).not.toHaveTextContent(/langsung ke penyedia/i);
    expect(summary).toHaveTextContent(/bayar lewat platform/i);
    expect(screen.getByRole('link', { name: 'Hubungi Pengelola' })).toHaveAttribute(
      'href',
      '/tentang#kontak',
    );
    expect(
      screen.getByText('Chat dengan penyedia tersedia setelah pesanan dibayar.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Jam yang sudah dipesan orang lain tidak ditawarkan saat memesan.'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /pilih layanan/i })).toHaveLength(3);
    const nav = screen.getByRole('navigation', { name: /navigasi utama/i });
    expect(within(nav).getByRole('link', { name: 'Cari Layanan' })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('memilih hari jadwal meneruskan tanggal ke pemesanan; hari libur nonaktif', async () => {
    const user = userEvent.setup();
    renderAt('/provider/siti-nurjanah');
    await providerName('Siti Nurjanah');
    const days = screen.getByRole('group', { name: /pilih hari layanan/i });
    expect(
      within(days).getByRole('button', { name: /min 25 okt libur ?, tidak tersedia/i }),
    ).toBeDisabled();

    await user.click(within(days).getByRole('button', { name: /rab/i }));
    expect(within(days).getByRole('button', { name: /rab/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('link', { name: /pesan sekarang/i })).toHaveAttribute(
      'href',
      '/pesan/siti-nurjanah?tanggal=2026-10-21',
    );
    expect(screen.getByRole('link', { name: 'Pilih layanan Permak Pakaian' })).toHaveAttribute(
      'href',
      '/pesan/siti-nurjanah?paket=siti-nurjanah--permak&tanggal=2026-10-21',
    );
  });

  it('ulasan publik belum tersedia di API → pesan pengganti', async () => {
    renderAt('/provider/fahri-hidayat');
    await providerName('Fahri Hidayat');
    expect(await screen.findByText(/belum ada ulasan untuk penyedia ini/i)).toBeInTheDocument();
  });

  it('ulasan publik dari GET /providers/:id/reviews tampil bertahap dengan nama depan + inisial', async () => {
    const user = userEvent.setup();
    fakeApi.providerReviews['siti-nurjanah'] = Array.from({ length: 7 }, (_, i) => ({
      id: `r-${i + 1}`,
      rating: 5,
      comment: `Jahitannya rapi nomor ${i + 1}.`,
      reviewer_name: 'Citra P.',
      service_title: 'Permak celana',
      created_at: '2026-10-15T08:00:00.000Z',
    }));
    renderAt('/provider/siti-nurjanah');
    await providerName('Siti Nurjanah');

    const section = within(screen.getByRole('region', { name: 'Ulasan Pelanggan' }));
    expect(await section.findByText('Jahitannya rapi nomor 1.')).toBeInTheDocument();
    expect(section.getAllByText('Citra P.')).toHaveLength(6);
    expect(section.getAllByText(/15 Oktober 2026/)).toHaveLength(6);
    expect(section.getByText('6 dari 7 ulasan')).toBeInTheDocument();

    await user.click(section.getByRole('button', { name: 'Muat lebih banyak ulasan' }));
    expect(await section.findByText('Jahitannya rapi nomor 7.')).toBeInTheDocument();
    expect(section.queryByRole('button', { name: /muat lebih banyak/i })).not.toBeInTheDocument();
    expect(section.queryByText(/belum ada ulasan/i)).not.toBeInTheDocument();
  });

  it('ulasan gagal dimuat → profil tetap tampil dan bisa dicoba lagi', async () => {
    const user = userEvent.setup();
    const { fakeFetch } = await import('@/test/fakeApi');
    let fail = true;
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) =>
        fail && String(input).includes('/reviews')
          ? Promise.reject(new TypeError('Failed to fetch'))
          : fakeFetch(input, init),
      ),
    );
    renderAt('/provider/siti-nurjanah');
    await providerName('Siti Nurjanah');
    const section = within(screen.getByRole('region', { name: 'Ulasan Pelanggan' }));
    expect(await section.findByText('Ulasan belum bisa dimuat.')).toBeInTheDocument();

    fail = false;
    await user.click(section.getByRole('button', { name: 'Coba lagi' }));
    expect(await section.findByText(/belum ada ulasan untuk penyedia ini/i)).toBeInTheDocument();
  });

  it('id tidak dikenal (404) → halaman penyedia tidak ditemukan', async () => {
    renderAt('/provider/tidak-ada');
    expect(await providerName('Penyedia tidak ditemukan')).toBeInTheDocument();
  });

  it('server tidak bisa dihubungi → pesan gagal dan Coba Lagi memuat ulang', async () => {
    const user = userEvent.setup();
    fakeApi.offline = true;
    renderAt('/provider/siti-nurjanah');
    expect(await providerName('Profil penyedia belum bisa dimuat')).toBeInTheDocument();

    fakeApi.offline = false;
    await user.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(await providerName('Siti Nurjanah')).toBeInTheDocument();
  });

  it('menampilkan foto profil dan daftar portofolio publik jika tersedia dari API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            data: {
              id: 'p-ucup',
              display_name: 'ucup',
              photo_url: 'https://res.cloudinary.test/ucup.webp',
              photo_alt: 'Foto ucup di bengkel',
              bio: 'Siap melayani kebersihan.',
              communication_prefs: ['chat', 'bisindo'],
              city: 'Kota Bandung',
              district: 'Bojong',
              public_lat: -6.92,
              public_lng: 107.62,
              service_radius_km: 10,
              rating_avg: 0,
              rating_count: 0,
              skills: [{ name: 'Kebersihan rumah', slug: 'kebersihan' }],
              services: [
                {
                  id: 'svc-ucup',
                  title: 'Bersihin Rumah',
                  category: { name: 'Kebersihan', slug: 'kebersihan' },
                  pricing_type: 'fixed',
                  price_amount: 250000,
                  min_hours: null,
                  duration_estimate_min: null,
                  service_mode: 'at_customer',
                },
              ],
              availability: [{ day_of_week: 1, start_time: '08:00', end_time: '17:00' }],
              portfolio: [
                {
                  id: 'pf-1',
                  title: 'Bersih Rumah Rapi',
                  description:
                    'Pembersihan menyeluruh ruang tamu, dapur, dan kamar mandi dalam 3 jam.',
                  item_type: 'work_result',
                  image_url: 'https://res.cloudinary.test/pf-ucup.webp',
                  image_alt: 'Ruang tamu bersih setelah dikerjakan',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    try {
      const user = userEvent.setup();
      renderAt('/provider/p-ucup');
      expect(await providerName('ucup')).toBeInTheDocument();
      expect(screen.getByRole('img', { name: 'Foto ucup di bengkel' })).toHaveAttribute(
        'src',
        'https://res.cloudinary.test/ucup.webp',
      );
      const summary = within(screen.getByRole('complementary', { name: /ringkasan profil/i }));
      expect(summary.getByText('Kebersihan rumah')).toBeInTheDocument();
      expect(summary.getByText('Chat aplikasi, Bahasa Isyarat (BISINDO)')).toBeInTheDocument();
      expect(screen.getByText('Belum ada ulasan')).toBeInTheDocument();
      const statsSection = within(screen.getByRole('region', { name: 'Statistik layanan' }));
      expect(statsSection.getByText('Belum ada')).toBeInTheDocument();
      expect(statsSection.getByText('Ulasan pelanggan')).toBeInTheDocument();
      const portfolioSection = within(screen.getByRole('region', { name: /portofolio karya/i }));
      expect(portfolioSection.getByText('Bersih Rumah Rapi')).toBeVisible();
      expect(portfolioSection.getByText(/pembersihan menyeluruh ruang tamu, dapur/i)).toBeVisible();
      expect(
        portfolioSection.getByRole('img', { name: 'Ruang tamu bersih setelah dikerjakan' }),
      ).toHaveAttribute('src', 'https://res.cloudinary.test/pf-ucup.webp');

      await user.click(
        portfolioSection.getByRole('button', { name: 'Lihat detail karya Bersih Rumah Rapi' }),
      );
      const dialog = screen.getByRole('dialog', { name: 'Bersih Rumah Rapi' });
      expect(within(dialog).getByText('Hasil Kerja')).toBeVisible();
      expect(
        within(dialog).getByText(
          'Pembersihan menyeluruh ruang tamu, dapur, dan kamar mandi dalam 3 jam.',
        ),
      ).toBeVisible();
      await user.click(within(dialog).getByRole('button', { name: 'Tutup' }));
      expect(screen.queryByRole('dialog', { name: 'Bersih Rumah Rapi' })).not.toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('akun penyedia melihat pratinjau profil tanpa tombol pesan', async () => {
    const { DEMO_ACCOUNTS } = await import('@/features/auth/session');
    renderAt('/provider/siti-nurjanah', { user: DEMO_ACCOUNTS.provider });
    expect(await providerName('Siti Nurjanah')).toBeInTheDocument();
    expect(screen.getByText(/akun penyedia tidak dapat memesan jasa/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /pesan sekarang/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /pilih layanan/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kembali ke Dasbor' })).toHaveAttribute(
      'href',
      '/dashboard/provider',
    );
  });

  it('area layanan memakai peta asli (OSM) dengan radius jangkauan dari titik publik', async () => {
    renderAt('/provider/siti-nurjanah');
    expect(await providerName('Siti Nurjanah')).toBeInTheDocument();
    const map = await screen.findByRole('region', { name: /peta area layanan siti nurjanah/i });
    expect(map).toHaveAccessibleName(/radius jangkauan 5 km.*bukan alamat asli/i);
    expect(map.querySelector('.leaflet-tile-pane')).not.toBeNull();
    expect(screen.getByText(/titik pusat dibulatkan sekitar 1 km/i)).toBeInTheDocument();
  });

  it('menampilkan foto sampul dan gambar layanan unggahan penyedia beserta alt text', async () => {
    const { fakeFetch } = await import('@/test/fakeApi');
    const realFetch = fakeFetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input, init) => {
        const res = await realFetch(input, init);
        if (!String(input).includes('/providers/siti-nurjanah')) return res;
        const body = await res.json();
        body.data.cover_url = 'https://res.cloudinary.test/cover.webp';
        body.data.cover_alt = 'Ruang jahit Siti dengan mesin jahit';
        body.data.services[0].image_url = 'https://res.cloudinary.test/svc.webp';
        body.data.services[0].image_alt = 'Celana permak rapi';
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
    renderAt('/provider/siti-nurjanah');
    expect(await providerName('Siti Nurjanah')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Ruang jahit Siti dengan mesin jahit' }),
    ).toHaveAttribute('src', 'https://res.cloudinary.test/cover.webp');
    expect(screen.getByRole('img', { name: 'Celana permak rapi' })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
