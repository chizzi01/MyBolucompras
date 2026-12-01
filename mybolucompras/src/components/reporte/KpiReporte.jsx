import React from 'react';
import { LuArrowUp } from 'react-icons/lu';
import { fmt, fmtCorto } from './format';

function KpiReporte({ data }) {
  const { total, deltaPct, prevLabel, promedio, dias, mayor, presupuesto } = data;
  const { pct, estado } = presupuesto;

  return (
    <section className="rep-kpis" aria-label="Resumen">
      <div className="kpi-card kpi-card-hero">
        <span className="kpi-title">Total gastado</span>
        <div className="kpi-value kpi-value-lg">{fmt(total)}</div>
        {deltaPct !== null ? (
          <div className="kpi-sub rep-delta">
            <span className="rep-delta-chip">
              <LuArrowUp size={11} strokeWidth={3} aria-hidden="true" style={{ transform: deltaPct > 0 ? 'none' : 'rotate(180deg)' }} />
              {deltaPct > 0 ? '+' : ''}{deltaPct}%
            </span>
            vs. {prevLabel}
          </div>
        ) : (
          <div className="kpi-sub">Sin datos de {prevLabel}</div>
        )}
      </div>

      <div className="kpi-card">
        <span className="kpi-title">Promedio por día</span>
        <div className="kpi-value kpi-value-lg">{fmt(promedio)}</div>
        <div className="kpi-sub">{dias} {dias === 1 ? 'día' : 'días'}</div>
      </div>

      <div className="kpi-card">
        <span className="kpi-title">Mayor gasto</span>
        <div className="kpi-value kpi-value-lg">{mayor ? fmtCorto(mayor.monto) : '—'}</div>
        <div className="kpi-sub rep-ellipsis" title={mayor?.nombre}>{mayor ? mayor.nombre : 'Sin gastos'}</div>
      </div>

      <div className="kpi-card">
        <span className="kpi-title">Presupuesto</span>
        {pct === null ? (
          <>
            <div className="kpi-value kpi-value-lg">—</div>
            <div className="kpi-sub">Sin presupuesto definido</div>
          </>
        ) : (
          <>
            <div className={`kpi-value kpi-value-lg rep-tone-${estado}`}>{pct}%</div>
            <div className="rep-bar" role="progressbar" aria-valuenow={Math.min(pct, 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Uso del presupuesto">
              <i className={`rep-fill rep-bg-${estado}`} style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default React.memo(KpiReporte);
