package com.chizzi.bloqueoreels;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.Context;
import android.os.Looper;
import android.widget.Button;
import android.widget.LinearLayout;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

@RunWith(RobolectricTestRunner.class)
public class ControlTest {

    private static final long MIN = 60_000;
    private final Context c = RuntimeEnvironment.getApplication();
    private final AppElegida a = new AppElegida();
    private Control control = new Control(c, "juego");
    /** Mediodía UTC, para no cruzar de día sin querer. */
    private long ahora = 1_800_014_400_000L;

    private Control.Paso usar(long ms) {
        Control.Paso p = control.avanzar(a, ahora);
        for (long t = 0; t < ms && p == Control.Paso.LIBRE; t += 1000) {
            ahora += 1000;
            p = control.avanzar(a, ahora);
        }
        return p;
    }

    private void resolver() {
        control.puzzleResuelto(a, ahora);
    }

    @Test public void puzzleAlFinalNoSeEsquivaSaliendo() {
        a.puzzleAlEntrar = false;
        a.minutos = 5;
        assertEquals(Control.Paso.LIBRE, usar(4 * MIN));
        assertEquals(Control.Paso.PUZZLE, usar(2 * MIN));
        ahora += 60 * MIN;
        control = new Control(c, "juego");
        assertEquals(Control.Paso.PUZZLE, usar(0));
        resolver();
        assertEquals(Control.Paso.LIBRE, usar(4 * MIN));
    }

    @Test public void salirUnRatitoNoPideOtroPuzzle() {
        assertEquals(Control.Paso.PUZZLE, usar(0));
        resolver();
        usar(MIN);
        ahora += MIN;
        assertEquals(Control.Paso.LIBRE, usar(0));
        ahora += 3 * MIN;
        assertEquals(Control.Paso.PUZZLE, usar(0));
    }

    @Test public void conEsperaSalirYEntrarNoRegalaTiempo() {
        a.alFinal = AppElegida.AlFinal.ESPERA;
        a.minutos = 5;
        a.minutosEspera = 15;
        resolver();
        usar(4 * MIN);
        ahora += 3 * MIN;
        assertEquals(Control.Paso.PUZZLE, usar(0));
        resolver();
        assertEquals(Control.Paso.ESPERA, usar(2 * MIN));
        ahora += 14 * MIN;
        assertEquals(Control.Paso.ESPERA, usar(0));
        ahora += MIN;
        assertEquals(Control.Paso.PUZZLE, usar(0));
        resolver();
        assertEquals(Control.Paso.LIBRE, usar(4 * MIN));
    }

    @Test public void hastaManianaSeReiniciaAlCambiarElDia() {
        a.alFinal = AppElegida.AlFinal.MANIANA;
        a.puzzleAlEntrar = false;
        a.minutos = 5;
        assertEquals(Control.Paso.MANIANA, usar(6 * MIN));
        ahora += 60 * MIN;
        control = new Control(c, "juego");
        assertEquals(Control.Paso.MANIANA, usar(0));
        ahora += 24 * 60 * MIN;
        assertEquals(Control.Paso.LIBRE, usar(0));
    }

    private final int[] veces = {0};

    private Puzzle puzzle(int tipo) {
        return Puzzle.crear(new android.view.ContextThemeWrapper(c, R.style.AppTheme), tipo,
                new Random(7), () -> veces[0]++);
    }

    private static Button boton(LinearLayout p, String texto) {
        for (int i = 0; i < p.getChildCount(); i++) {
            if (!(p.getChildAt(i) instanceof LinearLayout)) continue;
            LinearLayout fila = (LinearLayout) p.getChildAt(i);
            for (int j = 0; j < fila.getChildCount(); j++) {
                Button b = (Button) fila.getChildAt(j);
                if (texto.contentEquals(b.getText())) return b;
            }
        }
        return null;
    }

    @Test public void cuentas() {
        Puzzle.Cuentas p = (Puzzle.Cuentas) puzzle(0);
        boton(p, "1").performClick();
        boton(p, "Listo").performClick();
        for (int i = 0; i < 2; i++) {
            assertEquals(0, veces[0]);
            for (char d : String.valueOf(p.resultado).toCharArray()) {
                Button b = boton(p, String.valueOf(d));
                assertNotNull(b);
                b.performClick();
            }
            boton(p, "Listo").performClick();
        }
        assertEquals(1, veces[0]);
    }

    @Test public void memoria() {
        Puzzle.Memoria p = (Puzzle.Memoria) puzzle(1);
        p.luces.get(p.secuencia[0]).performClick();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(6));
        p.luces.get((p.secuencia[0] + 1) % 4).performClick();
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(6));
        for (int i : p.secuencia) {
            assertEquals(0, veces[0]);
            p.luces.get(i).performClick();
        }
        assertEquals(1, veces[0]);
    }

    @Test public void ordenar() {
        Puzzle.Ordenar p = (Puzzle.Ordenar) puzzle(2);
        List<Button> orden = new ArrayList<>(p.botones);
        orden.sort(Comparator.comparingInt(b -> Integer.parseInt(b.getText().toString())));
        orden.get(0).performClick();
        orden.get(5).performClick();
        assertTrue(orden.get(0).isEnabled());
        for (Button b : orden) b.performClick();
        assertEquals(1, veces[0]);
    }
}
