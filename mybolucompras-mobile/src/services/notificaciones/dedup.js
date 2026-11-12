// src/services/notificaciones/dedup.js
// Evita crear una fila pendiente repetida cuando el banco manda la misma
// notificación dos veces (pasa con algunos bancos al reconectar la app).

const CINCO_MINUTOS_MS = 5 * 60 * 1000;

// ventanaMs configurable; por defecto 5 min. Incluye moneda y, si ambos lo traen, comercio.
function esDuplicado(candidata, existentes, ventanaMs = CINCO_MINUTOS_MS) {
  return existentes.some((existente) => {
    if (existente.estado === 'descartado') return false;
    if (Number(existente.monto) !== Number(candidata.monto)) return false;
    if ((existente.moneda || 'ARS') !== (candidata.moneda || 'ARS')) return false;
    if (existente.comercio_raw && candidata.comercio_raw
      && existente.comercio_raw.trim().toLowerCase() !== candidata.comercio_raw.trim().toLowerCase()) return false;
    if ((existente.ultimos4 || null) !== (candidata.ultimos4 || null)) return false;
    const diffMs = Math.abs(
      new Date(existente.fecha_detectada).getTime() - new Date(candidata.fecha_detectada).getTime(),
    );
    return diffMs <= ventanaMs;
  });
}

module.exports = { esDuplicado };
