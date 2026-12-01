import React, { useState, useMemo, useEffect, useRef } from 'react';
import { LuRefreshCw, LuZap } from 'react-icons/lu';
import { IoArrowBackCircle, IoSaveOutline, IoPeopleOutline, IoCloseCircle, IoSearchOutline } from "react-icons/io5";
import { userService } from '../services/userService';
import { contactService } from '../services/contactService';
import { TextField, Select, MenuItem, InputLabel, FormControl, Button, InputAdornment, FormHelperText } from '@mui/material';
import "../App.css";
import { FaCreditCard } from "react-icons/fa6";
import { FaMoneyBill1Wave } from "react-icons/fa6";
import { FaMoneyBillTransfer } from "react-icons/fa6";
import { BsCreditCard2Front } from "react-icons/bs";
import { CiBank } from "react-icons/ci";
import { SiAmericanexpress, SiMastercard, SiVisa } from "react-icons/si";
import { CirclePicker } from 'react-color';
import { parsePrecio, formatARS, parseFecha, getCurrencySymbol } from '../utils/formatters';
import { BANCOS, MEDIOS_DE_PAGO, MONEDAS } from '../constants/catalogos';
import { useTheme } from '../context/ThemeContext';

/* Estilos MUI — usan CSS variables para respetar dark/light mode */
const _fieldBase = {
  '& .MuiInputLabel-root': { color: 'var(--color-text-muted)' },
  '& .MuiInputLabel-root.Mui-focused': { color: 'var(--color-primary)' },
  '& .MuiFormHelperText-root': { color: 'var(--color-error)', fontSize: '12px' },
  '& .MuiOutlinedInput-root': {
    color: 'var(--color-text-primary)',
    '&.Mui-focused fieldset': { borderColor: 'var(--color-primary)', borderWidth: '2px' },
    '& input, & textarea': { color: 'var(--color-text-primary)', caretColor: 'var(--color-primary)' },
    '& .MuiSelect-select': { color: 'var(--color-text-primary)' },
    '& .MuiSvgIcon-root': { color: 'var(--color-text-muted)' },
  },
  '& .MuiInputAdornment-root .MuiTypography-root': { color: 'var(--color-text-muted)' },
};
const fieldSxEmpty = {
  ..._fieldBase,
  '& .MuiOutlinedInput-root': {
    ..._fieldBase['& .MuiOutlinedInput-root'],
    backgroundColor: 'var(--color-surface)',
    '& fieldset': { borderColor: 'var(--color-border)' },
    '&:hover fieldset': { borderColor: 'var(--color-primary)' },
  },
};
const fieldSxFilled = {
  ..._fieldBase,
  '& .MuiOutlinedInput-root': {
    ..._fieldBase['& .MuiOutlinedInput-root'],
    backgroundColor: 'var(--color-primary-light)',
    '& fieldset': { borderColor: 'var(--color-primary)' },
    '&:hover fieldset': { borderColor: 'var(--color-primary)' },
  },
};
const fieldSx = (hasValue) => hasValue ? fieldSxFilled : fieldSxEmpty;

function Modal({ data, formData, totalGastado, setFormData, mydata, setMyData, saveMyData, handleSubmit, handleDelete, handleDeleteEtiqueta, handleEdit, setModalVisible, handleCloseModal, handleChangeCierre, handleAgregarFondos, handleCreateEtiqueta, modalType }) {
  const { theme } = useTheme();
  const iconColor = theme === 'dark' ? '#ffffff' : '#575757';
  const [showSumInput, setShowSumInput] = useState(false);
  const [additionalFunds, setAdditionalFunds] = useState('');
  const [tempCierre, setTempCierre] = useState(mydata.cierre || '');
  const [showHelperText, setShowHelperText] = useState(false);
  const [selectedColor, setSelectedColor] = useState('#fff');
  const [confirmarBorrado, setConfirmarBorrado] = useState(null);
  const dialogRef = useRef(null);

  // --- Compartir gasto ---
  const [sharedUser, setSharedUser] = useState(null);
  const [shareMode, setShareMode] = useState('dividir');
  const [searchEmail, setSearchEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [recentContacts, setRecentContacts] = useState([]);

  useEffect(() => {
    setRecentContacts(contactService.getRecent());
  }, []);

  const handleSearchUser = async () => {
    if (!searchEmail.trim()) return;
    setSearching(true);
    try {
      const found = await userService.buscarPorEmail(searchEmail);
      if (found) {
        setSharedUser(found);
        const next = contactService.saveContact(found);
        setRecentContacts(next);
      } else {
        alert('No existe un usuario con ese email.');
      }
    } catch (err) {
      console.error('Error buscando usuario:', err);
    } finally {
      setSearching(false);
    }
  };

  /* Bloquear scroll del body mientras el modal está abierto */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  /* Focus inicial al abrir el modal — solo una vez al montar */
  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  /* Cerrar con Escape */
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [handleCloseModal]);

  const handleCloseWithConfirm = () => {
    handleCloseModal();
  };

  const handleColorChange = (color) => {
    setSelectedColor(color.hex);
    setFormData({ ...formData, color: color.hex });
  };

  const validateForm = () => {
    if (modalType === 'nuevo' || modalType === 'editar') {
      return formData.objeto && formData.fecha && formData.medio && formData.precio;
    }
    if (modalType === 'fondos') {
      return showSumInput ? additionalFunds : mydata.fondos !== '' && mydata.fondos !== null && mydata.fondos !== undefined;
    }
    if (modalType === 'vencimiento') {
      return tempCierre;
    }
    return true;
  };
  // console.log('DATA EN MODAL:', data);









  const coloresPorEtiqueta = useMemo(
    () => Object.fromEntries((mydata.etiquetas || []).map(e => [e.nombre, e.color])),
    [mydata.etiquetas]
  );


  const handleSave = () => {
    if (validateForm()) {
      setShowHelperText(false);
      const sharedWith = sharedUser
        ? { userId: sharedUser.id, mode: shareMode, nombre: sharedUser.nombre || sharedUser.email }
        : null;
      if (modalType === 'nuevo') {
        handleSubmit(sharedWith);
      } else if (modalType === 'editar') {
        handleEdit(sharedWith);
      } else if (modalType === 'fondos') {
        if (showSumInput) {
          const newFunds = parseFloat(mydata.fondos || 0) + parseFloat(additionalFunds);
          handleAgregarFondos({ target: { value: newFunds } });
        } else {
          handleAgregarFondos({ target: { value: mydata.fondos } });
        }
      } else if (modalType === 'vencimiento') {
        handleChangeCierre({ target: { value: tempCierre } });
      } else if (modalType === 'crearEtiqueta') {
        handleCreateEtiqueta();
      }
    } else {
      setShowHelperText(true);
    }
  };

  const handleSumFunds = () => {
    const newFunds = parseFloat(mydata.fondos) + parseFloat(additionalFunds);
    setMyData({ ...mydata, fondos: newFunds });
    setAdditionalFunds('');
    setShowSumInput(false);
  };





  // renderCommonFields removed — now inlined in mf-form grid below

  const bancosDisponibles = mydata?.bancosHabilitados?.length > 0 ? mydata.bancosHabilitados : BANCOS;
  const mediosDisponibles = mydata?.mediosHabilitados?.length > 0 ? mydata.mediosHabilitados : MEDIOS_DE_PAGO;
  const [selectedCurrency, setSelectedCurrency] = useState(formData.moneda || mydata?.monedaPreferida || 'ARS');

  // Actualiza la moneda en el formData y el estado local
  const handleCurrencyChange = (e) => {
    setSelectedCurrency(e.target.value);
    setFormData({ ...formData, moneda: e.target.value });
  };

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onClick={(e) => { if (e.target === e.currentTarget) handleCloseWithConfirm(); }}
    >
      <div
        ref={dialogRef}
        id="modal-agregar"
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label={
          modalType === 'nuevo' ? (formData.isFijo ? 'Agregar Gasto Fijo' : 'Agregar Nuevo Gasto')
          : modalType === 'fondos' ? 'Administrar Fondos'
          : modalType === 'vencimiento' ? 'Fecha de Cierre de Tarjeta'
          : modalType === 'eliminar' ? 'Confirmar Eliminación'
          : modalType === 'editar' ? 'Editar Registro'
          : modalType === 'crearEtiqueta' ? 'Crear Grupo'
          : modalType === 'presupuesto' ? 'Presupuestos'
          : 'Modal'
        }
        tabIndex={-1}
        style={{
          height:
            modalType === "vencimiento"
              ? "300px"
              : modalType === "fondos"
                ? "420px"
                : modalType === "eliminar"
                  ? "300px"
                  : modalType === "presupuesto"
                      ? "90%"
                      : modalType === "crearEtiqueta"
                          ? "500px"
                          : (modalType === "nuevo" || modalType === "editar")
                            ? "auto"
                            : "500px",
          maxHeight: (modalType === "nuevo" || modalType === "editar") ? "90vh" : undefined,
          width: modalType === "presupuesto" ? "90%" : "560px",

          background: "var(--color-surface)",
          color: "var(--color-text-primary)",
          borderRadius: "20px",
          border: "1px solid var(--color-border)",
          boxShadow: "var(--shadow-xl)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >

        <div className="eliminar-align">
          <button
            id="eliminar"
            className="close"
            onClick={handleCloseWithConfirm}
            aria-label="Cerrar modal"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
          >
            <IoArrowBackCircle size={30} />
          </button>
        </div>
        <div
          className="modal-align"
          style={
            modalType === 'presupuesto'
              ? { flex: 1, overflowY: 'auto', justifyContent: 'flex-start', alignItems: 'flex-start', paddingBottom: 16 }
              : (modalType === 'nuevo' || modalType === 'editar')
              ? { flex: 1, overflowY: 'auto', justifyContent: 'flex-start', alignItems: 'center', paddingBottom: 16 }
              : {}
          }
        >
          <h2>
            {modalType === 'nuevo' && (formData.isFijo ? 'Agregar Fijo' : 'Agregar Nuevo')}
            {modalType === 'fondos' && 'Fondos'}
            {modalType === 'vencimiento' && 'Cierre de Tarjeta'}
            {modalType === 'eliminar' && 'Confirmar Eliminación'}
            {modalType === 'editar' && 'Editar Registro'}
            {modalType === 'crearEtiqueta' && 'Crear Grupo'}
            {modalType === 'eliminarEtiqueta' && 'Eliminar Grupo'}
          </h2>
          <form className='formDatos' onSubmit={(e) => e.preventDefault()}>
            {(modalType === 'nuevo' || modalType === 'editar') && (
              <div className="mf-form">

                {/* ── 1. Tipo de gasto toggle ── */}
                {modalType === 'nuevo' && (
                  <div className="mf-section-full">
                    <div className="mf-label">Tipo de gasto</div>
                    <div className="mf-tipo-row">
                      {[
                        { key: false, icon: <LuZap size={20} />, label: 'Variable', desc: 'Un gasto puntual' },
                        { key: true,  icon: <LuRefreshCw size={20} />, label: 'Fijo',     desc: 'Recurrente / suscripción' },
                      ].map(op => {
                        const active = !!formData.isFijo === op.key;
                        return (
                          <button key={String(op.key)} type="button" className={`mf-tipo-btn${active ? ' active' : ''}`}
                            onClick={() => setFormData(prev => ({ ...prev, isFijo: op.key, cuotas: op.key ? '' : 1, tipo: op.key ? 'debito' : prev.tipo }))}>
                            <span className="mf-tipo-icon">{op.icon}</span>
                            <span className="mf-tipo-label">{op.label}</span>
                            <span className="mf-tipo-desc">{op.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── 2. Objeto + Fecha ── */}
                <div className="mf-row">
                  <div className="mf-field">
                    <div className="mf-label">Objeto {showHelperText && !formData.objeto && <span className="mf-error">*</span>}</div>
                    <input className="mf-input" placeholder="Ej: Zapatillas" value={formData.objeto}
                      onChange={e => setFormData({ ...formData, objeto: e.target.value })} autoFocus />
                  </div>
                  <div className="mf-field">
                    <div className="mf-label">{formData.isFijo ? 'Fecha de inicio' : 'Fecha de compra'} {showHelperText && !formData.fecha && <span className="mf-error">*</span>}</div>
                    <input className="mf-input" type="date" value={formData.fecha}
                      onChange={e => setFormData({ ...formData, fecha: e.target.value })} />
                  </div>
                </div>

                {/* ── 3. Medio + Banco ── */}
                <div className="mf-row">
                  <div className="mf-field">
                    <div className="mf-label">Medio de pago {showHelperText && !formData.medio && <span className="mf-error">*</span>}</div>
                    <select className="mf-select" value={formData.medio} onChange={e => setFormData({ ...formData, medio: e.target.value })}>
                      <option value="">Seleccionar…</option>
                      {mediosDisponibles.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="mf-field">
                    <div className="mf-label">Banco</div>
                    <select className="mf-select" value={formData.banco} onChange={e => setFormData({ ...formData, banco: e.target.value })}>
                      <option value="">Sin banco</option>
                      {bancosDisponibles.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                </div>

                {/* ── 4. Moneda + Precio ── */}
                <div className="mf-row">
                  <div className="mf-field">
                    <div className="mf-label">Moneda</div>
                    <select className="mf-select" value={selectedCurrency} onChange={handleCurrencyChange}>
                      {MONEDAS.map(c => <option key={c.code} value={c.code}>{c.symbol} - {c.label}</option>)}
                    </select>
                  </div>
                  <div className="mf-field">
                    <div className="mf-label">Precio {showHelperText && !formData.precio && <span className="mf-error">*</span>}</div>
                    <div className="mf-input-prefix">
                      <span className="mf-prefix">{getCurrencySymbol(selectedCurrency)}</span>
                      <input className="mf-input no-left-radius" type="number" step="0.01" min="0" placeholder="0,00"
                        value={formData.precio} onChange={e => setFormData({ ...formData, precio: e.target.value })} />
                    </div>
                  </div>
                </div>

                {/* ── 5a. Si fijo: Rep + Periodo ── */}
                {formData.isFijo && (
                  <div className="mf-row">
                    <div className="mf-field">
                      <div className="mf-label">Rep. en el mes</div>
                      <input className="mf-input" type="number" min="1" placeholder="1"
                        value={formData.cantidad} onChange={e => setFormData({ ...formData, cantidad: e.target.value })} />
                    </div>
                    <div className="mf-field">
                      <div className="mf-label">Periodo en meses</div>
                      <input className="mf-input" type="number" min="0" placeholder="Indefinido"
                        value={formData.cuotas || ''} onChange={e => setFormData({ ...formData, cuotas: e.target.value })} />
                    </div>
                  </div>
                )}

                {/* ── 5b. Si variable: Tipo de pago ── */}
                {!formData.isFijo && formData.medio !== 'Efectivo' && formData.medio !== 'Transferencia' && (
                  <div className="mf-section-full">
                    <div className="mf-label">Tipo de pago</div>
                    <div className="mf-pill-row">
                      {[
                        { key: 'debito',  icon: <BsCreditCard2Front size={16} />, label: 'Débito' },
                        { key: 'credito', icon: <FaCreditCard size={16} />,       label: 'Crédito' },
                      ].map(op => {
                        const active = formData.tipo === op.key;
                        return (
                          <button key={op.key} type="button" className={`mf-pill-btn${active ? ' active' : ''}`}
                            onClick={() => setFormData({ ...formData, tipo: op.key, cuotas: op.key === 'debito' ? 1 : formData.cuotas })}>
                            {op.icon} {op.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── 6. Si crédito: Cuotas chips ── */}
                {!formData.isFijo && formData.tipo === 'credito' && (
                  <div className="mf-section-full">
                    <div className="mf-label">Cuotas</div>
                    <div className="mf-cuotas-row">
                      {[1, 3, 6, 12, 18, 24].map(c => {
                        const active = Number(formData.cuotas) === c;
                        return (
                          <button key={c} type="button" className={`mf-cuota-chip${active ? ' active' : ''}`}
                            onClick={() => setFormData({ ...formData, cuotas: c })}>
                            {c}x
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── 7. Etiqueta ── */}
                {mydata?.etiquetas?.length > 0 && (
                  <div className="mf-section-full">
                    <div className="mf-label">Etiqueta</div>
                    <div className="mf-tags">
                      {mydata.etiquetas.map(tag => {
                        const nombre = typeof tag === 'string' ? tag : tag.nombre;
                        const color  = typeof tag === 'string' ? 'var(--color-primary)' : (tag.color || 'var(--color-primary)');
                        const active = formData.etiqueta === nombre;
                        return (
                          <button key={nombre} type="button"
                            className="mf-tag"
                            style={{ borderColor: color, background: active ? color : color + '22', color: active ? '#fff' : color }}
                            onClick={() => setFormData({ ...formData, etiqueta: active ? '' : nombre })}>
                            {nombre}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── 8. Compartir gasto ── */}
                {(
                  <div className="share-card mf-section-full">
                    <div className="share-card-title">
                      <IoPeopleOutline size={13} /> Compartir gasto
                    </div>
                    {formData.compartidoConNombre ? (
                      <p style={{ fontSize: 12, fontStyle: 'italic', margin: 0, opacity: 0.65 }}>
                        Ya compartido con <strong>{formData.compartidoConNombre}</strong>.
                      </p>
                    ) : sharedUser ? (
                      <>
                        <div className="share-user-info">
                          <div className="share-avatar">{(sharedUser.nombre || sharedUser.email)[0].toUpperCase()}</div>
                          <span style={{ fontWeight: 600, fontSize: 14, flex: 1 }}>{sharedUser.nombre || sharedUser.email}</span>
                          <button className="share-remove-btn" onClick={() => setSharedUser(null)}><IoCloseCircle size={20} /></button>
                        </div>
                        <div className="share-mode-row">
                          <button className={`share-mode-btn${shareMode === 'dividir' ? ' active' : ''}`} onClick={() => setShareMode('dividir')}>Dividir entre 2</button>
                          <button className={`share-mode-btn${shareMode === 'mismo' ? ' active' : ''}`} onClick={() => setShareMode('mismo')}>Mismo monto</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="share-search-row">
                          <input className="share-email-input" type="email" placeholder="Email del contacto..."
                            value={searchEmail} onChange={e => setSearchEmail(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSearchUser()} />
                          <button className="share-search-btn" onClick={handleSearchUser} disabled={searching}>
                            {searching ? '…' : <IoSearchOutline size={16} />}
                          </button>
                        </div>
                        {recentContacts.length > 0 && (
                          <div className="share-recent-contacts">
                            {recentContacts.map(c => (
                              <button key={c.id} className="share-recent-pill" onClick={() => setSharedUser(c)}>
                                {c.nombre || c.email.split('@')[0]}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
            {modalType === 'fondos' && (
              <>
                {/* Saldo actual */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  backgroundColor: 'var(--color-bg)',
                  borderRadius: 14,
                  padding: '10px 20px',
                  marginBottom: 14,
                  border: '1px solid var(--color-border)',
                }}>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 2 }}>
                    Saldo actual
                  </span>
                  <span style={{ fontSize: 26, fontFamily: 'var(--font-display)', color: parseFloat(mydata.fondos) < 0 ? 'var(--color-error)' : 'var(--color-text-primary)' }}>
                    {getCurrencySymbol('ARS')}{parseFloat(mydata.fondos || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Toggle modo */}
                <div style={{ display: 'flex', gap: 8, width: '100%', marginBottom: 4 }}>
                  <Button
                    variant={!showSumInput ? 'contained' : 'outlined'}
                    onClick={() => setShowSumInput(false)}
                    fullWidth
                    size="small"
                    sx={{ borderRadius: 8, textTransform: 'none', fontWeight: 600, fontSize: 13 }}
                  >
                    Establecer total
                  </Button>
                  <Button
                    variant={showSumInput ? 'contained' : 'outlined'}
                    onClick={() => setShowSumInput(true)}
                    fullWidth
                    size="small"
                    sx={{ borderRadius: 8, textTransform: 'none', fontWeight: 600, fontSize: 13 }}
                  >
                    Sumar monto
                  </Button>
                </div>

                {!showSumInput ? (
                  <TextField
                    label="Nuevo saldo"
                    type="number"
                    step="0.01"
                    variant="outlined"
                    value={mydata.fondos}
                    onChange={(e) => setMyData({ ...mydata, fondos: e.target.value })}
                    min="0"
                    required
                    fullWidth
                    margin="normal"
                    helperText={showHelperText && (mydata.fondos === '' || mydata.fondos === null || mydata.fondos === undefined) ? "Ingrese el nuevo saldo" : "Reemplaza el saldo actual con este valor"}
                    InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
                    sx={fieldSx(mydata.fondos)}
                    autoFocus
                  />
                ) : (
                  <>
                    <TextField
                      label="Monto a sumar"
                      type="number"
                      step="0.01"
                      variant="outlined"
                      value={additionalFunds}
                      onChange={(e) => setAdditionalFunds(e.target.value)}
                      min="0"
                      required
                      fullWidth
                      margin="normal"
                      helperText={showHelperText && !additionalFunds ? "Ingrese el monto a sumar" : ""}
                      InputProps={{ startAdornment: <InputAdornment position="start">+$</InputAdornment> }}
                      sx={fieldSx(additionalFunds)}
                      autoFocus
                    />
                    {additionalFunds !== '' && !isNaN(parseFloat(additionalFunds)) && (
                      <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: 'var(--color-bg)',
                        borderRadius: 10,
                        padding: '7px 14px',
                        fontSize: 14,
                        fontWeight: 600,
                        color: 'var(--color-text-secondary)',
                      }}>
                        <span>{getCurrencySymbol('ARS')}{parseFloat(mydata.fondos || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        <span style={{ color: 'var(--color-success)' }}>+</span>
                        <span style={{ color: 'var(--color-success)' }}>{getCurrencySymbol('ARS')}{parseFloat(additionalFunds).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        <span>=</span>
                        <strong style={{ color: 'var(--color-text-primary)', fontSize: 16 }}>
                          {getCurrencySymbol('ARS')}{(parseFloat(mydata.fondos || 0) + parseFloat(additionalFunds)).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            {modalType === 'vencimiento' && (
              <div className="modal-align">
                {!mydata.cierre || mydata.cierre === '' || mydata.cierre < new Date().toISOString().split('T')[0] ?
                  <p style={{ color: "var(--color-warning)" }}>¡Atención! Es necesario agregar la fecha de cierre de tu tarjeta</p>
                  : null
                }
                <TextField
                  label="Fecha de cierre"
                  type="date"
                  variant="outlined"
                  value={tempCierre || mydata.cierre}
                  onChange={(e) => setTempCierre(e.target.value)}
                  required
                  fullWidth
                  helperText={showHelperText && !tempCierre ? "Ingrese la fecha de cierre" : ""}
                  margin="normal"
                  InputLabelProps={{ shrink: true }}
                  sx={fieldSx(tempCierre)}
                />
              </div>
            )}
            {modalType === 'crearEtiqueta' && (
              <div className='etiqueta-align'>
                <TextField
                  label="Etiqueta"
                  variant="outlined"
                  value={formData.etiqueta}
                  onChange={(e) => setFormData({ ...formData, etiqueta: e.target.value })}
                  required
                  fullWidth={false}
                  margin="normal"
                  helperText={showHelperText && !formData.etiqueta ? "Ingrese el nombre de la etiqueta" : ""}
                  sx={fieldSx(formData.etiqueta)}
                />
                <h3 style={{ color: 'var(--color-text-primary)' }}>Color del Grupo</h3>
                <CirclePicker
                  color={selectedColor}
                  onChangeComplete={handleColorChange}
                  colors={["#0A1172", // Azul Profundo
                    "#0D47A1", // Azul Cobalto
                    "#1976D2", // Azul Brillante
                    "#42A5F5", // Celeste
                    "#81D4FA", // Azul Pastel
                    "#00838F", // Turquesa Oscuro
                    "#00ACC1", // Turquesa Medio
                    "#26C6DA", // Turquesa Claro
                    "#004D40", // Verde Azulado Oscuro
                    "#00796B", // Verde Esmeralda
                    "#009688", // Verde Agua
                    "#4DB6AC", // Verde Menta
                    "#8BC34A", // Verde Lima
                    "#C0CA33", // Verde Oliva Claro
                    "#FDD835", // Amarillo Dorado
                    "#FFEB3B", // Amarillo Brillante
                    "#FFC107", // Ámbar
                    "#FF9800", // Naranja Medio
                    "#FF6F00", // Naranja Intenso
                    "#E65100", // Naranja Oscuro
                    "#D84315", // Rojo Anaranjado
                    "#D32F2F", // Rojo Carmesí
                    "#C2185B", // Rojo Rubí
                    "#AD1457", // Rojo Vino
                    "#880E4F", // Borgoña
                    "#6A1B9A", // Morado Intenso
                    "#8E24AA", // Morado Vibrante
                    "#AB47BC", // Lavanda Oscura
                    "#CE93D8", // Lavanda Clara
                    "#E1BEE7"  // Lila Pastel
                  ]}
                />
              </div>
            )}
          </form>
          {modalType !== 'eliminar' && modalType !== 'presupuesto' && modalType !== 'eliminarEtiqueta' && (
            <div className="alignBottom">
              <Button
                variant="contained"
                color="primary"
                onClick={handleSave}
                fullWidth
                startIcon={<IoSaveOutline />}
              >
                Guardar
              </Button>
            </div>
          )}
          {modalType === 'eliminar' && (
            <>
              <p>¿ Estás seguro de que deseas eliminar: <span style={{ color: 'var(--color-error)' }}>{formData.objeto}</span> ?</p>
              <div className="button-group">
                <Button variant="contained" color="primary" onClick={() => setModalVisible(false)}>Cancelar</Button>
                <Button variant="contained" color="error" onClick={handleDelete}>Eliminar</Button>
              </div>
            </>
          )}
          {modalType === 'eliminarEtiqueta' && (
            <>
              <p>¿ Estás seguro de que deseas eliminar: <span style={{ color: 'var(--color-error)' }}>{formData.etiqueta}</span> ?</p>
              <div className="button-group">
                <Button variant="contained" color="primary" onClick={() => setModalVisible(false)}>Cancelar</Button>
                <Button variant="contained" color="error" onClick={handleDeleteEtiqueta}>Eliminar</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default Modal;