import React, { useEffect, useRef, useState } from 'react';
import { LuCalculator, LuCheck, LuMinus, LuPlus } from 'react-icons/lu';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { validarFechasTarjeta } from '../utils/cuotas';
import { useToast } from './Toast';
import { colorDe, enDias, fechaCorta } from './TarjetaCarrusel';
import '../styles/cierre-editor.css';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);

// Stats (próximo cierre, vencimiento, ciclo %) + línea de tiempo del ciclo. value = {cierreDia, vencDias}.
export function CicloResumen({ value }) {
  const c = cicloTarjeta(value, new Date());
  const tot = c.duracion + value.vencDias;
  const el = c.duracion - c.diasAlCierre;
  const tHoy = Math.max(0, Math.min(100, (el / tot) * 100));
  const tCierre = (c.duracion / tot) * 100;
  return (
    <>
      <div className="cie-stats">
        <div className="cie-stat"><div className="cie-stat-l">Próximo cierre</div><div className="cie-stat-v">{fechaCorta(c.proximoCierre)}</div><div className="cie-stat-s cie-cierre">{enDias(c.diasAlCierre)}</div></div>
        <div className="cie-stat"><div className="cie-stat-l">Vencimiento</div><div className="cie-stat-v">{fechaCorta(c.vencimiento)}</div><div className="cie-stat-s cie-vence">{enDias(c.diasAlVencimiento)}</div></div>
        <div className="cie-stat"><div className="cie-stat-l">Ciclo actual</div><div className="cie-stat-v">{c.pct}%</div><div className="cie-stat-s">{c.duracion} días de ciclo</div></div>
      </div>
      <div className="cie-tl" role="img" aria-label={`Último cierre ${fechaCorta(c.ultimoCierre)}, hoy, cierre ${fechaCorta(c.proximoCierre)}, vence ${fechaCorta(c.vencimiento)}`}>
        <div className="cie-tl-track" />
        <div className="cie-tl-fill" style={{ width: `${tHoy}%` }} />
        <span className="cie-tl-dot" style={{ left: `calc(${tHoy}% - 9px)` }} />
        <span className="cie-tl-hoy" style={{ left: `${tHoy}%` }}>HOY</span>
        <span className="cie-tl-mark cie-m-cierre" style={{ left: `calc(${tCierre}% - 2px)` }} />
        <span className="cie-tl-mark cie-m-vence" style={{ right: -2 }} />
        <span className="cie-tl-lbl" style={{ left: 0 }}>Último cierre<br /><b>{fechaCorta(c.ultimoCierre)}</b></span>
        <span className="cie-tl-lbl cie-cierre" style={{ left: `${tCierre}%`, transform: 'translateX(-50%)', textAlign: 'center' }}>Cierre<br /><b>{fechaCorta(c.proximoCierre)}</b></span>
        <span className="cie-tl-lbl cie-vence" style={{ right: 0, textAlign: 'right' }}>Vence<br /><b>{fechaCorta(c.vencimiento)}</b></span>
      </div>
    </>
  );
}

// Fechas exactas del ciclo (para corregir un ciclo ya cerrado o fechas que no siguen la regla "día + N días").
function FechasExactas({ tarjeta, onSaveFechas }) {
  const toast = useToast();
  const base = tarjeta.fechas;
  const [f, setF] = useState(base);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setF(base); }, [tarjeta.id, base.cierre, base.vencimiento, base.cierreAnterior, base.vencimientoAnterior]); // eslint-disable-line react-hooks/exhaustive-deps
  const completo = f.cierre && f.vencimiento && f.cierreAnterior && f.vencimientoAnterior;
  const error = completo ? validarFechasTarjeta(f) : 'Completá las cuatro fechas.';
  const dirty = Object.keys(base).some((k) => base[k] !== f[k]);
  const guardar = async () => {
    setSaving(true);
    try { await onSaveFechas(f); toast?.('Fechas guardadas', 'success'); }
    catch { toast?.('No se pudieron guardar las fechas. Se revirtieron los cambios.', 'error'); }
    finally { setSaving(false); }
  };
  const campo = (k, label) => (
    <label className="cie-fecha"><span>{label}</span>
      <input type="date" value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );
  return (
    <details className="cie-exact">
      <summary>Fechas exactas del ciclo</summary>
      <p className="cie-exact-d">Para corregir el ciclo que ya cerró o cuando tu banco no usa siempre el mismo día.</p>
      <div className="cie-exact-grid">
        {campo('cierreAnterior', 'Último cierre')}{campo('vencimientoAnterior', 'Su vencimiento')}
        {campo('cierre', 'Próximo cierre')}{campo('vencimiento', 'Su vencimiento')}
      </div>
      {dirty && error && <p className="cie-err" role="alert">{error}</p>}
      <button type="button" className="cie-link" onClick={guardar} disabled={!dirty || !!error || saving}>{saving ? 'Guardando...' : 'Guardar fechas'}</button>
    </details>
  );
}

// Editor controlado: value/onChange son el borrador; onSave/onCopyAll devuelven promesas (optimista en el hook).
// otrasDistintas: alguna otra tarjeta tiene fechas distintas (pide confirmación antes de copiar).
export default function CierreEditor({ tarjeta, value, onChange, dirty, onReset, onSave, onCopyAll, otrasDistintas, onSaveFechas }) {
  const toast = useToast();
  const [ok, setOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fallo, setFallo] = useState(null); // 'save' | 'copy'
  const [confirmar, setConfirmar] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { setOk(false); setFallo(null); setConfirmar(false); }, [tarjeta.id]);

  const c = cicloTarjeta(value, new Date());
  const acc = colorDe(tarjeta).acc;
  const set = (patch) => { setOk(false); setFallo(null); onChange({ ...value, ...patch }); };
  const sig = c.vencimiento2;

  const correr = async (tipo, fn) => {
    setSaving(true); setFallo(null);
    try {
      await fn();
      setOk(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setOk(false), 2200);
    } catch {
      setFallo(tipo);
      toast?.(`No se pudo guardar el cierre de ${tarjeta.banco}. Se revirtieron los cambios.`, 'error');
    } finally { setSaving(false); }
  };
  const guardar = () => correr('save', () => onSave(value));
  const copiar = () => { setConfirmar(false); correr('copy', () => onCopyAll(value)); };
  const reintentar = () => (fallo === 'copy' ? copiar() : guardar());

  const label = ok ? 'Guardado' : dirty ? `Guardar cierre de ${tarjeta.banco}` : 'Sin cambios';
  const puedeGuardar = dirty && !c.error && !saving;

  return (
    <div className="cie">
      <div className="cie-head">
        <span className="cie-title">Cierre de {tarjeta.banco}</span>
        {dirty && <button type="button" className="cie-ghost" onClick={onReset}>Deshacer</button>}
      </div>

      <div>
        <div className="cie-lbl">Día de cierre · se repite cada mes</div>
        <div className="cie-days" role="group" aria-label="Día del mes del cierre">
          {DIAS.map((d) => {
            const on = d === value.cierreDia;
            return (
              <button key={d} type="button" className="cie-day" aria-pressed={on} aria-label={`Día ${d}`} onClick={() => set({ cierreDia: d })}
                style={on ? { background: acc, borderColor: acc, color: '#0F3B27', fontWeight: 800 } : undefined}>{d}</button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="cie-lbl">Vencimiento</div>
        <div className="cie-step">
          <button type="button" className="cie-nb" aria-label="Menos días" disabled={value.vencDias <= 1} onClick={() => set({ vencDias: value.vencDias - 1 })}><LuMinus size={18} aria-hidden="true" /></button>
          <div className="cie-step-v" aria-live="polite">{value.vencDias}<span>días después</span></div>
          <button type="button" className="cie-nb" aria-label="Más días" disabled={value.vencDias >= 25} onClick={() => set({ vencDias: value.vencDias + 1 })}><LuPlus size={18} aria-hidden="true" /></button>
        </div>
        <div className="cie-pre">
          {[5, 10, 15, 20].map((n) => {
            const on = value.vencDias === n;
            return (
              <button key={n} type="button" className="cie-day cie-pill" aria-pressed={on} onClick={() => set({ vencDias: n })}
                style={on ? { background: acc, borderColor: acc, color: '#0F3B27', fontWeight: 800 } : undefined}>{n} días</button>
            );
          })}
        </div>
      </div>

      {onSaveFechas && tarjeta.fechas && <FechasExactas tarjeta={tarjeta} onSaveFechas={onSaveFechas} />}

      {c.error && <p className="cie-err" role="alert">{c.error}</p>}

      <div className="cie-calc">
        <span className="cie-calc-ic" aria-hidden="true"><LuCalculator size={18} /></span>
        <div className="cie-calc-t">
          <b>Así se calculan tus cuotas</b>
          <span>Las compras hasta el {fechaCorta(c.proximoCierre)} entran en el resumen que vence el {fechaCorta(c.vencimiento)}.</span>
          <span>Desde el {fechaCorta(c.inicioSegundoCiclo)} pasan al resumen de {MESES[sig.getMonth()]}, que vence el {fechaCorta(sig)}.</span>
        </div>
      </div>

      {fallo && (
        <p className="cie-err" role="alert">
          No se pudo guardar. <button type="button" className="cie-link" onClick={reintentar}>Reintentar</button>
        </p>
      )}

      <div className="cie-actions">
        <button type="button" className={`cie-save${dirty || ok ? ' on' : ''}${ok ? ' done' : ''}`} onClick={guardar}
          disabled={!puedeGuardar} aria-live="polite">
          {ok && <LuCheck size={20} aria-hidden="true" className="cie-pop" />}{saving ? 'Guardando...' : label}
        </button>
        {confirmar ? (
          <div className="cie-confirm" role="alertdialog" aria-label="Confirmar">
            <span>Otras tarjetas tienen fechas distintas y se van a reemplazar.</span>
            <button type="button" className="cie-link" onClick={copiar}>Confirmar</button>
            <button type="button" className="cie-link cie-muted" onClick={() => setConfirmar(false)}>Cancelar</button>
          </div>
        ) : (
          <button type="button" className="cie-link cie-all" disabled={saving || !!c.error}
            onClick={() => (otrasDistintas ? setConfirmar(true) : copiar())}>Usar estas fechas en todas las tarjetas</button>
        )}
      </div>
    </div>
  );
}
