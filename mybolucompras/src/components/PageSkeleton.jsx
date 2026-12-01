import React from 'react';
import Header from './Navbar';
import Skeleton, { BUSY, SkTableRows, SkFooter } from './Skeleton';
import '../styles/table.css';
import '../styles/dashboard.css';

// Misma estructura que MainPage: page-header, kpi-row, tabla (bbt-root) y footer compacto.
const TH_W = [70, 50, 56, 50, 56, 60, 56, 60];

function KpiSk({ hero, lg }) {
  return (
    <div className="kpi-card" style={hero ? { background: 'color-mix(in srgb, var(--color-primary) 10%, var(--color-surface))' } : undefined}>
      <div className="kpi-head"><Skeleton w={110} h={14} /><Skeleton w={18} h={18} circle /></div>
      <Skeleton w={lg ? 170 : 130} h={lg ? 41 : 32} />
      <Skeleton w={100} h={16} />
    </div>
  );
}

function PageSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }} {...BUSY}>
      <Header />
      <div className="main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="page-header">
          <div className="page-header-title">
            <Skeleton w={170} h={32} />
            <Skeleton w={190} h={16} style={{ marginTop: 6 }} />
          </div>
          <div className="page-header-actions">
            <Skeleton w={260} h={44} r={9999} />
            <Skeleton w={44} h={44} circle />
          </div>
        </div>

        <div className="kpi-row">
          <KpiSk hero lg />
          <KpiSk />
          <KpiSk />
        </div>

        <section className="bbt-root" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div className="componentContainer">
            <div className="bbt-bar">
              <Skeleton w={40} h={40} r={12} />
              <div className="bbt-pills">
                {[92, 104, 96, 100].map((w, i) => <Skeleton key={i} w={w} h={36} r={999} />)}
              </div>
              <div className="bbt-spacer" />
              <Skeleton w={190} h={32} r={999} />
              <Skeleton w={104} h={40} r={12} />
              <Skeleton w={118} h={40} r={999} />
            </div>

            <div className="bbt-card">
              <div className="bbt-scroll">
                <table className="bbt">
                  <thead>
                    <tr>
                      {TH_W.map((w, i) => <th key={i}><Skeleton w={`${w}%`} h={12} /></th>)}
                      <th className="c-r"><Skeleton w={60} h={12} style={{ marginLeft: 'auto' }} /></th>
                    </tr>
                  </thead>
                  <tbody><SkTableRows rows={8} /></tbody>
                </table>
              </div>
              <div className="bbt-footer">
                <Skeleton w={170} h={13} />
                <Skeleton w={110} h={20} />
              </div>
            </div>
          </div>
        </section>

        <SkFooter />
      </div>
    </div>
  );
}

export default PageSkeleton;
