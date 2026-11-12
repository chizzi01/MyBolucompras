// Orquesta el motor de parseo: filtro de contenido -> plantillas de reglas
// -> fallback de IA. Nunca llama a la IA si el filtro ya descartó la
// notificación o si ya hubo match por regla.

const { esNotificacionDeCompra } = require('./filtro');
const { PLANTILLAS } = require('./plantillas');
const { parseConIA } = require('./parseIA');
const { normalizarMoneda } = require('./montos');
const { iaDisponible } = require('../../lib/aiClient');

// Valida/normaliza el resultado (criterio 7): monto <= 0 se rechaza.
function validar(res) {
  if (!res || !(Number(res.monto) > 0)) {
    console.log('[parser] monto inválido — descartada:', res && res.monto);
    return null;
  }
  return { ...res, moneda: normalizarMoneda(res.moneda) };
}

async function parsearNotificacion({ titulo, texto, apiKey }) {
  if (!esNotificacionDeCompra({ titulo, texto })) {
    console.log('[parser] descartada por filtro de contenido:', JSON.stringify({ titulo, texto }));
    return null;
  }

  for (const plantilla of PLANTILLAS) {
    const resultado = plantilla.extraer(titulo, texto);
    if (resultado) {
      console.log(`[parser] matcheada por plantilla ${plantilla.banco}`);
      return validar({ ...resultado, banco: plantilla.banco, fuente: 'regla' });
    }
  }

  if (!iaDisponible(apiKey)) {
    // Sin key no se puede decidir: no es lo mismo que "no es compra". Se lanza
    // para que la entrada siga en la cola hasta que haya key (o venza).
    console.log('[parser] ninguna plantilla matcheó y no hay apiKey — queda en cola:', JSON.stringify({ titulo, texto }));
    const err = new Error('SIN_API_KEY');
    err.sinApiKey = true;
    throw err;
  }

  console.log('[parser] ninguna plantilla matcheó, cayendo al fallback de IA:', JSON.stringify({ titulo, texto }));
  const resultadoIA = await parseConIA(titulo, texto, apiKey);
  if (!resultadoIA) {
    console.log('[parser] la IA no pudo extraer una compra — descartada');
    return null;
  }

  console.log('[parser] matcheada por IA');
  return validar({ ...resultadoIA, banco: null, fuente: 'ia' });
}

module.exports = { parsearNotificacion };
