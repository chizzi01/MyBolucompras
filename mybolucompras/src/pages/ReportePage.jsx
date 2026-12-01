import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LuChevronLeft, LuChevronRight, LuSun, LuMoon, LuChartPie, LuPlus, LuTriangleAlert } from 'react-icons/lu';
import Header from '../components/Navbar';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useExchangeRate } from '../hooks/useExchangeRate';
import { useReporteData, PERIODOS, moverRef } from '../hooks/useReporteData';
import KpiReporte from '../components/reporte/KpiReporte';
import EvolucionChart from '../components/reporte/EvolucionChart';
import DonaEtiquetas from '../components/reporte/DonaEtiquetas';
import MayoresGastos from '../components/reporte/MayoresGastos';
import Insights from '../components/reporte/Insights';
import ReporteSkeleton from '../components/reporte/ReporteSkeleton';
import '../styles/dashboard.css';
import '../styles/reporte.css';

const NAV_NOMBRE = { sem: 'Semana', mes: 'Mes', tri: 'Trimestre', anio: 'Año' };

const KEY = 'reporte.prefs';
function leerPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { per: PERIODOS.some((x) => x.id === p.per) ? p.per : 'mes', cmp: !!p.cmp };
  } catch {
    return { per: 'mes', cmp: false };
  }
}

export default function ReportePage() {
  const { gastos, mydata, loading, error } = useData();
  const { usdToArs } = useExchangeRate();
  const { theme, toggleTheme } = useTheme();
  const [prefs, setPrefs] = useState(leerPrefs);
  const [ref, setRef] = useState(() => new Date());
  const [etiqueta, setEtiqueta] = useState('');
  const navigate = useNavigate();
  const editarPresupuesto = useCallback(() => navigate('/', { state: { openModal: 'presupuesto' } }), [navigate]);
  const { per, cmp } = prefs;

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* sin storage */ }
  }, [prefs]);

  const data = useReporteData({ gastos, mydata, usdToArs, per, ref, etiqueta });
  const pick = useCallback((n) => setEtiqueta((cur) => (cur === n ? '' : n)), []);
  const clear = useCallback(() => setEtiqueta(''), []);
  const colorSel = useMemo(() => data.etiquetas.find((e) => e.nombre === etiqueta)?.color, [data.etiquetas, etiqueta]);
  const esActual = useMemo(() => {
    const hoy = new Date();
    return hoy >= data.periodo.start && hoy < data.periodo.end;
  }, [data.periodo]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <div className="main-content" style={{ flex: 1 }}>
        {loading ? <ReporteSkeleton /> : error ? (
          <div className="rep-page">
            <div className="rep-empty" role="alert">
              <LuTriangleAlert size={32} aria-hidden="true" />
              <h2>No pudimos cargar el reporte</h2>
              <p>Revisá tu conexión e intentá de nuevo.</p>
              <button type="button" className="page-cta" onClick={() => window.location.reload()}>Reintentar</button>
            </div>
          </div>
        ) : (
          <div className="rep-page">
            <header className="rep-head">
              <div className="rep-title">
                <h1>Reporte</h1>
                <p>{etiqueta || 'Todas las etiquetas'}</p>
              </div>

              <div className="rep-seg" role="group" aria-label="Período">
                {PERIODOS.map((p) => (
                  <button key={p.id} type="button" aria-pressed={per === p.id}
                    onClick={() => { setPrefs((s) => ({ ...s, per: p.id })); setRef(new Date()); }}>{p.label}</button>
                ))}
              </div>

              <div className="rep-nav" role="group" aria-label="Navegar período">
                <div className="rep-nav-pill">
                  <button type="button" className="rep-nav-btn" onClick={() => setRef((r) => moverRef(per, r, -1))}
                    aria-label={`${NAV_NOMBRE[per] || 'Período'} anterior`} title={`${NAV_NOMBRE[per] || 'Período'} anterior`}>
                    <LuChevronLeft size={18} />
                  </button>
                  <span className="rep-nav-label" aria-live="polite">{data.periodo.label}</span>
                  <button type="button" className="rep-nav-btn" onClick={() => setRef((r) => moverRef(per, r, 1))}
                    aria-label={`${NAV_NOMBRE[per] || 'Período'} siguiente`} title={`${NAV_NOMBRE[per] || 'Período'} siguiente`}>
                    <LuChevronRight size={18} />
                  </button>
                </div>
                {!esActual && <button type="button" className="rep-today" onClick={() => setRef(new Date())}>Hoy</button>}
              </div>

              <div className="rep-head-r">
                <button type="button" role="switch" aria-checked={cmp} className="rep-switch"
                  onClick={() => setPrefs((s) => ({ ...s, cmp: !s.cmp }))}>
                  <span className="rep-switch-track"><i /></span>Comparar con {data.prevLabel}
                </button>
                <button type="button" className="page-icon-btn" onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
                  {theme === 'dark' ? <LuSun size={18} /> : <LuMoon size={18} />}
                </button>
              </div>
            </header>

            {data.isEmpty ? (
              <div className="rep-empty">
                <LuChartPie size={32} aria-hidden="true" />
                <h2>Sin gastos en este período</h2>
                <p>Probá con otro período o registrá un gasto nuevo.</p>
                <Link to="/" className="page-cta"><LuPlus size={18} aria-hidden="true" />Agregar gasto</Link>
              </div>
            ) : (
              <>
                <KpiReporte data={data} onPresupuestoClick={editarPresupuesto} />
                <div className="rep-row">
                  <EvolucionChart data={data} comparar={cmp} etiqueta={etiqueta} etiquetaColor={colorSel} onClear={clear} />
                  <DonaEtiquetas etiquetas={data.etiquetas} totalTodo={data.totalTodo} etiqueta={etiqueta} onPick={pick} />
                </div>
                <div className="rep-row">
                  <MayoresGastos top={data.top} count={data.topCount} />
                  <Insights insights={data.insights} prevLabel={data.prevLabel} />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
