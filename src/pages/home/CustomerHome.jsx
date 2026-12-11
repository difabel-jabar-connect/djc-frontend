import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { useCustomer } from '@/context/useCustomer';
import {
  findActiveBooking,
  findReviewable,
  formatBookingRange,
  formatDay,
  lastCompletedPerProvider,
  statusLabel,
} from '@/features/booking/customerBookings';
import { isPayable } from '@/features/booking/bookingAdapters';
import { distanceKm, useAddressBook } from '@/features/booking/addressBook';
import { usePublicProviders } from '@/features/search/useProviderSearch';
import { bookingProvider } from '@/features/booking/bookingProvider';
import { getCategory } from '@/features/search/catalog';
import {
  PATHS,
  buildBookingChatPath,
  buildBookingDetailPath,
  buildBookingPath,
} from '@/routes/paths';
import ProviderCard from '@/components/ui/ProviderCard';
import StarRatingInput from '@/components/ui/StarRatingInput';
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  ClockSmallIcon,
  HelpCircleIcon,
  MapIcon,
  MapPinIcon,
  MessageIcon,
  PencilIcon,
  RotateCcwIcon,
  StarOutlineIcon,
} from '@/components/ui/icons';
import FeaturedProvidersSection from './FeaturedProvidersSection';
import ServiceMapSection from './ServiceMapSection';
import RouteMapSection from './RouteMapSection';
import AccessibilitySection from './AccessibilitySection';
import SectionHeader from './SectionHeader';
import { HeroSearchForm, PopularCategories } from './HeroSearch';
import { ProviderAvatar } from '@/pages/customer/BookingParts';
import './customerHome.css';

const PROGRESS_STEPS = [
  { key: 'menunggu_bayar', label: 'Dipesan' },
  { key: 'dibayar', label: 'Dibayar' },
  { key: 'berjalan', label: 'Dikerjakan' },
  { key: 'selesai', label: 'Selesai' },
];

/** Progres 4 langkah pesanan aktif (langkah saat ini ditandai aria-current="step"). */
function BookingProgress({ status }) {
  const current = PROGRESS_STEPS.findIndex((step) => step.key === status);
  return (
    <ol className="order-progress" aria-label="Progres pesanan">
      {PROGRESS_STEPS.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'todo';
        return (
          <li
            key={step.key}
            className={`order-progress__step order-progress__step--${state}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="order-progress__marker" aria-hidden="true">
              {state === 'todo' ? index + 1 : <CheckIcon size={16} strokeWidth={3} />}
            </span>
            <span className="order-progress__label">{step.label}</span>
            {state === 'done' && <span className="visually-hidden">selesai</span>}
            {state === 'current' && <span className="order-progress__now">Saat ini</span>}
          </li>
        );
      })}
    </ol>
  );
}

function ActiveBookingCard({ bookings }) {
  const active = findActiveBooking(bookings);
  const waiting = bookings.filter((b) => b.status === 'menunggu_bayar' && isPayable(b)).length;

  return (
    <section className="active-order" aria-labelledby="active-order-title">
      <div className="active-order__head">
        <h2 id="active-order-title">
          <span className="active-order__icon" aria-hidden="true">
            <CalendarIcon size={22} />
          </span>
          Pesanan Aktif
        </h2>
        <Link to={PATHS.customerBookings} className="active-order__all">
          Lihat Semua
          <span className="visually-hidden"> pesanan</span>
          <ArrowRightIcon size={16} />
        </Link>
      </div>

      {active ? (
        <ActiveBookingBody booking={active} />
      ) : (
        <p className="active-order__empty">
          Belum ada pesanan yang sedang berjalan. Temukan layanan yang Anda butuhkan lewat pencarian
          di samping.
        </p>
      )}

      {waiting > 0 && (
        <Link
          to={`${PATHS.customerBookings}?status=menunggu_bayar`}
          className="active-order__waiting"
        >
          <span className="active-order__waiting-count">
            <ClockSmallIcon size={16} strokeWidth={2.25} />
            {waiting}
          </span>
          <span>pesanan {active ? 'lain ' : ''}menunggu pembayaran</span>
          <ChevronRightIcon size={18} />
        </Link>
      )}
    </section>
  );
}

function ActiveBookingBody({ booking }) {
  const provider = bookingProvider(booking);
  return (
    <>
      <div className="active-order__who">
        <ProviderAvatar provider={provider} />
        <div>
          <p className="active-order__name">{provider.name}</p>
          <p className="active-order__line">
            <BriefcaseIcon size={16} />
            {booking.service}
          </p>
          <p className="active-order__line active-order__line--muted">
            <ClockIcon size={16} />
            {formatBookingRange(booking)}
          </p>
        </div>
        <span className="active-order__status">
          <CheckIcon size={16} strokeWidth={2.5} />
          {statusLabel(booking)}
        </span>
      </div>

      <BookingProgress status={booking.status} />

      <div className="active-order__actions">
        <Link
          to={buildBookingDetailPath(booking.code)}
          className="btn btn--outline"
          aria-label={`Lihat detail pesanan ${booking.code}`}
        >
          Lihat Detail
        </Link>
        <Link
          to={buildBookingChatPath(booking.code)}
          className="btn btn--primary"
          aria-label={`Chat dengan ${provider.name}`}
        >
          <MessageIcon size={18} />
          Chat
        </Link>
      </div>
    </>
  );
}

const hasCoords = (point) =>
  point?.lat != null &&
  point?.lng != null &&
  point.lat !== '' &&
  point.lng !== '' &&
  Number.isFinite(Number(point.lat)) &&
  Number.isFinite(Number(point.lng));

function NearbySection({ user, favorites, onToggleFavorite }) {
  const { status: providerStatus, providers } = usePublicProviders();
  const { status: addressStatus, addresses } = useAddressBook(user);
  const isLoading = addressStatus === 'loading' || providerStatus === 'loading';
  const origin = addresses.find(hasCoords) ?? null;
  const nearby = origin
    ? providers
        .filter(hasCoords)
        .map((provider) => ({ provider, km: distanceKm(origin, provider) }))
        .filter((item) => item.km != null)
        .sort((a, b) => a.km - b.km)
        .slice(0, 3)
    : [];
  const description =
    !isLoading && origin
      ? `Dihitung dari alamat ${origin.label} Anda${origin.area ? ` (${origin.area})` : ''}.`
      : undefined;

  return (
    <section className="home-section home-section--tinted" aria-labelledby="nearby-title">
      <div className="container">
        <div className="featured__head">
          <SectionHeader
            id="nearby-title"
            title="Penyedia Terdekat dari Anda"
            description={description}
          />
          <Link to={PATHS.map} className="link-arrow link-arrow--offset">
            <MapIcon size={20} />
            Lihat di Peta
            <ArrowRightIcon size={18} />
          </Link>
        </div>
        {isLoading ? (
          <p className="nearby-status" role="status">
            Memuat penyedia terdekat…
          </p>
        ) : !origin ? (
          <div className="nearby-empty">
            <p>
              Tambahkan alamat dengan titik peta di Profil Saya untuk melihat penyedia terdekat.
            </p>
            <Link to={PATHS.profile} className="btn btn--outline">
              Atur alamat
            </Link>
          </div>
        ) : providerStatus === 'error' ? (
          <p className="nearby-status" role="status">
            Penyedia terdekat belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.
          </p>
        ) : nearby.length === 0 ? (
          <p className="nearby-status" role="status">
            Belum ada penyedia dengan lokasi di peta.
          </p>
        ) : (
          <ul className="featured__list">
            {nearby.map(({ provider, km }) => (
              <li key={provider.id}>
                <ProviderCard
                  provider={provider}
                  distanceKm={km}
                  showDistrict
                  favorite={favorites.includes(provider.id)}
                  onToggleFavorite={onToggleFavorite}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function QuickReview({ booking }) {
  const navigate = useNavigate();
  const [rating, setRating] = useState(0);
  const provider = bookingProvider(booking);
  const doneAt = booking.history.at(-1).at;

  return (
    <section className="quick-review" aria-labelledby="quick-review-title">
      <h3 id="quick-review-title">
        <StarOutlineIcon size={22} />
        Beri Ulasan
      </h3>
      <div className="quick-review__order">
        <ProviderAvatar provider={provider} size={48} />
        <span>
          <strong>
            {booking.service} – {provider.name}
          </strong>
          <span className="quick-review__done">
            <CheckCircleIcon size={16} strokeWidth={2.25} />
            Selesai {formatDay(doneAt)}
          </span>
        </span>
      </div>
      <fieldset className="quick-review__rating">
        <legend id="quick-review-legend">Bagaimana layanannya?</legend>
        <StarRatingInput
          value={rating}
          onChange={setRating}
          labelledBy="quick-review-legend"
          describe={false}
        />
      </fieldset>
      <button
        type="button"
        className="btn btn--primary btn--block"
        onClick={() =>
          navigate(buildBookingDetailPath(booking.code, { ulasan: rating || 'tulis' }))
        }
      >
        <PencilIcon size={18} />
        Tulis Ulasan
      </button>
      <p className="quick-review__note">Ulasan Anda membantu alumni difabel berkembang.</p>
    </section>
  );
}

function ActivitySection({ bookings }) {
  const reorders = lastCompletedPerProvider(bookings).slice(0, 3);
  const reviewable = findReviewable(bookings);
  if (!reorders.length && !reviewable) return null;

  return (
    <section className="home-section" aria-labelledby="activity-title">
      <div className="container">
        <SectionHeader
          id="activity-title"
          title="Lanjutkan dari pesanan sebelumnya"
          description="Pesan ulang layanan favorit atau beri ulasan untuk pesanan yang sudah selesai."
        />
        <div className="activity">
          {reorders.length > 0 && (
            <section className="reorder" aria-labelledby="reorder-title">
              <h3 id="reorder-title">
                <RotateCcwIcon size={22} />
                Pesan Lagi
              </h3>
              <ul>
                {reorders.map((booking) => {
                  const provider = bookingProvider(booking);
                  const category = getCategory(provider.categorySlug);
                  return (
                    <li key={booking.code}>
                      <span className="reorder__icon" aria-hidden="true">
                        <img src={category?.icon} alt="" width="24" height="24" />
                      </span>
                      <span className="reorder__text">
                        <strong>{booking.service}</strong>
                        <span>
                          {provider.name} · terakhir {formatDay(booking.date)}
                        </span>
                      </span>
                      <Link
                        to={buildBookingPath(provider.id)}
                        className="btn btn--outline"
                        aria-label={`Pesan lagi ${booking.service} dari ${provider.name}`}
                      >
                        Pesan Lagi
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {reviewable && <QuickReview booking={reviewable} />}
        </div>
      </div>
    </section>
  );
}

/** Beranda setelah pelanggan masuk (desain "Beranda — Login"). */
export default function CustomerHome() {
  const { user } = useAuth();
  const { bookings, favorites, toggleFavorite } = useCustomer();
  const [city, setCity] = useState(user.city ?? '');
  const selectRef = useRef(null);

  return (
    <>
      <section className="hero hero--full hero--personal" aria-labelledby="hero-title">
        <div className="container hero__inner hero__inner--personal">
          <div className="hero__content">
            <button
              type="button"
              className="hero__location"
              onClick={() => selectRef.current?.focus()}
            >
              <MapPinIcon size={18} strokeWidth={2.25} />
              {city ? `${city}, Jawa Barat` : 'Semua lokasi'} ·{' '}
              <span className="hero__location-change">
                Ubah<span className="visually-hidden"> lokasi</span>
              </span>
            </button>
            <h1 id="hero-title" className="hero__title hero__title--personal">
              <span>Halo, {user.firstName}!</span>
              <span className="hero__title-accent">Butuh layanan apa hari ini?</span>
            </h1>
            <p className="hero__lead">
              Temukan penyedia terdekat dari lokasi Anda dan pesan langsung dalam beberapa langkah.
            </p>
            <HeroSearchForm city={city} onCityChange={setCity} selectRef={selectRef} />
            <PopularCategories />
          </div>
          <ActiveBookingCard bookings={bookings} />
        </div>
      </section>

      {/* Urutan mengikuti Beranda umum: peta SIG → rute → penyedia unggulan, lalu bagian
          khusus akun (terdekat & aktivitas) sebelum aksesibilitas. */}
      <ServiceMapSection />
      <RouteMapSection />
      <FeaturedProvidersSection favorites={favorites} onToggleFavorite={toggleFavorite} />
      <NearbySection user={user} favorites={favorites} onToggleFavorite={toggleFavorite} />
      <ActivitySection bookings={bookings} />
      <AccessibilitySection />

      <section className="container help-banner-wrap" aria-label="Bantuan">
        <div className="help-banner">
          <span className="help-banner__icon" aria-hidden="true">
            <HelpCircleIcon size={26} />
          </span>
          <p>
            <strong>Butuh bantuan memesan?</strong> Lihat panduan atau hubungi kami.
          </p>
          <Link to={PATHS.about} className="btn btn--outline">
            Pusat Bantuan
          </Link>
        </div>
      </section>
    </>
  );
}
