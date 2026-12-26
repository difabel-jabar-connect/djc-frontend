import { useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import L from 'leaflet';
import { MemoryRouter } from 'react-router';
import jahitIcon from '@/assets/icons/cat-jahit.svg';
import locationIcon from '@/assets/icons/location.svg';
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

describe('ProviderMap: pin tanpa harga', () => {
  it('pin penyedia berisi ikon kategori dan tidak menampilkan harga', () => {
    render(<Harness />);
    const pin = screen.getByRole('button', { name: /siti nurjanah, jahit/i });
    expect(pin).not.toHaveTextContent(/Rp/);
    expect(pin.querySelector('img.pm-pin__icon')).toHaveAttribute('src', jahitIcon);
    expect(pin).toHaveAccessibleName(/mulai Rp\s?30\.000/i);
  });

  it('kategori tanpa ikon memakai ikon lokasi umum', () => {
    render(<Harness providers={[{ ...PROVIDER, categorySlug: 'lainnya', category: 'Lainnya' }]} />);
    const pin = screen.getByRole('button', { name: /siti nurjanah/i });
    expect(pin.querySelector('img.pm-pin__icon')).toHaveAttribute('src', locationIcon);
  });

  it('penyedia bertumpuk tampil sebagai lingkaran jumlah tanpa harga', () => {
    render(
      <Harness
        providers={[
          PROVIDER,
          { ...PROVIDER, id: 'p-2', name: 'Rina Marlina', initials: 'RM', priceFrom: 50000 },
        ]}
      />,
    );
    const cluster = document.querySelector('.pm-cluster');
    expect(cluster).toHaveTextContent('2');
    expect(cluster).not.toHaveTextContent(/Rp/);
    expect(screen.getByRole('button', { name: /^2 penyedia di area ini/i })).toHaveAttribute(
      'title',
      '2 penyedia di area ini',
    );
  });

  it('kartu terpilih memakai foto penyedia bila ada dan menampilkan Belum ada ulasan bila ulasan 0', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        providers={[
          {
            ...PROVIDER,
            photoUrl: 'https://res.cloudinary.test/siti.webp',
            rating: 0,
            reviewCount: 0,
          },
        ]}
      />,
    );
    const pin = screen.getByRole('button', { name: /siti nurjanah, jahit/i });
    pin.focus();
    await user.keyboard('{Enter}');

    const card = screen.getByRole('dialog', { name: 'Penyedia Siti Nurjanah' });
    const img = card.querySelector('img.pm-card__avatar-img');
    expect(img).toHaveAttribute('src', 'https://res.cloudinary.test/siti.webp');
    expect(within(card).getByText('Belum ada ulasan')).toBeInTheDocument();
    expect(card).not.toHaveTextContent(/0,0|\(0\)/);
  });
});
