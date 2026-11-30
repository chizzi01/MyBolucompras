import React, { createContext, useContext, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { gastosService } from '../services/gastosService';
import { configuracionService } from '../services/configuracionService';
import { etiquetasService } from '../services/etiquetasService';
import { presupuestosService } from '../services/presupuestosService';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import { isDemoMode, DEMO_GASTOS, DEMO_MYDATA } from '../lib/demoMode';

const DataContext = createContext(null);

// Cache local (stale-while-revalidate): pinta al instante y revalida en segundo plano.
const cacheKey = (uid) => `bb_cache_v1_${uid}`;
const readCache = (uid) => {
  try { return uid ? JSON.parse(localStorage.getItem(cacheKey(uid))) : null; } catch { return null; }
};
const REVALIDATE_MS = 60 * 1000;

export function DataProvider({ children }) {
  const { user } = useAuth();
  const demo = isDemoMode();

  const cached = useRef(demo ? null : readCache(user?.id)).current;
  const lastFetch = useRef(0);
  const [gastos, setGastos] = useState(demo ? DEMO_GASTOS : (cached?.gastos || []));
  const [mydata, setMydata] = useState(demo ? DEMO_MYDATA : cached?.mydata || {
    cierre: '', vencimiento: '', cierreAnterior: '', vencimientoAnterior: '',
    fondos: 0, etiquetas: [], presupuestos: {},
    bancosHabilitados: [], mediosHabilitados: [], monedaPreferida: 'ARS',
    modoViajeActivo: false, modoViajeViajeId: null, modoViajePromptedIds: [],
  });
  const [loading, setLoading] = useState(!demo && !cached);
  const [error, setError] = useState(null);

  const cargarDatos = useCallback(async (silent = false) => {
    if (demo || !user) return;
    if (!silent && !cached) setLoading(true);
    lastFetch.current = Date.now();
    try {
      const [gastosData, configData] = await Promise.all([
        gastosService.getAll(),
        configuracionService.get(),
      ]);
      setGastos(gastosData);
      if (configData) {
        const pendingKey = `pendingConfig_${user.email}`;
        const pending = localStorage.getItem(pendingKey);
        if (pending) {
          try {
            const pendingConfig = JSON.parse(pending);
            const merged = { ...configData, ...pendingConfig };
            await configuracionService.actualizar(merged);
            setMydata(merged);
            localStorage.removeItem(pendingKey);
          } catch {
            setMydata(configData);
          }
        } else {
          setMydata(configData);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id, demo]);

  useEffect(() => {
    cargarDatos(true);
  }, [cargarDatos]);

  // Persistir cache cuando cambian los datos (ya cargados)
  useEffect(() => {
    if (demo || !user || loading) return;
    const id = setTimeout(() => {
      try { localStorage.setItem(cacheKey(user.id), JSON.stringify({ gastos, mydata })); } catch { /* cuota llena */ }
    }, 500);
    return () => clearTimeout(id);
  }, [gastos, mydata, loading, user?.id, demo]);

  // Actualizar solo si hay cambios en la base (realtime) + revalidar al volver a la ventana
  useEffect(() => {
    if (demo || !user) return;
    let timer;
    const refetch = () => { clearTimeout(timer); timer = setTimeout(() => cargarDatos(true), 600); };
    const channel = supabase.channel(`bb-data-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gastos', filter: `user_id=eq.${user.id}` }, refetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion_usuario', filter: `user_id=eq.${user.id}` }, refetch)
      .subscribe();
    const onFocus = () => { if (Date.now() - lastFetch.current > REVALIDATE_MS) cargarDatos(true); };
    window.addEventListener('focus', onFocus);
    return () => { clearTimeout(timer); window.removeEventListener('focus', onFocus); supabase.removeChannel(channel); };
  }, [cargarDatos, user?.id, demo]);

  // --- GASTOS ---
  const agregarGasto = async (gasto, sharedWith = null) => {
    if (demo) {
      const nuevo = { ...gasto, id: `demo-${Date.now()}`, precio: `$ ${Number(gasto.precio).toFixed(2)}`, fecha: gasto.fecha.includes('-') ? gasto.fecha.split('-').reverse().join('/') : gasto.fecha };
      setGastos(prev => [nuevo, ...prev]);
      return nuevo;
    }
    const nuevo = await gastosService.crear(gasto, sharedWith);
    setGastos(prev => [nuevo, ...prev]);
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
    const merged = { ...mydata, ...nuevaConfig };
    if (!demo) await configuracionService.actualizar(merged);
    setMydata(merged);
  };

  const actualizarCierre = async (cierre, vencimiento, cierreAnterior, vencimientoAnterior) => {
    const nuevaConfig = { ...mydata, cierre, vencimiento, cierreAnterior, vencimientoAnterior };
    if (!demo) await configuracionService.actualizar(nuevaConfig);
    setMydata(nuevaConfig);
  };

  const actualizarFondos = async (fondos) => {
    const nuevaConfig = { ...mydata, fondos: Number(fondos) };
    if (!demo) await configuracionService.actualizar(nuevaConfig);
    setMydata(nuevaConfig);
  };

  // --- ETIQUETAS ---
  const agregarEtiqueta = async (nombre, color) => {
    if (demo) {
      setMydata(prev => ({ ...prev, etiquetas: [...(prev.etiquetas || []), { nombre, color }] }));
      return;
    }
    const etiquetasActualizadas = await etiquetasService.agregar(mydata, { nombre, color });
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
      etiquetasService.eliminar(mydata, nombre),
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
    const presupuestosActualizados = await presupuestosService.actualizar(mydata, etiqueta, monto, visible);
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
    const presupuestosActualizados = await presupuestosService.toggleVisibilidad(mydata, etiqueta);
    setMydata(prev => ({ ...prev, presupuestos: presupuestosActualizados }));
  };

  // Funciones solo dependen de mydata/demo; estado cubre el resto
  const value = useMemo(() => ({
      gastos, mydata, loading, error, demo, cargarDatos,
      agregarGasto, editarGasto, eliminarGasto, actualizarEtiquetaGasto,
      actualizarConfig, actualizarCierre, actualizarFondos,
      agregarEtiqueta, eliminarEtiqueta,
      actualizarPresupuesto, toggleVisibilidadPresupuesto,
      setMydata,
  }), [gastos, mydata, loading, error, demo, cargarDatos]); // eslint-disable-line react-hooks/exhaustive-deps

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
