import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { validarFechasTarjeta } from '../utils/cuotas';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { qk } from '../lib/queryKeys';
import { tarjetasService } from '../services/tarjetasService';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const DAY_MS = 864e5;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// UI: cierreDia/vencDias derivados de las fechas guardadas; cierre/vencimiento = próximo ciclo.
const conFechas = t => {
  const c = t.cierre && t.vencimiento ? parse(t.cierre) : null;
  const cierreDia = c ? c.getDate() : 1;
  const vencDias = c ? Math.round((parse(t.vencimiento) - c) / DAY_MS) : 10;
  const ciclo = cicloTarjeta({ cierreDia, vencDias }, new Date());
  // Fechas exactas del ciclo vigente: las guardadas si son válidas y el cierre no pasó; si no, las derivadas.
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const guardadas = { cierre: t.cierre, vencimiento: t.vencimiento, cierreAnterior: t.cierreAnterior, vencimientoAnterior: t.vencimientoAnterior };
  const vigentes = guardadas.cierre && guardadas.vencimiento && guardadas.cierreAnterior && guardadas.vencimientoAnterior
    && !validarFechasTarjeta(guardadas) && parse(guardadas.cierre) >= hoy;
  const fechas = vigentes ? guardadas : patch({ cierreDia, vencDias });
  return { ...t, cierreDia, vencDias, cierre: fechas.cierre, vencimiento: fechas.vencimiento, fechas };
};

// Ciclo vigente (cierre/vto + el anterior) para el día de cierre y los días a vencimiento.
const patch = ({ cierreDia, vencDias }) => {
  const c = cicloTarjeta({ cierreDia, vencDias }, new Date());
  const u = c.ultimoCierre;
  return {
    cierre: iso(c.proximoCierre), vencimiento: iso(c.vencimiento),
    cierreAnterior: iso(u), vencimientoAnterior: iso(new Date(u.getFullYear(), u.getMonth(), u.getDate() + vencDias)),
  };
};

export function useTarjetas() {
  const { tarjetas: raw, loading } = useData();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = qk.tarjetas(user?.id);

  // El cierre general ya no es una tarjeta: solo queda como respaldo de cálculo para gastos sin tarjeta.
  const todas = raw.map(conFechas);

  // Optimista: si el servicio rechaza, vuelve al estado previo y relanza el error.
  const aplicar = useCallback(async (cambios) => { // cambios: [{ id, patch }]
    const previo = queryClient.getQueryData(key);
    queryClient.setQueryData(key, (old = []) => old.map(t => {
      const c = cambios.find(x => x.id === t.id);
      return c ? { ...t, ...c.patch } : t;
    }));
    try {
      await Promise.all(cambios.map(c => tarjetasService.actualizar(c.id, c.patch)));
    }
    catch (e) { queryClient.setQueryData(key, previo); throw e; }
  }, [queryClient, key]);

  const actualizar = (id, v) => aplicar([{ id, patch: patch(v) }]);
  // Fechas exactas del ciclo (último cierre/vto y próximo cierre/vto), validadas por el llamador.
  const actualizarFechas = (id, f) => aplicar([{ id, patch: { cierre: f.cierre, vencimiento: f.vencimiento, cierreAnterior: f.cierreAnterior, vencimientoAnterior: f.vencimientoAnterior } }]);
  const copiarATodas = id => {
    const o = todas.find(t => t.id === id);
    return aplicar(todas.map(t => ({ id: t.id, patch: patch(o) })));
  };

  // Alta: cierre 25 / vence a 10 días por defecto (o los de `t`).
  const agregar = async (t) => {
    const nueva = await tarjetasService.crear({ ...t, ...patch({ cierreDia: t.cierreDia ?? 25, vencDias: t.vencDias ?? 10 }) });
    queryClient.setQueryData(key, (old = []) => [...old, nueva]);
    return nueva;
  };

  // Recordatorio del día de vencimiento: 'pagado' | 'omitido' para el vencimiento `venc` (Date).
  const marcarAvisoVenc = (id, venc, estado) => aplicar([{ id, patch: { vencAvisoEstado: estado, vencAvisoFecha: iso(venc) } }]);

  return { tarjetas: todas, actualizar, actualizarFechas, copiarATodas, agregar, marcarAvisoVenc, loading };
}
