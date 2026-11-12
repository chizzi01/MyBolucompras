import { costoMensual, calcularCuotasRestantes, round2 } from '../cuotas';
import { parsePrecio } from '../formatters';

describe('costoMensual (criterios 5-6)', () => {
  it('$100 en 3 cuotas: 33,33 / 33,33 / 33,34 y suma exacta', () => {
    const g = { precio: 100, cuotas: 3 };
    const c = [3, 2, 1].map(r => costoMensual(g, r));
    expect(c).toEqual([33.33, 33.33, 33.34]);
    expect(round2(c.reduce((a, b) => a + b, 0))).toBe(100);
  });
  it('fijo multiplica por cantidad, igual para gasto y deuda', () => {
    expect(costoMensual({ precio: 1000, cantidad: 3, isFijo: true })).toBe(3000);
  });
  it('pago único devuelve el total', () => {
    expect(costoMensual({ precio: '$ 1500.00', cuotas: 1 })).toBe(1500);
  });
});

describe('C-02 cuotas restantes acotadas', () => {
  const hoy = new Date(2026, 10, 15);
  it('fecha futura no supera el total', () => {
    expect(calcularCuotasRestantes('15/03/2027', 3, hoy)).toBe(3);
  });
  it('cuotas no numéricas => N/A', () => {
    expect(calcularCuotasRestantes('15/10/2026', 'x', hoy)).toBe('N/A');
  });
});

describe('T-08 parsePrecio', () => {
  it.each([['1.500', 1500], ['12.345.678', 12345678], ['1500.00', 1500], ['1.5', 1.5], ['1.234,56', 1234.56], ['$ 99.99', 99.99]])('%s', (i, o) => {
    expect(parsePrecio(i)).toBe(o);
  });
});
