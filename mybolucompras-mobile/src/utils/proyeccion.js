import { parsePrecio, formatPrecioEuropeo, getCurrencySymbol } from './formatters';
import { gastoEntraEsteMes, getSingleCuotaBillingIndex, getCuotasRestantes, costoMensual } from './cuotas';

// Costo que un gasto aporta al mes seleccionado (función única, ver cuotas.costoMensual).
// Con mydata aplica la regla de "la última cuota absorbe el centavo".
export function getCostoMes(gasto, mydata, mesSel) {
  let restantes;
  if (mydata && !gasto.isFijo && Number(gasto.cuotas) > 1) {
    let r = Number(getCuotasRestantes(gasto, mydata));
    if (!isNaN(r) && mesSel) {
      // V-01: restantes del mes visto = restantes de hoy - meses de distancia.
      const hoy = new Date();
      let dist = (mesSel.anio * 12 + mesSel.mes) - (hoy.getFullYear() * 12 + hoy.getMonth());
      // V-01: compra post-cierre: hoy no cobra nada, la 1ª cuota es el mes siguiente.
      if (!gastoEntraEsteMes(gasto, mydata)) dist = Math.max(0, dist - 1);
      r -= dist;
    }
    if (!isNaN(r)) restantes = r;
  }
  return costoMensual(gasto, restantes);
}

// Filtra los gastos que aplican al mes dado (mesSel = { mes: 0-11, anio: YYYY }).
// Replica exactamente la lógica de gastosVariablesMes + gastosFijosMes de DashboardScreen.
export function getGastosMes(gastos, mesSel, mydata) {
  const targetIndex = mesSel.anio * 12 + mesSel.mes;
  const hoy = new Date();
  const hoyIndex = hoy.getFullYear() * 12 + hoy.getMonth();

  const gastosVariables = gastos.filter(g => {
    if (g.isFijo) return false;
    const [, m, y] = (g.fecha || '').split('/');
    const compraIndex = Number(y) * 12 + (Number(m) - 1);
    const cuotas = parseInt(g.cuotas) || 1;

    if (g.tipo === 'credito') {
      if (cuotas > 1) {
        if (targetIndex > hoyIndex) {
          // Meses futuros: proyectar desde restantes de hoy
          const restToday = getCuotasRestantes(g, mydata);
          if (typeof restToday !== 'number' || restToday <= 0) return false;
          const d = targetIndex - hoyIndex;
          const inCurrentMonth = gastoEntraEsteMes(g, mydata);
          return d <= (inCurrentMonth ? restToday - 1 : restToday);
        }
        // Mes actual: misma fuente que el badge X/N. Por mes de compra se perdía la
        // última cuota de compras hechas después del cierre (se cobran un mes más tarde).
        if (targetIndex === hoyIndex) {
          const restToday = getCuotasRestantes(g, mydata);
          return typeof restToday === 'number' && restToday > 0 && gastoEntraEsteMes(g, mydata);
        }
        // Mes actual y pasados: rango original por fecha de compra
        if (targetIndex < compraIndex || targetIndex >= compraIndex + cuotas) return false;
      } else {
        const billingIndex = getSingleCuotaBillingIndex(g, mydata);
        if (billingIndex !== targetIndex) return false;
      }
      if (targetIndex === hoyIndex) return gastoEntraEsteMes(g, mydata);
      return true;
    }
    // V-02: no-crédito en cuotas se proyecta mes a mes (igual que costoMensual divide).
    if (cuotas > 1) return targetIndex >= compraIndex && targetIndex < compraIndex + cuotas;
    return compraIndex === targetIndex;
  });

  const gastosFijos = gastos.filter(g => {
    if (!g.isFijo) return false;
    const [, m, y] = (g.fecha || '').split('/');
    const startIndex = Number(y) * 12 + (Number(m) - 1);
    if (targetIndex < startIndex) return false;
    const period = parseInt(g.cuotas) || 0;
    return period === 0 || targetIndex < startIndex + period;
  });

  return [...gastosVariables, ...gastosFijos];
}

// Suma precio por moneda usando getCostoMes.
// Retorna { ARS: 284500, USD: 25, ... }
export function calcularTotalesPorMoneda(gastos, mydata, mesSel) {
  const totales = {};
  gastos.forEach(g => {
    const moneda = g.moneda || 'ARS';
    totales[moneda] = (totales[moneda] || 0) + getCostoMes(g, mydata, mesSel);
  });
  return totales;
}

// Últimos `cantidad` meses terminando en mesSel (incluido), en orden cronológico ascendente.
export function getRangoMeses(mesSel, cantidad) {
  const out = [];
  for (let i = cantidad - 1; i >= 0; i--) {
    let mes = mesSel.mes - i;
    let anio = mesSel.anio;
    while (mes < 0) { mes += 12; anio -= 1; }
    out.push({ mes, anio });
  }
  return out;
}

// Formato compacto para KPI chips: "$284k", "US$1,2M", etc.
export function formatAmountShort(amount, moneda = 'ARS') {
  const sym = getCurrencySymbol(moneda);
  const neg = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const dec = (n) => n.toFixed(1).replace('.', ',').replace(/,0$/, '');
  // 999.500 redondea a 1000k: se promueve a M.
  if (abs >= 999_500) return `${neg}${sym}${dec(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${neg}${sym}${Math.round(abs / 1_000)}k`;
  return formatPrecioEuropeo(amount, moneda);
}
