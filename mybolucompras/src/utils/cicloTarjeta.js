import { validarFechasTarjeta } from './cuotas';

const DAY_MS = 864e5;
const dias = (a, b) => Math.round((a - b) / DAY_MS);
// Día `d` del mes `m` (m puede desbordar); 29-31 en meses cortos se clampa al último día.
const mk = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Ciclo de una tarjeta con cierre el día `cierreDia` de cada mes y vencimiento `vencDias` después.
// Un cierre que cae hoy cuenta como próximo (diasAlCierre = 0).
// error: texto de validarFechasTarjeta (vencDias fuera de 1-25) o null.
export function cicloTarjeta({ cierreDia, vencDias }, hoy = new Date()) {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  let proximoCierre = mk(h.getFullYear(), h.getMonth(), cierreDia);
  if (proximoCierre < h) proximoCierre = mk(h.getFullYear(), h.getMonth() + 1, cierreDia);
  const y = proximoCierre.getFullYear(), m = proximoCierre.getMonth();
  const ultimoCierre = mk(y, m - 1, cierreDia);
  const siguienteCierre = mk(y, m + 1, cierreDia);
  const vencimiento = addD(proximoCierre, vencDias);
  const duracion = dias(proximoCierre, ultimoCierre);
  return {
    proximoCierre, vencimiento, ultimoCierre,
    diasAlCierre: dias(proximoCierre, h),
    diasAlVencimiento: dias(vencimiento, h),
    duracion,
    pct: Math.round((dias(h, ultimoCierre) / duracion) * 100),
    // Segundo ciclo: compras desde cierre+1 entran al resumen que cierra en siguienteCierre.
    inicioSegundoCiclo: addD(proximoCierre, 1),
    siguienteCierre,
    vencimiento2: addD(siguienteCierre, vencDias),
    error: validarFechasTarjeta({ cierre: iso(proximoCierre), vencimiento: iso(vencimiento) }),
  };
}

// Tarjeta (o cierre general) con el cierre más próximo: { tarjeta, ciclo } o null si no hay.
// cicloTarjeta nunca devuelve un cierre pasado, así que alcanza con el menor diasAlCierre.
export function proximoCierre(tarjetas, hoy = new Date()) {
  let mejor = null;
  for (const tarjeta of tarjetas) {
    const ciclo = cicloTarjeta(tarjeta, hoy);
    if (!mejor || ciclo.diasAlCierre < mejor.ciclo.diasAlCierre) mejor = { tarjeta, ciclo };
  }
  return mejor;
}
