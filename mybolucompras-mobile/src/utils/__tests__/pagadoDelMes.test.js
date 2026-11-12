import { pagadoDelMes } from '../cuotas';

const hoy = new Date(2026, 10, 15); // nov 2026
describe('pagadoDelMes (criterio 1)', () => {
  const base = { pagado: true, fecha_pago: '2026-11-03' };
  it('pago único: permanente aunque sea otro mes', () => {
    expect(pagadoDelMes({ ...base, fecha_pago: '2026-01-03', cuotas: 1, es_fijo: false }, hoy)).toBe(true);
  });
  it('fija no compartida: vale solo el mes del pago', () => {
    expect(pagadoDelMes({ ...base, es_fijo: true }, hoy)).toBe(true);
    expect(pagadoDelMes({ ...base, es_fijo: true, fecha_pago: '2026-10-30' }, hoy)).toBe(false);
  });
  it('multi-cuota no compartida: por mes', () => {
    expect(pagadoDelMes({ ...base, cuotas: 6, fecha_pago: '2026-10-30' }, hoy)).toBe(false);
    expect(pagadoDelMes({ ...base, cuotas: 6 }, hoy)).toBe(true);
  });
  it('no pagado sigue false', () => {
    expect(pagadoDelMes({ pagado: false, es_fijo: true }, hoy)).toBe(false);
  });
});
