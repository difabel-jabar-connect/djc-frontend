import { useEffect, useId, useRef, useState } from 'react';
import Dialog from '@/components/ui/Dialog';
import { PanelHead } from '@/components/dashboard/DashboardWidgets';
import { PlusIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { fromApiAccount } from '@/features/booking/payment';
import {
  createPaymentAccount,
  deletePaymentAccount,
  listPaymentAccounts,
} from '@/features/dashboard/providerApi';
import {
  PROVIDER_IMAGE_TYPES,
  readImageAsDataUrl,
  validateProviderImageFile,
} from '@/features/dashboard/providerImage';
import { apiErrorMessage, apiFieldErrors } from '@/lib/api/client';

const MAX_ACCOUNTS = 5;
const TYPE_LABEL = { bank: 'Rekening bank', ewallet: 'E-wallet', qris: 'QRIS' };
const FIELDS = ['provider_name', 'account_number', 'account_holder', 'image'];
const EMPTY = { type: 'bank', provider_name: '', account_number: '', account_holder: '' };

/** Validasi sesuai kontrak P11; kunci = nama field backend. */
function validate(form, file) {
  if (form.type === 'qris') {
    const errors = {};
    const name = form.provider_name.trim();
    if (name && name.length < 2) {
      errors.provider_name = 'Nama QRIS minimal 2 karakter.';
    }
    const fileError = validateProviderImageFile(file);
    if (fileError) errors.image = fileError;
    return errors;
  }
  const errors = {};
  if (form.provider_name.trim().length < 2) {
    errors.provider_name = 'Nama bank / e-wallet minimal 2 karakter.';
  }
  if (!/^\d{6,30}$/.test(form.account_number.replace(/[\s-]/g, ''))) {
    errors.account_number = 'Nomor rekening / e-wallet berisi 6–30 angka.';
  }
  if (form.account_holder.trim().length < 2) {
    errors.account_holder = 'Nama pemilik rekening minimal 2 karakter.';
  }
  return errors;
}

function AccountForm({ onSubmit, onCancel }) {
  const id = useId();
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const qris = form.type === 'qris';

  const fieldId = (key) => `${id}-${key}`;
  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };
  const showErrors = (next) => {
    setErrors(next);
    const first = FIELDS.find((key) => next[key]);
    if (first) requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
  };
  const errorProps = (key) => ({
    id: fieldId(key),
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${fieldId(key)}-error` : undefined,
  });
  const errorText = (key) =>
    errors[key] && (
      <p id={`${fieldId(key)}-error`} className="form-field__error">
        {errors[key]}
      </p>
    );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const invalid = validate(form, file);
    setSubmitError('');
    showErrors(invalid);
    if (Object.keys(invalid).length) return;
    setBusy(true);
    try {
      const name = form.provider_name.trim();
      await onSubmit(
        qris
          ? {
              type: 'qris',
              ...(name ? { provider_name: name } : {}),
              image: await readImageAsDataUrl(file),
            }
          : {
              type: form.type,
              provider_name: name,
              account_number: form.account_number.replace(/[\s-]/g, ''),
              account_holder: form.account_holder.trim(),
            },
      );
    } catch (err) {
      const fromApi = apiFieldErrors(err, FIELDS);
      if (Object.keys(fromApi).length) showErrors(fromApi);
      else setSubmitError(apiErrorMessage(err, 'Gagal menyimpan tujuan pembayaran.'));
      setBusy(false);
    }
  };

  return (
    <form className="provider-settings-form" noValidate onSubmit={handleSubmit}>
      <div className="provider-form-grid">
        <div className="form-field">
          <label htmlFor={fieldId('type')} className="form-label">
            Jenis tujuan *
          </label>
          <select
            id={fieldId('type')}
            className="form-input"
            value={form.type}
            disabled={busy}
            onChange={(event) => {
              setErrors({});
              set('type', event.target.value);
            }}
          >
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor={fieldId('provider_name')} className="form-label">
            {qris
              ? 'Nama QRIS (opsional)'
              : form.type === 'bank'
                ? 'Nama bank *'
                : 'Nama e-wallet *'}
          </label>
          <input
            {...errorProps('provider_name')}
            className="form-input"
            type="text"
            maxLength={50}
            placeholder={qris ? 'QRIS' : form.type === 'bank' ? 'Contoh: BCA' : 'Contoh: DANA'}
            value={form.provider_name}
            disabled={busy}
            onChange={(event) => set('provider_name', event.target.value)}
          />
          {errorText('provider_name')}
        </div>

        {qris ? (
          <div className="form-field">
            <label htmlFor={fieldId('image')} className="form-label">
              Gambar QRIS (JPG/PNG/WebP, maks 5 MB) *
            </label>
            <input
              {...errorProps('image')}
              className="form-input"
              type="file"
              accept={PROVIDER_IMAGE_TYPES.join(',')}
              disabled={busy}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setErrors({});
              }}
            />
            {errorText('image')}
          </div>
        ) : (
          <>
            <div className="form-field">
              <label htmlFor={fieldId('account_number')} className="form-label">
                {form.type === 'bank' ? 'Nomor rekening *' : 'Nomor e-wallet *'}
              </label>
              <input
                {...errorProps('account_number')}
                className="form-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={40}
                value={form.account_number}
                disabled={busy}
                onChange={(event) => set('account_number', event.target.value)}
              />
              {errorText('account_number')}
            </div>
            <div className="form-field">
              <label htmlFor={fieldId('account_holder')} className="form-label">
                Nama pemilik *
              </label>
              <input
                {...errorProps('account_holder')}
                className="form-input"
                type="text"
                maxLength={100}
                value={form.account_holder}
                disabled={busy}
                onChange={(event) => set('account_holder', event.target.value)}
              />
              {errorText('account_holder')}
            </div>
          </>
        )}
      </div>

      {submitError && (
        <p className="form-field__error" role="alert">
          {submitError}
        </p>
      )}

      <div className="orders-table__actions">
        <button type="submit" className="dash-btn dash-btn--primary" disabled={busy}>
          {busy ? 'Menyimpan...' : 'Simpan Tujuan'}
        </button>
        <button
          type="button"
          className="dash-btn dash-btn--outline"
          disabled={busy}
          onClick={onCancel}
        >
          Batal
        </button>
      </div>
    </form>
  );
}

function DeleteDialog({ account, onClose, onConfirm }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(apiErrorMessage(err, 'Gagal menghapus tujuan pembayaran.'));
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      role="alertdialog"
      labelledBy={`${id}-title`}
      describedBy={`${id}-desc`}
      className="dialog--xs"
    >
      <div className="dialog__form">
        <div className="dialog__head">
          <div className="dialog__head-text">
            <h2 id={`${id}-title`} className="dialog__title">
              Hapus tujuan pembayaran?
            </h2>
            <p id={`${id}-desc`} className="dialog__desc">
              {account.name} {account.number && `(${account.number}) `}tidak lagi tampil ke
              pelanggan.
            </p>
          </div>
          <button
            type="button"
            className="dialog__close"
            aria-label="Tutup dialog"
            disabled={busy}
            onClick={onClose}
          >
            <XIcon size={20} />
          </button>
        </div>
        {error && (
          <p className="form-field__error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog__actions">
          <button
            type="button"
            className="btn btn--outline btn--md"
            disabled={busy}
            onClick={onClose}
          >
            Batal
          </button>
          <button
            type="button"
            className="btn btn--danger-solid btn--md"
            disabled={busy}
            onClick={confirm}
          >
            {busy ? 'Menghapus...' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Tujuan pembayaran penyedia (`#pembayaran`, P11): rekening bank, e-wallet, dan QRIS.
 * `live` = simpan ke backend; selain itu (akun demo) hanya di memori halaman ini.
 */
export default function ProviderPaymentAccountsPanel({ live, onNotice }) {
  const [accounts, setAccounts] = useState([]);
  const [status, setStatus] = useState(live ? 'loading' : 'ready');
  const [attempt, setAttempt] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const sectionRef = useRef(null);
  const addRef = useRef(null);

  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    setStatus('loading');
    listPaymentAccounts({ signal: controller.signal })
      .then((rows) => {
        if (controller.signal.aborted) return;
        setAccounts(rows.map(fromApiAccount));
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [live, attempt]);

  const closeForm = () => {
    setFormOpen(false);
    requestAnimationFrame(() => {
      if (addRef.current && !addRef.current.disabled) {
        addRef.current.focus();
      } else {
        sectionRef.current?.querySelector('button:not([disabled])')?.focus();
      }
    });
  };

  const handleCreate = async (payload) => {
    const row = live
      ? await createPaymentAccount(payload)
      : {
          ...payload,
          id: `demo-pay-${Date.now()}`,
          provider_name: payload.provider_name ?? 'QRIS',
          qris_image_url: payload.image ?? null,
        };
    setAccounts((list) => [...list, fromApiAccount(row)]);
    closeForm();
    onNotice?.(`${TYPE_LABEL[payload.type]} ditambahkan ke tujuan pembayaran.`);
  };

  const handleDelete = async () => {
    if (live) await deletePaymentAccount(deleting.id);
    setAccounts((list) => list.filter((item) => item.id !== deleting.id));
    onNotice?.(`${deleting.name} dihapus dari tujuan pembayaran.`);
    setDeleting(null);
  };

  const full = accounts.length >= MAX_ACCOUNTS;

  return (
    <section
      ref={sectionRef}
      id="pembayaran"
      className="dash-card dash-panel"
      aria-labelledby="pembayaran-title"
    >
      <PanelHead id="pembayaran-title" title="Tujuan Pembayaran">
        <button
          ref={addRef}
          type="button"
          className="dash-btn dash-btn--primary"
          disabled={status !== 'ready' || full || formOpen}
          onClick={() => setFormOpen(true)}
        >
          <PlusIcon size={16} />
          Tambah Tujuan
        </button>
      </PanelHead>
      <p className="dash-panel__note">
        Pelanggan membayar langsung ke Anda. Data ini hanya tampil ke pelanggan yang pesanannya
        sudah Anda terima, dan tidak pernah tampil di profil publik. Maksimal {MAX_ACCOUNTS} tujuan
        ({accounts.length} terisi). Pembayaran tunai (COD) selalu tersedia.
      </p>

      {status === 'loading' && <p role="status">Memuat tujuan pembayaran...</p>}
      {status === 'error' && (
        <div className="provider-feedback provider-feedback--error" role="alert">
          <span>Tujuan pembayaran belum bisa dimuat.</span>
          <button
            type="button"
            className="dash-btn dash-btn--outline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Coba Lagi
          </button>
        </div>
      )}

      {formOpen && <AccountForm onSubmit={handleCreate} onCancel={closeForm} />}

      {status === 'ready' &&
        (accounts.length ? (
          <ul className="provider-accounts">
            {accounts.map((account) => (
              <li key={account.id} className="provider-accounts__item">
                {account.qrisUrl && (
                  <img
                    src={account.qrisUrl}
                    alt={
                      !account.name || account.name.toLowerCase() === 'qris'
                        ? 'Kode QRIS'
                        : `Kode QRIS ${account.name}`
                    }
                    className="provider-accounts__qris"
                  />
                )}
                <span className="provider-accounts__text">
                  <span className="dash-muted">{TYPE_LABEL[account.type] ?? account.type}</span>
                  <strong>
                    {account.name}
                    {account.number && ` · ${account.number}`}
                  </strong>
                  {account.holder && <span className="dash-muted">a.n. {account.holder}</span>}
                </span>
                <button
                  type="button"
                  className="dash-btn dash-btn--danger"
                  aria-label={`Hapus ${account.name} ${account.number}`.trim()}
                  onClick={() => setDeleting(account)}
                >
                  <TrashIcon size={14} />
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        ) : (
          !formOpen && (
            <p className="agenda__empty">
              Belum ada tujuan pembayaran. Tanpa rekening atau QRIS, pelanggan hanya bisa membayar
              tunai (COD).
            </p>
          )
        ))}

      {deleting && (
        <DeleteDialog
          key={deleting.id}
          account={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={handleDelete}
        />
      )}
    </section>
  );
}
