import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LuX, LuTarget, LuEyeOff, LuEye, LuPencil, LuCheck, LuSparkles, LuTriangleAlert } from 'react-icons/lu';
import { getGastosMes, getCostoMes } from '../utils/proyeccion';
import { formatARS } from '../utils/formatters';
import { useExchangeRate } from '../hooks/useExchangeRate';
import { useToast } from './Toast';
import '../styles/presupuestos.css';
import CountUp from './CountUp';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fmt = (n) => formatARS(Math.round(Number(n) || 0));

// ok < 80% <= warn <= 100% < over. Sin tope = none.
function estadoDe(gastado, tope) {
  if (!(tope > 0)) return { estado: 'none', pct: 0, texto: 'Sin tope' };
  const pct = Math.round((gastado / tope) * 100);
  if (gastado > tope) return { estado: 'over', pct, texto: `Te pasaste por $${fmt(gastado - tope)}` };
  if (pct >= 80) return { estado: 'warn', pct, texto: `Quedan $${fmt(tope - gastado)} · cerca del límite` };
  return { estado: 'ok', pct, texto: `Quedan $${fmt(tope - gastado)}` };
}

const SEVERIDAD = { over: 0, warn: 1, ok: 2, none: 3 };

// Input de monto: muestra "$ 150.000" y al enfocarlo permite tipear solo dígitos.
// Guarda al salir o con Enter; Escape descarta.
function MontoInput({ value, onCommit, placeholder = 'Sin tope', label, autoFocus = false, size = 'md' }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saved, setSaved] = useState(false);
  const ref = useRef(null);

  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  useEffect(() => {
    if (!saved) return undefined;
    const t = setTimeout(() => setSaved(false), 1400);
    return () => clearTimeout(t);
  }, [saved]);

  const commit = () => {
    setEditing(false);
    const n = Number(draft || 0);
    if (n !== Number(value || 0)) { onCommit(n); setSaved(true); }
  };

  return (
    <label className={`pz-monto pz-monto-${size}${saved ? ' is-saved' : ''}${editing ? ' is-editing' : ''}`}>
      <span className="pz-monto-sign" aria-hidden="true">$</span>
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        aria-label={label}
        placeholder={placeholder}
        value={editing ? draft : (Number(value) > 0 ? fmt(value) : '')}
        onFocus={(e) => { setEditing(true); setDraft(Number(value) > 0 ? String(Math.round(value)) : ''); requestAnimationFrame(() => e.target.select()); }}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 12))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          if (e.key === 'Escape') { e.stopPropagation(); setDraft(String(Math.round(value || 0))); setEditing(false); requestAnimationFrame(() => ref.current?.blur()); }
        }}
      />
      <span className="pz-monto-icon" aria-hidden="true">{saved ? <LuCheck size={14} /> : <LuPencil size={13} />}</span>
    </label>
  );
}

function Ring({ pct, estado, size = 132 }) {
  const fill = Math.min(100, Math.max(0, pct));
  return (
    <div className={`pz-ring is-${estado}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <circle className="pz-ring-track" cx="60" cy="60" r="52" />
        <circle className="pz-ring-fill" cx="60" cy="60" r="52" pathLength="100" style={{ strokeDashoffset: 100 - fill }} />
      </svg>
      <div className="pz-ring-center">
        {estado === 'none' ? <LuTarget size={30} /> : <><b><CountUp value={pct} />%</b><small>usado</small></>}
      </div>
    </div>
  );
}

function PresupuestosModal({ mydata, gastos, totalGastado, saveMyData, onClose }) {
  const { usdToArs } = useExchangeRate();
  const addToast = useToast();
  const dialogRef = useRef(null);
  const [verOcultas, setVerOcultas] = useState(false);
  const [otroMonto, setOtroMonto] = useState(false);

  useEffect(() => {
    dialogRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const hoy = new Date();
  const mesLabel = `${MESES[hoy.getMonth()]} ${hoy.getFullYear()}`;
  const aArs = (porMoneda) => Number(porMoneda?.ARS || 0) + (usdToArs ? Number(porMoneda?.USD || 0) * usdToArs : 0);

  // Gasto del mes por etiqueta (misma regla que el total y que mobile).
  const gastadoPorEtiqueta = useMemo(() => {
    const mesSel = { mes: hoy.getMonth(), anio: hoy.getFullYear() };
    const tot = {};
    (Array.isArray(gastos) ? gastos : []).forEach((g) => {
      if (!g.etiqueta || !getGastosMes([g], mesSel, mydata).length) return;
      const monto = getCostoMes(g, mydata, mesSel);
      if (!monto) return;
      const m = g.moneda?.trim() || 'ARS';
      tot[g.etiqueta] = tot[g.etiqueta] || {};
      tot[g.etiqueta][m] = (tot[g.etiqueta][m] || 0) + monto;
    });
    return tot;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gastos, mydata]);

  const presupuestos = mydata.presupuestos || {};
  const tope = Number(mydata.presupuestoMensualMax || 0);
  const gastado = aArs(totalGastado);
  const general = estadoDe(gastado, tope);

  const filas = (mydata.etiquetas || []).map((et) => {
    const p = presupuestos[et.nombre] || {};
    const monto = Number(p.monto || 0);
    const g = aArs(gastadoPorEtiqueta[et.nombre]);
    return { nombre: et.nombre, color: et.color || 'var(--color-primary)', monto, gastado: g, visible: p.visible !== false, ...estadoDe(g, monto) };
  });
  const visibles = filas.filter((f) => f.visible)
    .sort((a, b) => SEVERIDAD[a.estado] - SEVERIDAD[b.estado] || b.pct - a.pct || b.gastado - a.gastado);
  const ocultas = filas.filter((f) => !f.visible);
  const asignado = visibles.reduce((acc, f) => acc + f.monto, 0);
  const base = Math.max(tope, asignado);

  const guardar = async (cambios, msg) => {
    try {
      await saveMyData({ ...mydata, ...cambios });
      if (msg) addToast(msg, 'success', 2200);
    } catch {
      addToast('No se pudo guardar el presupuesto', 'error');
    }
  };
  const setTope = (n) => guardar({ presupuestoMensualMax: n }, n > 0 ? `Tope mensual: $${fmt(n)}` : 'Tope mensual quitado');
  const setEtiqueta = (nombre, cambios, msg) => guardar({
    presupuestos: { ...presupuestos, [nombre]: { monto: 0, visible: true, ...(presupuestos[nombre] || {}), ...cambios } },
  }, msg);

  // Sugerencias para el tope cuando no hay uno definido.
  const redondeo = (n) => Math.ceil(n / 10000) * 10000;
  const sugerencias = [
    asignado > 0 && { label: `Suma de etiquetas · $${fmt(asignado)}`, value: asignado },
    gastado > 0 && { label: `Lo gastado + 20% · $${fmt(redondeo(gastado * 1.2))}`, value: redondeo(gastado * 1.2) },
  ].filter(Boolean);

  return (
    <div className="pz-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="pz-dialog" role="dialog" aria-modal="true" aria-labelledby="pz-title" tabIndex={-1}>
        <header className="pz-head">
          <div>
            <h2 id="pz-title">Presupuestos</h2>
            <p>Gastos de {mesLabel}</p>
          </div>
          <button type="button" className="pz-close" onClick={onClose} aria-label="Cerrar presupuestos"><LuX size={20} /></button>
        </header>

        <div className="pz-body">
          {/* ===== Tope general ===== */}
          <section className={`pz-hero is-${general.estado}`} aria-label="Presupuesto mensual">
            {tope > 0 ? <Ring pct={general.pct} estado={general.estado} /> : (
              <div className="pz-empty-orb" aria-hidden="true">
                <span className="pz-empty-orb-ring" />
                <LuTarget size={38} />
              </div>
            )}
            <div className="pz-hero-info">
              {tope > 0 ? (
                <>
                  <span className="pz-label">Tope mensual</span>
                  <MontoInput value={tope} onCommit={setTope} size="lg" label="Tope mensual en pesos" />
                  <div className="pz-stats">
                    <div><span>Gastado</span><b>$<CountUp value={gastado} format={fmt} /></b></div>
                    <div><span>{gastado > tope ? 'Excedido' : 'Disponible'}</span><b className={gastado > tope ? 'is-over' : ''}>$<CountUp value={Math.abs(tope - gastado)} format={fmt} /></b></div>
                  </div>
                  <span className={`pz-chip is-${general.estado}`}>
                    {general.estado !== 'ok' && <LuTriangleAlert size={13} aria-hidden="true" />}
                    {general.estado === 'over' ? 'Presupuesto excedido' : general.estado === 'warn' ? 'Cerca del límite' : 'Vas bien'}
                  </span>
                </>
              ) : (
                <>
                  <h3 className="pz-empty-title">Todavía no tenés un tope mensual</h3>
                  <p className="pz-hint">Definí cuánto querés gastar como máximo por mes y te avisamos cuando te acerques. Llevás <b>${fmt(gastado)}</b> este mes.</p>
                  <div className="pz-sugs">
                    {sugerencias.length > 0 && <LuSparkles size={14} aria-hidden="true" />}
                    {sugerencias.map((s) => (
                      <button key={s.label} type="button" className="pz-sug" onClick={() => setTope(s.value)}>{s.label}</button>
                    ))}
                    {otroMonto ? (
                      <MontoInput value={0} onCommit={(n) => { setOtroMonto(false); if (n > 0) setTope(n); }} label="Tope mensual en pesos" placeholder="Monto" autoFocus />
                    ) : (
                      <button type="button" className="pz-sug pz-sug-solid" onClick={() => setOtroMonto(true)}>
                        <LuPencil size={13} aria-hidden="true" /> Elegir monto
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* ===== Reparto del tope ===== */}
          {base > 0 && asignado > 0 && (
            <section className="pz-alloc" aria-label="Reparto del presupuesto por etiqueta">
              <div className="pz-alloc-head">
                <span>Repartido en etiquetas</span>
                <b>${fmt(asignado)}{tope > 0 && <> de ${fmt(tope)}</>}</b>
              </div>
              <div className="pz-alloc-bar">
                {visibles.filter((f) => f.monto > 0).map((f) => (
                  <i key={f.nombre} style={{ width: `${(f.monto / base) * 100}%`, background: f.color }} title={`${f.nombre}: $${fmt(f.monto)}`} />
                ))}
              </div>
              {tope > 0 && (
                <p className={`pz-alloc-note${asignado > tope ? ' is-over' : ''}`}>
                  {asignado > tope
                    ? `Las etiquetas suman $${fmt(asignado - tope)} más que el tope.`
                    : asignado === tope ? 'Repartiste todo el tope.' : `Te quedan $${fmt(tope - asignado)} sin asignar a ninguna etiqueta.`}
                </p>
              )}
            </section>
          )}

          {/* ===== Por etiqueta ===== */}
          <section className="pz-list" aria-label="Presupuesto por etiqueta">
            <div className="pz-list-head">
              <h3>Por etiqueta</h3>
              <span>Tocá el monto para cambiarlo</span>
            </div>
            {visibles.length === 0 ? (
              <p className="pz-empty">No tenés etiquetas visibles. Creá etiquetas desde la tabla de gastos.</p>
            ) : visibles.map((f) => (
              <div key={f.nombre} className={`pz-row is-${f.estado}`} style={{ '--et': f.color }}>
                <span className="pz-dot" aria-hidden="true" />
                <div className="pz-row-main">
                  <div className="pz-row-top">
                    <span className="pz-row-name">{f.nombre}</span>
                    <span className="pz-row-status">{f.estado === 'none' ? `Gastado $${fmt(f.gastado)}` : `$${fmt(f.gastado)} de $${fmt(f.monto)}`}</span>
                  </div>
                  <div className="pz-bar" aria-hidden="true">
                    <i style={{ width: `${f.estado === 'none' ? 0 : Math.min(100, f.pct)}%` }} />
                  </div>
                  <span className="pz-row-sub">{f.estado === 'none' ? 'Sin tope: poné un monto para controlarla' : `${f.pct}% · ${f.texto}`}</span>
                </div>
                <MontoInput value={f.monto} label={`Tope para ${f.nombre}`} onCommit={(n) => setEtiqueta(f.nombre, { monto: n, visible: true }, n > 0 ? `${f.nombre}: $${fmt(n)}` : `${f.nombre}: sin tope`)} />
                <button type="button" className="pz-icon-btn" onClick={() => setEtiqueta(f.nombre, { visible: false }, `${f.nombre} oculta`)}
                  aria-label={`Ocultar ${f.nombre}`} title="Ocultar de presupuestos">
                  <LuEyeOff size={16} />
                </button>
              </div>
            ))}
          </section>

          {ocultas.length > 0 && (
            <section className="pz-hidden">
              <button type="button" className="pz-hidden-toggle" aria-expanded={verOcultas} onClick={() => setVerOcultas((v) => !v)}>
                Etiquetas ocultas ({ocultas.length})
              </button>
              {verOcultas && (
                <div className="pz-hidden-chips">
                  {ocultas.map((f) => (
                    <button key={f.nombre} type="button" className="pz-hidden-chip" style={{ '--et': f.color }}
                      onClick={() => setEtiqueta(f.nombre, { visible: true }, `${f.nombre} visible`)} aria-label={`Mostrar ${f.nombre}`}>
                      <LuEye size={14} aria-hidden="true" />{f.nombre}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default PresupuestosModal;
