import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Dialog from './Dialog';

const renderDialog = (props = {}) => {
  const onClose = vi.fn();
  render(
    <Dialog open onClose={onClose} labelledBy="t" {...props}>
      <h2 id="t">Judul</h2>
      <input aria-label="Isian" />
    </Dialog>,
  );
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Judul' }) };
};

describe('Dialog — klik latar', () => {
  it('menutup bila tekan dan lepas sama-sama di latar', () => {
    const { onClose, dialog } = renderDialog();
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('tidak menutup bila seret pilihan teks dari dalam kotak lalu dilepas di latar', () => {
    const { onClose, dialog } = renderDialog();
    fireEvent.mouseDown(screen.getByLabelText('Isian'));
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closeOnBackdrop={false} mengabaikan klik latar', () => {
    const { onClose, dialog } = renderDialog({ closeOnBackdrop: false });
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
  });
});
