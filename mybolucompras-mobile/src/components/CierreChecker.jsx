import React, { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import ActualizarCierreModal from './ActualizarCierreModal';
import { parseISODate } from '../utils/formatters';

// El día del cierre todavía pertenece a ese resumen: pasó recién al día siguiente.
export function cierreVencido(cierreStr, now = new Date()) {
  const cierre = parseISODate(cierreStr);
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return !!cierre && !isNaN(cierre) && hoy > cierre;
}

// Una vez por día, cierre y tarjeta (B3). Sin tarjetas usa el cierre global.
export default function CierreChecker() {
  const { mydata } = useConfiguracion();
  const [pendiente, setPendiente] = useState(null);
  const tarjetas = mydata?.tarjetas ?? [];
  const firma = tarjetas.map(t => `${t.id}:${t.cierre}`).join('|') + `|${mydata?.cierre}`;
  const keyDe = (t) => `cierreVisto:${t?.id ?? 'global'}:${t?.cierre}:${new Date().toDateString()}`;

  useEffect(() => {
    const candidatas = tarjetas.length ? tarjetas : [{ ...mydata, id: null }];
    const vencidas = candidatas.filter(t => t.cierre && cierreVencido(t.cierre));
    let vivo = true;
    (async () => {
      for (const t of vencidas) {
        const visto = await AsyncStorage.getItem(keyDe(t)).catch(() => null);
        if (!visto) { if (vivo) setPendiente(t); return; }
      }
      if (vivo) setPendiente(null);
    })();
    return () => { vivo = false; };
  }, [firma]);

  const cerrar = () => {
    AsyncStorage.setItem(keyDe(pendiente), '1').catch(() => {});
    setPendiente(null);
  };

  return (
    <ActualizarCierreModal
      visible={!!pendiente}
      tarjeta={pendiente?.id ? pendiente : null}
      onClose={cerrar}
    />
  );
}
