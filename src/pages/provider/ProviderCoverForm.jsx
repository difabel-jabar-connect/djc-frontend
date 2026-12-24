import { useId, useRef, useState } from 'react';
import FilePicker from '@/components/ui/FilePicker';
import {
  PROVIDER_IMAGE_TYPES,
  readImageAsDataUrl,
  validateProviderImageFile,
} from '@/features/dashboard/providerImage';
import { apiErrorMessage } from '@/lib/api/client';

/** Foto sampul (banner) profil publik penyedia: unggah/ganti dengan alt text wajib, atau hapus. */
export default function ProviderCoverForm({ profile, onSave, onRemove }) {
  const id = useId();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [alt, setAlt] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const hasCover = Boolean(profile?.cover_url);

  const run = async (task, success) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await task();
      setFile(null);
      setAlt('');
      if (inputRef.current) inputRef.current.value = '';
      setNotice(success);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal menyimpan foto sampul.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const fileError = validateProviderImageFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    if (!alt.trim()) {
      setError('Teks alternatif foto sampul (alt text) wajib diisi.');
      document.getElementById(`${id}-alt`)?.focus();
      return;
    }
    run(
      async () => onSave({ image: await readImageAsDataUrl(file), image_alt: alt.trim() }),
      'Foto sampul berhasil diperbarui.',
    );
  };

  return (
    <form
      id="foto-sampul"
      className="provider-settings-form provider-cover-box"
      noValidate
      onSubmit={handleSubmit}
    >
      <h3 className="form-label">Foto sampul profil</h3>
      {hasCover ? (
        <img
          src={profile.cover_url}
          alt={profile.cover_alt || 'Foto sampul profil penyedia'}
          className="provider-cover-box__preview"
        />
      ) : (
        <span className="provider-cover-box__empty" aria-hidden="true">
          Belum ada foto sampul
        </span>
      )}
      <div className="provider-form-grid">
        <div className="form-field">
          <label htmlFor={`${id}-file`} className="form-label">
            Berkas foto sampul (lebar, JPG/PNG/WebP, maks 5 MB)
          </label>
          <FilePicker
            id={`${id}-file`}
            accept={PROVIDER_IMAGE_TYPES.join(',')}
            disabled={busy}
            file={file}
            onChange={setFile}
            buttonLabel="Pilih foto sampul"
            inputRef={inputRef}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${id}-alt`} className="form-label">
            Teks alternatif foto sampul (alt text) *
          </label>
          <input
            id={`${id}-alt`}
            className="form-input"
            type="text"
            maxLength={250}
            placeholder="Mis. Etalase toko jahit dengan rak kain warna-warni"
            value={alt}
            disabled={busy}
            onChange={(event) => setAlt(event.target.value)}
          />
        </div>
      </div>
      {error && (
        <p className="form-field__error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="dash-muted" role="status">
          {notice}
        </p>
      )}
      <div className="orders-table__actions">
        <button type="submit" className="dash-btn dash-btn--outline" disabled={busy}>
          {busy ? 'Menyimpan...' : hasCover ? 'Ganti Foto Sampul' : 'Simpan Foto Sampul'}
        </button>
        {hasCover && (
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            disabled={busy}
            onClick={() => run(() => onRemove(), 'Foto sampul dihapus.')}
          >
            Hapus Foto Sampul
          </button>
        )}
      </div>
    </form>
  );
}
