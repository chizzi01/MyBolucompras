import React from 'react';
import { LuArrowUp, LuTrendingUp, LuActivity, LuFlame, LuTarget } from 'react-icons/lu';
import { fmt, fmtCorto } from './format';
import CountUp from '../CountUp';

function KpiReporte({ data, onPresupuestoClick }) {
  const { total, deltaPct, prevLabel, promedio, dias, mayor, presupuesto } = data;
  const { pct, estado } = presupuesto;

  return (
    <section className="rep-kpis" aria-label="Resumen">
      <div className="kpi-card kpi-card-hero">
        <div className="kpi-head">
          <span className="kpi-title">Total gastado</span>
          <LuTrendingUp size={18} aria-hidden="true" />
        </div>
        <div className="kpi-value kpi-value-lg"><CountUp value={total} format={fmt} /></div>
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
        <div className="kpi-head">
          <span className="kpi-title">Promedio por día</span>
          <span className="kpi-icon"><LuActivity size={17} aria-hidden="true" /></span>
        </div>
        <div className="kpi-value kpi-value-lg"><CountUp value={promedio} format={fmt} /></div>
        <div className="kpi-sub">{dias} {dias === 1 ? 'día' : 'días'}</div>
      </div>

      <div className="kpi-card kpi-card-tint tint-warm">
        <div className="kpi-head">
          <span className="kpi-title">Mayor gasto</span>
          <span className="kpi-icon"><LuFlame size={17} aria-hidden="true" /></span>
        </div>
        <div className="kpi-value kpi-value-lg">{mayor ? <CountUp value={mayor.monto} format={fmtCorto} /> : '—'}</div>
        <div className="kpi-sub rep-ellipsis" title={mayor?.nombre}>{mayor ? mayor.nombre : 'Sin gastos'}</div>
      </div>

      <button type="button" className="kpi-card kpi-card-tint kpi-card-btn" onClick={onPresupuestoClick}
        aria-label={pct === null ? 'Definir presupuesto mensual' : `Presupuesto: ${pct}% usado. Editar`}>
        <div className="kpi-head">
          <span className="kpi-title">Presupuesto</span>
          <span className="kpi-icon"><LuTarget size={17} aria-hidden="true" /></span>
        </div>
        {pct === null ? (
          <>
            <div className="kpi-value kpi-value-lg">—</div>
            <div className="kpi-sub">Sin definir · tocá para cargarlo</div>
          </>
        ) : (
          <div className="kpi-tint-body">
            <div className="kpi-tint-info">
              <div className={`kpi-value kpi-value-lg rep-tone-${estado}`}><CountUp value={pct} />%</div>
              <div className="kpi-sub">{pct > 100 ? 'Excedido' : pct >= 80 ? 'Cerca del límite' : 'Dentro del límite'}</div>
            </div>
            <div
              className={`kpi-ring ring-pct ring-${estado}`}
            >
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <circle className="kpi-ring-track" cx="32" cy="32" r="27" />
                <circle className="kpi-ring-fill" cx="32" cy="32" r="27" pathLength="100" style={{ strokeDashoffset: 100 - Math.min(100, pct) }} />
              </svg>
            </div>
          </div>
        )}
      </button>
    </section>
  );
}

export default React.memo(KpiReporte);
