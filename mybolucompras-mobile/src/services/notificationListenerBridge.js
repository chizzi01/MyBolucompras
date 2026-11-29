import AsyncStorage from '@react-native-async-storage/async-storage';
import RNAndroidNotificationListener from 'react-native-android-notification-listener';
import { esNotificacionDeCompra } from './notificaciones/filtro';

// Key de AsyncStorage donde se persiste la cola de notificaciones bancarias
// capturadas. La escribe la headless task (Task 11, vía `encolarDesdeHeadless`
// que se agrega en este mismo archivo) y la consume Task 10.
const QUEUE_KEY = '@mybolu:colaNotificaciones';

async function tienePermiso() {
  const status = await RNAndroidNotificationListener.getPermissionStatus();
  return status === 'authorized';
}

// Pide a Android reconectar el listener (Samsung mata el proceso y no lo
// reconecta solo). No-op si el build nativo no tiene el método.
function pedirRebind() {
  try { RNAndroidNotificationListener.requestRebind?.(); } catch { /* sin efecto */ }
}

async function ignoraOptimizacionBateria() {
  try { return (await RNAndroidNotificationListener.isIgnoringBatteryOptimizations?.()) ?? true; }
  catch { return true; }
}

function pedirIgnorarOptimizacionBateria() {
  RNAndroidNotificationListener.requestIgnoreBatteryOptimizations?.();
}

function abrirAjustesDePermiso() {
  RNAndroidNotificationListener.requestPermission();
}

// El valor persistido puede quedar corrupto/parcial si la app se mata en
// medio de un `AsyncStorage.setItem` (ej. la escritura no llegó a terminar).
// Ante eso tratamos la cola como vacía en vez de tirar una excepción no
// atrapada: la siguiente escritura (encolar o vaciar) sobreescribe el valor
// corrupto con JSON válido, así que es autocorrectivo.
function leerColaCruda(raw) {
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

// La librería lanza una headless task por notificación y varias pueden correr
// a la vez en el mismo runtime JS; sin serializar, los read-modify-write se
// intercalan y se pierden entradas cuando llegan varias notificaciones juntas.
let colaLock = Promise.resolve();

function conLock(fn) {
  const resultado = colaLock.then(fn);
  colaLock = resultado.catch(() => {});
  return resultado;
}

function nuevoId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function encolarNotificacion(entrada) {
  return conLock(async () => {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const cola = leerColaCruda(raw);
    cola.push({ id: nuevoId(), ...entrada });
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(cola));
  });
}

function leerYVaciarCola() {
  return conLock(async () => {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const cola = leerColaCruda(raw);
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([]));
    return cola;
  });
}

// Lectura NO destructiva: la cola solo se achica con `resolverCola`, una vez
// que cada entrada se persistió o se descartó a propósito. Si el proceso
// falla a mitad (sin red, sesión vencida, app matada), las entradas siguen
// en disco y se reintentan en la próxima pasada. Las entradas viejas sin id
// reciben uno acá.
function leerCola() {
  return conLock(async () => {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const cola = leerColaCruda(raw);
    let cambio = false;
    for (const e of cola) {
      if (!e.id) { e.id = nuevoId(); cambio = true; }
    }
    if (cambio) await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(cola));
    return cola;
  });
}

// Saca de la cola las entradas resueltas (`quitarIds`) y actualiza el
// contador de intentos de las que fallaron (`intentos`: { id: n }). Lo que se
// encoló mientras se procesaba queda intacto.
function resolverCola({ quitarIds = [], intentos = {} }) {
  return conLock(async () => {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const quitar = new Set(quitarIds);
    const cola = leerColaCruda(raw)
      .filter(e => !quitar.has(e.id))
      .map(e => (intentos[e.id] != null ? { ...e, intentos: intentos[e.id] } : e));
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(cola));
  });
}

// NOTA DE DISEÑO (Task 9):
//
// `react-native-android-notification-listener@5.0.1` (verificado leyendo su
// README, index.d.ts y el código nativo Java bajo node_modules/) NO expone
// ningún NativeEventEmitter ni evento al que suscribirse en JS. Su única vía
// de entrega de notificaciones nuevas es una headless task de React Native
// (`RNAndroidNotificationListenerHeadlessJsName`, registrada con
// `AppRegistry.registerHeadlessTask` en el entry point — eso es Task 11) que
// se dispara igual con la app en foreground o en background, entregando el
// payload como un string JSON (no un objeto ya parseado): no hay dos
// mecanismos distintos como asumía el plan original, hay uno solo.

// `notificacion.time` viene de `sbn.getPostTime()` del lado nativo: un
// epoch en milisegundos, pero serializado como STRING (no number). Postgres
// rechaza ese string tal cual como timestamptz ("date/time field value out
// of range"), así que se normaliza a ISO 8601 acá antes de encolarlo.
function timestampAISO(time) {
  const ms = Number(time);
  if (!time || !Number.isFinite(ms) || ms <= 0) return new Date().toISOString();
  return new Date(ms).toISOString();
}

// El listener nativo recibe TODAS las notificaciones del teléfono (WhatsApp,
// redes, sistema, etc.), no solo las de bancos — la librería no filtra por
// package. Sin este filtro acá, cada notificación del dispositivo dispara
// una escritura completa a AsyncStorage (read-modify-write) compitiendo por
// el mismo hilo JS que usa la app en foreground, lo que en dispositivos con
// notificaciones frecuentes produce ANRs periódicos ("la app no responde")
// aunque la app siga usable. Descartar acá, antes de tocar disco, es lo que
// evita eso.
async function encolarDesdeHeadless(notificacion) {
  const titulo = notificacion.title || '';
  const texto = notificacion.text || notificacion.bigText || '';
  if (!esNotificacionDeCompra({ titulo, texto })) return;

  await encolarNotificacion({
    packageName: notificacion.app,
    titulo,
    texto,
    timestamp: timestampAISO(notificacion.time),
  });
}

export const notificationListenerBridge = {
  tienePermiso,
  abrirAjustesDePermiso,
  pedirRebind,
  ignoraOptimizacionBateria,
  pedirIgnorarOptimizacionBateria,
  leerYVaciarCola,
  leerCola,
  resolverCola,
  encolarNotificacion,
  encolarDesdeHeadless,
  QUEUE_KEY,
};
