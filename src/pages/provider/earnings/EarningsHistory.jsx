import { useCallback, useEffect, useId, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { XIcon } from '@/components/ui/icons';
import { formatWib } from '@/features/booking/payment';
import { getBookingEarning, getEarningsTransactions } from '@/features/earnings/earningsApi';
import { formatMoney, signedRupiah, TRANSACTION_LABELS } from '@/features/earnings/earningsFormat';
import { apiErrorMessage } from '@/lib/api/client';

const TYPE_OPTIONS = [
  { value: '', label: 'Semua jenis' },
  { value: 'earning', label: TRANSACTION_LABELS.earning },
  { value: 'commission', label: TRANSACTION_LABELS.commission },
  { value: 'payout', label: TRANSACTION_LABELS.payout },
  { value: 'payout_reversal', label: TRANSACTION_LABELS.payout_reversal },
  { value: 'refund_clawback', label: TRANSACTION_LABELS.refund_clawback },
];

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'held', label: 'Tertahan' },
  { value: 'available', label: 'Siap dicairkan' },
];

const IMMEDIATE_TX_TYPES = new Set(['payout', 'payout_reversal', 'refund_clawback']);
const SAME_TIME_RANK = { earning: -1, commission: 1 };

function normalizeNoteText(value) {
  return String(value ?? '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

/** Baris berurutan untuk satu kejadian: waktu sama, atau pendapatan & komisi pesanan yang sama. */
function sameEvent(a, b) {
  if (a.created_at && b.created_at === a.created_at) return true;
  return (
    Boolean(a.booking_id) &&
    a.booking_id === b.booking_id &&
    a.type in SAME_TIME_RANK &&
    b.type in SAME_TIME_RANK
  );
}

function orderSameTimestampRows(rows) {
  const result = [];
  let i = 0;
  while (i < rows.length) {
    let j = i + 1;
    while (j < rows.length && sameEvent(rows[i], rows[j])) {
      j += 1;
    }
    const group = rows.slice(i, j);
    if (group.length > 1) {
      group.sort((a, b) => (SAME_TIME_RANK[a.type] ?? 0) - (SAME_TIME_RANK[b.type] ?? 0));
    }
    result.push(...group);
    i = j;
  }
  return result;
}

function formatTxStatus(tx, { includeAvailableAt = true } = {}) {
  if (IMMEDIATE_TX_TYPES.has(tx?.type)) return 'Berlaku';
  if (tx?.status === 'held') {
    return includeAvailableAt && tx.available_at
      ? `Tertahan · Bisa dicairkan ${formatWib(tx.available_at)}`
      : 'Tertahan';
  }
  if (tx?.status === 'available') return 'Siap dicairkan';
  return '—';
}

function BookingEarningDialog({ bookingId, txType, onClose }) {
  const id = useId();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!bookingId) return undefined;
    const controller = new AbortController();
    let ignore = false;
    setLoading(true);
    setError('');
    getBookingEarning(bookingId, { signal: controller.signal })
      .then((data) => {
        if (!ignore) setDetail(data);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ignore) return;
        setError(apiErrorMessage(err, 'Gagal memuat rincian transaksi.'));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [bookingId, retryCount]);

  return (
    <Dialog
      open={Boolean(bookingId)}
      onClose={onClose}
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--sm"
    >
      <div className="dialog__form">
        <div className="dialog__head">
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title">
              Rincian transaksi pesanan
            </h2>
            <p id={`${id}-desc`} className="dialog__desc">
              {detail
                ? `${detail.booking_code} · ${detail.service_title}`
                : 'Rincian harga jasa, komisi platform, dan pendapatan bersih.'}
            </p>
          </div>
          <button
            type="button"
            className="dialog__close"
            aria-label="Tutup dialog"
            onClick={onClose}
          >
            <XIcon size={20} />
          </button>
        </div>

        {loading && (
          <div className="earnings-state" aria-busy="true">
            <p>Memuat rincian transaksi…</p>
          </div>
        )}

        {!loading && error && (
          <div className="earnings-banner earnings-banner--danger" role="alert">
            <p>{error}</p>
            <div className="earnings-banner__actions">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setRetryCount((n) => n + 1)}
              >
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {!loading && !error && detail && (
          <dl className="earnings-detail-list">
            <div>
              <dt>Harga jasa</dt>
              <dd>{formatMoney(detail.price_total)}</dd>
            </div>
            <div>
              <dt>Potongan komisi (10%)</dt>
              <dd className="earnings-amount earnings-amount--neg">
                {signedRupiah(-Math.abs(Number(detail.commission ?? 0)))}
              </dd>
            </div>
            <div>
              <dt>Jumlah diterima</dt>
              <dd>{formatMoney(detail.net)}</dd>
            </div>
            {Number(detail.clawback ?? 0) !== 0 && (
              <div>
                <dt>Potongan refund</dt>
                <dd className="earnings-amount earnings-amount--neg">
                  {signedRupiah(-Math.abs(Number(detail.clawback)))}
                </dd>
              </div>
            )}
            <div>
              <dt>Status</dt>
              <dd>
                {formatTxStatus(
                  { type: txType ?? detail.type, status: detail.status },
                  { includeAvailableAt: false },
                )}
              </dd>
            </div>
            {detail.available_at && (
              <div>
                <dt>Bisa dicairkan</dt>
                <dd>{formatWib(detail.available_at)}</dd>
              </div>
            )}
          </dl>
        )}

        <div className="dialog__actions">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/** Tab Riwayat: daftar transaksi pendapatan dengan filter URL, paginasi, dan dialog rincian. */
export default function EarningsHistory({ type, status, onFilterChange }) {
  const id = useId();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total_items: 0, total_pages: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [selectedTx, setSelectedTx] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    setLoading(true);
    setError('');
    getEarningsTransactions({
      type: type || undefined,
      status: status || undefined,
      page: 1,
      limit: 20,
      signal: controller.signal,
    })
      .then((res) => {
        if (ignore) return;
        setItems(res.data);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ignore) return;
        setError(apiErrorMessage(err, 'Gagal memuat riwayat transaksi.'));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [type, status, retryCount]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || meta.page >= meta.total_pages) return;
    const nextPage = meta.page + 1;
    setLoadingMore(true);
    setError('');
    try {
      const res = await getEarningsTransactions({
        type: type || undefined,
        status: status || undefined,
        page: nextPage,
        limit: meta.limit || 20,
      });
      setItems((prev) => [...prev, ...res.data]);
      setMeta(res.meta);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal memuat transaksi berikutnya.'));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, meta.limit, meta.page, meta.total_pages, status, type]);

  return (
    <div className="earnings-panel">
      <div className="earnings-filters">
        <div className="earnings-filter">
          <label htmlFor={`${id}-type`}>Jenis</label>
          <select
            id={`${id}-type`}
            className="earnings-select"
            value={type}
            onChange={(event) => onFilterChange({ type: event.target.value, status })}
          >
            {TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="earnings-filter">
          <label htmlFor={`${id}-status`}>Status</label>
          <select
            id={`${id}-status`}
            className="earnings-select"
            value={status}
            onChange={(event) => onFilterChange({ type, status: event.target.value })}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && (
        <div className="earnings-state" aria-busy="true">
          <p>Memuat riwayat transaksi…</p>
        </div>
      )}

      {!loading && error && (
        <div className="earnings-banner earnings-banner--danger" role="alert">
          <p>{error}</p>
          <div className="earnings-banner__actions">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setRetryCount((n) => n + 1)}
            >
              Coba lagi
            </button>
          </div>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="earnings-state">
          <p>Belum ada riwayat transaksi.</p>
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="earnings-table-wrap">
            <table className="earnings-table earnings-table--history">
              <thead>
                <tr>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Keterangan</th>
                  <th scope="col">Nominal</th>
                  <th scope="col">Status</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orderSameTimestampRows(items).map((tx) => {
                  const amount = Number(tx.amount ?? 0);
                  const amountTone = amount >= 0 ? 'pos' : 'neg';
                  const typeLabel = TRANSACTION_LABELS[tx.type] ?? tx.type;
                  const detailParts = [tx.booking_code, tx.service_title].filter(Boolean);
                  const detailText = detailParts.join(' · ');
                  const noteNorm = normalizeNoteText(tx.note);
                  const showNote =
                    Boolean(noteNorm) &&
                    !normalizeNoteText(typeLabel).includes(noteNorm) &&
                    noteNorm !== normalizeNoteText(detailText);
                  return (
                    <tr key={tx.id}>
                      <td data-label="Tanggal">{formatWib(tx.created_at)}</td>
                      <td data-label="Keterangan">
                        <strong>{typeLabel}</strong>
                        {detailParts.length > 0 && (
                          <span className="earnings-tx-note">{detailText}</span>
                        )}
                        {showNote && <span className="earnings-tx-note">{tx.note}</span>}
                      </td>
                      <td data-label="Nominal">
                        <span className={`earnings-amount earnings-amount--${amountTone}`}>
                          {signedRupiah(amount)}
                        </span>
                      </td>
                      <td data-label="Status">{formatTxStatus(tx)}</td>
                      <td data-label="Aksi">
                        {tx.booking_id ? (
                          <button
                            type="button"
                            className="dash-btn dash-btn--outline"
                            onClick={() =>
                              setSelectedTx({ bookingId: tx.booking_id, type: tx.type })
                            }
                          >
                            Rincian
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {meta.page < meta.total_pages && (
            <div className="earnings-more">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={handleLoadMore}
                disabled={loadingMore}
                aria-busy={loadingMore ? 'true' : undefined}
              >
                {loadingMore ? 'Memuat…' : 'Muat lebih banyak'}
              </button>
            </div>
          )}
        </>
      )}

      {selectedTx && (
        <BookingEarningDialog
          bookingId={selectedTx.bookingId}
          txType={selectedTx.type}
          onClose={() => setSelectedTx(null)}
        />
      )}
    </div>
  );
}
