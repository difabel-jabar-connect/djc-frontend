import { useState } from 'react';
import { Link } from 'react-router';
import { formatWib } from '@/features/booking/payment';
import { formatMoney } from '@/features/earnings/earningsFormat';
import { PATHS } from '@/routes/paths';

const FAILED_SEEN_PREFIX = 'djc:payout-failed-seen:';

/** Pastikan teks diakhiri tepat satu titik agar tidak muncul titik ganda saat disambung kalimat lain. */
function sentence(text) {
  const trimmed = String(text ?? '')
    .trim()
    .replace(/\.+$/, '');
  return trimmed ? `${trimmed}.` : '';
}

function isFailedSeen(id) {
  if (!id) return true;
  try {
    return window.localStorage.getItem(`${FAILED_SEEN_PREFIX}${id}`) === '1';
  } catch {
    return false;
  }
}

function markFailedSeen(id) {
  if (!id) return;
  try {
    window.localStorage.setItem(`${FAILED_SEEN_PREFIX}${id}`, '1');
  } catch {
    // Abaikan bila localStorage tidak tersedia.
  }
}

/** Ajakan untuk penyedia yang belum punya pendapatan, sesuai status verifikasi profil. */
const ONBOARDING = {
  pending: {
    title: 'Profil sedang menunggu persetujuan admin',
    text: 'Profilmu sudah dikirim dan sedang diperiksa admin UPTD PPSGHD. Setelah disetujui, profil tampil di pencarian dan kamu bisa menerima pesanan pertama.',
    link: 'Lihat status profil',
  },
  rejected: {
    title: 'Verifikasi profil perlu diperbaiki',
    text: 'Admin meminta perbaikan data profil. Perbaiki sesuai catatan admin lalu ajukan verifikasi ulang agar bisa menerima pesanan.',
    link: 'Perbaiki profil',
  },
  verified: {
    title: 'Belum ada pendapatan',
    text: 'Profilmu sudah disetujui dan tampil di pencarian. Pendapatan muncul di sini setelah pesanan pertama dibayar dan selesai dikerjakan.',
    link: 'Lihat dasbor',
  },
  unknown: {
    title: 'Lengkapi profil dan terima pesanan pertama',
    text: 'Profil dan layanan yang lengkap membantu pelanggan menemukan dan memesan jasamu lebih cepat.',
    link: 'Lengkapi profil',
  },
};

/** Tab Ringkasan: empat kartu pendapatan, banner peringatan/gagal, dan info pencairan otomatis. */
export default function EarningsSummary({
  summary,
  verificationStatus,
  loading,
  error,
  hasTransactions,
  onRetry,
  onOpenPayout,
  onGoToBank,
}) {
  const [dismissedIds, setDismissedIds] = useState([]);

  if (loading && !summary) {
    return (
      <div className="earnings-state" aria-busy="true">
        <p>Memuat ringkasan pendapatan…</p>
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="earnings-banner earnings-banner--danger" role="alert">
        <p>{error}</p>
        <div className="earnings-banner__actions">
          <button type="button" className="btn btn--outline btn--sm" onClick={onRetry}>
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="earnings-state">
        <p>Ringkasan pendapatan belum tersedia.</p>
      </div>
    );
  }

  const failedPayout = summary.last_failed_payout;
  const showFailedBanner =
    Boolean(failedPayout?.id) &&
    !dismissedIds.includes(failedPayout.id) &&
    !isFailedSeen(failedPayout.id);

  const availableAmount = Number(summary.available ?? 0);
  const isNegative = availableAmount < 0;
  const negativeAmount = Math.abs(availableAmount);
  const withdrawReason =
    summary.reason === 'BANK_ACCOUNT_COOLDOWN' && summary.reason_detail?.usable_from
      ? `Rekening baru bisa dipakai mulai ${formatWib(summary.reason_detail.usable_from)}.`
      : summary.reason_message;

  const isAllZero =
    Number(summary.held ?? 0) === 0 &&
    Number(summary.available ?? 0) === 0 &&
    Number(summary.processing ?? 0) === 0 &&
    Number(summary.paid_out ?? 0) === 0 &&
    !failedPayout &&
    !hasTransactions;

  const holdDays = Number(summary.held_days) || 3;
  const releaseText = summary.next_release_at
    ? ` Dana berikutnya bisa dicairkan mulai ${formatWib(summary.next_release_at)}.`
    : '';
  const heldHint = `Pencairan dana tertahan ${holdDays} hari setelah pesanan selesai, untuk memberi waktu pelanggan mengajukan keluhan atau pengembalian dana bila ada masalah.${Number(summary.held ?? 0) > 0 ? releaseText : ''}`;
  const onboarding = ONBOARDING[verificationStatus] ?? ONBOARDING.unknown;

  const handleDismissFailed = () => {
    if (!failedPayout?.id) return;
    markFailedSeen(failedPayout.id);
    setDismissedIds((prev) => [...prev, failedPayout.id]);
  };

  return (
    <div className="earnings-panel">
      {showFailedBanner && (
        <div className="earnings-banner earnings-banner--danger" role="alert">
          <p>
            Pencairan {formatMoney(failedPayout.amount)} gagal
            {failedPayout.failure_reason ? `: ${sentence(failedPayout.failure_reason)}` : '.'} Dana
            sudah dikembalikan ke Siap dicairkan.
          </p>
          <div className="earnings-banner__actions">
            <Link to={`${PATHS.providerEarnings}?tab=pencairan`} className="earnings-banner__link">
              Lihat pencairan
            </Link>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={handleDismissFailed}
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {isNegative && (
        <div className="earnings-banner earnings-banner--warning" role="status">
          <p>
            Saldo Siap dicairkan minus {formatMoney(negativeAmount)} karena ada refund pesanan.
            Kekurangan ini otomatis dipotong dari pendapatan berikutnya.
          </p>
          <div className="earnings-banner__actions">
            <Link
              to={`${PATHS.providerEarnings}?tab=riwayat&type=refund_clawback`}
              className="earnings-banner__link"
            >
              Lihat rinciannya
            </Link>
          </div>
        </div>
      )}

      <div className="earnings-cards">
        <article className="earnings-card">
          <h2 className="earnings-card__label">Tertahan</h2>
          <p className="earnings-card__value">{formatMoney(summary.held)}</p>
          <p className="earnings-card__hint">{heldHint}</p>
        </article>

        <article className="earnings-card earnings-card--highlight">
          <h2 className="earnings-card__label">Siap dicairkan</h2>
          <p
            className={`earnings-card__value${isNegative ? ' earnings-card__value--negative' : ''}`}
          >
            {formatMoney(summary.available)}
          </p>
          {isNegative && (
            <p className="earnings-card__hint">
              Minus karena refund; tertutup dari pendapatan berikutnya.
            </p>
          )}
          {summary.can_withdraw ? (
            <div className="earnings-card__action">
              <button type="button" className="btn btn--primary btn--sm" onClick={onOpenPayout}>
                Cairkan
              </button>
            </div>
          ) : summary.reason === 'NO_BANK_ACCOUNT' ? (
            <div className="earnings-card__action">
              <button type="button" className="btn btn--outline btn--sm" onClick={onGoToBank}>
                Tambah rekening
              </button>
            </div>
          ) : (
            withdrawReason && <p className="earnings-card__reason">{withdrawReason}</p>
          )}
        </article>

        <article className="earnings-card">
          <h2 className="earnings-card__label">Sedang diproses</h2>
          <p className="earnings-card__value">{formatMoney(summary.processing)}</p>
        </article>

        <article className="earnings-card">
          <h2 className="earnings-card__label">Sudah dicairkan</h2>
          <p className="earnings-card__value">{formatMoney(summary.paid_out)}</p>
        </article>
      </div>

      {summary.next_scheduled_payout_at && (
        <p className="earnings-schedule">
          Pencairan otomatis berikutnya: {formatWib(summary.next_scheduled_payout_at)}
        </p>
      )}

      {isAllZero && (
        <section className="earnings-onboarding" aria-label="Mulai dapatkan pendapatan">
          <div className="earnings-onboarding__text">
            <h2>{onboarding.title}</h2>
            <p>{onboarding.text}</p>
          </div>
          <Link
            to={
              verificationStatus === 'verified'
                ? PATHS.providerDashboard
                : `${PATHS.providerDashboard}#profil`
            }
            className="btn btn--primary btn--sm"
          >
            {onboarding.link}
          </Link>
        </section>
      )}
    </div>
  );
}
