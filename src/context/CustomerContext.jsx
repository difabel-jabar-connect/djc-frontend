import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAuth } from '@/context/useAuth';
import { SAMPLE_BOOKINGS, findBooking, nextBookingCode } from '@/features/booking/customerBookings';
import { fromApiBooking, isBackendBooking } from '@/features/booking/bookingAdapters';
import {
  cancelBooking as cancelBookingRequest,
  confirmBooking as confirmBookingRequest,
  getBookingDetail,
  listCustomerBookings,
} from '@/features/booking/bookingApi';
import { submitReview } from '@/features/reviews/reviewsApi';
import { useBookingUpdates } from '@/features/booking/useBookingUpdates';
import { isBackendId } from '@/features/chat/chatSync';
import { CustomerContext } from './useCustomer';

const FAVORITES_KEY = 'djc.favorites';

const nowStamp = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function mergeBooking(existing, incoming) {
  if (!existing) return incoming;
  return {
    ...existing,
    ...incoming,
    // Pertahankan snapshot penyedia lokal (rating/kategori) bila respons daftar belum memilikinya.
    provider: {
      ...existing.provider,
      ...incoming.provider,
      rating: incoming.provider?.rating || existing.provider?.rating || 0,
      reviewCount: incoming.provider?.reviewCount || existing.provider?.reviewCount || 0,
      category:
        incoming.provider?.category && incoming.provider.category !== 'Layanan'
          ? incoming.provider.category
          : existing.provider?.category || incoming.provider?.category || 'Layanan',
    },
    // Pertahankan riwayat lengkap jika item sebelumnya sudah memuat detail.
    history:
      incoming.hasFullHistory || !existing.hasFullHistory ? incoming.history : existing.history,
    hasFullHistory: Boolean(incoming.hasFullHistory || existing.hasFullHistory),
  };
}

function bookingsReducer(bookings, action) {
  switch (action.type) {
    case 'replace':
      return action.bookings;
    case 'sync': {
      // Pembaruan diam-diam dari daftar: gabungkan dengan data lama agar riwayat status
      // hasil GET /bookings/:id tidak hilang.
      return action.bookings.map((incoming) => {
        const existing = bookings.find((b) => b.id && b.id === incoming.id);
        if (!existing) return incoming;
        const merged = mergeBooking(existing, incoming);
        return incoming.history?.length ? merged : { ...merged, history: existing.history };
      });
    }
    case 'upsert': {
      const index = bookings.findIndex(
        (b) =>
          (action.booking.id && b.id === action.booking.id) ||
          b.code.toLowerCase() === String(action.booking.code).toLowerCase(),
      );
      if (index === -1) return [action.booking, ...bookings];
      return bookings.map((b, i) => (i === index ? mergeBooking(b, action.booking) : b));
    }
    case 'create': {
      const initialStatus = action.booking.status ?? 'menunggu_bayar';
      return [
        {
          ...action.booking,
          // Kode dari backend (POST /bookings) bila ada; selain itu kode lokal berikutnya.
          code: action.booking.code ?? nextBookingCode(bookings),
          status: initialStatus,
          unread: false,
          history: [{ status: initialStatus, by: 'Anda', at: nowStamp() }],
        },
        ...bookings,
      ];
    }
    case 'cancel':
      return bookings.map((b) => {
        if (b.code !== action.code) return b;
        const nextStatus = b.status === 'dibayar' ? 'dikembalikan' : 'dibatalkan';
        return {
          ...b,
          status: nextStatus,
          contact: null,
          allowedActions: [],
          cancelReason: action.reason,
          ...(nextStatus === 'dikembalikan' ? { refundedAt: new Date().toISOString() } : {}),
          history: [...b.history, { status: nextStatus, by: 'Anda', at: nowStamp() }],
        };
      });
    case 'confirm':
      return bookings.map((b) =>
        b.code === action.code
          ? {
              ...b,
              status: 'selesai',
              completedAt: new Date().toISOString(),
              contact: null,
              canReview: true,
              reviewed: false,
              allowedActions: ['review'],
              history: [...b.history, { status: 'selesai', by: 'Anda', at: nowStamp() }],
            }
          : b,
      );
    case 'read':
      return bookings.map((b) => (b.code === action.code ? { ...b, unread: false } : b));
    case 'review':
      return bookings.map((b) =>
        b.code === action.code
          ? {
              ...b,
              reviewed: true,
              canReview: false,
              allowedActions: Array.isArray(b.allowedActions)
                ? b.allowedActions.filter((a) => a !== 'review')
                : [],
              review: action.review,
            }
          : b,
      );
    default:
      return bookings;
  }
}

function readFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY)) ?? [];
  } catch {
    return [];
  }
}

/**
 * Data milik pelanggan: pesanan & penyedia favorit.
 * - Untuk akun pelanggan backend (id UUID, FE-04 & FE-05a): otomatis memuat dari
 *   GET /bookings, GET /bookings/:id, POST /bookings/:id/confirm, POST /bookings/:id/cancel,
 *   dan POST /bookings/:id/reviews.
 * - Untuk akun demo lokal (`u-budi`) atau `initialBookings` pada unit test: memakai data lokal.
 */
export function CustomerProvider({ children, initialBookings }) {
  const { user, status: authStatus } = useAuth();
  const checkingAuth = initialBookings === undefined && authStatus === 'checking';
  const useBackend =
    initialBookings === undefined && user?.role === 'customer' && isBackendId(user?.id);

  const [bookings, dispatch] = useReducer(
    bookingsReducer,
    initialBookings !== undefined
      ? initialBookings
      : checkingAuth || useBackend
        ? []
        : SAMPLE_BOOKINGS,
  );
  const [bookingsStatus, setBookingsStatus] = useState(() =>
    checkingAuth || useBackend ? 'loading' : 'ready',
  );
  const [bookingsError, setBookingsError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [favorites, setFavorites] = useState(readFavorites);
  const bookingsRef = useRef(bookings);
  bookingsRef.current = bookings;

  useEffect(() => {
    if (initialBookings !== undefined) return undefined;
    if (checkingAuth) {
      dispatch({ type: 'replace', bookings: [] });
      setBookingsStatus('loading');
      setBookingsError(null);
      return undefined;
    }
    if (!useBackend) {
      dispatch({ type: 'replace', bookings: SAMPLE_BOOKINGS });
      setBookingsStatus('ready');
      setBookingsError(null);
      return undefined;
    }

    const controller = new AbortController();
    let ignore = false;
    dispatch({ type: 'replace', bookings: [] });
    setBookingsStatus('loading');
    setBookingsError(null);

    listCustomerBookings({ signal: controller.signal })
      .then((rows) => {
        if (ignore) return;
        dispatch({ type: 'replace', bookings: rows.map((row) => fromApiBooking(row)) });
        setBookingsStatus('ready');
      })
      .catch((error) => {
        if (ignore || error?.name === 'AbortError') return;
        setBookingsError(error?.message || 'Daftar pesanan belum bisa dimuat.');
        setBookingsStatus('error');
      });

    return () => {
      ignore = true;
      controller.abort();
    };
  }, [checkingAuth, useBackend, user?.id, initialBookings, refreshTick]);

  const refreshBookings = useCallback(() => {
    if (useBackend) setRefreshTick((n) => n + 1);
  }, [useBackend]);

  // Real-time (#5/#11): status pesanan berubah di sisi penyedia/sistem → daftar & detail
  // diperbarui tanpa layar memuat dan tanpa pelanggan menekan muat ulang.
  const liveUpdates = initialBookings === undefined && !checkingAuth && useBackend;
  useBookingUpdates(
    (payload) => {
      listCustomerBookings()
        .then((rows) =>
          dispatch({ type: 'sync', bookings: rows.map((row) => fromApiBooking(row)) }),
        )
        .catch(() => {});
      const id = payload?.booking_id;
      if (id && isBackendId(id)) {
        getBookingDetail(id)
          .then((raw) => raw && dispatch({ type: 'upsert', booking: fromApiBooking(raw) }))
          .catch(() => {});
      }
    },
    { enabled: liveUpdates },
  );

  const upsertBooking = useCallback((raw) => {
    if (!raw) return null;
    const mapped = fromApiBooking(raw);
    dispatch({ type: 'upsert', booking: mapped });
    return mapped;
  }, []);

  const loadBookingDetail = useCallback(
    async (codeOrId, { signal } = {}) => {
      if (!useBackend) return null;
      const existing =
        findBooking(bookingsRef.current, codeOrId) ??
        bookingsRef.current.find((b) => b.id === codeOrId);
      const targetId = isBackendBooking(existing)
        ? existing.id
        : isBackendId(codeOrId)
          ? codeOrId
          : null;
      if (!targetId) return existing ?? null;
      const raw = await getBookingDetail(targetId, { signal });
      if (!raw) return existing ?? null;
      const mapped = fromApiBooking(raw);
      dispatch({ type: 'upsert', booking: mapped });
      return mapped;
    },
    [useBackend],
  );

  const cancelBooking = useCallback(async (code, reason) => {
    const existing = findBooking(bookingsRef.current, code);
    if (isBackendBooking(existing)) {
      const updated = await cancelBookingRequest(existing.id, reason);
      dispatch({ type: 'upsert', booking: fromApiBooking(updated) });
      return;
    }
    dispatch({ type: 'cancel', code, reason });
  }, []);

  const confirmBooking = useCallback(async (code) => {
    const existing = findBooking(bookingsRef.current, code);
    if (isBackendBooking(existing)) {
      const updated = await confirmBookingRequest(existing.id);
      dispatch({ type: 'upsert', booking: fromApiBooking(updated) });
      return;
    }
    dispatch({ type: 'confirm', code });
  }, []);

  const reviewBooking = useCallback(async (code, review) => {
    const existing = findBooking(bookingsRef.current, code);
    if (isBackendBooking(existing)) {
      await submitReview(existing.id, { rating: review.rating, comment: review.text });
      // Backend menghitung ulang rating penyedia; ambil detail terbaru agar kartu penyedia segar.
      try {
        const fresh = await getBookingDetail(existing.id);
        if (fresh) dispatch({ type: 'upsert', booking: fromApiBooking(fresh) });
      } catch {
        // Ulasan sudah tersimpan; rating lama hanya tampil sampai halaman dimuat ulang.
      }
    }
    dispatch({ type: 'review', code, review });
  }, []);

  const markRead = useCallback((code) => dispatch({ type: 'read', code }), []);
  // Kode dihitung di sini juga agar halaman sukses langsung tahu kode pesanan baru.
  const createBooking = useCallback(
    (booking) => {
      const code = booking.code ?? nextBookingCode(bookings);
      dispatch({ type: 'create', booking });
      return code;
    },
    [bookings],
  );

  const toggleFavorite = useCallback((providerId) => {
    setFavorites((current) => {
      const next = current.includes(providerId)
        ? current.filter((id) => id !== providerId)
        : [...current, providerId];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // abaikan
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      bookings,
      bookingsStatus,
      bookingsError,
      refreshBookings,
      loadBookingDetail,
      upsertBooking,
      createBooking,
      cancelBooking,
      confirmBooking,
      reviewBooking,
      markRead,
      favorites,
      toggleFavorite,
    }),
    [
      bookings,
      bookingsStatus,
      bookingsError,
      refreshBookings,
      loadBookingDetail,
      upsertBooking,
      createBooking,
      cancelBooking,
      confirmBooking,
      reviewBooking,
      markRead,
      favorites,
      toggleFavorite,
    ],
  );
  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}
