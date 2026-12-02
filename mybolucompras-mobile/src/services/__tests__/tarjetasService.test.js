jest.mock('../../lib/supabase', () => ({ supabase: {} }));
const { mapFromDB, mapToDB, nombreTarjeta } = require('../tarjetasService');

test('mapFromDB snake_case → camelCase', () => {
  expect(mapFromDB({ id: 'a', banco: 'Galicia', red: 'visa', ultimos4: '1234', cierre: '2026-09-05', cierre_anterior: '2026-08-05', vencimiento_anterior: null }))
    .toEqual(expect.objectContaining({ id: 'a', ultimos4: '1234', cierreAnterior: '2026-08-05', vencimientoAnterior: '', alias: '', orden: 0 }));
});
test('mapToDB solo pisa campos del patch', () => {
  expect(mapToDB({ cierre: '2026-09-05', cierreAnterior: '' })).toEqual({ cierre: '2026-09-05', cierre_anterior: null });
});
test('nombreTarjeta: alias gana; si no banco+red+4', () => {
  expect(nombreTarjeta({ alias: 'Mi visa', banco: 'X' })).toBe('Mi visa');
  expect(nombreTarjeta({ banco: 'Galicia', red: 'mastercard', ultimos4: '9876' })).toBe('Galicia Mastercard •9876');
});
