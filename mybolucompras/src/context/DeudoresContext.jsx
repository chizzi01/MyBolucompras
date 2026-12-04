import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { deudoresService } from '../services/deudoresService';
import { useAuth } from './AuthContext';
import { deudaEntraEsteMes } from '../utils/cuotas';
import { isDemoMode } from '../lib/demoMode';
import { qk } from '../lib/queryKeys';
import { upsertFirst } from '../lib/realtimeCache';
import { optimisticUpdate } from '../lib/optimistic';

const EMPTY = [];

export function useDeudores() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.id;
  const key = qk.deudas(uid);
  const demo = isDemoMode();
  const [mutationError, setMutationError] = useState(null);

  const query = useQuery({
    queryKey: key,
    queryFn: deudoresService.getAll,
    enabled: !!uid && !demo,
  });

  const deudas = query.data ?? EMPTY;
  const loading = !!uid && !demo && query.isPending;
  const error = mutationError ?? query.error?.message ?? null;

  const fail = (err) => {
    setMutationError(err.message);
    throw err;
  };

  const agregarDeuda = async (deuda, sharedWith = null) => {
    try {
      const nueva = await deudoresService.crear(deuda, sharedWith);
      queryClient.setQueryData(key, (prev) => upsertFirst(prev, nueva));
      return nueva;
    } catch (err) {
      return fail(err);
    }
  };

  const editarDeuda = async (id, deuda) => {
    const rollback = optimisticUpdate(queryClient, key, (prev = EMPTY) =>
      prev.map(d => d.id === id ? { ...d, ...deuda } : d));
    try {
      const actualizada = await deudoresService.actualizar(id, deuda);
      queryClient.setQueryData(key, (prev = EMPTY) => prev.map(d => d.id === id ? actualizada : d));
    } catch (err) {
      rollback();
      fail(err);
    }
  };

  const marcarPagada = async (id, deudaActual, mydata) => {
    if (!deudaEntraEsteMes(deudaActual, mydata)) {
      throw new Error('No se puede marcar como pagada una deuda que todavía no entra este mes');
    }
    const fechaPago = new Date().toLocaleDateString('en-CA').split('-').reverse().join('/');
    const rollback = optimisticUpdate(queryClient, key, (prev = EMPTY) =>
      prev.map(d => d.id === id ? { ...d, pagado: true, fechaPago } : d));
    try {
      await deudoresService.marcarPagada(id, deudaActual);
    } catch (err) {
      rollback();
      fail(err);
    }
  };

  const eliminarDeuda = async (id) => {
    const rollback = optimisticUpdate(queryClient, key, (prev = EMPTY) => prev.filter(d => d.id !== id));
    try {
      await deudoresService.eliminar(id);
    } catch (err) {
      rollback();
      fail(err);
    }
  };

  const recargar = () => {
    setMutationError(null);
    return queryClient.invalidateQueries({ queryKey: key });
  };

  return { deudas, loading, error, agregarDeuda, editarDeuda, marcarPagada, eliminarDeuda, recargar };
}
