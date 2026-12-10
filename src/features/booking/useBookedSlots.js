import { useEffect, useState } from 'react';
import { getBookedSlots } from './bookingApi';
import { toISODate } from './schedule';

/**
 * Memuat rentang jam yang sudah terisi (`[{ start_time, end_time }]`) untuk penyedia dan tanggal
 * tertentu. Membatalkan permintaan lama saat tanggal berubah atau komponen dilepas; error tidak
 * memblokir pemesanan (status `'error'`, `ranges: []`).
 */
export function useBookedSlots(providerId, date) {
  const dateIso = date instanceof Date ? toISODate(date) : String(date || '').slice(0, 10);
  const active = Boolean(providerId && /^\d{4}-\d{2}-\d{2}$/.test(dateIso));
  const key = active ? `${providerId}|${dateIso}` : '';

  const [state, setState] = useState({ key: '', status: 'idle', ranges: [] });

  useEffect(() => {
    if (!active) return undefined;
    const controller = new AbortController();
    let ignore = false;
    setState({ key, status: 'loading', ranges: [] });

    getBookedSlots(providerId, dateIso, { signal: controller.signal })
      .then((ranges) => {
        if (ignore) return;
        setState({ key, status: 'ready', ranges: Array.isArray(ranges) ? ranges : [] });
      })
      .catch((error) => {
        if (ignore || error?.name === 'AbortError') return;
        setState({ key, status: 'error', ranges: [] });
      });

    return () => {
      ignore = true;
      controller.abort();
    };
  }, [active, key, providerId, dateIso]);

  if (!active) return { ranges: [], status: 'idle' };
  if (state.key !== key) return { ranges: [], status: 'loading' };
  return { ranges: state.ranges, status: state.status };
}
