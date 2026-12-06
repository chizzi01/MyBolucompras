// src/components/viajes/ViajeGastoModal.jsx
// Alta y edición (prop `gasto`) de gasto de viaje. Datos alineados con mobile (viajeGastosService.agregarGasto):
// - pagado_por siempre es el usuario actual (RLS vg_insert exige pagado_por = auth.uid()).
// - modo_split: 'todos' | 'algunos' (incluye siempre al usuario) | 'solo' (solo yo).
// - moneda: 'ARS' | 'USD' (columna viaje_gastos.moneda).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LuX, LuReceipt, LuCalculator, LuUsers, LuUserPlus, LuUser, LuCalendar, LuTag, LuCheck, LuLock } from 'react-icons/lu';
import { useData } from '../../context/DataContext';
import { useCalculator } from '../Calculator';
import { parsePrecio, getCurrencySymbol } from '../../utils/formatters';

const MONEDAS = ['ARS', 'USD'];
const MODOS = [
  { key: 'todos', label: 'Entre todos', Icon: LuUsers },
  { key: 'algunos', label: 'Algunos', Icon: LuUserPlus },
  { key: 'solo', label: 'Solo yo', Icon: LuUser },
];
const COLORS = ['#0E7C86', '#2F6FDB', '#C2410C', '#BE185D', '#7C3AED', '#1F7A3D'];

const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return toISO(new Date(y, m - 1, d + n)); };
const money = (n) => new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n || 0);
const initial = (s) => (s || '?').trim().charAt(0).toUpperCase();
const firstName = (s) => (s || '').trim().split(/\s+/)[0];

// Hoy si cae dentro del viaje; si no, el borde más cercano. Sin fechas: hoy.
function defaultFecha(desde, hasta) {
  const hoy = toISO(new Date());
  if (desde && hoy < desde) return desde;
  if (hasta && hoy > hasta) return hasta;
  return hoy;
}

export default function ViajeGastoModal({ viaje, currentUserId, gasto = null, onClose, onSave }) {
  const editando = !!gasto;
  const { mydata } = useData();
  const calc = useCalculator();
  const participantes = viaje.participantes || [];
  const desde = viaje.fechaDesde ? String(viaje.fechaDesde).slice(0, 10) : '';
  const hasta = viaje.fechaHasta ? String(viaje.fechaHasta).slice(0, 10) : '';
  const etiquetas = mydata?.etiquetas || [];

  const [objeto, setObjeto] = useState(() => gasto?.objeto || '');
  const [precioTxt, setPrecioTxt] = useState(() => (gasto?.precio ? String(gasto.precio).replace('.', ',') : ''));
  const [moneda, setMoneda] = useState(() => (gasto ? (gasto.moneda === 'USD' ? 'USD' : 'ARS') : (mydata?.monedaPreferida === 'USD' ? 'USD' : 'ARS')));
  const [fecha, setFecha] = useState(() => (gasto?.fecha ? String(gasto.fecha).slice(0, 10) : defaultFecha(desde, hasta)));
  const [modoSplit, setModoSplit] = useState(() => (gasto?.modoSplit || (participantes.length > 1 ? 'todos' : 'solo')));
  const [algunos, setAlgunos] = useState(() => {
    if (gasto?.modoSplit !== 'algunos') return [currentUserId];
    const prev = (gasto.participantes || []).filter((id) => participantes.some((p) => p.userId === id));
    return prev.includes(currentUserId) ? prev : [currentUserId, ...prev];
  });
  const [etiqueta, setEtiqueta] = useState(() => gasto?.etiqueta || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const precioRef = useRef(null);

  const precio = parsePrecio(precioTxt);
  const sym = getCurrencySymbol(moneda);
  const ids = modoSplit === 'todos' ? participantes.map((p) => p.userId) : modoSplit === 'algunos' ? algunos : [currentUserId];
  const n = ids.length;
  const ppp = n > 0 ? precio / n : 0;
  const colorOf = (uid) => COLORS[Math.max(0, participantes.findIndex((p) => p.userId === uid)) % COLORS.length];

  const hoy = toISO(new Date());
  const inRange = (iso) => (!desde || iso >= desde) && (!hasta || iso <= hasta);
  const quickDates = useMemo(() => [['Hoy', hoy], ['Ayer', addDays(hoy, -1)]].filter(([, d]) => inRange(d)), [hoy, desde, hasta]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !calc.isOpen) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, calc.isOpen]);

  const toggleAlguno = (uid) => {
    if (uid === currentUserId) return;
    setAlgunos((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const abrirCalc = () => calc.open({
    label: 'Usar como monto',
    onUse: (v) => { setPrecioTxt(String(v).replace('.', ',')); setError(''); precioRef.current?.focus(); },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!(precio > 0)) { setError('Ingresá un monto mayor a 0'); precioRef.current?.focus(); return; }
    if (!objeto.trim()) { setError('Poné una descripción'); return; }
    // Al editar se respeta una fecha previa fuera de rango (p. ej. si cambiaron las fechas del viaje).
    if (fecha && !inRange(fecha) && !(editando && fecha === String(gasto.fecha || '').slice(0, 10))) { setError('La fecha está fuera del viaje'); return; }
    if (modoSplit === 'algunos' && algunos.length < 2) { setError('Elegí con quién dividirlo'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave(
        { objeto: objeto.trim(), precio: Math.round(precio * 100) / 100, fecha, moneda, etiqueta: etiqueta.trim() || null },
        { modoSplit, participanteIds: ids },
      );
    } catch {
      setError(editando ? 'No se pudieron guardar los cambios. Probá de nuevo.' : 'No se pudo agregar el gasto. Probá de nuevo.');
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="modal-card vd-gm" onSubmit={handleSubmit} role="dialog" aria-modal="true" aria-labelledby="vd-gm-title" noValidate>
        <header className="vd-gm-head">
          <span className="vd-gm-head-ic"><LuReceipt size={20} /></span>
          <div className="vd-gm-head-txt">
            <h2 id="vd-gm-title">{editando ? 'Editar gasto' : 'Nuevo gasto'}</h2>
            <span>{viaje.emoji} {viaje.titulo}</span>
          </div>
          <button type="button" className="vd-icon-btn" onClick={onClose} aria-label="Cerrar"><LuX size={18} /></button>
        </header>

        <div className="vd-gm-body">
          {/* Monto */}
          <section className="vd-gm-amount">
            <div className="vd-gm-cur" role="radiogroup" aria-label="Moneda">
              {MONEDAS.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={moneda === m} className={moneda === m ? 'is-on' : ''} onClick={() => setMoneda(m)}>{m}</button>
              ))}
            </div>
            <label className="vd-gm-amount-input">
              <span className="vd-gm-sym">{sym}</span>
              <input
                ref={precioRef}
                autoFocus
                inputMode="decimal"
                placeholder="0"
                aria-label="Monto total"
                value={precioTxt}
                onChange={(e) => { setPrecioTxt(e.target.value.replace(/[^\d.,]/g, '')); setError(''); }}
              />
              <button type="button" className="vd-gm-calc" onClick={abrirCalc} aria-label="Abrir calculadora" title="Calculadora"><LuCalculator size={18} /></button>
            </label>
            <div className="vd-gm-amount-sub">
              {precio > 0 && n > 1
                ? <><b>{sym}{money(ppp)}</b> c/u · {n} personas</>
                : modoSplit === 'solo' ? 'Gasto personal: no entra en el balance' : 'Lo pagaste vos'}
            </div>
          </section>

          {/* Descripción */}
          <div className="vd-gm-field">
            <label htmlFor="vd-gm-obj" className="vd-gm-label">Descripción</label>
            <input id="vd-gm-obj" className="vd-input" placeholder="Ej: Cena en la costanera" value={objeto} maxLength={80}
              onChange={(e) => { setObjeto(e.target.value); setError(''); }} />
          </div>

          {/* Fecha */}
          <div className="vd-gm-field">
            <label htmlFor="vd-gm-fecha" className="vd-gm-label"><LuCalendar size={13} /> Fecha</label>
            <div className="vd-gm-row">
              <input id="vd-gm-fecha" type="date" className="vd-input vd-gm-date" value={fecha} min={desde || undefined} max={hasta || undefined}
                onChange={(e) => setFecha(e.target.value)} />
              {quickDates.map(([label, d]) => (
                <button key={label} type="button" className={`vd-chip${fecha === d ? ' is-on' : ''}`} onClick={() => setFecha(d)}>{label}</button>
              ))}
            </div>
          </div>

          {/* División */}
          <div className="vd-gm-field">
            <span className="vd-gm-label">¿Cómo se divide?</span>
            <div className="vd-gm-modes" role="radiogroup" aria-label="División">
              {MODOS.map(({ key, label, Icon }) => (
                <button key={key} type="button" role="radio" aria-checked={modoSplit === key}
                  className={`vd-gm-mode${modoSplit === key ? ' is-on' : ''}`}
                  disabled={key !== 'solo' && participantes.length < 2}
                  onClick={() => { setModoSplit(key); setError(''); }}>
                  <Icon size={18} /><span>{label}</span>
                </button>
              ))}
            </div>
            {modoSplit !== 'solo' && (
              <div className="vd-gm-people">
                {participantes.map((p) => {
                  const me = p.userId === currentUserId;
                  const on = ids.includes(p.userId);
                  const editable = modoSplit === 'algunos' && !me;
                  return (
                    <button key={p.userId} type="button" className={`vd-gm-person${on ? ' is-on' : ''}`} style={{ '--c': colorOf(p.userId) }}
                      onClick={() => toggleAlguno(p.userId)} disabled={!editable} aria-pressed={on}
                      title={me ? 'Siempre participás de tus gastos' : undefined}>
                      <span className="vd-avatar" style={{ width: 26, height: 26, fontSize: 11, background: colorOf(p.userId) }}>{initial(p.nombre)}</span>
                      <span className="vd-gm-person-name">{me ? 'Vos' : firstName(p.nombre)}</span>
                      {on && precio > 0 && <span className="vd-gm-person-amt">{sym}{money(ppp)}</span>}
                      {modoSplit === 'algunos' && (me ? <LuLock size={12} className="vd-gm-person-ic" /> : on && <LuCheck size={13} className="vd-gm-person-ic" />)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Etiqueta */}
          <div className="vd-gm-field">
            <span className="vd-gm-label"><LuTag size={13} /> Etiqueta <em>opcional</em></span>
            {etiquetas.length > 0 ? (
              <div className="vd-gm-tags">
                {etiquetas.map((t) => (
                  <button key={t.nombre} type="button" className={`vd-chip${etiqueta === t.nombre ? ' is-on' : ''}`}
                    onClick={() => setEtiqueta((v) => (v === t.nombre ? '' : t.nombre))}>
                    <i style={{ background: t.color || 'var(--color-text-muted)' }} />{t.nombre}
                  </button>
                ))}
              </div>
            ) : (
              <input className="vd-input" placeholder="Ej: Comida" value={etiqueta} maxLength={30} onChange={(e) => setEtiqueta(e.target.value)} />
            )}
          </div>

          {error && <div className="vd-gm-error" role="alert">{error}</div>}
        </div>

        <footer className="vd-gm-foot">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" className="vd-btn-primary" disabled={saving}>
            {editando
              ? (saving ? 'Guardando…' : 'Guardar cambios')
              : (saving ? 'Agregando…' : precio > 0 ? `Agregar ${sym}${money(precio)}` : 'Agregar gasto')}
          </button>
        </footer>
      </form>
    </div>
  );
}
