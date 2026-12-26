import { useId, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { BriefcaseIcon, XIcon } from '@/components/ui/icons';
import { apiErrorMessage, apiFieldErrors } from '@/lib/api/client';
import { JABAR_CITIES, normalizeJabarCity } from '@/features/map/jabarGeo';
import { FieldError } from './FormFields';

const FIELDS = ['name', 'email', 'phone', 'alumni_reg_no', 'city', 'password'];

/** "0812…" / "62812…" / "+62 0812-…" → "+62812…". */
const toE164 = (value) => {
  const digits = value.replace(/[^\d+]/g, '').replace(/^\+/, '');
  const local = digits.replace(/^620?|^0/, '');
  return local ? `+62${local}` : '';
};

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Nama lengkap minimal 2 karakter.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Format email tidak valid.';
  }
  if (!form.phone.trim()) errors.phone = 'Nomor WhatsApp wajib diisi.';
  else if (!/^\+62\d{8,13}$/.test(toE164(form.phone))) {
    errors.phone = 'Nomor belum valid (8–13 angka setelah +62), contoh +6281234567890.';
  }
  if (!form.alumni_reg_no.trim()) errors.alumni_reg_no = 'Nomor registrasi alumni wajib diisi.';
  if (!normalizeJabarCity(form.city)) {
    errors.city = 'Pilih Kota/Kabupaten yang valid di wilayah Jawa Barat.';
  }
  if (form.password.length < 8) errors.password = 'Kata sandi awal minimal 8 karakter.';
  return errors;
}

/** Dialog pembuatan akun Mitra Penyedia langsung ke `POST /admin/providers` (mode live). */
export default function AddProviderDialog({ open, onClose, onCreate }) {
  const id = useId();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    alumni_reg_no: '',
    city: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const fieldId = (key) => `${id}-field-${key}`;
  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };
  /** Tampilkan error di kolomnya dan fokuskan kolom pertama yang salah. */
  const showErrors = (next) => {
    setErrors(next);
    const first = FIELDS.find((key) => next[key]);
    if (first) requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setSubmitError('');
    const invalid = validate(form);
    if (Object.keys(invalid).length) {
      showErrors(invalid);
      return;
    }

    setErrors({});
    setBusy(true);
    try {
      await onCreate({ ...form, phone: toE164(form.phone) });
    } catch (err) {
      const fromApi = apiFieldErrors(err, FIELDS);
      if (err?.code === 'CONFLICT' && !Object.keys(fromApi).length) fromApi.email = err.message;
      if (Object.keys(fromApi).length) showErrors(fromApi);
      else setSubmitError(apiErrorMessage(err, 'Gagal membuat akun mitra penyedia.'));
    } finally {
      setBusy(false);
    }
  };

  const field = (key) => ({
    id: fieldId(key),
    value: form[key],
    disabled: busy,
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${fieldId(key)}-error` : undefined,
    onChange: (event) => set(key, event.target.value),
  });

  // Klik di luar kotak tidak menutup dialog; Tutup/Batal/Escape meminta konfirmasi bila
  // sudah ada isian agar data yang sedang diketik tidak hilang tanpa sengaja.
  const dirty = Object.values(form).some((value) => value.trim() !== '');
  const requestClose = () => {
    if (busy) return;
    if (dirty && !window.confirm('Buang data yang sudah diisi?')) return;
    onClose();
  };

  return (
    <Dialog open={open} onClose={requestClose} closeOnBackdrop={false} labelledBy={`${id}-title`}>
      <form className="dialog__form" noValidate onSubmit={handleSubmit}>
        <div className="dialog__head">
          <span className="dialog__icon dialog__icon--sm dialog__icon--primary" aria-hidden="true">
            <BriefcaseIcon size={22} strokeWidth={2.25} />
          </span>
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title ad-dialog-title">
              Tambah Akun Mitra Penyedia
            </h2>
            <p className="dialog__desc">
              Akun mitra akan dibuat berstatus menunggu verifikasi hingga alamat & lokasi
              dilengkapi.
            </p>
          </div>
          <button
            type="button"
            className="dialog__close"
            aria-label="Tutup dialog"
            onClick={requestClose}
            disabled={busy}
          >
            <XIcon size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="ad-field">
          <label htmlFor={fieldId('name')} className="form-label">
            Nama lengkap *
          </label>
          <input
            {...field('name')}
            className="ad-text-input"
            type="text"
            required
            maxLength={100}
          />
          <FieldError id={`${fieldId('name')}-error`}>{errors.name}</FieldError>
        </div>

        <div className="ad-field">
          <label htmlFor={fieldId('email')} className="form-label">
            Email *
          </label>
          <input
            {...field('email')}
            className="ad-text-input"
            type="email"
            required
            maxLength={255}
          />
          <FieldError id={`${fieldId('email')}-error`}>{errors.email}</FieldError>
        </div>

        <div className="ad-field">
          <label htmlFor={fieldId('phone')} className="form-label">
            Nomor WhatsApp (+62) *
          </label>
          <input
            {...field('phone')}
            className="ad-text-input"
            type="tel"
            required
            placeholder="Contoh: +6281234567890"
          />
          <FieldError id={`${fieldId('phone')}-error`}>{errors.phone}</FieldError>
        </div>

        <div className="ad-field">
          <label htmlFor={fieldId('alumni_reg_no')} className="form-label">
            Nomor Registrasi Alumni *
          </label>
          <input
            {...field('alumni_reg_no')}
            className="ad-text-input"
            type="text"
            required
            maxLength={50}
            placeholder="Contoh: AL-2026-010"
          />
          <FieldError id={`${fieldId('alumni_reg_no')}-error`}>{errors.alumni_reg_no}</FieldError>
        </div>

        <div className="ad-field">
          <label htmlFor={fieldId('city')} className="form-label">
            Kota / Kabupaten *
          </label>
          <select {...field('city')} className="ad-text-input" required>
            <option value="">Pilih Kota / Kabupaten di Jawa Barat</option>
            {JABAR_CITIES.map((cityName) => (
              <option key={cityName} value={cityName}>
                {cityName}
              </option>
            ))}
          </select>
          <FieldError id={`${fieldId('city')}-error`}>{errors.city}</FieldError>
        </div>

        <div className="ad-field">
          <label htmlFor={fieldId('password')} className="form-label">
            Kata sandi awal (min. 8 karakter) *
          </label>
          <input
            {...field('password')}
            className="ad-text-input"
            type="password"
            required
            minLength={8}
            maxLength={72}
          />
          <FieldError id={`${fieldId('password')}-error`}>{errors.password}</FieldError>
        </div>

        {submitError && (
          <p className="ad-callout tone-danger" role="alert">
            {submitError}
          </p>
        )}

        <div className="dialog__actions ad-actions-end">
          <button
            type="button"
            className="btn btn--outline btn--md"
            onClick={requestClose}
            disabled={busy}
          >
            Batal
          </button>
          <button type="submit" className="btn btn--primary btn--md" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Buat Akun Mitra'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
