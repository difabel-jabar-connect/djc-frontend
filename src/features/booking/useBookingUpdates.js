import { useEffect, useRef } from 'react';
import { connectSocket } from '@/features/chat/socket';

export const BOOKING_POLL_MS = 20000;

/**
 * Pembaruan pesanan real-time. `onUpdate(payload | null)` dipanggil saat:
 * - server mengirim event Socket.io `booking_updated` { booking_id, code, status };
 * - cadangan berkala tiap `pollMs` selama tab terlihat (perubahan dari job otomatis,
 *   mis. kedaluwarsa bayar / konfirmasi otomatis, tidak lewat socket);
 * - tab dibuka kembali (visibilitychange).
 * Dengan `enabled = false` (sesi demo/tamu) tidak melakukan apa pun.
 */
export function useBookingUpdates(onUpdate, { enabled = true, pollMs = BOOKING_POLL_MS } = {}) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!enabled) return undefined;
    const fire = (payload = null) => onUpdateRef.current?.(payload);
    const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

    let socket = null;
    const onEvent = (payload) => fire(payload ?? null);
    try {
      socket = connectSocket();
      if (typeof socket?.on === 'function') socket.on('booking_updated', onEvent);
    } catch {
      socket = null; // Tanpa socket tetap ada cadangan berkala.
    }

    const timer = setInterval(() => {
      if (visible()) fire(null);
    }, pollMs);
    const onVisibility = () => {
      if (visible()) fire(null);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (typeof socket?.off === 'function') socket.off('booking_updated', onEvent);
    };
  }, [enabled, pollMs]);
}
