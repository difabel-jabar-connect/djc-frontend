import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProviderServicesPanel from './ProviderServicesPanel';

const categories = [{ id: 'cat-1', name: 'Pendampingan' }];

describe('ProviderServicesPanel — field harga', () => {
  it('menampilkan titik ribuan saat mengetik dan mengirim angka biasa', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <ProviderServicesPanel
        services={[]}
        categories={categories}
        availability={[]}
        onSave={onSave}
        onToggleActive={vi.fn()}
        onToggleAll={vi.fn()}
      />,
    );

    await user.click(screen.getAllByRole('button', { name: /tambah layanan/i })[0]);
    await user.type(screen.getByLabelText(/judul layanan/i), 'Pendampingan belanja');
    const price = screen.getByLabelText(/harga \(rp\)/i);
    await user.type(price, '1500000');
    expect(price).toHaveValue('1.500.000');

    await user.click(screen.getByRole('button', { name: /simpan/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ price_amount: 1500000 }),
      null,
      null,
    );
  });
});
