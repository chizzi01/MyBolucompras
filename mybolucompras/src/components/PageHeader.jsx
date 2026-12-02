import React, { useRef, useEffect } from 'react';
import { LuSearch, LuCalculator, LuSun, LuMoon, LuTarget } from 'react-icons/lu';
import { useExchangeRate } from '../hooks/useExchangeRate';
import '../styles/presupuestos.css';
import { useTheme } from '../context/ThemeContext';
import { useCalculator } from './Calculator';
import { useTarjetas } from '../hooks/useTarjetas';
import { proximoCierre } from '../utils/cicloTarjeta';
import { nombreCierre } from './KpiRow';

function PageHeader({ filterObject, setFilterObject, presupuestoMax = 0, totalGastado, onPresupuestosClick }) {
  const { theme, toggleTheme } = useTheme();
  const calc = useCalculator();
  const { usdToArs } = useExchangeRate();
  const gastado = Number(totalGastado?.ARS || 0) + (usdToArs ? Number(totalGastado?.USD || 0) * usdToArs : 0);
  const pct = presupuestoMax > 0 ? Math.round((gastado / presupuestoMax) * 100) : null;
  const estado = pct === null ? 'none' : pct > 100 ? 'over' : pct >= 80 ? 'warn' : 'ok';
  const prox = proximoCierre(useTarjetas().tarjetas);
  const searchRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="page-header">
      <div className="page-header-title">
        <h1>Mis gastos</h1>
        <p>Cierre de tarjeta: {prox ? `${prox.ciclo.proximoCierre.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })} · ${nombreCierre(prox.tarjeta)}` : 'sin definir'}</p>
      </div>
      <div className="page-header-actions">
        <label className="page-search">
          <LuSearch size={16} aria-hidden="true" />
          <input
            ref={searchRef}
            type="text"
            placeholder="Buscar gasto..."
            aria-label="Buscar gasto"
            value={filterObject}
            onChange={(e) => setFilterObject(e.target.value)}
          />
          <kbd>Ctrl K</kbd>
        </label>
        {onPresupuestosClick && (
          <button type="button" className={`page-pill-btn is-${estado}`} onClick={onPresupuestosClick}
            aria-label={pct === null ? 'Presupuestos: definir tope mensual' : `Presupuestos: ${pct}% usado`} title="Presupuestos">
            <LuTarget size={17} aria-hidden="true" />
            Presupuestos
            {pct !== null && <span className="page-pill-pct">{pct}%</span>}
          </button>
        )}
        <button className="page-icon-btn" onClick={() => calc.toggle()} aria-label="Abrir calculadora" aria-pressed={calc.isOpen} title="Calculadora">
          <LuCalculator size={18} />
        </button>
        <button
          className="page-icon-btn"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        >
          {theme === 'dark' ? <LuSun size={18} /> : <LuMoon size={18} />}
        </button>
      </div>
    </div>
  );
}

export default PageHeader;
