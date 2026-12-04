// src/pages/ViajesPage.jsx
import { LuCalendar, LuCalendarClock, LuCircleCheck, LuPlane, LuPlus, LuSquareCheck, LuWallet } from 'react-icons/lu';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Navbar';
import ViajesSkeleton from '../components/ViajesSkeleton';
import { useToast } from '../components/Toast';
import { useQueryClient } from '@tanstack/react-query';
import { useViajes, prefetchViaje } from '../context/ViajesContext';
import { useAuth } from '../context/AuthContext';
import CrearViajeModal from '../components/viajes/CrearViajeModal';
import { formatRangoFechas } from '../utils/formatters';
import '../styles/modal.css';
import '../styles/viajes.css';

const FILTROS = [['todos', 'Todos'], ['curso', 'En curso'], ['proximo', 'Próximos'], ['finalizado', 'Finalizados']];
const ESTADO_LABEL = { curso: 'En curso', proximo: 'Próximo', finalizado: 'Finalizado' };
const MAX_AVATARS = 4;

// Estado derivado: cerrado = finalizado; activo con inicio futuro = próximo; resto en curso.
function getEstado(v) {
  if (v.estado === 'cerrado') return 'finalizado';
  const hoy = new Date().toLocaleDateString('en-CA');
  return v.fechaDesde && v.fechaDesde > hoy ? 'proximo' : 'curso';
}

// Días hasta el inicio (solo próximos). Fechas YYYY-MM-DD comparadas en UTC.
function diasHasta(fecha) {
  const hoy = new Date().toLocaleDateString('en-CA');
  return Math.round((Date.parse(fecha) - Date.parse(hoy)) / 86400000);
}

function EstadoChip({ est, v }) {
  if (est === 'curso') {
    return <span className="viaje-tcard-chip"><span className="viaje-tcard-live" aria-hidden="true" />En curso</span>;
  }
  if (est === 'proximo') {
    const d = diasHasta(v.fechaDesde);
    return (
      <span className="viaje-tcard-chip">
        <LuCalendarClock size={12} aria-hidden="true" />
        {d === 1 ? 'Mañana' : `En ${d} días`}
      </span>
    );
  }
  return <span className="viaje-tcard-chip"><LuCircleCheck size={12} aria-hidden="true" />Finalizado</span>;
}

function ViajeCard({ v, onClick, onPrefetch }) {
  const est = getEstado(v);
  const rango = formatRangoFechas(v.fechaDesde, v.fechaHasta);
  const extra = v.participantes.length - MAX_AVATARS;

  return (
    <button
      type="button"
      className={`viaje-tcard ${est}${v.imagenUrl ? ' has-img' : ''}`}
      style={v.imagenUrl ? { backgroundImage: `url(${v.imagenUrl}?w=640&q=70)` } : undefined}
      onClick={onClick}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      aria-label={`${v.titulo}, ${ESTADO_LABEL[est]}`}
    >
      <div className="viaje-tcard-cover">
        <EstadoChip est={est} v={v} />
        {(v._gastoCount > 0 || v._checklistTotal > 0) && (
          <div className="viaje-tcard-stats">
            {v._gastoCount > 0 && (
              <span className="viaje-tcard-stat" title="Gastos"><LuWallet size={12} aria-hidden="true" /> {v._gastoCount}</span>
            )}
            {v._checklistTotal > 0 && (
              <span className="viaje-tcard-stat" title="Checklist"><LuSquareCheck size={12} aria-hidden="true" /> {v._checklistDone}/{v._checklistTotal}</span>
            )}
          </div>
        )}
      </div>
      <div className="viaje-tcard-body">
        <div className="viaje-tcard-emoji" aria-hidden="true">{v.emoji || <LuPlane size={26} />}</div>
        <div className="viaje-tcard-title">{v.titulo}</div>
        {rango && <div className="viaje-tcard-dates"><LuCalendar size={14} aria-hidden="true" /> {rango}</div>}
        <div className="viaje-tcard-foot">
          <div className="viaje-avatar-stack">
            {v.participantes.slice(0, MAX_AVATARS).map(p => (
              <div key={p.userId} className="viaje-avatar" title={p.nombre}>{p.nombre?.[0]?.toUpperCase()}</div>
            ))}
            {extra > 0 && <div className="viaje-avatar viaje-avatar-overflow">+{extra}</div>}
          </div>
          <span>{v.participantes.length} viajero{v.participantes.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
    </button>
  );
}

export default function ViajesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useToast();
  const { viajes, loading, crear } = useViajes();
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);

  const [filtro, setFiltro] = useState('todos');
  const conteo = (f) => (f === 'todos' ? viajes.length : viajes.filter(v => getEstado(v) === f).length);
  const visibles = filtro === 'todos' ? viajes : viajes.filter(v => getEstado(v) === filtro);

  const handleCrear = async (titulo, emoji, participanteIds, fechaDesde, fechaHasta) => {
    try {
      const nuevo = await crear(titulo, emoji, participanteIds, fechaDesde, fechaHasta);
      setModalOpen(false);
      addToast('Viaje creado', 'success');
      navigate(`/viajes/${nuevo.id}`);
    } catch {
      addToast('Error al crear el viaje', 'error');
      throw new Error('create failed');
    }
  };

  if (loading) return <ViajesSkeleton />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ paddingTop: 'calc(var(--navbar-height) + var(--space-6))', flex: 1 }}>
        <div className="viajes-container">
          <div className="viajes-toolbar">
            <div>
              <div className="viajes-toolbar-title">Mis Viajes <LuPlane className="ui-ic" size="1.1em" /></div>
              <div className="viajes-toolbar-sub">
                {conteo('curso')} en curso · {conteo('proximo')} próximo{conteo('proximo') !== 1 ? 's' : ''} · {conteo('finalizado')} finalizado{conteo('finalizado') !== 1 ? 's' : ''}
              </div>
            </div>
            <button className="viajes-btn-primary" onClick={() => setModalOpen(true)}>
              <LuPlus size={16} /> Nuevo viaje
            </button>
          </div>

          {viajes.length === 0 ? (
            <div className="viajes-empty">
              <div className="viajes-empty-icon"><LuPlane size={40} /></div>
              <div className="viajes-empty-title">No hay viajes todavía</div>
              <p className="viajes-empty-sub">Creá tu primer viaje y empezá a dividir los gastos</p>
              <button className="viajes-btn-primary" style={{ margin: '0 auto' }} onClick={() => setModalOpen(true)}>
                <LuPlus size={16} /> Crear primer viaje
              </button>
            </div>
          ) : (
            <>
              <div className="viajes-filtros" role="tablist" aria-label="Filtrar viajes">
                {FILTROS.map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={filtro === k}
                    className={`viajes-filtro${filtro === k ? ' active' : ''}`} onClick={() => setFiltro(k)}>
                    {label} <span>{conteo(k)}</span>
                  </button>
                ))}
              </div>
              <div className="viajes-grid">
                {visibles.map(v => (
                  <ViajeCard key={v.id} v={v} onClick={() => navigate(`/viajes/${v.id}`)} onPrefetch={() => prefetchViaje(queryClient, v.id)} />
                ))}
                <button type="button" className="viaje-tcard-nuevo" onClick={() => setModalOpen(true)}>
                  <LuPlus size={28} aria-hidden="true" />
                  <span>Planear otro viaje</span>
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      {modalOpen && (
        <CrearViajeModal
          onClose={() => setModalOpen(false)}
          onSave={handleCrear}
          currentUserId={user?.id}
          currentUserNombre={user?.user_metadata?.nombre || user?.email}
        />
      )}
    </div>
  );
}
