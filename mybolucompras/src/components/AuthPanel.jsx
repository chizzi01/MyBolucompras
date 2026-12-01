import React from 'react';
import { LuChartPie, LuUsers, LuZap } from 'react-icons/lu';

const BENEFITS = [
  { Icon: LuChartPie, titulo: 'Reporte claro', text: 'Dónde se va tu plata, por etiqueta y por mes' },
  { Icon: LuUsers, titulo: 'Gastos compartidos', text: 'Deudores y viajes sin planillas' },
  { Icon: LuZap, titulo: 'Rápido', text: 'Cargá un gasto en dos toques' },
];

export default function AuthPanel() {
  return (
    <aside className="auth-panel">
      <span className="auth-panel-blob auth-panel-blob-a" aria-hidden="true" />
      <span className="auth-panel-blob auth-panel-blob-b" aria-hidden="true" />
      <div className="auth-panel-brand">
        <img src="./img/icon-light.png" alt="" className="auth-panel-logo" />
        <span className="auth-panel-name">BudgetBuddy</span>
      </div>
      <div className="auth-panel-body">
        <h2 className="auth-panel-title">Tus gastos,<br />claros.</h2>
        <p className="auth-panel-sub">Controlá tarjetas, cuotas, deudas y viajes en un solo lugar.</p>
      </div>
      <ul className="auth-panel-list">
        {BENEFITS.map(({ Icon, titulo, text }) => (
          <li key={titulo}>
            <span className="auth-panel-ic"><Icon size={21} /></span>
            <span className="auth-panel-txt"><strong>{titulo}</strong><span>{text}</span></span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
