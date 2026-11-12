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
