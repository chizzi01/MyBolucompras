import { describe, test, expect } from 'vitest';
import { applyRowChange, shouldInvalidateAllOnStatus } from './realtimeCache';

const map = (r) => ({ id: r.id, objeto: r.objeto });

describe('applyRowChange', () => {
  test('INSERT antepone', () => {
    expect(applyRowChange([{ id: 1, objeto: 'a' }], { eventType: 'INSERT', new: { id: 2, objeto: 'b' }, old: {} }, map))
      .toEqual([{ id: 2, objeto: 'b' }, { id: 1, objeto: 'a' }]);
  });
  test('INSERT eco de fila existente no duplica', () => {
    expect(applyRowChange([{ id: 2, objeto: 'b' }], { eventType: 'INSERT', new: { id: 2, objeto: 'b2' }, old: {} }, map))
      .toEqual([{ id: 2, objeto: 'b2' }]);
  });
  test('UPDATE reemplaza', () => {
    expect(applyRowChange([{ id: 1, objeto: 'a' }], { eventType: 'UPDATE', new: { id: 1, objeto: 'z' }, old: {} }, map))
      .toEqual([{ id: 1, objeto: 'z' }]);
  });
  test('UPDATE de fila inexistente antepone', () => {
    expect(applyRowChange([{ id: 1, objeto: 'a' }], { eventType: 'UPDATE', new: { id: 3, objeto: 'c' }, old: {} }, map))
      .toEqual([{ id: 3, objeto: 'c' }, { id: 1, objeto: 'a' }]);
  });
  test('DELETE remoto quita por old.id', () => {
    expect(applyRowChange([{ id: 1 }, { id: 2 }], { eventType: 'DELETE', new: {}, old: { id: 1 } }, map)).toEqual([{ id: 2 }]);
  });
  test('DELETE de id ajeno no cambia nada', () => {
    expect(applyRowChange([{ id: 1 }, { id: 2 }], { eventType: 'DELETE', new: {}, old: { id: 99 } }, map)).toEqual([{ id: 1 }, { id: 2 }]);
  });
  test('sin caché devuelve undefined', () => {
    expect(applyRowChange(undefined, { eventType: 'INSERT', new: { id: 1 }, old: {} }, map)).toBeUndefined();
  });
});

describe('shouldInvalidateAllOnStatus', () => {
  test('invalidar todo solo en re-suscripción', () => {
    expect(shouldInvalidateAllOnStatus(null, 'SUBSCRIBED')).toBe(false);
    expect(shouldInvalidateAllOnStatus('CHANNEL_ERROR', 'SUBSCRIBED')).toBe(true);
    expect(shouldInvalidateAllOnStatus('SUBSCRIBED', 'CLOSED')).toBe(false);
  });
});
