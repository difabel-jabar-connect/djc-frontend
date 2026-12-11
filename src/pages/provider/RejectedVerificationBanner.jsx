import { useId, useState } from 'react';
import { apiErrorMessage } from '@/lib/api/client';

/**
 * Banner untuk penyedia yang verifikasinya ditolak: menampilkan alasan dari admin dan tombol
 * untuk mengajukan verifikasi ulang setelah data diperbaiki.
 */
export default function RejectedVerificationBanner({ note, onResubmit }) {
  const titleId = useId();
  const [state, setState] = useState({ status: 'idle', message: '' });
  const busy = state.status === 'loading';

  const handleResubmit = async () => {
    setState({ status: 'loading', message: '' });
    try {
      await onResubmit();
      setState({ status: 'idle', message: '' });
    } catch (error) {
      setState({
        status: 'error',
        message: apiErrorMessage(error, 'Pengajuan ulang gagal. Silakan coba lagi.'),
      });
    }
  };

  return (
    <section className="provider-feedback provider-feedback--error" aria-labelledby={titleId}>
      <div className="provider-reject">
        <strong id={titleId}>Verifikasi profil Anda ditolak admin UPTD PPSGHD.</strong>
        {note && <p className="provider-reject__note">Alasan: {note}</p>}
        <p>
          Perbaiki data di menu <a href="#profil">Profil Saya</a>, lalu ajukan verifikasi ulang.
        </p>
        {state.status === 'error' && (
          <p className="provider-reject__error" role="alert">
            {state.message}
          </p>
        )}
      </div>
      <button
        type="button"
        className="dash-btn dash-btn--primary"
        onClick={handleResubmit}
        disabled={busy}
      >
        {busy ? 'Mengajukan...' : 'Ajukan Verifikasi Ulang'}
      </button>
    </section>
  );
}
