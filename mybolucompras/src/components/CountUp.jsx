import { useEffect, useRef, useState } from 'react';

// Número que cuenta hasta su valor al montar y al cambiar (curva ease-out-expo).
// `format` recibe el valor intermedio; respeta prefers-reduced-motion.
const reduce = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

export default function CountUp({ value, format = (v) => Math.round(v).toLocaleString('es-AR'), duration = 1100, delay = 120 }) {
  const target = Number.isFinite(+value) ? +value : 0;
  const [shown, setShown] = useState(() => (reduce() ? target : 0));
  const fromRef = useRef(reduce() ? target : 0);
  const shownRef = useRef(shown);

  useEffect(() => {
    if (reduce()) { setShown(target); shownRef.current = target; return undefined; }
    const from = shownRef.current;
    fromRef.current = from;
    if (from === target) return undefined;
    let raf;
    let start;
    const wait = setTimeout(() => {
      const tick = (now) => {
        start ??= now;
        const t = Math.min(1, (now - start) / duration);
        const v = from + (target - from) * ease(t);
        shownRef.current = v;
        setShown(v);
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, from === 0 ? delay : 0);
    return () => { clearTimeout(wait); cancelAnimationFrame(raf); };
  }, [target, duration, delay]);

  // Texto plano, sin wrapper: hereda el estilo del contenedor (evita reglas tipo `.x span`).
  return format(shown);
}
