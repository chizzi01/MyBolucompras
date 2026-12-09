import { cicloTarjeta } from './cicloTarjeta';

// Estado del recordatorio de vencimiento, guardado en la tarjeta (tarjetas.venc_aviso_estado / _fecha):
// - 'pagado':  "Ya pagué" → se muestra como pagada y no se avisa hasta el próximo resumen.
// - 'omitido': "No volver a recordar" → no se avisa hasta el próximo resumen.
// Solo vale para el vencimiento de vencAvisoFecha: con el próximo resumen vuelve a avisar.
// "Recordar más tarde" no se guarda.
export const isoVenc = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const estadoVenc = (tarjeta, venc) =>
  (tarjeta?.vencAvisoEstado && tarjeta.vencAvisoFecha === isoVenc(venc) ? tarjeta.vencAvisoEstado : null);

// Ciclo + si el próximo vencimiento ya está pagado. Una tarjeta pagada ordena por el vencimiento siguiente.
export function cicloConEstado(tarjeta, hoy = new Date()) {
  const ciclo = cicloTarjeta(tarjeta, hoy);
  const pagada = estadoVenc(tarjeta, ciclo.proximoVencimiento) === 'pagado';
  return { ciclo, pagada, diasOrden: pagada ? ciclo.diasAlVencimiento : ciclo.diasAlProximoVenc };
}
