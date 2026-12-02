import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { configuracionService } from '../../services/configuracionService';
import { useTarjetas } from './useTarjetas';
import { useAuth } from '../../context/AuthContext';

const defaultMydata = {
  cierre: '', vencimiento: '',
  cierreAnterior: '', vencimientoAnterior: '',
  fondos: 0, etiquetas: [], presupuestos: {},
  presupuestoMensualMax: 0, bancosHabilitados: [],
  mediosHabilitados: [], monedaPreferida: 'ARS',
  modoViajeActivo: false, modoViajeViajeId: null, modoViajePromptedIds: [],
};

export function useConfiguracion() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['configuracion', user?.id],
    queryFn: configuracionService.get,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    enabled: !!user,
    placeholderData: defaultMydata,
  });
  // mydata.tarjetas: cuotas.js resuelve cierre/vto por gasto.tarjetaId (fallback: globales).
  const { tarjetas } = useTarjetas();
  const mydata = useMemo(() => ({ ...(query.data ?? defaultMydata), tarjetas }), [query.data, tarjetas]);
  return {
    ...query,
    mydata,
    // placeholderData hace que isLoading sea false apenas se monta, aunque
    // todavía no llegó el dato real — dataUpdatedAt sigue en 0 hasta el
    // primer fetch exitoso, así que es el indicador confiable de "todavía
    // estoy mostrando el placeholder, no el dato real".
    // isError corta el splash eterno si el primer fetch falla (A3); DataGate ofrece reintentar.
    loading: !!user && query.dataUpdatedAt === 0 && !query.isError,
    sinDatos: !!user && query.dataUpdatedAt === 0 && query.isError,
  };
}
