import { useMemo } from 'react';
import { getCuotasRestantes, gastoEntraEsteMes, getSingleCuotaBillingIndex } from '../utils/cuotas';
import { parsePrecio, parseFecha } from '../utils/formatters';

export const PERIODOS = [
  { id: 'sem', label: 'Semana' },
  { id: 'mes', label: 'Mes' },
  { id: 'tri', label: 'Trimestre' },
  { id: 'anio', label: 'Año' },
];
export const SIN_ETIQUETA = 'Sin etiqueta';
const DIA = 86400000;
const mIdx = (d) => d.getFullYear() * 12 + d.getMonth();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mesLargo = (d) => cap(d.toLocaleDateString('es-AR', { month: 'long' }));
const mesCorto = (d) => cap(d.toLocaleDateString('es-AR', { month: 'short' }).replace('.', ''));
const dim = (y, m) => new Date(y, m + 1, 0).getDate();

/** Ventana de un período: [start, end) + buckets del gráfico. `ref` es cualquier fecha dentro del período. */
export function getPeriodo(per, ref) {
  const y = ref.getFullYear();
  const m = ref.getMonth();
  if (per === 'sem') {
    const lunes = new Date(y, m, ref.getDate() - ((ref.getDay() + 6) % 7));
    const buckets = Array.from({ length: 7 }, (_, i) => {
      const s = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i);
      return { label: cap(s.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')), start: s, end: new Date(s.getFullYear(), s.getMonth(), s.getDate() + 1) };
    });
    const fin = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
    const f = (d) => `${d.getDate()} ${mesCorto(d).toLowerCase()}`;
    return { start: lunes, end: buckets[6].end, buckets, days: 7, label: `${f(lunes)} – ${f(fin)}`, short: 'Esta semana', prev: 'la semana pasada', shift: -7 };
  }
  if (per === 'mes') {
    const n = dim(y, m);
    const buckets = Array.from({ length: Math.ceil(n / 5) }, (_, i) => {
      const a = i * 5 + 1;
      const b = Math.min(n, a + 4);
      return { label: a === b ? `${a}` : `${a}–${b}`, start: new Date(y, m, a), end: new Date(y, m, b + 1) };
    });
    const pm = new Date(y, m - 1, 1);
    return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1), buckets, days: n, label: `${mesLargo(ref)} ${y}`, short: mesLargo(ref), prev: mesLargo(pm).toLowerCase(), shift: -1 };
  }
  if (per === 'tri') {
    const first = new Date(y, m - 2, 1);
    const buckets = [0, 1, 2].map((i) => {
      const s = new Date(first.getFullYear(), first.getMonth() + i, 1);
      return { label: mesCorto(s), start: s, end: new Date(s.getFullYear(), s.getMonth() + 1, 1) };
    });
    const last = buckets[2].start;
    const lbl = first.getFullYear() === last.getFullYear() ? `${mesCorto(first)} – ${mesCorto(last)} ${y}` : `${mesCorto(first)} ${first.getFullYear()} – ${mesCorto(last)} ${y}`;
    return { start: first, end: buckets[2].end, buckets, days: Math.round((buckets[2].end - first) / DIA), label: lbl, short: 'Trimestre', prev: 'el trimestre anterior', shift: -3 };
  }
  const buckets = Array.from({ length: 12 }, (_, i) => ({ label: mesCorto(new Date(y, i, 1)), start: new Date(y, i, 1), end: new Date(y, i + 1, 1) }));
  return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1), buckets, days: dim(y, 1) === 29 ? 366 : 365, label: `${y}`, short: `${y}`, prev: `${y - 1}`, shift: -12 };
}

/** Mueve la fecha de referencia `dir` períodos (±1). */
export function moverRef(per, ref, dir) {
  const y = ref.getFullYear();
  const m = ref.getMonth();
  if (per === 'sem') return new Date(y, m, ref.getDate() + 7 * dir);
  const meses = per === 'mes' ? 1 : per === 'tri' ? 3 : 12;
  return new Date(y, m + meses * dir, 1);
}

/** Período anterior (misma duración) para comparar. */
function prevPeriodo(per, ref) {
  return getPeriodo(per, moverRef(per, ref, -1));
}

/**
 * Monto (moneda original) que `g` aporta al mes `m` (índice año*12+mes).
 * Replica useCalculations (tabla): fijos, cuotas de crédito, crédito de un pago (mes de facturación) y débito/efectivo.
 * Para el mes actual los chequeos "restantes" son idénticos; otros meses usan el rango de cuotas.
 */
function montoEnMes(g, mydata, m, hoyIdx) {
  const precio = parsePrecio(g.precio);
  if (!precio) return 0;
  const [, fm, fy] = (g.fecha || '').split('/');
  const compraIdx = Number(fy) * 12 + (Number(fm) - 1);
  if (Number.isNaN(compraIdx)) return 0;
  const cuotas = parseInt(g.cuotas, 10) || 1;

  if (g.isFijo) {
    if (m < compraIdx) return 0;
    if (cuotas > 1 && m >= compraIdx + cuotas) return 0;
    return precio;
  }
  if (g.tipo === 'credito') {
    if (cuotas > 1) {
      if (m < compraIdx || m >= compraIdx + cuotas) return 0;
      if (m === hoyIdx) {
        const r = getCuotasRestantes(g, mydata);
        if (!(r === 'N/A' || r > 0)) return 0;
      }
      return precio / cuotas;
    }
    if (getSingleCuotaBillingIndex(g, mydata) !== m) return 0;
    if (m === hoyIdx && !gastoEntraEsteMes(g, mydata)) return 0;
    return precio;
  }
  const f = parseFecha(g.fecha);
  return f && !Number.isNaN(f.getTime()) && mIdx(f) === m ? precio : 0;
}

/** Aportes (en ARS) de todos los gastos entre las ventanas [desde, hasta), con fecha de imputación. */
export function calcularEntradas(gastos, mydata, usdToArs, desde, hasta) {
  const out = [];
  const hoyIdx = mIdx(new Date());
  const a = mIdx(desde);
  const b = mIdx(new Date(hasta.getTime() - 1));
  for (const g of gastos || []) {
    const moneda = g.moneda?.trim() || 'ARS';
    const k = moneda === 'ARS' ? 1 : moneda === 'USD' ? usdToArs || 0 : 0; // ponytail: otras monedas se excluyen
    if (!k) continue;
    const dia = Number((g.fecha || '').split('/')[0]) || 1;
    for (let m = a; m <= b; m++) {
      const v = montoEnMes(g, mydata, m, hoyIdx);
      if (!v) continue;
      const y = Math.floor(m / 12);
      const mo = m % 12;
      out.push({
        fecha: new Date(y, mo, Math.min(dia, dim(y, mo))),
        monto: v * k,
        etiqueta: g.etiqueta || SIN_ETIQUETA,
        objeto: g.objeto || '—',
        gasto: g,
      });
    }
  }
  return out;
}

const suma = (arr) => arr.reduce((s, e) => s + e.monto, 0);
const dentro = (e, p) => e.fecha >= p.start && e.fecha < p.end;

/**
 * Agregación del reporte. Devuelve datos ya listos para los componentes presentacionales.
 * `etiqueta`: '' = todas.
 */
export function useReporteData({ gastos, mydata, usdToArs, per, ref, etiqueta }) {
  const periodo = useMemo(() => getPeriodo(per, ref), [per, ref]);
  const prev = useMemo(() => prevPeriodo(per, ref), [per, ref]);

  // Se recalcula solo si cambian gastos / período (no con la etiqueta ni el hover).
  const entradas = useMemo(
    () => calcularEntradas(gastos, mydata, usdToArs, prev.start, periodo.end),
    [gastos, mydata, usdToArs, prev, periodo]
  );

  const colores = useMemo(() => {
    const map = {};
    (mydata?.etiquetas || []).forEach((e) => { map[e.nombre] = e.color; });
    return map;
  }, [mydata?.etiquetas]);

  return useMemo(() => {
    const color = (n) => colores[n] || 'var(--color-text-muted)';
    const cur = entradas.filter((e) => dentro(e, periodo));
    const old = entradas.filter((e) => dentro(e, prev));
    const sel = etiqueta ? (e) => e.etiqueta === etiqueta : () => true;

    // Por etiqueta (ignora el filtro: es la leyenda/dona que lo controla)
    const porEt = {};
    cur.forEach((e) => { porEt[e.etiqueta] = (porEt[e.etiqueta] || 0) + e.monto; });
    const totalTodo = suma(cur);
    const etiquetas = Object.entries(porEt)
      .sort((a, b) => b[1] - a[1])
      .map(([nombre, total]) => ({ nombre, total, color: color(nombre), pct: totalTodo ? Math.round((total / totalTodo) * 100) : 0 }));
    const maxEt = etiquetas[0]?.total || 1;
    etiquetas.forEach((e) => { e.w = Math.round((e.total / maxEt) * 100); });

    const curF = cur.filter(sel);
    const oldF = old.filter(sel);
    const total = suma(curF);
    const prevTotal = suma(oldF);

    // Buckets apilados por etiqueta + valor anterior (mismo índice de bucket)
    const bucketsPrev = prev.buckets;
    const buckets = periodo.buckets.map((b, i) => {
      const segs = {};
      let t = 0;
      curF.forEach((e) => {
        if (e.fecha >= b.start && e.fecha < b.end) { segs[e.etiqueta] = (segs[e.etiqueta] || 0) + e.monto; t += e.monto; }
      });
      const pb = bucketsPrev[i];
      const p = pb ? suma(oldF.filter((e) => e.fecha >= pb.start && e.fecha < pb.end)) : 0;
      return {
        label: b.label,
        total: t,
        prev: p,
        segs: Object.entries(segs).map(([n, v]) => ({ nombre: n, valor: v, color: color(n) })).sort((x, y) => y.valor - x.valor),
      };
    });

    const orden = [...curF].sort((a, b) => b.monto - a.monto);
    const top = orden.slice(0, 5).map((e) => ({ ...e, color: color(e.etiqueta) }));

    const hoy = new Date();
    const transcurridos = hoy >= periodo.start && hoy < periodo.end ? Math.max(1, Math.ceil((hoy - periodo.start) / DIA)) : periodo.days;
    const dias = Math.min(periodo.days, transcurridos);

    // Presupuesto: siempre contra el gasto total del período (no filtrado)
    const mult = per === 'sem' ? 7 / 30 : per === 'mes' ? 1 : per === 'tri' ? 3 : 12;
    const limite = (mydata?.presupuestoMensualMax || 0) * mult;
    const pctPres = limite > 0 ? Math.round((totalTodo / limite) * 100) : null;
    const estadoPres = pctPres === null ? null : pctPres >= 100 ? 'over' : pctPres >= 80 ? 'warn' : 'ok';

    // Insights
    const foco = etiqueta ? etiquetas.find((e) => e.nombre === etiqueta) : etiquetas[0];
    const prevFoco = foco ? suma(old.filter((e) => e.etiqueta === foco.nombre)) : 0;
    const varFoco = foco && prevFoco > 0 ? Math.round((foco.total / prevFoco - 1) * 100) : null;
    const insights = [];
    if (foco) {
      insights.push({ id: 'mayor', tono: 'ok', titulo: etiqueta ? `${foco.nombre} en este período` : `${foco.nombre} es tu mayor gasto`, detalle: { pct: foco.pct, monto: foco.total } });
      insights.push({ id: 'var', tono: varFoco === null ? 'ok' : varFoco > 0 ? 'bad' : 'ok', variacion: varFoco, nombre: foco.nombre, prevMonto: prevFoco });
    }
    if (pctPres !== null) insights.push({ id: 'pres', tono: estadoPres === 'ok' ? 'ok' : estadoPres === 'warn' ? 'warn' : 'bad', pct: pctPres, limite });

    return {
      periodo, prevLabel: periodo.prev,
      isEmpty: totalTodo === 0 && cur.length === 0,
      total, prevTotal,
      deltaPct: prevTotal > 0 ? Math.round((total / prevTotal - 1) * 100) : null,
      promedio: total / dias, dias,
      mayor: orden[0] ? { monto: orden[0].monto, nombre: orden[0].objeto } : null,
      presupuesto: { pct: pctPres, limite, estado: estadoPres },
      buckets, etiquetas, totalTodo, top, topCount: curF.length, insights,
    };
  }, [entradas, periodo, prev, etiqueta, colores, per, mydata?.presupuestoMensualMax]);
}
