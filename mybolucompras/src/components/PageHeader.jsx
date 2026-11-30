import React, { useRef, useEffect } from 'react';
import { LuSearch, LuCalculator, LuSun, LuMoon, LuPlus } from 'react-icons/lu';
import { useTheme } from '../context/ThemeContext';

function formatCierre(iso) {
  if (!iso) return 'sin definir';
  return iso.split('-').reverse().join('/');
}

function PageHeader({ cierre, filterObject, setFilterObject, onAgregar }) {
  const { theme, toggleTheme } = useTheme();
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
        <p>Cierre de tarjeta: {formatCierre(cierre)}</p>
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
        {window.electron?.openCalculator && (
          <button className="page-icon-btn" onClick={() => window.electron.openCalculator()} aria-label="Abrir calculadora" title="Calculadora">
            <LuCalculator size={18} />
          </button>
        )}
        <button
          className="page-icon-btn"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        >
          {theme === 'dark' ? <LuSun size={18} /> : <LuMoon size={18} />}
        </button>
        <button className="page-cta" onClick={onAgregar}>
          <LuPlus size={18} /> Agregar gasto
        </button>
      </div>
    </div>
  );
}

export default PageHeader;
