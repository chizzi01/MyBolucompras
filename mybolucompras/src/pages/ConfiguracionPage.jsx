import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuPlane, LuLandmark, LuCreditCard, LuUser, LuTarget, LuCalendarClock, LuMoon, LuCheck } from 'react-icons/lu';
import Header from '../components/Navbar';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../components/Toast';
import { configuracionService } from '../services/configuracionService';
import { BANCOS, MEDIOS_DE_PAGO, MONEDAS } from '../constants/catalogos';
import '../styles/configuracion.css';
import '../styles/table.css';

export default function ConfiguracionPage() {
  const { mydata, setMydata } = useData();
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const addToast = useToast();
  const nombre = user?.user_metadata?.nombre || user?.email?.split('@')[0] || '';
  const iniciales = nombre.slice(0, 2).toUpperCase();

  const [bancosSeleccionados, setBancosSeleccionados] = useState([]);
  const [bancoPred, setBancoPred] = useState('');
  const [mediosSeleccionados, setMediosSeleccionados] = useState([]);
  const [monedaPreferida, setMonedaPreferida] = useState('ARS');
  const [fondos, setFondos] = useState('');
  const [loading, setLoading] = useState(false);

  const cargar = () => {
    setBancosSeleccionados(mydata.bancosHabilitados || []);
    setBancoPred(mydata.bancoPredeterminado || '');
    setMediosSeleccionados(mydata.mediosHabilitados || []);
    setMonedaPreferida(mydata.monedaPreferida || 'ARS');
    setFondos(String(mydata.fondos ?? 0));
  };

  useEffect(cargar, [mydata.bancosHabilitados, mydata.bancoPredeterminado, mydata.mediosHabilitados, mydata.monedaPreferida, mydata.fondos]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleIn = (setter) => (item) =>
    setter(prev => (prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]));
  const toggleBanco = toggleIn(setBancosSeleccionados);
  const toggleMedio = toggleIn(setMediosSeleccionados);

  const handleToggleModoViaje = async () => {
    if (!mydata.modoViajeActivo) return;
    try {
      await configuracionService.actualizarModoViaje({
        modoViajeActivo: false,
        modoViajeViajeId: null,
        modoViajePromptedIds: mydata.modoViajePromptedIds,
      });
      setMydata(prev => ({ ...prev, modoViajeActivo: false, modoViajeViajeId: null }));
      addToast('Modo Viaje desactivado', 'success');
    } catch {
      addToast('Error al actualizar Modo Viaje', 'error');
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const updated = {
        ...mydata,
        bancosHabilitados: bancosSeleccionados,
        bancoPredeterminado: bancoPred,
        mediosHabilitados: mediosSeleccionados,
        monedaPreferida,
        fondos: Number(fondos) || 0,
      };
      await configuracionService.actualizar(updated);
      setMydata(updated);
      addToast('Configuración guardada', 'success');
    } catch {
      addToast('Error al guardar la configuración', 'error');
    } finally {
      setLoading(false);
    }
  };

  const segmented = (opts, value, onPick, label) => (
    <div className="config-seg" role="radiogroup" aria-label={label}>
      {opts.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v}
          className={value === v ? 'active' : ''} onClick={() => onPick(v)}>{text}</button>
      ))}
    </div>
  );

  const cardHead = (Icon, title, desc, extra) => (
    <div className="config-card-head">
      <span className="config-card-ic"><Icon size={19} aria-hidden="true" /></span>
      <div>
        <div className="config-card-title">{title}</div>
        <div className="config-card-desc">{desc}</div>
      </div>
      {extra}
    </div>
  );

  return (
    <div>
      <Header totalGastado={{}} />
      <div className="main-content">
        <div className="config-page">
          <header className="config-head">
            <div>
              <h1 className="config-page-title">Configuración</h1>
              <p className="config-page-subtitle">Tu cuenta, presupuesto y preferencias</p>
            </div>
            <div className="config-head-actions">
              <button type="button" className="config-btn-ghost" onClick={cargar}>Descartar</button>
              <button type="button" className="config-save-btn" onClick={handleSave} disabled={loading}>
                <LuCheck size={18} aria-hidden="true" /> {loading ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </header>

          <section className="config-grid">
            <div className="config-card">
              {cardHead(LuUser, 'Perfil', 'Datos de tu cuenta')}
              <div className="config-profile">
                <span className="config-avatar">{iniciales}</span>
                <div>
                  <div className="config-profile-name">{nombre}</div>
                  <div className="config-profile-mail">{user?.email}</div>
                </div>
              </div>
            </div>

            <div className="config-card">
              {cardHead(LuTarget, 'Presupuesto', 'Fondos que descontás con cada gasto')}
              <label className="config-field">
                <span>Fondos disponibles</span>
                <span className="config-input"><span>$</span>
                  <input type="number" inputMode="decimal" value={fondos} onChange={(e) => setFondos(e.target.value)} />
                </span>
              </label>
            </div>

            <div className="config-card">
              {cardHead(LuCalendarClock, 'Tarjetas y cierre', 'Cada tarjeta tiene su cierre y vencimiento para calcular tus cuotas')}
              <Link to="/tarjetas" className="config-btn-ghost" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
                Administrar tarjetas y cierres
              </Link>
            </div>

            <div className="config-card">
              {cardHead(LuMoon, 'Apariencia y moneda', 'Cómo se ve y se calcula')}
              <div className="config-field">
                <span>Tema</span>
                {segmented([['light', 'Claro'], ['dark', 'Oscuro']], theme, (v) => { if (v !== theme) toggleTheme(); }, 'Tema')}
              </div>
              <div className="config-field">
                <span>Moneda principal</span>
                {segmented(MONEDAS.map(m => [m.code, m.code]), monedaPreferida, setMonedaPreferida, 'Moneda principal')}
              </div>
            </div>

            <div className="config-card">
              {cardHead(LuLandmark, 'Bancos habilitados', 'Solo estos aparecerán en el selector. Si no elegís ninguno, aparecen todos.')}
              <div className="config-chips">
                {BANCOS.map(banco => (
                  <button key={banco} type="button"
                    className={`config-chip${bancosSeleccionados.includes(banco) ? ' active' : ''}`}
                    onClick={() => toggleBanco(banco)}>{banco}</button>
                ))}
              </div>
              <div className="config-sub">Banco predeterminado al agregar un gasto</div>
              <div className="config-chips">
                <button type="button" className={`config-chip${!bancoPred ? ' active' : ''}`} onClick={() => setBancoPred('')}>Ninguno</button>
                {(bancosSeleccionados.length ? bancosSeleccionados : BANCOS).map(banco => (
                  <button key={banco} type="button"
                    className={`config-chip${bancoPred === banco ? ' active' : ''}`}
                    onClick={() => setBancoPred(banco)}>{banco}</button>
                ))}
              </div>
            </div>

            <div className="config-card">
              {cardHead(LuCreditCard, 'Medios de pago', 'Solo estos aparecerán en el selector. Si no elegís ninguno, aparecen todos.')}
              <div className="config-chips">
                {MEDIOS_DE_PAGO.map(medio => (
                  <button key={medio} type="button"
                    className={`config-chip${mediosSeleccionados.includes(medio) ? ' active' : ''}`}
                    onClick={() => toggleMedio(medio)}>{medio}</button>
                ))}
              </div>
            </div>

            <div className="config-card config-card-wide">
              {cardHead(LuPlane, 'Modo Viaje',
                'Al abrir la app te lleva al viaje seleccionado. Solo se activa desde el aviso automático; acá podés desactivarlo.',
                <div
                  className={`switch-track config-switch${mydata.modoViajeActivo ? ' on' : ''}`}
                  onClick={handleToggleModoViaje}
                  role="switch"
                  aria-checked={!!mydata.modoViajeActivo}
                  aria-disabled={!mydata.modoViajeActivo}
                  aria-label="Modo Viaje"
                >
                  <div className="switch-thumb config-switch-thumb" />
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
