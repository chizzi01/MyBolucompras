import React from 'react';
import { LuTrendingUp, LuWallet, LuCalendarClock } from 'react-icons/lu';
import { formatARS } from '../utils/formatters';

function diasHasta(iso) {
  if (!iso) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${iso}T00:00:00`) - hoy) / 86400000);
}

function KpiRow({ mydata, totalGastado, onFondosClick }) {
  const total = totalGastado && typeof totalGastado === 'object' ? totalGastado : {};
  const gastadoArs = Number(total.ARS || 0);
  const otras = Object.entries(total).filter(([m]) => m !== 'ARS');
  const fondos = (mydata?.fondos || 0) - gastadoArs;
  const dias = diasHasta(mydata?.cierre);

  return (
    <div className="kpi-row">
      <div className="kpi-card kpi-card-hero">
        <div className="kpi-head">
          <span className="kpi-title">Gasto del mes</span>
          <LuTrendingUp size={18} aria-hidden="true" />
        </div>
        <div className="kpi-value kpi-value-lg">${formatARS(gastadoArs)}</div>
        {otras.length > 0 && (
          <div className="kpi-sub">{otras.map(([m, v]) => `${m} ${formatARS(v)}`).join(' · ')}</div>
        )}
      </div>

      <button type="button" className="kpi-card kpi-card-btn" onClick={onFondosClick} aria-label="Fondos disponibles, editar">
        <div className="kpi-head">
          <span className="kpi-title">Fondos disponibles</span>
          <LuWallet size={18} aria-hidden="true" />
        </div>
        <div className={`kpi-value${fondos < 0 ? ' kpi-negative' : ''}`}>
          {fondos < 0 ? '-' : ''}${formatARS(Math.abs(fondos))}
        </div>
      </button>

      <div className="kpi-card">
        <div className="kpi-head">
          <span className="kpi-title">Próximo cierre</span>
          <LuCalendarClock size={18} aria-hidden="true" />
        </div>
        <div className="kpi-value">{mydata?.cierre ? mydata.cierre.split('-').reverse().join('/') : '—'}</div>
        {dias !== null && (
          <div className="kpi-sub">{dias < 0 ? 'Vencido' : dias === 0 ? 'Hoy' : `En ${dias} día${dias === 1 ? '' : 's'}`}</div>
        )}
      </div>
    </div>
  );
}

export default KpiRow;
