import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AddProviderDialog from './AddProviderDialog';

afterEach(() => vi.restoreAllMocks());

const setup = () => {
  const onClose = vi.fn();
  render(<AddProviderDialog open onClose={onClose} onCreate={vi.fn()} />);
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Tambah Akun Mitra Penyedia' }) };
};

describe('AddProviderDialog — data isian tidak hilang tanpa sengaja', () => {
  it('klik di latar (luar kotak) tidak menutup dialog', async () => {
    const user = userEvent.setup();
    const { onClose, dialog } = setup();
    await user.type(screen.getByLabelText(/nama lengkap/i), 'Agus');
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/nama lengkap/i)).toHaveValue('Agus');
  });

  it('Batal pada form yang sudah diisi meminta konfirmasi dulu', async () => {
    const user = userEvent.setup();
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const { onClose } = setup();
    await user.type(screen.getByLabelText(/nama lengkap/i), 'Agus');

    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(confirm).toHaveBeenCalledWith('Buang data yang sudah diisi?');
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Tutup dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('form kosong langsung tertutup tanpa konfirmasi', async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, 'confirm');
    const { onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
