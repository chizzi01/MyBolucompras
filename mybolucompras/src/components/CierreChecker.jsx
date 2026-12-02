// src/components/CierreChecker.jsx
import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import ActualizarCierreModal from './ActualizarCierreModal';

// Una tarjeta por vez (la primera con cierre vencido). Sin tarjetas usa el cierre global.
export default function CierreChecker() {
  const { mydata, tarjetas } = useData();
  const [pendienteId, setPendienteId] = useState(null); // 'global' | id de tarjeta
  const [descartadas, setDescartadas] = useState(() => new Set());

  useEffect(() => {
    const candidatas = tarjetas.length ? tarjetas : [{ ...mydata, id: 'global' }];
    const hoy = new Date();
    const vencida = candidatas.find(t => t.cierre && !descartadas.has(t.id) && !isNaN(new Date(t.cierre)) && hoy > new Date(t.cierre));
    setPendienteId(vencida?.id ?? null);
  }, [mydata, tarjetas, descartadas]);

  const tarjeta = tarjetas.find(t => t.id === pendienteId) ?? null;
  return (
    <ActualizarCierreModal
      visible={!!pendienteId}
      tarjeta={tarjeta}
      onClose={() => setDescartadas(prev => new Set(prev).add(pendienteId))}
    />
  );
}
