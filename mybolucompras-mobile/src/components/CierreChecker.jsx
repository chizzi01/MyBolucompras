import React, { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import ActualizarCierreModal from './ActualizarCierreModal';
import { parseISODate } from '../utils/formatters';

export default function CierreChecker() {
  const { mydata } = useConfiguracion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!mydata?.cierre) return;
    // El día del cierre todavía pertenece a ese resumen: pasó recién al día siguiente.
    const cierre = parseISODate(mydata.cierre);
    const now = new Date();
    const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (cierre && !isNaN(cierre) && hoy > cierre) {
      // B3: una vez por día y cierre; antes reaparecía en cada arranque.
      const key = `cierreVisto:${mydata.cierre}:${hoy.toDateString()}`;
      AsyncStorage.getItem(key).then(v => { if (!v) setVisible(true); }).catch(() => setVisible(true));
    }
  }, [mydata?.cierre]);

  const cerrar = () => {
    setVisible(false);
    const hoy = new Date().toDateString();
    AsyncStorage.setItem(`cierreVisto:${mydata?.cierre}:${hoy}`, '1').catch(() => {});
  };

  return (
    <ActualizarCierreModal
      visible={visible}
      onClose={cerrar}
    />
  );
}
