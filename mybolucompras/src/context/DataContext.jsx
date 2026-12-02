import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { gastosService } from '../services/gastosService';
import { tarjetasService } from '../services/tarjetasService';
import { validarFechasTarjeta } from '../utils/cuotas';
import { configuracionService } from '../services/configuracionService';
import { etiquetasService } from '../services/etiquetasService';
import { presupuestosService } from '../services/presupuestosService';
import { useAuth } from './AuthContext';
import { isDemoMode, DEMO_GASTOS, DEMO_MYDATA } from '../lib/demoMode';
import { qk } from '../lib/queryKeys';
import { upsertFirst } from '../lib/realtimeCache';

const DataContext = createContext(null);

const EMPTY = [];

const DEFAULT_MYDATA = {
  cierre: '', vencimiento: '', cierreAnterior: '', vencimientoAnterior: '',
  fondos: 0, etiquetas: [], presupuestos: {},
  bancosHabilitados: [], mediosHabilitados: [], monedaPreferida: 'ARS',
  modoViajeActivo: false, modoViajeViajeId: null, modoViajePromptedIds: [],
};

export function DataProvider({ children }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const demo = isDemoMode();
  const uid = user?.id;
  const gastosKey = qk.gastos(uid);
  const configKey = qk.config(uid);

  // Demo: siembra una sola vez; las queries quedan deshabilitadas
  useState(() => {
    if (demo) {
      queryClient.setQueryData(qk.gastos(uid), DEMO_GASTOS);
      queryClient.setQueryData(qk.config(uid), DEMO_MYDATA);
    }
    return null;
  });

  const fetchConfig = async () => {
    const configData = await configuracionService.get();
    if (!configData) return DEFAULT_MYDATA;
    const pendingKey = `pendingConfig_${user.email}`;
    const pending = localStorage.getItem(pendingKey);
    if (!pending) return configData;
    try {
      const merged = { ...configData, ...JSON.parse(pending) };
      await configuracionService.actualizar(merged);
      localStorage.removeItem(pendingKey);
      return merged;
    } catch {
      return configData;
    }
  };

  const enabled = !!uid && !demo;
  const gastosQ = useQuery({ queryKey: gastosKey, queryFn: gastosService.getAll, enabled });
  const configQ = useQuery({ queryKey: configKey, queryFn: fetchConfig, enabled });
  const tarjetasKey = qk.tarjetas(uid);
  const tarjetasQ = useQuery({ queryKey: tarjetasKey, queryFn: tarjetasService.list, enabled });

  const gastos = gastosQ.data ?? EMPTY;
  const tarjetas = tarjetasQ.data ?? EMPTY;
  // mydata.tarjetas: cuotas.js resuelve cierre/vto por gasto.tarjetaId (fallback: globales).
  const mydata = useMemo(() => ({ ...(configQ.data ?? DEFAULT_MYDATA), tarjetas }), [configQ.data, tarjetas]);
  const loading = !demo && (gastosQ.isPending || configQ.isPending);
  const error = (gastosQ.error || configQ.error)?.message ?? null;

  const setGastos = useCallback((fn) => queryClient.setQueryData(gastosKey, (prev) => fn(prev ?? [])), [queryClient, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const setMydata = useCallback((v) => queryClient.setQueryData(
    configKey,
    (prev) => (typeof v === 'function' ? v(prev ?? DEFAULT_MYDATA) : v),
  ), [queryClient, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  // Lectura fresca de config para que las mutaciones no dependan de un closure viejo
  const getMydata = () => queryClient.getQueryData(configKey) ?? DEFAULT_MYDATA;

  const cargarDatos = useCallback(() => {
    if (demo || !uid) return Promise.resolve();
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: gastosKey }),
      queryClient.invalidateQueries({ queryKey: configKey }),
    ]);
  }, [queryClient, uid, demo]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- GASTOS ---
  const agregarGasto = async (gasto, sharedWith = null) => {
    if (demo) {
      const nuevo = { ...gasto, id: `demo-${Date.now()}`, precio: `$ ${Number(gasto.precio).toFixed(2)}`, fecha: gasto.fecha.includes('-') ? gasto.fecha.split('-').reverse().join('/') : gasto.fecha };
      setGastos(prev => upsertFirst(prev, nuevo));
      return nuevo;
    }
    const nuevo = await gastosService.crear(gasto, sharedWith);
    setGastos(prev => upsertFirst(prev, nuevo));
    return nuevo;
  };

  const editarGasto = async (id, gasto, sharedWith = null) => {
    if (demo) {
      setGastos(prev => prev.map(g => g.id === id ? { ...g, ...gasto, precio: `$ ${Number(gasto.precio).toFixed(2)}` } : g));
      return;
    }
    const actualizado = await gastosService.actualizar(id, gasto, sharedWith);
    setGastos(prev => prev.map(g => g.id === id ? actualizado : g));
  };

  const eliminarGasto = async (id) => {
    if (demo) { setGastos(prev => prev.filter(g => g.id !== id)); return; }
    await gastosService.eliminar(id);
    setGastos(prev => prev.filter(g => g.id !== id));
  };

  const actualizarEtiquetaGasto = async (id, etiqueta) => {
    if (demo) { setGastos(prev => prev.map(g => g.id === id ? { ...g, etiqueta } : g)); return; }
    const actualizado = await gastosService.actualizarEtiqueta(id, etiqueta);
    setGastos(prev => prev.map(g => g.id === id ? actualizado : g));
  };

  // --- CONFIGURACION ---
  const actualizarConfig = async (nuevaConfig) => {
    const merged = { ...getMydata(), ...nuevaConfig };
    if (!demo) await configuracionService.actualizar(merged);
    setMydata(merged);
  };

  const actualizarCierre = async (cierre, vencimiento, cierreAnterior, vencimientoAnterior) => {
    const nuevaConfig = { ...getMydata(), cierre, vencimiento, cierreAnterior, vencimientoAnterior };
    if (!demo) await configuracionService.actualizar(nuevaConfig);
    setMydata(nuevaConfig);
  };

  // Avanza/edita cierre y vto de UNA tarjeta; valida el resultado final por tarjeta.
  const actualizarTarjeta = async (id, patch) => {
    const actual = queryClient.getQueryData(tarjetasKey)?.find(t => t.id === id);
    const error = validarFechasTarjeta({ ...actual, ...patch });
    if (error) throw new Error(error);
    if (!demo) await tarjetasService.actualizar(id, patch);
    queryClient.setQueryData(tarjetasKey, (prev = []) => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));
  };

  const actualizarFondos = async (fondos) => {
    const nuevaConfig = { ...getMydata(), fondos: Number(fondos) };
    if (!demo) await configuracionService.actualizar(nuevaConfig);
    setMydata(nuevaConfig);
  };

  // --- ETIQUETAS ---
  const agregarEtiqueta = async (nombre, color) => {
    if (demo) {
      setMydata(prev => ({ ...prev, etiquetas: [...(prev.etiquetas || []), { nombre, color }] }));
      return;
    }
    const etiquetasActualizadas = await etiquetasService.agregar(getMydata(), { nombre, color });
    setMydata(prev => ({ ...prev, etiquetas: etiquetasActualizadas }));
  };

  const eliminarEtiqueta = async (nombre) => {
    if (demo) {
      setGastos(prev => prev.map(g => g.etiqueta === nombre ? { ...g, etiqueta: '' } : g));
      setMydata(prev => ({
        ...prev,
        etiquetas: prev.etiquetas.filter(e => e.nombre !== nombre),
        presupuestos: Object.fromEntries(Object.entries(prev.presupuestos || {}).filter(([k]) => k !== nombre)),
      }));
      return;
    }
    const [{ etiquetas, presupuestos }] = await Promise.all([
      etiquetasService.eliminar(getMydata(), nombre),
      gastosService.quitarEtiquetaDeTodos(nombre),
    ]);
    setGastos(prev => prev.map(g => g.etiqueta === nombre ? { ...g, etiqueta: '' } : g));
    setMydata(prev => ({ ...prev, etiquetas, presupuestos }));
  };

  // --- PRESUPUESTOS ---
  const actualizarPresupuesto = async (etiqueta, monto, visible = true) => {
    if (demo) {
      setMydata(prev => ({ ...prev, presupuestos: { ...prev.presupuestos, [etiqueta]: { monto: Number(monto), visible } } }));
      return;
    }
    const presupuestosActualizados = await presupuestosService.actualizar(getMydata(), etiqueta, monto, visible);
    setMydata(prev => ({ ...prev, presupuestos: presupuestosActualizados }));
  };

  const toggleVisibilidadPresupuesto = async (etiqueta) => {
    if (demo) {
      setMydata(prev => {
        const actual = prev.presupuestos?.[etiqueta] || {};
        return { ...prev, presupuestos: { ...prev.presupuestos, [etiqueta]: { ...actual, visible: !actual.visible } } };
      });
      return;
    }
    const presupuestosActualizados = await presupuestosService.toggleVisibilidad(getMydata(), etiqueta);
    setMydata(prev => ({ ...prev, presupuestos: presupuestosActualizados }));
  };

  // Las funciones leen la config fresca del cache; el estado cubre el resto
  const value = useMemo(() => ({
      gastos, mydata, loading, error, demo, cargarDatos,
      agregarGasto, editarGasto, eliminarGasto, actualizarEtiquetaGasto,
      actualizarConfig, actualizarCierre, actualizarTarjeta, tarjetas, actualizarFondos,
      agregarEtiqueta, eliminarEtiqueta,
      actualizarPresupuesto, toggleVisibilidadPresupuesto,
      setMydata,
  }), [gastos, mydata, tarjetas, loading, error, demo, cargarDatos]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData debe usarse dentro de DataProvider');
  return ctx;
}
