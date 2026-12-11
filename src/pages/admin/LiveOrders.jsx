import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import Drawer from '@/components/ui/Drawer';
import {
  AlertIcon,
  ClipboardListIcon,
  HistoryIcon,
  InfoIcon,
  ResetIcon,
  RotateCcwIcon,
  SpinnerIcon,
  WalletIcon,
  XIcon,
} from '@/components/ui/icons';
import { useAdmin } from '@/context/useAdmin';
import { fromApiAdminBooking, fromApiAdminHistory } from '@/features/admin/adminAdapters';
import { listAdminBookings, refundBooking } from '@/features/admin/adminApi';
import { formatDate, formatDateTime, formatSchedule } from '@/features/admin/adminFormat';
import { getBookingDetail } from '@/features/booking/bookingApi';
import { BOOKING_STATUS, isPaymentFailed } from '@/features/booking/customerBookings';
import { formatWib } from '@/features/booking/payment';
import { apiErrorMessage, apiFieldErrors } from '@/lib/api/client';
import { formatRupiah } from '@/lib/format';
import {
  Badge,
  DetailList,
  DrawerSection,
  EmptyState,
  FilterSelect,
  PageHeader,
  SearchField,
  TableFooter,
} from './AdminParts';
import { useInitialParam } from './usePagedList';
import { useDebounced, useRemotePage } from './useRemotePage';

const PAGE_SIZE = 10;
const REFUND_REASON_MIN = 10;
const REFUND_REASON_MAX = 500;

/** Status UI → status backend (hanya 7 status alur bayar dulu). */
const API_STATUS = {
  menunggu_bayar: 'pending_payment',
  dibayar: 'paid',
  berjalan: 'in_progress',
  selesai: 'completed',
  kedaluwarsa: 'expired',
  dibatalkan: 'cancelled',
  dikembalikan: 'refunded',
};

const orderStatusLabel = (statusKey, reason) =>
  isPaymentFailed(statusKey, reason)
    ? 'Pembayaran gagal'
    : (BOOKING_STATUS[statusKey]?.label ?? statusKey);

function paymentStatusLabel(order) {
  if (order.status === 'dikembalikan' || order.refundedAt) {
    return order.refundedAt ? `Dikembalikan ${formatWib(order.refundedAt)}` : 'Dikembalikan';
  }
  if (order.paidAt || ['dibayar', 'berjalan', 'selesai'].includes(order.status)) {
    return order.paidAt ? `Dibayar ${formatWib(order.paidAt)}` : 'Dibayar';
  }
  if (order.status === 'menunggu_bayar') {
    return order.payDueAt ? `Belum dibayar · batas ${formatWib(order.payDueAt)}` : 'Belum dibayar';
  }
  return 'Tidak dibayar';
}

function RefundBookingDialog({ order, onClose, onConfirm }) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef(null);

  const ids = {
    title: `${id}-title`,
    desc: `${id}-desc`,
    field: `${id}-field`,
    error: `${id}-error`,
    hint: `${id}-hint`,
    count: `${id}-count`,
  };

  const close = () => {
    if (!busy) onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const trimmed = reason.trim();
    if (trimmed.length < REFUND_REASON_MIN) {
      setFieldError(`Alasan minimal ${REFUND_REASON_MIN} karakter.`);
      fieldRef.current?.focus();
      return;
    }
    if (trimmed.length > REFUND_REASON_MAX) {
      setFieldError(`Alasan maksimal ${REFUND_REASON_MAX} karakter.`);
      fieldRef.current?.focus();
      return;
    }
    setFieldError('');
    setSubmitError('');
    setBusy(true);
    try {
      await onConfirm(trimmed);
    } catch (err) {
      const fields = apiFieldErrors(err, ['reason']);
      if (fields.reason) {
        setFieldError(fields.reason);
        fieldRef.current?.focus();
      } else {
        setSubmitError(apiErrorMessage(err, 'Refund gagal diproses. Silakan coba lagi.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const describedBy = [fieldError && ids.error, ids.hint, ids.count].filter(Boolean).join(' ');

  return (
    <Dialog
      open={Boolean(order)}
      onClose={close}
      labelledBy={ids.title}
      describedBy={ids.desc}
      className="dialog--xs"
    >
      {order && (
        <form className="dialog__form ad-reason" noValidate onSubmit={handleSubmit}>
          <div className="dialog__head">
            <span className="dialog__icon dialog__icon--sm dialog__icon--danger" aria-hidden="true">
              <AlertIcon size={24} strokeWidth={2.25} />
            </span>
            <div className="dialog__head-text">
              <h2 id={ids.title} className="dialog__title ad-dialog-title">
                Refund pesanan {order.code}?
              </h2>
              <p id={ids.desc} className="dialog__desc">
                Dana {formatRupiah(order.price.total)} dikembalikan penuh ke pelanggan. Pendapatan
                penyedia dipotong {formatRupiah(order.price.net)}; bila sudah dicairkan, pendapatan
                penyedia menjadi minus sampai tertutup pesanan berikutnya. Tindakan ini tercatat di
                Audit Log dan tidak bisa diurungkan.
              </p>
            </div>
            <button
              type="button"
              className="dialog__close"
              aria-label="Tutup dialog"
              onClick={close}
              disabled={busy}
            >
              <XIcon size={20} strokeWidth={2} />
            </button>
          </div>

          <div className="form-field">
            <label htmlFor={ids.field} className="form-label">
              Alasan refund
              <span className="form-required" aria-hidden="true">
                {' '}
                *
              </span>
              <span className="visually-hidden"> (wajib)</span>
            </label>
            <textarea
              ref={fieldRef}
              id={ids.field}
              className="form-textarea ad-textarea"
              required
              minLength={REFUND_REASON_MIN}
              maxLength={REFUND_REASON_MAX}
              placeholder="Tuliskan alasan refund sengketa secara jelas"
              value={reason}
              disabled={busy}
              onChange={(event) => {
                const next = event.target.value;
                setReason(next);
                if (fieldError && next.trim().length >= REFUND_REASON_MIN) setFieldError('');
                if (submitError) setSubmitError('');
              }}
              onBlur={() => {
                const trimmed = reason.trim();
                if (trimmed.length > 0 && trimmed.length < REFUND_REASON_MIN) {
                  setFieldError(`Alasan minimal ${REFUND_REASON_MIN} karakter.`);
                }
              }}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={describedBy}
            />
            {fieldError && (
              <p id={ids.error} className="form-field__error ad-field-error">
                {fieldError}
              </p>
            )}
            <div className="form-field__foot ad-hint-row">
              <span id={ids.hint} className="ad-hint">
                <HistoryIcon size={16} />
                Minimal {REFUND_REASON_MIN} karakter. Tercatat di Audit Log.
              </span>
              <span id={ids.count} className="form-counter">
                {reason.length}/{REFUND_REASON_MAX}
              </span>
            </div>
          </div>

          {submitError && (
            <p className="ad-callout tone-danger" role="alert">
              {submitError}
            </p>
          )}

          <div className="dialog__actions">
            <button
              type="button"
              className="btn btn--outline btn--md"
              onClick={close}
              disabled={busy}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn btn--danger-solid btn--md"
              disabled={busy}
              aria-busy={busy || undefined}
            >
              {busy ? (
                <>
                  <SpinnerIcon className="ad-spin" size={18} />
                  Memproses...
                </>
              ) : (
                'Refund Sekarang'
              )}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

function LiveOrderDrawer({ order, historyTick, onClose, onRequestRefund }) {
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
  }, [orderId, historyTick]);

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
                  {orderStatusLabel(order.status, order.statusReason)}
                </Badge>
              </div>
              <div className="ad-drawer-id__meta">
                <span>Dibuat {formatDateTime(order.createdAt)}</span>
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
              <div className="ad-cost-box">
                <dl className="ad-cost-list">
                  <div className="ad-cost-list__row ad-cost-list__row--total">
                    <dt>Total</dt>
                    <dd>{formatRupiah(order.price.total)}</dd>
                  </div>
                  <div className="ad-cost-list__row">
                    <dt>Komisi platform (10%)</dt>
                    <dd>{formatRupiah(order.price.commission)}</dd>
                  </div>
                  <div className="ad-cost-list__row">
                    <dt>Diteruskan ke penyedia</dt>
                    <dd>{formatRupiah(order.price.net)}</dd>
                  </div>
                  <div className="ad-cost-list__row ad-cost-list__row--status">
                    <dt>Status pembayaran</dt>
                    <dd>{paymentStatusLabel(order)}</dd>
                  </div>
                </dl>
              </div>
            </DrawerSection>

            <DrawerSection id={`${id}-riwayat`} title="Riwayat Status" icon={HistoryIcon}>
              {detail.status === 'loading' && <p role="status">Memuat riwayat...</p>}
              {detail.status === 'error' && <p role="alert">Riwayat status belum bisa dimuat.</p>}
              {detail.history.length > 0 && (
                <ol className="ad-timeline">
                  {detail.history.map((event, index) => (
                    <li
                      key={`${event.status}-${event.at}-${index}`}
                      className={`tone-${BOOKING_STATUS[event.status].tone}`}
                    >
                      <span className="ad-timeline__dot" aria-hidden="true" />
                      <div className="ad-timeline__body">
                        <span className="ad-timeline__title">
                          <strong>{orderStatusLabel(event.status, event.reason)}</strong>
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

          {order.canRefund && (
            <div className="drawer__foot">
              <button type="button" className="btn btn--danger btn--md" onClick={onRequestRefund}>
                <RotateCcwIcon size={18} strokeWidth={2.25} />
                Refund sengketa
              </button>
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}

/** Monitoring Pesanan mode live: filter & paginasi di GET /admin/bookings (AD10) + refund sengketa. */
export default function LiveOrders() {
  const { dashboardStats, notify } = useAdmin();
  const initialStatus = useInitialParam('status');
  const initialQuery = useInitialParam('cari');
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(
    Object.hasOwn(API_STATUS, initialStatus) ? initialStatus : '',
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [opened, setOpened] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [historyTick, setHistoryTick] = useState(0);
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

  useEffect(() => {
    if (!opened?.id) return;
    const fresh = items.find((item) => item.id === opened.id);
    if (fresh && (fresh.status !== opened.status || fresh.refundedAt !== opened.refundedAt)) {
      setOpened(fresh);
    }
  }, [items, opened]);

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

  const handleRefund = async (reason) => {
    const target = refundTarget;
    const result = await refundBooking(target.id, reason);
    const refundedAt = result?.refunded_at ?? new Date().toISOString();
    setRefundTarget(null);
    setOpened((current) =>
      current?.id === target.id
        ? {
            ...current,
            status: 'dikembalikan',
            canRefund: false,
            refundedAt,
            statusReason: reason,
          }
        : current,
    );
    setHistoryTick((n) => n + 1);
    retry();
    notify(`Pesanan ${target.code} direfund.`);
  };

  return (
    <>
      <PageHeader title="Monitoring Pesanan" lead="Pantau seluruh pesanan di platform." />

      <p className="ad-info ad-info--bordered" role="note">
        <InfoIcon size={20} />
        Status pesanan diubah oleh pengguna, penyedia, dan sistem. Admin hanya dapat memproses
        refund sengketa untuk pesanan berstatus Selesai.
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
                          <Badge tone={meta.tone}>
                            {orderStatusLabel(order.status, order.statusReason)}
                          </Badge>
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

      <LiveOrderDrawer
        order={opened}
        historyTick={historyTick}
        onClose={() => setOpened(null)}
        onRequestRefund={() => setRefundTarget(opened)}
      />

      <RefundBookingDialog
        key={refundTarget?.id ?? 'refund-closed'}
        order={refundTarget}
        onClose={() => setRefundTarget(null)}
        onConfirm={handleRefund}
      />
    </>
  );
}
