import { useCallback, useEffect, useRef, useState } from 'react';
import { formatWib } from '@/features/booking/payment';
import { getPayouts } from '@/features/earnings/earningsApi';
import { formatMoney, PAYOUT_STATUS } from '@/features/earnings/earningsFormat';
import { apiErrorMessage } from '@/lib/api/client';

/** Pastikan teks diakhiri tepat satu titik agar tidak muncul titik ganda saat disambung kalimat lain. */
function sentence(text) {
  const trimmed = String(text ?? '')
    .trim()
    .replace(/\.+$/, '');
  return trimmed ? `${trimmed}.` : '';
}

/** Tab Pencairan: daftar permintaan & riwayat pencairan dana penyedia. */
export default function PayoutList({ refreshKey = 0 }) {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total_items: 0, total_pages: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const loadedRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    if (!loadedRef.current) setLoading(true);
    setError('');
    getPayouts({ page: 1, limit: 20, signal: controller.signal })
      .then((res) => {
        if (ignore) return;
        loadedRef.current = true;
        setItems(res.data);
        setMeta(res.meta);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ignore) return;
        setError(apiErrorMessage(err, 'Gagal memuat daftar pencairan.'));
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [refreshKey, reloadTick]);

  const handleRefresh = () => {
    setRefreshing(true);
    setReloadTick((n) => n + 1);
  };

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || meta.page >= meta.total_pages) return;
    const nextPage = meta.page + 1;
    setLoadingMore(true);
    setError('');
    try {
      const res = await getPayouts({ page: nextPage, limit: meta.limit || 20 });
      setItems((prev) => [...prev, ...res.data]);
      setMeta(res.meta);
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal memuat pencairan berikutnya.'));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, meta.limit, meta.page, meta.total_pages]);

  if (loading && items.length === 0) {
    return (
      <div className="earnings-state" aria-busy="true">
        <p>Memuat daftar pencairan…</p>
      </div>
    );
  }

  if (error && items.length === 0) {
    return (
      <div className="earnings-banner earnings-banner--danger" role="alert">
        <p>{error}</p>
        <div className="earnings-banner__actions">
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="earnings-state">
        <p>Belum ada pencairan.</p>
      </div>
    );
  }

  return (
    <div className="earnings-panel">
      {error && (
        <div className="earnings-banner earnings-banner--danger" role="alert">
          <p>{error}</p>
        </div>
      )}

      <div className="earnings-table-wrap">
        <table className="earnings-table">
          <thead>
            <tr>
              <th scope="col">Tanggal diajukan</th>
              <th scope="col">Jumlah</th>
              <th scope="col">Biaya</th>
              <th scope="col">Diterima</th>
              <th scope="col">Rekening</th>
              <th scope="col">Sumber</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((payout) => {
              const st = PAYOUT_STATUS[payout.status] ?? {
                label: payout.status,
                tone: 'neutral',
              };
              const isInProgress = payout.status === 'requested' || payout.status === 'processing';
              const bankText = payout.bank ? `${payout.bank.bank_name} ${payout.bank.masked}` : '—';
              return (
                <tr key={payout.id}>
                  <td data-label="Tanggal diajukan">{formatWib(payout.requested_at)}</td>
                  <td data-label="Jumlah">{formatMoney(payout.amount)}</td>
                  <td data-label="Biaya">{formatMoney(payout.fee)}</td>
                  <td data-label="Diterima">
                    <strong>{formatMoney(payout.net_amount)}</strong>
                  </td>
                  <td data-label="Rekening">{bankText}</td>
                  <td data-label="Sumber">
                    {payout.source === 'scheduled' ? 'Otomatis' : 'Manual'}
                  </td>
                  <td data-label="Status">
                    <div className="earnings-status-cell">
                      <span className={`dash-status dash-status--${st.tone}`}>
                        <span className="dash-status__dot" aria-hidden="true" />
                        {st.label}
                      </span>
                      {payout.status === 'failed' && (
                        <p className="earnings-failure-note">
                          {payout.failure_reason ? `${sentence(payout.failure_reason)} ` : ''}Dana
                          sudah dikembalikan ke Siap dicairkan.
                        </p>
                      )}
                      {isInProgress && (
                        <button
                          type="button"
                          className="dash-btn dash-btn--outline"
                          onClick={handleRefresh}
                          disabled={refreshing}
                        >
                          {refreshing ? 'Memperbarui…' : 'Perbarui'}
                        </button>
                      )}
                    </div>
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
    </div>
  );
}
