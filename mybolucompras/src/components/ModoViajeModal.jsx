import React, { useState } from 'react';
import { IoAirplane } from 'react-icons/io5';
import '../styles/modal.css';
import '../styles/viajes.css';
import '../styles/modo-viaje.css';

const TAKEOFF_MS = 420;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function ModoViajeModal({ viaje, onConfirm }) {
  const [activar, setActivar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [takeoff, setTakeoff] = useState(false);
  const [burst, setBurst] = useState(0); // cambia la key del anillo para relanzar la animación

  if (!viaje) return null;

  const toggle = () => {
    if (loading) return;
    if (!activar) setBurst(b => b + 1);
    setActivar(v => !v);
  };

  const handleConfirmar = async () => {
    setLoading(true);
    try {
      if (activar && !reducedMotion()) {
        // Despegue: el avión sale del cuadro antes de cerrar y navegar.
        setTakeoff(true);
        await new Promise(r => setTimeout(r, TAKEOFF_MS));
      }
      await onConfirm(activar);
    } finally {
      setLoading(false);
      setTakeoff(false);
      setActivar(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className={`modal-card mv-card${takeoff ? ' mv-takeoff' : ''}`} role="dialog" aria-modal="true" aria-labelledby="mv-title">
        <div className="mv-hero" aria-hidden="true">
          <div className="mv-sun" />
          <div className="mv-cloud mv-cloud-1" />
          <div className="mv-cloud mv-cloud-2" />
          <div className="mv-cloud mv-cloud-3" />
          <div className="mv-plane-wrap">
            <div className="mv-plane">
              <span className="mv-contrail" />
              <IoAirplane size={38} />
            </div>
          </div>
        </div>

        <div className="mv-body">
          <div id="mv-title" className="modal-title mv-in" style={{ '--i': 0, marginBottom: 'var(--space-2)' }}>¿Activar Modo Viaje?</div>
          <p className="mv-msg mv-in" style={{ '--i': 1 }}>
            {viaje.emoji} {viaje.titulo} ya empezó. Con Modo Viaje activado, la app te va a llevar directo a
            este viaje cada vez que la abras.
          </p>
          <div className={`mv-row mv-in${activar ? ' on' : ''}`} style={{ '--i': 2 }}>
            <span>
              <span className="mv-row-label">Activar Modo Viaje</span>
              <span className="mv-sub" aria-live="polite">
                <span className="mv-sub-off">Desactivado</span>
                <span className="mv-sub-on">Se abre directo en el viaje</span>
              </span>
            </span>
            <div
              className={`mv-switch${activar ? ' on' : ''}`}
              role="switch"
              aria-checked={activar}
              aria-label="Activar Modo Viaje"
              tabIndex={0}
              onClick={toggle}
              onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } }}
            >
              <span className="mv-switch-track" />
              {burst > 0 && activar && <span key={burst} className="mv-ring" />}
              <span className="mv-switch-thumb"><IoAirplane size={13} /></span>
            </div>
          </div>
          <button className="viajes-btn-primary mv-btn mv-in" style={{ '--i': 3 }} onClick={handleConfirmar} disabled={loading}>
            {loading ? (takeoff ? 'Despegando…' : 'Guardando…') : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}
