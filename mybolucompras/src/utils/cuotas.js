import { parseFecha, parseISODate, parsePrecio } from './formatters';

export function sumarDiasHabiles(fechaInicial, diasHabiles) {
  let fecha = new Date(fechaInicial);
  let diasContados = 0;

  while (diasContados < diasHabiles) {
    fecha.setDate(fecha.getDate() + 1);
    const diaSemana = fecha.getDay();
    // 0 = domingo, 6 = sábado
    if (diaSemana !== 0 && diaSemana !== 6) {
      diasContados++;
    }
  }

  return fecha;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const isValidDate = d => d instanceof Date && !isNaN(d);
const monthIndex = d => d.getFullYear() * 12 + d.getMonth();
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const diasEntre = (a, b) => Math.round((b - a) / DAY_MS);

// Suma n meses manteniendo el día (recortado al último día del mes: 31/01 + 1 → 28/02).
export function addMonths(date, n) {
  const y = date.getFullYear();
  const m = date.getMonth() + n;
  const ultimoDia = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(date.getDate(), ultimoDia));
}

// Valida las 4 fechas de tarjeta (strings YYYY-MM-DD; vacías se ignoran).
// Devuelve un mensaje de error o null.
export function validarFechasTarjeta({ cierre, vencimiento, cierreAnterior, vencimientoAnterior }) {
  const c1 = parseISODate(cierre);
  const v1 = parseISODate(vencimiento);
  const c0 = parseISODate(cierreAnterior);
  const v0 = parseISODate(vencimientoAnterior);
  const ok = d => isValidDate(d);

  if (ok(c1) && ok(v1)) {
    const d = diasEntre(c1, v1);
    if (d < 1 || d > 25) return 'El vencimiento actual tiene que ser entre 1 y 25 días después del cierre actual.';
  }
  if (ok(c0) && ok(v0)) {
    const d = diasEntre(c0, v0);
    if (d < 1 || d > 25) return 'El vencimiento anterior tiene que ser entre 1 y 25 días después del cierre anterior.';
  }
  if (ok(c0) && ok(c1)) {
    const d = diasEntre(c0, c1);
    if (d < 20 || d > 45) return 'El cierre anterior tiene que ser aproximadamente un mes antes del cierre actual.';
  }
  return null;
}

// Fechas de cierre/vto aplicables a un gasto: las de su tarjeta (mydata.tarjetas) si la
// tiene y trae cierre; si no, las globales de configuracion_usuario.
export function fechasTarjeta(mydata, tarjetaId) {
  const t = tarjetaId && mydata?.tarjetas?.find(x => x.id === tarjetaId);
  return t?.cierre ? t : mydata;
}

// Ciclo de facturación vigente a la fecha `hoy`:
//   c0/v0 = cierre y vencimiento del último resumen cerrado (el que se paga "este mes")
//   c1/v1 = cierre y vencimiento del resumen abierto (compras que entran el mes que viene)
// Si el cierre ya pasó y el usuario no lo actualizó, avanza el ciclo de a un mes.
// Si los "anteriores" faltan o son inconsistentes, los deriva restando un mes.
// Devuelve null cuando no hay cierre/vencimiento usables.
export function getCicloTarjeta(mydata, hoy = new Date()) {
  const c1Base = parseISODate(mydata?.cierre);
  const v1Base = parseISODate(mydata?.vencimiento);
  if (!isValidDate(c1Base) || !isValidDate(v1Base)) return null;
  if (validarFechasTarjeta({ cierre: mydata.cierre, vencimiento: mydata.vencimiento })) return null;

  let c0 = parseISODate(mydata?.cierreAnterior);
  let v0 = parseISODate(mydata?.vencimientoAnterior);
  if (!isValidDate(c0) || !isValidDate(v0) || validarFechasTarjeta(mydata)) {
    c0 = addMonths(c1Base, -1);
    v0 = addMonths(v1Base, -1);
  }

  const today = startOfDay(hoy);
  let k = 0;
  while (today > addMonths(c1Base, k) && k < 120) k++;
  if (k === 0) return { c0, v0, c1: c1Base, v1: v1Base, base: { c1: c1Base, k } };
  return {
    c0: addMonths(c1Base, k - 1),
    v0: addMonths(v1Base, k - 1),
    c1: addMonths(c1Base, k),
    v1: addMonths(v1Base, k),
    base: { c1: c1Base, k },
  };
}

// primera_cuota guardada en la base ('YYYY-MM', calculada con la tarjeta de quien
// hizo la compra). Tiene prioridad sobre el cálculo con la tarjeta de quien mira, y
// se compara contra el mes calendario: así dos personas que comparten el gasto ven
// la misma cuota aunque sus tarjetas cierren en días distintos.
function indicePrimeraCuotaGuardada(primeraCuota) {
  const m = /^(\d{4})-(\d{2})$/.exec(primeraCuota || '');
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
}

// Índice de mes (año*12+mes) del vencimiento en que se cobra la primera cuota:
// la compra entra en el primer cierre >= fecha de compra.
// Los cierres siguientes/previos se anclan al cierre base (no al ya recortado) para
// que un cierre 29-31 no arrastre el recorte de un mes corto.
function indicePrimeraCuota(compra, { c0, v0, c1, v1, base }) {
  const anc = (n) => (base ? addMonths(base.c1, base.k + n) : addMonths(c1, n));
  if (compra > c1) {
    let k = 1;
    while (compra > anc(k) && k < 600) k++;
    return monthIndex(v1) + k;
  }
  if (compra > c0) return monthIndex(v1);
  let k = 0;
  while (compra <= anc(-(k + 2)) && k < 600) k++;
  return monthIndex(v0) - k;
}

// Cuotas restantes incluyendo la del resumen actual (el que vence en v0).
// Compras del resumen abierto todavía no cobraron ninguna → devuelve `cuotas`.
// Sin fechas de tarjeta cae al cálculo por mes calendario.
export function calcularCuotasRestantesCredito(fecha, cuotas, mydata, hoy = new Date(), primeraCuota = null, tarjetaId = null) {
  const fechaCompra = parseFecha(fecha);
  if (!isValidDate(fechaCompra)) return 'N/A';
  const total = parseInt(cuotas, 10) || 1;

  const ciclo = getCicloTarjeta(fechasTarjeta(mydata, tarjetaId), hoy);
  const guardada = indicePrimeraCuotaGuardada(primeraCuota);
  if (!ciclo && guardada == null) return calcularCuotasRestantes(fecha, total, hoy);

  const cuotaActual = guardada != null
    ? monthIndex(hoy) - guardada + 1
    : monthIndex(ciclo.v0) - indicePrimeraCuota(fechaCompra, ciclo) + 1;
  if (cuotaActual < 1) return total;
  return Math.max(0, total - cuotaActual + 1);
}

export const calcularCuotasRestantes = (fecha, cuotas, hoy = new Date()) => {
  const fechaCompra = parseFecha(fecha);
  if (!isValidDate(fechaCompra)) return 'N/A';
  const diferenciaMeses = monthIndex(hoy) - monthIndex(fechaCompra);
  const total = parseInt(cuotas, 10);
  if (isNaN(total)) return 'N/A';
  // C-02: acotar [0, total]; una fecha futura no puede tener más cuotas que el total.
  return Math.min(total, Math.max(0, total - diferenciaMeses));
};

export function getCuotasRestantes(gasto, mydata, hoy = new Date()) {
  if (gasto.isFijo) return '∞';
  if (gasto.tipo === 'credito') {
    return calcularCuotasRestantesCredito(gasto.fecha, gasto.cuotas, mydata, hoy, gasto.primeraCuota, gasto.tarjetaId);
  }
  return calcularCuotasRestantes(gasto.fecha, gasto.cuotas, hoy);
}

// Returns the month index (year*12+month) when the first installment fires for a
// credit expense. Falls back to purchase month when billing dates aren't set.
export function getCreditoBillingStartIndex(gasto, mydata, hoy = new Date()) {
  const fechaCompra = parseFecha(gasto.fecha);
  if (!isValidDate(fechaCompra)) return NaN;
  const guardada = indicePrimeraCuotaGuardada(gasto.primeraCuota);
  if (guardada != null) return guardada;
  const ciclo = getCicloTarjeta(fechasTarjeta(mydata, gasto.tarjetaId), hoy);
  if (!ciclo) return monthIndex(fechaCompra);
  return indicePrimeraCuota(fechaCompra, ciclo);
}

// Returns the month index (year*12+month) where a single-cuota credit expense
// belongs in the dashboard — the billing month, not the purchase month.
// Falls back to purchase month for old/paid expenses or when dates aren't set.
export function getSingleCuotaBillingIndex(gasto, mydata, hoy = new Date()) {
  const fechaCompra = parseFecha(gasto.fecha);
  if (!isValidDate(fechaCompra)) return NaN;
  const remaining = calcularCuotasRestantesCredito(gasto.fecha, gasto.cuotas, mydata, hoy, gasto.primeraCuota, gasto.tarjetaId);
  if (!remaining || remaining <= 0) return monthIndex(fechaCompra);
  return getCreditoBillingStartIndex(gasto, mydata, hoy);
}

// Returns false when a credit expense was purchased after the last closing date
// and hasn't been charged yet (first charge will appear next month).
export function gastoEntraEsteMes(gasto, mydata, hoy = new Date()) {
  if (gasto.isFijo) return true;
  if (gasto.tipo !== 'credito') return true;
  const fechaCompra = parseFecha(gasto.fecha);
  if (!isValidDate(fechaCompra)) return true;
  const guardada = indicePrimeraCuotaGuardada(gasto.primeraCuota);
  if (guardada != null) return guardada <= monthIndex(hoy);
  const ciclo = getCicloTarjeta(fechasTarjeta(mydata, gasto.tarjetaId), hoy);
  if (!ciclo) return true;
  return fechaCompra <= ciclo.c0;
}

// Monto efectivo mensual de una deuda: cuota actual si está en cuotas de crédito,
// monto total si es pago único o fija. Devuelve 0 cuando la compra en cuotas se hizo
// después del cierre y la primera cuota todavía no se factura este mes (entra el
// mes siguiente) — misma regla que gastoEntraEsteMes usa para gastos.
export function montoMensualDeuda(deuda, mydata) {
  const gastoLike = { ...deuda, fecha: deuda.fechaDeuda, precio: deuda.monto };
  if (deuda.isFijo) return costoMensual(gastoLike);
  if (!gastoEntraEsteMes(gastoLike, mydata)) return 0;
  const cuotas = parseInt(deuda.cuotas) || 1;
  if (cuotas <= 1) return deuda.monto;
  const restantesNum = Number(getCuotasRestantes(gastoLike, mydata));
  if (!isNaN(restantesNum) && restantesNum <= 0) return 0;
  return costoMensual(gastoLike, isNaN(restantesNum) ? undefined : restantesNum);
}

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Única función de costo mensual (gastos y deudas). Criterios 5 y 6:
// fijo = precio × cantidad; multi-cuota = round2(total/n), la última cuota
// (restantes === 1) absorbe el centavo sobrante; resto = precio.
export function costoMensual({ precio, cantidad, cuotas, isFijo }, restantes) {
  const total = typeof precio === 'number' ? precio : parsePrecio(precio);
  if (isFijo) return round2(total * (parseInt(cantidad) || 1));
  const n = parseInt(cuotas, 10) || 1;
  if (n <= 1) return round2(total);
  const cuota = round2(total / n);
  return restantes === 1 ? round2(total - cuota * (n - 1)) : cuota;
}

// Dividir 50/50 en centavos: el otro recibe el piso, el creador absorbe el centavo (criterio 5).
export function dividirMonto(total) {
  const t = Math.round(Number(total) * 100);
  const otro = Math.floor(t / 2);
  return { otro: otro / 100, creador: (t - otro) / 100 };
}

// Regla única de "pagado" (criterio 1): fijas y multi-cuota se pagan por mes
// (compartidas o no); el pago único es permanente.
export function pagadoDelMes(row, hoy = new Date()) {
  const porMes = !!row.es_fijo || (row.cuotas ?? 1) > 1;
  if (!porMes || !row.pagado) return row.pagado ?? false;
  // V-04: si se pagó la última cuota (o el último mes del período), queda saldada.
  // La 1ª cuota de crédito puede caer después de la compra: primera_cuota manda.
  const n = row.cuotas ?? 1;
  const ini = String(row.primera_cuota || row.fecha_deuda || row.fecha || '').slice(0, 7);
  // V-08: pagado sin fecha_pago (legacy) = pagado en el mes de inicio, no para siempre.
  if (!row.fecha_pago) row = { ...row, fecha_pago: `${ini}-01` };
  if (ini.length === 7 && (!row.es_fijo || n > 1) && n > 1) {
    const idx = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7));
    if (idx(row.fecha_pago.slice(0, 7)) >= idx(ini) + n - 1) return true;
  }
  const mes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  return row.fecha_pago.slice(0, 7) === mes;
}

// D-08: netea por persona+moneda (no entre personas distintas) y suma cada lado por separado.
// Una sola fuente para Dashboard y Deudores. Devuelve [{ moneda, lado: 'deben'|'debo', total, count }].
export function totalesDeudas(deudas, mydata) {
  const grupos = {};
  deudas.filter(d => !d.pagado).forEach(d => {
    const moneda = d.moneda || 'ARS';
    const key = (d.compartidoConUserId || String(d.nombre ?? '').toLowerCase().trim()) + '_' + moneda;
    const gr = grupos[key] || (grupos[key] = { moneda, neto: 0, count: 0 });
    const monto = montoMensualDeuda(d, mydata);
    gr.neto = round2(gr.neto + (d.esAcreedor ? monto : -monto));
    gr.count += 1;
  });
  const out = {};
  Object.values(grupos).forEach(({ moneda, neto, count }) => {
    if (neto === 0) return;
    const lado = neto > 0 ? 'deben' : 'debo';
    const k = moneda + lado;
    const o = out[k] || (out[k] = { moneda, lado, total: 0, count: 0 });
    o.total = round2(o.total + Math.abs(neto));
    o.count += count;
  });
  return Object.values(out);
}

// Adapts a `deuda` (deudores table shape, date field named `fechaDeuda`) to the
// `gasto` shape gastoEntraEsteMes expects (date field named `fecha`).
export function deudaEntraEsteMes(deuda, mydata) {
  return gastoEntraEsteMes({ ...deuda, fecha: deuda.fechaDeuda }, mydata);
}
