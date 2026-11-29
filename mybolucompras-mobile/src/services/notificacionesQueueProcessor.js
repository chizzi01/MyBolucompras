// src/services/notificacionesQueueProcessor.js
import { notificationListenerBridge } from './notificationListenerBridge';
import { parsearNotificacion } from './notificaciones/parser';
import { esDuplicado } from './notificaciones/dedup';
import { notificacionesPendientesService } from './notificacionesPendientesService';

// Reintentos por entrada ante errores transitorios (red, 5xx, RLS) antes de
// darla por perdida, y vida máxima de una entrada que no se pudo decidir
// (sin API key de IA): pasado ese tiempo ya no tiene sentido registrarla.
const MAX_INTENTOS = 5;
const MAX_EDAD_MS = 7 * 24 * 60 * 60 * 1000;

// Mutex de módulo: la pasada se dispara al montar y en cada AppState 'active';
// dos corridas solapadas leerían el mismo snapshot de `recientes` y crearían
// filas duplicadas. Guarda la hora de inicio: si una pasada se cuelga (refresh
// de sesión o lectura de body sin red), sin vencimiento el mutex quedaba
// tomado y la cola no se volvía a procesar hasta matar la app.
const MUTEX_VENCE_MS = 2 * 60 * 1000;
let procesandoDesde = 0;

export async function procesarColaDeNotificaciones({ apiKey }) {
  if (procesandoDesde && Date.now() - procesandoDesde < MUTEX_VENCE_MS) return 0;
  const inicio = Date.now() || 1;
  procesandoDesde = inicio;
  try {
    return await procesar({ apiKey });
  } finally {
    // Una pasada vencida no libera el mutex de la que la reemplazó.
    if (procesandoDesde === inicio) procesandoDesde = 0;
  }
}

async function procesar({ apiKey }) {
  // Lectura NO destructiva: si algo de acá para abajo lanza (sin red, sesión
  // vencida), la cola sigue intacta en disco para la próxima pasada.
  const cola = await notificationListenerBridge.leerCola();
  console.log(`[notificacionesQueueProcessor] procesando cola: ${cola.length} notificación(es)`);
  if (cola.length === 0) return 0;

  // Copia local: además de lo ya guardado en Supabase, se le van agregando
  // los candidatos creados en esta misma pasada — sin esto, dos
  // notificaciones duplicadas que llegan en el mismo drenado no se
  // detectarían entre sí.
  const recientes = await notificacionesPendientesService.getRecientes();

  const quitarIds = [];
  const intentos = {};
  let creadas = 0;

  for (const entrada of cola) {
    try {
      const resultado = await parsearNotificacion({
        titulo: entrada.titulo,
        texto: entrada.texto,
        apiKey,
      });
      if (!resultado) { quitarIds.push(entrada.id); continue; }

      const candidata = {
        monto: resultado.monto,
        moneda: resultado.moneda,
        comercio_raw: resultado.comercio_raw,
        ultimos4: resultado.ultimos4,
        fecha_detectada: entrada.timestamp,
        estado: 'pendiente',
      };
      if (esDuplicado(candidata, recientes)) { quitarIds.push(entrada.id); continue; }

      await notificacionesPendientesService.crear({
        banco: resultado.banco,
        bancoPackage: entrada.packageName,
        textoRaw: `${entrada.titulo}\n${entrada.texto}`,
        monto: resultado.monto,
        moneda: resultado.moneda,
        comercioRaw: resultado.comercio_raw,
        ultimos4: resultado.ultimos4,
        medio: resultado.medio,
        tipo: resultado.tipo,
        fuente: resultado.fuente,
        fechaDetectada: entrada.timestamp,
      });
      recientes.push(candidata);
      quitarIds.push(entrada.id);
      creadas += 1;
    } catch (err) {
      console.warn('[notificacionesQueueProcessor] error al procesar una notificación:', err?.message ?? err);
      if (err?.sinApiKey) {
        // No cuenta como intento: se espera a que haya key. Vence por edad.
        const edad = Date.now() - new Date(entrada.timestamp).getTime();
        if (edad > MAX_EDAD_MS) quitarIds.push(entrada.id);
        continue;
      }
      const n = (entrada.intentos ?? 0) + 1;
      if (n >= MAX_INTENTOS) quitarIds.push(entrada.id);
      else intentos[entrada.id] = n;
    }
  }

  await notificationListenerBridge.resolverCola({ quitarIds, intentos });
  return creadas;
}
