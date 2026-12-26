import { useId, useRef, useState } from 'react';
import { PanelHead } from '@/components/dashboard/DashboardWidgets';
import FilePicker from '@/components/ui/FilePicker';
import { PlusIcon, TrashIcon } from '@/components/ui/icons';
import {
  PROVIDER_IMAGE_TYPES,
  readImageAsDataUrl,
  validateProviderImageFile,
} from '@/features/dashboard/providerImage';
import { apiErrorMessage } from '@/lib/api/client';
import { ProviderConfirmModal } from './ProviderOrderModals';

const ITEM_TYPE_LABEL = {
  work_result: 'Hasil Kerja',
  physical_product: 'Produk Fisik',
};

/** Panel Portofolio Hasil Kerja Penyedia (`#portofolio`). */
export default function ProviderPortfolioPanel({ portfolio, onCreate, onDelete }) {
  const id = useId();
  const fileRef = useRef(null);
  const [openForm, setOpenForm] = useState(false);
  const [title, setTitle] = useState('');
  const [itemType, setItemType] = useState('work_result');
  const [description, setDescription] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [error, setError] = useState('');

  const resetForm = () => {
    setTitle('');
    setItemType('work_result');
    setDescription('');
    setImageAlt('');
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanAlt = imageAlt.trim();
    if (cleanTitle.length < 2) {
      setError('Judul karya minimal 2 karakter.');
      return;
    }
    const fileError = validateProviderImageFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    if (!cleanAlt) {
      setError('Teks alternatif gambar (alt text) wajib diisi.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      const image = await readImageAsDataUrl(file);
      await onCreate({
        title: cleanTitle,
        item_type: itemType,
        description: description.trim() || null,
        image,
        image_alt: cleanAlt,
      });
      resetForm();
      setOpenForm(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal menambahkan karya portofolio.'));
    } finally {
      setBusy(false);
    }
  };

  // Galat hapus ditampilkan di dalam dialog oleh ProviderConfirmModal.
  const handleDeleteConfirm = async () => {
    await onDelete(pendingDelete);
    setPendingDelete(null);
  };

  return (
    <section id="portofolio" className="dash-card dash-panel" aria-labelledby="portofolio-title">
      <PanelHead id="portofolio-title" title="Portofolio Hasil Kerja">
        <button
          type="button"
          className="dash-btn dash-btn--primary"
          onClick={() => {
            setError('');
            setOpenForm((prev) => !prev);
          }}
        >
          <PlusIcon size={16} />
          {openForm ? 'Tutup Form' : 'Tambah Karya'}
        </button>
      </PanelHead>

      {openForm && (
        <form
          className="provider-settings-form provider-portfolio-form"
          noValidate
          onSubmit={handleSubmit}
        >
          <div className="provider-form-grid">
            <div className="form-field">
              <label htmlFor={`${id}-title`} className="form-label">
                Judul karya *
              </label>
              <input
                id={`${id}-title`}
                className="form-input"
                type="text"
                maxLength={120}
                placeholder="Mis. Perbaikan kipas angin berdiri"
                value={title}
                disabled={busy}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor={`${id}-type`} className="form-label">
                Jenis karya *
              </label>
              <select
                id={`${id}-type`}
                className="form-input"
                value={itemType}
                disabled={busy}
                onChange={(event) => setItemType(event.target.value)}
              >
                <option value="work_result">Hasil Kerja</option>
                <option value="physical_product">Produk Fisik</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor={`${id}-file`} className="form-label">
                Foto karya (maks 5 MB) *
              </label>
              <FilePicker
                id={`${id}-file`}
                accept={PROVIDER_IMAGE_TYPES.join(',')}
                disabled={busy}
                file={file}
                onChange={setFile}
                buttonLabel="Pilih gambar"
                inputRef={fileRef}
              />
            </div>

            <div className="form-field">
              <label htmlFor={`${id}-alt`} className="form-label">
                Deskripsi gambar (alt text) *
              </label>
              <input
                id={`${id}-alt`}
                className="form-input"
                type="text"
                maxLength={250}
                placeholder="Mis. Kipas angin yang sudah selesai diperbaiki dan menyala"
                value={imageAlt}
                disabled={busy}
                onChange={(event) => setImageAlt(event.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor={`${id}-desc`} className="form-label">
              Catatan singkat (opsional)
            </label>
            <textarea
              id={`${id}-desc`}
              className="form-textarea"
              rows={2}
              maxLength={500}
              value={description}
              disabled={busy}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="provider-portfolio-form__actions">
            <button type="submit" className="dash-btn dash-btn--primary" disabled={busy}>
              {busy ? 'Mengunggah...' : 'Simpan Karya'}
            </button>
            <button
              type="button"
              className="dash-btn dash-btn--outline"
              disabled={busy}
              onClick={() => {
                resetForm();
                setOpenForm(false);
              }}
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="form-field__error" role="alert">
          {error}
        </p>
      )}

      {portfolio.length ? (
        <ul className="provider-portfolio-list">
          {portfolio.map((item) => (
            <li key={item.id} className="provider-portfolio-item">
              <img
                src={item.image_url}
                alt={item.image_alt}
                className="provider-portfolio-item__img"
              />
              <div className="provider-portfolio-item__body">
                <strong>{item.title}</strong>
                <span className="dash-muted">
                  {ITEM_TYPE_LABEL[item.item_type] ?? item.item_type}
                </span>
                {item.description && <p>{item.description}</p>}
              </div>
              <button
                type="button"
                className="dash-btn dash-btn--danger"
                aria-label={`Hapus karya ${item.title}`}
                onClick={() => {
                  setError('');
                  setPendingDelete(item);
                }}
              >
                <TrashIcon size={16} />
                Hapus
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="agenda__empty">
          Belum ada portofolio. Tambahkan foto hasil kerja agar pelanggan semakin percaya.
        </p>
      )}

      <ProviderConfirmModal
        open={Boolean(pendingDelete)}
        title="Hapus karya ini?"
        description={
          pendingDelete
            ? `Karya "${pendingDelete.title}" beserta fotonya dihapus permanen dari portofolio dan profil publik Anda.`
            : ''
        }
        confirmLabel="Ya, Hapus Karya"
        danger
        onClose={() => setPendingDelete(null)}
        onConfirm={handleDeleteConfirm}
      />
    </section>
  );
}
