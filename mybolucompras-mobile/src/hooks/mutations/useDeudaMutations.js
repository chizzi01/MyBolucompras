import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deudoresService } from '../../services/deudoresService';
import { useAuth } from '../../context/AuthContext';
import { gastoEntraEsteMes } from '../../utils/cuotas';
import { toISODate } from '../../utils/formatters';

const deudaEntraEsteMes = (deuda, mydata) =>
  gastoEntraEsteMes({ ...deuda, fecha: deuda.fechaDeuda }, mydata);

const esTemp = (id) => String(id).startsWith('temp-');
const rechazarSiTemp = (id) => esTemp(id)
  ? Promise.reject(new Error('La deuda todavía se está guardando, probá de nuevo en unos segundos'))
  : null;

export function useDeudaMutations() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = ['deudas', user?.id];

  const agregar = useMutation({
    mutationFn: ({ deuda, sharedWith = null }) => deudoresService.crear(deuda, sharedWith),
    onMutate: async ({ deuda }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old => [{ id: `temp-${Date.now()}`, ...deuda }, ...(old ?? [])]);
      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev !== undefined) queryClient.setQueryData(queryKey, context.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const editar = useMutation({
    mutationFn: ({ id, deuda }) => rechazarSiTemp(id) ?? deudoresService.actualizar(id, deuda),
    onMutate: async ({ id, deuda }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old =>
        (old ?? []).map(d => d.id === id ? { ...d, ...deuda } : d)
      );
      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev !== undefined) queryClient.setQueryData(queryKey, context.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const eliminar = useMutation({
    mutationFn: (id) => rechazarSiTemp(id) ?? deudoresService.eliminar(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old => (old ?? []).filter(d => d.id !== id));
      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev !== undefined) queryClient.setQueryData(queryKey, context.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const marcarPagada = useMutation({
    mutationFn: ({ id, deuda, nombre, mydata }) => {
      if (esTemp(id)) return rechazarSiTemp(id);
      if (!mydata) return Promise.reject(new Error('La configuración todavía no cargó, probá de nuevo'));
      if (!deudaEntraEsteMes(deuda, mydata)) {
        return Promise.reject(new Error('No se puede marcar como pagada una deuda que todavía no entra este mes'));
      }
      return deudoresService.marcarPagadaConNotificacion(id, deuda, nombre, mydata);
    },
    onMutate: async ({ id, deuda, mydata }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      if (!deudaEntraEsteMes(deuda, mydata)) return { prev };
      const today = toISODate(new Date()).split('-').reverse().join('/');
      queryClient.setQueryData(queryKey, old =>
        (old ?? []).map(d => d.id === id ? { ...d, pagado: true, fechaPago: today } : d)
      );
      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev !== undefined) queryClient.setQueryData(queryKey, context.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  // Un solo mutate para varias deudas: errores agregados, un solo rollback/invalidate.
  const marcarVariasPagadas = useMutation({
    mutationFn: async ({ deudas, nombre, mydata }) => {
      if (!mydata) throw new Error('La configuración todavía no cargó, probá de nuevo');
      const fallidas = [];
      for (const d of deudas) {
        if (esTemp(d.id) || !deudaEntraEsteMes(d, mydata)) { fallidas.push(d); continue; }
        try { await deudoresService.marcarPagadaConNotificacion(d.id, d, nombre, mydata); }
        catch { fallidas.push(d); }
      }
      if (fallidas.length) {
        throw new Error(`No se pudieron marcar ${fallidas.length} de ${deudas.length} deudas`);
      }
    },
    onMutate: async ({ deudas }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      const ids = new Set(deudas.map(d => d.id));
      const today = toISODate(new Date()).split('-').reverse().join('/');
      queryClient.setQueryData(queryKey, old =>
        (old ?? []).map(d => ids.has(d.id) ? { ...d, pagado: true, fechaPago: today } : d)
      );
      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev !== undefined) queryClient.setQueryData(queryKey, context.prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const enviarRecordatorio = useMutation({
    mutationFn: ({ deuda, nombre }) => deudoresService.enviarRecordatorio(deuda, nombre),
    onMutate: async ({ deuda }) => {
      const prev = queryClient.getQueryData(queryKey);
      const now = new Date().toISOString();
      queryClient.setQueryData(queryKey, old =>
        (old ?? []).map(d => d.id === deuda.id ? { ...d, ultimoRecordatorio: now } : d)
      );
      return { prev };
    },
    onError: (_, __, context) => {
      if (context?.prev !== undefined) queryClient.setQueryData(queryKey, context.prev);
    },
  });

  return { agregar, editar, eliminar, marcarPagada, marcarVariasPagadas, enviarRecordatorio };
}
