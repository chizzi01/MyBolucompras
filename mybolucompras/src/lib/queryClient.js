import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';

export const PERSIST_KEY = 'bb_rq_v1';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      gcTime: 24 * 60 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: 1,
    },
  },
});

// Sin `window` (tests en node) no hay storage donde persistir.
export const persister = typeof window !== 'undefined'
  ? createSyncStoragePersister({ storage: window.localStorage, key: PERSIST_KEY })
  : undefined;

export function clearPersistedCache() {
  queryClient.clear();
  try { localStorage.removeItem(PERSIST_KEY); } catch { /* sin storage */ }
}
