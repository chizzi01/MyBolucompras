import React from 'react';
import Skeleton, { BUSY } from '../Skeleton';

// Misma distribución que ReportePage: header, 4 KPIs, evolución + dona, mayores gastos + insights.
function ReporteSkeleton() {
  return (
    <div className="rep-page" {...BUSY}>
      <div className="rep-head">
        <div className="rep-title"><Skeleton w={130} h={34} /><Skeleton w={200} h={16} style={{ marginTop: 6 }} /></div>
        <Skeleton w={330} h={46} r={9999} />
        <div className="rep-head-r"><Skeleton w={210} h={26} r={9999} /></div>
      </div>
      <div className="rep-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="kpi-card"><Skeleton w={110} h={14} /><Skeleton w={i ? 130 : 170} h={41} /><Skeleton w={100} h={16} /></div>
        ))}
      </div>
      <div className="rep-row">
        <div className="rep-card"><Skeleton w={100} h={20} /><Skeleton h={268} r={14} /></div>
        <div className="rep-card">
          <Skeleton w={110} h={20} />
          <div className="rep-dona-body">
            <Skeleton w={176} h={176} circle />
            <div style={{ flex: 1, display: 'grid', gap: 8 }}>
              {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} h={36} r={12} />)}
            </div>
          </div>
        </div>
      </div>
      <div className="rep-row">
        <div className="rep-card rep-top">
          <div className="rep-top-head"><Skeleton w={130} h={20} /></div>
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="rep-top-sk"><Skeleton w={34} h={34} r={10} /><Skeleton w={160} h={14} /></div>)}
        </div>
        <div className="rep-insights">
          {[0, 1, 2].map((i) => <Skeleton key={i} h={68} r={16} style={{ flex: 1 }} />)}
        </div>
      </div>
    </div>
  );
}

export default ReporteSkeleton;
