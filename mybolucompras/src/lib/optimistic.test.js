import { describe, test, expect } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { optimisticUpdate } from './optimistic';

describe('optimisticUpdate', () => {
  test('rollback restaura snapshot exacto', () => {
    const qc = new QueryClient();
    const prev = [{ id: 1 }, { id: 2 }];
    qc.setQueryData(['deudas', 'u'], prev);
    const rollback = optimisticUpdate(qc, ['deudas', 'u'], l => l.filter(d => d.id !== 1));
    expect(qc.getQueryData(['deudas', 'u'])).toEqual([{ id: 2 }]);
    rollback();
    expect(qc.getQueryData(['deudas', 'u'])).toBe(prev);
  });
});
