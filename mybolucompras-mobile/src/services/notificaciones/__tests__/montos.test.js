const { parseMontoBancario, normalizarMoneda } = require('../montos');
const { esDuplicado } = require('../dedup');
const { esNotificacionDeCompra } = require('../filtro');

test.each([['12.000', 12000], ['1.234,56', 1234.56], ['$1,500', 1500], ['12.50', 12.5], ['1,234.56', 1234.56], ['abc', 0], [12.5, 12.5]])('monto %s', (i, o) => {
  expect(parseMontoBancario(i)).toBe(o);
});
test.each([['usd', 'USD'], ['U$S', 'USD'], ['$', 'ARS'], [undefined, 'ARS'], ['xyz', 'ARS']])('moneda %s', (i, o) => {
  expect(normalizarMoneda(i)).toBe(o);
});
describe('dedup N-03', () => {
  const base = { monto: 10, moneda: 'ARS', ultimos4: '1', fecha_detectada: '2026-09-12T14:36:00.000Z', estado: 'pendiente' };
  test('distinta moneda no es duplicado', () => expect(esDuplicado({ ...base, moneda: 'USD' }, [base])).toBe(false));
  test('distinto comercio no es duplicado', () => expect(esDuplicado({ ...base, comercio_raw: 'A' }, [{ ...base, comercio_raw: 'B' }])).toBe(false));
  test('ventana configurable', () => expect(esDuplicado({ ...base, fecha_detectada: '2026-09-12T14:38:00.000Z' }, [base], 60000)).toBe(false));
});
describe('filtro', () => {
  test('USD sin $ pasa', () => expect(esNotificacionDeCompra({ titulo: 'Pagaste', texto: 'USD 10 en Netflix' })).toBe(true));
  test('comercio "Oferta" en el texto no mata la compra', () => expect(esNotificacionDeCompra({ titulo: 'Pagaste: $500', texto: 'A Oferta SA con tu Visa' })).toBe(true));
});

describe('V-06 / V-07', () => {
  const { parseMontoBancario: pm, normalizarMoneda: nm } = require('../montos');
  test('0,500 y 0.500 son decimales', () => { expect(pm('0,500')).toBe(0.5); expect(pm('0.500')).toBe(0.5); });
  test('moneda soportada se respeta', () => { expect(nm('UYU')).toBe('UYU'); expect(nm('dólar')).toBe('USD'); });
});
