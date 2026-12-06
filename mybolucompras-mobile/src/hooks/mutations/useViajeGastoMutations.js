import { useMutation, useQueryClient } from '@tanstack/react-query';
import { viajeGastosService } from '../../services/viajeGastosService';
import { useAuth } from '../../context/AuthContext';

export function useViajeGastoMutations(viajeId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const agregar = useMutation({
    mutationFn: ({ gastoData, splitConfig, viajeParticipantes }) =>
      viajeGastosService.agregarGasto(viajeId, gastoData, splitConfig, viajeParticipantes),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['viaje-gastos', viajeId] });
    },
  });

  const editar = useMutation({
    mutationFn: ({ gastoId, gastoData, splitConfig, viajeParticipantes }) =>
      viajeGastosService.editarGasto(gastoId, gastoData, splitConfig, viajeParticipantes),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['viaje-gastos', viajeId] });
    },
  });

  const eliminar = useMutation({
    mutationFn: (gastoId) => viajeGastosService.eliminarGasto(gastoId),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['viaje-gastos', viajeId] });
    },
  });

  return { agregar, editar, eliminar };
}
