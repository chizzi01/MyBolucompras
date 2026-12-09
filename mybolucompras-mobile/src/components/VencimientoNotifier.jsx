import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// El push "Hoy vence tu tarjeta" ahora lo manda Supabase (Edge Function send-vencimiento-tarjetas,
// todos los días a las 9:00) y respeta "Ya pagué" / "No volver a recordar" guardados en la tarjeta.
// Las versiones anteriores lo programaban localmente con ids "venc-…": se cancelan una vez para que
// no llegue duplicado ni ignore lo marcado en otro dispositivo.
const PREFIJO = 'venc-';

export default function VencimientoNotifier() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.getAllScheduledNotificationsAsync()
      .then(previas => Promise.all(previas
        .filter(n => n.identifier.startsWith(PREFIJO))
        .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier))))
      .catch(e => console.warn('[Vencimientos] no se pudieron limpiar avisos locales:', e?.message ?? e));
  }, []);

  return null;
}
