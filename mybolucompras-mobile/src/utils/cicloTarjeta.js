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
  // Próximo vencimiento a pagar: el del resumen ya cerrado si todavía no pasó, si no el del que cierra.
  const vencAnterior = addD(ultimoCierre, vencDias);
  const proximoVencimiento = vencAnterior >= h ? vencAnterior : vencimiento;
  return {
    proximoCierre, vencimiento, ultimoCierre, proximoVencimiento,
    diasAlProximoVenc: dias(proximoVencimiento, h),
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

// Color y texto según cercanía del vencimiento: hoy rojo, ≤3 naranja, ≤7 amarillo, resto verde.
// pagada: el usuario marcó "Ya pagué" para este vencimiento.
export function urgenciaVenc(n, pagada = false) {
  if (pagada) return { bg: '#92FF5F', fg: '#0F3B27', texto: 'Pagada ✓' };
  const texto = n === 0 ? 'Vence hoy' : `Vence en ${n} ${n === 1 ? 'día' : 'días'}`;
  if (n <= 0) return { bg: '#E5484D', fg: '#FFFFFF', texto };
  if (n <= 3) return { bg: '#FF7036', fg: '#0F3B27', texto };
  if (n <= 7) return { bg: '#F4C95D', fg: '#0F3B27', texto };
  return { bg: '#92FF5F', fg: '#0F3B27', texto };
}

const parseISO =s => (s ? new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) : null);

// Fechas exactas a mostrar en el editor: las guardadas si son un ciclo válido y el cierre no pasó;
// si no, las derivadas de cierreDia/vencDias. t: {cierre, vencimiento, cierreAnterior, vencimientoAnterior, cierreDia, vencDias}.
export function fechasIniciales(t, hoy = new Date()) {
  const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const c = parseISO(t.cierre);
  if (c && c >= h && t.vencimiento && t.cierreAnterior && t.vencimientoAnterior && !validarFechasTarjeta(t)) {
    return { cierreAnterior: t.cierreAnterior, vencimientoAnterior: t.vencimientoAnterior, cierre: t.cierre, vencimiento: t.vencimiento };
  }
  const x = cicloTarjeta(t, hoy);
  return {
    cierreAnterior: iso(x.ultimoCierre), vencimientoAnterior: iso(addD(x.ultimoCierre, t.vencDias)),
    cierre: iso(x.proximoCierre), vencimiento: iso(x.vencimiento),
  };
}
