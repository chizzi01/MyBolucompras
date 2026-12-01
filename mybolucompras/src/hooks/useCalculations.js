import { useMemo } from 'react';
import { getGastosMes, getCostoMes } from '../utils/proyeccion';

export function useCalculations(gastos, mydata, filteredData) {
  // Misma regla que el dashboard mobile (utils/proyeccion.getGastosMes + getCostoMes).
  const totalGastado = useMemo(() => {
    const totalesPorMoneda = {};
    const hoy = new Date();
    const mesSel = { mes: hoy.getMonth(), anio: hoy.getFullYear() };

    getGastosMes(filteredData || [], mesSel, mydata).forEach((g) => {
      const moneda = g.moneda?.trim() || 'ARS';
      const monto = getCostoMes(g, mydata, mesSel);
      if (!monto) return;
      totalesPorMoneda[moneda] = (totalesPorMoneda[moneda] || 0) + monto;
    });

    Object.keys(totalesPorMoneda).forEach(m => {
      totalesPorMoneda[m] = totalesPorMoneda[m].toFixed(2);
    });
    return totalesPorMoneda;
  }, [filteredData, mydata]);

  const bancoMasUsado = useMemo(() => {
    if (!Array.isArray(gastos) || gastos.length === 0) return 'N/A';
    const counts = {};
    gastos.forEach(item => { const b = item?.banco || 'Sin banco'; counts[b] = (counts[b] || 0) + 1; });
    const max = Math.max(...Object.values(counts));
    return Object.keys(counts).find(k => counts[k] === max) || 'N/A';
  }, [gastos]);

  const tarjetaMasUsada = useMemo(() => {
    if (!Array.isArray(gastos) || gastos.length === 0) return 'N/A';
    const counts = {};
    gastos.forEach(item => { const m = item?.medio || 'Sin medio'; counts[m] = (counts[m] || 0) + 1; });
    const max = Math.max(...Object.values(counts));
    return Object.keys(counts).find(k => counts[k] === max) || 'N/A';
  }, [gastos]);

  return { totalGastado, bancoMasUsado, tarjetaMasUsada };
}
