import { getGastosMes } from '../proyeccion';

const fijo = (cuotas) => ({ isFijo: true, fecha: '10/01/2026', cuotas, precio: '1000', cantidad: 1, tipo: 'debito', moneda: 'ARS' });
describe('C-01 fijo: cuotas 0 = indefinido', () => {
  it('cuotas 0 aparece en meses futuros', () => {
    expect(getGastosMes([fijo(0)], { mes: 11, anio: 2027 }, {})).toHaveLength(1);
  });
  it('cuotas 1 solo el mes inicial', () => {
    expect(getGastosMes([fijo(1)], { mes: 1, anio: 2026 }, {})).toHaveLength(0);
  });
});
