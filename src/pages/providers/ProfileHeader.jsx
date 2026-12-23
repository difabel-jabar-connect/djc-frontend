import { Link } from 'react-router';
import { buildBookingPath, PATHS } from '@/routes/paths';
import { formatRating, formatRupiah } from '@/lib/format';
import { COMMUNICATION_PREF_OPTIONS } from '@/features/dashboard/providerDashboardAdapters';
import {
  AwardIcon,
  BriefcaseIcon,
  CalendarIcon,
  ClockIcon,
  ChatIcon,
  CreditCardIcon,
  GraduationIcon,
  MapPinIcon,
  MessageIcon,
  ShieldCheckIcon,
  StarFilledIcon,
  WalletIcon,
} from '@/components/ui/icons';

const PREF_LABELS = Object.fromEntries(
  COMMUNICATION_PREF_OPTIONS.map(({ value, label }) => [value, label]),
);

/** Section 3. HEADER PROFIL — kartu identitas penyedia + ringkasan di kanan. */
export default function ProfileHeader({ profile, selectedDate, canBook = true }) {
  const bookingHref = buildBookingPath(profile.id, { tanggal: selectedDate });
  const summary = [
    {
      label: 'Harga mulai',
      value: formatRupiah(profile.priceFrom),
      icon: WalletIcon,
      emphasis: true,
    },
    { label: 'Area layanan', value: profile.serviceAreas.join(', '), icon: MapPinIcon },
    profile.skills?.length > 0 && {
      label: 'Keahlian',
      value: profile.skills.map((skill) => skill.name).join(', '),
      icon: BriefcaseIcon,
    },
    profile.communicationPrefs?.length > 0 && {
      label: 'Preferensi komunikasi',
      value: profile.communicationPrefs.map((pref) => PREF_LABELS[pref] ?? pref).join(', '),
      icon: ChatIcon,
    },
    profile.experience && { label: 'Pengalaman', value: profile.experience, icon: AwardIcon },
    {
      label: 'Pembayaran',
      value:
        'Bayar lewat platform saat memesan; dana diteruskan ke penyedia setelah layanan selesai.',
      icon: CreditCardIcon,
    },
  ].filter(Boolean);

  return (
    <section className="container profile-top" aria-labelledby="nama-penyedia">
      <div className="profile-card">
        <div className="profile-card__banner">
          {profile.coverUrl && (
            <img
              src={profile.coverUrl}
              alt={profile.coverAlt || `Foto sampul ${profile.name}`}
              className="profile-card__cover"
            />
          )}
          <span className="profile-card__alumni-badge">
            <GraduationIcon size={18} />
            Alumni PPSGHD Jawa Barat
          </span>
          {profile.photoUrl ? (
            <img
              src={profile.photoUrl}
              alt={profile.photoAlt || profile.name}
              className="profile-card__avatar profile-card__avatar--img"
            />
          ) : (
            <span
              className="profile-card__avatar"
              style={{ backgroundColor: profile.avatarColor }}
              aria-hidden="true"
            >
              {profile.initials}
            </span>
          )}
        </div>

        <div className="profile-card__body">
          <div className="profile-card__identity">
            <h1 id="nama-penyedia" className="profile-card__name">
              {profile.name}
            </h1>
            <div className="profile-card__badges">
              {profile.verified && (
                <span className="pill">
                  <ShieldCheckIcon size={16} strokeWidth={2.25} />
                  Penyedia Layanan Terverifikasi
                </span>
              )}
              {profile.online && (
                <span className="pill pill--success">
                  <span className="status-dot" aria-hidden="true" />
                  Online
                </span>
              )}
            </div>
            <ul className="profile-card__meta">
              <li>
                {profile.reviewCount > 0 ? (
                  <>
                    <StarFilledIcon size={18} className="text-star" />
                    <span className="visually-hidden">Rating</span>
                    <strong>{formatRating(profile.rating)}</strong>({profile.reviewCount} ulasan)
                  </>
                ) : (
                  'Belum ada ulasan'
                )}
              </li>
              <li>
                {profile.categoryIcon && (
                  <img src={profile.categoryIcon} alt="" width="18" height="18" />
                )}
                <span className="visually-hidden">Kategori: </span>
                {profile.categoryLabel}
              </li>
              <li>
                <MapPinIcon size={18} />
                <span className="visually-hidden">Lokasi: </span>
                {profile.city}, Jawa Barat
              </li>
              {profile.responseTime && (
                <li>
                  <ClockIcon size={18} />
                  {profile.responseTime}
                </li>
              )}
            </ul>
          </div>

          {profile.alumniNote && (
            <div className="profile-card__note">
              <span className="icon-tile icon-tile--primary" aria-hidden="true">
                <GraduationIcon size={22} />
              </span>
              <div>
                <p className="profile-card__note-title">Alumni UPTD PPSGHD Jawa Barat</p>
                <p className="profile-card__note-text">{profile.alumniNote}</p>
              </div>
            </div>
          )}

          <div className="profile-card__actions">
            {canBook && (
              <Link to={bookingHref} className="btn btn--primary btn--md">
                <CalendarIcon strokeWidth={2.25} />
                Pesan Sekarang
              </Link>
            )}
            <Link to={`${PATHS.about}#kontak`} className="btn btn--outline btn--md">
              <MessageIcon strokeWidth={2.25} />
              Hubungi Pengelola
            </Link>
          </div>
          <p className="profile-card__hint">
            Chat dengan penyedia tersedia setelah pesanan dibayar.
          </p>
        </div>
      </div>

      <aside className="profile-summary" aria-labelledby="ringkasan-title">
        <h2 id="ringkasan-title" className="side-card__title">
          Ringkasan Profil
        </h2>
        <dl className="profile-summary__list">
          {summary.map(({ label, value, icon: Icon, emphasis }) => (
            <div key={label} className="profile-summary__item">
              <dt>
                <span className="icon-tile" aria-hidden="true">
                  <Icon size={22} />
                </span>
                {label}
              </dt>
              <dd className={emphasis ? 'profile-summary__price' : undefined}>{value}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </section>
  );
}
