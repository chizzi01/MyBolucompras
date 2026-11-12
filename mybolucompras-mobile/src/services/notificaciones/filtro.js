// src/services/notificaciones/filtro.js
// Decide si una notificación de una app cualquiera parece ser una compra con
// tarjeta. No depende de saber el package name del banco: el texto de una
// notificación de compra real es lo bastante distintivo (monto + verbo de
// pago) como para separarlo de mensajería, juegos, etc. sin una whitelist.

const PATRON_MONTO = /(?:\$|US\$|U\$S|USD|ARS|EUR|€)\s*[\d.,]+|[\d.,]+\s*(?:pesos|USD|d[oó]lares)/i;

const PALABRAS_COMPRA = [
  /pagaste/i,
  /compra(ste)?\b/i,
  /consumo/i,
  /operaci[oó]n (aprobada|realizada)/i,
  /d[eé]bito aprobado/i,
  /pago realizado/i,
  /gastaste/i,
  /aprobamos tu compra/i,
  /autoriz[oó]/i,
];

// Siempre excluyen (ingresos / rechazos). "te envió" solo si es dinero recibido.
const PALABRAS_EXCLUIR = [
  /recibiste/i,
  /te envi[oó]\s+(dinero|\$|una transferencia|un pago)/i,
  /rechazad/i,
];

// Solo se miran en el título: un comercio "Oferta…" no debe matar la compra (2.5).
const EXCLUIR_TITULO = [/resumen/i, /vencimiento/i, /promoci[oó]n/i, /oferta/i];

function esNotificacionDeCompra({ titulo = '', texto = '' }) {
  const contenido = `${titulo}\n${texto}`;
  if (!PATRON_MONTO.test(contenido)) return false;
  if (PALABRAS_EXCLUIR.some((rx) => rx.test(contenido))) return false;
  if (EXCLUIR_TITULO.some((rx) => rx.test(titulo))) return false;
  return PALABRAS_COMPRA.some((rx) => rx.test(contenido));
}

module.exports = { esNotificacionDeCompra };
