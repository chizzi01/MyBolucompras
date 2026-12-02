import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LuTarget, LuHouse, LuHandshake, LuPlane, LuChartPie, LuCircleHelp, LuSettings, LuLogOut } from 'react-icons/lu';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useExchangeRate } from '../hooks/useExchangeRate';
import '../styles/navbar.css';
import CountUp from './CountUp';

const fmt = (n) => Math.round(n).toLocaleString('es-AR');

function Header({ totalGastado, onPresupuestoClick }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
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
    { to: '/reporte', label: 'Reporte', icon: LuChartPie, active: path === '/reporte' },
  ];

  // Fuera de Mis gastos el modal no existe: navegamos a / y MainPage lo abre.
  const abrirPresupuesto = onPresupuestoClick || (() => navigate('/', { state: { openModal: 'presupuesto' } }));
  const sinTope = !(mydata?.presupuestoMensualMax > 0);

  let presupuesto = null;
  if (mydata?.presupuestoMensualMax > 0 && totalGastado && onPresupuestoClick) {
    const gastadoUSD = parseFloat(totalGastado.USD || 0);
    const gastado = parseFloat(totalGastado.ARS || 0) + (usdToArs && gastadoUSD ? gastadoUSD * usdToArs : 0);
    const limite = mydata.presupuestoMensualMax;
    const pctReal = Math.round((gastado / limite) * 100);
    const pct = Math.min(pctReal, 100);
    const estado = gastado > limite ? 'over' : pct >= 80 ? 'warn' : 'ok';
    presupuesto = { gastado, limite, pct, pctReal, estado };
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
          <Link to="/preguntas" className={`sidebar-item${path === '/preguntas' ? ' active' : ''}`} title="Ayuda" aria-label="Ayuda">
            <LuCircleHelp size={20} /><span>Ayuda</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          {sinTope && (
            <button type="button" className="sidebar-budget sidebar-budget-empty" onClick={abrirPresupuesto} title="Definir presupuesto" aria-label="Definir presupuesto mensual">
              <div className="sidebar-budget-top">
                <span className="sidebar-budget-ic" aria-hidden="true"><LuTarget size={15} /></span>
                <span className="sidebar-budget-title">Presupuesto</span>
              </div>
              <span className="sidebar-budget-cta">+ Definir tope mensual</span>
            </button>
          )}
          {presupuesto && (
            <button type="button" className={`sidebar-budget ${presupuesto.estado}`} onClick={abrirPresupuesto} title="Ver presupuestos"
              aria-label={`Presupuesto: ${presupuesto.pctReal}% usado, $${fmt(presupuesto.gastado)} de $${fmt(presupuesto.limite)}`}>
              <div className="sidebar-budget-top">
                <span className="sidebar-budget-ic" aria-hidden="true"><LuTarget size={15} /></span>
                <span className="sidebar-budget-title">Presupuesto</span>
                <b className="sidebar-budget-pct"><CountUp value={presupuesto.pctReal} />%</b>
              </div>
              <dl className="sidebar-budget-stats">
                <div><dt>Gastado</dt><dd>$<CountUp value={presupuesto.gastado} format={fmt} /></dd></div>
                <div><dt>Tope</dt><dd>$<CountUp value={presupuesto.limite} format={fmt} /></dd></div>
              </dl>
              <div className="sidebar-budget-bar" aria-hidden="true"><i style={{ width: `${presupuesto.pct}%` }} /></div>
              <span className="sidebar-budget-foot">
                {presupuesto.estado === 'over'
                  ? `Te pasaste $${fmt(presupuesto.gastado - presupuesto.limite)}`
                  : `Quedan $${fmt(presupuesto.limite - presupuesto.gastado)}`}
              </span>
            </button>
          )}
          <Link to="/configuracion" className={`sidebar-item${path === '/configuracion' || path === '/tarjetas' ? ' active' : ''}`} title="Configuración" aria-label="Configuración">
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
