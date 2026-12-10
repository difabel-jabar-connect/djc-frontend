import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/context/useAuth';
import { SESSION_STORAGE_KEY, homePathFor } from '@/features/auth/session';
import { formatWib } from '@/features/booking/payment';
import {
  advanceClock,
  forcePayout,
  getSimState,
  loadAccounts,
  loadAdminId,
  loginAs,
  refundAfterPayout,
  resetClock,
  resetData,
  runJob,
  saveAdminId,
  setNextTransferOutcome,
  simulatePay,
} from '@/features/dev/devSimApi';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useRouteFocus } from '@/hooks/useRouteFocus';
import { apiErrorMessage } from '@/lib/api/client';
import { formatRupiah } from '@/lib/format';
import { PATHS } from '@/routes/paths';
import './devSimulation.css';

const ROLE_GROUPS = [
  { role: 'admin', label: 'Admin' },
  { role: 'provider', label: 'Penyedia' },
  { role: 'customer', label: 'Pelanggan' },
];

const DEFAULT_JOBS = ['expire-payments', 'auto-confirm', 'scheduled-payouts', 'flag-stuck-payouts'];

const JOB_LABELS = {
  'expire-payments': 'Kedaluwarsakan pembayaran',
  'auto-confirm': 'Konfirmasi otomatis',
  'scheduled-payouts': 'Pencairan terjadwal (Senin 08.00)',
  'flag-stuck-payouts': 'Tandai pencairan macet',
};

const SKIPPED_REASONS = {
  outside_window: 'di luar jendela Senin 08.00 WIB',
};

const PAY_OUTCOME_LABELS = {
  success: 'Sukses',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

const PAYOUT_STATUS_LABELS = {
  requested: 'Diminta',
  processing: 'Diproses',
  succeeded: 'Berhasil',
  failed: 'Gagal',
};

function clearCachedSession() {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Abaikan bila sessionStorage tidak tersedia.
  }
}

function formatJobMessage(name, result) {
  const label = JOB_LABELS[name] ?? name;
  const processed = Number(result?.processed ?? 0);
  const parts = [`${label} — Diproses: ${processed}`];
  if (typeof result?.skipped === 'string' && result.skipped) {
    parts.push(`dilewati: ${SKIPPED_REASONS[result.skipped] ?? result.skipped}`);
  } else if (typeof result?.skipped === 'number' && result.skipped > 0) {
    parts.push(`dilewati: ${result.skipped}`);
  }
  if (typeof result?.rejected === 'number' && result.rejected > 0) {
    parts.push(`ditolak: ${result.rejected}`);
  }
  return parts.join(' · ');
}

function isMultipleOfQuarter(value) {
  const scaled = Math.round(value * 4);
  return Math.abs(value * 4 - scaled) < 1e-9;
}

/** Halaman simulasi pengujian pembayaran (khusus development, tidak masuk build produksi). */
export default function DevSimulationPage() {
  useDocumentTitle('Simulasi Pengujian');
  const mainRef = useRef(null);
  useRouteFocus(mainRef);

  const { user, status: authStatus } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [simState, setSimState] = useState(null);
  const [loadingState, setLoadingState] = useState(false);
  const [cachedAccounts, setCachedAccounts] = useState(() => loadAccounts());
  const [savedAdminId, setSavedAdminId] = useState(() => loadAdminId());

  const [busyKey, setBusyKey] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [customHours, setCustomHours] = useState('');
  const [duplicateByBooking, setDuplicateByBooking] = useState({});
  const [confirmRefundId, setConfirmRefundId] = useState(null);
  const [resetText, setResetText] = useState('');

  const isBusy = Boolean(busyKey);

  useEffect(() => {
    if (isAdmin && user?.id) {
      saveAdminId(user.id);
      setSavedAdminId(String(user.id));
    }
  }, [isAdmin, user?.id]);

  const fetchState = useCallback(async ({ signal } = {}) => {
    const data = await getSimState({ signal });
    setSimState(data);
    if (Array.isArray(data?.accounts)) {
      setCachedAccounts(data.accounts);
    }
    return data;
  }, []);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    let ignore = false;
    setLoadingState(true);
    setErrorMessage('');
    getSimState({ signal: controller.signal })
      .then((data) => {
        if (ignore) return;
        setSimState(data);
        if (Array.isArray(data?.accounts)) {
          setCachedAccounts(data.accounts);
        }
      })
      .catch((error) => {
        if (ignore || error?.name === 'AbortError') return;
        setErrorMessage(apiErrorMessage(error, 'Gagal memuat status simulasi.'));
      })
      .finally(() => {
        if (!ignore) setLoadingState(false);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [isAdmin]);

  const accounts = useMemo(
    () => (Array.isArray(simState?.accounts) ? simState.accounts : cachedAccounts),
    [simState?.accounts, cachedAccounts],
  );

  const groupedAccounts = useMemo(
    () =>
      ROLE_GROUPS.map((group) => ({
        ...group,
        items: accounts.filter((acc) => acc.role === group.role),
      })).filter((group) => group.items.length > 0),
    [accounts],
  );

  const runAdminAction = async (key, action, formatSuccess) => {
    if (isBusy) return;
    setBusyKey(key);
    setErrorMessage('');
    try {
      const result = await action();
      await fetchState();
      setStatusMessage(formatSuccess(result));
    } catch (error) {
      setErrorMessage(apiErrorMessage(error, 'Tindakan simulasi gagal dijalankan.'));
    } finally {
      setBusyKey('');
    }
  };

  const handleLoginAs = async (accountId, targetRole, actionKey, redirectPath) => {
    if (isBusy) return;
    setBusyKey(actionKey);
    setErrorMessage('');
    try {
      const res = await loginAs(accountId);
      clearCachedSession();
      const nextPath = redirectPath ?? homePathFor(res?.user?.role ?? targetRole);
      window.location.assign(nextPath);
    } catch (error) {
      setErrorMessage(apiErrorMessage(error, 'Gagal mengganti akun aktif.'));
      setBusyKey('');
    }
  };

  const handleAdvanceClock = (hours, key) => {
    runAdminAction(
      key,
      () => advanceClock(hours),
      () => `Jam aplikasi dimajukan ${hours} jam.`,
    );
  };

  const handleCustomClockSubmit = (event) => {
    event.preventDefault();
    const hours = Number(customHours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 2000 || !isMultipleOfQuarter(hours)) {
      setErrorMessage('Masukkan jumlah jam lebih dari 0, maksimal 2000, dan kelipatan 0,25.');
      return;
    }
    handleAdvanceClock(hours, 'clock-custom');
  };

  const handleResetClock = () => {
    runAdminAction(
      'clock-reset',
      () => resetClock(),
      () => 'Jam aplikasi direset ke waktu nyata.',
    );
  };

  const handleRunJob = (name) => {
    runAdminAction(
      `job-${name}`,
      () => runJob(name),
      (res) => formatJobMessage(res?.name ?? name, res?.result),
    );
  };

  const handleSimulatePay = (row, outcome) => {
    const duplicate = Boolean(duplicateByBooking[row.booking_id]);
    runAdminAction(
      `pay-${row.booking_id}-${outcome}`,
      () => simulatePay(row.booking_id, { outcome, duplicate }),
      (res) =>
        `Pembayaran ${row.code} (${PAY_OUTCOME_LABELS[outcome] ?? outcome}${duplicate ? ', notifikasi ganda' : ''}): status ${res?.booking?.status ?? '-'}.`,
    );
  };

  const handleNextTransferChange = (event) => {
    const value = event.target.value;
    const outcome = value === 'failed' ? 'failed' : null;
    runAdminAction(
      'next-transfer',
      () => setNextTransferOutcome(outcome),
      () =>
        outcome === 'failed'
          ? 'Hasil transfer berikutnya diatur: Paksa gagal.'
          : 'Hasil transfer berikutnya diatur: Normal (berhasil).',
    );
  };

  const handleForcePayout = (payout, outcome) => {
    runAdminAction(
      `payout-${payout.id}-${outcome}`,
      () => forcePayout(payout.id, outcome),
      () =>
        `Pencairan ${payout.provider_name} dipaksa ${outcome === 'failed' ? 'gagal' : 'berhasil'}.`,
    );
  };

  const handleConfirmRefund = (row) => {
    setConfirmRefundId(null);
    runAdminAction(
      `refund-${row.booking_id}`,
      () => refundAfterPayout(row.booking_id),
      (res) => `Potongan pendapatan ${formatRupiah(Number(res?.clawback ?? 0))}`,
    );
  };

  const handleResetData = () => {
    if (resetText !== 'RESET') return;
    runAdminAction(
      'reset-data',
      async () => {
        const res = await resetData('RESET');
        setResetText('');
        setConfirmRefundId(null);
        setDuplicateByBooking({});
        return res;
      },
      (res) => `Dihapus ${Number(res?.deleted_bookings ?? 0)} pesanan.`,
    );
  };

  const jobs =
    Array.isArray(simState?.jobs) && simState.jobs.length > 0 ? simState.jobs : DEFAULT_JOBS;
  const pendingPayments = simState?.pending_payments ?? [];
  const recentPayouts = simState?.recent_payouts ?? [];
  const recentCompleted = simState?.recent_completed ?? [];
  const pendingBankAccounts = simState?.pending_bank_accounts ?? [];
  const nextOutcome = simState?.mock?.next_transfer_outcome === 'failed' ? 'failed' : '';

  return (
    <main id="main-content" ref={mainRef} tabIndex={-1} className="dev-sim">
      <header className="dev-sim__header">
        <div className="dev-sim__topbar">
          <span>{user ? `Masuk sebagai: ${user.name} (${user.role})` : 'Belum masuk (tamu)'}</span>
          {user && <Link to={homePathFor(user.role)}>Kembali ke halaman utama peran</Link>}
        </div>
        <h1>Simulasi Pengujian (khusus development)</h1>
        <p className="dev-sim__note">
          Halaman ini tidak ada di versi produksi. Semua tindakan mengubah data lokal.
        </p>
      </header>

      <div className="dev-sim__status-wrap" role="status" aria-live="polite">
        {statusMessage && <p className="dev-sim__status">{statusMessage}</p>}
      </div>

      {errorMessage && (
        <p className="dev-sim__alert" role="alert">
          {errorMessage}
        </p>
      )}

      <section className="dev-sim__card" aria-labelledby="sim-accounts-heading">
        <h2 id="sim-accounts-heading">Ganti akun aktif</h2>

        {!isAdmin && savedAdminId && (
          <div className="dev-sim__actions">
            <button
              type="button"
              className="btn btn--primary dev-sim__btn"
              disabled={isBusy}
              aria-busy={busyKey === 'back-to-admin'}
              onClick={() =>
                handleLoginAs(savedAdminId, 'admin', 'back-to-admin', PATHS.devSimulation)
              }
            >
              Kembali ke admin
            </button>
          </div>
        )}

        {groupedAccounts.length === 0 ? (
          <p className="dev-sim__muted">
            Masuk sebagai admin sekali untuk memuat daftar akun. <Link to={PATHS.login}>Masuk</Link>
          </p>
        ) : (
          <div className="dev-sim__role-groups">
            {groupedAccounts.map((group) => (
              <div key={group.role} className="dev-sim__role-group">
                <h3>{group.label}</h3>
                <ul className="dev-sim__account-list">
                  {group.items.map((account) => {
                    const displayName = account.full_name || account.name || account.email;
                    const key = `login-${account.id}`;
                    return (
                      <li key={account.id} className="dev-sim__account-item">
                        <span className="dev-sim__account-meta">
                          {account.email}
                          {account.status && account.status !== 'active'
                            ? ` · ${account.status}`
                            : ''}
                        </span>
                        <button
                          type="button"
                          className="btn btn--outline dev-sim__btn"
                          disabled={isBusy}
                          aria-busy={busyKey === key}
                          onClick={() => handleLoginAs(account.id, account.role, key)}
                        >
                          Masuk sebagai {displayName}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {!isAdmin && authStatus !== 'checking' && (
        <section className="dev-sim__card" aria-label="Akses kontrol simulasi">
          <p className="dev-sim__muted">Kontrol simulasi hanya untuk admin.</p>
        </section>
      )}

      {isAdmin && loadingState && !simState && (
        <section className="dev-sim__card" aria-busy="true">
          <p className="dev-sim__muted">Memuat data simulasi…</p>
        </section>
      )}

      {isAdmin && simState && (
        <>
          <section className="dev-sim__card" aria-labelledby="sim-clock-heading">
            <h2 id="sim-clock-heading">Jam aplikasi</h2>
            <div className="dev-sim__clock-info">
              <p>Sekarang (jam aplikasi): {formatWib(simState.clock?.now)}</p>
              <p>Dimajukan {simState.clock?.offset_hours ?? 0} jam</p>
            </div>
            <div className="dev-sim__actions">
              <button
                type="button"
                className="btn btn--outline dev-sim__btn"
                disabled={isBusy}
                aria-busy={busyKey === 'clock-0.5'}
                onClick={() => handleAdvanceClock(0.5, 'clock-0.5')}
              >
                +30 menit
              </button>
              <button
                type="button"
                className="btn btn--outline dev-sim__btn"
                disabled={isBusy}
                aria-busy={busyKey === 'clock-24'}
                onClick={() => handleAdvanceClock(24, 'clock-24')}
              >
                +24 jam
              </button>
              <button
                type="button"
                className="btn btn--outline dev-sim__btn"
                disabled={isBusy}
                aria-busy={busyKey === 'clock-72'}
                onClick={() => handleAdvanceClock(72, 'clock-72')}
              >
                +72 jam
              </button>
              <button
                type="button"
                className="btn btn--danger dev-sim__btn"
                disabled={isBusy}
                aria-busy={busyKey === 'clock-reset'}
                onClick={handleResetClock}
              >
                Reset jam
              </button>
            </div>
            <form className="dev-sim__form-row" onSubmit={handleCustomClockSubmit} noValidate>
              <div className="dev-sim__field">
                <label htmlFor="sim-custom-hours">Maju (jam)</label>
                <input
                  id="sim-custom-hours"
                  type="number"
                  className="dev-sim__input"
                  min="0.25"
                  max="2000"
                  step="0.25"
                  placeholder="Contoh: 12"
                  value={customHours}
                  onChange={(event) => setCustomHours(event.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn--primary dev-sim__btn"
                disabled={isBusy}
                aria-busy={busyKey === 'clock-custom'}
              >
                Majukan
              </button>
            </form>
          </section>

          <section className="dev-sim__card" aria-labelledby="sim-jobs-heading">
            <h2 id="sim-jobs-heading">Proses otomatis</h2>
            <div className="dev-sim__actions">
              {jobs.map((jobName) => {
                const key = `job-${jobName}`;
                return (
                  <button
                    key={jobName}
                    type="button"
                    className="btn btn--outline dev-sim__btn"
                    disabled={isBusy}
                    aria-busy={busyKey === key}
                    onClick={() => handleRunJob(jobName)}
                  >
                    {JOB_LABELS[jobName] ?? jobName}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="dev-sim__card" aria-labelledby="sim-payments-heading">
            <h2 id="sim-payments-heading">Pembayaran menunggu</h2>
            {pendingPayments.length === 0 ? (
              <p className="dev-sim__muted">Tidak ada pesanan yang menunggu pembayaran.</p>
            ) : (
              <div className="dev-sim__table-wrap">
                <table className="dev-sim__table" aria-labelledby="sim-payments-heading">
                  <thead>
                    <tr>
                      <th scope="col">Kode</th>
                      <th scope="col">Pelanggan</th>
                      <th scope="col">Penyedia</th>
                      <th scope="col">Total</th>
                      <th scope="col">Batas bayar (WIB)</th>
                      <th scope="col">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingPayments.map((row) => {
                      const dupId = `sim-dup-${row.booking_id}`;
                      return (
                        <tr key={row.booking_id}>
                          <td>
                            <code>{row.code}</code>
                          </td>
                          <td>{row.customer_name}</td>
                          <td>{row.provider_name}</td>
                          <td>{formatRupiah(Number(row.price_total ?? 0))}</td>
                          <td>{formatWib(row.payment_due_at)}</td>
                          <td>
                            <div className="dev-sim__row-controls">
                              <label htmlFor={dupId} className="dev-sim__checkbox">
                                <input
                                  id={dupId}
                                  type="checkbox"
                                  checked={Boolean(duplicateByBooking[row.booking_id])}
                                  onChange={(event) =>
                                    setDuplicateByBooking((prev) => ({
                                      ...prev,
                                      [row.booking_id]: event.target.checked,
                                    }))
                                  }
                                />
                                <span>Notifikasi ganda</span>
                              </label>
                              <button
                                type="button"
                                className="btn btn--primary dev-sim__btn"
                                disabled={isBusy}
                                aria-busy={busyKey === `pay-${row.booking_id}-success`}
                                onClick={() => handleSimulatePay(row, 'success')}
                              >
                                Sukses
                              </button>
                              <button
                                type="button"
                                className="btn btn--danger dev-sim__btn"
                                disabled={isBusy}
                                aria-busy={busyKey === `pay-${row.booking_id}-failed`}
                                onClick={() => handleSimulatePay(row, 'failed')}
                              >
                                Gagal
                              </button>
                              <button
                                type="button"
                                className="btn btn--outline dev-sim__btn"
                                disabled={isBusy}
                                aria-busy={busyKey === `pay-${row.booking_id}-expired`}
                                onClick={() => handleSimulatePay(row, 'expired')}
                              >
                                Kedaluwarsa
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="dev-sim__card" aria-labelledby="sim-payouts-heading">
            <h2 id="sim-payouts-heading">Pencairan</h2>
            <div className="dev-sim__field">
              <label htmlFor="sim-next-transfer">Hasil transfer berikutnya</label>
              <select
                id="sim-next-transfer"
                className="dev-sim__select"
                value={nextOutcome}
                disabled={isBusy}
                aria-busy={busyKey === 'next-transfer'}
                onChange={handleNextTransferChange}
              >
                <option value="">Normal (berhasil)</option>
                <option value="failed">Paksa gagal</option>
              </select>
            </div>

            {recentPayouts.length === 0 ? (
              <p className="dev-sim__muted">Belum ada riwayat pencairan.</p>
            ) : (
              <div className="dev-sim__table-wrap">
                <table className="dev-sim__table" aria-labelledby="sim-payouts-heading">
                  <thead>
                    <tr>
                      <th scope="col">Penyedia</th>
                      <th scope="col">Jumlah</th>
                      <th scope="col">Diterima</th>
                      <th scope="col">Status</th>
                      <th scope="col">Macet?</th>
                      <th scope="col">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentPayouts.map((payout) => {
                      const canForce =
                        payout.status === 'requested' || payout.status === 'processing';
                      return (
                        <tr key={payout.id}>
                          <td>{payout.provider_name}</td>
                          <td>{formatRupiah(Number(payout.amount ?? 0))}</td>
                          <td>{formatRupiah(Number(payout.net_amount ?? 0))}</td>
                          <td>
                            <span
                              className={`dev-sim__badge${payout.status === 'failed' ? ' dev-sim__badge--danger' : payout.status === 'succeeded' ? ' dev-sim__badge--success' : ''}`}
                            >
                              {PAYOUT_STATUS_LABELS[payout.status] ?? payout.status}
                            </span>
                            {payout.failure_reason && (
                              <div className="dev-sim__account-meta">{payout.failure_reason}</div>
                            )}
                          </td>
                          <td>
                            {payout.flagged_at ? `Ya (${formatWib(payout.flagged_at)})` : 'Tidak'}
                          </td>
                          <td>
                            {canForce ? (
                              <div className="dev-sim__row-controls">
                                <button
                                  type="button"
                                  className="btn btn--primary dev-sim__btn"
                                  disabled={isBusy}
                                  aria-busy={busyKey === `payout-${payout.id}-succeeded`}
                                  onClick={() => handleForcePayout(payout, 'succeeded')}
                                >
                                  Paksa berhasil
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--danger dev-sim__btn"
                                  disabled={isBusy}
                                  aria-busy={busyKey === `payout-${payout.id}-failed`}
                                  onClick={() => handleForcePayout(payout, 'failed')}
                                >
                                  Paksa gagal
                                </button>
                              </div>
                            ) : (
                              <span>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="dev-sim__card" aria-labelledby="sim-refund-heading">
            <h2 id="sim-refund-heading">Refund setelah cair</h2>
            {recentCompleted.length === 0 ? (
              <p className="dev-sim__muted">Belum ada pesanan selesai.</p>
            ) : (
              <div className="dev-sim__table-wrap">
                <table className="dev-sim__table" aria-labelledby="sim-refund-heading">
                  <thead>
                    <tr>
                      <th scope="col">Kode</th>
                      <th scope="col">Penyedia</th>
                      <th scope="col">Total</th>
                      <th scope="col">Selesai (WIB)</th>
                      <th scope="col">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCompleted.map((row) => {
                      const confirming = confirmRefundId === row.booking_id;
                      const key = `refund-${row.booking_id}`;
                      return (
                        <tr key={row.booking_id}>
                          <td>
                            <code>{row.code}</code>
                          </td>
                          <td>{row.provider_name}</td>
                          <td>{formatRupiah(Number(row.price_total ?? 0))}</td>
                          <td>{formatWib(row.completed_at)}</td>
                          <td>
                            <div className="dev-sim__row-controls">
                              {confirming ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn--danger-solid dev-sim__btn"
                                    disabled={isBusy}
                                    aria-busy={busyKey === key}
                                    onClick={() => handleConfirmRefund(row)}
                                  >
                                    Yakin? Klik lagi untuk refund
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn--outline dev-sim__btn"
                                    disabled={isBusy}
                                    onClick={() => setConfirmRefundId(null)}
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn--danger dev-sim__btn"
                                  disabled={isBusy}
                                  onClick={() => setConfirmRefundId(row.booking_id)}
                                >
                                  Refund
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
            )}
          </section>

          <section className="dev-sim__card" aria-labelledby="sim-otp-heading">
            <h2 id="sim-otp-heading">OTP rekening</h2>
            {pendingBankAccounts.length === 0 ? (
              <p className="dev-sim__muted">Tidak ada rekening yang menunggu verifikasi OTP.</p>
            ) : (
              <div className="dev-sim__table-wrap">
                <table className="dev-sim__table" aria-labelledby="sim-otp-heading">
                  <thead>
                    <tr>
                      <th scope="col">Penyedia</th>
                      <th scope="col">Rekening</th>
                      <th scope="col">Kode OTP</th>
                      <th scope="col">Berlaku sampai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingBankAccounts.map((bank) => (
                      <tr key={bank.id}>
                        <td>{bank.provider_name}</td>
                        <td>
                          {bank.bank_code} ****{bank.account_last4}
                        </td>
                        <td>
                          {bank.otp?.code ? (
                            <strong className="dev-sim__otp">{bank.otp.code}</strong>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{bank.otp?.expires_at ? formatWib(bank.otp.expires_at) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section
            className="dev-sim__card dev-sim__card--danger"
            aria-labelledby="sim-reset-heading"
          >
            <h2 id="sim-reset-heading">Reset data transaksi</h2>
            <p className="dev-sim__muted">
              Menghapus seluruh pesanan, pembayaran, pendapatan, pencairan, rekening, OTP, chat
              pesanan, dan ulasan serta mereset jam aplikasi. Akun, profil, dan layanan tetap
              dipertahankan.
            </p>
            <div className="dev-sim__form-row">
              <div className="dev-sim__field">
                <label htmlFor="sim-reset-confirm">Ketik RESET untuk konfirmasi</label>
                <input
                  id="sim-reset-confirm"
                  type="text"
                  className="dev-sim__input"
                  autoComplete="off"
                  placeholder="RESET"
                  value={resetText}
                  onChange={(event) => setResetText(event.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn--danger-solid dev-sim__btn"
                disabled={isBusy || resetText !== 'RESET'}
                aria-busy={busyKey === 'reset-data'}
                onClick={handleResetData}
              >
                Reset
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
