import React from 'react';
import { LuChartColumn, LuUsers, LuPlane } from 'react-icons/lu';

const BENEFITS = [
  { Icon: LuChartColumn, text: 'Controlá tus gastos y tu presupuesto del mes' },
  { Icon: LuUsers, text: 'Seguí quién te debe y compartí gastos' },
  { Icon: LuPlane, text: 'Organizá los gastos de tus viajes' },
];

export default function AuthPanel() {
  return (
    <aside className="auth-panel">
      <div className="auth-panel-brand">
        <img src="./img/icon-light.png" alt="" className="auth-panel-logo" />
        <span className="auth-panel-name">Budget<b>Buddy</b></span>
      </div>
      <div className="auth-panel-body">
        <h2 className="auth-panel-title">Tus gastos, claros.</h2>
        <ul className="auth-panel-list">
          {BENEFITS.map(({ Icon, text }) => (
            <li key={text}><span className="auth-panel-ic"><Icon size={18} /></span>{text}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
