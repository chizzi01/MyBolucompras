package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.os.Handler;
import android.os.Looper;
import android.text.format.DateUtils;
import android.view.ContextThemeWrapper;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.function.Consumer;

/** Tapa una app elegida: puzzle para entrar, espera, o listo por hoy. */
final class Barrera {

    private final AccessibilityService servicio;
    private final Runnable alCerrar;
    private final Consumer<String> alResolver;
    private final Runnable alPasarUnSegundo;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable segundo = this::pasarSegundo;

    /** null cuando no se está mostrando. */
    View vista;
    String paquete;
    Control.Paso paso;
    Puzzle puzzle;
    Button cerrar;
    private Anillo anillo;
    private long hasta;
    private long total;

    Barrera(AccessibilityService servicio, Runnable alCerrar, Consumer<String> alResolver,
            Runnable alPasarUnSegundo) {
        this.servicio = servicio;
        this.alCerrar = alCerrar;
        this.alResolver = alResolver;
        this.alPasarUnSegundo = alPasarUnSegundo;
    }

    boolean visible() {
        return vista != null;
    }

    void mostrar(String paquete, String nombre, Control.Paso paso, AppElegida app,
                 Control control) {
        if (visible() && paquete.equals(this.paquete) && paso == this.paso) return;
        ocultar();
        this.paquete = paquete;
        this.paso = paso;

        ContextThemeWrapper c = new ContextThemeWrapper(servicio, R.style.AppTheme);
        LinearLayout col = Estilo.columna(c);
        TextView titulo = Estilo.titulo(c, "", 24);
        titulo.setGravity(Gravity.CENTER);

        if (paso == Control.Paso.PUZZLE) {
            titulo.setText(control.vencida ? "Se terminó tu tiempo en " + nombre
                    : "¿Seguro que querés entrar a " + nombre + "?");
            col.setGravity(Gravity.CENTER);
            int lado = Estilo.dp(c, 60);
            col.addView(Estilo.insignia(c, control.vencida ? R.drawable.ic_espera
                            : R.drawable.ic_puzzle, control.vencida ? Estilo.CORAL : Estilo.CIAN, 60),
                    new LinearLayout.LayoutParams(lado, lado));
            col.addView(titulo, Estilo.ancho(c, 16));
            long minutos = app.alFinal == AppElegida.AlFinal.PUZZLE ? app.minutos
                    : Control.minutos(control.resta(app));
            TextView ayuda = Estilo.texto(c, app.minutos == 0
                    ? "Resolvé el puzzle para entrar." : "Resolvé el puzzle y tenés " + minutos
                    + (control.vencida ? " min más." : " min."), 16, Estilo.TENUE);
            ayuda.setGravity(Gravity.CENTER);
            col.addView(ayuda, Estilo.ancho(c, 6));
            puzzle = Puzzle.alAzar(c, () -> alResolver.accept(paquete));
            col.addView(puzzle, Estilo.ancho(c, 14));
        } else {
            anillo = new Anillo(c);
            int lado = Estilo.dp(c, 260);
            col.addView(anillo, new LinearLayout.LayoutParams(lado, lado));
            anillo.colores(Estilo.CORAL, Estilo.AMBAR);
            hasta = control.esperaHasta;
            total = app.minutosEspera * 60_000L;
            boolean espera = paso == Control.Paso.ESPERA;
            titulo.setText(espera ? "Descansá de " + nombre : nombre + ": listo por hoy");
            col.addView(titulo, Estilo.ancho(c, 20));
            TextView detalle = Estilo.texto(c, espera
                    ? "Se terminó tu tiempo. Podés volver cuando la cuenta llegue a cero."
                    : "Ya usaste los " + app.minutos + " minutos de hoy. Volvés a tener mañana.",
                    17, Estilo.TENUE);
            detalle.setGravity(Gravity.CENTER);
            col.addView(detalle, Estilo.ancho(c, 10));
            actualizar();
        }
        cerrar = Estilo.boton(c, R.drawable.ic_cerrar, paso == Control.Paso.PUZZLE ? "Mejor no, cerrar"
                : "Cerrar la aplicación", paso != Control.Paso.PUZZLE, v -> alCerrar.run());
        col.addView(cerrar, Estilo.ancho(c, 24));

        vista = Superpuesta.agregar(servicio, col);
        handler.postDelayed(segundo, 1000);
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
        if (Superpuesta.salio(servicio, p -> p != null && paquete.contentEquals(p))) {
            ocultar();
            return;
        }
        if (anillo != null) actualizar();
        handler.postDelayed(segundo, 1000);
        // Último: puede cambiar o sacar esta pantalla.
        alPasarUnSegundo.run();
    }

    private void actualizar() {
        if (paso == Control.Paso.MANIANA) {
            anillo.textos("0", "minutos por hoy");
            return;
        }
        long resta = Math.max(0, hasta - Ajustes.hora.getAsLong());
        anillo.textos(DateUtils.formatElapsedTime((resta + 999) / 1000), "para volver");
        anillo.progreso(1 - resta / (float) total);
    }
}
