// src/services/viajesService.js
import { toISODate } from '../utils/formatters';
import { supabase } from '../lib/supabase';
import { sendPushToUser } from './pushNotificationService';
import { FEATURES } from '../config/features';
import { viajeGastosService } from './viajeGastosService';
import { viajePagosService } from './viajePagosService';

export const viajesService = {
  async getAll() {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');

    const { data, error } = await supabase
      .from('viajes')
      .select(`
        *,
        viaje_participantes(user_id, joined_at, profiles:user_id(id, nombre, email))
      `)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const viajes = data.map(mapViaje);

    // Totales para la lista (2 queries en total, no N). Si fallan, la lista
    // sigue andando sin plata. Filas legacy (precio 0 + join a gastos) no suman.
    const [{ data: gs, error: gErr }, { data: ps, error: pErr }] = await Promise.all([
      supabase.from('viaje_gastos').select('viaje_id, precio, pagado_por, participantes, modo_split, moneda'),
      supabase.from('viaje_pagos').select('viaje_id, pagador_id, receptor_id, monto'),
    ]);
    if (!gErr && !pErr) {
      for (const v of viajes) {
        const gastos = (gs ?? []).filter(g => g.viaje_id === v.id).map(g => ({
          precio: Number(g.precio) || 0,
          pagadoPor: g.pagado_por,
          modoSplit: g.modo_split,
          participantes: g.participantes || [],
          moneda: g.moneda || 'ARS',
        }));
        const pagos = (ps ?? []).filter(p => p.viaje_id === v.id)
          .map(p => ({ pagadorId: p.pagador_id, receptorId: p.receptor_id, monto: Number(p.monto) }));
        v._gastoCount = gastos.length;
        v._total = gastos.reduce((sum, g) => sum + g.precio, 0);
        v._moneda = gastos[0]?.moneda || 'ARS';
        v._multiMoneda = gastos.some(g => g.moneda !== v._moneda);
        const { porPersona } = viajeGastosService.calcularBalance(gastos, v.participantes, pagos);
        v._miNeto = porPersona.find(x => x.userId === user.id)?.neto ?? 0;
      }
    }
    return viajes;
  },

  async getById(id) {
    const { data, error } = await supabase
      .from('viajes')
      .select(`
        *,
        viaje_participantes(user_id, joined_at, profiles:user_id(id, nombre, email))
      `)
      .eq('id', id)
      .single();
    if (error) throw error;
    return mapViaje(data);
  },

  async crear(titulo, emoji, participanteIds, imagenUrl = null, fechaDesde = null, fechaHasta = null) {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');

    const { data: viaje, error } = await supabase
      .from('viajes')
      .insert([{ titulo, emoji, imagen_url: imagenUrl, created_by: user.id, fecha_desde: fechaDesde, fecha_hasta: fechaHasta }])
      .select()
      .single();
    if (error) throw error;

    // Always include creator; deduplicate
    const ids = [...new Set([user.id, ...participanteIds])];
    const rows = ids.map(uid => ({ viaje_id: viaje.id, user_id: uid }));
    const { error: partError } = await supabase.from('viaje_participantes').insert(rows);
    if (partError) {
      // M18: sin participantes el viaje queda huérfano e invisible; se revierte.
      await supabase.from('viajes').delete().eq('id', viaje.id);
      throw partError;
    }

    // Trigger push notifications in background for other participants
    const otherParticipants = ids.filter(uid => uid !== user.id);
    if (otherParticipants.length > 0) {
      supabase.from('profiles').select('nombre').eq('id', user.id).single()
        .then(({ data }) => {
          const creatorName = data?.nombre || user.email?.split('@')[0] || 'Alguien';
          otherParticipants.forEach(uid => {
            sendPushToUser(uid, {
              title: `${emoji} ¡Nuevo Viaje!`,
              body: `${creatorName} te agregó al viaje "${titulo}"`,
              data: { type: 'viaje_creado', viajeId: viaje.id }
            });
          });
        })
        .catch(err => console.warn('[Push] Error getting creator profile name:', err.message));
    }

    return viajesService.getById(viaje.id);
  },

  async cerrar(id) {
    const [viaje, gastos, pagos] = await Promise.all([
      viajesService.getById(id),
      viajeGastosService.getByViaje(id),
      viajePagosService.getByViaje(id),
    ]);

    // Criterio 8: no liquidar mezclando monedas sin conversión.
    const monedas = [...new Set(gastos.map(g => g.moneda || 'ARS'))];
    if (monedas.length > 1) {
      throw new Error('El viaje tiene gastos en monedas distintas; no se puede cerrar sin conversión');
    }
    const monedaViaje = monedas[0] || 'ARS';

    // Validate FIRST — before any destructive operations
    const { liquidacion } = viajeGastosService.calcularBalance(gastos, viaje.participantes, pagos);
    if (liquidacion.length > 0) {
      const nombres = [...new Set(liquidacion.map(l => l.deNombre))].join(', ');
      throw new Error(`Saldos pendientes: ${nombres}`);
    }

    // Only delete after validation passes (idempotency for retry)
    const usarRpc = FEATURES.rpcViajes;
    if (!usarRpc) {
      const { error: delError } = await supabase.from('gastos').delete().eq('viaje_id', id);
      if (delError) throw delError;
    }

    const today = toISODate(new Date());
    const summaryRows = viaje.participantes
      .map(p => {
        const share = gastos
          .filter(g => {
            if (g.modoSplit === 'solo') return g.pagadoPor === p.userId;
            const ids = g.participantes.length
              ? g.participantes
              : viaje.participantes.map(x => x.userId);
            return ids.includes(p.userId);
          })
          .reduce((sum, g) => {
            if (g.modoSplit === 'solo') return sum + g.precio;
            const n = g.participantes.length || viaje.participantes.length;
            return sum + g.precio / n;
          }, 0);

        return {
          es_fijo: false,
          objeto: `Gastos: ${viaje.titulo}`,
          fecha: today,
          medio: 'Transferencia',
          cuotas: 1,
          tipo: null,
          moneda: monedaViaje,
          banco: null,
          cantidad: 1,
          precio: Math.round(share * 100) / 100,
          etiqueta: null,
          compartido_con_nombre: null,
          compartido_con_user_id: null,
          pagado: false,
          viaje_id: id,
          viaje_nombre: viaje.titulo,
          user_id: p.userId,
        };
      })
      .filter(r => r.precio > 0);

    if (usarRpc) {
      const { error: rpcError } = await supabase.rpc('cerrar_viaje', { p_id: id, p_rows: summaryRows });
      if (rpcError) throw rpcError;
      return;
    }

    if (summaryRows.length > 0) {
      const { error: insertError } = await supabase.from('gastos').insert(summaryRows);
      if (insertError) throw insertError;
    }

    const { error } = await supabase
      .from('viajes')
      .update({ estado: 'cerrado', fecha_cierre: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
  },

  async reabrir(id) {
    if (FEATURES.rpcViajes) {
      const { error: rpcError } = await supabase.rpc('reabrir_viaje', { p_id: id });
      if (rpcError) throw rpcError;
      return;
    }
    const { error: deleteError } = await supabase
      .from('gastos')
      .delete()
      .eq('viaje_id', id);
    if (deleteError) throw deleteError;

    const { error } = await supabase
      .from('viajes')
      .update({ estado: 'activo', fecha_cierre: null })
      .eq('id', id);
    if (error) throw error;
  },

  async eliminar(id) {
    const { error } = await supabase.from('viajes').delete().eq('id', id);
    if (error) throw error;
  },

  async agregarParticipante(viajeId, userId) {
    const { error } = await supabase
      .from('viaje_participantes')
      .insert([{ viaje_id: viajeId, user_id: userId }]);
    if (error) throw error;
  },

  async quitarParticipante(viajeId, userId) {
    // M19: no quitar a quien tiene gastos (rompe el balance).
    const { data: gs, error: gErr } = await supabase
      .from('viaje_gastos').select('pagado_por, participantes').eq('viaje_id', viajeId);
    if (gErr) throw gErr;
    if ((gs ?? []).some(g => g.pagado_por === userId || (g.participantes || []).includes(userId))) {
      throw new Error('El participante tiene gastos en el viaje; no se puede quitar');
    }
    const { error } = await supabase
      .from('viaje_participantes')
      .delete()
      .eq('viaje_id', viajeId)
      .eq('user_id', userId);
    if (error) throw error;
  },

  async editarViaje(id, campos) {
    const update = {};
    if (campos.titulo !== undefined) update.titulo = campos.titulo;
    if (campos.emoji !== undefined) update.emoji = campos.emoji;
    if ('imagenUrl' in campos) update.imagen_url = campos.imagenUrl;
    if ('fechaDesde' in campos) update.fecha_desde = campos.fechaDesde;
    if ('fechaHasta' in campos) update.fecha_hasta = campos.fechaHasta;
    const { error } = await supabase
      .from('viajes')
      .update(update)
      .eq('id', id);
    if (error) throw error;
  },
};

function mapViaje(row) {
  return {
    id: row.id,
    titulo: row.titulo,
    emoji: row.emoji,
    estado: row.estado,
    imagenUrl: row.imagen_url ?? null,
    fechaDesde: row.fecha_desde ?? null,
    fechaHasta: row.fecha_hasta ?? null,
    createdBy: row.created_by,
    fechaCierre: row.fecha_cierre,
    createdAt: row.created_at,
    participantes: (row.viaje_participantes || [])
      .sort((a, b) => new Date(a.joined_at) - new Date(b.joined_at))
      .map(p => ({
        userId: p.user_id,
        nombre: p.profiles?.nombre || p.profiles?.email || p.user_id,
        email: p.profiles?.email || '',
      })),
  };
}
