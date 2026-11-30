import { useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import L from 'leaflet';
import { MemoryRouter } from 'react-router';
import ProviderMap from './ProviderMap';

const PROVIDER = {
  id: 'p-1',
  name: 'Siti Nurjanah',
  initials: 'SN',
  avatarColor: '#0b3c6e',
  categorySlug: 'jahit',
  category: 'Jahit',
  city: 'Bandung',
  address: 'Coblong, Bandung',
  rating: 4.8,
  reviewCount: 12,
  priceFrom: 30000,
  priceUnit: null,
  lat: -6.9,
  lng: 107.6,
};

function Harness({ providers = [PROVIDER] }) {
  const [selectedId, setSelectedId] = useState(null);
  return (
    <MemoryRouter>
      <ProviderMap providers={providers} selectedId={selectedId} onSelect={setSelectedId} />
    </MemoryRouter>
  );
}

describe('ProviderMap: keyboard & fallback (QA-03)', () => {
  it.each(['{Enter}', ' '])(
    'tombol "%s" pada pin membuka kartu dan memindahkan fokus',
    async (key) => {
      const user = userEvent.setup();
      render(<Harness />);
      const pin = screen.getByRole('button', { name: /siti nurjanah, jahit/i });
      pin.focus();
      await user.keyboard(key);

      const card = screen.getByRole('dialog', { name: 'Penyedia Siti Nurjanah' });
      expect(card).toHaveFocus();
      expect(within(card).getByRole('link', { name: 'Lihat Profil' })).toBeInTheDocument();

      // Escape menutup kartu dan fokus kembali ke pin.
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /siti nurjanah, jahit/i })).toHaveFocus();
    },
  );

  it('tile gagal dimuat → pesan fallback; pin tetap ada; pesan hilang saat tile kembali', () => {
    const layers = [];
    const original = L.tileLayer;
    vi.spyOn(L, 'tileLayer').mockImplementation((...args) => {
      const layer = original(...args);
      layers.push(layer);
      return layer;
    });
    render(<Harness />);
    expect(screen.queryByText(/gambar peta belum bisa dimuat/i)).not.toBeInTheDocument();

    act(() => layers[0].fire('tileerror'));
    expect(screen.getByRole('status')).toHaveTextContent(/pin penyedia tetap bisa dipakai/i);
    expect(screen.getByRole('button', { name: /siti nurjanah, jahit/i })).toBeInTheDocument();

    act(() => layers[0].fire('tileload'));
    expect(screen.queryByText(/gambar peta belum bisa dimuat/i)).not.toBeInTheDocument();
  });
});
