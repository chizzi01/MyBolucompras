package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.graphics.PixelFormat;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Aviso que tapa la app: cerrarla, o esperar para seguir. */
final class AvisoPausa {

    static final int ESPERA_S = 30;

    private final AccessibilityService servicio;
    private final Runnable alCerrar;
    private final Runnable alSeguir;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable segundo = this::pasarSegundo;

    private Reglas.App app;
    private int restan;
    private long fin;
    /** null cuando no se está mostrando. */
    View vista;
    private Anillo anillo;
    Button cerrar;
    Button seguir;

    AvisoPausa(AccessibilityService servicio, Runnable alCerrar, Runnable alSeguir) {
        this.servicio = servicio;
        this.alCerrar = alCerrar;
        this.alSeguir = alSeguir;
    }

    boolean visible() {
        return vista != null;
    }

    void mostrar(Reglas.App app, int minutos) {
        if (visible()) return;
        this.app = app;
        restan = ESPERA_S;
        fin = SystemClock.uptimeMillis() + ESPERA_S * 1000L;

        ContextThemeWrapper c = new ContextThemeWrapper(servicio, R.style.AppTheme);
        LinearLayout col = Estilo.columna(c);
        col.setGravity(Gravity.CENTER);
        int m = Estilo.dp(c, 28);
        col.setPadding(m, m, m, m);

        anillo = new Anillo(c);
        int lado = Estilo.dp(c, 260);
        col.addView(anillo, new LinearLayout.LayoutParams(lado, lado));
        TextView titulo = Estilo.titulo(c, "Pará un poco", 30);
        titulo.setGravity(Gravity.CENTER);
        col.addView(titulo, Estilo.ancho(c, 20));
        TextView detalle = Estilo.texto(c, "Llevás " + minutos + " min scrolleando. Cerrá la "
                + "aplicación o esperá " + ESPERA_S + " segundos para continuar.",
                17, Estilo.TENUE);
        detalle.setGravity(Gravity.CENTER);
        col.addView(detalle, Estilo.ancho(c, 10));
        cerrar = Estilo.boton(c, "Cerrar la aplicación", true, v -> alCerrar.run());
        col.addView(cerrar, Estilo.ancho(c, 32));
        seguir = Estilo.boton(c, "Seguir scrolleando", false, v -> alSeguir.run());
        col.addView(seguir, Estilo.ancho(c, 12));

        // Con scroll, para que en horizontal los botones queden siempre al alcance.
        ScrollView scroll = new ScrollView(c);
        scroll.setBackgroundColor(Estilo.FONDO);
        scroll.setFillViewport(true);
        scroll.addView(col);
        vista = scroll;
        actualizar();

        // Sin foco: "atrás" e "inicio" siguen funcionando y nunca se queda trabado el celular.
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.OPAQUE);
        servicio.getSystemService(WindowManager.class).addView(vista, lp);
        programarSegundo();
    }

    void ocultar() {
        if (!visible()) return;
        handler.removeCallbacks(segundo);
        servicio.getSystemService(WindowManager.class).removeViewImmediate(vista);
        vista = null;
    }

    private void pasarSegundo() {
        if (salioDeLaApp()) {
            ocultar();
            return;
        }
        long falta = fin - SystemClock.uptimeMillis();
        restan = (int) Math.max(0, (falta + 999) / 1000);
        actualizar();
        programarSegundo();
    }

    /** Alineado con el final, para que la cuenta no se atrase. */
    private void programarSegundo() {
        long ahora = SystemClock.uptimeMillis();
        handler.postAtTime(segundo, ahora + 1000 - Math.floorMod(ahora - fin, 1000L));
    }

    private void actualizar() {
        boolean listo = restan == 0;
        anillo.textos(String.valueOf(restan), listo ? "ya podés seguir" : "segundos");
        anillo.colores(listo ? Estilo.CIAN : Estilo.CORAL, listo ? Estilo.LIMA : Estilo.AMBAR);
        anillo.progreso(1 - restan / (float) ESPERA_S);
        seguir.setEnabled(listo);
        Estilo.pintar(seguir, Estilo.TARJETA, listo ? Estilo.LIMA : Estilo.BORDE,
                listo ? Estilo.LIMA : Estilo.TENUE, 18);
    }

    /** El aviso queda por encima de todo: hay que sacarlo si abajo ya hay otra app. */
    private boolean salioDeLaApp() {
        boolean hayOtra = false;
        for (AccessibilityWindowInfo v : servicio.getWindows()) {
            if (v.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
            AccessibilityNodeInfo raiz = v.getRoot();
            if (raiz == null) continue;
            if (Reglas.deApp(raiz.getPackageName()) == app) return false;
            hayOtra = true;
        }
        return hayOtra;
    }
}
