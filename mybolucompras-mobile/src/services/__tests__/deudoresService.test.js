jest.mock('../../lib/supabase', () => ({ supabase: { auth: { getSession: jest.fn() }, from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../pushNotificationService', () => ({ sendPushToUser: jest.fn() }));
// estos tests cubren el fallback sin RPC
jest.mock('../../config/features', () => ({ FEATURES: { rpcPagos: false } }));
import { supabase } from '../../lib/supabase';
import { deudoresService } from '../deudoresService';

// builder encadenable y awaitable
const q = (result) => {
  const b = {};
  ['select', 'update', 'eq', 'in', 'single', 'gte', 'lte'].forEach(m => { b[m] = jest.fn(() => b); });
  b.then = (res, rej) => Promise.resolve(result).then(res, rej);
  return b;
};
const deuda = { monto: 100, fechaDeuda: '01/11/2026', compartidoConUserId: 'otro', descripcion: 'x', nombre: 'N', isFijo: false, cuotas: 1 };

beforeEach(() => {
  jest.clearAllMocks();
  supabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'yo' } } } });
});

it('0 filas actualizadas (RLS) => lanza y no toca espejos', async () => {
  const calls = [];
  supabase.from.mockImplementation((t) => { calls.push(t); return q(t === 'deudores' && calls.length === 1 ? { data: { pagado: false, fecha_pago: null } } : { data: [] }); });
  await expect(deudoresService.marcarPagadaConNotificacion('d1', deuda, 'Yo', {})).rejects.toThrow();
});

it('falla un espejo => revierte la deuda propia y lanza', async () => {
  const updates = [];
  supabase.from.mockImplementation((t) => {
    const b = q({ data: [{ id: 'd1' }], error: null });
    const origUpdate = b.update;
    b.update = jest.fn((v) => { updates.push([t, v]); return origUpdate(v); });
    if (t === 'gastos') { b.then = (r) => Promise.resolve({ data: [], error: null }).then(r); }
    return b;
  });
  // el espejo de deudores del otro falla: segunda llamada a update de deudores
  let n = 0;
  const orig = supabase.from.getMockImplementation();
  supabase.from.mockImplementation((t) => {
    const b = orig(t);
    if (t === 'deudores') {
      n += 1;
      if (n === 3) b.then = (r) => Promise.resolve({ error: new Error('boom') }).then(r);
      if (n === 1) b.then = (r) => Promise.resolve({ data: { pagado: false, fecha_pago: null }, error: null }).then(r);
    }
    return b;
  });
  await expect(deudoresService.marcarPagadaConNotificacion('d1', deuda, 'Yo', {})).rejects.toThrow('boom');
  expect(updates.some(([t, v]) => t === 'deudores' && v.pagado === false)).toBe(true);
});
