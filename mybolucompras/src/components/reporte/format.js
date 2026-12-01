// Formato de montos del reporte (ARS, es-AR).
export const fmt = (v) => '$ ' + Math.round(v || 0).toLocaleString('es-AR');
export const fmtCorto = (v) =>
  v >= 1_000_000 ? '$ ' + (v / 1_000_000).toFixed(1).replace('.', ',') + ' M' : v >= 1000 ? '$ ' + Math.round(v / 1000) + ' k' : '$ ' + Math.round(v);
export const fmtFecha = (d) => d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
// Color con transparencia a partir de cualquier color CSS (etiquetas guardadas en hex).
export const tint = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
