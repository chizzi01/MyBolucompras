import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cicloTarjeta } from './cicloTarjeta';

// Estado del aviso de cada vencimiento, por tarjeta y fecha de vencimiento (solo en este dispositivo):
// - 'pagado':  "Ya pagué" → se muestra como pagada y no se avisa hasta el próximo resumen.
// - 'omitido': "No volver a recordar" → no se avisa hasta el próximo resumen.
// "Recordar más tarde" no se guarda: vuelve a aparecer la próxima vez que se entre a la app.
// La clave incluye la fecha de vencimiento, así que el próximo resumen arranca sin estado.
const PREFIJO = 'vencEstado:';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const clave = (tarjetaId, venc) => `${PREFIJO}${tarjetaId}:${iso(venc)}`;

const cache = new Map();
const oyentes = new Set();
let carga = null;
let version = 0;
const avisar = () => { version += 1; oyentes.forEach(fn => fn(version)); };

// Lee los estados guardados una vez (las demás lecturas son síncronas desde el cache).
export function cargarVencEstados() {
  if (!carga) {
    carga = AsyncStorage.getAllKeys()
      .then(keys => AsyncStorage.multiGet(keys.filter(k => k.startsWith(PREFIJO))))
      .then(pares => { pares.forEach(([k, v]) => v && cache.set(k, v)); avisar(); })
      .catch(e => console.warn('[Vencimientos] no se pudo leer el estado:', e?.message ?? e));
  }
  return carga;
}

export const estadoVenc = (tarjetaId, venc) => cache.get(clave(tarjetaId, venc)) ?? null;

export async function marcarVenc(tarjetaId, venc, estado) {
  cache.set(clave(tarjetaId, venc), estado);
  avisar();
  await AsyncStorage.setItem(clave(tarjetaId, venc), estado).catch(() => {});
}

// Ciclo + si el próximo vencimiento ya está pagado. Una tarjeta pagada ordena por el vencimiento siguiente.
export function cicloConEstado(tarjeta, hoy = new Date()) {
  const ciclo = cicloTarjeta(tarjeta, hoy);
  const pagada = estadoVenc(tarjeta.id, ciclo.proximoVencimiento) === 'pagado';
  return { ciclo, pagada, diasOrden: pagada ? ciclo.diasAlVencimiento : ciclo.diasAlProximoVenc };
}

// Re-renderiza cuando cambia algún estado (carga inicial o al marcar desde el modal).
export function useVencEstados() {
  const [v, setV] = useState(version);
  useEffect(() => {
    oyentes.add(setV);
    cargarVencEstados();
    return () => { oyentes.delete(setV); };
  }, []);
  return v;
}
