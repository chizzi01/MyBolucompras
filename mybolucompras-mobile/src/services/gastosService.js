import { supabase } from '../lib/supabase';
import { parsePrecio, toISODate } from '../utils/formatters';
import { sendPushToUser } from './pushNotificationService';
import { pagadoDelMes, dividirMonto } from '../utils/cuotas';

export const gastosService = {
  async getAll() {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');

    const { data, error } = await supabase
      .from('gastos')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data.map(mapFromDB);
  },

  async crear(gasto, sharedWith = null) {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');

    let finalGasto = { ...gasto };

    if (sharedWith && sharedWith.mode === 'dividir') {
      finalGasto.precio = dividirMonto(parsePrecio(gasto.precio)).creador;
    }

    if (sharedWith && sharedWith.nombre) {
      finalGasto.compartidoConNombre = sharedWith.nombre;
    }

    // El creador guarda el user_id del receptor para poder notificarlo luego
    if (sharedWith && sharedWith.userId) {
      finalGasto.compartidoConUserId = sharedWith.userId;
    }

    const { data, error } = await supabase
      .from('gastos')
      .insert([{ ...mapToDB(finalGasto), user_id: user.id }])
      .select()
      .single();

    if (error) throw error;

    if (sharedWith && sharedWith.userId) {
      try { await crearEspejo(user, gasto, finalGasto, sharedWith); }
      catch (e) {
        // M1/D-06: sin espejo no queda gasto huérfano.
        await supabase.from('gastos').delete().eq('id', data.id);
        throw e;
      }
    }

    return mapFromDB(data);
  },

  async actualizar(id, gasto, sharedWith = null) {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');

    let finalGasto = { ...gasto };

    if (sharedWith && sharedWith.mode === 'dividir') {
      finalGasto.precio = dividirMonto(parsePrecio(gasto.precio)).creador;
    }

    if (sharedWith && sharedWith.nombre) {
      finalGasto.compartidoConNombre = sharedWith.nombre;
    }

    if (sharedWith && sharedWith.userId) {
      finalGasto.compartidoConUserId = sharedWith.userId;
    }

    // Gasto ya compartido: se guardan los valores previos para encontrar las filas
    // ligadas (copia del otro y deudas de ambos), que no tienen un id en común.
    const otroUserId = !sharedWith?.userId ? finalGasto.compartidoConUserId : null;
    let previo = null;
    if (otroUserId) {
      const { data: prev, error: prevError } = await supabase
        .from('gastos').select('fecha, precio, objeto').eq('id', id).single();
      if (prevError) throw prevError;
      previo = prev;
    }

    const { data, error } = await supabase
      .from('gastos')
      .update(mapToDB(finalGasto))
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    if (previo) {
      // Sin esto, cambiar la fecha o las cuotas de un lado dejaba al otro viendo
      // otra cuota ni otro monto.
      const nuevo = mapToDB(finalGasto);
      const comunes = { cuotas: nuevo.cuotas, tipo: nuevo.tipo, medio: nuevo.medio, moneda: nuevo.moneda };
      const montoDeuda = nuevo.precio; // deuda.monto == precio del gasto (mitad si se dividió)
      const objetoOriginal = (previo.objeto || '').replace(/ \(Compartido por .*\)$/, '');
      const [{ error: copiaError }, { error: deudasError }] = await Promise.all([
        supabase
          .from('gastos')
          .update({ ...comunes, fecha: nuevo.fecha, precio: nuevo.precio })
          .eq('user_id', otroUserId)
          .eq('compartido_con_user_id', user.id)
          .eq('fecha', previo.fecha)
          .gte('precio', previo.precio - 0.011).lte('precio', previo.precio),
        supabase
          .from('deudores')
          .update({ ...comunes, fecha_deuda: nuevo.fecha, monto: montoDeuda })
          .or(`and(user_id.eq.${user.id},compartido_con_user_id.eq.${otroUserId}),and(user_id.eq.${otroUserId},compartido_con_user_id.eq.${user.id})`)
          .eq('fecha_deuda', previo.fecha)
          .gte('monto', previo.precio - 0.011).lte('monto', previo.precio)
          .eq('descripcion', objetoOriginal),
      ]);
      if (copiaError) throw copiaError;
      if (deudasError) throw deudasError;
    }

    if (sharedWith && sharedWith.userId) await crearEspejo(user, gasto, finalGasto, sharedWith);

    return mapFromDB(data);
  },

  async eliminar(id) {
    const { error } = await supabase.from('gastos').delete().eq('id', id);
    if (error) throw error;
  },

  // Al renombrar una etiqueta hay que migrar los gastos que ya la tenían
  // asignada, porque el vínculo es por nombre (no por id de etiqueta).
  async renombrarEtiqueta(nombreAnterior, nombreNuevo) {
    if (nombreAnterior === nombreNuevo) return;
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;
    if (!user) throw new Error('No autenticado');
    const { error } = await supabase
      .from('gastos')
      .update({ etiqueta: nombreNuevo })
      .eq('user_id', user.id)
      .eq('etiqueta', nombreAnterior);
    if (error) throw error;
  },

  async marcarPagadoConNotificacion(id, gastoActual, currentUserName) {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;

    const today = toISODate(new Date());

    const { data: previo, error: prevError } = await supabase
      .from('gastos').select('pagado, fecha_pago').eq('id', id).single();
    if (prevError) throw prevError;
    const { data: own, error } = await supabase
      .from('gastos').update({ pagado: true, fecha_pago: today }).eq('id', id).select('id');
    if (error) throw error;
    if (!own?.length) throw new Error('No se pudo marcar el gasto como pagado');

    const otroUserId = gastoActual.compartidoConUserId;
    if (!otroUserId || !user) return;

    const precio = gastoActual.precioNum;
    let fechaISO = gastoActual.fecha;
    if (fechaISO?.includes('/')) fechaISO = fechaISO.split('/').reverse().join('-');
    const upd = { pagado: true, fecha_pago: today };

    const res = await Promise.all([
      supabase.from('gastos').update(upd).eq('user_id', otroUserId)
        .eq('compartido_con_user_id', user.id).eq('precio', precio).eq('fecha', fechaISO),
      supabase.from('deudores').update(upd).eq('user_id', user.id)
        .eq('compartido_con_user_id', otroUserId).eq('monto', precio).eq('fecha_deuda', fechaISO),
      supabase.from('deudores').update(upd).eq('user_id', otroUserId)
        .eq('compartido_con_user_id', user.id).eq('monto', precio).eq('fecha_deuda', fechaISO),
    ]);
    const fallo = res.find(r => r.error);
    if (fallo) {
      await supabase.from('gastos')
        .update({ pagado: previo.pagado ?? false, fecha_pago: previo.fecha_pago }).eq('id', id);
      throw fallo.error;
    }

    sendPushToUser(otroUserId, {
      title: '✅ Pago recibido',
      body: `${currentUserName} marcó como pagado: ${gastoActual.objeto}`,
      data: { screen: 'Gastos' },
    });
  },
};

// Copia del gasto + deudas de ambos lados al compartir (crear y editar).
async function crearEspejo(user, gasto, finalGasto, sharedWith) {
  const nombreCreador = user.user_metadata?.nombre || user.email;
  const precioBase = parsePrecio(gasto.precio);
  // V-10: el otro paga el piso de la mitad; el creador absorbe el centavo.
  const precioNum = sharedWith.mode === 'dividir' ? dividirMonto(precioBase).otro : precioBase;
  const fechaBase = gasto.fecha;
  const fechaISO = (fechaBase?.includes('/')
    ? fechaBase.split('/').reverse().join('-')
    : fechaBase) || toISODate(new Date());

  const otherGasto = {
    ...finalGasto,
    precio: precioNum,
    objeto: `${finalGasto.objeto} (Compartido por ${nombreCreador})`,
    compartidoConNombre: nombreCreador,
    compartidoConUserId: user.id,
  };

  const deudaCreador = {
    nombre: sharedWith.nombre,
    descripcion: gasto.objeto,
    monto: precioNum,
    moneda: finalGasto.moneda || 'ARS',
    medio: finalGasto.medio || null,
    tipo: finalGasto.tipo || null,
    es_fijo: finalGasto.isFijo ?? false, // V-03
    cuotas: finalGasto.cuotas ?? 1,
    cantidad: 1,
    pagado: false,
    fecha_deuda: fechaISO,
    fecha_pago: null,
    compartido_con_nombre: sharedWith.nombre,
    compartido_con_user_id: sharedWith.userId,
    es_acreedor: true,
    user_id: user.id,
  };

  const deudaOtro = {
    nombre: nombreCreador,
    descripcion: gasto.objeto,
    monto: precioNum,
    moneda: finalGasto.moneda || 'ARS',
    medio: finalGasto.medio || null,
    tipo: finalGasto.tipo || null,
    es_fijo: finalGasto.isFijo ?? false, // V-03
    cuotas: finalGasto.cuotas ?? 1,
    cantidad: 1,
    pagado: false,
    fecha_deuda: fechaISO,
    fecha_pago: null,
    compartido_con_nombre: nombreCreador,
    compartido_con_user_id: user.id,
    es_acreedor: false,
    user_id: sharedWith.userId,
  };

  const [
    { error: gastoOtroError },
    { error: deudaCreadorError },
    { error: deudaOtroError },
  ] = await Promise.all([
    supabase.from('gastos').insert([{ ...mapToDB(otherGasto), user_id: sharedWith.userId }]),
    supabase.from('deudores').insert([deudaCreador]),
    supabase.from('deudores').insert([deudaOtro]),
  ]);
  if (gastoOtroError) throw gastoOtroError;
  if (deudaCreadorError) throw deudaCreadorError;
  if (deudaOtroError) throw deudaOtroError;

  sendPushToUser(sharedWith.userId, {
    title: '💸 Gasto compartido',
    body: `${nombreCreador} te compartió: ${gasto.objeto}`,
    data: { screen: 'Gastos' },
  });
}

function mapFromDB(row) {
  const pagado = pagadoDelMes(row);

  return {
    id: row.id,
    isFijo: row.es_fijo,
    objeto: row.objeto,
    fecha: row.fecha ? row.fecha.split('-').reverse().join('/') : '',
    medio: row.medio,
    cuotas: row.cuotas,
    tipo: row.tipo,
    moneda: row.moneda,
    banco: row.banco || '',
    cantidad: row.cantidad,
    precio: `$ ${Number(row.precio).toFixed(2)}`,
    precioNum: Number(row.precio),
    etiqueta: row.etiqueta || '',
    compartidoConNombre: row.compartido_con_nombre || null,
    compartidoConUserId: row.compartido_con_user_id || null,
    pagado,
    viajeId: row.viaje_id || null,
    viajeNombre: row.viaje_nombre || null,
    primeraCuota: row.primera_cuota || null,
    tarjetaId: row.tarjeta_id || null,
  };
}

function mapToDB(gasto) {
  const precioNumerico = parsePrecio(gasto.precio);
  let fechaISO = gasto.fecha;
  if (gasto.fecha && gasto.fecha.includes('/')) {
    fechaISO = gasto.fecha.split('/').reverse().join('-');
  }
  return {
    es_fijo: gasto.isFijo ?? false,
    objeto: gasto.objeto,
    fecha: fechaISO,
    medio: gasto.medio,
    cuotas: gasto.cuotas ?? 1,
    tipo: gasto.tipo || null,
    moneda: gasto.moneda || 'ARS',
    banco: gasto.banco || null,
    tarjeta_id: (gasto.tipo === 'credito' && !gasto.isFijo && gasto.tarjetaId) || null,
    cantidad: gasto.cantidad ?? 1,
    precio: isNaN(precioNumerico) ? 0 : precioNumerico,
    etiqueta: gasto.etiqueta || null,
    compartido_con_nombre: gasto.compartidoConNombre || null,
    compartido_con_user_id: gasto.compartidoConUserId || null,
    // B5: sin `pagado` en el patch no se pisa el estado guardado (en cuotas es por mes).
    ...(gasto.pagado !== undefined ? { pagado: gasto.pagado } : {}),
  };
}
