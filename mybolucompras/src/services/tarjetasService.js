import { supabase } from '../lib/supabase';

// Tabla `tarjetas` (ticket DB): id, user_id, banco, red ('visa'|'mastercard'|'amex'), ultimos4, alias,
// cierre, vencimiento, cierre_anterior, vencimiento_anterior, orden, created_at.
export const REDES = ['visa', 'mastercard', 'amex'];

async function userId() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

export const tarjetasService = {
  async list() {
    const uid = await userId();
    if (!uid) return [];
    const { data, error } = await supabase
      .from('tarjetas').select('*').eq('user_id', uid)
      .order('orden', { ascending: true }).order('created_at', { ascending: true });
    if (error) throw error;
    return data.map(mapFromDB);
  },

  async crear(tarjeta) {
    const uid = await userId();
    if (!uid) throw new Error('No autenticado');
    const { data, error } = await supabase
      .from('tarjetas').insert([{ ...mapToDB(tarjeta), user_id: uid }]).select().single();
    if (error) throw error;
    return mapFromDB(data);
  },

  // Patch parcial: solo pisa las columnas presentes.
  async actualizar(id, patch) {
    const { error } = await supabase.from('tarjetas').update(mapToDB(patch)).eq('id', id);
    if (error) throw error;
  },

  async actualizarCierre(id, { cierre, vencimiento, cierreAnterior, vencimientoAnterior }) {
    return this.actualizar(id, { cierre, vencimiento, cierreAnterior, vencimientoAnterior });
  },

  async borrar(id) {
    const { error } = await supabase.from('tarjetas').delete().eq('id', id);
    if (error) throw error;
  },

  // ids en el orden deseado; persiste `orden` = índice.
  async ordenar(ids) {
    const results = await Promise.all(
      ids.map((id, orden) => supabase.from('tarjetas').update({ orden }).eq('id', id)),
    );
    const fail = results.find(r => r.error);
    if (fail) throw fail.error;
  },
};

export function mapFromDB(row) {
  return {
    id: row.id,
    banco: row.banco || '',
    red: row.red || '',
    ultimos4: row.ultimos4 || '',
    alias: row.alias || '',
    color: row.color || '',
    cierre: row.cierre || '',
    vencimiento: row.vencimiento || '',
    cierreAnterior: row.cierre_anterior || '',
    vencimientoAnterior: row.vencimiento_anterior || '',
    orden: row.orden ?? 0,
    // Recordatorio de vencimiento: 'pagado' | 'omitido' para el vencimiento de vencAvisoFecha (ISO).
    vencAvisoEstado: row.venc_aviso_estado || null,
    vencAvisoFecha: row.venc_aviso_fecha || null,
  };
}

const DB_FIELDS = {
  banco: ['banco', v => v || ''],
  red: ['red', v => v || null],
  ultimos4: ['ultimos4', v => v || null],
  alias: ['alias', v => v || null],
  color: ['color', v => v || null],
  cierre: ['cierre', v => v || null],
  vencimiento: ['vencimiento', v => v || null],
  cierreAnterior: ['cierre_anterior', v => v || null],
  vencimientoAnterior: ['vencimiento_anterior', v => v || null],
  orden: ['orden', v => Number(v) || 0],
  vencAvisoEstado: ['venc_aviso_estado', v => v || null],
  vencAvisoFecha: ['venc_aviso_fecha', v => v || null],
};

export function mapToDB(patch) {
  const row = {};
  for (const [key, [column, convert]] of Object.entries(DB_FIELDS)) {
    if (key in patch) row[column] = convert(patch[key]);
  }
  return row;
}

// "Galicia Visa •1234" (alias tiene prioridad).
export function nombreTarjeta(t) {
  if (!t) return '';
  if (t.alias) return t.alias;
  const red = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex' }[t.red] || '';
  return [t.banco, red, t.ultimos4 && `•${t.ultimos4}`].filter(Boolean).join(' ');
}
