// Presupuestos por etiqueta. Mismos umbrales que desktop (Modal.jsx getEstadoPresupuesto):
// excedido > 100%, cerca >= 80%, ok debajo. `presupuestos` = { [etiqueta]: { monto, visible } }.
export const ESTADO_COLOR = { ok: '#2E9B4F', warn: '#F59E0B', bad: '#EF4444', none: '#9CA3AF' };

export function estadoPresupuesto(gastado, monto) {
  if (!(monto > 0)) return { estado: 'none', pct: 0, color: ESTADO_COLOR.none, mensaje: 'Sin presupuesto' };
  const real = (gastado / monto) * 100;
  const pct = Math.min(real, 100);
  if (gastado > monto) return { estado: 'bad', pct, real, color: ESTADO_COLOR.bad, mensaje: 'Excedido' };
  if (pct >= 80) return { estado: 'warn', pct, real, color: ESTADO_COLOR.warn, mensaje: 'Cerca del límite' };
  return { estado: 'ok', pct, real, color: ESTADO_COLOR.ok, mensaje: 'En rango' };
}

// { ARS: {tag: n}, USD: {tag: n} } -> { tag: n en ARS }. USD sin cotización se omite.
export function gastoEtiquetaArs(porEtiquetaMon, cotizacion) {
  const out = { ...(porEtiquetaMon.ARS || {}) };
  if (cotizacion > 0) {
    Object.entries(porEtiquetaMon.USD || {}).forEach(([k, v]) => { out[k] = (out[k] || 0) + v * cotizacion; });
  }
  return out;
}

// Devuelve el objeto presupuestos con monto/visible de una etiqueta cambiados (monto vacío o 0 = sin tope).
export function conPresupuesto(presupuestos, etiqueta, cambios) {
  const prev = (presupuestos || {})[etiqueta] || { monto: 0, visible: true };
  return { ...(presupuestos || {}), [etiqueta]: { ...prev, ...cambios } };
}
