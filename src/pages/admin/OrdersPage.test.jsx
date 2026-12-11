import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { renderAt as baseRenderAt } from '@/test/renderWithRouter';

const renderAt = (path, opts) => baseRenderAt(path, { user: DEMO_ACCOUNTS.admin, ...opts });

const table = () => within(screen.getByRole('table', { name: /daftar pesanan/i }));

describe('Monitoring Pesanan', () => {
  it('mode demo: ringkasan 7 status baru, terbaru di atas, dan paginasi', async () => {
    const user = userEvent.setup();
    renderAt('/admin/pesanan');
    expect(screen.getByText(/admin hanya dapat memantau/i)).toBeInTheDocument();
    const summary = within(screen.getByRole('list', { name: /ringkasan status pesanan/i }));
    expect(summary.getByText('Menunggu pembayaran').closest('li')).toHaveTextContent('2');
    expect(summary.getByText('Dibayar, menunggu jadwal').closest('li')).toHaveTextContent('1');
    expect(summary.getByText('Pembayaran kedaluwarsa').closest('li')).toHaveTextContent('1');
    expect(summary.getByText('Dana dikembalikan').closest('li')).toHaveTextContent('1');
    expect(table().getAllByRole('row')[1]).toHaveTextContent('BK-0013');
    expect(screen.getByText('Menampilkan 1–10 dari 14 pesanan')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Halaman 2, terakhir' }));
    expect(table().getByText('BK-0004')).toBeInTheDocument();
  });

  it('?status=menunggu_bayar memfilter dan drawer menampilkan biaya/komisi/bersih serta riwayat', async () => {
    const user = userEvent.setup();
    renderAt('/admin/pesanan?status=menunggu_bayar');
    expect(table().getAllByRole('row')).toHaveLength(3);
    await user.click(table().getByRole('button', { name: 'Detail pesanan BK-0012' }));
    const drawer = within(screen.getByRole('dialog', { name: 'BK-0012' }));
    expect(drawer.getByText('Selasa, 27 Oktober 2026 · 09.00–11.00 WIB')).toBeInTheDocument();
    expect(drawer.getByText('Total')).toBeInTheDocument();
    expect(drawer.getByText('Rp100.000')).toBeInTheDocument();
    expect(drawer.getByText('Komisi platform (10%)')).toBeInTheDocument();
    expect(drawer.getByText('Rp10.000')).toBeInTheDocument();
    expect(drawer.getByText('Diteruskan ke penyedia')).toBeInTheDocument();
    expect(drawer.getByText('Rp90.000')).toBeInTheDocument();
    expect(drawer.getByText(/belum dibayar · batas .*wib/i)).toBeInTheDocument();
    expect(drawer.queryByText(/langsung ke penyedia/i)).not.toBeInTheDocument();
    const history = within(drawer.getByRole('list')).getAllByRole('listitem');
    expect(history[0]).toHaveTextContent(/pesanan dibuat · menunggu pembayaran.*budi santoso/i);
  });

  it('pencarian kode pesanan menampilkan status baru dan tombol refund nonaktif di mode demo', async () => {
    const user = userEvent.setup();
    renderAt('/admin/pesanan');
    await user.type(screen.getByRole('searchbox'), 'bk-0007');
    expect(table().getAllByRole('row')).toHaveLength(2);
    expect(table().getByText('Dana dikembalikan')).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'bk-0009');
    await user.click(table().getByRole('button', { name: 'Detail pesanan BK-0009' }));
    const drawer = within(screen.getByRole('dialog', { name: 'BK-0009' }));
    expect(drawer.getByRole('button', { name: /refund sengketa/i })).toBeDisabled();
    expect(drawer.getByText(/hanya tersedia saat terhubung ke server/i)).toBeInTheDocument();
  });
});
