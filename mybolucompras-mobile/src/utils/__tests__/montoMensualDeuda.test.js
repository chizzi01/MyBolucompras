import { montoMensualDeuda, costoMensual } from '../cuotas';

describe('B6 montoMensualDeuda fijo', () => {
  it('fijo usa monto × cantidad, igual que costoMensual', () => {
    const d = { isFijo: true, monto: 100, cantidad: 3, fechaDeuda: '01/01/2026', cuotas: 1 };
    expect(montoMensualDeuda(d, null)).toBe(300);
    expect(montoMensualDeuda(d, null)).toBe(costoMensual({ precio: 100, cantidad: 3, isFijo: true }));
  });
});
