import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import DashboardShell from '@/components/dashboard/DashboardShell';
import { useAuth } from '@/context/useAuth';
import { isBackendId } from '@/features/chat/chatSync';
import { PROVIDER_ID } from '@/features/dashboard/providerDashboardData';
import { getBankAccounts, getEarningsSummary } from '@/features/earnings/earningsApi';
import { getProviderProfile } from '@/features/providers/providerProfiles';
import { getOwnProviderProfile } from '@/features/dashboard/providerApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useScrollOverflow } from '@/hooks/useScrollOverflow';
import { apiErrorMessage } from '@/lib/api/client';
import { buildProviderPath } from '@/routes/paths';
import { providerNavItems, providerTabItems } from '../providerNav';
import BankAccountPanel from './BankAccountPanel';
import EarningsHistory from './EarningsHistory';
import EarningsSummary from './EarningsSummary';
import PayoutDialog from './PayoutDialog';
import PayoutList from './PayoutList';
import './earnings.css';

const TABS = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'riwayat', label: 'Riwayat' },
  { id: 'pencairan', label: 'Pencairan' },
  { id: 'rekening', label: 'Rekening' },
];

const VALID_TABS = new Set(TABS.map((t) => t.id));

/** Halaman Pendapatan penyedia: ringkasan, riwayat transaksi, pencairan dana, dan rekening ber-OTP. */
export default function ProviderEarningsPage() {
  useDocumentTitle('Pendapatan');
  const { user } = useAuth();
  const live = isBackendId(user?.id);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = VALID_TABS.has(rawTab) ? rawTab : 'ringkasan';
  const startAddingBank = activeTab === 'rekening' && searchParams.get('tambah') === '1';
  const historyType = searchParams.get('type') ?? '';
  const historyStatus = searchParams.get('status') ?? '';

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(live);
  const [summaryError, setSummaryError] = useState('');
  const [summaryTick, setSummaryTick] = useState(0);

  const [bankData, setBankData] = useState(null);
  const [bankLoading, setBankLoading] = useState(live);
  const [bankError, setBankError] = useState('');
  const [bankTick, setBankTick] = useState(0);

  const [verificationStatus, setVerificationStatus] = useState(null);
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutRefreshKey, setPayoutRefreshKey] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef({});
  const tabListRef = useRef(null);
  useScrollOverflow(tabListRef, activeTab);

  useEffect(() => {
    const el = tabListRef.current;
    const active = tabRefs.current[activeTab];
    if (!el || !active || el.scrollWidth <= el.clientWidth) return;
    const box = el.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    const offset = item.left - box.left + el.scrollLeft;
    el.scrollLeft = Math.max(0, offset - (el.clientWidth - item.width) / 2);
  }, [activeTab]);

  // Status verifikasi menentukan ajakan di ringkasan (menunggu admin ≠ profil belum lengkap).
  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    getOwnProviderProfile({ signal: controller.signal })
      .then((profile) => setVerificationStatus(profile?.verification_status ?? null))
      .catch(() => {});
    return () => controller.abort();
  }, [live]);

  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    let ignore = false;
    setSummaryLoading(true);
    setSummaryError('');
    getEarningsSummary({ signal: controller.signal })
      .then((data) => {
        if (!ignore) setSummary(data);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ignore) return;
        setSummaryError(apiErrorMessage(err, 'Gagal memuat ringkasan pendapatan.'));
      })
      .finally(() => {
        if (!ignore) setSummaryLoading(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [live, summaryTick]);

  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    let ignore = false;
    setBankLoading(true);
    setBankError('');
    getBankAccounts({ signal: controller.signal })
      .then((data) => {
        if (!ignore) setBankData(data);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ignore) return;
        setBankError(apiErrorMessage(err, 'Gagal memuat informasi rekening.'));
      })
      .finally(() => {
        if (!ignore) setBankLoading(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [live, bankTick]);

  const selectTab = useCallback(
    (tabId) => {
      setSearchParams({ tab: tabId });
    },
    [setSearchParams],
  );

  const handleGoToBank = useCallback(() => {
    setSearchParams({ tab: 'rekening', tambah: '1' });
  }, [setSearchParams]);

  const handleStartAddingHandled = useCallback(() => {
    setSearchParams(
      (prev) => {
        if (!prev.has('tambah')) return prev;
        const next = new URLSearchParams(prev);
        next.delete('tambah');
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const handleHistoryFilterChange = useCallback(
    ({ type, status }) => {
      const next = { tab: 'riwayat' };
      if (type) next.type = type;
      if (status) next.status = status;
      setSearchParams(next);
    },
    [setSearchParams],
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    selectTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const handlePayoutSuccess = () => {
    setPayoutOpen(false);
    setAnnouncement('Pencairan diajukan.');
    setSummaryTick((n) => n + 1);
    setPayoutRefreshKey((n) => n + 1);
    selectTab('pencairan');
  };

  const handleBankUpdated = (nextBank, { refreshSummary = false } = {}) => {
    setBankData(nextBank);
    if (refreshSummary) setSummaryTick((n) => n + 1);
  };

  const profile = getProviderProfile(PROVIDER_ID);
  const displayName = live ? user.name : profile.name;
  const initials = live ? user.initials : profile.initials;

  return (
    <DashboardShell
      subtitle="Talenta Difabel, Jabar Inklusif"
      navLabel="Menu penyedia"
      navItems={providerNavItems({ page: 'earnings', newCount: 0, chatUnread: 0 })}
      tabItems={providerTabItems({ newCount: 0, chatUnread: 0 })}
      user={{
        name: displayName,
        initials,
        role: 'Penyedia Layanan',
        color: '#0b3c6e',
      }}
      userMenuItems={[{ label: 'Lihat Profil Publik', to: buildProviderPath(PROVIDER_ID) }]}
      sidebarNote={{ text: 'Bersama Mewujudkan Jawa Barat yang Lebih Inklusif' }}
    >
      <div className="earnings-page">
        <header className="earnings-head">
          <h1>Pendapatan</h1>
          <p>Pantau pendapatan dari pesanan, riwayat transaksi, pencairan dana, dan rekeningmu.</p>
        </header>

        <p className="visually-hidden" role="status" aria-live="polite">
          {announcement}
        </p>

        {!live ? (
          <div className="earnings-state">
            <p>Pendapatan hanya tersedia untuk akun yang terhubung ke server.</p>
          </div>
        ) : (
          <>
            <div
              ref={tabListRef}
              className="earnings-tabs"
              role="tablist"
              aria-label="Bagian pendapatan"
            >
              {TABS.map((tab, index) => {
                const selected = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`earnings-tab-${tab.id}`}
                    className="earnings-tab"
                    aria-selected={selected}
                    aria-controls={`earnings-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(tab.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id={`earnings-panel-${activeTab}`}
              aria-labelledby={`earnings-tab-${activeTab}`}
              className="earnings-panel"
            >
              {activeTab === 'ringkasan' && (
                <EarningsSummary
                  summary={summary}
                  verificationStatus={verificationStatus}
                  loading={summaryLoading}
                  error={summaryError}
                  hasTransactions={false}
                  onRetry={() => setSummaryTick((n) => n + 1)}
                  onOpenPayout={() => setPayoutOpen(true)}
                  onGoToBank={handleGoToBank}
                />
              )}

              {activeTab === 'riwayat' && (
                <EarningsHistory
                  type={historyType}
                  status={historyStatus}
                  onFilterChange={handleHistoryFilterChange}
                />
              )}

              {activeTab === 'pencairan' && <PayoutList refreshKey={payoutRefreshKey} />}

              {activeTab === 'rekening' && (
                <BankAccountPanel
                  bankData={bankData}
                  loading={bankLoading}
                  error={bankError}
                  startAdding={startAddingBank}
                  onStartAddingHandled={handleStartAddingHandled}
                  onRetry={() => setBankTick((n) => n + 1)}
                  onUpdated={handleBankUpdated}
                />
              )}
            </div>

            {payoutOpen && summary && (
              <PayoutDialog
                summary={summary}
                bankAccount={bankData?.active ?? null}
                onClose={() => setPayoutOpen(false)}
                onSuccess={handlePayoutSuccess}
              />
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
