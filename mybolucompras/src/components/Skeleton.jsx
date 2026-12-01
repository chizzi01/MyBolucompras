import React from 'react';
import '../styles/skeleton.css';

// Atributos para los contenedores de skeleton.
export const BUSY = { 'aria-busy': 'true', 'aria-label': 'Cargando' };

const px = (v) => (typeof v === 'number' ? `${v}px` : v);

function Skeleton({ w, h = 14, r = 8, circle = false, style }) {
  return (
    <span
      className="sk"
      aria-hidden="true"
      style={{ width: px(w ?? '100%'), height: px(h), borderRadius: circle ? '50%' : px(r), ...style }}
    />
  );
}

// Filas del skeleton de la tabla de gastos (9 columnas, mismas alturas que las reales).
export function SkTableRows({ rows = 8 }) {
  const ctr = { margin: '0 auto' };
  return Array.from({ length: rows }).map((_, i) => (
    <tr key={i}>
      <td>
        <div className="bbt-obj">
          <Skeleton w={34} h={34} r={10} />
          <Skeleton w={100 + (i % 3) * 30} h={13} />
        </div>
      </td>
      <td><Skeleton w={72} h={13} /></td>
      <td><Skeleton w={84} h={13} /></td>
      <td><Skeleton w={22} h={13} style={ctr} /></td>
      <td><Skeleton w={90} h={13} /></td>
      <td><Skeleton w={22} h={13} style={ctr} /></td>
      <td><Skeleton w={84} h={13} style={{ marginLeft: 'auto' }} /></td>
      <td><Skeleton w={96} h={26} r={999} /></td>
      <td className="c-r">
        <div className="bbt-actions" style={{ opacity: 1 }}>
          <Skeleton w={34} h={34} r={10} />
          <Skeleton w={34} h={34} r={10} />
        </div>
      </td>
    </tr>
  ));
}

// Barra inferior (misma altura que .footer-compact).
export function SkFooter() {
  return (
    <div className="footer-compact">
      <div className="footer-compact-stats">
        <Skeleton w={140} h={12} />
        <Skeleton w={110} h={12} />
        <Skeleton w={110} h={12} />
      </div>
    </div>
  );
}

export default Skeleton;
