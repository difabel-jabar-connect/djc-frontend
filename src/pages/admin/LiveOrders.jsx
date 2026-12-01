import { useCallback, useEffect, useId, useState } from 'react';
import Drawer from '@/components/ui/Drawer';
import {
  ClipboardListIcon,
  HistoryIcon,
  InfoIcon,
  ResetIcon,
  WalletIcon,
  XIcon,
} from '@/components/ui/icons';
import { useAdmin } from '@/context/useAdmin';
import { fromApiAdminBooking, fromApiAdminHistory } from '@/features/admin/adminAdapters';
import { listAdminBookings } from '@/features/admin/adminApi';
import { formatDate, formatDateTime, formatSchedule } from '@/features/admin/adminFormat';
import { STATUS_FROM_API } from '@/features/booking/bookingAdapters';
import { getBookingDetail } from '@/features/booking/bookingApi';
import { BOOKING_STATUS } from '@/features/booking/customerBookings';
import { PAYMENT_STATUS, paymentMethodLabel } from '@/features/booking/payment';
import { formatRupiah } from '@/lib/format';
import {
  Badge,
  DetailList,
  DrawerSection,
  EmptyState,
  FilterSelect,
  PageHeader,
  ReadOnlyBadge,
  SearchField,
  TableFooter,
} from './AdminParts';
import { useInitialParam } from './usePagedList';
import { useDebounced, useRemotePage } from './useRemotePage';

const PAGE_SIZE = 10;
/** Status UI → status backend. */
const API_STATUS = Object.fromEntries(
  Object.entries(STATUS_FROM_API).map(([api, ui]) => [ui, api]),
);

function LiveOrderDrawer({ order, onClose }) {
  const id = useId();
  const [detail, setDetail] = useState({ status: 'loading', history: [] });
  const orderId = order?.id;

  useEffect(() => {
    if (!orderId) return undefined;
    const controller = new AbortController();
    setDetail({ status: 'loading', history: [] });
    getBookingDetail(orderId, { signal: controller.signal })
      .then((row) => {
        if (controller.signal.aborted) return;
        setDetail({ status: 'ready', history: fromApiAdminHistory(row?.history ?? []) });
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetail({ status: 'error', history: [] });
      });
    return () => controller.abort();
  }, [orderId]);

  const status = order ? BOOKING_STATUS[order.status] : null;
  return (
    <Drawer open={Boolean(order)} onClose={onClose} labelledBy={`${id}-title`}>
      {order && (
        <>
          <div className="drawer__head">
            <div className="ad-drawer-id">
              <div className="ad-drawer-id__meta">
                <h2 id={`${id}-title`} className="drawer__title ad-code ad-code--lg">
                  {order.code}
                </h2>
                <Badge tone={status.tone} large>
                  {status.label}
                </Badge>
              </div>
              <div className="ad-drawer-id__meta">
                <span>Dibuat {formatDateTime(order.createdAt)}</span>
                <ReadOnlyBadge small />
              </div>
            </div>
            <button
              type="button"
              className="drawer__close"
              aria-label="Tutup panel"
              onClick={onClose}
            >
              <XIcon size={22} strokeWidth={2} />
            </button>
          </div>

          <div className="drawer__body">
            <DrawerSection id={`${id}-info`} title="Info Pesanan" icon={ClipboardListIcon}>
              <DetailList
                rows={[
                  ['Pengguna', order.customer],
                  ['Penyedia', order.provider],
                  ['Layanan', order.service],
                  ['Kategori', order.category],
                  ['Jadwal', formatSchedule(order.start)],
                  ['Mode', order.mode],
                  ['Area', order.area],
                  ...(order.statusReason ? [['Alasan', order.statusReason]] : []),
                ]}
              />
            </DrawerSection>

            <DrawerSection id={`${id}-biaya`} title="Biaya & Pembayaran" icon={WalletIcon}>
              <div className="ad-cost">
                <span>{order.isFinal ? 'Total akhir' : 'Estimasi total'}</span>
                <strong>{formatRupiah(order.total)}</strong>
              </div>
              <p className="ad-hint">
                {order.payment
                  ? `${paymentMethodLabel(order.payment.method)} · ${PAYMENT_STATUS[order.payment.status]}. `
                  : ''}
                Pembayaran langsung ke penyedia, di luar platform.
              </p>
            </DrawerSection>

            <DrawerSection id={`${id}-riwayat`} title="Riwayat Status" icon={HistoryIcon}>
              {detail.status === 'loading' && <p role="status">Memuat riwayat...</p>}
              {detail.status === 'error' && <p role="alert">Riwayat status belum bisa dimuat.</p>}
              {detail.history.length > 0 && (
                <ol className="ad-timeline">
                  {detail.history.map((event, index) => (
                    <li
                      key={`${event.status}-${event.at}`}
                      className={`tone-${BOOKING_STATUS[event.status].tone}`}
                    >
                      <span className="ad-timeline__dot" aria-hidden="true" />
                      <div className="ad-timeline__body">
                        <span className="ad-timeline__title">
                          <strong>{BOOKING_STATUS[event.status].label}</strong>
                          <span className="ad-actor-chip">
                            <span className="visually-hidden">Oleh </span>
                            {event.by}
                          </span>
                          {index === 0 && <span className="ad-latest">· Terbaru</span>}
                        </span>
                        <time dateTime={event.at}>{formatDateTime(event.at)}</time>
                        {event.reason && <span className="ad-sub">Alasan: {event.reason}</span>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </DrawerSection>
          </div>
        </>
      )}
    </Drawer>
  );
}

/** Monitoring Pesanan mode live: filter & paginasi di GET /admin/bookings (AD10), hanya baca. */
export default function LiveOrders() {
  const { dashboardStats } = useAdmin();
  const initialStatus = useInitialParam('status');
  const initialQuery = useInitialParam('cari');
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus in BOOKING_STATUS ? initialStatus : '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [opened, setOpened] = useState(null);
  const q = useDebounced(query.trim());
  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const fetchPage = useCallback(
    async ({ page, signal }) => {
      // Rentang terbalik ditolak backend (400): jangan kirim sampai diperbaiki.
      if (invalidRange) return { items: [], total: 0, totalPages: 1 };
      const result = await listAdminBookings({
        page,
        limit: PAGE_SIZE,
        status: API_STATUS[status],
        q,
        dateFrom,
        dateTo,
        signal,
      });
      return { ...result, items: result.items.map(fromApiAdminBooking) };
    },
    [status, q, dateFrom, dateTo, invalidRange],
  );
  const { status: loadStatus, items, paging, retry } = useRemotePage(fetchPage, PAGE_SIZE);
  const filtered = Boolean(query || status || dateFrom || dateTo);

  const withReset = (setter) => (value) => {
    setter(value);
    paging.resetPage();
  };
  const resetFilters = () => {
    setQuery('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
    paging.resetPage();
  };

  return (
    <>
      <PageHeader title="Monitoring Pesanan" lead="Pantau seluruh pesanan di platform." readOnly />

      <p className="ad-info ad-info--bordered" role="note">
        <InfoIcon size={20} />
        Admin hanya dapat memantau. Status pesanan diubah oleh pengguna dan penyedia.
      </p>

      <ul className="ad-summary" aria-label="Ringkasan status pesanan">
        {Object.entries(BOOKING_STATUS).map(([key, meta]) => (
          <li key={key} className="dash-card">
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <strong>{dashboardStats?.bookings?.[API_STATUS[key]] ?? '–'}</strong>
          </li>
        ))}
      </ul>

      <section className="dash-card dash-panel ad-list-card" aria-label="Daftar pesanan">
        <div role="search" className="ad-filters">
          <SearchField
            label="Cari kode, pengguna, penyedia, atau layanan"
            value={query}
            onChange={withReset(setQuery)}
            width={340}
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={withReset(setStatus)}
            options={[
              { value: '', label: 'Semua' },
              ...Object.entries(BOOKING_STATUS).map(([value, meta]) => ({
                value,
                label: meta.label,
              })),
            ]}
          />
          <div className="ad-select">
            <label htmlFor={`${id}-from`} className="ad-select__label">
              Jadwal dari:
            </label>
            <input
              id={`${id}-from`}
              type="date"
              className="ad-date"
              value={dateFrom}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? `${id}-range-error` : undefined}
              onChange={(event) => withReset(setDateFrom)(event.target.value)}
            />
          </div>
          <div className="ad-select">
            <label htmlFor={`${id}-to`} className="ad-select__label">
              sampai:
            </label>
            <input
              id={`${id}-to`}
              type="date"
              className="ad-date"
              value={dateTo}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? `${id}-range-error` : undefined}
              onChange={(event) => withReset(setDateTo)(event.target.value)}
            />
          </div>
        </div>
        {invalidRange && (
          <p id={`${id}-range-error`} className="form-field__error" role="alert">
            Tanggal awal tidak boleh setelah tanggal akhir.
          </p>
        )}

        {loadStatus === 'loading' && (
          <p className="ad-muted-text" role="status">
            Memuat pesanan...
          </p>
        )}
        {loadStatus === 'error' && (
          <EmptyState
            icon={ClipboardListIcon}
            title="Pesanan belum bisa dimuat"
            action={
              <button type="button" className="btn btn--primary" onClick={retry}>
                Coba Lagi
              </button>
            }
          >
            Periksa koneksi, lalu coba lagi.
          </EmptyState>
        )}
        {loadStatus === 'ready' && items.length === 0 && (
          <EmptyState
            icon={ClipboardListIcon}
            title={filtered ? 'Tidak ada pesanan untuk filter ini' : 'Belum ada pesanan'}
            action={
              filtered && (
                <button type="button" className="btn btn--primary" onClick={resetFilters}>
                  <ResetIcon size={18} />
                  Reset Filter
                </button>
              )
            }
          >
            {filtered ? 'Coba ubah kata kunci, status, atau tanggal.' : ''}
          </EmptyState>
        )}
        {items.length > 0 && (
          <>
            <div className="dash-table-wrap" aria-busy={loadStatus === 'loading'}>
              <table className="dash-table ad-table">
                <caption className="visually-hidden">
                  Daftar pesanan, pilih kode pesanan untuk melihat detail
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Kode</th>
                    <th scope="col">Pengguna</th>
                    <th scope="col">Penyedia</th>
                    <th scope="col">Layanan</th>
                    <th scope="col">Jadwal</th>
                    <th scope="col">Status</th>
                    <th scope="col">Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((order) => {
                    const meta = BOOKING_STATUS[order.status];
                    return (
                      <tr key={order.id}>
                        <td>
                          <button
                            type="button"
                            className="ad-link-btn ad-code"
                            aria-haspopup="dialog"
                            aria-label={`Detail pesanan ${order.code}`}
                            onClick={() => setOpened(order)}
                          >
                            {order.code}
                          </button>
                        </td>
                        <td>{order.customer}</td>
                        <td>{order.provider}</td>
                        <td>
                          <span className="ad-stack">
                            {order.service}
                            <span className="ad-sub">{order.category}</span>
                          </span>
                        </td>
                        <td className="ad-nowrap">{formatSchedule(order.start)}</td>
                        <td>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </td>
                        <td className="ad-muted-cell ad-nowrap">{formatDate(order.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TableFooter paging={paging} noun="pesanan" />
          </>
        )}
      </section>

      <LiveOrderDrawer order={opened} onClose={() => setOpened(null)} />
    </>
  );
}
