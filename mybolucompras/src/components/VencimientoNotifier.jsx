import { useEffect } from 'react';
import { useTarjetas } from '../hooks/useTarjetas';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { estadoVenc } from '../utils/vencimientoEstado';

const HORA_AVISO = 9;
const REVISAR_MS = 60 * 60 * 1000;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Avisa una vez por tarjeta y día cuando hoy vence el resumen (a partir de las 9:00).
// Corre al abrir la app y cada hora mientras esté abierta.
function avisar(tarjetas) {
  if (typeof Notification === 'undefined' || Notification.permission === 'denied') return;
  const ahora = new Date();
  if (ahora.getHours() < HORA_AVISO) return;
  const hoy = iso(ahora);
  const vencen = tarjetas.filter(t => {
    const x = cicloTarjeta(t, ahora);
    return x.diasAlProximoVenc === 0 && !estadoVenc(t, x.proximoVencimiento) && !localStorage.getItem(`venc-aviso-${t.id}-${hoy}`);
  });
  if (!vencen.length) return;

  const mostrar = () => vencen.forEach(t => {
    localStorage.setItem(`venc-aviso-${t.id}-${hoy}`, '1');
    new Notification('💳 Hoy vence tu tarjeta', { body: `Vence el resumen de ${t.banco} terminada en ${t.ultimos4}. No te olvides de pagarlo.` });
  });
  if (Notification.permission === 'granted') mostrar();
  else Notification.requestPermission().then(p => { if (p === 'granted') mostrar(); });
}

export default function VencimientoNotifier() {
  const { tarjetas } = useTarjetas();
  const clave = tarjetas.map(t => `${t.id}:${t.cierreDia}:${t.vencDias}:${t.vencAvisoEstado}:${t.vencAvisoFecha}`).join('|');

  useEffect(() => {
    if (!tarjetas.length) return undefined;
    avisar(tarjetas);
    const id = setInterval(() => avisar(tarjetas), REVISAR_MS);
    return () => clearInterval(id);
  }, [clave]);

  return null;
}
