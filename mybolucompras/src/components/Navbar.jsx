import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LuHouse, LuHandshake, LuPlane, LuChartPie, LuCircleHelp, LuSettings, LuLogOut } from 'react-icons/lu';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useExchangeRate } from '../hooks/useExchangeRate';
import '../styles/navbar.css';

const fmt = (n) => Math.round(n).toLocaleString('es-AR');

function Header({ totalGastado, onPresupuestoClick, onReporteClick }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const { mydata } = useData();
  const { theme } = useTheme();
  const { usdToArs } = useExchangeRate();

  const nombre = user?.user_metadata?.nombre || user?.email || 'Usuario';
  const inicial = nombre[0]?.toUpperCase() || '?';
  const path = location.pathname;

  const items = [
    { to: '/', label: 'Mis gastos', icon: LuHouse, active: path === '/' },
    { to: '/deudores', label: 'Deudores', icon: LuHandshake, active: path === '/deudores' },
    { to: '/viajes', label: 'Viajes', icon: LuPlane, active: path.startsWith('/viajes') },
  ];

  let presupuesto = null;
  if (mydata?.presupuestoMensualMax > 0 && totalGastado && onPresupuestoClick) {
    const gastadoUSD = parseFloat(totalGastado.USD || 0);
    const gastado = parseFloat(totalGastado.ARS || 0) + (usdToArs && gastadoUSD ? gastadoUSD * usdToArs : 0);
    const limite = mydata.presupuestoMensualMax;
    const pct = Math.min((gastado / limite) * 100, 100);
    const estado = gastado > limite ? 'over' : pct >= 80 ? 'warn' : 'ok';
    presupuesto = { gastado, limite, pct, estado };
  }

  return (
    <header>
      <aside className="sidebar">
        <Link to="/" className="sidebar-brand" aria-label="BudgetBuddy">
          <img className="sidebar-logo" src={theme === 'light' ? './img/icon-light.png' : './img/icon-bgremove.png'} alt="" />
          <span className="sidebar-name">Budget<span>Buddy</span></span>
        </Link>

        <nav className="sidebar-nav" aria-label="Principal">
          {items.map(({ to, label, icon: Icon, active }) => (
            <Link key={to} to={to} className={`sidebar-item${active ? ' active' : ''}`} title={label} aria-label={label}>
              <Icon size={20} /><span>{label}</span>
            </Link>
          ))}
          {onReporteClick && (
            <button className="sidebar-item" onClick={onReporteClick} title="Reporte" aria-label="Reporte">
              <LuChartPie size={20} /><span>Reporte</span>
            </button>
          )}
          <Link to="/preguntas" className={`sidebar-item${path === '/preguntas' ? ' active' : ''}`} title="Ayuda" aria-label="Ayuda">
            <LuCircleHelp size={20} /><span>Ayuda</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          {presupuesto && (
            <button className={`sidebar-budget ${presupuesto.estado}`} onClick={onPresupuestoClick} title="Ver presupuesto" aria-label="Ver presupuesto">
              <div className="sidebar-budget-top">
                <span>Presupuesto</span><b>{Math.round(presupuesto.pct)}%</b>
              </div>
              <div className="sidebar-budget-bar"><i style={{ width: `${presupuesto.pct}%` }} /></div>
              <small>${fmt(presupuesto.gastado)} de ${fmt(presupuesto.limite)}</small>
            </button>
          )}
          <Link to="/configuracion" className={`sidebar-item${path === '/configuracion' ? ' active' : ''}`} title="Configuración" aria-label="Configuración">
            <LuSettings size={20} /><span>Configuración</span>
          </Link>
          <div className="sidebar-user">
            <span className="sidebar-avatar" aria-hidden="true">{inicial}</span>
            <span className="sidebar-user-name" title={user?.email}>{nombre}</span>
            <button className="sidebar-logout" onClick={signOut} title="Cerrar sesión" aria-label="Cerrar sesión">
              <LuLogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
    </header>
  );
}

export default React.memo(Header);
