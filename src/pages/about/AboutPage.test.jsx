import { screen, within } from '@testing-library/react';
import { fakeApi } from '@/test/fakeApi';
import { renderAt } from '@/test/renderWithRouter';

describe('Halaman Tentang', () => {
  it('menampilkan seluruh bagian sesuai desain', () => {
    renderAt('/tentang');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Tentang Difabel Jabar Connect',
    );
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(
      expect.arrayContaining([
        'Keterampilan ada, akses belum',
        'Tujuan kami',
        'Satu Alur dari Cari hingga Ulasan',
        'Lokasi adalah Inti Platform',
        'Dibuat bersama difabel',
        'Bekerja Sama dengan',
        'Jawa Barat yang lebih inklusif',
      ]),
    );
    expect(
      within(
        screen.getByRole('list', { name: /sebelumnya, masyarakat sulit menemukan/i }),
      ).getAllByRole('listitem'),
    ).toHaveLength(7);
  });

  it('alur 6 langkah & status pesanan memakai teks, bukan hanya warna', () => {
    renderAt('/tentang');
    const flow = within(screen.getByRole('list', { name: 'Alur penggunaan' }));
    expect(flow.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Langkah 1: Cari',
      'Langkah 2: Pilih Penyedia',
      'Langkah 3: Lihat Lokasi',
      'Langkah 4: Pesan',
      'Langkah 5: Layanan Berjalan',
      'Langkah 6: Beri Ulasan',
    ]);
    expect(screen.getByRole('list', { name: 'Status pesanan' })).toHaveTextContent(
      'Status: Menunggu pembayaranStatus: Dibayar, menunggu jadwalStatus: Sedang dikerjakanStatus: Selesai',
    );
    expect(screen.queryByText(/langsung kepada penyedia/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Pembayaran lewat platform yang aman. Dana diteruskan ke penyedia setelah layanan selesai.',
      ),
    ).toBeInTheDocument();
  });

  it('tautan ke Cari Layanan, profil penyedia nyata di peta (bukan Deni Setiawan), dan kontak', async () => {
    renderAt('/tentang');
    const cta = screen.getAllByRole('link', { name: 'Cari Layanan' });
    expect(cta.every((link) => link.getAttribute('href') === '/services')).toBe(true);
    expect(await screen.findByRole('link', { name: 'Lihat detail Lina Kurnia' })).toHaveAttribute(
      'href',
      '/provider/lina-kurnia',
    );
    expect(screen.queryByText(/deni setiawan/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /hubungi kami/i })).toHaveAttribute('href', '#kontak');
    expect(document.getElementById('kontak')).toHaveTextContent('UPTD PPSGHD Jawa Barat');
    expect(document.getElementById('kontak')).toHaveTextContent('bantuan@difabeljabar.id');
    expect(document.getElementById('kontak')).toHaveTextContent('+62 811-2233-4455');
    expect(document.getElementById('kontak')).toHaveTextContent('Jl. Pagarsih No. 8');
    expect(document.getElementById('kontak')).toHaveTextContent(
      'Cara Menjadi Mitra Penyedia Layanan',
    );
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.getByRole('heading', { name: /tentang difabel jabar connect/i })).toBeVisible();
    expect(footer.getByRole('heading', { name: 'Kontak' })).toBeVisible();
    expect(footer.getByRole('link', { name: 'bantuan@difabeljabar.id' })).toHaveAttribute(
      'href',
      'mailto:bantuan@difabeljabar.id',
    );
    expect(footer.getByRole('link', { name: '+62 811-2233-4455' })).toHaveAttribute(
      'href',
      'tel:+6281122334455',
    );
    expect(footer.getByText(/Jl\. Pagarsih No\. 8/)).toBeVisible();
  });

  it('tidak menampilkan popup penyedia contoh bila daftar penyedia kosong', async () => {
    fakeApi.services = [];
    renderAt('/tentang');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Tentang Difabel Jabar Connect',
    );
    expect(screen.queryByRole('link', { name: /lihat detail/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/deni setiawan/i)).not.toBeInTheDocument();
  });

  it('peta 3D hero menampilkan titik lokasi yang sama dengan Beranda', () => {
    renderAt('/tentang');
    const labels = [...document.querySelectorAll('.about-hero__visual .topo__label')].map(
      (label) => label.textContent,
    );
    expect(labels).toEqual(['Purwakarta', 'Bandung', 'Indramayu', 'Cirebon', 'Tasikmalaya']);
  });

  it('header menandai menu Tentang sebagai halaman aktif', () => {
    renderAt('/tentang');
    const nav = within(screen.getByRole('navigation', { name: /navigasi utama/i }));
    expect(nav.getByRole('link', { name: 'Tentang' })).toHaveAttribute('aria-current', 'page');
  });
});
