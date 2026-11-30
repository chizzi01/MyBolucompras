import { estadoPresupuesto, gastoEtiquetaArs, conPresupuesto } from '../presupuestos';

test('estados y umbrales', () => {
  expect(estadoPresupuesto(10, 0).estado).toBe('none');
  expect(estadoPresupuesto(79, 100).estado).toBe('ok');
  expect(estadoPresupuesto(80, 100).estado).toBe('warn');
  expect(estadoPresupuesto(100, 100).estado).toBe('warn');
  const bad = estadoPresupuesto(142, 100);
  expect(bad.estado).toBe('bad');
  expect(bad.pct).toBe(100);
  expect(bad.real).toBe(142);
});

test('USD se convierte a ARS; sin cotización se omite', () => {
  const m = { ARS: { a: 100 }, USD: { a: 2, b: 1 } };
  expect(gastoEtiquetaArs(m, 1000)).toEqual({ a: 2100, b: 1000 });
  expect(gastoEtiquetaArs(m, null)).toEqual({ a: 100 });
});

test('conPresupuesto no pisa otros campos ni etiquetas', () => {
  const p = { a: { monto: 5, visible: false }, b: { monto: 1, visible: true } };
  expect(conPresupuesto(p, 'a', { monto: 9 })).toEqual({ a: { monto: 9, visible: false }, b: p.b });
  expect(conPresupuesto(undefined, 'z', { monto: 3 })).toEqual({ z: { monto: 3, visible: true } });
});
