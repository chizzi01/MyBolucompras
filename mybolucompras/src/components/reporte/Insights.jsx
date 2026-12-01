import React from 'react';
import { LuTrendingUp, LuTrendingDown, LuWallet, LuTag } from 'react-icons/lu';
import { fmt } from './format';

function texto(n, prevLabel) {
  if (n.id === 'mayor') return [n.titulo, `${n.detalle.pct}% del total · ${fmt(n.detalle.monto)}`, LuTag];
  if (n.id === 'var') {
    if (n.variacion === null) return [`Sin datos previos en ${n.nombre}`, `No hubo gastos en ${prevLabel}`, LuTrendingUp];
    const sube = n.variacion > 0;
    return [`${sube ? 'Subió' : 'Bajó'} ${Math.abs(n.variacion)}% en ${n.nombre}`, `Comparado con ${prevLabel} (${fmt(n.prevMonto)})`, sube ? LuTrendingUp : LuTrendingDown];
  }
  return [n.pct >= 80 ? 'Cuidado con el presupuesto' : 'Vas bien con el presupuesto', `Usaste el ${n.pct}% de ${fmt(n.limite)}`, LuWallet];
}

function Insights({ insights, prevLabel }) {
  return (
    <section className="rep-insights" aria-labelledby="rep-ins-t">
      <h2 id="rep-ins-t" className="rep-h2">Lo que notamos</h2>
      {insights.map((n) => {
        const [t, s, Icon] = texto(n, prevLabel);
        return (
          <div key={n.id} className="rep-insight">
            <span className={`rep-insight-ico rep-chip-${n.tono}`}><Icon size={20} aria-hidden="true" /></span>
            <span className="rep-insight-txt"><b>{t}</b><small>{s}</small></span>
          </div>
        );
      })}
    </section>
  );
}

export default React.memo(Insights);
