import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS } from '@/features/auth/session';
import { renderAt } from '@/test/renderWithRouter';

describe('Akun penyedia hanya memakai dasbor', () => {
  it.each(['/', '/services', '/map', '/pesan/deni-setiawan'])(
    '%s dialihkan ke dasbor penyedia',
    async (path) => {
      const { router } = renderAt(path, { user: DEMO_ACCOUNTS.provider });
      expect(router.state.location.pathname).toBe('/dashboard/provider');
    },
  );

  it('menu utama penyedia tidak berisi Beranda/Cari Layanan', () => {
    renderAt('/tentang', { user: DEMO_ACCOUNTS.provider });
    const nav = screen.getByRole('navigation', { name: /utama/i });
    expect(nav).not.toHaveTextContent(/cari layanan/i);
    expect(nav).not.toHaveTextContent(/beranda/i);
    expect(nav).toHaveTextContent(/dasbor penyedia/i);
  });

  it('pelanggan tetap bisa membuka Beranda dan Cari Layanan', () => {
    const { router } = renderAt('/services', { user: DEMO_ACCOUNTS.customer });
    expect(router.state.location.pathname).toBe('/services');
  });
});
