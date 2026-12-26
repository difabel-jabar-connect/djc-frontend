import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { buildBookingPath } from '@/routes/paths';
import { avatarColorFor, initialsOf } from '@/features/providers/providerAdapters';
import { listProviderReviews } from '@/features/reviews/reviewsApi';
import { useReviewPages } from '@/features/reviews/useReviewPages';
import { formatDateWib, formatRating, formatRupiah } from '@/lib/format';
import Dialog from '@/components/ui/Dialog';
import RatingStars from '@/components/ui/RatingStars';
import {
  ArrowRightIcon,
  CheckBadgeIcon,
  CheckIcon,
  CircleCheckIcon,
  ClockIcon,
  QuoteIcon,
  StarOutlineIcon,
  XIcon,
} from '@/components/ui/icons';
import { PackageArt } from './ProfileArt';

/** a. Tentang */
export function AboutSection({ profile }) {
  return (
    <section id="tentang" className="profile-section" aria-labelledby="tentang-title">
      <h2 id="tentang-title" className="profile-section__title">
        Tentang {profile.name}
      </h2>
      {profile.about.map((paragraph) => (
        <p key={paragraph} className="profile-section__text">
          {paragraph}
        </p>
      ))}
      {profile.quote && (
        <figure className="profile-quote">
          <QuoteIcon className="profile-quote__icon" />
          <div>
            <blockquote>{profile.quote}</blockquote>
            <figcaption>{profile.name}</figcaption>
          </div>
        </figure>
      )}
    </section>
  );
}

/** b. Statistik layanan */
export function StatsSection({ profile }) {
  const stats = [
    profile.stats.completed && {
      value: profile.stats.completed,
      label: 'Pesanan Selesai',
      icon: CircleCheckIcon,
    },
    profile.stats.onTime && { value: profile.stats.onTime, label: 'Tepat Waktu', icon: ClockIcon },
    profile.reviewCount > 0
      ? { value: formatRating(profile.rating), label: 'Rating Layanan', icon: StarOutlineIcon }
      : { value: 'Belum ada', label: 'Ulasan pelanggan', icon: StarOutlineIcon },
  ].filter(Boolean);

  return (
    <section aria-label="Statistik layanan">
      <ul className="profile-stats">
        {stats.map(({ value, label, icon: Icon }) => (
          <li key={label} className="profile-stats__item">
            <span className="icon-tile icon-tile--lg" aria-hidden="true">
              <Icon size={26} />
            </span>
            <span className="profile-stats__text">
              <strong>{value}</strong>
              {label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** c. Jadwal ketersediaan 7 hari ke depan — memilih hari meneruskan tanggal ke pemesanan. */
export function ScheduleSection({ profile, days, selectedDate, onSelectDate, canBook = true }) {
  const first = days[0];
  const last = days[days.length - 1];

  return (
    <section id="jadwal" className="profile-section" aria-labelledby="jadwal-title">
      <div className="profile-section__head">
        <h2 id="jadwal-title" className="profile-section__title">
          Jadwal Ketersediaan
        </h2>
        {canBook && (
          <Link
            to={buildBookingPath(profile.id, { tanggal: selectedDate })}
            className="link-arrow link-arrow--offset"
          >
            Lihat Jadwal Lengkap
            <ArrowRightIcon />
          </Link>
        )}
      </div>
      <div
        role="group"
        aria-label={`Pilih hari layanan, ${first.label} sampai ${last.label}`}
        className="week-days"
      >
        {days.map((day) =>
          day.available ? (
            <button
              key={day.iso}
              type="button"
              className="week-day"
              aria-pressed={selectedDate === day.iso}
              onClick={() => onSelectDate(selectedDate === day.iso ? '' : day.iso)}
            >
              <span className="week-day__name">{day.weekday}</span>{' '}
              <span className="week-day__date">{day.label}</span>{' '}
              {selectedDate === day.iso ? (
                <span className="week-day__status week-day__status--selected">
                  <CheckBadgeIcon size={16} />
                  Dipilih
                </span>
              ) : (
                <span className="week-day__status week-day__status--open">
                  <CheckIcon size={16} />
                  Tersedia
                </span>
              )}
            </button>
          ) : (
            <button key={day.iso} type="button" className="week-day" disabled>
              <span className="week-day__name">{day.weekday}</span>{' '}
              <span className="week-day__date">{day.label}</span>{' '}
              <span className="week-day__status week-day__status--closed">
                <XIcon size={16} />
                Libur<span className="visually-hidden">, tidak tersedia</span>
              </span>
            </button>
          ),
        )}
      </div>
      <div className="info-note">
        <ClockIcon size={22} className="info-note__icon" />
        <div>
          <p className="info-note__title">Jam layanan: {profile.hours}</p>
          <p className="info-note__text">
            Jam yang sudah dipesan orang lain tidak ditawarkan saat memesan.
          </p>
        </div>
      </div>
    </section>
  );
}

/** d. Paket layanan */
export function PackagesSection({ profile, selectedDate, canBook = true }) {
  return (
    <section id="layanan" className="profile-section" aria-labelledby="paket-title">
      <h2 id="paket-title" className="profile-section__title">
        Paket Layanan
      </h2>
      <ul className="card-grid">
        {profile.packages.map((pkg) => (
          <li key={pkg.id} className="package-card">
            {pkg.imageUrl ? (
              <div className="package-card__art package-card__art--photo">
                <img src={pkg.imageUrl} alt={pkg.imageAlt || pkg.title} loading="lazy" />
              </div>
            ) : (
              <div className="package-card__art" aria-hidden="true">
                <PackageArt art={pkg.art} fallbackIcon={profile.categoryIcon} />
              </div>
            )}
            <div className="package-card__head">
              <h3 className="package-card__title">{pkg.title}</h3>
              <p className="package-card__price">
                Mulai dari <strong>{formatRupiah(pkg.priceFrom)}</strong>
                {pkg.priceUnit === 'jam' && <span>/jam</span>}
              </p>
            </div>
            <p className="package-card__desc">{pkg.description}</p>
            {canBook && (
              <Link
                to={buildBookingPath(profile.id, { paket: pkg.id, tanggal: selectedDate })}
                className="btn btn--outline btn--block package-card__cta"
                aria-label={`Pilih layanan ${pkg.title}`}
              >
                Pilih Layanan
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const PORTFOLIO_TYPE_LABEL = {
  work_result: 'Hasil Kerja',
  physical_product: 'Produk Fisik',
};

/** d2. Portofolio hasil kerja / produk fisik */
export function PortfolioSection({ profile }) {
  const items = profile.portfolio ?? [];
  const [selected, setSelected] = useState(null);
  if (!items.length) return null;

  return (
    <section id="portofolio" className="profile-section" aria-labelledby="portofolio-title">
      <h2 id="portofolio-title" className="profile-section__title">
        Portofolio Karya
      </h2>
      <ul className="card-grid">
        {items.map((item) => {
          const typeLabel = PORTFOLIO_TYPE_LABEL[item.item_type] ?? item.item_type;
          return (
            <li key={item.id} className="portfolio-card">
              <img
                src={item.image_url}
                alt={item.image_alt}
                className="portfolio-card__img"
                loading="lazy"
              />
              <div className="portfolio-card__body">
                <span className="portfolio-card__type">{typeLabel}</span>
                <h3 className="portfolio-card__title">{item.title}</h3>
                {item.description && <p className="portfolio-card__desc">{item.description}</p>}
                <button
                  type="button"
                  className="btn btn--outline btn--sm portfolio-card__cta"
                  aria-label={`Lihat detail karya ${item.title}`}
                  onClick={() => setSelected(item)}
                >
                  Lihat Detail
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        labelledBy="portfolio-detail-title"
        className="dialog--portfolio"
      >
        {selected && (
          <div className="portfolio-detail">
            <div className="dialog__head">
              <div className="dialog__head-text">
                <span className="portfolio-card__type">
                  {PORTFOLIO_TYPE_LABEL[selected.item_type] ?? selected.item_type}
                </span>
                <h2 id="portfolio-detail-title" className="dialog__title">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                className="dialog__close"
                aria-label="Tutup detail portofolio"
                onClick={() => setSelected(null)}
              >
                <XIcon size={22} strokeWidth={2} />
              </button>
            </div>
            <figure className="portfolio-detail__figure">
              <img
                src={selected.image_url}
                alt={selected.image_alt}
                className="portfolio-detail__img"
              />
              {selected.image_alt && (
                <figcaption className="portfolio-detail__caption">{selected.image_alt}</figcaption>
              )}
            </figure>
            <div className="portfolio-detail__body">
              <h3 className="portfolio-detail__label">Detail Karya</h3>
              <p className="portfolio-detail__desc">
                {selected.description?.trim() ||
                  'Penyedia belum menambahkan catatan tambahan untuk karya ini.'}
              </p>
            </div>
            <div className="dialog__actions">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setSelected(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}

/** e. Ulasan pelanggan (P4: nama pengulas sudah berupa nama depan + inisial dari backend). */
export function ReviewsSection({ profile }) {
  const fetchPage = useCallback(
    ({ page, signal }) => listProviderReviews(profile.id, { page, signal }),
    [profile.id],
  );
  const { status, items, totalItems, hasMore, loadMore, retry } = useReviewPages(fetchPage);

  return (
    <section id="ulasan" className="profile-section" aria-labelledby="ulasan-title">
      <div className="profile-section__head">
        <h2 id="ulasan-title" className="profile-section__title">
          Ulasan Pelanggan
        </h2>
      </div>
      {items.length > 0 && (
        <ul className="card-grid">
          {items.map((review) => (
            <li key={review.id} className="review-card">
              <div className="review-card__author">
                <span
                  className="review-card__avatar"
                  style={{ backgroundColor: avatarColorFor(review.id) }}
                  aria-hidden="true"
                >
                  {initialsOf(review.reviewer_name)}
                </span>
                <span>
                  <strong>{review.reviewer_name}</strong>
                  <span className="review-card__when">
                    <time dateTime={review.created_at}>{formatDateWib(review.created_at)}</time>
                    {review.service_title ? ` · ${review.service_title}` : ''}
                  </span>
                </span>
              </div>
              <RatingStars value={review.rating} />
              {review.comment && <p className="review-card__text">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}
      {status === 'loading' && (
        <p className="profile-section__empty" role="status">
          Memuat ulasan…
        </p>
      )}
      {status === 'ready' && items.length === 0 && (
        <p className="profile-section__empty">Belum ada ulasan untuk penyedia ini.</p>
      )}
      {status === 'error' && (
        <div className="profile-section__empty" role="alert">
          <p>Ulasan belum bisa dimuat.</p>
          <button type="button" className="btn btn--outline" onClick={retry}>
            Coba lagi
          </button>
        </div>
      )}
      {(status === 'more' || (status === 'ready' && hasMore)) && (
        <div className="profile-section__more">
          <button
            type="button"
            className="btn btn--outline"
            disabled={status === 'more'}
            aria-busy={status === 'more'}
            onClick={loadMore}
          >
            {status === 'more' ? 'Memuat…' : 'Muat lebih banyak ulasan'}
          </button>
          <span className="muted">
            {items.length} dari {totalItems} ulasan
          </span>
        </div>
      )}
    </section>
  );
}
