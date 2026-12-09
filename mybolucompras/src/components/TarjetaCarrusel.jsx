import React from 'react';
import { LuChevronLeft, LuChevronRight, LuNfc } from 'react-icons/lu';
import { cicloTarjeta, urgenciaVenc } from '../utils/cicloTarjeta';
import { estadoVenc, useVencEstados } from '../utils/vencimientoEstado';
import '../styles/tarjetas-carrusel.css';

// Degradés por color de tarjeta (board V2). `acc` = acento (resplandor, selección), `fg` = texto sobre el degradé.
export const COLORES = {
  lima: { bg: 'linear-gradient(135deg,#C4FFA0 0%,#92FF5F 50%,#6FE23F 100%)', fg: '#0F3B27', pan: 'rgba(15,59,39,.14)', acc: '#92FF5F' },
  hielo: { bg: 'linear-gradient(135deg,#E6FBFA 0%,#BFF2F0 50%,#8FDCD8 100%)', fg: '#0F3B27', pan: 'rgba(15,59,39,.12)', acc: '#BFF2F0' },
  naranja: { bg: 'linear-gradient(135deg,#FF9A6B 0%,#FF7036 50%,#E5531C 100%)', fg: '#0F3B27', pan: 'rgba(15,59,39,.16)', acc: '#FF7036' },
  green: { bg: 'linear-gradient(135deg,#1F6A46 0%,#0F3B27 55%,#0A2A1B 100%)', fg: '#F7F9F7', pan: 'rgba(255,255,255,.09)', acc: '#92FF5F' },
};
export const colorDe = (t) => COLORES[t.color] || COLORES.lima;

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fechaCorta = (d) => `${d.getDate()} ${MES[d.getMonth()]}`;
export const enDias = (n) => (n === 0 ? 'hoy' : `en ${n} ${n === 1 ? 'día' : 'días'}`);

function Red({ red }) {
  if (red === 'visa') return <span className="tcr-visa">VISA</span>;
  if (red === 'amex') return <span className="tcr-visa">AMEX</span>;
  return <span className="tcr-mc" aria-hidden="true"><i /><i /></span>;
}

// tarjetas: [{id,banco,red,ultimos4,color,cierreDia,vencDias}]. `valores` = {[id]:{cierreDia,vencDias}} borradores
// (datos en vivo mientras se edita); `sucias` = Set de ids con cambios sin guardar.
export default function TarjetaCarrusel({ tarjetas, sel, onSelect, valores = {}, sucias }) {
  useVencEstados();
  const n = tarjetas.length;
  const ir = (i) => onSelect(Math.max(0, Math.min(n - 1, i)));
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); ir(sel - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); ir(sel + 1); }
  };
  const multi = n > 1;

  return (
    <div className="tcr" onKeyDown={onKey}>
      {multi && (
        <div className="tcr-nav">
          <button type="button" className="tcr-nb" onClick={() => ir(sel - 1)} disabled={sel === 0} aria-label="Tarjeta anterior"><LuChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" className="tcr-nb" onClick={() => ir(sel + 1)} disabled={sel === n - 1} aria-label="Tarjeta siguiente"><LuChevronRight size={18} aria-hidden="true" /></button>
        </div>
      )}
      <div className="tcr-stage">
        {tarjetas.map((t, i) => (
          <span key={`g${t.id}`} className="tcr-glow" aria-hidden="true"
            style={{ background: `radial-gradient(closest-side, ${colorDe(t).acc}33, transparent)`, opacity: i === sel ? 1 : 0 }} />
        ))}
        <div className="tcr-persp">
          {tarjetas.map((t, i) => {
            const o = i - sel, a = Math.abs(o), c = colorDe(t);
            const v = valores[t.id] || t;
            const ciclo = cicloTarjeta(v, new Date());
            const urg = urgenciaVenc(ciclo.diasAlProximoVenc, estadoVenc(t.id, ciclo.proximoVencimiento) === 'pagado');
            const activa = a === 0;
            return (
              <div key={t.id} className={`tcr-card${activa ? ' on' : ''}`} role="button" tabIndex={0}
                aria-label={`${t.banco} terminada en ${t.ultimos4}`} aria-current={activa ? 'true' : undefined}
                onClick={() => onSelect(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); } }}
                style={{
                  background: c.bg, color: c.fg,
                  transform: `translateX(${o * 150}px) translateZ(${-a * 90}px) rotateY(${-o * 36}deg) scale(${activa ? 1 : 0.88})`,
                  opacity: a > 2 ? 0 : activa ? 1 : a === 1 ? 0.72 : 0.4,
                  zIndex: 10 - a, pointerEvents: a > 2 ? 'none' : 'auto',
                  boxShadow: activa ? `0 30px 50px -18px ${c.acc}73` : '0 14px 24px -14px rgba(0,0,0,.5)',
                }}>
                <span className="tcr-top" aria-hidden="true" />
                <span className="tcr-ring" aria-hidden="true" />
                <span className="tcr-shine" aria-hidden="true" />
                <div className="tcr-body">
                  <div className="tcr-row">
                    <span className="tcr-banco">{t.banco}</span>
                    <span className="tcr-row">
                      {sucias?.has(t.id) && activa && <span className="tcr-edit" style={{ background: c.fg, color: c.acc }}>EDITANDO</span>}
                      <LuNfc size={22} aria-hidden="true" />
                    </span>
                  </div>
                  <div className="tcr-row tcr-chiprow">
                    <span className="tcr-chip" aria-hidden="true" />
                    <span className="tcr-num">•••• {t.ultimos4}</span>
                  </div>
                  <div className="tcr-foot">
                    <div className="tcr-glass" style={{ background: c.pan }}>
                      <div><span className="tcr-lbl">CIERRE</span><span className="tcr-val">{fechaCorta(ciclo.proximoCierre)}</span></div>
                      <span className="tcr-sep" aria-hidden="true" />
                      <div><span className="tcr-lbl">VENCE</span><span className="tcr-val">{fechaCorta(ciclo.proximoVencimiento)}</span></div>
                      <span className="tcr-dias">
                        {ciclo.diasAlCierre === 0 ? 'Cierra hoy' : `Cierra ${enDias(ciclo.diasAlCierre)}`}
                        <span className="tcr-venc" style={{ background: urg.bg, color: urg.fg }}>{urg.texto}</span>
                      </span>
                    </div>
                    <Red red={t.red} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {multi && (
        <div className="tcr-dots">
          {tarjetas.map((t, i) => (
            <button key={t.id} type="button" className={`tcr-dot${i === sel ? ' on' : ''}`} onClick={() => onSelect(i)}
              aria-label={`Elegir ${t.banco} terminada en ${t.ultimos4}`} aria-current={i === sel ? 'true' : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
