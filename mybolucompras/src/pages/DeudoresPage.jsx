// src/pages/DeudoresPage.jsx
import { LuCheck, LuClock, LuHandshake, LuArrowDownLeft, LuArrowUpRight } from 'react-icons/lu';
import React, { useState, useMemo } from 'react';
import Header from '../components/Navbar';
import DeudoresSkeleton from '../components/DeudoresSkeleton';
import { useToast } from '../components/Toast';
import { useDeudores } from '../context/DeudoresContext';
import { useData } from '../context/DataContext';
import DeudaModal from '../components/DeudaModal';
import { getCurrencySymbol } from '../utils/formatters';
import { getCuotasRestantes, deudaEntraEsteMes, montoMensualDeuda, costoMensual, totalesDeudas } from '../utils/cuotas';
import { IoAddOutline, IoSearchOutline, IoCheckmarkCircleOutline, IoPencilOutline, IoTrashOutline } from 'react-icons/io5';
import '../styles/deudores.css';
import CountUp from '../components/CountUp';

export default function DeudoresPage() {
  const addToast = useToast();
  const { mydata } = useData();
  const { deudas, loading, agregarDeuda, editarDeuda, marcarPagada, eliminarDeuda } = useDeudores();

  const [modalOpen, setModalOpen] = useState(false);
  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('todos'); // 'todos' | 'cobrar' | 'pagar'
  const [filtroMoneda, setFiltroMoneda] = useState('');
  const [mostrarPagadas, setMostrarPagadas] = useState(false);

  // ── Filtrado ──
  const deudasFiltradas = useMemo(() => {
    return deudas.filter(d => {
      if (!mostrarPagadas && d.pagado) return false;
      if (mostrarPagadas && !d.pagado) return false;
      if (filtroRol === 'cobrar' && !d.esAcreedor) return false;
      if (filtroRol === 'pagar' && d.esAcreedor) return false;
      if (filtroMoneda && d.moneda !== filtroMoneda) return false;
      if (busqueda) {
        const q = busqueda.toLowerCase();
        if (!d.nombre.toLowerCase().includes(q) && !d.descripcion.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [deudas, mostrarPagadas, filtroRol, filtroMoneda, busqueda]);

  // ── Agrupado por nombre ──
  const grupos = useMemo(() => {
    const map = {};
    deudasFiltradas.forEach(d => {
      const key = `${(d.compartidoConUserId || d.nombre.toLowerCase().trim())}__${d.esAcreedor}__${d.moneda}`;
      if (!map[key]) map[key] = { nombre: d.nombre, deudas: [] };
      map[key].deudas.push(d);
    });
    return Object.values(map);
  }, [deudasFiltradas]);

  // ── Totales resumen ──
  // Misma fuente que mobile/dashboard: cuota del mes, neteo por persona+moneda.
  const { totalCobrar, totalPagar } = useMemo(() => {
    const cobrar = {}, pagar = {};
    totalesDeudas(deudasFiltradas, mydata).forEach(t => { (t.lado === 'deben' ? cobrar : pagar)[t.moneda] = t.total; });
    return { totalCobrar: cobrar, totalPagar: pagar };
  }, [deudasFiltradas, mydata]);

  const fmtTotales = (porMoneda) => {
    const items = Object.entries(porMoneda);
    if (items.length === 0) return `${getCurrencySymbol(filtroMoneda || 'ARS')} 0,00`;
    return items.map(([m, v], i) => (
      <React.Fragment key={m}>
        {i > 0 && ' · '}{getCurrencySymbol(m)} <CountUp value={v} format={(n) => n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} />
      </React.Fragment>
    ));
  };

  const monedas = [...new Set(deudas.map(d => d.moneda))];

  // ── Handlers ──
  const handleSave = async (form, sharedWith) => {
    try {
      if (editando) {
        await editarDeuda(editando.id, form);
        addToast('Deuda actualizada', 'success');
      } else {
        await agregarDeuda(form, sharedWith?.userId ? sharedWith : null);
        addToast('Deuda agregada', 'success');
      }
      setEditando(null);
    } catch {
      addToast('Error al guardar la deuda', 'error');
      throw new Error('save failed');
    }
  };

  const handleMarcarPagada = async (deuda) => {
    try {
      await marcarPagada(deuda.id, deuda, mydata);
      addToast('Deuda marcada como pagada', 'success');
    } catch (e) {
      addToast(e.message || 'Error al marcar como pagada', 'error');
    }
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Eliminar esta deuda?')) return;
    try {
      await eliminarDeuda(id);
      addToast('Deuda eliminada', 'success');
    } catch {
      addToast('Error al eliminar', 'error');
    }
  };

  const handleEdit = (deuda) => {
    setEditando(deuda);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditando(null);
  };

  if (loading) return <DeudoresSkeleton />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      <main style={{ paddingTop: 'calc(var(--navbar-height) + var(--space-6))', flex: 1 }}>
        <div className="deudores-container">

          {/* ── Toolbar ── */}
          <div className="deudores-toolbar">
            <div className="deudores-toolbar-left">
              <div className="deudores-search-wrapper">
                <IoSearchOutline size={15} className="deudores-search-icon" />
                <input
                  className="deudores-search-input"
                  placeholder="Buscar por nombre..."
                  value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                />
              </div>

              <div className="deudores-pills" role="group" aria-label="Rol">
                {[['todos', 'Todos'], ['cobrar', 'Me deben'], ['pagar', 'Le debo a']].map(([v, l]) => (
                  <button key={v} type="button" className={`deudores-pill${filtroRol === v ? ' active' : ''}`} aria-pressed={filtroRol === v} onClick={() => setFiltroRol(v)}>{l}</button>
                ))}
              </div>

              {monedas.length > 1 && (
                <div className="deudores-pills" role="group" aria-label="Moneda">
                  {['', ...monedas].map(m => (
                    <button key={m || 'all'} type="button" className={`deudores-pill${filtroMoneda === m ? ' active' : ''}`} aria-pressed={filtroMoneda === m} onClick={() => setFiltroMoneda(m)}>{m || 'Todas'}</button>
                  ))}
                </div>
              )}

              <div className="deudores-pills" role="group" aria-label="Estado">
                {[[false, 'Activas'], [true, 'Pagadas']].map(([v, l]) => (
                  <button key={l} type="button" className={`deudores-pill${mostrarPagadas === v ? ' active' : ''}`} aria-pressed={mostrarPagadas === v} onClick={() => setMostrarPagadas(v)}>{l}</button>
                ))}
              </div>
            </div>

            <button className="deudores-btn-primary" onClick={() => setModalOpen(true)}>
              <IoAddOutline size={16} /> Nueva deuda
            </button>
          </div>

          {/* ── Resumen ── */}
          {!mostrarPagadas && (
            <div className="deudores-kpis">
              <div className="deudores-kpi cobrar">
                <span className="deudores-kpi-label"><LuArrowDownLeft size={16} /> A cobrar</span>
                <span className="deudores-kpi-valor">{fmtTotales(totalCobrar)}</span>
              </div>
              <div className="deudores-kpi pagar">
                <span className="deudores-kpi-label"><LuArrowUpRight size={16} /> A pagar</span>
                <span className="deudores-kpi-valor">{fmtTotales(totalPagar)}</span>
              </div>
            </div>
          )}

          {/* ── Grupos ── */}
          {grupos.length === 0 ? (
            <div className="deudores-empty">
              <div className="deudores-empty-icon"><LuHandshake size={40} /></div>
              <div className="deudores-empty-title">
                {mostrarPagadas ? 'No hay deudas pagadas' : 'No hay deudas activas'}
              </div>
              <p className="deudores-empty-sub">
                {!mostrarPagadas && 'Registrá quién te debe o a quién le debés'}
              </p>
              {!mostrarPagadas && (
                <button className="deudores-btn-primary" style={{ margin: '0 auto' }} onClick={() => setModalOpen(true)}>
                  <IoAddOutline size={16} /> Agregar primera deuda
                </button>
              )}
            </div>
          ) : (
            <div className="deuda-grupos">{grupos.map(grupo => {
              const pendientes = grupo.deudas.filter(d => !d.pagado);
              const subtotal = pendientes.reduce((s, d) => s + montoMensualDeuda(d, mydata), 0);
              const esAcreedor = grupo.deudas[0]?.esAcreedor;
              const monedaGrupo = grupo.deudas[0]?.moneda || 'ARS';
              const symGrupo = getCurrencySymbol(monedaGrupo);

              return (
                <div key={`${grupo.nombre}__${grupo.deudas[0]?.esAcreedor}__${monedaGrupo}`} className="deuda-grupo">
                  {/* Header del grupo */}
                  <div className="deuda-grupo-header">
                    <div className="deuda-grupo-info">
                      <div className="deuda-grupo-avatar">
                        {grupo.nombre[0]?.toUpperCase() || '?'}
                      </div>
                      <span className="deuda-grupo-nombre">{grupo.nombre}</span>
                    </div>
                    {!mostrarPagadas && subtotal > 0 && (
                      <span className={`deuda-grupo-subtotal ${esAcreedor ? 'acreedor' : 'deudor'}`}>
                        {esAcreedor ? '+' : '-'} {symGrupo} {subtotal.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  {/* Filas */}
                  {grupo.deudas.map(deuda => {
                    const cuotasInfo = deuda.tipo === 'credito' && deuda.cuotas > 1
                      ? ` · ${deuda.fechaDeuda ? getCuotasRestantes({ ...deuda, fecha: deuda.fechaDeuda }, mydata) : deuda.cuotas}/${deuda.cuotas} cuotas`
                      : deuda.cuotas > 1 ? ` · ${deuda.cuotas} cuotas` : '';
                    const symD = getCurrencySymbol(deuda.moneda);
                    const montoFila = deuda.pagado || !deudaEntraEsteMes(deuda, mydata)
                      ? costoMensual({ precio: deuda.monto, cantidad: deuda.cantidad, cuotas: deuda.cuotas, isFijo: deuda.isFijo })
                      : montoMensualDeuda(deuda, mydata);

                    return (
                      <div key={deuda.id} className={`deuda-fila${deuda.pagado ? ' pagada' : ''}`}>
                        <div className="deuda-fila-left">
                          <span className="deuda-fila-descripcion">
                            {deuda.descripcion || deuda.nombre}
                          </span>
                          <span className="deuda-fila-meta">
                            {deuda.fechaDeuda}{cuotasInfo}
                            {deuda.medio && ` · ${deuda.medio}`}
                            {deuda.compartidoConNombre && ` · ${deuda.compartidoConNombre}`}
                          </span>
                        </div>
                        <div className="deuda-fila-right">
                          <span className="deuda-fila-monto">
                            {symD} {Number(montoFila).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                          </span>
                          {deuda.pagado ? (
                            <span className="deuda-badge-pagado"><LuCheck className="ui-ic" size="1.1em" /> Pagado</span>
                          ) : deudaEntraEsteMes(deuda, mydata) ? (
                            <div className="deuda-fila-acciones">
                              <button className="deuda-btn-icon success" title="Marcar como pagada" onClick={() => handleMarcarPagada(deuda)}>
                                <IoCheckmarkCircleOutline size={17} />
                              </button>
                              <button className="deuda-btn-icon" title="Editar" onClick={() => handleEdit(deuda)}>
                                <IoPencilOutline size={16} />
                              </button>
                              <button className="deuda-btn-icon danger" title="Eliminar" onClick={() => handleEliminar(deuda.id)}>
                                <IoTrashOutline size={16} />
                              </button>
                            </div>
                          ) : (
                            <div className="deuda-fila-acciones">
                              <span className="deuda-badge-pendiente" title="Todavía no entra en la facturación de este mes"><LuClock className="ui-ic" size="1.1em" /> Próximo mes</span>
                              <button className="deuda-btn-icon" title="Editar" onClick={() => handleEdit(deuda)}>
                                <IoPencilOutline size={16} />
                              </button>
                              <button className="deuda-btn-icon danger" title="Eliminar" onClick={() => handleEliminar(deuda.id)}>
                                <IoTrashOutline size={16} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}</div>
          )}
        </div>
      </main>

      {modalOpen && (
        <DeudaModal
          deuda={editando}
          onClose={handleCloseModal}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
