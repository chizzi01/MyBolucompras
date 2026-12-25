package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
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

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable revisar = this::revisar;
    private final ContadorScroll scroll = new ContadorScroll();
    AvisoPausa aviso;
    private Ajustes ajustes;
    private boolean pendiente;
    private long proximaRevision;
    private int intentos;

    @Override
    protected void onServiceConnected() {
        ajustes = new Ajustes(this);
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

    @Override
    public void onAccessibilityEvent(AccessibilityEvent evento) {
        Reglas.App app = Reglas.deApp(evento.getPackageName());
        if (ajustes == null || app == null) return;
        if (evento.getEventType() == AccessibilityEvent.TYPE_VIEW_SCROLLED) contarScroll(app);
        programar();
    }

    private void contarScroll(Reglas.App app) {
        if (aviso.visible() || !ajustes.pausa() || ajustes.diagnostico()) return;
        int minutos = ajustes.minutosPausa();
        if (scroll.registrar(SystemClock.elapsedRealtime()) < minutos * 60_000L) return;
        // El evento puede llegar tarde, con la app ya cerrada.
        AccessibilityNodeInfo raiz = getRootInActiveWindow();
        if (raiz != null && Reglas.deApp(raiz.getPackageName()) == app) {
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
        if (!ajustes.bloquea(app) || !Detector.hayReels(raiz, app)) {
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
        if (aviso != null) aviso.ocultar();
        super.onDestroy();
    }
}
