import React, { useState, useMemo, useEffect, useRef } from 'react';
import '../App.css';
import { parseFecha, parsePrecio } from '../utils/formatters';
import { Select, MenuItem, InputLabel, FormControl, Button, IconButton, ListItemText } from '@mui/material';
import Papa from 'papaparse';
import { useNavigate } from 'react-router-dom';
import { SkTableRows } from './Skeleton';
import EtiquetaIcon from './EtiquetaIcon';
import {
    LuArrowDown, LuArrowLeftRight, LuArrowUp, LuArrowUpDown, LuBanknote, LuCalendar, LuChevronDown,
    LuCreditCard, LuFileSpreadsheet, LuInbox, LuLandmark, LuLayers, LuListFilter, LuClock,
    LuPencil, LuPiggyBank, LuPlus, LuReceipt, LuRepeat, LuSearch, LuTrash2, LuUsers, LuX,
} from 'react-icons/lu';

import { calcularCuotasRestantesCredito, calcularCuotasRestantes, getCuotasRestantes, gastoEntraEsteMes } from '../utils/cuotas';
export { calcularCuotasRestantesCredito, calcularCuotasRestantes };

const SIMBOLOS = { USD: 'US$', EUR: '€', BRL: 'R$', ARS: '$', GBP: '£', CLP: 'CLP$', UYU: 'UY$', JPY: '¥' };
const PILLS = [['todos', 'Todos'], ['credito', 'Crédito'], ['debito', 'Débito'], ['fijo', 'Fijos']];
const QUICK = { credito: i => i.tipo === 'credito', debito: i => i.tipo === 'debito', fijo: i => !!i.isFijo };
// [key, label, clase de alineación]
const COLS = [
    ['objeto', 'Objeto'], ['fecha', 'Fecha'], ['medio', 'Medio'], ['cuotas', 'Cuotas', 'c-c'],
    ['banco', 'Banco'], ['cantidad', 'Cant.', 'c-c'], ['precio', 'Precio', 'c-r'], ['etiqueta', 'Grupo'],
];

const SX_FILTRO = (activo) => ({
    '& .MuiOutlinedInput-root': {
        fontSize: '12px',
        color: 'var(--color-text-primary)',
        backgroundColor: activo ? 'color-mix(in srgb, var(--color-primary) 18%, transparent)' : 'transparent',
        '& fieldset': { borderColor: 'var(--color-border)' },
        '&:hover fieldset': { borderColor: 'var(--color-primary)' },
        '&.Mui-focused fieldset': { borderColor: 'var(--color-border-focus)' },
    },
    '& .MuiInputLabel-root': { color: 'var(--color-text-secondary)', fontSize: '12px' },
    '& .MuiInputLabel-root.Mui-focused': { color: 'var(--color-text-primary)' },
    '& .MuiSelect-icon': { color: 'var(--color-text-secondary)' },
});

const SX_CHIP = {
    fontSize: '12px',
    fontWeight: 600,
    color: 'var(--color-text-primary)',
    '& .MuiSelect-select': { padding: '0 24px 0 0 !important', minHeight: 0, display: 'flex', alignItems: 'center' },
    '& .MuiSelect-icon': { color: 'var(--color-text-secondary)', right: 0, fontSize: '18px' },
};

function Table({ data, mydata, openModal, total, filters, uniqueBanks, uniqueMedios, uniqueEtiquetas, saveItem, uniqueMonedas }) {
    const navigate = useNavigate();
    if (!Array.isArray(data)) {
        return <div>No hay datos</div>;
    }
    const [showFilter, setShowFilter] = useState(false);
    const [filterCount, setFilterCount] = useState(0);
    const {
        filterObject,
        setFilterObject,
        filterType,
        setFilterType,
        filterBank,
        setFilterBank,
        filterMedio,
        setFilterMedio,
        filterEtiqueta,
        setFilterEtiqueta,
        filterMoneda,
        setFilterMoneda,
        isSwitchOn,
        handleSwitchChange,
    } = filters;

    const handleFilterClick = () => {
        setShowFilter(!showFilter);
    };

    const [labels, setLabels] = useState({});
    const [editingItemId, setEditingItemId] = useState(null);
    const [isTableLoading, setIsTableLoading] = useState(false);

    const handleSwitchWithLoading = () => {
        setIsTableLoading(true);
    };

    useEffect(() => {
        if (!isTableLoading) return;
        let t;
        const frame = requestAnimationFrame(() => {
            handleSwitchChange();
            t = setTimeout(() => setIsTableLoading(false), 500);
        });
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(t);
        };
    }, [isTableLoading]);

    const handleLabelChange = (id, value) => {
        setLabels(prevLabels => {
            const newLabels = { ...prevLabels, [id]: value };
            return newLabels;
        });
        setEditingItemId(id); // Set the editing item ID to trigger useEffect
    };

    const getEtiquetaColor = (etiqueta, etiquetas) => {
        if (!Array.isArray(etiquetas)) return 'transparent';
        const etiquetaObj = etiquetas.find(e => e.nombre === etiqueta);
        return etiquetaObj ? etiquetaObj.color : 'transparent';
    };

    useEffect(() => {
        if (editingItemId !== null) {
            const etiquetaSeleccionada = labels[editingItemId];
            const item = data.find(item => item.id === editingItemId);

            if (etiquetaSeleccionada !== undefined && item && etiquetaSeleccionada !== item.etiqueta) {
                saveItem({ id: editingItemId, etiqueta: etiquetaSeleccionada });
            }
            setEditingItemId(null); // Reset the editing item ID
        }
    }, [labels, editingItemId]);

    const handleLabelConfirm = (id) => {
        setEditingItemId(id); // Trigger the useEffect
    };

    const countFilters = () => {
        let count = 0;
        if (filterType) count++;
        if (filterBank) count++;
        if (filterMedio) count++;
        if (filterEtiqueta) count++;
        if (filterMoneda) count++;
        setFilterCount(count);
    };

    useEffect(() => {
        countFilters();
    }, [filterType, filterBank, filterMedio, filterEtiqueta, filterMoneda]);

    const etiquetasUnicas = useMemo(() => {
        const vistas = new Map();
        (mydata?.etiquetas || []).forEach(e => { if (e?.nombre && !vistas.has(e.nombre)) vistas.set(e.nombre, e); });
        return [...vistas.values()];
    }, [mydata?.etiquetas]);

    const ahora = new Date();
    const mesActual = ahora.toLocaleString('es-ES', { month: 'long' });
    const mesCapitalizado = mesActual.charAt(0).toUpperCase() + mesActual.slice(1);
    const añoActual = ahora.getFullYear();

    const [sortConfig, setSortConfig] = useState({ key: null, direction: 'default' });
    const [showAgregarMenu, setShowAgregarMenu] = useState(false);
    const agregarMenuRef = useRef(null);

    useEffect(() => {
      const handler = (e) => {
        if (agregarMenuRef.current && !agregarMenuRef.current.contains(e.target)) {
          setShowAgregarMenu(false);
        }
      };
      document.addEventListener('mousedown', handler);
      return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        } else if (sortConfig.key === key && sortConfig.direction === 'descending') {
            direction = 'default';
        }
        const newSortConfig = { key, direction };
        setSortConfig(newSortConfig);
        localStorage.setItem('sortConfig', JSON.stringify(newSortConfig));
    };

    const sortedData = useMemo(() => {
        if (sortConfig.key === null || sortConfig.direction === 'default') return [...data];

        // Pre-procesar la clave de ordenamiento una sola vez por fila — O(n)
        const parsed = data.map(item => {
            let key = item[sortConfig.key];
            if (sortConfig.key === 'fecha') key = parseFecha(item.fecha).getTime();
            if (sortConfig.key === 'precio') key = parsePrecio(item.precio);
            return { item, key };
        });

        parsed.sort((a, b) => {
            if (a.key < b.key) return sortConfig.direction === 'ascending' ? -1 : 1;
            if (a.key > b.key) return sortConfig.direction === 'ascending' ? 1 : -1;
            return 0;
        });

        return parsed.map(p => p.item);
    }, [data, sortConfig]);

    // const calcularCuotasRestantes = (fecha, cuotas) => {
    //     const fechaActual = new Date();
    //     const [dia, mes, anio] = fecha.split('/');
    //     const fechaCompra = new Date(`${anio}-${mes}-${dia}`);
    //     const diferenciaMeses = (fechaActual.getFullYear() - fechaCompra.getFullYear()) * 12 + (fechaActual.getMonth() - fechaCompra.getMonth());
    //     const cuotasRestantes = parseInt(cuotas, 10) - diferenciaMeses;

    //     return cuotasRestantes < 0 ? 0 : cuotasRestantes;
    // };



    const calcularCuotas = (item) => {
        const r = getCuotasRestantes(item, mydata);
        return r === '∞' ? Infinity : r;
    };

    const [quick, setQuick] = useState('todos');
    const counts = useMemo(() => ({
        todos: data.length,
        credito: data.filter(QUICK.credito).length,
        debito: data.filter(QUICK.debito).length,
        fijo: data.filter(QUICK.fijo).length,
    }), [data]);
    const filteredData = useMemo(() => (quick === 'todos' ? sortedData : sortedData.filter(QUICK[quick])), [sortedData, quick]);

    // Render por tandas: cada fila monta un Select de MUI; con cientos de gastos eso traba.
    const [visible, setVisible] = useState(50);
    useEffect(() => { setVisible(50); }, [filteredData]);
    const moreRef = useRef(null);
    useEffect(() => {
        const el = moreRef.current;
        if (!el) return;
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(v => v + 50); }, { rootMargin: '300px' });
        io.observe(el);
        return () => io.disconnect();
    }, [visible, filteredData.length]);

    const exportToExcel = () => {
        const rows = filteredData.map(item => {
            const cr = calcularCuotas(item);
            return {
                Objeto: item.objeto,
                Fecha: item.fecha,
                Tipo: item.isFijo ? 'Fijo' : item.tipo,
                Medio: item.medio,
                Banco: item.banco || '',
                Cuotas: item.cuotas,
                'Cuotas restantes': cr === Infinity ? '∞' : isNaN(cr) ? 'N/A' : cr,
                Cantidad: item.cantidad,
                Precio: parsePrecio(item.precio).toFixed(2),
                Moneda: item.moneda || 'ARS',
                Etiqueta: item.etiqueta || '',
            };
        });

        // BOM (﻿) para que Excel en Windows abra correctamente acentos y ñ
        const csv = Papa.unparse(rows, { header: true, delimiter: ';' });
        const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'BudgetBuddy.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(a.href);
    };

    const filterFields = [
        { label: 'Tipo', value: filterType, set: setFilterType, options: [['debito', 'Débito'], ['credito', 'Crédito']] },
        { label: 'Banco', value: filterBank, set: setFilterBank, options: (uniqueBanks || []).map(v => [v, v]) },
        { label: 'Medio', value: filterMedio, set: setFilterMedio, options: (uniqueMedios || []).map(v => [v, v]) },
        { label: 'Moneda', value: filterMoneda, set: setFilterMoneda, options: (uniqueMonedas || []).map(v => [v, v]) },
        { label: 'Grupo', value: filterEtiqueta, set: setFilterEtiqueta, options: (uniqueEtiquetas || []).map(v => [v, v]) },
    ];

    const clearFilters = () => {
        setFilterType(''); setFilterBank(''); setFilterMedio(''); setFilterEtiqueta(''); setFilterMoneda('');
    };

    const mesSiguiente = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1); return d.toLocaleString('es-ES', { month: 'long' }); })();
    const fmt = (n) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const totalARS = typeof total === 'object' ? Number(total?.ARS || 0) : Number(total || 0);
    const totalUSD = typeof total === 'object' ? Number(total?.USD || 0) : 0;

    const renderPrecio = (item) => {
        if (!item.precio || typeof item.precio !== 'string') return 'N/A';
        const precioNum = parseFloat(item.precio.replace('$', ''));
        const valor = item.isFijo ? precioNum : precioNum / item.cuotas;
        return `${SIMBOLOS[item.moneda] || '$'} ${fmt(valor)}`;
    };

    return (
        <section id="gastos" className="bbt-root" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <div className="componentContainer">
                <div className="bbt-bar">
                    <div className="bbt-filter-wrap">
                        <button
                            type="button"
                            className={`bbt-iconbtn${showFilter || filterCount > 0 ? ' is-active' : ''}`}
                            onClick={handleFilterClick}
                            aria-label="Filtros"
                            aria-expanded={showFilter}
                        >
                            <LuListFilter size={18} />
                            {filterCount > 0 && <span className="bbt-badge">{filterCount}</span>}
                        </button>
                        {filterCount > 0 && (
                            <button type="button" className="bbt-clear" onClick={clearFilters} aria-label="Limpiar filtros">
                                <LuX size={14} />
                            </button>
                        )}
                        {showFilter && (
                            <div className="bbt-filter-pop">
                                {filterFields.map(f => (
                                    <FormControl key={f.label} variant="outlined" size="small" className="glass-filter-input" sx={{ minWidth: 110, ...SX_FILTRO(!!f.value) }}>
                                        <InputLabel>{f.label}</InputLabel>
                                        <Select value={f.value} onChange={(e) => f.set(e.target.value)} label={f.label}>
                                            <MenuItem value=""><em>None</em></MenuItem>
                                            {f.options.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
                                        </Select>
                                    </FormControl>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bbt-pills" role="group" aria-label="Tipo de gasto">
                        {PILLS.map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                className={`bbt-pill${quick === key ? ' is-active' : ''}`}
                                aria-pressed={quick === key}
                                onClick={() => setQuick(key)}
                            >
                                {label}
                                <span className="bbt-pill-n">{counts[key]}</span>
                            </button>
                        ))}
                    </div>

                    <div className="bbt-spacer" />

                    <div className="bbt-month">
                        <span className={`bbt-month-opt${!isSwitchOn ? ' is-on' : ''}`}>
                            <LuCalendar size={16} aria-hidden="true" />
                            {mesCapitalizado}
                        </span>
                        <button
                            type="button"
                            role="switch"
                            aria-checked={isSwitchOn}
                            aria-label="Ver todos los meses"
                            className={`switch-track ${isSwitchOn ? 'on' : ''}`}
                            onClick={handleSwitchWithLoading}
                            style={{ width: 60, height: 32 }}
                        >
                            <span className="switch-thumb" style={{ width: 24, height: 24, top: 4, left: isSwitchOn ? 32 : 4 }} />
                        </button>
                        <span className={`bbt-month-opt${isSwitchOn ? ' is-on' : ''}`}>
                            <LuLayers size={16} aria-hidden="true" />
                            Todas
                        </span>
                    </div>

                    <button type="button" className="bbt-export" onClick={exportToExcel} aria-label="Exportar a Excel" title="Exportar a Excel">
                        <LuFileSpreadsheet size={16} aria-hidden="true" /> Exportar
                    </button>

                    <div className="agregar-split-btn" ref={agregarMenuRef}>
                        <div className="agregar-split-inner">
                            <button type="button" className="agregar-main" onClick={() => openModal('nuevo')}>
                                <LuPlus size={16} aria-hidden="true" /> Agregar
                            </button>
                            <button
                                type="button"
                                className="agregar-arrow"
                                aria-label="Más opciones para agregar"
                                aria-expanded={showAgregarMenu}
                                onClick={() => setShowAgregarMenu(m => !m)}
                            >
                                <LuChevronDown size={14} aria-hidden="true" />
                            </button>
                        </div>
                        {showAgregarMenu && (
                            <div className="agregar-dropdown">
                                <button type="button" onClick={() => { openModal('nuevo'); setShowAgregarMenu(false); }}>
                                    <LuReceipt size={16} aria-hidden="true" /> Nuevo gasto
                                </button>
                                <button type="button" onClick={() => { openModal('fondos'); setShowAgregarMenu(false); }}>
                                    <LuPiggyBank size={16} aria-hidden="true" /> Agregar fondos
                                </button>
                                <button type="button" onClick={() => { navigate('/tarjetas'); setShowAgregarMenu(false); }}>
                                    <LuLandmark size={16} aria-hidden="true" /> Actualizar cierre
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="bbt-card">
                    <div className="bbt-scroll">
                        <table className="bbt" id="tabla">
                            <thead>
                                <tr>
                                    {COLS.map(([key, label, cls]) => {
                                        const active = sortConfig.key === key && sortConfig.direction !== 'default';
                                        const Ico = !active ? LuArrowUpDown : sortConfig.direction === 'ascending' ? LuArrowUp : LuArrowDown;
                                        return (
                                            <th
                                                key={key}
                                                className={cls}
                                                aria-sort={!active ? 'none' : sortConfig.direction}
                                            >
                                                <button type="button" className={`bbt-sort${active ? ' is-active' : ''}`} onClick={() => handleSort(key)}>
                                                    {label}
                                                    <Ico size={13} aria-hidden="true" />
                                                </button>
                                            </th>
                                        );
                                    })}
                                    <th className="c-r">Acciones</th>
                                </tr>
                            </thead>

                            <tbody>
                                {isTableLoading ? (
                                    <SkTableRows rows={8} />
                                ) : filteredData.length === 0 ? (
                                    <tr className="bbt-empty-row">
                                        <td colSpan={9}>
                                            <div className="bbt-empty">
                                                <LuInbox size={32} aria-hidden="true" />
                                                <p>No hay gastos para mostrar</p>
                                                <button type="button" className="agregar-main bbt-empty-cta" onClick={() => openModal('nuevo')}>
                                                    <LuPlus size={16} aria-hidden="true" /> Agregar gasto
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredData.slice(0, visible).map((item) => {
                                    const showModal = item.tipo === 'credito' && item.medio !== 'Efectivo' && item.medio !== 'Transferencia' && !gastoEntraEsteMes(item, mydata);
                                    const cuotasRest = calcularCuotas(item);
                                    const IcoMedio = item.isFijo ? LuRepeat : item.medio === 'Efectivo' ? LuBanknote : item.medio === 'Transferencia' ? LuArrowLeftRight : LuCreditCard;
                                    const etiquetaActual = labels[item.id] || item.etiqueta || '';
                                    const colorEtiqueta = etiquetaActual ? getEtiquetaColor(etiquetaActual, mydata.etiquetas) : 'transparent';

                                    return (
                                        <tr key={item.id} className={`bbt-row${showModal ? ' is-next' : ''}`}>
                                            <td>
                                                <div className="bbt-obj">
                                                    <span className="bbt-obj-icon" title={item.isFijo ? 'Gasto fijo' : item.medio}>
                                                        <IcoMedio size={17} aria-hidden="true" />
                                                    </span>
                                                    <span className="bbt-obj-name">{item.objeto}</span>
                                                    {showModal && (
                                                        <span
                                                            className="bbt-next"
                                                            title={`Compra posterior al cierre: se factura en el resumen de ${mesSiguiente}`}
                                                        >
                                                            <LuClock size={12} aria-hidden="true" />
                                                            Entra en {mesSiguiente}
                                                        </span>
                                                    )}
                                                    {item.viajeId && (
                                                        <span className="bbt-viaje" title={`Gasto de viaje: ${item.viajeNombre || ''}`}>
                                                            ✈️ {item.viajeNombre || 'Viaje'}
                                                        </span>
                                                    )}
                                                    {item.compartidoConNombre && (
                                                        <span className="bbt-shared">
                                                            <LuUsers size={12} aria-hidden="true" />
                                                            {item.compartidoConNombre}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="num">{item.fecha}</td>
                                            <td>{item.medio}</td>
                                            <td className="num c-c">{item.isFijo || cuotasRest === Infinity ? '∞' : typeof cuotasRest === 'number' && !isNaN(cuotasRest) ? `${Math.min(Number(item.cuotas), Number(item.cuotas) - cuotasRest + 1)}/${item.cuotas}` : 'N/A'}</td>
                                            <td>{item.banco}</td>
                                            <td className="num c-c">{item.cantidad}</td>
                                            <td className={`num c-r bbt-precio${item.isFijo ? ' is-fijo' : ''}`}>{renderPrecio(item)}</td>
                                            <td>
                                                <FormControl
                                                    variant="standard"
                                                    className="bbt-chip"
                                                    style={{ '--chip': etiquetaActual ? colorEtiqueta : 'var(--color-text-muted)' }}
                                                >
                                                    <Select
                                                        value={etiquetaActual}
                                                        onChange={(e) => {
                                                            handleLabelChange(item.id, e.target.value);
                                                            handleLabelConfirm(item.id);
                                                        }}
                                                        autoWidth
                                                        displayEmpty
                                                        disableUnderline
                                                        inputProps={{ 'aria-label': `Grupo de ${item.objeto}` }}
                                                        renderValue={(v) => (
                                                            <span className="bbt-chip-label">
                                                                {v ? (
                                                                    <EtiquetaIcon
                                                                        size={18}
                                                                        color={colorEtiqueta}
                                                                        icono={etiquetasUnicas.find(e => e.nombre === v)?.icono}
                                                                    />
                                                                ) : <span className="bbt-chip-dot" />}
                                                                {v || 'Sin grupo'}
                                                            </span>
                                                        )}
                                                        sx={SX_CHIP}
                                                    >
                                                        <MenuItem value=""><em>None</em></MenuItem>
                                                        {etiquetasUnicas.map((et) => (
                                                            <MenuItem key={et.nombre} value={et.nombre} sx={{ gap: '10px' }}>
                                                                <EtiquetaIcon icono={et.icono} color={et.color} />
                                                                <ListItemText primary={et.nombre} sx={{
                                                                    '& .MuiListItemText-primary': { fontSize: '12px', padding: 0, margin: 0 },
                                                                }} />
                                                                <IconButton
                                                                    size="small"
                                                                    aria-label={`Eliminar grupo ${et.nombre}`}
                                                                    onClick={() => openModal('eliminarEtiqueta', item, et.nombre)}
                                                                    sx={{ ml: 'auto' }}
                                                                >
                                                                    <LuTrash2 size={15} />
                                                                </IconButton>
                                                            </MenuItem>
                                                        ))}
                                                        <MenuItem>
                                                            <Button onClick={() => openModal('crearEtiqueta', item)}>
                                                                Crear Grupo
                                                            </Button>
                                                        </MenuItem>
                                                    </Select>
                                                </FormControl>
                                            </td>
                                            <td className="c-r">
                                                <div className="bbt-actions">
                                                    {cuotasRest >= 1 && (
                                                        <button type="button" className="bbt-act" aria-label={`Editar ${item.objeto}`} onClick={() => openModal('editar', item)}>
                                                            <LuPencil size={16} aria-hidden="true" />
                                                        </button>
                                                    )}
                                                    <button type="button" className="bbt-act is-danger" aria-label={`Eliminar ${item.objeto}`} onClick={() => openModal('eliminar', item)}>
                                                        <LuTrash2 size={16} aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {visible < filteredData.length && (
                                    <tr ref={moreRef}><td colSpan={9} style={{ height: 1, padding: 0, border: 0 }} /></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="bbt-footer">
                        <span className="bbt-count">Mostrando {filteredData.length} de {data.length} gastos</span>
                        <span className="bbt-totals">
                            <span className="bbt-total">$ {fmt(totalARS)}</span>
                            {totalUSD > 0 && <span className="bbt-total-usd">US$ {fmt(totalUSD)}</span>}
                        </span>
                    </div>
                </div>
            </div>
        </section >
    );
}

export default Table;
