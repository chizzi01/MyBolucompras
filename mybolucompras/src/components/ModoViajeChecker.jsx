// src/components/ModoViajeChecker.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { qk } from '../lib/queryKeys';
import { useAuth } from '../context/AuthContext';
import { configuracionService } from '../services/configuracionService';
import { useData } from '../context/DataContext';
import { useViajes } from '../context/ViajesContext';
import ModoViajeModal from './ModoViajeModal';
import { useToast } from './Toast';

function toISODate(date) {
  // Fecha local (en-CA = YYYY-MM-DD). toISOString daba la fecha UTC: de noche en Argentina ya era "mañana".
  return date.toLocaleDateString('en-CA');
}

export default function ModoViajeChecker() {
  const { user, demo } = useAuth();
  const queryClient = useQueryClient();
  const { mydata, setMydata, loading: dataLoading } = useData();
  const { viajes, loading: viajesLoading } = useViajes();
  const navigate = useNavigate();
  const addToast = useToast();
  const [candidato, setCandidato] = useState(null);
  const redirectedRef = useRef(false);
  const checkedUidRef = useRef(null);
  const uid = user?.id;
  const fetching = useIsFetching({ queryKey: qk.config(uid) }) + useIsFetching({ queryKey: qk.viajes(uid) });
  const okStatus = (key) => queryClient.getQueryState(key)?.status === 'success';
  // Solo se evalúa con config y viajes cargados con éxito y sin refetch en curso
  const ready = !dataLoading && !viajesLoading && (demo || (okStatus(qk.config(uid)) && okStatus(qk.viajes(uid)) && fetching === 0));

  useEffect(() => {
    if (!uid) { redirectedRef.current = false; checkedUidRef.current = null; return; }
    if (!ready || checkedUidRef.current === uid) return;
    checkedUidRef.current = uid;

    (async () => {
      try {
        const viajesActivos = viajes.filter(v => v.estado === 'activo');
        const today = toISODate(new Date());

        if (mydata.modoViajeActivo) {
          const viaje = viajesActivos.find(v => v.id === mydata.modoViajeViajeId);
          let vencido = false;
          if (viaje?.fechaHasta) {
            const limite = new Date(`${viaje.fechaHasta}T00:00:00`);
            limite.setDate(limite.getDate() + 1);
            vencido = new Date(`${today}T00:00:00`) > limite;
          }

          if (!viaje || vencido) {
            const cambios = {
              modoViajeActivo: false,
              modoViajeViajeId: null,
              modoViajePromptedIds: mydata.modoViajePromptedIds,
            };
            await configuracionService.actualizarModoViaje(cambios);
            setMydata(prev => ({ ...prev, ...cambios }));
            return;
          }

          if (!redirectedRef.current) {
            redirectedRef.current = true;
            navigate(`/viajes/${viaje.id}`);
          }
          return;
        }

        const candidatos = viajesActivos
          .filter(v => v.fechaDesde && v.fechaHasta)
          .filter(v => v.fechaDesde <= today && today <= v.fechaHasta)
          .filter(v => !(mydata.modoViajePromptedIds || []).includes(v.id));

        if (candidatos.length > 0) {
          const elegido = candidatos.reduce(
            (max, v) => (v.fechaDesde > max.fechaDesde ? v : max),
            candidatos[0]
          );
          setCandidato(elegido);
        }
      } catch (err) {
        console.error('[ModoViajeChecker]', err);
      }
    })();
  }, [uid, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleConfirmar = async (activar) => {
    const viaje = candidato;
    setCandidato(null);
    try {
      const promptedIds = [...new Set([...(mydata.modoViajePromptedIds || []), viaje.id])];
      const cambios = {
        modoViajeActivo: activar ? true : mydata.modoViajeActivo,
        modoViajeViajeId: activar ? viaje.id : mydata.modoViajeViajeId,
        modoViajePromptedIds: promptedIds,
      };
      await configuracionService.actualizarModoViaje(cambios);
      setMydata(prev => ({ ...prev, ...cambios }));
      if (activar) {
        redirectedRef.current = true;
        navigate(`/viajes/${viaje.id}`);
      }
    } catch (err) {
      console.error('[ModoViajeChecker]', err);
      addToast?.('Error al guardar Modo Viaje', 'error');
    }
  };

  return <ModoViajeModal viaje={candidato} onConfirm={handleConfirmar} />;
}
