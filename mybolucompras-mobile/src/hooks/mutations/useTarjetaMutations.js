import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tarjetasService } from '../../services/tarjetasService';
import { useAuth } from '../../context/AuthContext';
import { validarFechasTarjeta } from '../../utils/cuotas';

const FECHAS = ['cierre', 'vencimiento', 'cierreAnterior', 'vencimientoAnterior'];

export function useTarjetaMutations() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const queryKey = ['tarjetas', user?.id];
  const invalidar = () => queryClient.invalidateQueries({ queryKey });

  const crear = useMutation({
    mutationFn: (t) => {
      if (FECHAS.some(k => t[k])) {
        const error = validarFechasTarjeta(t);
        if (error) throw new Error(error);
      }
      return tarjetasService.crear(t);
    },
    onSettled: invalidar,
  });

  // Actualiza cierre/vto (y cualquier otro campo) validando el resultado final por tarjeta.
  const actualizar = useMutation({
    mutationFn: ({ id, patch }) => {
      if (FECHAS.some(k => k in patch)) {
        const actual = queryClient.getQueryData(queryKey)?.find(t => t.id === id);
        const error = validarFechasTarjeta({ ...actual, ...patch });
        if (error) throw new Error(error);
      }
      return tarjetasService.actualizar(id, patch);
    },
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old => (old ?? []).map(t => (t.id === id ? { ...t, ...patch } : t)));
      return { prev };
    },
    onError: (_, __, ctx) => { if (ctx?.prev !== undefined) queryClient.setQueryData(queryKey, ctx.prev); },
    onSettled: invalidar,
  });

  // Mismo patch de fechas en varias tarjetas, una sola mutación (snapshot/rollback únicos).
  const copiarATodas = useMutation({
    mutationFn: ({ ids, patch }) => {
      const error = validarFechasTarjeta(patch);
      if (error) throw new Error(error);
      return Promise.all(ids.map(id => tarjetasService.actualizar(id, patch)));
    },
    onMutate: async ({ ids, patch }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old => (old ?? []).map(t => (ids.includes(t.id) ? { ...t, ...patch } : t)));
      return { prev };
    },
    onError: (_, __, ctx) => { if (ctx?.prev !== undefined) queryClient.setQueryData(queryKey, ctx.prev); },
    onSettled: invalidar,
  });

  const borrar = useMutation({
    mutationFn: (id) => tarjetasService.borrar(id),
    onSettled: () => { invalidar(); queryClient.invalidateQueries({ queryKey: ['gastos'] }); },
  });

  const ordenar = useMutation({
    mutationFn: (ids) => tarjetasService.ordenar(ids),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, old => ids.map((id, orden) => ({ ...old.find(t => t.id === id), orden })));
      return { prev };
    },
    onError: (_, __, ctx) => { if (ctx?.prev !== undefined) queryClient.setQueryData(queryKey, ctx.prev); },
    onSettled: invalidar,
  });

  return { crear, actualizar, copiarATodas, borrar, ordenar };
}
