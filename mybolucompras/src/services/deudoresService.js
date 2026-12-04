import { supabase } from '../lib/supabase';
import { pagadoDelMes } from '../utils/cuotas';

export const deudoresService = {
  async getAll() {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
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
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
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
    // gastos.fecha is NOT NULL, so the "gastos" counterpart row still needs a fallback date.
    // deudores.fecha_deuda is nullable — leave fechaISO itself as-is (possibly falsy) so the
    // counterpart's deuda row matches the owner's row (mapToDB also stores null when dateless).
    const fechaGastoISO = fechaISO || new Date().toLocaleDateString('en-CA');

    const gastoParaOtro = {
      es_fijo: finalDeuda.isFijo ?? false,
      objeto: finalDeuda.descripcion || `Deuda con ${nombreCreador}`,
      fecha: fechaGastoISO,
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
      fecha_deuda: fechaISO || null,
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
    if (error) throw error;
    if (gastoError) throw gastoError;
    if (deudaError) throw deudaError;
    return mapFromDB(data);
  },

  async actualizar(id, deuda) {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    if (!user) throw new Error('No autenticado');

    const { data, error } = await supabase
      .from('deudores')
      .update(mapToDB(deuda))
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();
    if (error) throw error;
    return mapFromDB(data);
  },

  async marcarPagada(id, deudaActual) {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const today = new Date().toLocaleDateString('en-CA');

    const { error } = await supabase
      .from('deudores')
      .update({ pagado: true, fecha_pago: today })
      .eq('id', id)
      .eq('user_id', user.id);
    if (error) throw error;

    if (deudaActual.compartidoConUserId && user) {
      const otroUserId = deudaActual.compartidoConUserId;
      const monto = deudaActual.monto;
      let fechaDeudaISO = deudaActual.fechaDeuda;
      if (fechaDeudaISO?.includes('/')) fechaDeudaISO = fechaDeudaISO.split('/').reverse().join('-');

      // fecha_deuda/fecha acotan a la deuda correspondiente cuando hay varias con el mismo monto,
      // pero si no tenemos una fecha normalizada (deuda dateless o legacy) no podemos filtrar por
      // ella: un string vacío produce `eq.` en PostgREST, que Postgres rechaza como fecha inválida.
      const soyAcreedor = deudaActual.esAcreedor ?? true;
      let deudaOtroQuery = supabase
        .from('deudores')
        .update({ pagado: true, fecha_pago: today })
        .eq('user_id', otroUserId)
        .eq('compartido_con_user_id', user.id)
        .eq('monto', monto)
        .eq('es_acreedor', !soyAcreedor); // solo el espejo de esta deuda (dirección opuesta)
      if (fechaDeudaISO) deudaOtroQuery = deudaOtroQuery.eq('fecha_deuda', fechaDeudaISO);

      let gastoOtroQuery = supabase
        .from('gastos')
        .update({ pagado: true, fecha_pago: today })
        .eq('user_id', otroUserId)
        .eq('compartido_con_user_id', user.id)
        .eq('precio', monto);
      if (fechaDeudaISO) gastoOtroQuery = gastoOtroQuery.eq('fecha', fechaDeudaISO);

      let gastoMioQuery = supabase
        .from('gastos')
        .update({ pagado: true, fecha_pago: today })
        .eq('user_id', user.id)
        .eq('compartido_con_user_id', otroUserId)
        .eq('precio', monto);
      if (fechaDeudaISO) gastoMioQuery = gastoMioQuery.eq('fecha', fechaDeudaISO);

      const results = await Promise.all([
        // Deuda del otro usuario — sin filtro pagado=false para que el re-marcado mensual funcione.
        deudaOtroQuery,
        // Gasto del otro usuario (solo existe cuando yo soy el acreedor)
        soyAcreedor ? gastoOtroQuery : { error: null },
        // Mi gasto solo existe cuando yo soy el deudor (si soy acreedor es mi compra original)
        soyAcreedor ? { error: null } : gastoMioQuery,
      ]);
      results.forEach(({ error: e }) => { if (e) throw e; });
    }
  },

  async eliminar(id) {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const { error } = await supabase.from('deudores').delete().eq('id', id).eq('user_id', user.id);
    if (error) throw error;
  },
};

function mapFromDB(row) {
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
    pagado: pagadoDelMes(row),
    fechaDeuda: row.fecha_deuda ? row.fecha_deuda.split('-').reverse().join('/') : '',
    fechaPago: row.fecha_pago ? row.fecha_pago.split('-').reverse().join('/') : null,
    compartidoConNombre: row.compartido_con_nombre || null,
    compartidoConUserId: row.compartido_con_user_id || null,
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
    fecha_deuda: fechaDeudaISO || null,
    fecha_pago: fechaPagoISO,
    compartido_con_nombre: deuda.compartidoConNombre || null,
    compartido_con_user_id: deuda.compartidoConUserId || null,
    es_acreedor: deuda.esAcreedor ?? true,
  };
}
