import { useMemo, useCallback } from 'react';
import { useTarjetas as useTarjetasQuery } from './queries/useTarjetas';
import { useTarjetaMutations } from './mutations/useTarjetaMutations';
import { cicloTarjeta } from '../utils/cicloTarjeta';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const utc = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));

// ISO real -> {cierreDia, vencDias}. Sin fechas: 25 / 10 (default editable).
export function aUI(t) {
  if (!t.cierre) return { ...t, cierreDia: 25, vencDias: 10 };
  const vencDias = t.vencimiento ? Math.round((utc(t.vencimiento) - utc(t.cierre)) / 864e5) : 10;
  return { ...t, cierreDia: +t.cierre.slice(8, 10), vencDias };
}

// {cierreDia, vencDias} -> patch ISO (ciclo actual + anterior).
export function aPatch({ cierreDia, vencDias }) {
  const c = cicloTarjeta({ cierreDia, vencDias }, new Date());
  return {
    cierre: iso(c.proximoCierre), vencimiento: iso(c.vencimiento),
    cierreAnterior: iso(c.ultimoCierre), vencimientoAnterior: iso(addD(c.ultimoCierre, vencDias)),
  };
}

export function useTarjetasUI() {
  const { tarjetas: raw, isLoading, isError, refetch } = useTarjetasQuery();
  const { crear, actualizar: act, copiarATodas: copiar, borrar: bor } = useTarjetaMutations();
  const tarjetas = useMemo(() => raw.map(aUI), [raw]);
  const actualizar = useCallback((id, v) => act.mutateAsync({ id, patch: aPatch(v) }), [act]);
  const agregar = useCallback(t => crear.mutateAsync({ ...aPatch({ cierreDia: 25, vencDias: 10 }), ...t }), [crear]);
  const editar = useCallback((id, f) => act.mutateAsync({ id, patch: f }), [act]); // banco/red/ultimos4/alias/color
  const actualizarFechas = useCallback((id, fechas) => act.mutateAsync({ id, patch: fechas }), [act]);
  const copiarATodas = useCallback(v => copiar.mutateAsync({ ids: raw.map(t => t.id), patch: aPatch(v) }), [copiar, raw]);
  const borrar = useCallback(id => bor.mutateAsync(id), [bor]);
  // Recordatorio del día de vencimiento: 'pagado' | 'omitido' para el vencimiento `venc` (Date). Optimista.
  const marcarAvisoVenc = useCallback((id, venc, estado) => act.mutateAsync({ id, patch: { vencAvisoEstado: estado, vencAvisoFecha: iso(venc) } }), [act]);
  return { tarjetas, actualizar, agregar, editar, actualizarFechas, copiarATodas, borrar, marcarAvisoVenc, loading: isLoading, error: isError, refetch };
}
