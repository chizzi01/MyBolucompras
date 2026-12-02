import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LuX, LuChevronLeft, LuChevronRight, LuTriangleAlert } from 'react-icons/lu';
import { calcVencimiento } from '../utils/cierre';
import '../styles/presupuestos.css';
import '../styles/fondos.css';

const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const pad = (n) => String(n).padStart(2, '0');
const toIso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parseIso = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const hoyIso = () => { const h = new Date(); return toIso(h.getFullYear(), h.getMonth(), h.getDate()); };
const largo = (iso) => parseIso(iso).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
const diasHasta = (iso) => Math.round((parseIso(iso) - parseIso(hoyIso())) / 86400000);

/**
 * Modal de cierre de tarjeta: calendario para elegir el día de cierre y
 * vista previa del vencimiento (misma regla que se guarda: utils/cierre).
 */
export default function CierreModal({ cierre, onSave, onClose }) {
  const hoy = hoyIso();
  const vencido = !cierre || cierre < hoy;
  // Sugerencia: si el cierre guardado ya pasó, el mismo día del mes siguiente.
  const inicial = useMemo(() => {
    if (!cierre) return '';
    if (!vencido) return cierre;
    const d = parseIso(cierre);
    const h = parseIso(hoy);
    while (toIso(d.getFullYear(), d.getMonth(), d.getDate()) < hoy) d.setMonth(d.getMonth() + 1);
    return d < h ? '' : toIso(d.getFullYear(), d.getMonth(), d.getDate());
  }, [cierre, vencido, hoy]);

  const [sel, setSel] = useState(inicial);
  const base = parseIso(sel || hoy);
  const [vista, setVista] = useState({ y: base.getFullYear(), m: base.getMonth() });
  const [animKey, setAnimKey] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const venc = sel ? calcVencimiento(sel) : null;
  const mover = (delta) => {
    setVista(({ y, m }) => { const d = new Date(y, m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
    setAnimKey((k) => k + 1);
  };

  const celdas = useMemo(() => {
    const primero = new Date(vista.y, vista.m, 1);
    const offset = (primero.getDay() + 6) % 7; // lunes primero
    const total = new Date(vista.y, vista.m + 1, 0).getDate();
    return [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  }, [vista]);

  const titulo = new Date(vista.y, vista.m, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  const puedeAtras = vista.y > parseIso(hoy).getFullYear() || vista.m > parseIso(hoy).getMonth();
  const cambio = sel && sel !== cierre;

  const guardar = async () => {
    if (!sel || guardando) return;
    setGuardando(true);
    try { await onSave(sel); } finally { setGuardando(false); }
  };

  const dias = sel ? diasHasta(sel) : null;

  return (
    <div className="pz-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="pz-dialog fz-dialog" role="dialog" aria-modal="true" aria-labelledby="cz-title" tabIndex={-1}>
        <header className="pz-head">
          <div>
            <h2 id="cz-title">Cierre de tarjeta</h2>
            <p>Elegí el día en que cierra tu resumen</p>
          </div>
          <button type="button" className="pz-close" onClick={onClose} aria-label="Cerrar"><LuX size={20} /></button>
        </header>

        <div className="pz-body fz-body">
          {vencido && (
            <div className="cz-alert" role="alert">
              <LuTriangleAlert size={18} aria-hidden="true" />
              {cierre ? 'Tu fecha de cierre ya pasó. Cargá la próxima.' : 'Cargá la fecha de cierre para calcular tus cuotas.'}
            </div>
          )}

          <div className="cz-cal">
            <div className="cz-cal-head">
              <button type="button" className="cz-cal-nav" onClick={() => mover(-1)} disabled={!puedeAtras} aria-label="Mes anterior" style={puedeAtras ? undefined : { opacity: .3, cursor: 'default' }}>
                <LuChevronLeft size={18} />
              </button>
              <b aria-live="polite">{titulo}</b>
              <button type="button" className="cz-cal-nav" onClick={() => mover(1)} aria-label="Mes siguiente">
                <LuChevronRight size={18} />
              </button>
            </div>
            <div key={animKey} className={`cz-grid${animKey ? ' is-anim' : ''}`} role="grid" aria-label={titulo}>
              {DOW.map((d, i) => <span key={`h${i}`} className="cz-dow" aria-hidden="true">{d}</span>)}
              {celdas.map((d, i) => {
                if (d === null) return <span key={`e${i}`} className="cz-day is-out" aria-hidden="true" />;
                const iso = toIso(vista.y, vista.m, d);
                const cls = ['cz-day', iso === hoy && 'is-today', iso === sel && 'is-sel', iso === venc && iso !== sel && 'is-venc'].filter(Boolean).join(' ');
                return (
                  <button key={iso} type="button" className={cls} disabled={iso < hoy} aria-pressed={iso === sel}
                    aria-label={largo(iso)} onClick={() => setSel(iso)}>
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="cz-legend" aria-hidden="true">
              <span><i style={{ background: 'var(--color-primary)' }} />Cierre</span>
              <span><i style={{ boxShadow: 'inset 0 0 0 1.5px var(--color-info)' }} />Vencimiento</span>
            </div>
          </div>

          {sel ? (
            <div className="cz-summary" aria-live="polite">
              <div className="is-cierre">
                <span>Cierra</span>
                <b>{largo(sel)}</b>
                <small>{dias === 0 ? 'Hoy' : `En ${dias} día${dias === 1 ? '' : 's'}`}</small>
              </div>
              <div className="is-venc">
                <span>Vence</span>
                <b>{largo(venc)}</b>
                <small>{diasHasta(venc) - dias} días después del cierre</small>
              </div>
            </div>
          ) : (
            <div className="fz-preview"><span className="fz-preview-hint">Tocá un día del calendario.</span></div>
          )}

          <footer className="fz-actions">
            <button type="button" className="fz-btn fz-btn-ghost" onClick={onClose}>Cancelar</button>
            <button type="button" className="fz-btn fz-btn-primary" onClick={guardar} disabled={!cambio || guardando}>
              {guardando ? 'Guardando…' : 'Guardar cierre'}
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
