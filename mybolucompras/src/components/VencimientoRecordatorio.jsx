import React, { useEffect, useRef, useState } from 'react';
import { LuCreditCard, LuX } from 'react-icons/lu';
import { useTarjetas } from '../hooks/useTarjetas';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { estadoVenc } from '../utils/vencimientoEstado';
import { useToast } from './Toast';
import '../styles/modal.css';

// "Recordar más tarde": solo por esta sesión; la próxima vez que se abra la app vuelve a aparecer.
const pospuestas = new Set();
const fechaLarga = d => d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });

// Al entrar, el día que vence el resumen de una tarjeta, pregunta qué hacer (una tarjeta por vez).
export default function VencimientoRecordatorio() {
  const { tarjetas, marcarAvisoVenc } = useTarjetas();
  const addToast = useToast();
  const [cola, setCola] = useState([]);
  const dialogRef = useRef(null);
  const firma = tarjetas.map(t => `${t.id}:${t.cierreDia}:${t.vencDias}:${t.vencAvisoEstado}:${t.vencAvisoFecha}`).join('|');

  useEffect(() => {
    const hoy = new Date();
    setCola(tarjetas
      .map(t => { const c = cicloTarjeta(t, hoy); return { t, venc: c.proximoVencimiento, dias: c.diasAlProximoVenc }; })
      .filter(x => x.dias === 0 && !pospuestas.has(x.t.id) && !estadoVenc(x.t, x.venc)));
  }, [firma]); // eslint-disable-line react-hooks/exhaustive-deps

  const actual = cola[0];

  const resolver = (accion) => {
    if (!actual) return;
    if (accion === 'despues') { pospuestas.add(actual.t.id); setCola(c => c.slice(1)); return; }
    // Optimista: la tarjeta sale de la cola al actualizarse el cache; si falla, vuelve a aparecer.
    marcarAvisoVenc(actual.t.id, actual.venc, accion)
      .catch(() => addToast('No se pudo guardar. Probá de nuevo.', 'error'));
  };

  const resolverRef = useRef(resolver);
  resolverRef.current = resolver;
  const actualId = actual?.t.id;
  useEffect(() => {
    if (!actualId) return undefined;
    dialogRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') resolverRef.current('despues'); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [actualId]);

  if (!actual) return null;
  const { t, venc } = actual;

  return (
    <div className="cierre-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) resolver('despues'); }}>
      <div ref={dialogRef} className="cierre-modal-card venc-rec" role="alertdialog" aria-modal="true"
        aria-labelledby="venc-rec-title" aria-describedby="venc-rec-msg" tabIndex={-1}>
        <button type="button" className="cierre-modal-close" onClick={() => resolver('despues')} aria-label="Recordar más tarde">
          <LuX size={18} />
        </button>
        <div className="cierre-modal-icon venc-rec-icon"><LuCreditCard size={30} aria-hidden="true" /></div>
        <h2 id="venc-rec-title" className="cierre-modal-title">Hoy vence tu tarjeta</h2>
        <p id="venc-rec-msg" className="cierre-modal-message">
          Vence el resumen de <b>{t.banco}</b> terminada en <b>{t.ultimos4}</b> ({fechaLarga(venc)}). No te olvides de pagarlo.
          {cola.length > 1 && <span className="venc-rec-count">1 de {cola.length} tarjetas que vencen hoy</span>}
        </p>
        <div className="venc-rec-actions">
          <button type="button" className="cierre-modal-btn-primary" onClick={() => resolver('pagado')}>Ya pagué</button>
          <button type="button" className="cierre-modal-btn-cancel" onClick={() => resolver('despues')}>Recordar más tarde</button>
          <button type="button" className="venc-rec-link" onClick={() => resolver('omitido')}>No volver a recordar</button>
        </div>
      </div>
    </div>
  );
}
