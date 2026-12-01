import React from 'react';
import Header from './Navbar';
import Skeleton, { BUSY } from './Skeleton';
import '../styles/deudores.css';

// Misma estructura que DeudoresPage: toolbar, 2 KPIs y grilla de 2 columnas de grupos.
const FILAS = [3, 3, 3, 3];

function DeudoresSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }} {...BUSY}>
      <Header />
      <main style={{ paddingTop: 'calc(var(--navbar-height) + var(--space-6))', flex: 1 }}>
        <div className="deudores-container">
          <div className="deudores-toolbar">
            <div className="deudores-toolbar-left">
              <Skeleton w={200} h={44} r={14} />
              <Skeleton w={216} h={46} r={9999} />
              <Skeleton w={132} h={46} r={9999} />
            </div>
            <Skeleton w={140} h={44} r={14} />
          </div>

          <div className="deudores-kpis">
            {[0, 1].map((i) => (
              <div key={i} className="deudores-kpi">
                <Skeleton w={96} h={16} />
                <Skeleton w={170} h={37} />
              </div>
            ))}
          </div>

          <div className="deuda-grupos">
            {FILAS.map((n, gi) => (
              <div key={gi} className="deuda-grupo">
                <div className="deuda-grupo-header">
                  <div className="deuda-grupo-info">
                    <Skeleton w={44} h={44} circle />
                    <Skeleton w={100 + gi * 14} h={18} />
                  </div>
                  <Skeleton w={96} h={22} />
                </div>
                {Array.from({ length: n }).map((_, ri) => (
                  <div key={ri} className="deuda-fila">
                    <div className="deuda-fila-left">
                      <Skeleton w={120 + ri * 24} h={17} />
                      <Skeleton w={150} h={15} />
                    </div>
                    <div className="deuda-fila-right">
                      <Skeleton w={84} h={18} />
                      <div className="deuda-fila-acciones">
                        <Skeleton w={33} h={33} r={6} />
                        <Skeleton w={33} h={33} r={6} />
                        <Skeleton w={33} h={33} r={6} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export default DeudoresSkeleton;
