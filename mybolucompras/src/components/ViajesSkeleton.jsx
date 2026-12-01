import React from 'react';
import Header from './Navbar';
import Skeleton, { BUSY, SkFooter } from './Skeleton';
import '../styles/viajes.css';
import '../styles/dashboard.css';

// Misma estructura que ViajesPage: toolbar, filtros y grilla de 3 columnas de tarjetas.
function CardSk({ i }) {
  return (
    <div className="viaje-tcard" style={{ cursor: 'default', pointerEvents: 'none' }}>
      <Skeleton w="100%" h={112} r={0} />
      <div className="viaje-tcard-body">
        <Skeleton w={120 + (i % 3) * 30} h={21} />
        <Skeleton w={130} h={15} />
        <div className="viaje-tcard-foot">
          <div className="viaje-avatar-stack">
            {[0, 1, 2].map((k) => (
              <Skeleton key={k} w={26} h={26} circle style={{ marginLeft: k ? -6 : 0, border: '2px solid var(--color-surface)' }} />
            ))}
          </div>
          <Skeleton w={44} h={20} r={999} />
        </div>
      </div>
    </div>
  );
}

function ViajesSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }} {...BUSY}>
      <Header />
      <main style={{ paddingTop: 'calc(var(--navbar-height) + var(--space-6))', flex: 1 }}>
        <div className="viajes-container">
          <div className="viajes-toolbar">
            <div>
              <Skeleton w={150} h={27} />
              <Skeleton w={210} h={16} style={{ marginTop: 2 }} />
            </div>
            <Skeleton w={142} h={44} r={14} />
          </div>

          <div className="viajes-filtros">
            {[84, 104, 108, 118].map((w, i) => <Skeleton key={i} w={w} h={44} r={9999} />)}
          </div>

          <div className="viajes-grid">
            {Array.from({ length: 6 }).map((_, i) => <CardSk key={i} i={i} />)}
          </div>
        </div>
      </main>
      <SkFooter />
    </div>
  );
}

export default ViajesSkeleton;
