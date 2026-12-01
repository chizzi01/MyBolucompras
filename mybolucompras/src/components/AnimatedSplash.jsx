import React, { useEffect, useRef, useState } from 'react';
import logo from '../assets/logo-splash.png';
import '../styles/splash.css';

// Port web del AnimatedSplash de mobile (mismo logo, tiempos y orden).
// still=true → estado final sin animar (p. ej. cargas posteriores al arranque).
// leave=true → tras MIN_MS desde el montaje, fade de salida y onDone.
const MIN_MS = 2200;
const LOGO = 220;
const K = LOGO / 1254; // px de pantalla por px del PNG
const WORD = 'BudgetBuddy'.split('');
// Barras del logo en coords del PNG — el PNG las trae, se tapan y se redibujan.
const BARS = [
  { x: 652, top: 716, h: 72 },
  { x: 724, top: 675, h: 113 },
  { x: 796, top: 625, h: 163 },
];
const BAR_W = 54;
const COVER = { x: 650, y: 620, w: 206, h: 174 };

export default function AnimatedSplash({ still = false, leave = false, onDone }) {
  const mounted = useRef(Date.now()).current;
  const [out, setOut] = useState(false);

  useEffect(() => {
    if (!leave) return undefined;
    const id = setTimeout(() => setOut(true), Math.max(0, MIN_MS - (Date.now() - mounted)));
    return () => clearTimeout(id);
  }, [leave, mounted]);

  return (
    <div
      className={`bb-splash${still ? ' is-still' : ''}${out ? ' is-out' : ''}`}
      onTransitionEnd={(e) => { if (out && e.target === e.currentTarget) onDone?.(); }}
      role="status"
      aria-label="Cargando BudgetBuddy"
    >
      <div className="bb-splash-center">
        <div className="bb-splash-halo" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="bb-splash-ring" style={{ animationDelay: `${i * 350}ms` }} />
        ))}
        <div className="bb-splash-logo" style={{ width: LOGO, height: LOGO }}>
          <img src={logo} alt="" width={LOGO} height={LOGO} draggable="false" />
          <div
            className="bb-splash-cover"
            style={{ left: COVER.x * K, top: COVER.y * K, width: COVER.w * K, height: COVER.h * K }}
          />
          {BARS.map((b, i) => (
            <div
              key={i}
              className="bb-splash-bar"
              style={{
                left: b.x * K, top: b.top * K, width: BAR_W * K, height: b.h * K,
                borderRadius: 18 * K * 1.5, animationDelay: `${500 + i * 120}ms`,
              }}
            />
          ))}
        </div>
        <div className="bb-splash-word" aria-hidden="true">
          {WORD.map((c, i) => (
            <span key={i} style={{ animationDelay: `${900 + i * 60}ms` }}>{c}</span>
          ))}
        </div>
        <div className="bb-splash-tag" aria-hidden="true">TUS GASTOS, CLAROS</div>
      </div>
      <div className="bb-splash-track"><div className="bb-splash-prog" /></div>
    </div>
  );
}
