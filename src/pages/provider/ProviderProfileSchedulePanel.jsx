import { useId, useRef, useState } from 'react';
import AddressDialog from '@/components/address/AddressDialog';
import { PanelHead } from '@/components/dashboard/DashboardWidgets';
import AvatarCropper from '@/components/ui/AvatarCropper';
import { renderCroppedAvatar } from '@/components/ui/avatarCropUtils';
import FilePicker from '@/components/ui/FilePicker';
import ProviderCoverForm from './ProviderCoverForm';
import { MapPinIcon } from '@/components/ui/icons';
import { COMMUNICATION_PREF_OPTIONS } from '@/features/dashboard/providerDashboardAdapters';
import {
  PROVIDER_IMAGE_TYPES,
  readImageAsDataUrl,
  validateProviderImageFile,
} from '@/features/dashboard/providerImage';
import { isPointInJabar, JABAR_CITIES, normalizeJabarCity } from '@/features/map/jabarGeo';
import { apiErrorMessage } from '@/lib/api/client';

const DAYS = [
  { day: 1, label: 'Senin' },
  { day: 2, label: 'Selasa' },
  { day: 3, label: 'Rabu' },
  { day: 4, label: 'Kamis' },
  { day: 5, label: 'Jumat' },
  { day: 6, label: 'Sabtu' },
  { day: 0, label: 'Minggu' },
];

const MAX_SLOTS_PER_DAY = 4;

function buildDayRows(slots = []) {
  return DAYS.map(({ day, label }) => {
    const matches = slots
      .filter((s) => s.day_of_week === day)
      .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)))
      .map((s) => ({
        start_time: String(s.start_time).slice(0, 5),
        end_time: String(s.end_time).slice(0, 5),
      }));
    return {
      day,
      label,
      enabled: matches.length > 0,
      slots: matches.length > 0 ? matches : [{ start_time: '08:00', end_time: '17:00' }],
    };
  });
}

/** Panel edit profil penyedia (`PUT /provider/profile`) dan jadwal mingguan multi-sesi (`PUT /provider/availability`). */
export default function ProviderProfileSchedulePanel({
  profile,
  availability,
  onSaveProfile,
  onSavePhoto,
  onSaveCover,
  onRemoveCover,
  onSaveNik,
  onSaveAvailability,
  parts = 'all',
}) {
  const id = useId();
  const photoInputRef = useRef(null);
  const [form, setForm] = useState(() => ({
    display_name: profile?.display_name ?? profile?.name ?? '',
    phone: profile?.phone ?? '',
    city: normalizeJabarCity(profile?.city ?? '') || (profile?.city ?? ''),
    district: profile?.district ?? '',
    address_detail: profile?.address_detail ?? '',
    lat: profile?.lat ?? null,
    lng: profile?.lng ?? null,
    service_radius_km: profile?.service_radius_km ? String(profile.service_radius_km) : '10',
    disability_type: profile?.disability_type ?? '',
    bio: profile?.bio ?? '',
    communication_prefs: profile?.communication_prefs ?? ['chat'],
  }));
  const [mapOpen, setMapOpen] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');

  const [nik, setNik] = useState('');
  const [nikError, setNikError] = useState('');
  const [nikBusy, setNikBusy] = useState(false);
  const [nikNotice, setNikNotice] = useState('');

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoCrop, setPhotoCrop] = useState({ x: 0, y: 0, zoom: 1 });
  const [adjustingExisting, setAdjustingExisting] = useState(false);
  const [photoAlt, setPhotoAlt] = useState(() => profile?.photo_alt ?? '');
  const [photoError, setPhotoError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState('');

  const [days, setDays] = useState(() => buildDayRows(availability));
  const [scheduleError, setScheduleError] = useState('');
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [scheduleSuccess, setScheduleSuccess] = useState('');

  const hasPoint = Number.isFinite(form.lat) && Number.isFinite(form.lng);

  const setField = (key, value) => {
    setProfileSuccess('');
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const togglePref = (pref) => {
    setProfileSuccess('');
    setForm((prev) => {
      const exists = prev.communication_prefs.includes(pref);
      return {
        ...prev,
        communication_prefs: exists
          ? prev.communication_prefs.filter((item) => item !== pref)
          : [...prev.communication_prefs, pref],
      };
    });
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setPhotoNotice('');
    setProfileSuccess('');
    const displayName = form.display_name.trim();
    const city = normalizeJabarCity(form.city);
    const phone = form.phone.trim();
    if (displayName.length < 2) {
      setProfileError('Nama tampil minimal 2 karakter.');
      return;
    }
    if (!city) {
      setProfileError('Pilih Kota/Kabupaten yang valid di wilayah Jawa Barat.');
      return;
    }
    if (phone && !/^\+62\d{8,13}$/.test(phone)) {
      setProfileError('Nomor telepon harus diawali +62, contoh +6281234567890.');
      return;
    }
    if (form.address_detail.trim() && !hasPoint) {
      setProfileError('Pilih titik lokasi di peta agar alamat dapat diverifikasi dengan akurat.');
      return;
    }
    if (hasPoint && !isPointInJabar(form.lat, form.lng)) {
      setProfileError('Titik lokasi harus berada di wilayah Jawa Barat.');
      return;
    }
    const radius = form.service_radius_km.trim() ? Number(form.service_radius_km) : null;
    if (radius !== null && (!Number.isInteger(radius) || radius < 1 || radius > 500)) {
      setProfileError('Radius layanan harus bilangan bulat antara 1–500 km.');
      return;
    }

    setProfileError('');
    setProfileBusy(true);
    try {
      await onSaveProfile({
        display_name: displayName,
        ...(phone ? { phone } : {}),
        city,
        district: form.district.trim() || null,
        ...(form.address_detail.trim() ? { address_detail: form.address_detail.trim() } : {}),
        ...(hasPoint ? { lat: form.lat, lng: form.lng } : {}),
        service_radius_km: radius,
        disability_type: form.disability_type.trim() || null,
        bio: form.bio.trim() || null,
        communication_prefs: form.communication_prefs,
      });
      setProfileSuccess('Profil tersimpan.');
    } catch (err) {
      setProfileError(apiErrorMessage(err, 'Gagal menyimpan profil penyedia.'));
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePhotoFileChange = async (file) => {
    setPhotoFile(file);
    setPhotoError('');
    setPhotoNotice('');
    setAdjustingExisting(false);
    setPhotoCrop({ x: 0, y: 0, zoom: 1 });
    if (!file) {
      setPhotoPreview('');
      return;
    }
    const fileError = validateProviderImageFile(file);
    if (fileError) {
      setPhotoPreview('');
      setPhotoError(fileError);
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setPhotoPreview(dataUrl);
    } catch {
      setPhotoPreview('');
    }
  };

  const handlePhotoSubmit = async (event) => {
    event.preventDefault();
    const editingExisting = !photoFile && adjustingExisting && Boolean(profile?.photo_url);
    if (!editingExisting) {
      const fileError = validateProviderImageFile(photoFile);
      if (fileError) {
        setPhotoError(fileError);
        return;
      }
    }
    const cleanAlt = photoAlt.trim();
    if (!cleanAlt) {
      setPhotoError('Teks alternatif foto profil (alt text) wajib diisi.');
      return;
    }
    setPhotoError('');
    setPhotoNotice('');
    setPhotoBusy(true);
    try {
      const rawSrc = editingExisting
        ? profile.photo_url
        : photoPreview || (await readImageAsDataUrl(photoFile));
      const image = await renderCroppedAvatar(rawSrc, photoCrop, photoFile?.type || 'image/jpeg');
      if (editingExisting && !String(image).startsWith('data:image/')) {
        setPhotoError(
          'Foto lama tidak dapat diproses ulang oleh browser. Silakan pilih ulang berkas foto untuk mengatur posisinya.',
        );
        return;
      }
      await onSavePhoto?.({ image, image_alt: cleanAlt });
      setPhotoFile(null);
      setPhotoPreview('');
      setAdjustingExisting(false);
      setPhotoCrop({ x: 0, y: 0, zoom: 1 });
      if (photoInputRef.current) photoInputRef.current.value = '';
      setPhotoNotice('Foto profil berhasil diperbarui.');
    } catch (err) {
      setPhotoError(apiErrorMessage(err, 'Gagal mengunggah foto profil.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const nikLocked = profile?.verification_status === 'verified';

  const handleNikSubmit = async (event) => {
    event.preventDefault();
    if (nikLocked) return;
    const cleaned = nik.trim();
    if (!/^\d{16}$/.test(cleaned)) {
      setNikError('NIK harus terdiri dari 16 digit angka.');
      return;
    }
    setNikError('');
    setNikNotice('');
    setNikBusy(true);
    try {
      await onSaveNik?.(cleaned);
      setNik('');
      setNikNotice(
        `NIK ${cleaned.slice(0, 4)}••••••••${cleaned.slice(-4)} tersimpan terenkripsi untuk verifikasi admin.`,
      );
    } catch (err) {
      setNikError(apiErrorMessage(err, 'Gagal menyimpan NIK.'));
    } finally {
      setNikBusy(false);
    }
  };

  const toggleDay = (dayNumber, enabled) => {
    setScheduleSuccess('');
    setDays((prev) => prev.map((row) => (row.day === dayNumber ? { ...row, enabled } : row)));
  };

  const updateSlot = (dayNumber, slotIndex, patch) => {
    setScheduleSuccess('');
    setDays((prev) =>
      prev.map((row) =>
        row.day === dayNumber
          ? {
              ...row,
              slots: row.slots.map((slot, idx) =>
                idx === slotIndex ? { ...slot, ...patch } : slot,
              ),
            }
          : row,
      ),
    );
  };

  const addSlot = (dayNumber) => {
    setScheduleSuccess('');
    setDays((prev) =>
      prev.map((row) => {
        if (row.day !== dayNumber || row.slots.length >= MAX_SLOTS_PER_DAY) return row;
        return {
          ...row,
          enabled: true,
          slots: [...row.slots, { start_time: '13:00', end_time: '17:00' }],
        };
      }),
    );
  };

  const removeSlot = (dayNumber, slotIndex) => {
    setScheduleSuccess('');
    setDays((prev) =>
      prev.map((row) => {
        if (row.day !== dayNumber || row.slots.length <= 1) return row;
        return { ...row, slots: row.slots.filter((_, idx) => idx !== slotIndex) };
      }),
    );
  };

  const handleScheduleSubmit = async (event) => {
    event.preventDefault();
    setPhotoNotice('');
    setScheduleSuccess('');
    const payload = [];
    for (const row of days) {
      if (!row.enabled) continue;
      for (const slot of row.slots) {
        if (slot.end_time <= slot.start_time) {
          setScheduleError(`Jam selesai hari ${row.label} harus lebih besar dari jam mulai.`);
          return;
        }
      }
      const sorted = [...row.slots].sort((a, b) => a.start_time.localeCompare(b.start_time));
      for (let i = 1; i < sorted.length; i += 1) {
        if (sorted[i].start_time < sorted[i - 1].end_time) {
          setScheduleError(`Jadwal hari ${row.label} tidak boleh tumpang tindih.`);
          return;
        }
      }
      for (const slot of sorted) {
        payload.push({
          day_of_week: row.day,
          start_time: slot.start_time,
          end_time: slot.end_time,
        });
      }
    }

    setScheduleError('');
    setScheduleBusy(true);
    try {
      await onSaveAvailability(payload);
      setScheduleSuccess('Jadwal tersimpan.');
    } catch (err) {
      setScheduleError(apiErrorMessage(err, 'Gagal menyimpan jadwal operasional.'));
    } finally {
      setScheduleBusy(false);
    }
  };

  return (
    <div
      className={`provider-grid provider-grid--stretch${parts === 'schedule' ? ' provider-grid--single' : ''}`}
    >
      {parts !== 'schedule' && (
        <section id="profil" className="dash-card dash-panel" aria-labelledby="profil-form-title">
          <PanelHead id="profil-form-title" title="Profil Penyedia" />
          <form
            id="foto-profil"
            className="provider-settings-form provider-photo-box"
            noValidate
            onSubmit={handlePhotoSubmit}
          >
            <div className="provider-photo-box__preview">
              {profile?.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt={profile.photo_alt || 'Foto profil penyedia'}
                  className="provider-photo-box__img"
                />
              ) : (
                <span className="provider-photo-box__empty" aria-hidden="true">
                  Belum ada foto
                </span>
              )}
              <div className="provider-form-grid provider-photo-box__fields">
                <div className="form-field">
                  <label htmlFor={`${id}-photo-file`} className="form-label">
                    Foto/Avatar profil (JPG/PNG/WebP, maks 5 MB)
                  </label>
                  <FilePicker
                    id={`${id}-photo-file`}
                    accept={PROVIDER_IMAGE_TYPES.join(',')}
                    disabled={photoBusy}
                    file={photoFile}
                    onChange={handlePhotoFileChange}
                    buttonLabel="Pilih foto"
                    inputRef={photoInputRef}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor={`${id}-photo-alt`} className="form-label">
                    Teks alternatif foto (alt text) *
                  </label>
                  <input
                    id={`${id}-photo-alt`}
                    className="form-input"
                    type="text"
                    maxLength={250}
                    placeholder="Mis. Foto Deni tersenyum di bengkel"
                    value={photoAlt}
                    disabled={photoBusy}
                    onChange={(event) => setPhotoAlt(event.target.value)}
                  />
                </div>
              </div>
            </div>
            {(photoPreview || (adjustingExisting && profile?.photo_url)) && (
              <AvatarCropper
                src={photoPreview || profile.photo_url}
                alt={photoAlt || profile?.photo_alt || 'Pratinjau foto profil'}
                value={photoCrop}
                onChange={setPhotoCrop}
                disabled={photoBusy}
              />
            )}
            {photoError && (
              <p className="form-field__error" role="alert">
                {photoError}
              </p>
            )}
            {photoNotice && (
              <p className="dash-muted" role="status">
                {photoNotice}
              </p>
            )}
            <div className="orders-table__actions">
              <button type="submit" className="dash-btn dash-btn--outline" disabled={photoBusy}>
                {photoBusy
                  ? 'Mengunggah...'
                  : adjustingExisting && !photoFile
                    ? 'Simpan Posisi Foto'
                    : profile?.photo_url
                      ? 'Ganti Foto'
                      : 'Simpan Foto'}
              </button>
              {profile?.photo_url && !photoFile && (
                <button
                  type="button"
                  className="dash-btn dash-btn--outline"
                  disabled={photoBusy}
                  onClick={() => {
                    setPhotoError('');
                    setPhotoNotice('');
                    setPhotoCrop({ x: 0, y: 0, zoom: 1 });
                    setAdjustingExisting((prev) => !prev);
                  }}
                >
                  {adjustingExisting ? 'Batal Atur Posisi' : 'Atur Posisi Foto'}
                </button>
              )}
            </div>
          </form>

          {onSaveCover && (
            <ProviderCoverForm profile={profile} onSave={onSaveCover} onRemove={onRemoveCover} />
          )}

          <form className="provider-settings-form" noValidate onSubmit={handleProfileSubmit}>
            <div className="provider-form-grid">
              <div className="form-field">
                <label htmlFor={`${id}-name`} className="form-label">
                  Nama tampil *
                </label>
                <input
                  id={`${id}-name`}
                  className="form-input"
                  type="text"
                  required
                  value={form.display_name}
                  disabled={profileBusy}
                  onChange={(event) => setField('display_name', event.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor={`${id}-phone`} className="form-label">
                  Nomor telepon (+62)
                </label>
                <input
                  id={`${id}-phone`}
                  className="form-input"
                  type="tel"
                  placeholder="+6281234567890"
                  value={form.phone}
                  disabled={profileBusy}
                  onChange={(event) => setField('phone', event.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor={`${id}-city`} className="form-label">
                  Kota / Kabupaten *
                </label>
                <select
                  id={`${id}-city`}
                  className="form-input"
                  required
                  value={form.city}
                  disabled={profileBusy}
                  onChange={(event) => setField('city', event.target.value)}
                >
                  <option value="">Pilih Kota / Kabupaten di Jawa Barat</option>
                  {JABAR_CITIES.map((cityName) => (
                    <option key={cityName} value={cityName}>
                      {cityName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor={`${id}-district`} className="form-label">
                  Kecamatan
                </label>
                <input
                  id={`${id}-district`}
                  className="form-input"
                  type="text"
                  value={form.district}
                  disabled={profileBusy}
                  onChange={(event) => setField('district', event.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor={`${id}-radius`} className="form-label">
                  Radius layanan (km)
                </label>
                <input
                  id={`${id}-radius`}
                  className="form-input"
                  type="number"
                  min="1"
                  max="500"
                  value={form.service_radius_km}
                  disabled={profileBusy}
                  onChange={(event) => setField('service_radius_km', event.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor={`${id}-disability`} className="form-label">
                  Catatan aksesibilitas (opsional)
                </label>
                <input
                  id={`${id}-disability`}
                  className="form-input"
                  type="text"
                  maxLength={50}
                  placeholder="Mis. tunarungu / komunikasi via chat"
                  aria-describedby={`${id}-disability-hint`}
                  value={form.disability_type}
                  disabled={profileBusy}
                  onChange={(event) => setField('disability_type', event.target.value)}
                />
                <p id={`${id}-disability-hint`} className="field-hint">
                  Tampil di profil publik dan chat, mis. cara berkomunikasi yang nyaman.{' '}
                  {form.disability_type.length}/50 karakter.
                </p>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor={`${id}-address`} className="form-label">
                Alamat lengkap (privat, terverifikasi melalui peta)
              </label>
              <input
                id={`${id}-address`}
                className="form-input"
                type="text"
                maxLength={500}
                readOnly={!hasPoint}
                placeholder="Klik Pilih Titik di Peta untuk mengisi alamat akurat"
                aria-describedby={`${id}-address-hint`}
                value={form.address_detail}
                disabled={profileBusy}
                onChange={(event) => setField('address_detail', event.target.value)}
              />
              <p id={`${id}-address-hint`} className="field-hint">
                Alamat diisi dan diverifikasi lewat peta agar lokasi layanan akurat.
                {hasPoint && (
                  <>
                    {' '}
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${form.lat}&mlon=${form.lng}#map=17/${form.lat}/${form.lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Cek titik di OpenStreetMap
                    </a>
                    .
                  </>
                )}
              </p>
            </div>

            <div className="provider-location-picker">
              <div className="provider-location-picker__status">
                <MapPinIcon size={18} />
                <span>
                  <strong>
                    {hasPoint
                      ? `Titik peta terpasang (${form.lat.toFixed(4)}, ${form.lng.toFixed(4)}).`
                      : 'Titik lokasi peta belum ditentukan (wajib dipilih agar admin dapat memverifikasi akun Anda).'}
                  </strong>{' '}
                  <span id={`${id}-location-hint`}>
                    Alamat dan titik asli bersifat privat. Publik hanya melihat titik yang
                    dibulatkan ±1 km.
                  </span>
                </span>
              </div>
              <button
                type="button"
                className="dash-btn dash-btn--outline"
                aria-describedby={`${id}-location-hint`}
                disabled={profileBusy}
                onClick={() => setMapOpen(true)}
              >
                {hasPoint ? 'Ubah Titik di Peta' : 'Pilih Titik di Peta'}
              </button>
            </div>

            <div className="form-field">
              <label htmlFor={`${id}-bio`} className="form-label">
                Bio singkat
              </label>
              <textarea
                id={`${id}-bio`}
                className="form-textarea"
                rows={3}
                maxLength={500}
                value={form.bio}
                disabled={profileBusy}
                onChange={(event) => setField('bio', event.target.value)}
              />
            </div>

            <fieldset className="provider-prefs">
              <legend className="form-label">Preferensi komunikasi</legend>
              <div className="provider-prefs__list">
                {COMMUNICATION_PREF_OPTIONS.map((opt) => (
                  <label key={opt.value} className="provider-checkbox">
                    <input
                      type="checkbox"
                      checked={form.communication_prefs.includes(opt.value)}
                      disabled={profileBusy}
                      onChange={() => togglePref(opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {profileError && (
              <p className="form-field__error" role="alert">
                {profileError}
              </p>
            )}
            {profileSuccess && (
              <p className="dash-success" role="status">
                {profileSuccess}
              </p>
            )}

            <div>
              <button type="submit" className="dash-btn dash-btn--primary" disabled={profileBusy}>
                {profileBusy ? 'Menyimpan...' : 'Simpan Profil'}
              </button>
            </div>
          </form>

          <form
            className="provider-settings-form provider-nik-box"
            noValidate
            onSubmit={handleNikSubmit}
          >
            <div className="form-field">
              <label htmlFor={`${id}-nik`} className="form-label">
                NIK (16 digit angka, untuk verifikasi admin)
              </label>
              <input
                id={`${id}-nik`}
                className="form-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={16}
                placeholder="Contoh: 3275011205950001"
                value={nik}
                disabled={nikBusy || nikLocked}
                onChange={(event) => setNik(event.target.value.replace(/\D/g, '').slice(0, 16))}
              />
              <p className="field-hint">
                {nikLocked
                  ? `NIK sudah terverifikasi${profile?.nik_masked ? ` (${profile.nik_masked})` : ''} dan tidak dapat diubah.`
                  : profile?.has_nik
                    ? `NIK sudah tersimpan${profile.nik_masked ? ` (${profile.nik_masked})` : ''}. Isi lagi hanya jika ingin mengganti NIK.`
                    : 'Wajib diisi agar admin dapat memverifikasi akun Anda. Disimpan terenkripsi dan tidak tampil di profil publik.'}
              </p>
            </div>

            {nikError && (
              <p className="form-field__error" role="alert">
                {nikError}
              </p>
            )}
            {nikNotice && (
              <p className="dash-muted" role="status">
                {nikNotice}
              </p>
            )}

            <div>
              <button
                type="submit"
                className="dash-btn dash-btn--outline"
                disabled={nikBusy || nikLocked}
              >
                {nikBusy ? 'Menyimpan NIK...' : profile?.has_nik ? 'Perbarui NIK' : 'Simpan NIK'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section id="pengaturan" className="dash-card dash-panel" aria-labelledby="jadwal-form-title">
        <PanelHead id="jadwal-form-title" title="Pengaturan Jadwal Operasional" />
        <form className="provider-settings-form" noValidate onSubmit={handleScheduleSubmit}>
          <ul className="provider-availability">
            {days.map((row) => (
              <li key={row.day} className="provider-availability__row">
                <div className="provider-availability__head">
                  <label className="provider-checkbox provider-availability__day">
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      disabled={scheduleBusy}
                      onChange={(event) => toggleDay(row.day, event.target.checked)}
                    />
                    <span>{row.label}</span>
                  </label>
                  {row.enabled && row.slots.length < MAX_SLOTS_PER_DAY && (
                    <button
                      type="button"
                      className="dash-btn dash-btn--outline provider-availability__add"
                      aria-label={`Tambah sesi hari ${row.label}`}
                      disabled={scheduleBusy}
                      onClick={() => addSlot(row.day)}
                    >
                      + Sesi
                    </button>
                  )}
                </div>
                <div className="provider-availability__slots">
                  {row.slots.map((slot, index) => (
                    <div key={`${row.day}-${index}`} className="provider-availability__times">
                      <input
                        type="time"
                        className="form-input"
                        aria-label={`Jam mulai ${row.label} sesi ${index + 1}`}
                        value={slot.start_time}
                        disabled={!row.enabled || scheduleBusy}
                        onChange={(event) =>
                          updateSlot(row.day, index, { start_time: event.target.value })
                        }
                      />
                      <span aria-hidden="true">–</span>
                      <input
                        type="time"
                        className="form-input"
                        aria-label={`Jam selesai ${row.label} sesi ${index + 1}`}
                        value={slot.end_time}
                        disabled={!row.enabled || scheduleBusy}
                        onChange={(event) =>
                          updateSlot(row.day, index, { end_time: event.target.value })
                        }
                      />
                      {row.enabled && row.slots.length > 1 && (
                        <button
                          type="button"
                          className="dash-btn dash-btn--danger"
                          aria-label={`Hapus sesi ${index + 1} hari ${row.label}`}
                          disabled={scheduleBusy}
                          onClick={() => removeSlot(row.day, index)}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>

          {scheduleError && (
            <p className="form-field__error" role="alert">
              {scheduleError}
            </p>
          )}
          {scheduleSuccess && (
            <p className="dash-success" role="status">
              {scheduleSuccess}
            </p>
          )}

          <div>
            <button type="submit" className="dash-btn dash-btn--primary" disabled={scheduleBusy}>
              {scheduleBusy ? 'Menyimpan...' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </section>
      <AddressDialog
        open={mapOpen}
        locationOnly
        address={
          hasPoint
            ? {
                id: 'provider-location',
                text: form.address_detail,
                lat: form.lat,
                lng: form.lng,
              }
            : null
        }
        onClose={() => setMapOpen(false)}
        onSave={async ({ text, area, city, district, lat, lng }) => {
          setPhotoNotice('');
          setProfileSuccess('');
          const matchedCity = normalizeJabarCity(city);
          const nextDistrict = (district || area || '').trim().slice(0, 50);
          const patch = {
            address_detail: text,
            lat,
            lng,
            ...(matchedCity ? { city: matchedCity } : {}),
            ...(nextDistrict ? { district: nextDistrict } : {}),
          };
          await onSaveProfile(patch);
          setForm((prev) => ({ ...prev, ...patch }));
          setProfileSuccess('Profil tersimpan.');
          setMapOpen(false);
        }}
      />
    </div>
  );
}
