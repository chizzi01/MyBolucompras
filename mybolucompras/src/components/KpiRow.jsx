import React from 'react';
import { LuTrendingUp, LuWallet, LuCalendarClock } from 'react-icons/lu';
import { formatARS } from '../utils/formatters';
import { useNavigate } from 'react-router-dom';
import CountUp from './CountUp';
import { useTarjetas } from '../hooks/useTarjetas';
import { proximoCierre, urgenciaVenc } from '../utils/cicloTarjeta';
import { cicloConEstado, useVencEstados } from '../utils/vencimientoEstado';

// Nombre corto para mostrar bajo el cierre: "Galicia •4821".
export const nombreCierre = (t) => `${t.banco} •${t.ultimos4}`;

function KpiRow({ mydata, totalGastado, onFondosClick }) {
  const total = totalGastado && typeof totalGastado === 'object' ? totalGastado : {};
  const gastadoArs = Number(total.ARS || 0);
  const otras = Object.entries(total).filter(([m]) => m !== 'ARS');
  const fondos = (mydata?.fondos || 0) - gastadoArs;
  const navigate = useNavigate();
  const { tarjetas } = useTarjetas();
  useVencEstados();
  const prox = proximoCierre(tarjetas);
  const dias = prox ? prox.ciclo.diasAlCierre : null;
  // Vencimiento a pagar más cercano (puede ser del resumen que ya cerró). Si está pagado, cuenta el siguiente.
  const mejor = tarjetas.map(tarjeta => ({ tarjeta, ...cicloConEstado(tarjeta) }))
    .reduce((m, x) => (!m || x.diasOrden < m.diasOrden ? x : m), null);
  const venc = mejor && (mejor.pagada
    ? { tarjeta: mejor.tarjeta, fecha: mejor.ciclo.vencimiento, urg: urgenciaVenc(mejor.ciclo.diasAlVencimiento) }
    : { tarjeta: mejor.tarjeta, fecha: mejor.ciclo.proximoVencimiento, urg: urgenciaVenc(mejor.ciclo.diasAlProximoVenc) });
  const fondosTotal = Number(mydata?.fondos || 0);
  const usadoPct = fondosTotal > 0 ? Math.round((gastadoArs / fondosTotal) * 100) : null;
  const usadoTone = usadoPct === null ? '' : usadoPct >= 100 ? ' is-danger' : usadoPct >= 80 ? ' is-warn' : '';
  const cicloPct = dias === null ? null : Math.min(100, Math.max(0, ((30 - dias) / 30) * 100));
  const cierreTone = dias === null ? '' : dias <= 0 ? ' is-danger' : dias <= 3 ? ' is-warn' : '';

  return (
    <div className="kpi-row">
      <div className="kpi-card kpi-card-hero">
        <div className="kpi-head">
          <span className="kpi-title">Gasto del mes</span>
          <LuTrendingUp size={18} aria-hidden="true" />
        </div>
        <div className="kpi-value kpi-value-lg">$<CountUp value={gastadoArs} format={formatARS} /></div>
        {otras.length > 0 && (
          <div className="kpi-sub">{otras.map(([m, v]) => `${m} ${formatARS(v)}`).join(' · ')}</div>
        )}
      </div>

      <button type="button" className="kpi-card kpi-card-btn" onClick={onFondosClick} aria-label="Fondos disponibles, editar">
        <div className="kpi-head">
          <span className="kpi-title">Fondos disponibles</span>
          <span className="kpi-icon"><LuWallet size={17} aria-hidden="true" /></span>
        </div>
        <div className={`kpi-value${fondos < 0 ? ' kpi-negative' : ''}`}>
          {fondos < 0 ? '-' : ''}$<CountUp value={Math.abs(fondos)} format={formatARS} />
        </div>
        {usadoPct !== null && (
          <>
            <div className={`kpi-meter${usadoTone}`} role="presentation">
              <span className="kpi-meter-fill" style={{ width: `${Math.min(100, usadoPct)}%` }} />
            </div>
            <div className="kpi-sub"><CountUp value={usadoPct} />% usado de ${formatARS(fondosTotal)}</div>
          </>
        )}
      </button>

      <button type="button" className={`kpi-card kpi-card-tint kpi-card-btn${cierreTone}`} onClick={() => navigate(prox ? `/tarjetas?tarjeta=${prox.tarjeta.id}` : '/tarjetas')} aria-label="Próximo cierre, editar fecha">
        <div className="kpi-head">
          <span className="kpi-title">Próximo cierre</span>
          <span className="kpi-icon"><LuCalendarClock size={17} aria-hidden="true" /></span>
        </div>
        <div className="kpi-tint-body">
          <div className="kpi-tint-info">
            <div className="kpi-value">{prox ? prox.ciclo.proximoCierre.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : '—'}</div>
            {dias !== null && (
              <div className="kpi-sub">{dias === 0 ? 'Cierra hoy' : `Faltan ${dias} día${dias === 1 ? '' : 's'}`}</div>
            )}
            {prox && <div className="kpi-sub">{nombreCierre(prox.tarjeta)}</div>}
            {venc && (
              <div className="kpi-venc" style={{ background: venc.urg.bg, color: venc.urg.fg }}>
                {venc.urg.texto} · {venc.fecha.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })} · {nombreCierre(venc.tarjeta)}
              </div>
            )}
          </div>
          {cicloPct !== null && (
            <div className="kpi-ring" aria-hidden="true">
              <svg viewBox="0 0 64 64">
                <circle className="kpi-ring-track" cx="32" cy="32" r="27" />
                <circle
                  className="kpi-ring-fill" cx="32" cy="32" r="27" pathLength="100"
                  style={{ strokeDashoffset: 100 - (100 - cicloPct) }}
                />
              </svg>
              <span className="kpi-ring-num"><CountUp value={Math.max(0, dias)} /><small>días</small></span>
            </div>
          )}
        </div>
      </button>
    </div>
  );
}

export default KpiRow;
