import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import RejectedVerificationBanner from './RejectedVerificationBanner';

describe('RejectedVerificationBanner', () => {
  it('menampilkan alasan penolakan dan arahan ke Profil Saya', () => {
    render(<RejectedVerificationBanner note="Titik lokasi belum dipilih." onResubmit={vi.fn()} />);
    expect(screen.getByText('Alasan: Titik lokasi belum dipilih.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profil Saya' })).toHaveAttribute('href', '#profil');
  });

  it('memanggil pengajuan ulang saat tombol ditekan', async () => {
    const onResubmit = vi.fn().mockResolvedValue(undefined);
    render(<RejectedVerificationBanner note={null} onResubmit={onResubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ajukan Verifikasi Ulang' }));
    expect(onResubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('menampilkan pesan dari server bila data belum lengkap', async () => {
    const onResubmit = vi.fn().mockRejectedValue(
      new ApiError('Lengkapi titik lokasi peta sebelum mengajukan verifikasi ulang.', {
        status: 400,
      }),
    );
    render(<RejectedVerificationBanner note={null} onResubmit={onResubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ajukan Verifikasi Ulang' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Lengkapi titik lokasi peta sebelum mengajukan verifikasi ulang.',
    );
  });
});
