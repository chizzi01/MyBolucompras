// Aplica un evento realtime de Supabase a una lista cacheada. Sin caché (undefined) no inventa nada.
export function applyRowChange(list, payload, mapRow) {
  if (list === undefined) return undefined;
  const { eventType } = payload;
  if (eventType === 'DELETE') {
    return list.filter((item) => item.id !== payload.old?.id);
  }
  const mapped = mapRow(payload.new);
  const exists = list.some((item) => item.id === mapped.id);
  if (exists) return list.map((item) => (item.id === mapped.id ? mapped : item));
  return [mapped, ...list];
}

// Solo una re-suscripción (no la primera) amerita refrescar todo: pudimos perder eventos.
export function shouldInvalidateAllOnStatus(prevStatus, status) {
  return status === 'SUBSCRIBED' && prevStatus !== null;
}

// Prepend idempotente por id: si el eco realtime ya insertó la fila, la reemplaza en vez de duplicarla.
export function upsertFirst(list, item) {
  const base = list ?? [];
  return base.some((x) => x.id === item.id)
    ? base.map((x) => (x.id === item.id ? item : x))
    : [item, ...base];
}
