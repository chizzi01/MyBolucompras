import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LuX, LuDelete, LuCopy, LuCheck, LuHistory, LuGripHorizontal, LuCornerDownLeft } from 'react-icons/lu';
import { tryEvaluate, formatNum } from '../utils/calc';
import '../styles/calculator.css';

/* ==================== Contexto global ====================
   open({ onUse, label }) abre el panel; onUse(n) recibe el resultado al tocar "Usar". */
const CalcContext = createContext({ open: () => {}, close: () => {}, isOpen: false });
export const useCalculator = () => useContext(CalcContext);

export function CalculatorProvider({ children }) {
  const [state, setState] = useState(null); // { onUse, label } | null
  const open = useCallback((opts = {}) => setState({ onUse: opts.onUse || null, label: opts.label || '' }), []);
  const close = useCallback(() => setState(null), []);
  const toggle = useCallback((opts) => setState((s) => (s ? null : { onUse: opts?.onUse || null, label: opts?.label || '' })), []);
  const isOpen = !!state;
  const value = useMemo(() => ({ open, close, toggle, isOpen }), [open, close, toggle, isOpen]);
  return (
    <CalcContext.Provider value={value}>
      {children}
      {state && <CalculatorPanel onUse={state.onUse} useLabel={state.label} onClose={close} />}
    </CalcContext.Provider>
  );
}

/* ==================== Panel ==================== */
const KEYS = [
  ['C', 'ac'], ['( )', 'par'], ['%', 'op'], ['÷', 'op'],
  ['7'], ['8'], ['9'], ['×', 'op'],
  ['4'], ['5'], ['6'], ['−', 'op'],
  ['1'], ['2'], ['3'], ['+', 'op'],
  ['±', 'neg'], ['0'], [',', 'dot'], ['=', 'eq'],
];
const OPS = ['+', '−', '×', '÷'];
const HIST_KEY = 'bb_calc_hist';
const loadHist = () => { try { return JSON.parse(localStorage.getItem(HIST_KEY)) || []; } catch { return []; } };

function CalculatorPanel({ onUse, useLabel, onClose }) {
  const [expr, setExpr] = useState('');
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [hist, setHist] = useState(loadHist);
  const [showHist, setShowHist] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shake, setShake] = useState(0);
  const [pos, setPos] = useState(null); // {x,y} tras arrastrar
  const panelRef = useRef(null);
  const drag = useRef(null);

  const preview = tryEvaluate(expr);
  const hasOp = /[+−×÷%(]/.test(expr.replace(/^−/, ''));
  const value = preview ?? (expr === '' ? 0 : null);

  const saveHist = (h) => { setHist(h); try { localStorage.setItem(HIST_KEY, JSON.stringify(h)); } catch { /* sin storage */ } };

  const press = useCallback((k, kind) => {
    setCopied(false);
    const e = expr;
    const next = (() => {
      const last = e.slice(-1);
      if (kind === 'ac') return '';
      if (kind === 'eq') {
        const r = tryEvaluate(e);
        if (r === null) { setShake((s) => s + 1); return e; }
        if (hasOpIn(e)) saveHist([{ e, r }, ...loadHist().filter((x) => x.e !== e)].slice(0, 12));
        setJustEvaluated(true);
        return formatRaw(r);
      }
      const fresh = justEvaluated;
      setJustEvaluated(false);
      if (kind === 'op') {
        if (e === '' && k !== '−') return e;
        if (OPS.includes(last) || last === ',') return e.slice(0, -1) + k;
        if (k === '%' && (last === '%' || last === '(')) return e;
        return e + k;
      }
      if (kind === 'neg') {
        const m = e.match(/(.*?)(−?)([\d,]+%?)$/);
        if (!m) return e === '' ? '−' : e;
        const before = m[1];
        const isUnary = m[2] === '−' && (before === '' || /[+−×÷(]$/.test(before));
        return isUnary ? before + m[3] : m[2] ? e : before + '−' + m[3];
      }
      if (kind === 'par') {
        const open = (e.match(/\(/g) || []).length - (e.match(/\)/g) || []).length;
        if (open > 0 && /[\d%)]$/.test(e)) return e + ')';
        return e + (/[\d%)]$/.test(e) ? '×(' : '(');
      }
      if (kind === 'dot') {
        if (fresh) return '0,';
        const num = e.split(/[+−×÷()%]/).pop();
        if (num.includes(',')) return e;
        return e + (num === '' ? '0,' : ',');
      }
      // dígito
      if (fresh) return k;
      if (last === ')' || last === '%') return e + '×' + k;
      const num = e.split(/[+−×÷()%]/).pop();
      if (num === '0') return e.slice(0, -1) + k;
      return e + k;
    })();
    setExpr(next);
  }, [expr, justEvaluated]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = useCallback(() => { setJustEvaluated(false); setExpr((e) => e.slice(0, -1)); }, []);

  const usar = () => {
    if (value === null || !onUse) return;
    onUse(Math.round(value * 100) / 100);
    onClose();
  };
  const copiar = async () => {
    if (value === null) return;
    try { await navigator.clipboard.writeText(String(value).replace('.', ',')); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* sin clipboard */ }
  };

  // Teclado físico
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      // Fuera del panel: no robar teclas a campos, botones ni otros diálogos con foco.
      const t = ev.target;
      if (!panelRef.current?.contains(t) && t?.closest?.('input, textarea, select, button, [contenteditable="true"], [role="dialog"], [role="listbox"], [role="combobox"]')) return;
      const k = ev.key;
      let handled = true;
      if (/^\d$/.test(k)) press(k);
      else if (k === '+') press('+', 'op');
      else if (k === '-') press('−', 'op');
      else if (k === '*' || k === 'x') press('×', 'op');
      else if (k === '/') press('÷', 'op');
      else if (k === '%') press('%', 'op');
      else if (k === ',' || k === '.') press(',', 'dot');
      else if (k === '(' || k === ')') setExpr((e) => e + k);
      else if (k === 'Enter' || k === '=') { if (k === 'Enter' && ev.shiftKey && onUse) usar(); else press('=', 'eq'); }
      else if (k === 'Backspace') back();
      else if (k === 'Escape') onClose();
      else if (k === 'Delete') press('C', 'ac');
      else handled = false;
      if (handled) { ev.preventDefault(); ev.stopPropagation(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }); // re-suscribe con closures frescas

  // Arrastre desde la cabecera
  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    const r = panelRef.current.getBoundingClientRect();
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const { dx, dy, w, h } = drag.current;
    setPos({
      x: Math.min(window.innerWidth - w - 8, Math.max(8, e.clientX - dx)),
      y: Math.min(window.innerHeight - h - 8, Math.max(8, e.clientY - dy)),
    });
  };
  const onPointerUp = () => { drag.current = null; };

  const display = expr === '' ? '0' : expr;
  const size = display.length > 16 ? 'is-xs' : display.length > 11 ? 'is-sm' : '';

  return (
    <div
      ref={panelRef}
      className="calc-panel"
      role="dialog"
      aria-label="Calculadora"
      style={pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined}
    >
      <div className="calc-head" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
        <LuGripHorizontal size={16} className="calc-grip" aria-hidden="true" />
        <span className="calc-title">Calculadora</span>
        <button type="button" className={`calc-icon${showHist ? ' is-on' : ''}`} onClick={() => setShowHist((v) => !v)} aria-label="Historial" aria-pressed={showHist}>
          <LuHistory size={16} />
        </button>
        <button type="button" className="calc-icon" onClick={onClose} aria-label="Cerrar calculadora"><LuX size={17} /></button>
      </div>

      <div className="calc-screen" aria-live="polite">
        <div key={shake} className={`calc-expr ${size}${shake ? ' is-shake' : ''}`}>{display}</div>
        <div className="calc-preview">
          {hasOp && preview !== null && !justEvaluated ? <>= {formatNum(preview)}</> : ' '}
        </div>
        <div className="calc-screen-actions">
          <button type="button" className="calc-chip" onClick={copiar} disabled={value === null}>
            {copied ? <><LuCheck size={13} /> Copiado</> : <><LuCopy size={13} /> Copiar</>}
          </button>
          <button type="button" className="calc-chip" onClick={back} aria-label="Borrar último"><LuDelete size={14} /></button>
        </div>
      </div>

      {showHist ? (
        <div className="calc-hist">
          {hist.length === 0 ? <p className="calc-hist-empty">Todavía no hiciste cuentas.</p> : (
            <>
              <ul>
                {hist.map((h, i) => (
                  <li key={`${h.e}-${i}`}>
                    <button type="button" onClick={() => { setExpr(formatRaw(h.r)); setJustEvaluated(true); setShowHist(false); }}>
                      <span>{h.e}</span><b>{formatNum(h.r)}</b>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="calc-hist-clear" onClick={() => saveHist([])}>Borrar historial</button>
            </>
          )}
        </div>
      ) : (
        <div className="calc-keys">
          {KEYS.map(([k, kind]) => (
            <button
              key={k}
              type="button"
              className={`calc-key${kind ? ` k-${kind}` : ''}`}
              onClick={() => press(k === '( )' ? '' : k, kind)}
              aria-label={k === '( )' ? 'Paréntesis' : k === '±' ? 'Cambiar signo' : k === 'C' ? 'Borrar todo' : k}
            >
              {k}
            </button>
          ))}
        </div>
      )}

      {onUse && (
        <button type="button" className="calc-use" onClick={usar} disabled={value === null || value <= 0}>
          <LuCornerDownLeft size={16} />
          {useLabel || 'Usar como precio'}{value !== null && value > 0 ? ` · $${formatNum(Math.round(value * 100) / 100)}` : ''}
        </button>
      )}
    </div>
  );
}

function hasOpIn(e) { return /[+−×÷%(]/.test(e.replace(/^−/, '')); }
// Número → texto de la expresión (coma decimal, menos tipográfico).
function formatRaw(n) { return String(n).replace('-', '−').replace('.', ','); }
