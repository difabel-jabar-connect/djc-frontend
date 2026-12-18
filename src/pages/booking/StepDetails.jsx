import { useState } from 'react';
import { Link } from 'react-router';
import {
  DEFAULT_RADIUS_KM,
  NOTE_MAX,
  hasPin,
  providerLocationText,
  serviceModeOf,
} from '@/features/booking/bookingDraft';
import {
  addAddress,
  addressLine,
  distanceKm,
  useAddressBook,
} from '@/features/booking/addressBook';
import { PATHS } from '@/routes/paths';
import {
  BuildingIcon,
  CheckCircleIcon,
  HomeIcon,
  InfoIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  PlusIcon,
  SpinnerIcon,
} from '@/components/ui/icons';
import AddressDialog from '@/components/address/AddressDialog';
import { StepHeading } from './StepParts';

/** Ikon per label alamat (alamat contoh memakai id rumah/kantor). */
const ADDRESS_ICONS = {
  rumah: HomeIcon,
  Rumah: HomeIcon,
  kantor: BuildingIcon,
  Kantor: BuildingIcon,
};
const iconOf = (address) => ADDRESS_ICONS[address.label] ?? ADDRESS_ICONS[address.id] ?? MapPinIcon;
const PIN_PATH = 'M0 0 C-2 -7 -14 -14 -14 -26 A14 14 0 1 1 14 -26 C14 -14 2 -7 0 0 Z';

/** Peta mini: titik penyedia + radius layanan, dan alamat terpilih (ilustrasi, bukan peta asli). */
function AreaMap({ providerName, address, radiusKm, ack, onAck, ackError }) {
  const center = { x: 309, y: 100 };
  const radius = 74;
  const offset = (Math.min(address.distanceKm, radiusKm * 1.6) / radiusKm) * radius;
  const pin = { x: center.x + offset * 0.83, y: center.y + offset * 0.56 };
  const inside = address.distanceKm <= radiusKm;
  const kmText = address.distanceKm.toLocaleString('id-ID');
  const label = `${address.label} (Anda)`;
  const labelWidth = label.length * 8 + 24;

  return (
    <>
      <svg
        className="area-map"
        viewBox="0 0 736 200"
        role="img"
        aria-label={`Peta mini: alamat ${address.label} Anda berada ${inside ? 'di dalam' : 'di luar'} radius layanan penyedia, sekitar ${kmText} km.`}
      >
        <rect width="736" height="200" rx="12" fill="#eaeff5" />
        <g fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round">
          <path d="M0 140 C184 110 368 170 736 120" />
          <path d="M220.8 0 C257.6 80 184 140 235.5 200" />
          <path d="M456.3 0 L515.2 200" />
        </g>
        <circle
          cx={center.x}
          cy={center.y}
          r={radius}
          fill="#3b7dd8"
          fillOpacity="0.1"
          stroke="#1d5a9e"
          strokeWidth="2.5"
          strokeDasharray="7 7"
        />
        <circle cx={center.x} cy={center.y} r="9" fill="#3b7dd8" stroke="#fff" strokeWidth="3" />
        <rect x="177" y="88" width="114" height="24" rx="8" fill="#fff" stroke="#a9c3e4" />
        <text
          x="234"
          y="105"
          textAnchor="middle"
          fontFamily="Atkinson Hyperlegible Next, system-ui, sans-serif"
          fontSize="13"
          fontWeight="700"
          fill="#1d5a9e"
        >
          {providerName} (Penyedia)
        </text>
        <g transform={`translate(${pin.x} ${pin.y})`}>
          <path d={PIN_PATH} fill="#0b3c6e" stroke="#fff" strokeWidth="3" />
          <circle cx="0" cy="-26" r="5" fill="#fff" />
        </g>
        <rect x={pin.x + 16} y={pin.y - 30} width={labelWidth} height="26" rx="9" fill="#0b3c6e" />
        <text
          x={pin.x + 16 + labelWidth / 2}
          y={pin.y - 12}
          textAnchor="middle"
          fontFamily="Atkinson Hyperlegible Next, system-ui, sans-serif"
          fontSize="14"
          fontWeight="700"
          fill="#fff"
        >
          {label}
        </text>
      </svg>
      <p className="area-map__legend">
        <span>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 22 C11 19 5 15 5 10 A7 7 0 1 1 19 10 C19 15 13 19 12 22 Z"
              fill="#0b3c6e"
            />
          </svg>
          Alamat Anda
        </span>
        <span>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="6" fill="#3b7dd8" />
          </svg>
          Penyedia
        </span>
        <span>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="#1d5a9e"
              strokeWidth="2"
              strokeDasharray="3 3"
            />
          </svg>
          Area layanan penyedia
        </span>
      </p>
      <p className={`area-status${inside ? '' : ' area-status--outside'}`} role="status">
        <MapPinIcon size={18} strokeWidth={2.25} />
        {inside
          ? `Dalam area layanan penyedia (±${kmText} km)`
          : `Di luar area layanan penyedia (±${kmText} km, radius ${radiusKm} km).`}
      </p>
      {!inside && (
        <>
          <div className="distance-ack">
            <input
              id="booking-distance"
              type="checkbox"
              checked={ack}
              onChange={(e) => onAck(e.target.checked)}
              aria-invalid={ackError ? true : undefined}
              aria-describedby={ackError ? 'booking-distance-error' : undefined}
            />
            <label htmlFor="booking-distance">
              Saya mengerti lokasi saya di luar area layanan penyedia. Penyedia bisa membatalkan
              pesanan, dan dana kembali penuh.
            </label>
          </div>
          {ackError && (
            <p id="booking-distance-error" className="field-error">
              {ackError}
            </p>
          )}
        </>
      )}
    </>
  );
}

/** Langkah 3 — data pemesan, alamat layanan (pilih / tambah lewat pop-up peta), catatan. */
export default function StepDetails({ profile, user, draft, update, errors }) {
  const [adding, setAdding] = useState(false);
  const { status: addressStatus, addresses } = useAddressBook(user);
  const saved = addresses.find((a) => a.id === draft.addressId);
  const radiusKm = profile.serviceRadiusKm ?? DEFAULT_RADIUS_KM;
  const phoneError = errors['booking-phone'];
  const addressError = errors['booking-address'];
  // Layanan di lokasi pelanggan wajib memakai alamat bertitik peta (backend B1, issue #52).
  const needsPin =
    serviceModeOf(profile.packages.find((p) => p.id === draft.packageId)) === 'at_customer';
  const providerPoint = { lat: profile.lat, lng: profile.lng };
  const savedDistance = saved ? (distanceKm(providerPoint, saved) ?? saved.distanceKm) : undefined;

  // Gagal simpan dilempar ke pop-up (pesan error di sana); berhasil → tutup & pilih.
  const saveAddress = async (address) => {
    const entry = await addAddress(user, address);
    setAdding(false);
    update({ addressId: entry.id });
    // Kembalikan fokus ke alamat yang baru dipilih.
    requestAnimationFrame(() => document.getElementById(`alamat-${entry.id}`)?.focus());
  };

  return (
    <>
      <StepHeading
        step={3}
        title="Detail Pesanan"
        description={
          needsPin
            ? 'Pastikan alamat dan data kontak sudah benar.'
            : 'Pastikan data kontak sudah benar.'
        }
      />

      <section className="booking-card" aria-labelledby="s-pemesan">
        <h3 id="s-pemesan" className="booking-card__title">
          Data Pemesan
        </h3>
        <div className="customer-box">
          <span className="booking-avatar" style={{ '--avatar-size': '56px' }} aria-hidden="true">
            {user.initials}
          </span>
          <div>
            <p className="customer-box__name">{user.name}</p>
            <p className="customer-box__contacts">
              {user.phone && (
                <span>
                  <PhoneIcon size={18} />
                  <span className="visually-hidden">Telepon </span>
                  {user.phone}
                </span>
              )}
              {user.email && (
                <span>
                  <MailIcon size={18} />
                  <span className="visually-hidden">Email </span>
                  {user.email}
                </span>
              )}
            </p>
          </div>
        </div>
        {!user.phone && (
          <div className="field">
            <label htmlFor="booking-phone" className="field-label">
              Nomor HP{' '}
              <span className="field-required" aria-hidden="true">
                *
              </span>
              <span className="visually-hidden">(wajib)</span>
            </label>
            <div className={`input-shell${phoneError ? ' input-shell--invalid' : ''}`}>
              <span className="input-shell__prefix" aria-hidden="true">
                +62
              </span>
              <input
                id="booking-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                className="input-shell__control"
                placeholder="81234567890"
                value={draft.phone}
                onChange={(event) => update({ phone: event.target.value })}
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? 'booking-phone-error' : undefined}
              />
            </div>
            {phoneError && (
              <p id="booking-phone-error" className="field-error">
                {phoneError}
              </p>
            )}
          </div>
        )}
        <p className="field-hint field-hint--icon">
          <InfoIcon size={18} />
          Komunikasi dengan penyedia lewat fitur Chat di aplikasi. Nomor HP hanya dipakai bila
          darurat.
        </p>
      </section>

      {needsPin ? (
        <section className="booking-card" aria-labelledby="s-alamat">
          <div className="booking-card__head">
            <h3 id="s-alamat" className="booking-card__title">
              Alamat Layanan
            </h3>
            {addresses.length > 0 && (
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setAdding(true)}
              >
                <PlusIcon size={18} strokeWidth={2.5} />
                Tambah alamat
              </button>
            )}
          </div>
          {addresses.length === 0 && addressStatus === 'loading' ? (
            <p id="booking-address" tabIndex={-1} className="field-hint" role="status">
              <SpinnerIcon size={16} className="spin" />
              Memuat alamat tersimpan…
            </p>
          ) : addresses.length > 0 ? (
            <fieldset className="address-fieldset">
              <legend id="booking-address-legend" className="field-label">
                Pilih alamat{' '}
                <span className="field-required" aria-hidden="true">
                  *
                </span>
                <span className="visually-hidden">(wajib)</span>
              </legend>
              <div
                className="address-options"
                id="booking-address"
                role="radiogroup"
                aria-labelledby="booking-address-legend"
                aria-describedby={addressError ? 'booking-address-error' : undefined}
                aria-invalid={Boolean(addressError)}
                tabIndex={-1}
              >
                {addresses.map((address) => {
                  const Icon = iconOf(address);
                  const checked = draft.addressId === address.id;
                  return (
                    <label key={address.id} className="address-option">
                      <input
                        id={`alamat-${address.id}`}
                        type="radio"
                        name="alamat"
                        value={address.id}
                        checked={checked}
                        onChange={() => update({ addressId: address.id })}
                      />
                      <span className="address-option__body">
                        <span className="address-option__head">
                          <Icon size={18} />
                          <strong>{address.label}</strong>
                          {address.primary && <span className="address-badge">Utama</span>}
                        </span>
                        <span className="address-option__text">{addressLine(address)}</span>
                        {needsPin && !hasPin(address) && (
                          <span className="address-option__nopin">
                            <span className="visually-hidden">. </span>
                            Belum ada titik peta
                          </span>
                        )}
                        {checked && (
                          <span className="address-option__chosen">
                            <CheckCircleIcon size={16} strokeWidth={2.25} />
                            Dipilih
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <div className="address-empty">
              <p>
                Belum ada alamat tersimpan. Tambahkan alamat lokasi layanan dan pilih titiknya di
                peta.
              </p>
              <button
                id="booking-address"
                type="button"
                className="address-empty__add"
                onClick={() => setAdding(true)}
                aria-describedby={addressError ? 'booking-address-error' : undefined}
              >
                <span className="address-empty__plus" aria-hidden="true">
                  <PlusIcon size={22} strokeWidth={2.5} />
                </span>
                Tambah alamat
              </button>
            </div>
          )}
          {addressError && (
            <p id="booking-address-error" className="field-error">
              {addressError}
            </p>
          )}
          {addresses.length > 0 && (
            <p className="field-hint">
              Ubah atau hapus alamat di <Link to={PATHS.profile}>Profil Saya</Link>.
            </p>
          )}

          {saved && savedDistance != null && (
            <AreaMap
              providerName={profile.name.split(' ')[0]}
              address={{ ...saved, distanceKm: savedDistance }}
              radiusKm={radiusKm}
              ack={Boolean(draft.distanceAck)}
              onAck={(value) => update({ distanceAck: value })}
              ackError={errors['booking-distance']}
            />
          )}
          <AddressDialog
            open={adding}
            initialCenter={
              hasPin(saved) ? saved : hasPin(providerPoint) ? providerPoint : undefined
            }
            onSave={saveAddress}
            onClose={() => setAdding(false)}
          />
        </section>
      ) : (
        <section className="booking-card" aria-labelledby="s-lokasi">
          <h3 id="s-lokasi" className="booking-card__title">
            Lokasi Layanan
          </h3>
          <p className="field-hint field-hint--icon">
            <MapPinIcon size={18} />
            {providerLocationText(profile)}. Alamat lengkap penyedia tampil di detail pesanan
            setelah pembayaran berhasil.
          </p>
        </section>
      )}

      <section className="booking-card" aria-labelledby="s-catatan">
        <h3 id="s-catatan" className="booking-card__title">
          Catatan untuk Penyedia <span className="booking-card__optional">(Opsional)</span>
        </h3>
        <div className="field">
          <label htmlFor="catatan" className="field-label">
            Catatan untuk penyedia
          </label>
          <div className="input-shell input-shell--area">
            <textarea
              id="catatan"
              rows={5}
              maxLength={NOTE_MAX}
              className="input-shell__control"
              placeholder="Contoh: fokus bersihkan dapur dan kamar mandi, ada kucing di rumah."
              value={draft.note}
              onChange={(event) => update({ note: event.target.value })}
              aria-describedby="catatan-count"
            />
          </div>
          <p id="catatan-count" className="field-count">
            {draft.note.length}/{NOTE_MAX} karakter
          </p>
        </div>
      </section>
    </>
  );
}
