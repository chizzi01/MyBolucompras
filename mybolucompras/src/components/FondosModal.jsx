import React, { useEffect, useRef, useState } from 'react';
import { LuX, LuWallet, LuPlus, LuPencilLine, LuArrowRight, LuTriangleAlert } from 'react-icons/lu';
import { formatARS } from '../utils/formatters';
import CountUp from './CountUp';
import '../styles/presupuestos.css';
import '../styles/fondos.css';

const fmt = (n) => formatARS(Number(n) || 0);
const RAPIDOS = [10000, 50000, 100000, 500000];
const fmtCorto = (n) => (n >= 1000000 ? `${n / 1000000} M` : `${n / 1000} k`);

// Convierte lo tipeado (es-AR: "1.234,5") a número. Vacío → null.
function parseMonto(txt) {
  const limpio = String(txt).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
  if (!limpio) return null;
  const n = parseFloat(limpio);
  return Number.isFinite(n) ? n : null;
}
// Formatea mientras se escribe: miles con punto, hasta 2 decimales con coma.
function formatTyping(txt) {
  const raw = String(txt).replace(/[^\d,]/g, '');
  const [ent = '', ...resto] = raw.split(',');
  const entero = ent.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return resto.length ? `${entero || '0'},${resto.join('').slice(0, 2)}` : entero;
}

/**
 * Modal de fondos: muestra el disponible del mes y permite sumar un ingreso
 * o corregir el total. `mydata.fondos` es el total ingresado; disponible = fondos − gastado (ARS).
 */
export default function FondosModal({ mydata, totalGastado, onSave, onClose }) {
  const [modo, setModo] = useState('sumar');
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const fondos = Number(mydata?.fondos || 0);
  const gastado = Number((totalGastado && typeof totalGastado === 'object' ? totalGastado.ARS : 0) || 0);
  const disponible = fondos - gastado;
  const usadoPct = fondos > 0 ? Math.min(100, Math.round((gastado / fondos) * 100)) : null;
  const tono = disponible < 0 ? 'over' : usadoPct !== null && usadoPct >= 80 ? 'warn' : 'ok';

  const monto = parseMonto(texto);
  const nuevoTotal = monto === null ? null : modo === 'sumar' ? fondos + monto : monto;
  const nuevoDisponible = nuevoTotal === null ? null : nuevoTotal - gastado;
  const valido = nuevoTotal !== null && (modo === 'corregir' || monto > 0) && nuevoTotal !== fondos;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  useEffect(() => { inputRef.current?.focus(); }, [modo]);

  const cambiarModo = (m) => {
    if (m === modo) return;
    setModo(m);
    setTexto(m === 'corregir' && fondos ? formatTyping(String(fondos).replace('.', ',')) : '');
  };
  const sumarRapido = (n) => setTexto(formatTyping(String((monto || 0) + n)));

  const guardar = async () => {
    if (!valido || guardando) return;
    setGuardando(true);
    try { await onSave(nuevoTotal); } finally { setGuardando(false); }
  };

  return (
    <div className="pz-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="pz-dialog fz-dialog" role="dialog" aria-modal="true" aria-labelledby="fz-title" tabIndex={-1}>
        <header className="pz-head">
          <div>
            <h2 id="fz-title">Fondos</h2>
            <p>Lo que tenés para gastar este mes</p>
          </div>
          <button type="button" className="pz-close" onClick={onClose} aria-label="Cerrar fondos"><LuX size={20} /></button>
        </header>

        <form className="pz-body fz-body" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
          {/* ===== Disponible ===== */}
          <section className={`fz-hero is-${tono}`} aria-label="Disponible">
            <div className="fz-hero-top">
              <span className="fz-hero-ic" aria-hidden="true"><LuWallet size={20} /></span>
              <span className="pz-label">Disponible</span>
              {tono === 'over' && <span className="pz-chip"><LuTriangleAlert size={13} /> Sin fondos</span>}
            </div>
            <div className="fz-hero-value">
              {disponible < 0 ? '-' : ''}$<CountUp value={Math.abs(disponible)} format={fmt} />
            </div>
            {usadoPct !== null && (
              <div className="fz-meter" role="presentation"><i style={{ width: `${usadoPct}%` }} /></div>
            )}
            <dl className="fz-stats">
              <div><dt>Ingresado</dt><dd>${fmt(fondos)}</dd></div>
              <div><dt>Gastado</dt><dd>${fmt(gastado)}</dd></div>
              <div><dt>Usado</dt><dd>{usadoPct === null ? '—' : `${usadoPct}%`}</dd></div>
            </dl>
          </section>

          {/* ===== Modo ===== */}
          <div className="fz-seg" role="tablist" aria-label="Qué querés hacer">
            <span className="fz-seg-thumb" style={{ transform: modo === 'sumar' ? 'none' : 'translateX(100%)' }} aria-hidden="true" />
            <button type="button" role="tab" aria-selected={modo === 'sumar'} onClick={() => cambiarModo('sumar')}>
              <LuPlus size={16} /> Sumar ingreso
            </button>
            <button type="button" role="tab" aria-selected={modo === 'corregir'} onClick={() => cambiarModo('corregir')}>
              <LuPencilLine size={16} /> Corregir total
            </button>
          </div>

          {/* ===== Monto ===== */}
          <label className={`fz-amount${monto !== null ? ' has-value' : ''}`}>
            <span className="fz-amount-label">{modo === 'sumar' ? '¿Cuánto entró?' : 'Total ingresado del mes'}</span>
            <span className="fz-amount-field">
              <span className="fz-amount-prefix">{modo === 'sumar' ? '+$' : '$'}</span>
              <input
                ref={inputRef}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={texto}
                onChange={(e) => setTexto(formatTyping(e.target.value))}
                aria-describedby="fz-preview"
              />
            </span>
          </label>

          {modo === 'sumar' && (
            <div className="fz-quick" aria-label="Montos rápidos">
              {RAPIDOS.map((n) => (
                <button key={n} type="button" className="pz-sug" onClick={() => sumarRapido(n)}>+ {fmtCorto(n)}</button>
              ))}
            </div>
          )}

          {/* ===== Vista previa ===== */}
          <div id="fz-preview" className={`fz-preview${valido ? ' is-ready' : ''}`} aria-live="polite">
            {valido ? (
              <>
                <div>
                  <span>Ahora</span>
                  <b className={disponible < 0 ? 'is-neg' : ''}>{disponible < 0 ? '-' : ''}${fmt(Math.abs(disponible))}</b>
                </div>
                <LuArrowRight size={18} className="fz-preview-arrow" aria-hidden="true" />
                <div>
                  <span>Vas a tener</span>
                  <b className={nuevoDisponible < 0 ? 'is-neg' : 'is-pos'}>{nuevoDisponible < 0 ? '-' : ''}${fmt(Math.abs(nuevoDisponible))}</b>
                </div>
              </>
            ) : (
              <span className="fz-preview-hint">
                {modo === 'sumar' ? 'Escribí el monto o tocá un atajo.' : 'Escribí el total que ingresó este mes.'}
              </span>
            )}
          </div>

          <footer className="fz-actions">
            <button type="button" className="fz-btn fz-btn-ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="fz-btn fz-btn-primary" disabled={!valido || guardando}>
              {guardando ? 'Guardando…' : modo === 'sumar' ? 'Sumar ingreso' : 'Guardar total'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
