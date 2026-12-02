import { describe, test, expect } from 'vitest';
import { fechasTarjeta, getCuotasRestantes, gastoEntraEsteMes, validarFechasTarjeta } from './cuotas';

const sep = { cierreAnterior: '2026-08-27', vencimientoAnterior: '2026-09-10', cierre: '2026-09-24', vencimiento: '2026-10-08' };
const A = { id: 'A', ...sep };
const B = { id: 'B', cierreAnterior: '2026-08-05', vencimientoAnterior: '2026-08-19', cierre: '2026-09-05', vencimiento: '2026-09-19' };
const mydata = { ...sep, tarjetas: [A, B] };
const hoy = new Date(2026, 8, 10, 12);
const credito = (fecha, tarjetaId) => ({ fecha, cuotas: 3, tipo: 'credito', isFijo: false, tarjetaId });

describe('cierre por tarjeta', () => {
  test('fechasTarjeta: tarjeta > global; sin tarjeta/cierre cae al global', () => {
    expect(fechasTarjeta(mydata, 'B')).toBe(B);
    expect(fechasTarjeta(mydata, null)).toBe(mydata);
    expect(fechasTarjeta({ ...mydata, tarjetas: [{ id: 'C', cierre: '' }] }, 'C').cierre).toBe(sep.cierre);
  });
  test('misma compra, distinta tarjeta, distinto ciclo', () => {
    // 03/09: B aún no cerró (cierra 05/09) → entra este mes; A cerró 27/08 → entra el mes que viene.
    expect(gastoEntraEsteMes(credito('03/09/2026', 'B'), mydata, hoy)).toBe(true);
    expect(gastoEntraEsteMes(credito('03/09/2026', 'A'), mydata, hoy)).toBe(false);
  });
  test('sin tarjetaId usa el cierre global', () => {
    const g = credito('03/09/2026', null);
    expect(getCuotasRestantes(g, mydata, hoy)).toBe(getCuotasRestantes(g, sep, hoy));
  });
  test('validarFechasTarjeta por tarjeta', () => {
    expect(validarFechasTarjeta(B)).toBeNull();
    expect(validarFechasTarjeta({ ...B, vencimiento: '2026-11-01' })).not.toBeNull();
  });
});
