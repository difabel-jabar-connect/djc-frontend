import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import AddressDialog from './AddressDialog';

const SEARCH_RESULTS = [
  {
    place_id: 101,
    display_name: 'Alun-Alun Cimahi, Cimahi Tengah, Kota Cimahi',
    lat: '-6.8722',
    lon: '107.5425',
  },
];

const REVERSE_RESULT = {
  display_name: 'Jl. Gandawijaya, Cimahi Tengah, Kota Cimahi, 40525',
  address: {
    road: 'Jl. Gandawijaya',
    suburb: 'Cimahi Tengah',
    city: 'Kota Cimahi',
    postcode: '40525',
  },
};

function stubNominatim() {
  const baseFetch = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('nominatim.openstreetmap.org/search')) {
        return new Response(JSON.stringify(SEARCH_RESULTS), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('nominatim.openstreetmap.org/reverse')) {
        return new Response(JSON.stringify(REVERSE_RESULT), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return baseFetch(input, init);
    }),
  );
}

describe('AddressDialog (aksesibilitas keyboard)', () => {
  it('memilih hasil pencarian memfokuskan input pencarian, menampilkan status, lalu hilang saat mengetik lagi', async () => {
    stubNominatim();
    const user = userEvent.setup();
    render(<AddressDialog open onSave={vi.fn()} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Tambah Alamat' });
    const searchInput = within(dialog).getByLabelText(/cari jalan, gedung, atau daerah/i);

    await user.type(searchInput, 'Cimahi');
    await user.click(within(dialog).getByRole('button', { name: 'Cari' }));

    const list = await within(dialog).findByRole('list', { name: 'Hasil pencarian lokasi' });
    await user.click(within(list).getByRole('button', { name: /alun-alun cimahi/i }));

    expect(
      within(dialog).queryByRole('list', { name: 'Hasil pencarian lokasi' }),
    ).not.toBeInTheDocument();
    expect(searchInput).toHaveFocus();
    const status = within(dialog).getByText(
      'Titik dipindah ke Alun-Alun Cimahi, Cimahi Tengah, Kota Cimahi.',
    );
    expect(status).toHaveAttribute('role', 'status');

    await user.type(searchInput, ' baru');
    expect(
      within(dialog).queryByText('Titik dipindah ke Alun-Alun Cimahi, Cimahi Tengah, Kota Cimahi.'),
    ).not.toBeInTheDocument();
  });

  it('setelah terisi otomatis, fokus ke textarea lewat Tab lalu mengetik menggantikan isi (bukan tersambung)', async () => {
    stubNominatim();
    const user = userEvent.setup();
    render(<AddressDialog open onSave={vi.fn()} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Tambah Alamat' });
    const geoStatus = await within(dialog).findByText(
      'Alamat lengkap terisi otomatis dari titik peta. Periksa dan ubah bila perlu.',
      {},
      { timeout: 2000 },
    );
    expect(geoStatus).toHaveAttribute('role', 'status');

    const textarea = within(dialog).getByLabelText(/alamat lengkap/i);
    expect(textarea).toHaveValue('Jl. Gandawijaya, Cimahi Tengah, Kota Cimahi, 40525');

    // Pindah fokus ke textarea lewat keyboard (Tab dari radio label sebelumnya).
    within(dialog).getByRole('radio', { name: 'Rumah' }).focus();
    await user.tab();
    expect(textarea).toHaveFocus();

    await user.keyboard('Jl. Kebon Kopi No. 12, Cimahi');
    expect(textarea).toHaveValue('Jl. Kebon Kopi No. 12, Cimahi');
  });

  it('klik mouse pada textarea yang terisi otomatis tidak memilih seluruh teks', async () => {
    stubNominatim();
    const user = userEvent.setup();
    render(<AddressDialog open onSave={vi.fn()} onClose={vi.fn()} />);

    const dialog = screen.getByRole('dialog', { name: 'Tambah Alamat' });
    await within(dialog).findByText(
      'Alamat lengkap terisi otomatis dari titik peta. Periksa dan ubah bila perlu.',
      {},
      { timeout: 2000 },
    );

    const textarea = within(dialog).getByLabelText(/alamat lengkap/i);
    await user.click(textarea);
    expect(textarea).toHaveFocus();
    expect(textarea.selectionStart).toBe(textarea.selectionEnd);
  });
});
