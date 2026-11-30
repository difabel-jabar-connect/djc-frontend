import { useCallback } from 'react';
import { Link } from 'react-router';
import RatingStars from '@/components/ui/RatingStars';
import { PanelHead, StatusBadge } from '@/components/dashboard/DashboardWidgets';
import { ArrowRightIcon } from '@/components/ui/icons';
import { listOwnReviews } from '@/features/reviews/reviewsApi';
import { useReviewPages } from '@/features/reviews/useReviewPages';
import { formatDateWib, formatRating } from '@/lib/format';
import { buildProviderPath } from '@/routes/paths';

const fetchOwnReviews = ({ page, signal }) => listOwnReviews({ page, signal });

function ReviewItem({ review }) {
  return (
    <li className="provider-reviews__item">
      <div className="provider-reviews__head">
        <span className="provider-reviews__who">
          <strong>{review.reviewer_name}</strong>
          <span className="dash-muted">
            <time dateTime={review.created_at}>{formatDateWib(review.created_at)}</time>
            {review.service_title && ` · ${review.service_title}`}
            {review.booking_code && ` · ${review.booking_code}`}
          </span>
        </span>
        <StatusBadge tone={review.is_hidden ? 'neutral' : 'success'}>
          {review.is_hidden ? 'Disembunyikan admin' : 'Tampil publik'}
        </StatusBadge>
      </div>
      <RatingStars value={review.rating} size={16} />
      <p className="provider-reviews__text">
        {review.comment || <span className="dash-muted">Tanpa komentar tertulis.</span>}
      </p>
      {review.is_hidden && (
        <p className="provider-reviews__reason">
          <strong>Alasan disembunyikan:</strong>{' '}
          {review.hidden_reason || 'Tidak ada alasan yang dicatat.'}
        </p>
      )}
    </li>
  );
}

/** Ulasan pelanggan (`#ulasan`): ringkasan rating + riwayat lengkap dari GET /provider/reviews. */
export default function ProviderReviewsPanel({ live, profile }) {
  const fetchPage = useCallback((args) => fetchOwnReviews(args), []);
  const { status, items, totalItems, hasMore, loadMore, retry } = useReviewPages(fetchPage, {
    enabled: live,
  });

  return (
    <section id="ulasan" className="dash-card dash-panel" aria-labelledby="ulasan-title">
      <PanelHead id="ulasan-title" title="Ulasan Pelanggan">
        <Link to={`${buildProviderPath(profile.id)}#ulasan`} className="dash-panel__link">
          Lihat di profil publik
          <ArrowRightIcon size={16} />
        </Link>
      </PanelHead>
      <div className="provider-reviews-summary">
        <div className="provider-reviews-summary__score">
          <strong>{formatRating(profile.rating)}</strong>
          <RatingStars value={profile.rating} size={20} />
          <span className="dash-muted">Berdasarkan {profile.reviewCount} ulasan pelanggan</span>
        </div>
        <p className="dash-panel__note">
          Pelanggan dapat memberikan ulasan setelah pesanan berstatus <strong>Selesai</strong>.
          Ulasan yang disembunyikan admin tidak dihitung dalam rating Anda.
        </p>
      </div>

      {live && (
        <>
          {items.length > 0 && (
            <ul className="provider-reviews" aria-label="Riwayat ulasan">
              {items.map((review) => (
                <ReviewItem key={review.id} review={review} />
              ))}
            </ul>
          )}
          {status === 'loading' && <p role="status">Memuat ulasan...</p>}
          {status === 'ready' && items.length === 0 && (
            <p className="agenda__empty">Belum ada ulasan dari pelanggan.</p>
          )}
          {status === 'error' && (
            <div className="provider-feedback provider-feedback--error" role="alert">
              <span>Ulasan belum bisa dimuat.</span>
              <button type="button" className="dash-btn dash-btn--outline" onClick={retry}>
                Coba Lagi
              </button>
            </div>
          )}
          {(status === 'more' || (status === 'ready' && hasMore)) && (
            <div className="orders-table__actions">
              <button
                type="button"
                className="dash-btn dash-btn--outline"
                disabled={status === 'more'}
                onClick={loadMore}
              >
                {status === 'more' ? 'Memuat...' : 'Muat Ulasan Lainnya'}
              </button>
              <span className="dash-muted">
                {items.length} dari {totalItems} ulasan
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}
