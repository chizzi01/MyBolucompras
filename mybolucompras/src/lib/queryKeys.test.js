import { test, expect } from 'vitest';
import { qk } from './queryKeys';

test('keys exactas', () => {
  expect(qk.gastos('u1')).toEqual(['gastos', 'u1']);
  expect(qk.config('u1')).toEqual(['config', 'u1']);
  expect(qk.deudas('u1')).toEqual(['deudas', 'u1']);
  expect(qk.viajes('u1')).toEqual(['viajes', 'u1']);
  expect(qk.viaje('v1')).toEqual(['viaje', 'v1']);
  expect(qk.viajeGastos('v1')).toEqual(['viaje-gastos', 'v1']);
  expect(qk.viajePagos('v1')).toEqual(['viaje-pagos', 'v1']);
  expect(qk.viajeActividades('v1')).toEqual(['viaje-actividades', 'v1']);
  expect(qk.viajeNotas('v1')).toEqual(['viaje-notas', 'v1']);
});
