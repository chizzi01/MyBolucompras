// src/context/ViajesContext.jsx
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthContext';
import { viajesService } from '../services/viajesService';
import { viajeGastosService } from '../services/viajeGastosService';
import { viajePagosService } from '../services/viajePagosService';
import { viajeActividadesService } from '../services/viajeActividadesService';
import { viajeNotasService } from '../services/viajeNotasService';
import { isDemoMode } from '../lib/demoMode';
import { qk } from '../lib/queryKeys';
import { upsertFirst } from '../lib/realtimeCache';
import { optimisticUpdate } from '../lib/optimistic';

const EMPTY = [];

// Opciones compartidas entre el prefetch de la lista y la pantalla de detalle.
export const viajeQueryOptions = {
  viaje: (id) => ({ queryKey: qk.viaje(id), queryFn: () => viajesService.getById(id) }),
  gastos: (id) => ({ queryKey: qk.viajeGastos(id), queryFn: () => viajeGastosService.getByViaje(id) }),
  pagos: (id) => ({ queryKey: qk.viajePagos(id), queryFn: () => viajePagosService.getByViaje(id) }),
  actividades: (id) => ({ queryKey: qk.viajeActividades(id), queryFn: () => viajeActividadesService.getByViaje(id) }),
  notas: (id) => ({
    queryKey: qk.viajeNotas(id),
    queryFn: () => Promise.all([viajeNotasService.getChecklist(id), viajeNotasService.getNotas(id)])
      .then(([checklist, notas]) => ({ checklist, notas })),
  }),
};

export function prefetchViaje(queryClient, id) {
  if (isDemoMode()) return;
  queryClient.prefetchQuery(viajeQueryOptions.viaje(id));
  queryClient.prefetchQuery(viajeQueryOptions.gastos(id));
  queryClient.prefetchQuery(viajeQueryOptions.pagos(id));
}

export function useViajes() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.id;
  const key = qk.viajes(uid);
  const demo = isDemoMode();
  const [mutationError, setMutationError] = useState(null);

  const query = useQuery({
    queryKey: key,
    queryFn: viajesService.getAll,
    enabled: !!uid && !demo,
  });

  const viajes = query.data ?? EMPTY;
  const loading = !!uid && !demo && query.isPending;
  const error = mutationError ?? query.error?.message ?? null;

  const fail = (err) => {
    setMutationError(err.message);
    throw err;
  };

  const crear = async (titulo, emoji, participanteIds, fechaDesde, fechaHasta) => {
    try {
      const nuevo = await viajesService.crear(titulo, emoji, participanteIds, fechaDesde, fechaHasta);
      queryClient.setQueryData(key, (prev) => upsertFirst(prev, nuevo));
      return nuevo;
    } catch (err) {
      return fail(err);
    }
  };

  const editarViaje = async (id, campos) => {
    const rollback = optimisticUpdate(queryClient, key, (prev = EMPTY) =>
      prev.map(v => v.id === id ? { ...v, ...campos } : v));
    try {
      await viajesService.editarViaje(id, campos);
      queryClient.invalidateQueries({ queryKey: qk.viaje(id) });
    } catch (err) {
      rollback();
      fail(err);
    }
  };

  const cambiarEstado = async (id, accion, campos) => {
    // Sin optimismo: puede fallar por validación.
    try {
      await viajesService[accion](id);
    } catch (err) {
      return fail(err);
    }
    queryClient.setQueryData(key, (prev = EMPTY) =>
      prev.map(v => v.id === id ? { ...v, ...campos } : v));
    queryClient.invalidateQueries({ queryKey: qk.viaje(id) });
    queryClient.invalidateQueries({ queryKey: qk.gastos(uid) });
  };

  const cerrar = (id) => cambiarEstado(id, 'cerrar', {
    estado: 'cerrado', fechaCierre: new Date().toISOString(),
  });

  const reabrir = (id) => cambiarEstado(id, 'reabrir', { estado: 'activo', fechaCierre: null });

  const eliminar = async (id) => {
    const rollback = optimisticUpdate(queryClient, key, (prev = EMPTY) => prev.filter(v => v.id !== id));
    try {
      await viajesService.eliminar(id);
    } catch (err) {
      rollback();
      fail(err);
    }
  };

  const recargar = () => {
    setMutationError(null);
    return queryClient.invalidateQueries({ queryKey: key });
  };

  return { viajes, loading, error, crear, editarViaje, cerrar, reabrir, eliminar, recargar };
}
