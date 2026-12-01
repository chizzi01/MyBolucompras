import React from 'react';
import { fmt, fmtFecha } from './format';

function MayoresGastos({ top, count }) {
  return (
    <section className="rep-card rep-top" aria-labelledby="rep-top-t">
      <div className="rep-top-head">
        <h2 id="rep-top-t" className="rep-h2">Mayores gastos</h2>
        <span>{count} {count === 1 ? 'gasto' : 'gastos'}</span>
      </div>
      <ul>
        {top.map((t, i) => (
          <li key={`${t.gasto.id ?? i}-${t.fecha.getTime()}`}>
            <span className="rep-top-ico"><i className="rep-dot" style={{ background: t.color }} /></span>
            <span className="rep-top-n"><b>{t.objeto}</b><small>{t.etiqueta} · {fmtFecha(t.fecha)}</small></span>
            <span className="rep-top-m">{fmt(t.monto)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default React.memo(MayoresGastos);
