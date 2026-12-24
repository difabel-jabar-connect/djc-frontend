import { useId, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { PanelHead, StatusBadge } from '@/components/dashboard/DashboardWidgets';
import { PencilIcon, PlusIcon, PowerIcon, XIcon } from '@/components/ui/icons';
import {
  PRICING_TYPE_LABELS,
  SERVICE_MODE_LABELS,
  longestSessionHours,
} from '@/features/dashboard/providerDashboardAdapters';
import { ProviderConfirmModal } from './ProviderOrderModals';
import { apiErrorMessage, apiFieldErrors } from '@/lib/api/client';
import { digitsOnly, formatRupiah, formatThousands } from '@/lib/format';
import FilePicker from '@/components/ui/FilePicker';
import {
  PROVIDER_IMAGE_TYPES,
  readImageAsDataUrl,
  validateProviderImageFile,
} from '@/features/dashboard/providerImage';

const formatHours = (hours) => hours.toLocaleString('id-ID', { maximumFractionDigits: 1 });

const SERVICE_FIELDS = [
  'title',
  'category_id',
  'price_amount',
  'min_hours',
  'duration_estimate_min',
  'description',
  'image',
  'image_alt',
];

function ServiceFormDialog({ open, service, categories, maxSessionHours, onClose, onSave }) {
  const id = useId();
  const [form, setForm] = useState(() => ({
    title: service?.title ?? '',
    category_id: service?.category?.id ?? categories[0]?.id ?? '',
    description: service?.description ?? '',
    pricing_type: service?.pricing_type ?? 'starting_from',
    price_amount: service?.price_amount ? String(service.price_amount) : '',
    min_hours: service?.min_hours ? String(service.min_hours) : '',
    duration_estimate_min: service?.duration_estimate_min
      ? String(service.duration_estimate_min)
      : '',
    service_mode: service?.service_mode ?? 'at_customer',
    is_active: service?.is_active ?? true,
  }));
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  // Gambar layanan (opsional, #13): berkas baru, alt text, atau hapus gambar lama.
  const [imageFile, setImageFile] = useState(null);
  const [imageAlt, setImageAlt] = useState(service?.image_alt ?? '');
  const [removeImage, setRemoveImage] = useState(false);

  const fieldId = (key) => `${id}-field-${key}`;
  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };
  const showErrors = (next) => {
    setErrors(next);
    const first = SERVICE_FIELDS.find((key) => next[key]);
    if (first) requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
  };
  const errorProps = (key) => ({
    id: fieldId(key),
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${fieldId(key)}-error` : undefined,
  });
  const errorText = (key) =>
    errors[key] && (
      <p id={`${fieldId(key)}-error`} className="form-field__error">
        {errors[key]}
      </p>
    );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const invalid = {};
    const title = form.title.trim();
    const priceAmount = Number(form.price_amount);
    if (title.length < 3) invalid.title = 'Judul layanan minimal 3 karakter.';
    if (!form.category_id) invalid.category_id = 'Pilih kategori layanan terlebih dahulu.';
    if (!Number.isInteger(priceAmount) || priceAmount < 1) {
      invalid.price_amount = 'Harga harus berupa bilangan bulat positif.';
    }
    let minHours = null;
    if (form.pricing_type === 'hourly') {
      minHours = Number(form.min_hours);
      if (!Number.isInteger(minHours) || minHours < 1 || minHours > 24) {
        invalid.min_hours = 'Minimal jam untuk tarif per jam harus 1–24.';
      } else if (maxSessionHours > 0 && minHours > maxSessionHours) {
        invalid.min_hours = `Minimal jam melebihi sesi terpanjang di jadwal Anda (${formatHours(maxSessionHours)} jam), sehingga layanan tidak bisa dipesan.`;
      }
    }
    const durationMin = form.duration_estimate_min.trim()
      ? Number(form.duration_estimate_min)
      : null;
    if (durationMin !== null && (!Number.isInteger(durationMin) || durationMin < 1)) {
      invalid.duration_estimate_min = 'Estimasi durasi (menit) harus bilangan bulat positif.';
    }
    if (imageFile) {
      const fileError = validateProviderImageFile(imageFile);
      if (fileError) invalid.image = fileError;
      if (!imageAlt.trim()) invalid.image_alt = 'Teks alternatif gambar (alt text) wajib diisi.';
    }
    setSubmitError('');
    if (Object.keys(invalid).length) {
      showErrors(invalid);
      return;
    }

    setErrors({});
    setBusy(true);
    try {
      const imageChange = imageFile
        ? { image: await readImageAsDataUrl(imageFile), image_alt: imageAlt.trim() }
        : removeImage
          ? { remove: true }
          : null;
      await onSave(
        {
          category_id: form.category_id,
          title,
          description: form.description.trim() || null,
          pricing_type: form.pricing_type,
          price_amount: priceAmount,
          min_hours: minHours,
          duration_estimate_min: durationMin,
          service_mode: form.service_mode,
          is_active: form.is_active,
        },
        service?.id ?? null,
        imageChange,
      );
      onClose();
    } catch (err) {
      const fromApi = apiFieldErrors(err, SERVICE_FIELDS);
      if (Object.keys(fromApi).length) showErrors(fromApi);
      else setSubmitError(apiErrorMessage(err, 'Gagal menyimpan layanan.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      closeOnBackdrop={false}
      labelledBy={`${id}-title`}
    >
      <form className="dialog__form" noValidate onSubmit={handleSubmit}>
        <div className="dialog__head">
          <h2 id={`${id}-title`} className="dialog__title">
            {service ? 'Ubah Layanan' : 'Tambah Layanan Baru'}
          </h2>
          <button
            type="button"
            className="dialog__close"
            aria-label="Tutup dialog"
            onClick={onClose}
            disabled={busy}
          >
            <XIcon size={20} />
          </button>
        </div>

        <div className="provider-form-grid">
          <div className="form-field">
            <label htmlFor={fieldId('title')} className="form-label">
              Judul layanan *
            </label>
            <input
              {...errorProps('title')}
              className="form-input"
              type="text"
              required
              maxLength={120}
              placeholder="Contoh: Servis Kipas Angin"
              value={form.title}
              disabled={busy}
              onChange={(event) => set('title', event.target.value)}
            />
            {errorText('title')}
          </div>

          <div className="form-field">
            <label htmlFor={fieldId('category_id')} className="form-label">
              Kategori *
            </label>
            <select
              {...errorProps('category_id')}
              className="form-input"
              value={form.category_id}
              disabled={busy}
              onChange={(event) => set('category_id', event.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errorText('category_id')}
          </div>

          <div className="form-field">
            <label htmlFor={`${id}-pricing`} className="form-label">
              Model harga *
            </label>
            <select
              id={`${id}-pricing`}
              className="form-input"
              value={form.pricing_type}
              disabled={busy}
              onChange={(event) => set('pricing_type', event.target.value)}
            >
              {Object.entries(PRICING_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={fieldId('price_amount')} className="form-label">
              Harga (Rp) *
            </label>
            <input
              {...errorProps('price_amount')}
              className="form-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Contoh: 150.000"
              required
              value={formatThousands(form.price_amount)}
              disabled={busy}
              onChange={(event) => set('price_amount', digitsOnly(event.target.value))}
            />
            {errorText('price_amount')}
          </div>

          {form.pricing_type === 'hourly' && (
            <div className="form-field">
              <label htmlFor={fieldId('min_hours')} className="form-label">
                Minimal jam *
              </label>
              <input
                {...errorProps('min_hours')}
                className="form-input"
                type="number"
                min="1"
                max="24"
                required
                placeholder="Contoh: 2"
                value={form.min_hours}
                disabled={busy}
                onChange={(event) => set('min_hours', event.target.value)}
              />
              {errorText('min_hours')}
            </div>
          )}

          <div className="form-field">
            <label htmlFor={`${id}-mode`} className="form-label">
              Moda layanan *
            </label>
            <select
              id={`${id}-mode`}
              className="form-input"
              value={form.service_mode}
              disabled={busy}
              onChange={(event) => set('service_mode', event.target.value)}
            >
              {Object.entries(SERVICE_MODE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor={fieldId('duration_estimate_min')} className="form-label">
              Estimasi durasi (menit)
            </label>
            <input
              {...errorProps('duration_estimate_min')}
              className="form-input"
              type="number"
              min="1"
              max="1440"
              placeholder="Opsional, mis. 60"
              value={form.duration_estimate_min}
              disabled={busy}
              onChange={(event) => set('duration_estimate_min', event.target.value)}
            />
            {errorText('duration_estimate_min')}
          </div>
        </div>

        <div className="form-field">
          <label htmlFor={fieldId('description')} className="form-label">
            Deskripsi layanan
          </label>
          <textarea
            {...errorProps('description')}
            className="form-textarea"
            rows={3}
            maxLength={2000}
            placeholder="Jelaskan cakupan layanan dan perlengkapan yang Anda bawa."
            value={form.description}
            disabled={busy}
            onChange={(event) => set('description', event.target.value)}
          />
          {errorText('description')}
        </div>

        <fieldset className="form-field provider-service-image">
          <legend className="form-label">Gambar layanan (opsional)</legend>
          <p className="dash-muted">
            Foto hasil kerja atau produk yang Anda jual, agar pelanggan mendapat gambaran.
            JPG/PNG/WebP, maks 5 MB.
          </p>
          {service?.image_url && !removeImage && !imageFile && (
            <img
              src={service.image_url}
              alt={service.image_alt || service.title}
              className="provider-service-image__preview"
            />
          )}
          <label htmlFor={fieldId('image')} className="visually-hidden">
            Berkas gambar layanan
          </label>
          <FilePicker
            id={fieldId('image')}
            accept={PROVIDER_IMAGE_TYPES.join(',')}
            disabled={busy}
            file={imageFile}
            onChange={(file) => {
              setImageFile(file);
              setRemoveImage(false);
              setErrors((prev) => ({ ...prev, image: undefined }));
            }}
            buttonLabel={service?.image_url ? 'Ganti gambar' : 'Pilih gambar'}
          />
          {errorText('image')}
          {imageFile && (
            <div className="form-field">
              <label htmlFor={fieldId('image_alt')} className="form-label">
                Teks alternatif gambar (alt text) *
              </label>
              <input
                {...errorProps('image_alt')}
                className="form-input"
                type="text"
                maxLength={250}
                placeholder="Mis. Kebaya bordir hasil jahitan, warna merah marun"
                value={imageAlt}
                disabled={busy}
                onChange={(event) => {
                  setImageAlt(event.target.value);
                  setErrors((prev) => ({ ...prev, image_alt: undefined }));
                }}
              />
              {errorText('image_alt')}
            </div>
          )}
          {service?.image_url && !imageFile && (
            <label className="provider-checkbox">
              <input
                type="checkbox"
                checked={removeImage}
                disabled={busy}
                onChange={(event) => setRemoveImage(event.target.checked)}
              />
              Hapus gambar layanan
            </label>
          )}
        </fieldset>

        <label className="provider-checkbox">
          <input
            type="checkbox"
            checked={form.is_active}
            disabled={busy}
            onChange={(event) => set('is_active', event.target.checked)}
          />
          <span>Tampilkan layanan ini secara aktif ke pelanggan</span>
        </label>

        {submitError && (
          <p className="form-field__error" role="alert">
            {submitError}
          </p>
        )}

        <div className="dialog__actions">
          <button
            type="button"
            className="btn btn--outline btn--md"
            onClick={onClose}
            disabled={busy}
          >
            Batal
          </button>
          <button type="submit" className="btn btn--primary btn--md" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Simpan Layanan'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Panel CRUD Katalog Layanan Penyedia (`#layanan`). */
export default function ProviderServicesPanel({
  services,
  categories,
  availability,
  onSave,
  onToggleActive,
  onToggleAll,
}) {
  const [editing, setEditing] = useState(null); // { service } | null
  const [busyId, setBusyId] = useState('');
  const [bulk, setBulk] = useState(null); // true = aktifkan semua, false = nonaktifkan semua
  const anyActive = services.some((service) => service.is_active);
  const anyInactive = services.some((service) => !service.is_active);
  const [error, setError] = useState('');

  const handleToggle = async (service) => {
    setError('');
    setBusyId(service.id);
    try {
      await onToggleActive(service);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal mengubah status layanan.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <section id="layanan" className="dash-card dash-panel" aria-labelledby="layanan-title">
      <PanelHead id="layanan-title" title="Layanan Saya">
        <span className="orders-table__actions">
          {anyActive && (
            <button
              type="button"
              className="dash-btn dash-btn--outline"
              onClick={() => setBulk(false)}
            >
              <PowerIcon size={14} />
              Nonaktifkan Semua
            </button>
          )}
          {anyInactive && (
            <button
              type="button"
              className="dash-btn dash-btn--outline"
              onClick={() => setBulk(true)}
            >
              <PowerIcon size={14} />
              Aktifkan Semua
            </button>
          )}
          <button
            type="button"
            className="dash-btn dash-btn--primary"
            onClick={() => setEditing({ service: null })}
          >
            <PlusIcon size={16} />
            Tambah Layanan
          </button>
        </span>
      </PanelHead>

      {error && (
        <p className="form-field__error" role="alert">
          {error}
        </p>
      )}

      {services.length ? (
        <div className="dash-table-wrap">
          <table className="dash-table orders-table orders-table--cards">
            <caption className="visually-hidden">Daftar layanan milik penyedia</caption>
            <thead>
              <tr>
                <th scope="col">Layanan</th>
                <th scope="col">Kategori</th>
                <th scope="col">Tarif</th>
                <th scope="col">Moda</th>
                <th scope="col">Status</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id}>
                  <td data-label="Layanan">
                    {service.image_url && (
                      <img
                        src={service.image_url}
                        alt={service.image_alt || service.title}
                        className="provider-service-thumb"
                        loading="lazy"
                      />
                    )}
                    <strong className="dash-block">{service.title}</strong>
                    {service.description && (
                      <span className="dash-muted">{service.description}</span>
                    )}
                  </td>
                  <td data-label="Kategori">{service.category?.name ?? '–'}</td>
                  <td data-label="Tarif">
                    <strong className="dash-block">{formatRupiah(service.price_amount)}</strong>
                    <span className="dash-muted">
                      {PRICING_TYPE_LABELS[service.pricing_type] ?? service.pricing_type}
                      {service.pricing_type === 'hourly' && service.min_hours
                        ? ` (min. ${service.min_hours} jam)`
                        : ''}
                    </span>
                  </td>
                  <td data-label="Moda">
                    {SERVICE_MODE_LABELS[service.service_mode] ?? service.service_mode}
                  </td>
                  <td data-label="Status">
                    <StatusBadge tone={service.is_active ? 'success' : 'neutral'}>
                      {service.is_active ? 'Aktif' : 'Nonaktif'}
                    </StatusBadge>
                  </td>
                  <td data-label="Aksi">
                    <div className="orders-table__actions">
                      <button
                        type="button"
                        className="dash-btn dash-btn--outline"
                        aria-label={`Ubah layanan ${service.title}`}
                        onClick={() => setEditing({ service })}
                      >
                        <PencilIcon size={14} />
                        Ubah
                      </button>
                      <button
                        type="button"
                        className="dash-btn dash-btn--outline"
                        aria-label={`${service.is_active ? 'Nonaktifkan' : 'Aktifkan'} layanan ${service.title}`}
                        disabled={busyId === service.id}
                        onClick={() => handleToggle(service)}
                      >
                        <PowerIcon size={14} />
                        {service.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="agenda__empty">
          Belum ada layanan terdaftar. Tambahkan layanan pertama Anda agar bisa dipesan pelanggan.
        </p>
      )}

      <ProviderConfirmModal
        open={bulk !== null}
        title={bulk ? 'Aktifkan semua layanan?' : 'Nonaktifkan semua layanan?'}
        description={
          bulk
            ? 'Semua layanan Anda tampil lagi di pencarian dan bisa dipesan.'
            : 'Semua layanan Anda disembunyikan dari pencarian. Pesanan yang sudah masuk tidak dibatalkan.'
        }
        confirmLabel={bulk ? 'Ya, Aktifkan Semua' : 'Ya, Nonaktifkan Semua'}
        danger={!bulk}
        onClose={() => setBulk(null)}
        onConfirm={async () => {
          await onToggleAll(bulk);
          setBulk(null);
        }}
      />

      {editing && (
        <ServiceFormDialog
          key={editing.service?.id ?? 'baru'}
          open
          service={editing.service}
          categories={categories}
          maxSessionHours={longestSessionHours(availability)}
          onClose={() => setEditing(null)}
          onSave={onSave}
        />
      )}
    </section>
  );
}
