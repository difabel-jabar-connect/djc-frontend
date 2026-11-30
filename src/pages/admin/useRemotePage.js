import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/**
 * Halaman tabel dari server (filter & paginasi di backend). Nomor halaman memakai `?halaman=`
 * seperti `usePagedList`. `fetchPage({ page, signal })` harus stabil (useCallback).
 */
export function useRemotePage(fetchPage, pageSize) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('halaman')) || 1);
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, totalPages: 1 });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((current) => ({ ...current, status: 'loading' }));
    fetchPage({ page, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setState({ status: 'ready', ...result });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        setState({ status: 'error', items: [], total: 0, totalPages: 1, error });
      });
    return () => controller.abort();
  }, [fetchPage, page, attempt]);

  const buildHref = (target) => {
    const next = new URLSearchParams(params);
    if (target > 1) next.set('halaman', String(target));
    else next.delete('halaman');
    const query = next.toString();
    return query ? `?${query}` : '?';
  };
  const resetPage = () =>
    setParams(
      (prev) => {
        if (!prev.has('halaman')) return prev;
        const next = new URLSearchParams(prev);
        next.delete('halaman');
        return next;
      },
      { replace: true },
    );

  const from = state.total ? (page - 1) * pageSize + 1 : 0;
  return {
    status: state.status,
    error: state.error ?? null,
    items: state.items,
    retry: () => setAttempt((n) => n + 1),
    paging: {
      page,
      totalPages: state.totalPages,
      total: state.total,
      from,
      to: Math.min(from + state.items.length - 1, state.total),
      buildHref,
      resetPage,
    },
  };
}

/** Nilai yang baru berubah setelah `delay` ms tanpa perubahan (kolom pencarian). */
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
