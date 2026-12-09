import { useEffect, useState } from 'react';
import { cicloTarjeta } from './cicloTarjeta';

// Estado del aviso de cada vencimiento, por tarjeta y fecha de vencimiento (solo en este dispositivo):
// - 'pagado':  "Ya pagué" → se muestra como pagada y no se avisa hasta el próximo resumen.
// - 'omitido': "No volver a recordar" → no se avisa hasta el próximo resumen.
// "Recordar más tarde" no se guarda: vuelve a aparecer la próxima vez que se abra la app.
// La clave incluye la fecha de vencimiento, así que el próximo resumen arranca sin estado.
const EVENTO = 'venc-estado';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const clave = (tarjetaId, venc) => `venc-estado-${tarjetaId}-${iso(venc)}`;

export function estadoVenc(tarjetaId, venc) {
  try { return localStorage.getItem(clave(tarjetaId, venc)); } catch { return null; }
}

export function marcarVenc(tarjetaId, venc, estado) {
  try { localStorage.setItem(clave(tarjetaId, venc), estado); } catch { /* sin storage */ }
  window.dispatchEvent(new Event(EVENTO));
}

// Ciclo + si el próximo vencimiento ya está pagado. Una tarjeta pagada ordena por el vencimiento siguiente.
export function cicloConEstado(tarjeta, hoy = new Date()) {
  const ciclo = cicloTarjeta(tarjeta, hoy);
  const pagada = estadoVenc(tarjeta.id, ciclo.proximoVencimiento) === 'pagado';
  return { ciclo, pagada, diasOrden: pagada ? ciclo.diasAlVencimiento : ciclo.diasAlProximoVenc };
}

// Re-renderiza al marcar un vencimiento (desde el modal) para que badges y orden se actualicen.
export function useVencEstados() {
  const [, setV] = useState(0);
  useEffect(() => {
    const on = () => setV(v => v + 1);
    window.addEventListener(EVENTO, on);
    window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENTO, on); window.removeEventListener('storage', on); };
  }, []);
}
