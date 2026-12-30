package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.Toast;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * En las apps de Reglas, si aparecen reels, vuelve atrás (o al inicio del celular). En las que
 * eligió la persona, pide un puzzle para entrar y limita el tiempo.
 */
public class BloqueoService extends AccessibilityService {

    private static final long ENTRE_REVISIONES_MS = 250;
    /** Tiempo para que termine la animación de salida; si no, un segundo "atrás" cerraría el feed. */
    private static final long ESPERA_TRAS_BLOQUEO_MS = 900;
    private static final int MAX_ATRAS = 2;
    /** Con algo tapado se revisa seguido, aun sin eventos: al salir de la app no llega ninguno. */
    private static final long REPASO_TAPADO_MS = 250;
    private static final long MIN_ENTRE_TAPADAS_MS = 50;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable revisar = this::revisar;
    private final Runnable tapar = this::tapar;
    private final Runnable controlar = this::controlar;
    private final Runnable actualizarEstado = this::actualizarEstado;
    // Android guarda una referencia débil: tiene que ser un campo.
    private final SharedPreferences.OnSharedPreferenceChangeListener alCambiar = (p, clave) -> {
        if ("apps".equals(clave)) leerApps();
        if ("apagado_hasta".equals(clave) || "diagnostico".equals(clave)) actualizarEstado();
    };
    private final ContadorScroll scroll = new ContadorScroll();
    AvisoPausa aviso;
    Barrera barrera;
    private Map<String, AppElegida> apps = Map.of();
    private final Map<String, Control> controles = new HashMap<>();
    private long proximoControl;
    /** App elegida que se está usando; null si no hay, o si está tapada por la barrera. */
    private String enUso;
    private long ultimaVista;
    /** Ventanas de esa app: la identifican aunque Android no informe su contenido. */
    private final Set<Integer> ventanasEnUso = new HashSet<>();
    private static final long SIN_DATOS_MAX_MS = 10_000;
    private final BroadcastReceiver alDesbloquear = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            programarControl(0);
        }
    };
    Tapador tapador;
    private long proximaTapada;
    private Ajustes ajustes;
    private boolean pendiente;
    /** Hubo un aviso y no se cumplió: si vuelve a aparecer, es el mismo y no suma otro. */
    private boolean avisoPendiente;
    private long proximaRevision;
    private int intentos;

    @Override
    protected void onServiceConnected() {
        ajustes = new Ajustes(this);
        tapador = new Tapador(this);
        // Al cerrar no se reinicia la cuenta: si vuelve enseguida, el aviso aparece de nuevo.
        aviso = new AvisoPausa(this,
                () -> {
                    aviso.ocultar();
                    ejecutar(GLOBAL_ACTION_HOME);
                },
                () -> {
                    aviso.ocultar();
                    scroll.reiniciar();
                    avisoPendiente = false;
                });
        barrera = new Barrera(this,
                () -> {
                    barrera.ocultar();
                    ejecutar(GLOBAL_ACTION_HOME);
                    // Mientras la app termina de irse, que no aparezca de nuevo.
                    programarControl(ESPERA_TRAS_BLOQUEO_MS);
                },
                this::puzzleResuelto,
                this::controlar);
        ajustes.prefs.registerOnSharedPreferenceChangeListener(alCambiar);
        registerReceiver(alDesbloquear, new IntentFilter(Intent.ACTION_USER_PRESENT));
        leerApps();
        // Al final: usa todo lo de arriba.
        actualizarEstado();
    }

    /** Al apagarlo por un rato y al volver: avisa, y si ya hay reels en pantalla los bloquea. */
    private void actualizarEstado() {
        handler.removeCallbacks(actualizarEstado);
        Notificacion.mostrar(this, ajustes);
        long resta = ajustes.restaApagado();
        if (resta > 0) {
            handler.postDelayed(actualizarEstado, resta);
            aviso.ocultar();
            tapador.quitar();
            barrera.ocultar();
        } else {
            programar();
            programarTapada(0);
            programarControl(0);
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent evento) {
        if (ajustes == null || evento.getPackageName() == null) return;
        if (apps.containsKey(evento.getPackageName().toString())) programarControl(0);
        Reglas.App app = Reglas.deApp(evento.getPackageName());
        if (app == null) return;
        if (evento.getEventType() == AccessibilityEvent.TYPE_VIEW_SCROLLED) contarScroll(app);
        programar();
        if (app.tapaFeed && ajustes.tapaFeed()) programarTapada(0);
    }

    /** Android sólo le avisa al servicio de las apps de Reglas y de las que eligió la persona. */
    private void leerApps() {
        apps = ajustes.apps();
        controles.keySet().retainAll(apps.keySet());
        if (!apps.containsKey(enUso)) enUso = null;
        AccessibilityServiceInfo info = getServiceInfo();
        if (info != null) {
            Set<String> paquetes = new HashSet<>(apps.keySet());
            for (Reglas.App a : Reglas.APPS) paquetes.addAll(a.paquetes);
            info.packageNames = paquetes.toArray(new String[0]);
            setServiceInfo(info);
        }
        programarControl(0);
    }

    private void programarControl(long espera) {
        handler.removeCallbacks(controlar);
        proximoControl = Math.max(proximoControl, SystemClock.uptimeMillis() + espera);
        handler.postAtTime(controlar, proximoControl);
    }

    /** Cada segundo mientras hay una app elegida en pantalla. */
    private void controlar() {
        handler.removeCallbacks(controlar);
        if (SystemClock.uptimeMillis() < proximoControl) {
            handler.postAtTime(controlar, proximoControl);
            return;
        }
        if (ajustes.restaApagado() > 0 || ajustes.diagnostico()) {
            barrera.ocultar();
            return;
        }
        boolean pantallaEnUso = getSystemService(PowerManager.class).isInteractive()
                && !getSystemService(KeyguardManager.class).isKeyguardLocked();
        String paquete = pantallaEnUso ? elegidaEnPantalla() : null;
        long uptime = SystemClock.uptimeMillis();
        if (paquete == null) {
            // Se sigue mirando un rato: un juego puede volver al frente sin mandar ningún evento.
            if (enUso != null && uptime - ultimaVista <= Control.SESION_MS) programarControl(2000);
            else enUso = null;
            return;
        }
        AppElegida app = apps.get(paquete);
        Control control = controles.computeIfAbsent(paquete, p -> new Control(this, p));
        long antes = control.resta(app);
        Control.Paso paso = control.avanzar(app, Ajustes.hora.getAsLong());
        enUso = paso == Control.Paso.LIBRE ? paquete : null;
        if (paso == Control.Paso.LIBRE) {
            barrera.ocultar();
            if (app.minutos > 1 && antes > 60_000 && control.resta(app) <= 60_000) {
                Toast.makeText(this, "Te queda 1 minuto", Toast.LENGTH_LONG).show();
            }
            programarControl(1000);
            return;
        }
        // Desde acá, el reloj de la barrera vuelve a llamar cada segundo.
        aviso.ocultar();
        tapador.quitar();
        if (!barrera.visible()) ajustes.sumarBloqueo();
        barrera.mostrar(paquete, ElegirAppActivity.nombreDe(getPackageManager(), paquete),
                paso, app, control);
    }

    /**
     * La app elegida que se está usando, aunque tenga encima la barra de notificaciones, el teclado
     * o un video flotante. Los juegos no siempre informan su contenido: ahí se la reconoce por su
     * ventana, y sólo se da por cerrada cuando otra app pasa al frente.
     */
    private String elegidaEnPantalla() {
        if (apps.isEmpty()) return null;
        String hallada = elegida(getRootInActiveWindow());
        boolean hayOtra = false;
        Set<Integer> ventanas = new HashSet<>();
        for (AccessibilityWindowInfo v : getWindows()) {
            if (v.getType() != AccessibilityWindowInfo.TYPE_APPLICATION
                    || v.isInPictureInPictureMode()) continue;
            AccessibilityNodeInfo raiz = v.getRoot();
            String esta = elegida(raiz);
            if (raiz == null && enUso != null && ventanasEnUso.contains(v.getId())) esta = enUso;
            if (esta == null) {
                hayOtra |= raiz != null && (v.isFocused() || v.isActive());
                continue;
            }
            if (hallada == null) hallada = esta;
            if (esta.equals(hallada)) ventanas.add(v.getId());
        }
        long uptime = SystemClock.uptimeMillis();
        if (hallada != null) {
            ventanasEnUso.clear();
            ventanasEnUso.addAll(ventanas);
            ultimaVista = uptime;
            return hallada;
        }
        return !hayOtra && uptime - ultimaVista <= SIN_DATOS_MAX_MS ? enUso : null;
    }

    private String elegida(AccessibilityNodeInfo raiz) {
        if (raiz == null || raiz.getPackageName() == null) return null;
        String p = raiz.getPackageName().toString();
        return apps.containsKey(p) ? p : null;
    }

    private void puzzleResuelto(String paquete) {
        AppElegida app = apps.get(paquete);
        Control control = controles.get(paquete);
        barrera.ocultar();
        if (app == null || control == null) return;
        control.puzzleResuelto(app, Ajustes.hora.getAsLong());
        Toast.makeText(this, app.minutos == 0 ? "Listo, ya podés entrar"
                : "Listo: tenés " + Control.minutos(control.resta(app)) + " min", Toast.LENGTH_SHORT).show();
        programar();
        controlar();
    }

    private void programarTapada(long espera) {
        handler.removeCallbacks(tapar);
        handler.postAtTime(tapar, Math.max(proximaTapada, SystemClock.uptimeMillis() + espera));
    }

    private void tapar() {
        long inicio = SystemClock.uptimeMillis();
        AccessibilityNodeInfo raiz = getRootInActiveWindow();
        Reglas.App app = raiz == null ? null : Reglas.deApp(raiz.getPackageName());
        if (app == null || !app.tapaFeed || !ajustes.tapaFeed() || !ajustes.bloquea(app)
                || ajustes.diagnostico() || ajustes.restaApagado() > 0 || aviso.visible()
                || barrera.visible() || Detector.hayReels(raiz, app)) {
            tapador.quitar();
            return;
        }
        tapador.tapar(ReelsDelFeed.buscar(raiz, Estilo.dp(this, 80)));
        // Si leer la pantalla tarda, se lee menos seguido para no trabar el celular.
        long fin = SystemClock.uptimeMillis();
        proximaTapada = fin + Math.max(MIN_ENTRE_TAPADAS_MS, fin - inicio);
        if (tapador.visible()) programarTapada(REPASO_TAPADO_MS);
    }

    private void contarScroll(Reglas.App app) {
        if (aviso.visible() || barrera.visible() || !ajustes.pausa() || ajustes.diagnostico()
                || ajustes.restaApagado() > 0) return;
        int minutos = ajustes.minutosPausa();
        if (scroll.registrar(SystemClock.elapsedRealtime()) < minutos * 60_000L) {
            avisoPendiente = false;
            return;
        }
        // El evento puede llegar tarde, con la app ya cerrada.
        AccessibilityNodeInfo raiz = getRootInActiveWindow();
        if (raiz != null && Reglas.deApp(raiz.getPackageName()) == app) {
            tapador.quitar();
            if (!avisoPendiente || ajustes.avisosHoy() == 0) ajustes.sumarAviso();
            avisoPendiente = true;
            aviso.mostrar(app, minutos, ajustes.avisosHoy());
        }
    }

    private void programar() {
        if (pendiente) return;
        pendiente = true;
        handler.postDelayed(revisar, Math.max(0, proximaRevision - SystemClock.uptimeMillis()));
    }

    private void revisar() {
        pendiente = false;
        proximaRevision = SystemClock.uptimeMillis() + ENTRE_REVISIONES_MS;

        // El evento pudo venir de una app que ya no está al frente: manda lo que hay en pantalla.
        AccessibilityNodeInfo raiz = getRootInActiveWindow();
        Reglas.App app = raiz == null ? null : Reglas.deApp(raiz.getPackageName());
        if (app == null) {
            intentos = 0;
            return;
        }
        if (ajustes.diagnostico()) {
            // En diagnóstico no se bloquea, para poder registrar la pantalla de reels.
            Ajustes.ultimaPantalla = Detector.describir(raiz);
            return;
        }
        if (ajustes.restaApagado() > 0 || barrera.visible() || !ajustes.bloquea(app)
                // Con reglas propias (puzzle al entrar) se puede entrar: reemplazan al bloqueo total.
                || (app.completa && elegida(raiz) != null)
                || !Detector.hayReels(raiz, app)) {
            intentos = 0;
            return;
        }

        boolean alInicio = app.completa || intentos >= MAX_ATRAS;
        ejecutar(alInicio ? GLOBAL_ACTION_HOME : GLOBAL_ACTION_BACK);
        if (intentos == 0) {
            ajustes.sumarBloqueo();
            Toast.makeText(this, app.completa ? "App bloqueada" : "Reels bloqueados",
                    Toast.LENGTH_SHORT).show();
        }
        intentos++;
        proximaRevision = SystemClock.uptimeMillis() + ESPERA_TRAS_BLOQUEO_MS;
        programar();
    }

    /** Aparte para poder simularlo en los tests. */
    void ejecutar(int accion) {
        performGlobalAction(accion);
    }

    @Override
    public void onInterrupt() {}

    @Override
    public void onDestroy() {
        handler.removeCallbacks(revisar);
        handler.removeCallbacks(tapar);
        handler.removeCallbacks(actualizarEstado);
        if (ajustes != null) {
            ajustes.prefs.unregisterOnSharedPreferenceChangeListener(alCambiar);
        }
        Notificacion.quitar(this);
        if (aviso != null) aviso.ocultar();
        if (tapador != null) tapador.quitar();
        handler.removeCallbacks(controlar);
        if (barrera != null) {
            barrera.ocultar();
            unregisterReceiver(alDesbloquear);
        }
        super.onDestroy();
    }
}
