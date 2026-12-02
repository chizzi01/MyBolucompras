import { costoMensual, dividirMonto, pagadoDelMes } from '../cuotas';
import { getCostoMes, getGastosMes } from '../proyeccion';

const hoy = new Date();
const fmt = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
const mesesAtras = (n) => new Date(hoy.getFullYear(), hoy.getMonth() - n, 1);
const mes = (delta) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() + delta, 1); return { mes: d.getMonth(), anio: d.getFullYear() }; };
const mydata = {};

describe('V-01 costo por mes visto', () => {
  const g = { precio: 100, cuotas: 3, tipo: 'debito', fecha: fmt(mesesAtras(0)) };
  test('suma exacta 100 en los 3 meses', () => {
    const t = [0, 1, 2].reduce((s, d) => s + getCostoMes(g, mydata, mes(d)), 0);
    expect(Math.round(t * 100) / 100).toBe(100);
  });
  test('compra hace 2 meses: hoy es la última cuota', () => {
    const h = { ...g, fecha: fmt(mesesAtras(2)) };
    expect(getCostoMes(h, mydata, mes(0))).toBe(33.34);
    expect(getCostoMes(h, mydata, mes(-1))).toBe(33.33);
  });
});

describe('V-02 no-crédito en cuotas', () => {
  test('3000 en 3 cuotas debito aparece 3 meses', () => {
    const g = { id: 1, precio: 3000, cuotas: 3, tipo: 'debito', fecha: fmt(mesesAtras(0)), isFijo: false };
    const aparece = [0, 1, 2, 3].map(d => getGastosMes([g], mes(d), mydata).length);
    expect(aparece).toEqual([1, 1, 1, 0]);
  });
});

describe('V-04 / V-09 / V-10', () => {
  test('última cuota pagada => saldada después', () => {
    const fp = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
    const ini = mesesAtras(2);
    const fd = `${ini.getFullYear()}-${String(ini.getMonth() + 1).padStart(2, '0')}-01`;
    expect(pagadoDelMes({ cuotas: 3, pagado: true, fecha_pago: fp, fecha_deuda: fd }, new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1))).toBe(true);
  });
  test('pago único se redondea', () => {
    expect(costoMensual({ precio: 10.005, cuotas: 1 })).toBe(10.01);
  });
  test('dividir: creador absorbe centavo', () => {
    expect(dividirMonto(100.01)).toEqual({ otro: 50, creador: 50.01 });
    expect(dividirMonto(100)).toEqual({ otro: 50, creador: 50 });
  });
});

describe('D-08 totalesDeudas', () => {
  const { totalesDeudas } = require('../cuotas');
  const d = (nombre, monto, esAcreedor) => ({ nombre, monto, esAcreedor, pagado: false, moneda: 'ARS', cuotas: 1, tipo: 'transferencia', fechaDeuda: fmt(hoy) });
  test('personas distintas no se compensan', () => {
    const r = totalesDeudas([d('A', 1000, true), d('B', 1000, false)], mydata);
    expect(r.map(x => [x.lado, x.total]).sort()).toEqual([['deben', 1000], ['debo', 1000]]);
  });
  test('misma persona se compensa', () => {
    const r = totalesDeudas([d('A', 5000, true), d('a', 3000, false)], mydata);
    expect(r).toEqual([{ moneda: 'ARS', lado: 'deben', total: 2000, count: 2 }]);
  });
});

describe('V-01/V-04/V-08 menores del Analista', () => {
  const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  test('V-01 crédito post-cierre: 33,33 / 33,33 / 33,34 desde el mes siguiente', () => {
    const g = { precio: 100, cuotas: 3, tipo: 'credito', fecha: fmt(mesesAtras(0)), primeraCuota: ym(mesesAtras(-1)) };
    const c = [1, 2, 3].map(d => getCostoMes(g, mydata, mes(d)));
    expect(c).toEqual([33.33, 33.33, 33.34]);
  });
  test('V-04 crédito con primera_cuota=ini+1: pagar cuota n-1 no salda', () => {
    const row = { pagado: true, cuotas: 3, tipo: 'credito', fecha_deuda: `${ym(mesesAtras(2))}-05`,
      primera_cuota: ym(mesesAtras(1)), fecha_pago: `${ym(mesesAtras(1))}-20` };
    // hoy = ini+2 = última cuota-1 (cuota 2 de 3): pago del mes pasado no cuenta, no saldada
    expect(pagadoDelMes(row, hoy)).toBe(false);
  });
  test('V-08 pagado sin fecha_pago (legacy) no queda pagado para siempre', () => {
    const row = { pagado: true, fecha_pago: null, es_fijo: true, fecha_deuda: `${ym(mesesAtras(3))}-01` };
    expect(pagadoDelMes(row, hoy)).toBe(false);
  });
});

// docs/casos-cierre-tarjeta.md — camino por tarjeta (mydata.tarjetas + gasto.tarjetaId).
describe('casos del analista: primera cuota por tarjeta', () => {
  const { getCreditoBillingStartIndex } = require('../cuotas');
  const { calcularTotalesPorMoneda } = require('../proyeccion');
  const hoyRef = new Date(2026, 0, 5);
  const idx = (y, m) => y * 12 + (m - 1);
  // cierre/vto del primer ciclo (enero del año base); vto en el mes dado.
  const run = (tarjeta, compra, extra = {}) =>
    getCreditoBillingStartIndex({ fecha: compra, tipo: 'credito', tarjetaId: 'T', ...extra }, { tarjetas: [{ id: 'T', ...tarjeta }] }, hoyRef);
  const c15 = { cierre: '2026-01-15', vencimiento: '2026-01-25' };
  const c28 = { cierre: '2026-01-28', vencimiento: '2026-02-07' };
  const dia = (cierre) => ({ cierre, vencimiento: `2026-02-10` });

  test.each([
    [1, '10/01/2026', 2026, 1], [2, '15/01/2026', 2026, 1], [3, '16/01/2026', 2026, 2],
    [4, '31/12/2025', 2026, 1], [5, '16/12/2026', 2027, 1],
  ])('caso %i cierre 15: %s', (_n, f, y, m) => expect(run(c15, f)).toBe(idx(y, m)));

  test.each([[6, '28/01/2026', 2], [7, '29/01/2026', 3]])('caso %i cierre 28 vto mes siguiente', (_n, f, m) =>
    expect(run(c28, f)).toBe(idx(2026, m)));

  test('caso 8: tarjeta sin cierre y sin global -> mes de compra', () =>
    expect(run({ cierre: '' }, '10/01/2026')).toBe(idx(2026, 1)));

  test('caso 9: vto-cierre > 25 días: JS cae a mes de compra (SQL usa el global: divergencia abierta)', () =>
    expect(run({ cierre: '2026-01-15', vencimiento: '2026-03-01' }, '10/01/2026')).toBe(idx(2026, 1)));

  test('caso 10: primera cuota no depende de cuotas', () =>
    expect(run(c15, '10/01/2026', { cuotas: 1 })).toBe(run(c15, '10/01/2026', { cuotas: 12 })));

  // casos 11-13 (es_fijo/débito, UPDATE, recalculo al cargar cierre) son triggers SQL, sin equivalente JS.

  test.each([
    [14, '2026-01-31', '30/01/2026', 2026, 2], [15, '2026-01-31', '31/01/2026', 2026, 2],
    [16, '2026-01-31', '01/02/2026', 2026, 3], [17, '2026-01-31', '29/03/2026', 2026, 4],
    [18, '2026-01-31', '30/03/2026', 2026, 4], [19, '2026-01-31', '31/03/2026', 2026, 4],
    [20, '2026-01-30', '30/01/2026', 2026, 2], [21, '2026-01-30', '31/01/2026', 2026, 3],
    [22, '2026-01-30', '30/03/2026', 2026, 4], [22, '2026-01-30', '31/03/2026', 2026, 5],
    [23, '2026-01-29', '29/01/2026', 2026, 2], [24, '2026-01-29', '30/01/2026', 2026, 3],
    [26, '2026-01-29', '29/03/2026', 2026, 4],
  ])('caso %i anclaje día (cierre %s) compra %s', (_n, cierre, f, y, m) =>
    expect(run(dia(cierre), f)).toBe(idx(y, m)));

  test('caso 25: cierre 29, 2028 bisiesto, compra 29-feb -> 2028-03', () =>
    expect(getCreditoBillingStartIndex({ fecha: '29/02/2028', tipo: 'credito', tarjetaId: 'T' },
      { tarjetas: [{ id: 'T', cierre: '2028-01-29', vencimiento: '2028-02-10' }] }, new Date(2028, 0, 5))).toBe(idx(2028, 3)));

  test('invariante: tarjetas con las mismas fechas que el global dan el mismo total mensual', () => {
    const sepFechas = { cierreAnterior: '2026-08-27', vencimientoAnterior: '2026-09-10', cierre: '2026-09-24', vencimiento: '2026-10-08' };
    const global = { ...sepFechas };
    const porTarjeta = { ...sepFechas, tarjetas: [{ id: 'A', ...sepFechas }, { id: 'B', ...sepFechas }] };
    const base = [
      { id: 1, precio: 900, cuotas: 3, tipo: 'credito', fecha: '10/09/2026' },
      { id: 2, precio: 500, cuotas: 1, tipo: 'credito', fecha: '28/09/2026' },
      { id: 3, precio: 1200, cuotas: 6, tipo: 'credito', fecha: '24/09/2026' },
      { id: 4, precio: 100, cuotas: 1, tipo: 'debito', fecha: '05/10/2026' },
    ];
    const conTarjeta = base.map((g, i) => ({ ...g, tarjetaId: i % 2 ? 'A' : 'B' }));
    for (let d = -3; d <= 8; d++) {
      const m = mes(d);
      const a = calcularTotalesPorMoneda(getGastosMes(base, m, global), global, m);
      const b = calcularTotalesPorMoneda(getGastosMes(conTarjeta, m, porTarjeta), porTarjeta, m);
      expect(b).toEqual(a);
    }
  });
});
