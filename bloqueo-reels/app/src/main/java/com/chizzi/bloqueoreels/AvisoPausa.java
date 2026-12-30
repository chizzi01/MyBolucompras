package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.View;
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
        cerrar = Estilo.boton(c, R.drawable.ic_cerrar, "Cerrar la aplicación", true, v -> alCerrar.run());
        col.addView(cerrar, Estilo.ancho(c, 32));
        seguir = Estilo.boton(c, "Seguir scrolleando", false, v -> alSeguir.run());
        col.addView(seguir, Estilo.ancho(c, 12));

        actualizar();
        vista = Superpuesta.agregar(servicio, col);
        programarSegundo();
    }

    void ocultar() {
        if (!visible()) return;
        handler.removeCallbacks(segundo);
        Superpuesta.sacar(servicio, vista);
        vista = null;
    }

    private void pasarSegundo() {
        if (Superpuesta.salio(servicio, p -> Reglas.deApp(p) == app)) {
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
        Estilo.rotular(seguir, listo ? R.drawable.ic_activar : R.drawable.ic_espera,
                listo ? "Seguir scrolleando" : "Esperá " + restan + " s para seguir");
    }
}
