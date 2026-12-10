import { useId } from 'react';
import Drawer from '@/components/ui/Drawer';
import {
  ClipboardListIcon,
  HistoryIcon,
  RotateCcwIcon,
  WalletIcon,
  XIcon,
} from '@/components/ui/icons';
import { orderHistory } from '@/features/admin/adminData';
import { formatDateTime, formatScheduleLong } from '@/features/admin/adminFormat';
import { BOOKING_STATUS } from '@/features/booking/customerBookings';
import { formatWib } from '@/features/booking/payment';
import { formatRupiah } from '@/lib/format';
import { Badge, DetailList, DrawerSection, ReadOnlyBadge } from './AdminParts';

function demoPaymentStatus(order) {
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

/** Drawer detail pesanan mode demo (desain Monitoring · Drawer Detail), hanya baca. */
export default function OrderDrawer({ order, categoryName, onClose }) {
  const id = useId();
  const status = order ? BOOKING_STATUS[order.status] : null;
  const history = order ? orderHistory(order) : [];
  const total = order ? (order.price?.total ?? order.unitPrice * order.qty) : 0;
  const commission = order ? (order.price?.commission ?? Math.round(total * 0.1)) : 0;
  const net = order ? (order.price?.net ?? total - commission) : 0;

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
                  ['Kategori', categoryName ?? '–'],
                  ['Jadwal', formatScheduleLong(order.start, order.hours)],
                  ['Mode', order.mode],
                  ['Alamat', order.address],
                ]}
              />
            </DrawerSection>

            <DrawerSection id={`${id}-biaya`} title="Biaya & Pembayaran" icon={WalletIcon}>
              <div className="ad-cost-box">
                <dl className="ad-cost-list">
                  <div className="ad-cost-list__row ad-cost-list__row--total">
                    <dt>Total</dt>
                    <dd>{formatRupiah(total)}</dd>
                  </div>
                  <div className="ad-cost-list__row">
                    <dt>Komisi platform (10%)</dt>
                    <dd>{formatRupiah(commission)}</dd>
                  </div>
                  <div className="ad-cost-list__row">
                    <dt>Diteruskan ke penyedia</dt>
                    <dd>{formatRupiah(net)}</dd>
                  </div>
                  <div className="ad-cost-list__row ad-cost-list__row--status">
                    <dt>Status pembayaran</dt>
                    <dd>{demoPaymentStatus(order)}</dd>
                  </div>
                </dl>
              </div>
            </DrawerSection>

            <DrawerSection id={`${id}-riwayat`} title="Riwayat Status" icon={HistoryIcon}>
              <ol className="ad-timeline">
                {history.map((event, index) => (
                  <li key={`${event.label}-${event.at}-${index}`} className={`tone-${event.tone}`}>
                    <span className="ad-timeline__dot" aria-hidden="true" />
                    <div className="ad-timeline__body">
                      <span className="ad-timeline__title">
                        <strong>{event.label}</strong>
                        <span className="ad-actor-chip">
                          <span className="visually-hidden">Oleh </span>
                          {event.by}
                        </span>
                        {index === 0 && <span className="ad-latest">· Terbaru</span>}
                      </span>
                      <time dateTime={event.at}>{formatDateTime(event.at)}</time>
                    </div>
                  </li>
                ))}
              </ol>
            </DrawerSection>
          </div>

          {order.status === 'selesai' && (
            <div className="drawer__foot">
              <p id={`${id}-demo-refund`} className="ad-hint ad-foot-note">
                Hanya tersedia saat terhubung ke server.
              </p>
              <button
                type="button"
                className="btn btn--danger btn--md"
                disabled
                aria-describedby={`${id}-demo-refund`}
              >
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
