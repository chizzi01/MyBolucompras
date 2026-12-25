package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.Toast;

/** Mira las apps de Reglas y, si aparecen reels, vuelve atrás (o al inicio del celular). */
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
    private final Runnable actualizarEstado = this::actualizarEstado;
    // Android guarda una referencia débil: tiene que ser un campo.
    private final SharedPreferences.OnSharedPreferenceChangeListener alCambiar = (p, clave) -> {
        if ("apagado_hasta".equals(clave) || "diagnostico".equals(clave)) actualizarEstado();
    };
    private final ContadorScroll scroll = new ContadorScroll();
    AvisoPausa aviso;
    Tapador tapador;
    private long proximaTapada;
    private Ajustes ajustes;
    private boolean pendiente;
    private long proximaRevision;
    private int intentos;

    @Override
    protected void onServiceConnected() {
        ajustes = new Ajustes(this);
        tapador = new Tapador(this);
        ajustes.prefs.registerOnSharedPreferenceChangeListener(alCambiar);
        actualizarEstado();
        // Al cerrar no se reinicia la cuenta: si vuelve enseguida, el aviso aparece de nuevo.
        aviso = new AvisoPausa(this,
                () -> {
                    aviso.ocultar();
                    ejecutar(GLOBAL_ACTION_HOME);
                },
                () -> {
                    aviso.ocultar();
                    scroll.reiniciar();
                });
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
        } else {
            programar();
            programarTapada(0);
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent evento) {
        Reglas.App app = Reglas.deApp(evento.getPackageName());
        if (ajustes == null || app == null) return;
        if (evento.getEventType() == AccessibilityEvent.TYPE_VIEW_SCROLLED) contarScroll(app);
        programar();
        if (app.tapaFeed && ajustes.tapaFeed()) programarTapada(0);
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
                || ajustes.diagnostico() || ajustes.restaApagado() > 0 || aviso.visible() || Detector.hayReels(raiz, app)) {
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
        if (aviso.visible() || !ajustes.pausa() || ajustes.diagnostico()
                || ajustes.restaApagado() > 0) return;
        int minutos = ajustes.minutosPausa();
        if (scroll.registrar(SystemClock.elapsedRealtime()) < minutos * 60_000L) return;
        // El evento puede llegar tarde, con la app ya cerrada.
        AccessibilityNodeInfo raiz = getRootInActiveWindow();
        if (raiz != null && Reglas.deApp(raiz.getPackageName()) == app) {
            tapador.quitar();
            aviso.mostrar(app, minutos);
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
        if (ajustes.restaApagado() > 0 || !ajustes.bloquea(app)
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
        super.onDestroy();
    }
}
