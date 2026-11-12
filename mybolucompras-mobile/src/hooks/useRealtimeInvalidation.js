import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function useRealtimeInvalidation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;

    const gastosChannel = supabase
      .channel(`gastos-rt-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'gastos', filter: `user_id=eq.${user.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['gastos', user.id] })
      )
      .subscribe();

    const deudoresChannel = supabase
      .channel(`deudores-rt-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'deudores', filter: `user_id=eq.${user.id}` },
        () => queryClient.invalidateQueries({ queryKey: ['deudas', user.id] })
      )
      .subscribe();

    // M7: pendientes (por user_id) y viajes (RLS filtra; sin filtro por columna).
    const inv = (key) => () => queryClient.invalidateQueries({ queryKey: key });
    const extraChannel = supabase
      .channel(`extra-rt-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notificaciones_pendientes', filter: `user_id=eq.${user.id}` }, inv(['notificacionesPendientes', user.id]))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_gastos' }, inv(['viaje-gastos']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viaje_pagos' }, inv(['viaje_pagos']))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viajes' }, inv(['viajes', user.id]))
      .subscribe();

    return () => {
      supabase.removeChannel(gastosChannel);
      supabase.removeChannel(deudoresChannel);
      supabase.removeChannel(extraChannel);
    };
  }, [user?.id, queryClient]);
}
