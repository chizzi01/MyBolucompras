import { supabase } from '../lib/supabase';
import { formatPrecio, toISODate } from '../utils/formatters';
import { sendPushToUser } from './pushNotificationService';
import { gastoEntraEsteMes, pagadoDelMes } from '../utils/cuotas';
import { FEATURES } from '../config/features';

export const deudoresService = {
  async getAll() {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) return [];
    const { data, error } = await supabase
      .from('deudores')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(mapFromDB);
  },

  async crear(deuda, sharedWith = null) {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');

    let finalDeuda = { ...deuda };
    if (sharedWith?.nombre) finalDeuda.compartidoConNombre = sharedWith.nombre;
    if (sharedWith?.userId) finalDeuda.compartidoConUserId = sharedWith.userId;

    const ownerInsert = supabase
      .from('deudores')
      .insert([{ ...mapToDB(finalDeuda), user_id: user.id }])
      .select()
      .single();

    if (!sharedWith?.userId) {
      const { data, error } = await ownerInsert;
      if (error) throw error;
      return mapFromDB(data);
    }

    const nombreCreador = user.user_metadata?.nombre || user.email;

    let fechaISO = finalDeuda.fechaDeuda;
    if (fechaISO?.includes('/')) fechaISO = fechaISO.split('/').reverse().join('-');
    fechaISO = fechaISO || toISODate(new Date());

    const gastoParaOtro = {
      es_fijo: finalDeuda.isFijo ?? false,
      objeto: finalDeuda.descripcion || `Deuda con ${nombreCreador}`,
      fecha: fechaISO,
      medio: finalDeuda.medio || null,
      cuotas: parseInt(finalDeuda.cuotas) || 1,
      tipo: ['debito', 'credito'].includes(finalDeuda.tipo) ? finalDeuda.tipo : null,
      moneda: finalDeuda.moneda || 'ARS',
      banco: null,
      cantidad: parseInt(finalDeuda.cantidad) || 1,
      precio: Number(finalDeuda.monto) || 0,
      etiqueta: null,
      compartido_con_nombre: nombreCreador,
      compartido_con_user_id: user.id,
      pagado: false,
      user_id: sharedWith.userId,
    };

    const deudaParaOtro = {
      nombre: nombreCreador,
      descripcion: finalDeuda.descripcion || null,
      monto: Number(finalDeuda.monto) || 0,
      moneda: finalDeuda.moneda || 'ARS',
      medio: finalDeuda.medio || null,
      tipo: finalDeuda.tipo || 'transferencia',
      es_fijo: finalDeuda.isFijo ?? false,
      cuotas: parseInt(finalDeuda.cuotas) || 1,
      cantidad: parseInt(finalDeuda.cantidad) || 1,
      pagado: false,
      fecha_deuda: fechaISO,
      fecha_pago: null,
      compartido_con_nombre: nombreCreador,
      compartido_con_user_id: user.id,
      es_acreedor: false,
      user_id: sharedWith.userId,
    };

    const [
      { data, error },
      { error: gastoError },
      { error: deudaError },
    ] = await Promise.all([
      ownerInsert,
      supabase.from('gastos').insert([gastoParaOtro]),
      supabase.from('deudores').insert([deudaParaOtro]),
    ]);
    if (error || gastoError || deudaError) {
      // D-06: revertir lo que sí se insertó para no dejar filas huérfanas.
      if (data?.id) await supabase.from('deudores').delete().eq('id', data.id);
      if (!gastoError) await supabase.from('gastos').delete().eq('user_id', sharedWith.userId)
        .eq('compartido_con_user_id', user.id).eq('precio', gastoParaOtro.precio).eq('fecha', fechaISO);
      if (!deudaError) await supabase.from('deudores').delete().eq('user_id', sharedWith.userId)
        .eq('compartido_con_user_id', user.id).eq('monto', deudaParaOtro.monto).eq('fecha_deuda', fechaISO);
    }
    if (error) throw error;
    if (gastoError) throw gastoError;
    if (deudaError) throw deudaError;

    sendPushToUser(sharedWith.userId, {
      title: '💰 Nueva deuda registrada',
      body: `${nombreCreador} registró que le debés ${formatPrecio(deuda.monto, deuda.moneda)}`,
      data: { screen: 'Deudores' },
    });

    return mapFromDB(data);
  },

  async actualizar(id, deuda) {
    const { data, error } = await supabase
      .from('deudores')
      .update(mapToDB(deuda))
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return mapFromDB(data);
  },

  async marcarPagadaConNotificacion(id, deudaActual, currentUserName, mydata) {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    const today = toISODate(new Date());

    if (FEATURES.rpcPagos) {
      const { error: rpcError } = await supabase.rpc('marcar_deuda_pagada', { p_id: id });
      if (rpcError) throw rpcError;
    } else {
      await marcarPorFiltros(id, deudaActual, user, today, mydata);
    }

    if (deudaActual.compartidoConUserId && user) {
      const otroUserId = deudaActual.compartidoConUserId;
      sendPushToUser(otroUserId, {
        title: '✅ Deuda saldada',
        body: deudaActual.descripcion
          ? `${currentUserName} marcó como pagada "${deudaActual.descripcion}"`
          : `${currentUserName} marcó como pagada la deuda de ${deudaActual.nombre}`,
        data: { screen: 'Deudores' },
      });
    }
  },

  async enviarRecordatorio(deuda, currentUserName) {
    if (!deuda.compartidoConUserId) return;

    const { error } = await supabase
      .from('deudores')
      .update({ ultimo_recordatorio: new Date().toISOString() })
      .eq('id', deuda.id);
    if (error) throw error;

    sendPushToUser(deuda.compartidoConUserId, {
      title: '⏰ Recordatorio de deuda',
      body: `${currentUserName} te recuerda que tenés una deuda pendiente de ${formatPrecio(deuda.monto, deuda.moneda)}`,
      data: { screen: 'Deudores' },
    });
  },

  async eliminar(id) {
    const { error } = await supabase.from('deudores').delete().eq('id', id);
    if (error) throw error;
  },
};

// Fallback sin grupo_id: vínculo por monto+fecha. Verifica cada update y revierte el propio.
async function marcarPorFiltros(id, deudaActual, user, today, mydata) {
  const { data: previo, error: prevError } = await supabase
    .from('deudores').select('pagado, fecha_pago').eq('id', id).single();
  if (prevError) throw prevError;
  const { data: own, error } = await supabase
    .from('deudores').update({ pagado: true, fecha_pago: today }).eq('id', id).select('id');
  if (error) throw error;
  if (!own?.length) throw new Error('No se pudo marcar la deuda como pagada');

  const otroUserId = deudaActual.compartidoConUserId;
  if (!otroUserId || !user) return;
  try {
    const monto = deudaActual.monto;
    let fecha = deudaActual.fechaDeuda;
    if (fecha?.includes('/')) fecha = fecha.split('/').reverse().join('-');
    const { data: misGastos, error: mgError } = await supabase
      .from('gastos')
      .select('id, es_fijo, tipo, fecha, primera_cuota, tarjeta_id')
      .eq('user_id', user.id).eq('compartido_con_user_id', otroUserId)
      .gte('precio', monto).lte('precio', monto + 0.011).eq('fecha', fecha);
    if (mgError) throw mgError;
    const ids = (misGastos ?? [])
      .filter(g => gastoEntraEsteMes({
        isFijo: g.es_fijo, tipo: g.tipo,
        fecha: g.fecha.split('-').reverse().join('/'), primeraCuota: g.primera_cuota, tarjetaId: g.tarjeta_id,
      }, mydata))
      .map(g => g.id);
    const upd = { pagado: true, fecha_pago: today };
    // Solo el espejo de ESTA deuda: dirección opuesta. Sin esto, una deuda del otro hacia mí
    // (mismo monto y fecha) se marcaba pagada junto con la mía.
    const soyAcreedor = deudaActual.esAcreedor ?? true;
    const res = await Promise.all([
      supabase.from('deudores').update(upd).eq('user_id', otroUserId)
        .eq('compartido_con_user_id', user.id).eq('monto', monto).eq('fecha_deuda', fecha)
        .eq('es_acreedor', !soyAcreedor),
      // Los gastos espejo del otro solo existen cuando yo soy el acreedor.
      soyAcreedor
        ? supabase.from('gastos').update(upd).eq('user_id', otroUserId)
            .eq('compartido_con_user_id', user.id).eq('precio', monto).eq('fecha', fecha)
        : { error: null },
      !soyAcreedor && ids.length ? supabase.from('gastos').update(upd).in('id', ids) : { error: null },
    ]);
    const fallo = res.find(r => r.error);
    if (fallo) throw fallo.error;
  } catch (e) {
    await supabase.from('deudores')
      .update({ pagado: previo.pagado ?? false, fecha_pago: previo.fecha_pago }).eq('id', id);
    throw e;
  }
}

function mapFromDB(row) {
  const pagado = pagadoDelMes(row);

  return {
    id: row.id,
    isFijo: row.es_fijo ?? false,
    esAcreedor: row.es_acreedor ?? true,
    nombre: row.nombre,
    descripcion: row.descripcion || '',
    monto: Number(row.monto),
    moneda: row.moneda || 'ARS',
    medio: row.medio || '',
    tipo: row.tipo || 'transferencia',
    cuotas: row.cuotas ?? 1,
    cantidad: row.cantidad ?? 1,
    pagado,
    fechaDeuda: row.fecha_deuda ? row.fecha_deuda.split('-').reverse().join('/') : '',
    fechaPago: row.fecha_pago ? row.fecha_pago.split('-').reverse().join('/') : null,
    compartidoConNombre: row.compartido_con_nombre || null,
    compartidoConUserId: row.compartido_con_user_id || null,
    ultimoRecordatorio: row.ultimo_recordatorio || null,
    primeraCuota: row.primera_cuota || null,
    createdAt: row.created_at,
  };
}

function mapToDB(deuda) {
  let fechaDeudaISO = deuda.fechaDeuda;
  if (deuda.fechaDeuda?.includes('/')) {
    fechaDeudaISO = deuda.fechaDeuda.split('/').reverse().join('-');
  }
  let fechaPagoISO = null;
  if (deuda.fechaPago?.includes('/')) {
    fechaPagoISO = deuda.fechaPago.split('/').reverse().join('-');
  }
  return {
    nombre: deuda.nombre,
    descripcion: deuda.descripcion || null,
    monto: Number(deuda.monto) || 0,
    moneda: deuda.moneda || 'ARS',
    medio: deuda.medio || null,
    tipo: deuda.tipo || 'transferencia',
    es_fijo: deuda.isFijo ?? false,
    cuotas: parseInt(deuda.cuotas) || 1,
    cantidad: parseInt(deuda.cantidad) || 1,
    pagado: deuda.pagado ?? false,
    fecha_deuda: fechaDeudaISO || toISODate(new Date()),
    fecha_pago: fechaPagoISO,
    compartido_con_nombre: deuda.compartidoConNombre || null,
    compartido_con_user_id: deuda.compartidoConUserId || null,
    es_acreedor: deuda.esAcreedor ?? true,
  };
}
