import { Link } from 'react-router';
import { formatRating } from '@/lib/format';
import { formatLongDate } from '@/features/booking/schedule';
import {
  isHourly,
  normalizePhone,
  priceLabel,
  providerLocationText,
  serviceModeOf,
  timeLabel,
} from '@/features/booking/bookingDraft';
import { PAYMENT_WINDOW_MINUTES } from '@/features/booking/payment';
import { PATHS } from '@/routes/paths';
import {
  CalendarIcon,
  InfoIcon,
  MapPinIcon,
  NoteIcon,
  StarFilledIcon,
  UserIcon,
} from '@/components/ui/icons';
import { ProviderAvatar } from '@/pages/customer/BookingParts';
import { CostBreakdown } from './OrderSummary';
import { StepHeading } from './StepParts';

function ReviewRow({ label, onEdit, editLabel, children }) {
  return (
    <div className="review-row">
      <dt>{label}</dt>
      <dd>
        <div className="review-row__value">{children}</div>
        <button type="button" className="text-action" aria-label={editLabel} onClick={onEdit}>
          Ubah
        </button>
      </dd>
    </div>
  );
}

/** Langkah 4 — periksa kembali lalu lanjut ke halaman pembayaran. */
export default function StepReview({
  profile,
  pkg,
  user,
  draft,
  date,
  hours,
  address,
  total,
  update,
  errors,
  goTo,
}) {
  const hourly = isHourly(pkg);
  const phone = user.phone ?? `+62 ${normalizePhone(draft.phone)}`;
  const agreeError = errors['booking-agree'];

  return (
    <>
      <StepHeading
        step={4}
        title="Periksa Kembali Pesanan Anda"
        description="Pastikan semua detail sudah benar sebelum melanjutkan ke pembayaran."
      />

      <div className="review-grid">
        <section className="booking-card review-card" aria-label="Ringkasan pesanan">
          <dl>
            <ReviewRow label="Layanan" editLabel="Ubah layanan" onEdit={() => goTo(1)}>
              <div className="review-provider">
                <ProviderAvatar provider={profile} />
                <span>
                  <strong>{profile.name}</strong>
                  <span className="review-provider__rating">
                    {profile.reviewCount > 0 ? (
                      <>
                        <StarFilledIcon size={15} className="text-star" />
                        <span className="visually-hidden">Rating</span>
                        <strong>{formatRating(profile.rating)}</strong>({profile.reviewCount}{' '}
                        ulasan)
                      </>
                    ) : (
                      'Belum ada ulasan'
                    )}
                  </span>
                  <span>
                    {pkg.title} · {priceLabel(pkg)}
                  </span>
                </span>
              </div>
            </ReviewRow>
            <ReviewRow label="Jadwal" editLabel="Ubah jadwal" onEdit={() => goTo(2)}>
              <span className="review-value">
                <CalendarIcon />
                {formatLongDate(date)} · {timeLabel(draft.start, hours, hourly)}
              </span>
            </ReviewRow>
            {serviceModeOf(pkg) === 'at_customer' ? (
              <ReviewRow label="Alamat" editLabel="Ubah alamat" onEdit={() => goTo(3)}>
                <span className="review-value">
                  <MapPinIcon />
                  {address.label === 'Alamat lain'
                    ? address.text
                    : `${address.label} – ${address.text}`}
                </span>
              </ReviewRow>
            ) : (
              <ReviewRow label="Lokasi" editLabel="Ubah layanan" onEdit={() => goTo(1)}>
                <span className="review-value">
                  <MapPinIcon />
                  {providerLocationText(profile)}
                </span>
              </ReviewRow>
            )}
            <ReviewRow label="Catatan" editLabel="Ubah catatan" onEdit={() => goTo(3)}>
              <span className="review-value">
                <NoteIcon />
                {draft.note.trim() || <span className="muted">Tidak ada catatan</span>}
              </span>
            </ReviewRow>
            <ReviewRow label="Data Pemesan" editLabel="Ubah data pemesan" onEdit={() => goTo(3)}>
              <span className="review-value">
                <UserIcon />
                {user.name} · {phone}
              </span>
            </ReviewRow>
          </dl>
        </section>

        <div className="review-side">
          <section className="booking-card" aria-labelledby="rincian-title">
            <h3 id="rincian-title" className="booking-card__title">
              Rincian Biaya
            </h3>
            <CostBreakdown pkg={pkg} hours={hours} total={total} />
            <p className="field-hint field-hint--icon">
              <InfoIcon size={18} />
              <span>Total ini yang kamu bayar. Tidak ada tagihan tambahan setelah layanan.</span>
            </p>
          </section>

          <section className="booking-card" aria-labelledby="bayar-title">
            <h3 id="bayar-title" className="booking-card__title">
              Pembayaran
            </h3>
            <p className="field-hint field-hint--icon">
              <InfoIcon size={18} />
              <span>
                Bayar lewat halaman pembayaran yang aman setelah menekan <strong>Bayar</strong>.
                Selesaikan dalam {PAYMENT_WINDOW_MINUTES} menit; jadwal ditahan untukmu selama itu.
              </span>
            </p>
            <p className="field-hint field-hint--icon">
              <InfoIcon size={18} />
              <span>
                Uang diteruskan ke penyedia setelah layanan selesai. Bila pesanan dibatalkan setelah
                dibayar, dana dikembalikan penuh.
              </span>
            </p>
          </section>

          <div>
            <label
              htmlFor="booking-agree"
              className={`agree-box${agreeError ? ' agree-box--invalid' : ''}`}
            >
              <input
                id="booking-agree"
                type="checkbox"
                checked={draft.agree}
                onChange={(event) => update({ agree: event.target.checked })}
                aria-invalid={Boolean(agreeError)}
                aria-describedby={agreeError ? 'booking-agree-error' : undefined}
              />
              <span>
                Saya menyetujui <Link to={`${PATHS.about}#syarat`}>Syarat &amp; Ketentuan</Link> dan{' '}
                <Link to={`${PATHS.about}#privasi`}>Kebijakan Privasi</Link> Difabel Jabar Connect.
              </span>
            </label>
            {agreeError && (
              <p id="booking-agree-error" className="field-error">
                {agreeError}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
