import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SAMPLE_AUDIT_LOG,
  SAMPLE_CATEGORIES,
  SAMPLE_ORDERS,
  SAMPLE_REVIEWS,
  SAMPLE_USERS,
  SAMPLE_VERIFICATIONS,
} from '@/features/admin/adminData';
import {
  INVITE_HOURS,
  formatPhone,
  generateTempPassword,
  regionShort,
} from '@/features/admin/accountForm';
import {
  activateAdminUser,
  updateAdminUserEmail,
  createAdminCategory,
  createAdminProvider,
  getAdminDashboard,
  listAdminCategories,
  listAdminProviders,
  listAdminReviews,
  listAdminUsers,
  moderateAdminReview,
  suspendAdminUser,
  updateAdminCategory,
  verifyAdminProvider,
} from '@/features/admin/adminApi';
import {
  fromApiAdminCategory,
  fromApiAdminProvider,
  fromApiAdminReview,
  fromApiAdminUser,
} from '@/features/admin/adminAdapters';
import { avatarColor, initialsOf } from '@/features/admin/adminFormat';
import {
  SAMPLE_NOTIFICATION_PREFS,
  SAMPLE_PLATFORM_INFO,
  SAMPLE_SESSIONS,
} from '@/features/admin/settingsData';
import {
  SAMPLE_ALUMNI,
  SAMPLE_REPORTS,
  SAMPLE_REVISIONS,
  SAMPLE_SERVICES,
} from '@/features/pengelola/pengelolaData';
import { isBackendId } from '@/features/chat/chatSync';
import { isTest } from '@/config/env';
import { AdminContext } from './useAdmin';

/** Jeda tiruan "Memproses..." pada mode demo lokal agar tombol tidak terkirim dua kali. */
const LATENCY = isTest ? 0 : 600;
const TOAST_MS = 6000;

/** Pastikan akun admin yang masuk ada di daftar user (sumber data Profil Saya). */
function withSelf(users, actor) {
  if (users.some((u) => u.id === actor.id)) return users;
  return [
    {
      id: actor.id,
      name: actor.name,
      initials: actor.initials,
      color: actor.color,
      email: actor.email ?? '',
      phone: '',
      role: 'pengelola',
      position: actor.roleLabel ?? '',
      city: 'Bandung',
      region: 'Kota Bandung',
      status: 'aktif',
      joinedAt: new Date().toISOString(),
      lastActiveAt: null,
      suspension: null,
      invite: null,
    },
    ...users,
  ];
}

const initialDemoData = (actor) => ({
  verifications: [...SAMPLE_VERIFICATIONS, ...SAMPLE_REVISIONS],
  alumni: SAMPLE_ALUMNI,
  services: SAMPLE_SERVICES,
  reports: SAMPLE_REPORTS,
  users: withSelf(SAMPLE_USERS, actor),
  sessions: SAMPLE_SESSIONS,
  notificationPrefs: SAMPLE_NOTIFICATION_PREFS,
  platformInfo: SAMPLE_PLATFORM_INFO,
  categories: SAMPLE_CATEGORIES,
  reviews: SAMPLE_REVIEWS,
  orders: SAMPLE_ORDERS,
  audit: SAMPLE_AUDIT_LOG,
});

const emptyLiveData = (actor) => ({
  verifications: [],
  alumni: SAMPLE_ALUMNI,
  services: SAMPLE_SERVICES,
  reports: SAMPLE_REPORTS,
  users: withSelf([], actor),
  sessions: SAMPLE_SESSIONS,
  notificationPrefs: SAMPLE_NOTIFICATION_PREFS,
  platformInfo: SAMPLE_PLATFORM_INFO,
  categories: [],
  reviews: [],
  orders: [],
  audit: [],
});

/** "LOG-2026-10-28-00419": tanggal WIB + nomor urut berikutnya. */
function nextLogId(audit, now) {
  const seq = audit.reduce(
    (max, entry) => Math.max(max, Number(entry.id.split('-').pop()) || 0),
    0,
  );
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return `LOG-${wib}-${String(seq + 1).padStart(5, '0')}`;
}

const STATUS_CHANGE = {
  menungguKeDisetujui: {
    field: 'Status',
    before: 'Menunggu',
    beforeTone: 'warning',
    after: 'Disetujui',
    afterTone: 'success',
  },
  menungguKeDitolak: {
    field: 'Status',
    before: 'Menunggu',
    beforeTone: 'warning',
    after: 'Ditolak',
    afterTone: 'danger',
  },
  aktifKeSuspensi: {
    field: 'Status',
    before: 'Aktif',
    beforeTone: 'success',
    after: 'Disuspensi',
    afterTone: 'danger',
  },
  suspensiKeAktif: {
    field: 'Status',
    before: 'Disuspensi',
    beforeTone: 'danger',
    after: 'Aktif',
    afterTone: 'success',
  },
  kategoriNonaktif: {
    field: 'Status',
    before: 'Aktif',
    beforeTone: 'success',
    after: 'Nonaktif',
    afterTone: 'neutral',
  },
  kategoriAktif: {
    field: 'Status',
    before: 'Nonaktif',
    beforeTone: 'neutral',
    after: 'Aktif',
    afterTone: 'success',
  },
};

const VERIFICATION_POLL_MS = 20000;

const REVIEW_LABEL = {
  dilaporkan: 'Dilaporkan',
  ditampilkan: 'Ditampilkan',
  disembunyikan: 'Disembunyikan',
};
const REVIEW_TONE = { dilaporkan: 'warning', ditampilkan: 'success', disembunyikan: 'neutral' };

/**
 * State area Admin: antrean verifikasi, user, kategori, ulasan, pesanan, dan audit log.
 * - Sesi admin backend (actor.id UUID, FE-05c): memuat & menyimpan langsung ke API `/admin/*`.
 * - Sesi demo lokal (`u-andi`) atau `initialState` pada unit test: memakai data contoh lokal.
 */
export function AdminProvider({ actor, initialState, children }) {
  const live = initialState === undefined && isBackendId(actor?.id);
  const [data, setData] = useState(() => ({
    ...(live ? emptyLiveData(actor) : initialDemoData(actor)),
    ...initialState,
  }));
  const [dashboardStats, setDashboardStats] = useState(null);
  const [loadState, setLoadState] = useState(() => (live ? 'loading' : 'ready'));
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    let ignore = false;
    setLoadState('loading');
    setLoadError('');

    Promise.all([
      getAdminDashboard({ signal: controller.signal }),
      listAdminProviders({ limit: 50, signal: controller.signal }),
      listAdminCategories({ signal: controller.signal }),
      listAdminReviews({ limit: 50, signal: controller.signal }),
      listAdminUsers({ limit: 50, signal: controller.signal }),
    ])
      .then(([stats, providers, categories, reviews, users]) => {
        if (ignore) return;
        setDashboardStats(stats);
        setData((prev) => ({
          ...prev,
          verifications: providers.map(fromApiAdminProvider),
          categories: categories.map(fromApiAdminCategory),
          reviews: reviews.map(fromApiAdminReview),
          users: withSelf(users.map(fromApiAdminUser), actor),
        }));
        setLoadState('ready');
      })
      .catch((error) => {
        if (ignore || error?.name === 'AbortError') return;
        setLoadError(error?.message || 'Data dashboard admin belum bisa dimuat.');
        setLoadState('error');
      });

    return () => {
      ignore = true;
      controller.abort();
    };
  }, [live, actor, reloadTick]);

  // Antrean verifikasi & angka ringkasan diperbarui diam-diam (tanpa layar memuat) setiap
  // VERIFICATION_POLL_MS selama tab terlihat, dan segera saat tab kembali dibuka, agar
  // pengajuan penyedia baru muncul tanpa admin harus memuat ulang halaman.
  useEffect(() => {
    if (!live || loadState !== 'ready') return undefined;
    let controller = null;
    const sync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      Promise.all([getAdminDashboard({ signal }), listAdminProviders({ limit: 50, signal })])
        .then(([stats, providers]) => {
          if (signal.aborted) return;
          setDashboardStats(stats);
          setData((prev) => ({ ...prev, verifications: providers.map(fromApiAdminProvider) }));
        })
        .catch(() => {
          // Gagal sesaat (mis. jaringan) diabaikan; dicoba lagi di putaran berikutnya.
        });
    };
    const timer = setInterval(sync, VERIFICATION_POLL_MS);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      controller?.abort();
    };
  }, [live, loadState]);

  const refreshAdmin = useCallback(() => {
    if (live) setReloadTick((n) => n + 1);
  }, [live]);

  const refreshStats = useCallback(async () => {
    if (!live) return;
    try {
      const stats = await getAdminDashboard();
      setDashboardStats(stats);
    } catch {
      // Abaikan kegagalan refresh angka ringkasan setelah mutasi utama berhasil.
    }
  }, [live]);

  const notify = useCallback((message) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  /** Ubah data sekaligus catat Audit Log. `entry` = { action, target, reason, change }. */
  const commit = useCallback(
    (update, entry) => {
      const now = new Date();
      setData((prev) => {
        const next = update(prev, now);
        if (!entry) return next;
        // Aktor = profil terbaru (nama/warna bisa diubah di Pengaturan · Profil Saya).
        const self = prev.users.find((u) => u.id === actor.id) ?? actor;
        return {
          ...next,
          audit: [
            {
              id: nextLogId(prev.audit, now),
              at: now.toISOString(),
              actor: { name: self.name, initials: self.initials, color: self.color },
              change: null,
              ...entry,
            },
            ...next.audit,
          ],
        };
      });
    },
    [actor],
  );

  /** Profil admin yang masuk (dari daftar user, agar perubahan Profil Saya ikut tampil). */
  const self = data.users.find((u) => u.id === actor.id);
  const me = useMemo(
    () =>
      self ? { ...actor, name: self.name, initials: self.initials, color: self.color } : actor,
    [actor, self],
  );

  /** Jalankan aksi async (langsung ke API saat live, atau jeda tiruan pada demo lokal). */
  const run = useCallback(
    async (fn) => {
      if (!live && LATENCY > 0) {
        await new Promise((resolve) => setTimeout(resolve, LATENCY));
      }
      return fn();
    },
    [live],
  );

  const actions = useMemo(() => {
    const decide = async (id, status, note, action, change) => {
      const item = data.verifications.find((v) => v.id === id);
      if (live) {
        await verifyAdminProvider(id, {
          status: status === 'disetujui' ? 'verified' : 'rejected',
          note,
        });
      }
      commit(
        (prev, now) => {
          const verifications = prev.verifications.map((v) =>
            v.id === id
              ? { ...v, status, decision: { by: me.name, at: now.toISOString(), note } }
              : v,
          );
          // Pada mode demo lokal, penyedia yang disetujui ikut dimasukkan ke Kelola User.
          const users =
            !live && status === 'disetujui' && !prev.users.some((u) => u.id === `p-${id}`)
              ? [
                  {
                    id: `p-${id}`,
                    name: item.name,
                    initials: item.initials,
                    color: item.color,
                    email: item.email,
                    phone: item.phone,
                    role: 'penyedia',
                    position: '',
                    city: item.city,
                    status: 'aktif',
                    joinedAt: now.toISOString(),
                    lastActiveAt: null,
                    suspension: null,
                    invite: null,
                  },
                  ...prev.users,
                ]
              : prev.users;
          return { ...prev, verifications, users };
        },
        {
          action,
          target: { type: 'verifikasi', label: item.name },
          reason: note,
          change:
            item.status === 'perbaikan'
              ? { ...change, before: 'Perlu Perbaikan', beforeTone: 'orange' }
              : change,
        },
      );
      await refreshStats();
    };

    const setUserStatus = async (id, status, reason) => {
      const item = data.users.find((u) => u.id === id);
      const suspend = status === 'disuspensi';
      if (live) {
        if (suspend) await suspendAdminUser(id, reason);
        else await activateAdminUser(id, reason);
      }
      commit(
        (prev, now) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.id === id
              ? {
                  ...u,
                  status,
                  suspension: suspend ? { reason, by: me.name, at: now.toISOString() } : null,
                }
              : u,
          ),
        }),
        {
          action: suspend ? 'suspensi_akun' : 'aktifkan_akun',
          target: { type: 'user', label: item.name },
          reason,
          change: suspend ? STATUS_CHANGE.aktifKeSuspensi : STATUS_CHANGE.suspensiKeAktif,
        },
      );
      await refreshStats();
    };

    const setReviewStatus = async (id, status, reason, action) => {
      const item = data.reviews.find((r) => r.id === id);
      if (live) {
        await moderateAdminReview(id, {
          is_hidden: status === 'disembunyikan',
          reason,
        });
      }
      commit(
        (prev, now) => ({
          ...prev,
          reviews: prev.reviews.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status,
                  report: status === 'disembunyikan' ? r.report : null,
                  moderation: { by: me.name, at: now.toISOString(), reason },
                }
              : r,
          ),
        }),
        {
          action,
          target: { type: 'ulasan', label: item.bookingCode },
          reason,
          change: {
            field: 'Ulasan',
            before: REVIEW_LABEL[item.status],
            beforeTone: REVIEW_TONE[item.status],
            after: REVIEW_LABEL[status],
            afterTone: REVIEW_TONE[status],
          },
        },
      );
      await refreshStats();
    };

    return {
      approveProvider: (id, note) =>
        decide(id, 'disetujui', note, 'setujui_penyedia', STATUS_CHANGE.menungguKeDisetujui),
      rejectProvider: (id, reason) =>
        decide(id, 'ditolak', reason, 'tolak_penyedia', STATUS_CHANGE.menungguKeDitolak),

      /** Perbaiki email akun (salah ketik) dan catat di Audit Log. */
      updateUserEmail: async (id, email, reason) => {
        const item = data.users.find((u) => u.id === id);
        if (live) await updateAdminUserEmail(id, { email, reason });
        commit(
          (prev) => ({
            ...prev,
            users: prev.users.map((u) => (u.id === id ? { ...u, email } : u)),
          }),
          {
            action: 'ubah_email',
            target: { type: 'user', label: item.name },
            reason: [`Email lama: ${item.email}`, reason].filter(Boolean).join(' · '),
          },
        );
      },
      suspendUser: (id, reason) => setUserStatus(id, 'disuspensi', reason),
      activateUser: (id, reason) => setUserStatus(id, 'aktif', reason),

      /** Buat akun Mitra Penyedia lewat backend (`POST /admin/providers`, keputusan API-04). */
      createProviderAccount: async (form) => {
        const res = await createAdminProvider({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          password: form.password,
          alumni_reg_no: form.alumni_reg_no.trim(),
          city: form.city.trim(),
        });
        const nowIso = new Date().toISOString();
        const createdUser = fromApiAdminUser({
          id: res.user.id,
          role: 'provider',
          name: res.user.name,
          email: res.user.email,
          phone: res.user.phone,
          status: res.user.status ?? 'active',
          created_at: nowIso,
        });
        const createdProvider = fromApiAdminProvider({
          id: res.provider_profile.id,
          display_name: res.user.name,
          alumni_reg_no: form.alumni_reg_no.trim(),
          city: form.city.trim(),
          district: null,
          has_location: false,
          has_service: false,
          has_schedule: false,
          has_nik: false,
          verification_status: res.provider_profile.verification_status ?? 'pending',
          verified_at: null,
          created_at: nowIso,
          user: res.user,
        });
        commit(
          (prev) => ({
            ...prev,
            users: [createdUser, ...prev.users],
            verifications: [createdProvider, ...prev.verifications],
          }),
          {
            action: 'buat_akun',
            target: { type: 'user', label: res.user.name },
            reason: `Akun mitra penyedia dibuat (No. Alumni ${form.alumni_reg_no.trim()}).`,
          },
        );
        await refreshStats();
        return createdUser;
      },

      /** Buat akun Pengguna/Pengelola (demo lokal); mengembalikan user baru. */
      createAccount: (form) => {
        const now = new Date();
        const name = form.name.trim();
        const invite =
          form.access === 'undangan'
            ? {
                sentAt: now.toISOString(),
                expiresAt: new Date(now.getTime() + INVITE_HOURS * 60 * 60 * 1000).toISOString(),
                link: `${window.location.origin}/aktivasi?token=${Math.random().toString(36).slice(2, 12)}`,
              }
            : null;
        const created = {
          id: `u-${now.getTime().toString(36)}`,
          name,
          initials: initialsOf(name),
          color: avatarColor(name),
          email: form.email.trim().toLowerCase(),
          phone: formatPhone(form.phone),
          role: form.type,
          position: form.type === 'pengelola' ? form.position.trim() : '',
          city: regionShort(form.region),
          region: form.region,
          status: invite ? 'menunggu' : 'aktif',
          joinedAt: now.toISOString(),
          lastActiveAt: null,
          suspension: null,
          invite,
          tempPassword: invite ? null : generateTempPassword(),
        };
        commit(
          (prev) => ({ ...prev, users: [{ ...created, tempPassword: null }, ...prev.users] }),
          {
            action: 'buat_akun',
            target: { type: 'user', label: name },
            reason:
              form.reason.trim() ||
              `Akun ${form.type === 'pengelola' ? 'Pengelola' : 'Pengguna'} dibuat oleh admin.`,
          },
        );
        return created;
      },

      resendInvite: (id) => {
        const item = data.users.find((u) => u.id === id);
        commit(
          (prev, now) => ({
            ...prev,
            users: prev.users.map((u) =>
              u.id === id
                ? {
                    ...u,
                    invite: {
                      ...u.invite,
                      sentAt: now.toISOString(),
                      expiresAt: new Date(now.getTime() + INVITE_HOURS * 3600000).toISOString(),
                    },
                  }
                : u,
            ),
          }),
          {
            action: 'kirim_undangan',
            target: { type: 'user', label: item.name },
            reason: `Tautan aktivasi baru dikirim ke ${item.email}.`,
          },
        );
      },

      hideReview: (id, reason) =>
        setReviewStatus(id, 'disembunyikan', reason, 'sembunyikan_ulasan'),
      showReview: (id, reason) => setReviewStatus(id, 'ditampilkan', reason, 'tampilkan_ulasan'),
      dismissReport: (id, reason) => setReviewStatus(id, 'ditampilkan', reason, 'abaikan_laporan'),

      /** Tambah (tanpa `id`) atau ubah kategori. */
      saveCategory: async (values, id) => {
        const name = values.name.trim();
        if (!id) {
          if (live) {
            const saved = await createAdminCategory({
              name,
              icon: values.icon || null,
              is_active: values.active,
            });
            const mapped = {
              ...fromApiAdminCategory(saved),
              description: values.description.trim() || `Slug: ${saved.slug}`,
            };
            commit((prev) => ({ ...prev, categories: [...prev.categories, mapped] }), {
              action: 'tambah_kategori',
              target: { type: 'kategori', label: name },
              reason: `Kategori baru${values.active ? '' : ' (nonaktif)'} ditambahkan.`,
            });
            return;
          }
          const created = {
            id: `k-${Date.now().toString(36)}`,
            name,
            icon: values.icon,
            description: values.description.trim(),
            services: 0,
            active: values.active,
            updatedAt: new Date().toISOString(),
          };
          commit((prev) => ({ ...prev, categories: [...prev.categories, created] }), {
            action: 'tambah_kategori',
            target: { type: 'kategori', label: name },
            reason: `Kategori baru${values.active ? '' : ' (nonaktif)'} ditambahkan.`,
          });
          return;
        }
        const before = data.categories.find((c) => c.id === id);
        if (live) {
          await updateAdminCategory(id, {
            name,
            icon: values.icon || null,
            is_active: values.active,
          });
        }
        const changed = [
          before.name !== name && 'nama',
          before.icon !== values.icon && 'ikon',
          before.description !== values.description.trim() && 'deskripsi',
          before.active !== values.active && 'status',
        ].filter(Boolean);
        commit(
          (prev, now) => ({
            ...prev,
            categories: prev.categories.map((c) =>
              c.id === id
                ? {
                    ...c,
                    name,
                    icon: values.icon,
                    description: values.description.trim(),
                    active: values.active,
                    updatedAt: now.toISOString(),
                  }
                : c,
            ),
          }),
          {
            action: 'ubah_kategori',
            target: { type: 'kategori', label: name },
            reason: changed.length
              ? `Memperbarui ${changed.join(', ')} kategori.`
              : 'Menyimpan kategori tanpa perubahan.',
          },
        );
      },

      toggleCategory: async (id, reason) => {
        const item = data.categories.find((c) => c.id === id);
        const nextActive = !item.active;
        if (live) {
          await updateAdminCategory(id, { is_active: nextActive });
        }
        commit(
          (prev, now) => ({
            ...prev,
            categories: prev.categories.map((c) =>
              c.id === id ? { ...c, active: nextActive, updatedAt: now.toISOString() } : c,
            ),
          }),
          {
            action: item.active ? 'nonaktifkan_kategori' : 'aktifkan_kategori',
            target: { type: 'kategori', label: item.name },
            reason,
            change: item.active ? STATUS_CHANGE.kategoriNonaktif : STATUS_CHANGE.kategoriAktif,
          },
        );
      },

      deleteCategory: (id) => {
        const item = data.categories.find((c) => c.id === id);
        commit((prev) => ({ ...prev, categories: prev.categories.filter((c) => c.id !== id) }), {
          action: 'hapus_kategori',
          target: { type: 'kategori', label: item.name },
          reason: 'Kategori tanpa layanan dihapus permanen.',
        });
      },
    };
  }, [data, commit, me, live, refreshStats]);

  const settingsActions = useMemo(() => {
    const selfTarget = { type: 'user', label: me.name };
    return {
      updateProfile: (values, changes) =>
        commit(
          (prev) => ({
            ...prev,
            users: prev.users.map((u) =>
              u.id === actor.id
                ? {
                    ...u,
                    name: values.name.trim(),
                    initials: initialsOf(values.name),
                    color: values.color,
                    phone: formatPhone(values.phone),
                    position: values.position.trim(),
                    region: values.region,
                    city: regionShort(values.region),
                  }
                : u,
            ),
          }),
          {
            action: 'ubah_profil',
            target: { ...selfTarget, label: values.name.trim() },
            reason: `Memperbarui ${changes.join(', ')}.`,
          },
        ),

      changePassword: () =>
        commit((prev) => ({ ...prev, sessions: prev.sessions.filter((x) => x.current) }), {
          action: 'ubah_sandi',
          target: selfTarget,
          reason: 'Kata sandi diperbarui; sesi di perangkat lain dikeluarkan.',
        }),

      revokeSessions: (id) => {
        const targets = data.sessions.filter((x) => !x.current && (!id || x.id === id));
        commit(
          (prev) => ({
            ...prev,
            sessions: prev.sessions.filter((x) => !targets.some((t) => t.id === x.id)),
          }),
          {
            action: 'keluarkan_sesi',
            target: {
              type: 'sesi',
              label: id ? targets[0].device : `${targets.length} perangkat lain`,
            },
            reason: id
              ? `Sesi ${targets[0].city} dikeluarkan.`
              : 'Keluar dari semua perangkat lain.',
          },
        );
      },

      setNotificationPref: (id, channel, value) =>
        commit((prev) => ({
          ...prev,
          notificationPrefs: prev.notificationPrefs.map((pref) =>
            pref.id === id ? { ...pref, [channel]: value } : pref,
          ),
        })),

      updatePlatformInfo: (values, changes, reason) => {
        const single = changes.length === 1 && changes[0].before != null ? changes[0] : null;
        const sections = [...new Set(changes.map((c) => c.section))];
        commit(
          (prev) => ({
            ...prev,
            platformInfo: {
              ...values,
              name: values.name.trim(),
              tagline: values.tagline.trim(),
              description: values.description.trim(),
              email: values.email.trim(),
              hours: values.hours.trim(),
              address: values.address.trim(),
            },
          }),
          {
            action: 'ubah_info_platform',
            target: { type: 'pengaturan', label: sections.join(', ') },
            reason,
            change: single && {
              field: single.label,
              before: single.before || '–',
              beforeTone: 'neutral',
              after: single.after || '–',
              afterTone: 'info',
            },
          },
        );
      },
    };
  }, [data.sessions, commit, me, actor.id]);

  const value = useMemo(
    () => ({
      ...data,
      ...actions,
      ...settingsActions,
      actor: me,
      live,
      dashboardStats,
      loadState,
      loadError,
      refreshAdmin,
      commit,
      run,
      toast,
      notify,
      dismissToast,
    }),
    [
      data,
      actions,
      settingsActions,
      me,
      live,
      dashboardStats,
      loadState,
      loadError,
      refreshAdmin,
      commit,
      run,
      toast,
      notify,
      dismissToast,
    ],
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
