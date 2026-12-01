import React, { useEffect, useRef } from 'react';
import '../styles/background.css';

// Fondo global: manchas de aurora que derivan y laten + grilla de puntos + halo que sigue al cursor.
// Va fijo detrás de todo (z-index -1) y no captura eventos.
function AnimatedBackground() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
      el.classList.add('has-pointer');
    };
    const onMove = (e) => {
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => el.classList.remove('has-pointer');
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="app-bg" aria-hidden="true">
      <div className="app-bg-aurora">
        <span />
        <span />
        <span />
      </div>
      <div className="app-bg-grid" />
      <div className="app-bg-halo" />
    </div>
  );
}

export default React.memo(AnimatedBackground);
