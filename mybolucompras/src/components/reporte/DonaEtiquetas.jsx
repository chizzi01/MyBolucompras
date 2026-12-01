import React from 'react';
import { fmt, fmtCorto, tint } from './format';
import CountUp from '../CountUp';

function DonaEtiquetas({ etiquetas, totalTodo, etiqueta, onPick }) {
  let acc = 0;
  const segs = etiquetas.map((e) => {
    const a = acc;
    acc += totalTodo ? (e.total / totalTodo) * 100 : 0;
    const c = !etiqueta || etiqueta === e.nombre ? e.color : tint(e.color, 15);
    return `${c} ${a.toFixed(2)}% ${acc.toFixed(2)}%`;
  });
  const sel = etiquetas.find((e) => e.nombre === etiqueta);

  return (
    <section className="rep-card" aria-labelledby="rep-dona-t">
      <h2 id="rep-dona-t" className="rep-h2">Por etiqueta</h2>
      <div className="rep-dona-body">
        <div className="rep-dona" role="img" aria-label={sel ? `${sel.nombre}: ${sel.pct}% del total` : `Total ${fmt(totalTodo)}`}
          style={{ background: segs.length ? `conic-gradient(${segs.join(', ')})` : 'var(--color-border-soft)' }}>
          <div className="rep-dona-c">
            <span className="rep-dona-l">{sel ? sel.nombre : 'Total'}</span>
            <b><CountUp value={sel ? sel.total : totalTodo} format={fmtCorto} duration={700} delay={900} /></b>
            <span className="rep-dona-s" style={sel ? undefined : { color: 'var(--color-text-secondary)' }}>
              {sel ? `${sel.pct}% del total` : `${etiquetas.length} etiqueta${etiquetas.length === 1 ? '' : 's'}`}
            </span>
          </div>
        </div>
        <div className="rep-legend-list">
          {etiquetas.map((e) => (
            <button key={e.nombre} type="button" className="rep-lg" aria-pressed={etiqueta === e.nombre}
              style={{ opacity: !etiqueta || etiqueta === e.nombre ? 1 : 0.45 }} onClick={() => onPick(e.nombre)}>
              <span className="rep-lg-row">
                <i className="rep-dot" style={{ background: e.color }} />
                <span className="rep-lg-n">{e.nombre}</span>
                <b>{fmt(e.total)}</b>
                <span className="rep-lg-p">{e.pct}%</span>
              </span>
              <span className="rep-lg-bar"><i style={{ width: `${e.w}%`, background: e.color }} /></span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default React.memo(DonaEtiquetas);
