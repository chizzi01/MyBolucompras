import React from 'react';
import Header from './Navbar';
import Skeleton, { BUSY } from './Skeleton';
import '../styles/viajes.css';
import '../styles/viaje-detalle.css';
import '../styles/dashboard.css';

// Misma estructura que ViajeDetallePage: hero, 4 KPIs, tabs y layout gastos | balance.
function ViajeDetalleSkeleton() {
  return (
    <div className="viaje-detalle-wrap" {...BUSY}>
      <Header />
      <main className="viaje-detalle-main">
        <div className="vd-container">
          <section className="vd-hero">
            <div className="vd-hero-top">
              <Skeleton w={40} h={40} circle />
              <div className="vd-hero-actions">
                <Skeleton w={150} h={42} r={14} />
                <Skeleton w={40} h={40} circle />
              </div>
            </div>
            <div className="vd-hero-body">
              <Skeleton w={76} h={76} r={24} />
              <div className="vd-hero-info">
                <div className="vd-hero-chips">
                  <Skeleton w={84} h={26} r={999} />
                  <Skeleton w={140} h={26} r={999} />
                </div>
                <Skeleton w={280} h={42} style={{ margin: '8px 0 10px' }} />
                <Skeleton w={180} h={30} r={999} />
              </div>
            </div>
          </section>

          <div className="vd-kpis">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="vd-kpi">
                <Skeleton w={90} h={14} />
                <Skeleton w={140} h={30} style={{ marginTop: 10 }} />
                <Skeleton w={70} h={13} style={{ marginTop: 6 }} />
              </div>
            ))}
          </div>

          <div className="vd-tabs" style={{ '--i': 0 }}>
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={40} r={12} />)}
          </div>

          <div className="vd-gastos-layout">
            <div>
              <Skeleton w="100%" h={40} r={13} style={{ marginBottom: 'var(--space-4)' }} />
              <div className="vd-day-list">
                {[130, 100, 150, 120, 140].map((w, i) => (
                  <div key={i} className="vd-gasto">
                    <Skeleton w={38} h={38} circle />
                    <div className="vd-gasto-body">
                      <Skeleton w={w} h={16} />
                      <Skeleton w={150} h={13} style={{ marginTop: 4 }} />
                    </div>
                    <Skeleton w={84} h={20} />
                  </div>
                ))}
              </div>
            </div>
            <aside className="vd-card">
              <Skeleton w={90} h={18} style={{ marginBottom: 'var(--space-4)' }} />
              {[0, 1, 2].map((i) => (
                <div key={i} className="vd-person" style={{ marginBottom: 'var(--space-4)' }}>
                  <Skeleton w={32} h={32} circle />
                  <div className="vd-person-body">
                    <Skeleton w={100 + i * 14} h={15} />
                    <Skeleton w="100%" h={6} r={99} style={{ margin: '7px 0 5px' }} />
                    <Skeleton w={120} h={11} />
                  </div>
                </div>
              ))}
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}

export default ViajeDetalleSkeleton;
