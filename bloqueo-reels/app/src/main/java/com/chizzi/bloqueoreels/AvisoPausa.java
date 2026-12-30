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

/** Aviso que tapa la app: cerrarla, o esperar (o resolver un puzzle) para seguir. */
final class AvisoPausa {

    /** Segundos de espera del primer aviso del día y del segundo. Desde el tercero, puzzle. */
    private static final int[] ESPERAS_S = {30, 60};

    private final AccessibilityService servicio;
    private final Runnable alCerrar;
    private final Runnable alSeguir;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable segundo = this::pasarSegundo;

    private Reglas.App app;
    private int espera;
    private int restan;
    private long fin;
    /** null cuando no se está mostrando. */
    View vista;
    private Anillo anillo;
    Button cerrar;
    Button seguir;
    /** null si este aviso es de esperar. */
    Puzzle puzzle;

    AvisoPausa(AccessibilityService servicio, Runnable alCerrar, Runnable alSeguir) {
        this.servicio = servicio;
        this.alCerrar = alCerrar;
        this.alSeguir = alSeguir;
    }

    boolean visible() {
        return vista != null;
    }

    /** @param numero 1 para el primer aviso del día. */
    void mostrar(Reglas.App app, int minutos, int numero) {
        if (visible()) return;
        this.app = app;
        boolean conPuzzle = numero > ESPERAS_S.length;
        espera = conPuzzle ? 0 : ESPERAS_S[numero - 1];
        restan = espera;
        fin = SystemClock.uptimeMillis() + espera * 1000L;

        ContextThemeWrapper c = new ContextThemeWrapper(servicio, R.style.AppTheme);
        LinearLayout col = Estilo.columna(c);

        col.setGravity(Gravity.CENTER);
        if (conPuzzle) {
            int lado = Estilo.dp(c, 60);
            col.addView(Estilo.insignia(c, R.drawable.ic_scroll, Estilo.AMBAR, 60),
                    new LinearLayout.LayoutParams(lado, lado));
        } else {
            anillo = new Anillo(c);
            int lado = Estilo.dp(c, 260);
            col.addView(anillo, new LinearLayout.LayoutParams(lado, lado));
        }
        TextView titulo = Estilo.titulo(c, "Pará un poco", conPuzzle ? 24 : 30);
        titulo.setGravity(Gravity.CENTER);
        col.addView(titulo, Estilo.ancho(c, conPuzzle ? 16 : 20));
        TextView detalle = Estilo.texto(c, "Llevás " + minutos + " min scrolleando y es el aviso "
                + numero + " de hoy. " + (conPuzzle ? "Para seguir, resolvé el puzzle."
                : "Cerrá la aplicación o esperá " + tiempo(espera) + " para continuar. "
                        + (numero == ESPERAS_S.length ? "El próximo va a ser un puzzle."
                        : "El próximo va a ser de " + tiempo(ESPERAS_S[numero]) + ".")),
                conPuzzle ? 16 : 17, Estilo.TENUE);
        detalle.setGravity(Gravity.CENTER);
        col.addView(detalle, Estilo.ancho(c, 10));
        if (conPuzzle) {
            puzzle = Puzzle.alAzar(c, alSeguir);
            col.addView(puzzle, Estilo.ancho(c, 14));
        }
        cerrar = Estilo.boton(c, R.drawable.ic_cerrar, "Cerrar la aplicación", true,
                v -> alCerrar.run());
        col.addView(cerrar, Estilo.ancho(c, conPuzzle ? 24 : 32));
        if (!conPuzzle) {
            seguir = Estilo.boton(c, "Seguir scrolleando", false, v -> alSeguir.run());
            col.addView(seguir, Estilo.ancho(c, 12));
            actualizar();
        }

        vista = Superpuesta.agregar(servicio, col);
        programarSegundo();
    }

    private static String tiempo(int segundos) {
        return segundos == 60 ? "1 minuto" : segundos + " segundos";
    }

    void ocultar() {
        if (!visible()) return;
        handler.removeCallbacks(segundo);
        Superpuesta.sacar(servicio, vista);
        vista = null;
        puzzle = null;
        anillo = null;
    }

    private void pasarSegundo() {
        if (Superpuesta.salio(servicio, p -> Reglas.deApp(p) == app)) {
            ocultar();
            return;
        }
        long falta = fin - SystemClock.uptimeMillis();
        restan = (int) Math.max(0, (falta + 999) / 1000);
        if (anillo != null) actualizar();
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
        anillo.progreso(1 - restan / (float) espera);
        seguir.setEnabled(listo);
        Estilo.pintar(seguir, Estilo.TARJETA, listo ? Estilo.LIMA : Estilo.BORDE,
                listo ? Estilo.LIMA : Estilo.TENUE, 18);
        Estilo.rotular(seguir, listo ? R.drawable.ic_activar : R.drawable.ic_espera,
                listo ? "Seguir scrolleando" : "Esperá " + restan + " s para seguir");
    }
}
