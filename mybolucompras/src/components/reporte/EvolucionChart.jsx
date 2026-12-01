import React from 'react';
import { LuX } from 'react-icons/lu';
import { fmt, fmtCorto, tint } from './format';

// Escala "linda": 4 tramos con paso 1/2/2.5/5 x 10^n.
function escala(max) {
  if (max <= 0) return { top: 4, step: 1 };
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].find((x) => x * mag >= raw) * mag;
  return { top: step * 4, step };
}

function EvolucionChart({ data, comparar, etiqueta, etiquetaColor, onClear }) {
  const { buckets, periodo, prevLabel } = data;
  const max = Math.max(...buckets.map((b) => Math.max(b.total, comparar ? b.prev : 0)), 0);
  const { top, step } = escala(max);
  const pct = (v) => `${Math.min(100, (v / top) * 100)}%`;

  return (
    <section className="rep-card" aria-labelledby="rep-evo-t">
      <div className="rep-card-head">
        <h2 id="rep-evo-t" className="rep-h2">Evolución</h2>
        {etiqueta && (
          <button type="button" className="rep-selchip" onClick={onClear} aria-label={`Quitar filtro ${etiqueta}`}
            style={{ background: tint(etiquetaColor, 14), borderColor: tint(etiquetaColor, 45) }}>
            {etiqueta}<LuX size={13} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
        <span className="rep-legend">
          <span><i className="rep-sw" style={{ background: 'var(--color-primary)' }} />{periodo.short}</span>
          {comparar && <span><i className="rep-sw rep-sw-ghost" />{prevLabel}</span>}
        </span>
      </div>

      <div className="rep-plot">
        <div className="rep-gridwrap" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="rep-grid" style={{ bottom: `${i * 25}%` }}>
              <span>{i === 0 ? '0' : fmtCorto(step * i).replace('$ ', '')}</span><i />
            </div>
          ))}
        </div>
        <div className="rep-bars">
          {buckets.map((b) => (
            <div key={b.label} className="rep-bw" tabIndex={0} role="img"
              aria-label={`${b.label}: ${fmt(b.total)}${comparar ? `, antes ${fmt(b.prev)}` : ''}`}>
              <div className="rep-tt" style={{ bottom: `calc(${pct(Math.max(b.total, comparar ? b.prev : 0))} + 10px)` }} aria-hidden="true">
                <b>{fmt(b.total)}</b>{b.label}
                {comparar && <small>antes {fmt(b.prev)}</small>}
              </div>
              <div className="rep-ghost" style={{ height: pct(b.prev), opacity: comparar ? 0.9 : 0 }} />
              <div className="rep-bar-stack" style={{ height: b.total > 0 ? `max(4px, ${pct(b.total)})` : 0 }}>
                {b.segs.map((s) => (
                  <i key={s.nombre} style={{ height: `${(s.valor / b.total) * 100}%`, background: s.color }} />
                ))}
              </div>
              <span className="rep-xl">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default React.memo(EvolucionChart);
