import React from 'react';
import Header from './Navbar';
import Skeleton, { BUSY, SkFooter } from './Skeleton';
import '../styles/viajes.css';
import '../styles/dashboard.css';

// Misma estructura que ViajeDetallePage: head, 3 KPIs, tabs segmentadas y layout gastos | balance.
function BalanceSk({ i }) {
  return (
    <div className="viaje-balance-card">
      <div className="viaje-balance-row">
        <Skeleton w={36} h={36} circle />
        <div style={{ flex: 1 }}>
          <Skeleton w={90 + i * 12} h={17} />
          <Skeleton w={130} h={15} style={{ marginTop: 1 }} />
        </div>
        <Skeleton w={80} h={22} />
      </div>
      <Skeleton w="100%" h={6} r={4} style={{ marginBottom: 4 }} />
      <Skeleton w="100%" h={12} />
    </div>
  );
}

function ViajeDetalleSkeleton() {
  return (
    <div className="viaje-detalle-wrap" {...BUSY}>
      <Header />
      <main className="viaje-detalle-main">
        <div className="viaje-detalle-container">
          <div className="viaje-head">
            <Skeleton w={44} h={44} circle />
            <div className="viaje-head-info">
              <div className="viaje-head-titulo">
                <Skeleton w={26} h={26} circle />
                <Skeleton w={200} h={30} />
                <Skeleton w={78} h={20} r={999} />
              </div>
              <div className="viaje-head-sub">
                <Skeleton w={150} h={16} />
                <div className="viaje-avatar-stack">
                  {[0, 1, 2].map((k) => (
                    <Skeleton key={k} w={26} h={26} circle style={{ marginLeft: k ? -6 : 0, border: '2px solid var(--color-bg)' }} />
                  ))}
                </div>
              </div>
            </div>
            <Skeleton w={150} h={44} r={14} />
            <Skeleton w={44} h={44} circle />
          </div>

          <div className="viaje-kpis">
            {[0, 1, 2].map((i) => (
              <div key={i} className="viaje-stat-card">
                <Skeleton w={70} h={16} />
                <Skeleton w={150} h={34} style={{ marginTop: 6 }} />
                <Skeleton w={80} h={15} style={{ marginTop: 2 }} />
              </div>
            ))}
          </div>
        </div>

        <div className="viaje-detalle-container">
          <div className="viaje-seg-tabs">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={36} r={9999} style={{ flex: 1 }} />)}
          </div>

          <div className="viaje-gastos-layout">
            <div>
              <Skeleton w={90} h={14} style={{ margin: 'var(--space-4) 0 var(--space-2)' }} />
              {[130, 100, 150, 120, 140, 110].map((w, i) => (
                <div key={i} className="viaje-gasto-row">
                  <Skeleton w={32} h={32} r={6} />
                  <div className="viaje-gasto-body">
                    <Skeleton w={w} h={17} />
                    <Skeleton w={150} h={15} style={{ marginTop: 2 }} />
                  </div>
                  <div className="viaje-gasto-right">
                    <Skeleton w={84} h={18} />
                  </div>
                </div>
              ))}
            </div>

            <aside className="viaje-gastos-aside">
              <Skeleton w={150} h={14} style={{ margin: 'var(--space-5) 0 var(--space-3)' }} />
              {[0, 1, 2].map((i) => <BalanceSk key={i} i={i} />)}
              <Skeleton w={170} h={14} style={{ margin: 'var(--space-5) 0 var(--space-3)' }} />
              <div className="viaje-transfer-card">
                <div className="viaje-transfer-top">
                  <Skeleton w={36} h={36} circle />
                  <Skeleton w={40} h={20} />
                  <Skeleton w={36} h={36} circle />
                </div>
                <div className="viaje-transfer-bottom">
                  <Skeleton w={110} h={27} />
                  <Skeleton w={96} h={30} r={6} />
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
      <SkFooter />
    </div>
  );
}

export default ViajeDetalleSkeleton;
