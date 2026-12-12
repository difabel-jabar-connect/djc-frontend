import { screen, within } from '@testing-library/react';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { renderAt } from '@/test/renderWithRouter';

const customer = { user: DEMO_ACCOUNTS.customer };

describe('MobileTabBar', () => {
  it('tamu melihat Beranda, Cari, Tentang dan Beranda aktif di /', () => {
    renderAt('/');

    const nav = within(screen.getByRole('navigation', { name: 'Menu bawah' }));
    const links = nav.getAllByRole('link');
    expect(links).toHaveLength(3);
    expect(links.map((link) => link.textContent)).toEqual(['Beranda', 'Cari', 'Tentang']);
    expect(nav.getByRole('link', { name: 'Beranda' })).toHaveAttribute('aria-current', 'page');
  });

  it('pelanggan mendapat tab Pesanan', () => {
    renderAt('/', customer);

    const nav = within(screen.getByRole('navigation', { name: 'Menu bawah' }));
    const links = nav.getAllByRole('link');
    expect(links).toHaveLength(4);
    expect(links.map((link) => link.textContent)).toEqual([
      'Beranda',
      'Cari',
      'Pesanan',
      'Tentang',
    ]);
    expect(nav.getByRole('link', { name: 'Pesanan' })).toHaveAttribute('href', '/bookings');
  });

  it('Cari aktif di profil penyedia', async () => {
    renderAt('/provider/rizki-maulana');

    expect(await screen.findByRole('heading', { level: 1, name: 'Rizki Maulana' })).toBeVisible();
    const nav = within(screen.getByRole('navigation', { name: 'Menu bawah' }));
    expect(nav.getByRole('link', { name: 'Cari' })).toHaveAttribute('aria-current', 'page');
  });

  it('disembunyikan di alur pesan, pembayaran, dan chat', async () => {
    let view = renderAt('/pesan/rizki-maulana', customer);
    expect(await screen.findByRole('heading', { level: 1, name: 'Pesan Layanan' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Menu bawah' })).toBeNull();
    view.unmount();

    view = renderAt('/bookings/BK-0011/pembayaran', customer);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pembayaran berhasil' }),
    ).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Menu bawah' })).toBeNull();
    view.unmount();

    view = renderAt('/bookings/BK-0011/chat', customer);
    expect(await screen.findByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Menu bawah' })).toBeNull();
    view.unmount();
  });
});
