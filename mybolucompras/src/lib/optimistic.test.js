import { describe, test, expect, vi } from 'vitest';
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

  test('rollback invalida la query para revalidar', () => {
    const qc = new QueryClient();
    qc.setQueryData(['deudas', 'u'], [{ id: 1 }]);
    const spy = vi.spyOn(qc, 'invalidateQueries');
    const rollback = optimisticUpdate(qc, ['deudas', 'u'], () => []);
    expect(spy).not.toHaveBeenCalled();
    rollback();
    expect(spy).toHaveBeenCalledWith({ queryKey: ['deudas', 'u'], exact: true });
  });
});
