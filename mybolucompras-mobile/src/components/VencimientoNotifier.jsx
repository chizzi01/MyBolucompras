import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTarjetasUI } from '../hooks/useTarjetasUI';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { estadoVenc } from '../utils/vencimientoEstado';

const HORA_AVISO = 9;
const PREFIJO = 'venc-';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Programa un aviso local a las 9:00 del día de cada vencimiento (este y los dos siguientes, así
// avisa aunque la app no se abra). Si hoy es el día y ya pasaron las 9, avisa una sola vez ahora.
async function programar(tarjetas) {
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;

  const previas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(previas.filter(n => n.identifier.startsWith(PREFIJO))
    .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)));

  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  for (const t of tarjetas) {
    const x = cicloTarjeta(t, ahora);
    const fechas = [x.proximoVencimiento, x.vencimiento, x.vencimiento2].filter(f => f >= hoy);
    for (const f of new Set(fechas.map(d => d.getTime()))) {
      const dia = new Date(f);
      if (estadoVenc(t, dia)) continue; // "Ya pagué" / "No volver a recordar" para ese vencimiento
      const id = `${PREFIJO}${t.id}-${iso(dia)}`;
      let cuando = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), HORA_AVISO);
      if (cuando <= ahora) {
        if (dia.getTime() !== hoy.getTime()) continue;
        if (await AsyncStorage.getItem(id)) continue;
        await AsyncStorage.setItem(id, '1');
        cuando = new Date(ahora.getTime() + 5000);
      }
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: '💳 Hoy vence tu tarjeta',
          body: `Vence el resumen de ${t.banco} terminada en ${t.ultimos4}. No te olvides de pagarlo.`,
          data: { screen: 'Dashboard' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: cuando, channelId: 'default' },
      });
    }
  }
}

export default function VencimientoNotifier() {
  const { tarjetas } = useTarjetasUI();
  // Incluye el estado del recordatorio: al marcar "Ya pagué"/"No volver a recordar" (acá o en otro
  // dispositivo) se reprograma y se cancela la notificación de ese vencimiento.
  const clave = tarjetas.map(t => `${t.id}:${t.cierreDia}:${t.vencDias}:${t.vencAvisoEstado}:${t.vencAvisoFecha}`).join('|');

  useEffect(() => {
    if (Platform.OS === 'web' || !tarjetas.length) return;
    programar(tarjetas).catch(e => console.warn('[Vencimientos] no se pudo programar:', e?.message ?? e));
  }, [clave]);

  return null;
}
