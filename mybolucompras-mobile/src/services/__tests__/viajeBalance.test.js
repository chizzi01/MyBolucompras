jest.mock('../../lib/supabase', () => ({ supabase: { auth: { getSession: jest.fn() }, from: jest.fn() } }));
jest.mock('../pushNotificationService', () => ({ sendPushToUser: jest.fn() }));
import { viajeGastosService as s } from '../viajeGastosService';

const ps = ['a', 'b', 'c'].map(userId => ({ userId, nombre: userId }));
test('100 entre 3: suma de netos 0 y pagador absorbe centavo', () => {
  const r = s.calcularBalance([{ precio: 100, pagadoPor: 'a', modoSplit: 'todos', participantes: ['a', 'b', 'c'] }], ps);
  const neto = Object.fromEntries(r.porPersona.map(p => [p.userId, p.neto]));
  expect(neto).toEqual({ a: 66.66, b: -33.33, c: -33.33 });
  expect(r.liquidacion.reduce((t, l) => t + l.monto, 0)).toBeCloseTo(66.66, 2);
});
test('agregarGasto "algunos" sin participantes falla', async () => {
  const { supabase } = require('../../lib/supabase');
  supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'a' } } } });
  await expect(s.agregarGasto('v', { precio: 1, objeto: 'x' }, { modoSplit: 'algunos', participanteIds: [] }, ps)).rejects.toThrow(/al menos un/);
});
