// src/pages/ViajeDetallePage.jsx
import {
  LuArrowLeft, LuArrowRight, LuEllipsisVertical, LuPlus, LuCalendar, LuCalendarDays, LuCircleCheckBig, LuLock, LuLockOpen,
  LuMapPin, LuPencil, LuScale, LuSquareCheck, LuWallet, LuSearch, LuTrash2, LuUsers, LuReceipt, LuHandCoins,
  LuCheck, LuSend, LuX, LuImage, LuListChecks, LuStickyNote, LuTrendingUp,
} from 'react-icons/lu';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Header from '../components/Navbar';
import ViajeDetalleSkeleton from '../components/ViajeDetalleSkeleton';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { viajeQueryOptions } from '../context/ViajesContext';
import { qk } from '../lib/queryKeys';
import { viajesService } from '../services/viajesService';
import { viajeGastosService } from '../services/viajeGastosService';
import { viajeNotasService } from '../services/viajeNotasService';
import { viajeActividadesService } from '../services/viajeActividadesService';
import ViajeGastoModal from '../components/viajes/ViajeGastoModal';
import RegistrarPagoModal from '../components/viajes/RegistrarPagoModal';
import CrearViajeModal from '../components/viajes/CrearViajeModal';
import AgregarActividadModal from '../components/viajes/AgregarActividadModal';
import ImagenGaleriaModal from '../components/viajes/ImagenGaleriaModal';
import { formatRangoFechas, getCurrencySymbol } from '../utils/formatters';
import '../styles/modal.css';
import '../styles/viajes.css';
import '../styles/viaje-detalle.css';
import CountUp from '../components/CountUp';

// Colores fijos (no tokens del tema): todos sostienen texto blanco en avatares (>=4.5:1) y se ven sobre fondo claro y oscuro.
const PARTICIPANT_COLORS = ['#0E7C86', '#2F6FDB', '#C2410C', '#BE185D', '#7C3AED', '#1F7A3D'];
const MAX_AVATARS = 5;
const EMPTY = [];
const TABS = [[LuWallet, 'Gastos'], [LuCalendarDays, 'Calendario'], [LuSquareCheck, 'Notas']];

const money = (n, dec = 2) => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const firstName = (s) => (s || '').split(' ')[0];
const initial = (s) => (s || '?')[0]?.toUpperCase() || '?';

function getColor(participantes, userId) {
  const idx = participantes.findIndex(p => p.userId === userId);
  return PARTICIPANT_COLORS[Math.max(0, idx) % PARTICIPANT_COLORS.length];
}

function Avatar({ name, color, size = 36, title }) {
  return (
    <span className="vd-avatar" style={{ background: color, width: size, height: size, fontSize: Math.round(size * 0.4) }} title={title ?? name}>
      {initial(name)}
    </span>
  );
}

function parseFecha(dateStr) {
  if (!dateStr) return null;
  if (dateStr.includes('/')) {
    const [d, m, y] = dateStr.split('/');
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  const [y, m, d] = dateStr.split('T')[0].split('-');
  return new Date(Number(y), Number(m) - 1, Number(d));
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

function formatDateSep(d) {
  if (!d) return 'Sin fecha';
  const today = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return 'Hoy';
  if (sameDay(d, yesterday)) return 'Ayer';
  const txt = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

// Agrupa gastos por día (más reciente primero) con el total diario.
function groupGastos(gastos) {
  const sorted = [...gastos].sort((a, b) => {
    const da = parseFecha(a.fecha), db = parseFecha(b.fecha);
    if (!da && !db) return 0; if (!da) return 1; if (!db) return -1;
    return db - da;
  });
  const groups = [];
  for (const g of sorted) {
    const key = g.fecha ? g.fecha.slice(0, 10) : 'sin-fecha';
    let grp = groups[groups.length - 1];
    if (!grp || grp.key !== key) { grp = { key, label: formatDateSep(parseFecha(g.fecha)), total: 0, items: [] }; groups.push(grp); }
    grp.items.push(g);
    grp.total += Number(g.precio) || 0;
  }
  return groups;
}

function isoHoy() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

function computeDias(fechaDesde, fechaHasta) {
  if (!fechaDesde || !fechaHasta) return [];
  const dias = [];
  const cur = new Date(`${fechaDesde}T00:00:00`);
  const end = new Date(`${fechaHasta}T00:00:00`);
  while (cur <= end && dias.length < 366) {
    dias.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`);
    cur.setDate(cur.getDate() + 1);
  }
  return dias;
}

// Estado temporal del viaje para el hero: { label, pct }
function tripProgress(dias) {
  if (!dias.length) return null;
  const hoy = isoHoy();
  const n = dias.length;
  if (hoy < dias[0]) {
    const diff = Math.round((new Date(`${dias[0]}T00:00:00`) - new Date(`${hoy}T00:00:00`)) / 86400000);
    return { label: diff === 1 ? 'Empieza mañana' : `Empieza en ${diff} días`, pct: 0 };
  }
  if (hoy > dias[n - 1]) return { label: `Terminó · ${n} día${n !== 1 ? 's' : ''}`, pct: 100 };
  const i = dias.indexOf(hoy) + 1;
  return { label: `Día ${i} de ${n}`, pct: Math.round((i / n) * 100) };
}

// ── Tab Gastos ──────────────────────────────
function TabGastos({ viaje, gastos, pagos, currentUserId, onGastoDeleted, onRefresh, onAdd, onEdit }) {
  const addToast = useToast();
  const activo = viaje.estado === 'activo';
  const [q, setQ] = useState('');
  const [pagador, setPagador] = useState(null);

  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase();
    return gastos.filter(g => (!pagador || g.pagadoPor === pagador) && (!s || g.objeto?.toLowerCase().includes(s) || g.pagadorNombre?.toLowerCase().includes(s)));
  }, [gastos, q, pagador]);
  const groups = groupGastos(filtrados);

  const handleDelete = async (g) => {
    if (!window.confirm(`¿Eliminar "${g.objeto}"?`)) return;
    try {
      await viajeGastosService.eliminarGasto(g.id);
      addToast('Gasto eliminado', 'success');
      onGastoDeleted();
    } catch {
      addToast('Error al eliminar', 'error');
    }
  };

  return (
    <div className="vd-gastos-layout">
      <div className="vd-gastos-main">
        {gastos.length > 0 && (
          <div className="vd-toolbar">
            <label className="vd-search">
              <LuSearch size={16} aria-hidden="true" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar gasto o persona…" aria-label="Buscar gasto" />
              {q && <button type="button" onClick={() => setQ('')} aria-label="Limpiar búsqueda"><LuX size={14} /></button>}
            </label>
            {viaje.participantes.length > 1 && (
              <div className="vd-filter-chips" role="group" aria-label="Filtrar por quién pagó">
                <button type="button" className={`vd-chip${!pagador ? ' is-on' : ''}`} onClick={() => setPagador(null)}>Todos</button>
                {viaje.participantes.map(p => (
                  <button key={p.userId} type="button" className={`vd-chip${pagador === p.userId ? ' is-on' : ''}`}
                    onClick={() => setPagador(v => v === p.userId ? null : p.userId)}>
                    <i style={{ background: getColor(viaje.participantes, p.userId) }} />{firstName(p.nombre)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {gastos.length === 0 ? (
          <div className="vd-empty">
            <div className="vd-empty-icon"><LuReceipt size={30} /></div>
            <div className="vd-empty-title">Sin gastos todavía</div>
            <p className="vd-empty-sub">Cargá el primer gasto y la app reparte las cuentas entre todos.</p>
            {activo && <button type="button" className="vd-btn-primary" onClick={onAdd}><LuPlus size={16} /> Agregar gasto</button>}
          </div>
        ) : groups.length === 0 ? (
          <div className="vd-empty is-sm">
            <div className="vd-empty-title">Nada coincide con la búsqueda</div>
          </div>
        ) : (
          groups.map(grp => (
            <section key={grp.key} className="vd-day">
              <header className="vd-day-head">
                <span className="vd-day-label">{grp.label}</span>
                <span className="vd-day-count">{grp.items.length}</span>
                <span className="vd-day-total">${money(grp.total)}</span>
              </header>
              <div className="vd-day-list">
                {grp.items.map(item => {
                  const n = item.participantes.length || viaje.participantes.length;
                  const solo = item.modoSplit === 'solo';
                  // RLS vg_update: solo quien pagó puede editar el gasto.
                  const editable = activo && item.pagadoPor === currentUserId;
                  return (
                    <div
                      key={item.id}
                      className={`vd-gasto${editable ? ' is-editable' : ''}`}
                      {...(editable ? {
                        role: 'button',
                        tabIndex: 0,
                        title: 'Editar gasto',
                        'aria-label': `Editar ${item.objeto}`,
                        onClick: () => onEdit(item),
                        onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onEdit(item); } },
                      } : {})}
                    >
                      <Avatar name={item.pagadorNombre} color={getColor(viaje.participantes, item.pagadoPor)} size={38} />
                      <div className="vd-gasto-body">
                        <div className="vd-gasto-objeto">{item.objeto}</div>
                        <div className="vd-gasto-meta">
                          Pagó <b>{firstName(item.pagadorNombre)}</b>
                          <span className="vd-dot" />
                          {solo ? 'Gasto individual' : <><LuUsers size={12} aria-hidden="true" /> entre {n}</>}
                        </div>
                      </div>
                      <div className="vd-gasto-right">
                        <div className="vd-gasto-monto">{getCurrencySymbol(item.moneda)}{money(item.precio)}</div>
                        {!solo && n > 1 && <div className="vd-gasto-ppp">{getCurrencySymbol(item.moneda)}{money(item.precio / n)} c/u</div>}
                      </div>
                      {activo && (
                        <button type="button" className="vd-row-del" onClick={(e) => { e.stopPropagation(); handleDelete(item); }} title="Eliminar" aria-label={`Eliminar ${item.objeto}`}>
                          <LuTrash2 size={15} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
      <aside className="vd-gastos-aside">
        <div className="vd-card vd-aside-card">
          <div className="vd-card-head"><LuScale size={16} aria-hidden="true" /> Balance</div>
          <TabBalance viaje={viaje} gastos={gastos} pagos={pagos} onRefresh={onRefresh} compact />
        </div>
      </aside>
    </div>
  );
}

// ── Tab Balance ─────────────────────────────
function TabBalance({ viaje, gastos, pagos, onRefresh, compact = false }) {
  const [pagoModal, setPagoModal] = useState(null);
  const { porPersona, liquidacion } = viajeGastosService.calcularBalance(gastos, viaje.participantes, pagos);
  const maxTotal = Math.max(...porPersona.map(p => p.total), 1);
  const activo = viaje.estado === 'activo';
  const nombreDe = (uid) => viaje.participantes.find(x => x.userId === uid)?.nombre || uid.slice(0, 8);

  const personas = (
    <div className="vd-bal-col">
      <div className="vd-section-label">Cuánto puso cada uno</div>
      <div className="vd-people">
        {porPersona.map(p => {
          const color = getColor(viaje.participantes, p.userId);
          const cls = p.neto > 0.01 ? 'pos' : p.neto < -0.01 ? 'neg' : 'zero';
          const sign = cls === 'pos' ? '+' : cls === 'neg' ? '−' : '';
          return (
            <div key={p.userId} className="vd-person">
              <Avatar name={p.nombre} color={color} size={compact ? 32 : 40} />
              <div className="vd-person-body">
                <div className="vd-person-top">
                  <span className="vd-person-name">{p.nombre}</span>
                  <span className={`vd-neto ${cls}`}>{sign}${money(Math.abs(p.neto))}</span>
                </div>
                <div className="vd-bar"><div className="vd-bar-fill" style={{ width: `${(p.total / maxTotal) * 100}%`, background: color }} /></div>
                <div className="vd-person-sub">
                  <span>Pagó ${money(p.total)}</span>
                  <span>{cls === 'pos' ? 'le deben' : cls === 'neg' ? 'debe' : 'al día'}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const transfers = (
    <div className="vd-bal-col">
      {liquidacion.length > 0 ? (
        <>
          <div className="vd-section-label">Para quedar a mano</div>
          <div className="vd-transfers">
            {liquidacion.map(t => (
              <div key={`${t.de}-${t.hacia}`} className="vd-transfer">
                <div className="vd-transfer-people">
                  <Avatar name={t.deNombre} color={getColor(viaje.participantes, t.de)} size={30} />
                  <span className="vd-transfer-names">
                    <b>{firstName(t.deNombre)}</b>
                    <span className="vd-transfer-arrow"><LuArrowRight size={13} /></span>
                    <b>{firstName(t.haciaNombre)}</b>
                  </span>
                  <Avatar name={t.haciaNombre} color={getColor(viaje.participantes, t.hacia)} size={30} />
                </div>
                <div className="vd-transfer-bottom">
                  <span className="vd-transfer-monto">${money(t.monto)}</span>
                  {activo && (
                    <button className="vd-btn-soft" onClick={() => setPagoModal(t)}>
                      <LuHandCoins size={14} /> Registrar pago
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : porPersona.length > 0 ? (
        <div className="vd-saldado">
          <span className="vd-saldado-icon"><LuCircleCheckBig size={26} /></span>
          <div>
            <div className="vd-saldado-title">Todo saldado</div>
            <div className="vd-saldado-sub">Nadie le debe nada a nadie.</div>
          </div>
        </div>
      ) : null}

      {pagos.length > 0 && (
        <>
          <div className="vd-section-label">Pagos registrados</div>
          <div className="vd-pagos">
            {pagos.map(p => (
              <div key={p.id} className="vd-pago">
                <span className="vd-pago-ic"><LuCheck size={13} /></span>
                <span className="vd-pago-names">{firstName(nombreDe(p.pagadorId))} <LuArrowRight size={12} /> {firstName(nombreDe(p.receptorId))}</span>
                <span className="vd-pago-monto">${money(p.monto)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className={compact ? 'vd-balance is-compact' : 'vd-balance'}>
      {porPersona.length === 0 ? (
        <div className="vd-empty is-sm"><div className="vd-empty-title">Sin movimientos todavía</div></div>
      ) : (
        <>{personas}{transfers}</>
      )}
      <RegistrarPagoModal
        visible={!!pagoModal}
        onClose={() => setPagoModal(null)}
        onSuccess={() => { setPagoModal(null); onRefresh(); }}
        viaje={viaje}
        transaccion={pagoModal}
      />
    </div>
  );
}

// ── Tab Calendario ──────────────────────────
function TabCalendario({ viaje, currentUserId, activo }) {
  const addToast = useToast();
  const dias = useMemo(() => computeDias(viaje.fechaDesde, viaje.fechaHasta), [viaje.fechaDesde, viaje.fechaHasta]);
  const hoy = isoHoy();
  const [selectedDia, setSelectedDia] = useState(() => (dias.includes(hoy) ? hoy : dias[0] || null));
  const queryClient = useQueryClient();
  const { data: actividades = EMPTY, isPending: loading, error } = useQuery(viajeQueryOptions.actividades(viaje.id));
  const [actividadModal, setActividadModal] = useState(false);
  const selRef = useRef(null);

  useEffect(() => {
    if (!selectedDia || !dias.includes(selectedDia)) setSelectedDia(dias.includes(hoy) ? hoy : dias[0] || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dias]);

  useEffect(() => {
    if (error) addToast('Error al cargar el calendario', 'error');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  useEffect(() => { selRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [selectedDia]);

  const porDia = useMemo(() => {
    const m = {};
    for (const a of actividades) m[a.fecha] = (m[a.fecha] || 0) + 1;
    return m;
  }, [actividades]);

  const cargar = () => queryClient.invalidateQueries({ queryKey: qk.viajeActividades(viaje.id) });

  const handleEliminar = async (act) => {
    if (!window.confirm(`¿Eliminar "${act.titulo}"?`)) return;
    try {
      await viajeActividadesService.eliminar(act.id);
      addToast('Actividad eliminada', 'success');
      cargar();
    } catch {
      addToast('Error al eliminar', 'error');
    }
  };

  const handleSaveActividad = async (data) => {
    const editando = actividadModal && typeof actividadModal === 'object';
    try {
      if (editando) {
        await viajeActividadesService.editar(actividadModal.id, data);
        addToast('Actividad actualizada', 'success');
      } else {
        await viajeActividadesService.crear(viaje.id, data, currentUserId);
        addToast('Actividad agregada', 'success');
      }
      setActividadModal(false);
      cargar();
    } catch {
      addToast(editando ? 'Error al actualizar la actividad' : 'Error al agregar la actividad', 'error');
      throw new Error('save failed');
    }
  };

  if (dias.length === 0) {
    return (
      <div className="vd-empty">
        <div className="vd-empty-icon"><LuCalendar size={30} /></div>
        <div className="vd-empty-title">Sin fechas configuradas</div>
        <p className="vd-empty-sub">Editá el viaje y agregá fecha de inicio y fin para armar el itinerario.</p>
      </div>
    );
  }

  const idx = dias.indexOf(selectedDia);
  const selDate = new Date(`${selectedDia}T00:00:00`);
  const actividadesDelDia = actividades
    .filter(a => a.fecha === selectedDia)
    .sort((a, b) => (a.hora || '99:99').localeCompare(b.hora || '99:99'));
  const go = (d) => { const j = idx + d; if (j >= 0 && j < dias.length) setSelectedDia(dias[j]); };

  return (
    <div className="vd-cal">
      <nav className="vd-cal-days" aria-label="Días del viaje">
        {dias.map((dia, i) => {
          const d = new Date(`${dia}T00:00:00`);
          const sel = dia === selectedDia;
          const count = porDia[dia] || 0;
          return (
            <button
              key={dia}
              ref={sel ? selRef : undefined}
              className={`vd-cal-day${sel ? ' is-sel' : ''}${dia === hoy ? ' is-today' : ''}${dia < hoy ? ' is-past' : ''}`}
              onClick={() => setSelectedDia(dia)}
              aria-current={sel ? 'date' : undefined}
            >
              <span className="vd-cal-day-num">{d.getDate()}</span>
              <span className="vd-cal-day-txt">
                <span className="vd-cal-day-dow">{d.toLocaleDateString('es-AR', { weekday: 'short' })}{dia === hoy && <em>Hoy</em>}</span>
                <span className="vd-cal-day-sub">Día {i + 1}</span>
              </span>
              {count > 0 && <span className="vd-cal-day-count">{count}</span>}
            </button>
          );
        })}
      </nav>

      <div className="vd-cal-main">
        <header className="vd-cal-head">
          <button type="button" className="vd-icon-btn" onClick={() => go(-1)} disabled={idx <= 0} aria-label="Día anterior"><LuArrowLeft size={16} /></button>
          <div className="vd-cal-head-txt">
            <h2>{selDate.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            <span>Día {idx + 1} de {dias.length} · {actividadesDelDia.length} actividad{actividadesDelDia.length !== 1 ? 'es' : ''}</span>
          </div>
          <button type="button" className="vd-icon-btn" onClick={() => go(1)} disabled={idx >= dias.length - 1} aria-label="Día siguiente"><LuArrowRight size={16} /></button>
          {activo && (
            <button type="button" className="vd-btn-primary" onClick={() => setActividadModal(true)}>
              <LuPlus size={16} /> Actividad
            </button>
          )}
        </header>

        {loading ? (
          <div className="vd-empty is-sm"><div className="vd-empty-sub">Cargando…</div></div>
        ) : actividadesDelDia.length === 0 ? (
          <div className="vd-empty is-day">
            <div className="vd-empty-icon"><LuCalendarDays size={28} /></div>
            <div className="vd-empty-title">Día libre</div>
            <p className="vd-empty-sub">Todavía no hay planes para este día.</p>
            {activo && <button type="button" className="vd-btn-soft" onClick={() => setActividadModal(true)}><LuPlus size={14} /> Planear algo</button>}
          </div>
        ) : (
          <ol key={selectedDia} className="vd-timeline">
            {actividadesDelDia.map(act => (
              <li key={act.id} className="vd-tl-item">
                <div className="vd-tl-time">{act.hora ? act.hora.slice(0, 5) : <span>Todo el día</span>}</div>
                <div className="vd-tl-rail" aria-hidden="true"><span /></div>
                <div
                  className={`vd-tl-card${activo ? ' is-editable' : ''}`}
                  onClick={() => activo && setActividadModal(act)}
                  role={activo ? 'button' : undefined}
                  tabIndex={activo ? 0 : undefined}
                  onKeyDown={e => { if (activo && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setActividadModal(act); } }}
                >
                  <div className="vd-tl-title">{act.titulo}</div>
                  {act.ubicacion && <div className="vd-tl-meta"><LuMapPin size={13} aria-hidden="true" /> {act.ubicacion}</div>}
                  {act.nota && <div className="vd-tl-note">{act.nota}</div>}
                  {activo && (
                    <div className="vd-tl-actions">
                      <span className="vd-tl-edit"><LuPencil size={13} /></span>
                      <button className="vd-row-del" onClick={e => { e.stopPropagation(); handleEliminar(act); }} title="Eliminar" aria-label={`Eliminar ${act.titulo}`}>
                        <LuTrash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {actividadModal && (
        <AgregarActividadModal
          fecha={selectedDia}
          actividad={typeof actividadModal === 'object' ? actividadModal : null}
          onClose={() => setActividadModal(false)}
          onSave={handleSaveActividad}
        />
      )}
    </div>
  );
}

// ── Tab Notas ───────────────────────────────
const norm = (t) => (t ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function TabNotas({ viaje, currentUserId }) {
  const addToast = useToast();
  const activo = viaje.estado === 'activo';
  const queryClient = useQueryClient();
  const { data, isPending: loadingNotas } = useQuery(viajeQueryOptions.notas(viaje.id));
  const checklist = data?.checklist ?? EMPTY;
  const notas = data?.notas ?? EMPTY;
  const [nuevoItem, setNuevoItem] = useState('');
  const [nuevaNota, setNuevaNota] = useState('');
  const [qItem, setQItem] = useState('');
  const [checklistTab, setChecklistTab] = useState('general'); // 'general' | 'personal'
  const [busy, setBusy] = useState(false);

  const cargar = () => queryClient.invalidateQueries({ queryKey: qk.viajeNotas(viaje.id) });

  useEffect(() => {
    const channel = viajeNotasService.subscribeChecklist(viaje.id, () => {
      queryClient.invalidateQueries({ queryKey: qk.viajeNotas(viaje.id) });
    });
    return () => { channel.unsubscribe(); };
  }, [viaje.id, queryClient]);

  const handleToggle = async (item) => {
    const marcar = !(item.completadosPor ?? []).includes(currentUserId);
    try {
      await viajeNotasService.toggleItem(item.id, currentUserId, marcar);
      queryClient.setQueryData(qk.viajeNotas(viaje.id), (prev) => prev && ({
        ...prev,
        checklist: prev.checklist.map(i => i.id === item.id ? {
          ...i,
          completadosPor: marcar
            ? [...new Set([...(i.completadosPor || []), currentUserId])]
            : (i.completadosPor || []).filter(id => id !== currentUserId),
        } : i),
      }));
    } catch { addToast('Error al actualizar', 'error'); }
  };

  const handleAgregarItem = async (e) => {
    e?.preventDefault();
    if (!nuevoItem.trim() || busy) return;
    if (checklist.some(i => i.tipo === checklistTab && norm(i.texto) === norm(nuevoItem))) {
      addToast(`"${nuevoItem.trim()}" ya está en la lista`, 'error');
      return;
    }
    setBusy(true);
    try {
      await viajeNotasService.agregarItem(viaje.id, nuevoItem.trim(), currentUserId, checklistTab);
      setNuevoItem('');
      cargar();
    } catch { addToast('Error al agregar', 'error'); }
    finally { setBusy(false); }
  };

  const handleEliminarItem = async (id) => {
    try { await viajeNotasService.eliminarItem(id); cargar(); }
    catch { addToast('Error al eliminar', 'error'); }
  };

  const handleAgregarNota = async () => {
    if (!nuevaNota.trim() || busy) return;
    setBusy(true);
    try {
      await viajeNotasService.agregarNota(viaje.id, nuevaNota.trim(), currentUserId);
      setNuevaNota('');
      cargar();
    } catch { addToast('Error al agregar', 'error'); }
    finally { setBusy(false); }
  };

  const handleEliminarNota = async (id) => {
    if (!window.confirm('¿Eliminar la nota?')) return;
    try { await viajeNotasService.eliminarNota(id); cargar(); }
    catch { addToast('Error al eliminar', 'error'); }
  };

  if (loadingNotas) return <div className="vd-empty is-sm"><div className="vd-empty-sub">Cargando…</div></div>;

  const isDone = (item) => {
    const cp = item.completadosPor ?? [];
    if (item.tipo === 'personal') return cp.includes(currentUserId);
    return viaje.participantes.length > 0 && viaje.participantes.every(p => cp.includes(p.userId));
  };
  const qi = norm(nuevoItem) || norm(qItem);
  const checklistTipo = checklist.filter(item => item.tipo === checklistTab);
  const yaExiste = !!norm(nuevoItem) && checklistTipo.some(i => norm(i.texto) === norm(nuevoItem));
  const checklistFiltrado = (qi ? checklistTipo.filter(i => norm(i.texto).includes(qi)) : checklistTipo)
    .sort((a, b) => Number(isDone(a)) - Number(isDone(b)));
  const hechos = checklistTipo.filter(isDone).length;
  const pct = checklistTipo.length ? Math.round((hechos / checklistTipo.length) * 100) : 0;
  const countTipo = (t) => checklist.filter(i => i.tipo === t).length;

  return (
    <div className="vd-notas">
      {/* Checklist */}
      <section className="vd-card vd-check-card">
        <header className="vd-card-head">
          <LuListChecks size={16} aria-hidden="true" /> Qué llevar
          <span className="vd-card-head-aside">{hechos}/{checklistTipo.length} listos</span>
        </header>
        <div className="vd-progress" aria-hidden="true"><div style={{ width: `${pct}%` }} /></div>

        <div className="vd-seg" role="tablist" aria-label="Tipo de lista">
          {[['general', 'Del grupo'], ['personal', 'Mía']].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={checklistTab === k} className={`vd-seg-btn${checklistTab === k ? ' is-on' : ''}`} onClick={() => setChecklistTab(k)}>
              {label} <span>{countTipo(k)}</span>
            </button>
          ))}
        </div>

        {activo && (
          <form className="vd-add-row" onSubmit={handleAgregarItem}>
            <input
              className="vd-input"
              placeholder={checklistTab === 'general' ? 'Agregar a la lista del grupo…' : 'Agregar a mi lista…'}
              value={nuevoItem}
              onChange={e => setNuevoItem(e.target.value)}
              aria-label="Nuevo ítem"
            />
            <button type="submit" className="vd-add-btn" disabled={!nuevoItem.trim() || busy} aria-label="Agregar ítem"><LuPlus size={18} /></button>
          </form>
        )}
        {activo && yaExiste && (
          <div className="vd-dup-hint" role="alert">Ya está en la lista</div>
        )}

        {checklistTipo.length > 0 && (
          <label className="vd-search">
            <LuSearch size={16} aria-hidden="true" />
            <input value={qItem} onChange={e => setQItem(e.target.value)} placeholder="Buscar en la lista…" aria-label="Buscar ítem" />
            {qItem && <button type="button" onClick={() => setQItem('')} aria-label="Limpiar búsqueda"><LuX size={14} /></button>}
          </label>
        )}

        <ul className="vd-checklist">
          {checklistFiltrado.map(item => {
            const completadosPor = item.completadosPor ?? [];
            const completadoPorMi = completadosPor.includes(currentUserId);
            const pendientes = viaje.participantes.filter(p => !completadosPor.includes(p.userId));
            const completo = isDone(item);
            const parcial = !completo && completadoPorMi;
            return (
              <li key={item.id} className={`vd-check${completo ? ' is-done' : ''}`}>
                <button type="button" className="vd-check-main" onClick={() => handleToggle(item)} aria-pressed={completadoPorMi}>
                  <span className={`vd-checkbox${completo ? ' is-done' : parcial ? ' is-partial' : ''}`}>{(completo || parcial) && <LuCheck size={13} strokeWidth={3} />}</span>
                  <span className="vd-check-body">
                    <span className="vd-check-text">{item.texto}</span>
                    {item.tipo === 'general' && !completo && completadosPor.length > 0 && (
                      <span className="vd-check-wait">Falta: {pendientes.map(p => firstName(p.nombre)).join(', ')}</span>
                    )}
                  </span>
                  {item.tipo === 'general' && (
                    <span className="vd-check-who">
                      {viaje.participantes.map(p => (
                        <i key={p.userId} title={p.nombre} className={completadosPor.includes(p.userId) ? 'on' : ''} style={{ '--c': getColor(viaje.participantes, p.userId) }} />
                      ))}
                    </span>
                  )}
                </button>
                {item.createdBy === currentUserId && activo && (
                  <button className="vd-row-del" onClick={() => handleEliminarItem(item.id)} aria-label={`Eliminar ${item.texto}`}>
                    <LuTrash2 size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {checklistFiltrado.length === 0 && (
          <div className="vd-empty is-sm">
            <div className="vd-empty-sub">{checklistTipo.length > 0 ? 'Ningún ítem coincide.' : checklistTab === 'general' ? 'La lista del grupo está vacía.' : 'Tu lista está vacía.'}</div>
          </div>
        )}
      </section>

      {/* Notas */}
      <section className="vd-card vd-notes-card">
        <header className="vd-card-head">
          <LuStickyNote size={16} aria-hidden="true" /> Notas del grupo
          <span className="vd-card-head-aside">{notas.length}</span>
        </header>

        {activo && (
          <div className="vd-composer">
            <textarea
              className="vd-input"
              placeholder="Direcciones, reservas, horarios, ideas…"
              value={nuevaNota}
              onChange={e => setNuevaNota(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); handleAgregarNota(); } }}
              rows={3}
              aria-label="Nueva nota"
            />
            <div className="vd-composer-foot">
              <span>Ctrl + Enter para publicar</span>
              <button type="button" className="vd-btn-primary is-sm" onClick={handleAgregarNota} disabled={!nuevaNota.trim() || busy}>
                <LuSend size={14} /> Publicar
              </button>
            </div>
          </div>
        )}

        {notas.length === 0 ? (
          <div className="vd-empty is-sm">
            <div className="vd-empty-sub">Sin notas todavía.</div>
          </div>
        ) : (
          <div className="vd-notes">
            {notas.map(nota => {
              const color = getColor(viaje.participantes, nota.createdBy);
              return (
                <article key={nota.id} className="vd-note" style={{ '--c': color }}>
                  <header className="vd-note-head">
                    <Avatar name={nota.autorNombre} color={color} size={26} />
                    <span className="vd-note-autor">{nota.autorNombre}</span>
                    <time className="vd-note-ts">{new Date(nota.createdAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}</time>
                    {nota.createdBy === currentUserId && activo && (
                      <button className="vd-row-del" onClick={() => handleEliminarNota(nota.id)} aria-label="Eliminar nota">
                        <LuTrash2 size={13} />
                      </button>
                    )}
                  </header>
                  <p className="vd-note-text">{nota.texto}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// ── Main page ───────────────────────────────
export default function ViajeDetallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const addToast = useToast();
  const { user } = useAuth();

  const queryClient = useQueryClient();
  const viajeQuery = useQuery(viajeQueryOptions.viaje(id));
  const gastosQuery = useQuery(viajeQueryOptions.gastos(id));
  const pagosQuery = useQuery(viajeQueryOptions.pagos(id));
  const actividadesQuery = useQuery(viajeQueryOptions.actividades(id));
  const notasQuery = useQuery(viajeQueryOptions.notas(id));
  const viaje = viajeQuery.data ?? null;
  const gastos = gastosQuery.data ?? EMPTY;
  const pagos = pagosQuery.data ?? EMPTY;
  const loading = viajeQuery.isPending || gastosQuery.isPending || pagosQuery.isPending;
  const loadError = viajeQuery.error || gastosQuery.error || pagosQuery.error;
  const [tabIdx, setTabIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [galeriaModal, setGaleriaModal] = useState(false);
  const [gastoModal, setGastoModal] = useState(false);
  const [gastoEdit, setGastoEdit] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (loadError) addToast('Error al cargar el viaje', 'error');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadError]);

  const invalidar = (...keys) => Promise.all(keys.map(queryKey => queryClient.invalidateQueries({ queryKey })));
  const invalidarViaje = () => invalidar(qk.viaje(id), ['viajes']);
  const invalidarGastos = () => invalidar(qk.viajeGastos(id));
  const invalidarPagos = () => invalidar(qk.viajePagos(id));
  const invalidarCierre = () => invalidar(qk.viaje(id), qk.viajeGastos(id), qk.viajePagos(id), ['viajes'], ['gastos']);

  // Cerrar menú con click afuera o Escape
  useEffect(() => {
    const handler = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', handler); document.removeEventListener('keydown', onKey); };
  }, []);

  const handleCerrar = async () => {
    setMenuOpen(false);
    if (!window.confirm('¿Cerrar el viaje? Se generarán los gastos de resumen para cada participante.')) return;
    try {
      await viajesService.cerrar(id);
      addToast('Viaje cerrado', 'success');
      invalidarCierre();
    } catch (e) {
      addToast(e.message || 'Error al cerrar el viaje', 'error');
    }
  };

  const handleReabrir = async () => {
    setMenuOpen(false);
    if (!window.confirm('¿Reabrir el viaje? Se eliminarán los gastos de resumen generados.')) return;
    try {
      await viajesService.reabrir(id);
      addToast('Viaje reabierto', 'success');
      invalidarCierre();
    } catch {
      addToast('Error al reabrir el viaje', 'error');
    }
  };

  const handleEliminar = async () => {
    setMenuOpen(false);
    if (!window.confirm('¿Eliminar este viaje? Esta acción no se puede deshacer.')) return;
    try {
      await viajesService.eliminar(id);
      addToast('Viaje eliminado', 'success');
      queryClient.invalidateQueries({ queryKey: ['viajes'] });
      navigate('/viajes');
    } catch {
      addToast('Error al eliminar', 'error');
    }
  };

  const handleEditSave = async (titulo, emoji, _participanteIds, fechaDesde, fechaHasta) => {
    try {
      await viajesService.editarViaje(id, { titulo, emoji, fechaDesde, fechaHasta });
      setEditModal(false);
      addToast('Viaje actualizado', 'success');
      invalidarViaje();
    } catch {
      addToast('Error al actualizar', 'error');
      throw new Error('edit failed');
    }
  };

  const handleSaveGasto = async (gastoData, splitConfig) => {
    try {
      await viajeGastosService.agregarGasto(viaje.id, gastoData, splitConfig, viaje.participantes);
      setGastoModal(false);
      addToast('Gasto agregado', 'success');
      invalidarGastos();
    } catch {
      addToast('Error al agregar el gasto', 'error');
      throw new Error('save failed');
    }
  };

  const handleEditGasto = async (gastoData, splitConfig) => {
    try {
      await viajeGastosService.editarGasto(gastoEdit.id, gastoData, splitConfig, viaje.participantes);
      setGastoEdit(null);
      addToast('Gasto actualizado', 'success');
      invalidarGastos();
    } catch {
      addToast('Error al editar el gasto', 'error');
      throw new Error('edit failed');
    }
  };

  const handleImagenSave = async (imagenUrl) => {
    await viajesService.editarViaje(id, { imagenUrl });
    addToast(imagenUrl ? 'Imagen actualizada' : 'Imagen eliminada', 'success');
    invalidarViaje();
  };

  if (loading) return <ViajeDetalleSkeleton />;
  if (!viaje) return null;

  const activo = viaje.estado === 'activo';
  const rango = formatRangoFechas(viaje.fechaDesde, viaje.fechaHasta);
  const dias = computeDias(viaje.fechaDesde, viaje.fechaHasta);
  const progress = tripProgress(dias);
  const totalGastado = gastos.reduce((s, g) => s + g.precio, 0);
  const porPersona = viaje.participantes.length > 0 ? totalGastado / viaje.participantes.length : 0;
  const { porPersona: balances, liquidacion } = viajeGastosService.calcularBalance(gastos, viaje.participantes, pagos);
  const miBalance = balances.find(p => p.userId === user?.id)?.neto ?? 0;
  const transcurridos = dias.length ? Math.max(1, Math.min(dias.length, dias.filter(d => d <= isoHoy()).length || dias.length)) : 0;
  const porDia = transcurridos ? totalGastado / transcurridos : 0;
  const visibleParticipants = viaje.participantes.slice(0, MAX_AVATARS);
  const overflowCount = viaje.participantes.length - MAX_AVATARS;
  const balanceClass = miBalance > 0.01 ? 'pos' : miBalance < -0.01 ? 'neg' : '';
  const checklistPend = (notasQuery.data?.checklist ?? []).filter(i => i.tipo === 'general' && !viaje.participantes.every(p => (i.completadosPor ?? []).includes(p.userId))).length;
  const tabCounts = [gastos.length, actividadesQuery.data?.length ?? 0, checklistPend];
  const fmt = (n) => money(n);

  return (
    <div className="viaje-detalle-wrap">
      <Header />
      <main className="viaje-detalle-main">
        <div className="vd-container">
          {/* ── Hero ── */}
          <section
            className={`vd-hero${viaje.imagenUrl ? ' has-img' : ''}`}
            style={viaje.imagenUrl ? { '--vd-img': `url(${viaje.imagenUrl}?w=1600&q=70)` } : undefined}
          >
            <span className="vd-hero-deco" aria-hidden="true">{viaje.emoji}</span>
            <div className="vd-hero-top">
              <Link to="/viajes" className="vd-icon-btn is-glass" aria-label="Volver a viajes" title="Volver">
                <LuArrowLeft size={18} />
              </Link>
              <div className="vd-hero-actions">
                {activo && (
                  <button type="button" className="vd-btn-primary" onClick={() => setGastoModal(true)}>
                    <LuPlus size={16} aria-hidden="true" /> Agregar gasto
                  </button>
                )}
                <div className="vd-menu-wrap" ref={menuRef}>
                  <button className="vd-icon-btn is-glass" onClick={() => setMenuOpen(o => !o)} aria-label="Opciones del viaje" aria-expanded={menuOpen} aria-haspopup="menu">
                    <LuEllipsisVertical size={18} />
                  </button>
                  {menuOpen && (
                    <div className="vd-menu" role="menu">
                      <button role="menuitem" className="vd-menu-item" onClick={() => { setMenuOpen(false); setEditModal(true); }}>
                        <LuPencil size={15} /> Editar viaje
                      </button>
                      <button role="menuitem" className="vd-menu-item" onClick={() => { setMenuOpen(false); setGaleriaModal(true); }}>
                        <LuImage size={15} /> Cambiar portada
                      </button>
                      {activo ? (
                        <button role="menuitem" className="vd-menu-item" onClick={handleCerrar}><LuLock size={15} /> Cerrar viaje</button>
                      ) : (
                        <button role="menuitem" className="vd-menu-item" onClick={handleReabrir}><LuLockOpen size={15} /> Reabrir viaje</button>
                      )}
                      <div className="vd-menu-sep" />
                      <button role="menuitem" className="vd-menu-item is-danger" onClick={handleEliminar}>
                        <LuTrash2 size={15} /> Eliminar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="vd-hero-body">
              <span className="vd-hero-emoji" aria-hidden="true">{viaje.emoji}</span>
              <div className="vd-hero-info">
                <div className="vd-hero-chips">
                  <span className={`vd-pill${activo ? ' is-live' : ''}`}>
                    {activo ? <><i /> En curso</> : <><LuLock size={11} aria-hidden="true" /> Finalizado</>}
                  </span>
                  {rango && <span className="vd-pill"><LuCalendar size={12} aria-hidden="true" /> {rango}</span>}
                </div>
                <h1>{viaje.titulo}</h1>
                <div className="vd-hero-people">
                  <span className="vd-stack">
                    {visibleParticipants.map((p) => (
                      <Avatar key={p.userId} name={p.nombre} color={getColor(viaje.participantes, p.userId)} size={30} />
                    ))}
                    {overflowCount > 0 && <span className="vd-avatar is-more" style={{ width: 30, height: 30, fontSize: 11 }}>+{overflowCount}</span>}
                  </span>
                  <span>{viaje.participantes.map(p => firstName(p.nombre)).slice(0, 3).join(', ')}{viaje.participantes.length > 3 ? ` y ${viaje.participantes.length - 3} más` : ''}</span>
                </div>
              </div>
              {progress && (
                <div className="vd-hero-progress">
                  <span>{progress.label}</span>
                  <div className="vd-hero-progress-bar"><div style={{ width: `${progress.pct}%` }} /></div>
                </div>
              )}
            </div>
          </section>

          {/* ── KPIs ── */}
          <div className="vd-kpis">
            <div className="vd-kpi">
              <span className="vd-kpi-ic" style={{ '--c': 'var(--color-primary)' }}><LuWallet size={18} /></span>
              <div className="vd-kpi-label">Total del viaje</div>
              <div className="vd-kpi-value">$<CountUp value={totalGastado} format={fmt} /></div>
              <div className="vd-kpi-sub">{gastos.length} gasto{gastos.length !== 1 ? 's' : ''}</div>
            </div>
            <div className="vd-kpi">
              <span className="vd-kpi-ic" style={{ '--c': 'var(--color-info)' }}><LuUsers size={18} /></span>
              <div className="vd-kpi-label">Por persona</div>
              <div className="vd-kpi-value">$<CountUp value={porPersona} format={fmt} /></div>
              <div className="vd-kpi-sub">{viaje.participantes.length} persona{viaje.participantes.length !== 1 ? 's' : ''}</div>
            </div>
            <div className="vd-kpi">
              <span className="vd-kpi-ic" style={{ '--c': 'var(--color-warning)' }}><LuTrendingUp size={18} /></span>
              <div className="vd-kpi-label">Promedio por día</div>
              <div className="vd-kpi-value">{dias.length ? <>$<CountUp value={porDia} format={fmt} /></> : '—'}</div>
              <div className="vd-kpi-sub">{dias.length ? `${transcurridos} día${transcurridos !== 1 ? 's' : ''} contados` : 'Sin fechas'}</div>
            </div>
            <div className={`vd-kpi is-balance ${balanceClass}`}>
              <span className="vd-kpi-ic" style={{ '--c': balanceClass === 'neg' ? 'var(--color-error)' : 'var(--color-success)' }}><LuScale size={18} /></span>
              <div className="vd-kpi-label">Tu balance</div>
              <div className="vd-kpi-value">{miBalance > 0.01 ? '+' : miBalance < -0.01 ? '−' : ''}$<CountUp value={Math.abs(miBalance)} format={fmt} /></div>
              <div className="vd-kpi-sub">{miBalance > 0.01 ? 'Te deben' : miBalance < -0.01 ? 'Debés' : 'Estás al día'}</div>
            </div>
          </div>

          {!activo && (
            <div className="vd-readonly">
              <LuLock size={14} /> Viaje cerrado · solo lectura. Reabrilo desde el menú para hacer cambios.
            </div>
          )}

          {/* ── Tabs ── */}
          <div className="vd-tabs" role="tablist" style={{ '--i': tabIdx }}>
            <span className="vd-tabs-ind" aria-hidden="true" />
            {TABS.map(([TabIcon, tab], i) => (
              <button
                key={tab}
                role="tab"
                aria-selected={tabIdx === i}
                className={`vd-tab${tabIdx === i ? ' is-on' : ''}`}
                onClick={() => setTabIdx(i)}
              >
                <TabIcon size={16} aria-hidden="true" />
                <span>{tab}</span>
                {tabCounts[i] > 0 && <span className="vd-tab-count">{tabCounts[i]}</span>}
              </button>
            ))}
          </div>

          <div key={tabIdx} className="vd-tab-panel" role="tabpanel">
            {tabIdx === 0 && (
              <TabGastos viaje={viaje} gastos={gastos} pagos={pagos} currentUserId={user?.id} onGastoDeleted={invalidarGastos} onRefresh={invalidarPagos} onAdd={() => setGastoModal(true)} onEdit={setGastoEdit} />
            )}
            {tabIdx === 1 && (
              <TabCalendario viaje={viaje} currentUserId={user?.id} activo={activo} />
            )}
            {tabIdx === 2 && (
              <TabNotas viaje={viaje} currentUserId={user?.id} />
            )}
          </div>
        </div>
      </main>

      {editModal && (
        <CrearViajeModal
          viaje={viaje}
          onClose={() => setEditModal(false)}
          onSave={handleEditSave}
          currentUserId={user?.id}
          currentUserNombre={user?.user_metadata?.nombre || user?.email}
        />
      )}

      {gastoModal && (
        <ViajeGastoModal
          viaje={viaje}
          currentUserId={user?.id}
          onClose={() => setGastoModal(false)}
          onSave={handleSaveGasto}
        />
      )}

      {gastoEdit && (
        <ViajeGastoModal
          key={gastoEdit.id}
          viaje={viaje}
          gasto={gastoEdit}
          currentUserId={user?.id}
          onClose={() => setGastoEdit(null)}
          onSave={handleEditGasto}
        />
      )}

      {galeriaModal && (
        <ImagenGaleriaModal
          viaje={viaje}
          onClose={() => setGaleriaModal(false)}
          onSave={handleImagenSave}
        />
      )}
    </div>
  );
}
