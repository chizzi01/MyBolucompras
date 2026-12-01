import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { isDemoMode } from '../lib/demoMode';
import { qk } from '../lib/queryKeys';
import { applyRowChange, shouldInvalidateAllOnStatus } from '../lib/realtimeCache';
import { mapGastoFromDB } from '../services/gastosService';

export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;
  const demo = isDemoMode();

  useEffect(() => {
    if (demo || !uid) return;
    let prev = null;
    const own = `user_id=eq.${uid}`;
    const inv = (queryKey) => () => queryClient.invalidateQueries({ queryKey });
    const patchGastos = (payload) =>
      queryClient.setQueryData(qk.gastos(uid), (l) => applyRowChange(l, payload, mapGastoFromDB));
    const invViajes = () => {
      queryClient.invalidateQueries({ queryKey: ['viajes'] });
      queryClient.invalidateQueries({ queryKey: ['viaje'] });
    };

    const channel = supabase.channel(`bb-rt-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gastos', filter: own }, patchGastos)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'gastos', filter: own }, patchGastos)
      // DELETE no soporta filtro por columna que no sea PK: va sin filtro; filtrar por id ajeno es no-op
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'gastos' }, patchGastos)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'configuracion_usuario', filter: own }, inv(qk.config(uid)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deudores', filter: own }, inv(qk.deudas(uid)))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'deudores' }, inv(qk.deudas(uid)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viajes' }, invViajes)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_participantes' }, invViajes)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_gastos' }, inv(['viaje-gastos']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_pagos' }, inv(['viaje-pagos']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_actividades' }, inv(['viaje-actividades']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_checklist' }, inv(['viaje-notas']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_notas' }, inv(['viaje-notas']))
      .subscribe((status) => {
        if (shouldInvalidateAllOnStatus(prev, status)) queryClient.invalidateQueries();
        prev = status;
      });

    const onOnline = () => queryClient.invalidateQueries({ refetchType: 'none' });
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('online', onOnline);
      supabase.removeChannel(channel);
    };
  }, [uid, demo, queryClient]);
}
