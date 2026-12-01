import { test, expect, beforeAll } from 'vitest';

let queryClient, clearPersistedCache;

beforeAll(async () => {
  const store = new Map();
  const ls = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  };
  globalThis.localStorage = ls;
  globalThis.window = { localStorage: ls };
  ({ queryClient, clearPersistedCache } = await import('./queryClient'));
});

test('clearPersistedCache borra bb_rq_v1 y vacía el caché', () => {
  localStorage.setItem('bb_rq_v1', '{"x":1}');
  queryClient.setQueryData(['gastos', 'u1'], [1]);
  clearPersistedCache();
  expect(localStorage.getItem('bb_rq_v1')).toBeNull();
  expect(queryClient.getQueryData(['gastos', 'u1'])).toBeUndefined();
});

test('defaults', () => {
  const d = queryClient.getDefaultOptions().queries;
  expect(d.staleTime).toBe(300000);
  expect(d.gcTime).toBe(86400000);
  expect(d.retry).toBe(1);
  expect(d.refetchOnWindowFocus).toBe(true);
  expect(d.refetchOnReconnect).toBe(true);
});
