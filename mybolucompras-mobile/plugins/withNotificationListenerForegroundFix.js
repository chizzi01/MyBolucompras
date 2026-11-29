const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

// react-native-android-notification-listener@5.0.1 arranca su servicio
// (RNAndroidNotificationListener, un NotificationListenerService) sin nunca
// llamar a Service.startForeground(). En Android 8+ el sistema (y, en este
// dispositivo, la propia One UI) a veces lo levanta vía
// Context.startForegroundService() — ya sea desde BootUpReceiver.java (al
// bootear) o al reconectar el listener tras matarlo — lo que exige que el
// servicio llame a startForeground() dentro de un plazo corto. Como nunca lo
// hace, el sistema termina generando un ANR real:
//   "Context.startForegroundService() did not then call Service.startForeground()"
// (confirmado en logcat/dumpsys en este dispositivo), que es la causa de los
// mensajes de "la app no responde" — no depende del volumen de notificaciones
// ni del pipeline JS, sino de este contrato de servicio nunca cumplido.
//
// El fix: en onCreate() del servicio, promoverlo a foreground con una
// notificación silenciosa de mínima prioridad y bajarlo inmediatamente. Eso
// satisface el contrato de Android sin dejar una notificación persistente
// visible para el usuario, sin importar por qué vía el sistema lo arrancó.
const MARKER = '// mybolucompras: foreground-fix';

const ON_CREATE_INJECTION = `
    ${MARKER}
    @Override
    public void onCreate() {
        super.onCreate();
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            String channelId = "mybolu_notification_listener";
            android.app.NotificationChannel channel = new android.app.NotificationChannel(
                channelId, "Escucha de notificaciones", android.app.NotificationManager.IMPORTANCE_MIN);
            channel.setShowBadge(false);
            android.app.NotificationManager manager = getSystemService(android.app.NotificationManager.class);
            manager.createNotificationChannel(channel);
            android.app.Notification notification = new android.app.Notification.Builder(this, channelId)
                .setContentTitle("")
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .build();
            try {
                startForeground(9412, notification);
            } finally {
                stopForeground(true);
            }
        }
    }
`;

// Samsung/One UI mata el proceso y el listener queda desconectado (no figura
// en "Live notification listeners") sin que la app lo sepa. Se pide rebind
// cuando el sistema lo desconecta y desde JS al abrir la app, y se expone el
// pedido de exclusión de optimización de batería.
const REBIND_MARKER = '// mybolucompras: rebind-fix';

const ON_DISCONNECTED_INJECTION = `
    ${REBIND_MARKER}
    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.N) {
            NotificationListenerService.requestRebind(
                new android.content.ComponentName(this, RNAndroidNotificationListener.class));
        }
    }
`;

const MODULE_INJECTION = `
    ${REBIND_MARKER}
    @ReactMethod
    public void requestRebind() {
        if (this.reactContext != null && android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.N) {
            android.service.notification.NotificationListenerService.requestRebind(
                new android.content.ComponentName(this.reactContext, RNAndroidNotificationListener.class));
        }
    }

    @ReactMethod
    public void isIgnoringBatteryOptimizations(Promise promise) {
        if (this.reactContext == null || android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M) {
            promise.resolve(true);
            return;
        }
        android.os.PowerManager pm = (android.os.PowerManager) this.reactContext.getSystemService(android.content.Context.POWER_SERVICE);
        promise.resolve(pm.isIgnoringBatteryOptimizations(this.reactContext.getPackageName()));
    }

    @ReactMethod
    public void requestIgnoreBatteryOptimizations() {
        if (this.reactContext == null || android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M) return;
        final Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
        i.setData(android.net.Uri.parse("package:" + this.reactContext.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        this.reactContext.startActivity(i);
    }
`;

function inject(filePath, marker, anchor, injection) {
  let contents = fs.readFileSync(filePath, 'utf8');
  if (contents.includes(marker)) return;
  const idx = contents.indexOf(anchor);
  if (idx === -1) {
    throw new Error('withNotificationListenerForegroundFix: no se encontró ' + anchor);
  }
  const insertAt = idx + anchor.length;
  contents = contents.slice(0, insertAt) + injection + contents.slice(insertAt);
  fs.writeFileSync(filePath, contents, 'utf8');
}

function withNotificationListenerForegroundFix(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const dir = path.join(
        config.modRequest.projectRoot,
        'node_modules/react-native-android-notification-listener/android/src/main/java/com/lesimoes/androidnotificationlistener',
      );
      const serviceFile = path.join(dir, 'RNAndroidNotificationListener.java');
      const serviceAnchor = 'public class RNAndroidNotificationListener extends NotificationListenerService {';
      inject(serviceFile, MARKER, serviceAnchor, ON_CREATE_INJECTION);
      inject(serviceFile, REBIND_MARKER, serviceAnchor, ON_DISCONNECTED_INJECTION);
      inject(
        path.join(dir, 'RNAndroidNotificationListenerModule.java'),
        REBIND_MARKER,
        'public class RNAndroidNotificationListenerModule extends ReactContextBaseJavaModule {',
        MODULE_INJECTION,
      );
      return config;
    },
  ]);
}

module.exports = withNotificationListenerForegroundFix;
