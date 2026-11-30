import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY = { status: 'loading', items: [], page: 0, totalItems: 0, totalPages: 0, error: null };

/**
 * Daftar ulasan bertahap ("Muat lebih banyak").
 * `fetchPage({ page, signal })` harus stabil (useCallback); berganti = muat ulang dari awal.
 * status: 'loading' | 'ready' | 'more' (memuat halaman berikutnya) | 'error'.
 */
export function useReviewPages(fetchPage, { enabled = true } = {}) {
  const [state, setState] = useState(EMPTY);
  const request = useRef(null);

  const load = useCallback(
    (page) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setState((current) => (page === 1 ? EMPTY : { ...current, status: 'more', error: null }));
      fetchPage({ page, signal: controller.signal })
        .then((result) => {
          if (controller.signal.aborted) return;
          setState((current) => ({
            status: 'ready',
            items: page === 1 ? result.items : [...current.items, ...result.items],
            page,
            totalItems: result.totalItems,
            totalPages: result.totalPages,
            error: null,
          }));
        })
        .catch((error) => {
          if (controller.signal.aborted || error?.name === 'AbortError') return;
          setState((current) => ({ ...current, status: 'error', error }));
        });
    },
    [fetchPage],
  );

  useEffect(() => {
    if (!enabled) return undefined;
    load(1);
    return () => request.current?.abort();
  }, [enabled, load]);

  return {
    ...state,
    hasMore: state.page < state.totalPages,
    loadMore: () => load(state.page + 1),
    retry: () => load(state.page + 1),
  };
}
