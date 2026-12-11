import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { HistoryIcon, ResetIcon, UsersIcon } from '@/components/ui/icons';
import { useAdmin } from '@/context/useAdmin';
import { AUDIT_ACTION_FROM_API, fromApiAudit } from '@/features/admin/adminAdapters';
import { listAdminAudit } from '@/features/admin/adminApi';
import { AUDIT_ACTIONS } from '@/features/admin/adminData';
import { formatDate, formatTime } from '@/features/admin/adminFormat';
import { PATHS, buildAdminPath } from '@/routes/paths';
import {
  AuditActionIcon,
  Avatar,
  Badge,
  EmptyState,
  FilterSelect,
  PageHeader,
  TableFooter,
} from './AdminParts';
import { useRemotePage } from './useRemotePage';

const PAGE_SIZE = 10;
const TARGET_OPTIONS = [
  { value: '', label: 'Semua target' },
  { value: 'user', label: 'Akun' },
  { value: 'provider_profile', label: 'Penyedia' },
  { value: 'review', label: 'Ulasan' },
  { value: 'category', label: 'Kategori' },
];

/** Halaman terkait target; hanya bila namanya dikenal agar kata kunci pencarian berguna. */
function targetHref(entry) {
  if (!entry.target.known) return null;
  const cari = entry.target.label;
  switch (entry.targetType) {
    case 'user':
      return buildAdminPath(PATHS.adminUsers, { cari });
    case 'provider_profile':
      return buildAdminPath(PATHS.adminVerification, {
        cari,
        tab: { setujui_penyedia: 'disetujui', tolak_penyedia: 'ditolak' }[entry.action],
      });
    case 'review':
      return buildAdminPath(PATHS.adminReviews, { cari });
    case 'booking':
      return buildAdminPath(PATHS.adminOrders, { cari });
    default:
      return PATHS.adminCategories;
  }
}

/** Audit Log mode live: jejak `admin_actions` dari GET /admin/audit (AD11), hanya baca. */
export default function LiveAudit() {
  const { users, verifications, reviews, categories } = useAdmin();
  const [adminId, setAdminId] = useState('');
  const [action, setAction] = useState('');
  const [targetType, setTargetType] = useState('');

  const fetchPage = useCallback(
    ({ page, signal }) =>
      listAdminAudit({ page, limit: PAGE_SIZE, action, targetType, adminId, signal }),
    [action, targetType, adminId],
  );
  const { status, items, paging, retry } = useRemotePage(fetchPage, PAGE_SIZE);

  // API hanya mengirim id target: namanya dicari dari data admin yang sudah dimuat.
  const names = useMemo(
    () =>
      new Map([
        ...users.map((u) => [u.id, u.name]),
        ...verifications.map((v) => [v.id, v.name]),
        ...reviews.map((r) => [r.id, r.bookingCode]),
        ...categories.map((c) => [c.id, c.name]),
      ]),
    [users, verifications, reviews, categories],
  );
  const admins = users.filter((u) => u.rawRole === 'admin');
  const filtered = Boolean(adminId || action || targetType);

  const withReset = (setter) => (value) => {
    setter(value);
    paging.resetPage();
  };
  const resetFilters = () => {
    setAdminId('');
    setAction('');
    setTargetType('');
    paging.resetPage();
  };

  return (
    <>
      <PageHeader
        title="Audit Log"
        lead="Catatan seluruh aksi admin. Data tidak dapat diubah atau dihapus."
        readOnly
      />

      <section className="dash-card dash-panel ad-list-card" aria-label="Audit log">
        <div role="search" className="ad-filters">
          <FilterSelect
            label="Aktor"
            icon={UsersIcon}
            value={adminId}
            onChange={withReset(setAdminId)}
            options={[
              { value: '', label: 'Semua aktor' },
              ...admins.map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
          <FilterSelect
            label="Aksi"
            value={action}
            onChange={withReset(setAction)}
            options={[
              { value: '', label: 'Semua aksi' },
              ...Object.entries(AUDIT_ACTION_FROM_API).map(([value, ui]) => ({
                value,
                label: AUDIT_ACTIONS[ui].label,
              })),
            ]}
          />
          <FilterSelect
            label="Target"
            value={targetType}
            onChange={withReset(setTargetType)}
            options={TARGET_OPTIONS}
          />
          {filtered && (
            <button
              type="button"
              className="btn ad-btn-ghost ad-btn-md ad-push-end"
              onClick={resetFilters}
            >
              <ResetIcon size={18} />
              Reset Filter
            </button>
          )}
        </div>

        {status === 'loading' && (
          <p className="ad-muted-text" role="status">
            Memuat audit log...
          </p>
        )}
        {status === 'error' && (
          <EmptyState
            icon={HistoryIcon}
            title="Audit log belum bisa dimuat"
            action={
              <button type="button" className="btn btn--primary" onClick={retry}>
                Coba Lagi
              </button>
            }
          >
            Periksa koneksi, lalu coba lagi.
          </EmptyState>
        )}
        {status === 'ready' && items.length === 0 && (
          <EmptyState
            icon={HistoryIcon}
            title={filtered ? 'Tidak ada log untuk filter ini' : 'Belum ada aksi admin tercatat'}
          >
            {filtered
              ? 'Coba ubah aktor, aksi, atau target.'
              : 'Setiap aksi verifikasi, moderasi ulasan, kategori, atau suspensi tercatat di sini.'}
          </EmptyState>
        )}
        {items.length > 0 && (
          <>
            <div className="dash-table-wrap" aria-busy={status === 'loading'}>
              <table className="dash-table ad-table ad-table--audit">
                <caption className="visually-hidden">Audit log, hanya baca</caption>
                <thead>
                  <tr>
                    <th scope="col">Waktu</th>
                    <th scope="col">Aktor</th>
                    <th scope="col">Aksi</th>
                    <th scope="col">Target</th>
                    <th scope="col">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {items
                    .map((row) => fromApiAudit(row, names))
                    .map((entry) => {
                      const meta = AUDIT_ACTIONS[entry.action];
                      const href = targetHref(entry);
                      return (
                        <tr key={entry.id}>
                          <td>
                            <span className="ad-stack">
                              <strong className="ad-nowrap">{formatDate(entry.at)}</strong>
                              <span className="ad-sub">{formatTime(entry.at)} WIB</span>
                            </span>
                          </td>
                          <td>
                            <span className="ad-person">
                              <Avatar person={entry.actor} size={32} />
                              <span className="ad-person__text">
                                <strong>{entry.actor.name}</strong>
                                <span>Admin</span>
                              </span>
                            </span>
                          </td>
                          <td>
                            <Badge
                              tone={meta.tone}
                              outlined
                              iconNode={
                                <AuditActionIcon
                                  action={entry.action}
                                  size={14}
                                  strokeWidth={2.5}
                                />
                              }
                            >
                              {meta.label}
                            </Badge>
                          </td>
                          <td>
                            {href ? (
                              <Link to={href} className="ad-target-link">
                                {entry.target.label}
                              </Link>
                            ) : (
                              entry.target.label
                            )}
                          </td>
                          <td>{entry.reason || '–'}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            <TableFooter paging={paging} noun="log" />
          </>
        )}
      </section>
    </>
  );
}
