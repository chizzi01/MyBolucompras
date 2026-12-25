package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.content.res.ColorStateList;
import android.graphics.PixelFormat;
import android.os.Handler;
import android.os.Looper;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.Button;
import android.widget.LinearLayout;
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
    /** null cuando no se está mostrando. */
    LinearLayout vista;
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

        ContextThemeWrapper c = new ContextThemeWrapper(servicio, R.style.AppTheme);
        int m = Math.round(32 * c.getResources().getDisplayMetrics().density);
        vista = new LinearLayout(c);
        vista.setOrientation(LinearLayout.VERTICAL);
        vista.setGravity(Gravity.CENTER);
        vista.setPadding(m, m, m, m);
        vista.setBackgroundColor(0xFF1F2A44);

        vista.addView(texto(c, "Pará un poco", 30, 0));
        vista.addView(texto(c, "Llevás " + minutos + " minutos scrolleando. Cerrá la aplicación "
                + "o esperá " + ESPERA_S + " segundos para continuar.", 18, m));
        cerrar = boton(c, "Cerrar la aplicación", alCerrar);
        vista.addView(cerrar);
        seguir = boton(c, "", alSeguir);
        seguir.setEnabled(false);
        vista.addView(seguir);
        actualizar();

        // Sin foco: "atrás" e "inicio" siguen funcionando y nunca se queda trabado el celular.
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.OPAQUE);
        servicio.getSystemService(WindowManager.class).addView(vista, lp);
        handler.postDelayed(segundo, 1000);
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
        if (restan > 0) restan--;
        actualizar();
        handler.postDelayed(segundo, 1000);
    }

    private void actualizar() {
        seguir.setEnabled(restan == 0);
        pintar(seguir, restan == 0);
        seguir.setText(restan == 0 ? "Seguir scrolleando" : "Seguir en " + restan + " s");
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

    private static TextView texto(ContextThemeWrapper c, String t, int sp, int abajo) {
        TextView v = new TextView(c);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(0xFFFFFFFF);
        v.setGravity(Gravity.CENTER);
        v.setPadding(0, 0, 0, Math.max(abajo, 24));
        return v;
    }

    private static Button boton(ContextThemeWrapper c, String t, Runnable accion) {
        Button b = new Button(c);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(18);
        b.setLayoutParams(new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        pintar(b, true);
        b.setOnClickListener(v -> accion.run());
        return b;
    }

    /** Colores fijos: el fondo es siempre oscuro, sin importar el tema del celular. */
    private static void pintar(Button b, boolean activo) {
        b.setBackgroundTintList(ColorStateList.valueOf(activo ? 0xFFFFFFFF : 0xFF33405F));
        b.setTextColor(activo ? 0xFF1F2A44 : 0xFFC5CCDD);
    }
}
