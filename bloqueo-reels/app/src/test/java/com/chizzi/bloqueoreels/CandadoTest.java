package com.chizzi.bloqueoreels;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.app.Dialog;
import android.content.ComponentName;
import android.content.Context;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CompoundButton;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.shadows.ShadowDialog;

import java.util.ArrayList;

@RunWith(RobolectricTestRunner.class)
public class CandadoTest {

    private MainActivity pantalla;
    private Ajustes ajustes;

    @Before public void abrir() {
        Ajustes.hora = System::currentTimeMillis;
        Context c = RuntimeEnvironment.getApplication();
        Settings.Secure.putString(c.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
                new ComponentName(c, BloqueoService.class).flattenToString());
        pantalla = Robolectric.buildActivity(MainActivity.class).setup().get();
        ajustes = new Ajustes(pantalla);
    }

    private View buscar(String texto) {
        ArrayList<View> l = new ArrayList<>();
        pantalla.getWindow().getDecorView().findViewsWithText(l, texto,
                View.FIND_VIEWS_WITH_TEXT | View.FIND_VIEWS_WITH_CONTENT_DESCRIPTION);
        return l.get(0);
    }

    private View en(int pestania, String texto) {
        pantalla.irA(pestania);
        return buscar(texto);
    }

    private static Puzzle puzzleEn(View v) {
        if (v instanceof Puzzle) return (Puzzle) v;
        if (v instanceof ViewGroup) {
            for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) {
                Puzzle p = puzzleEn(((ViewGroup) v).getChildAt(i));
                if (p != null) return p;
            }
        }
        return null;
    }

    private static void resolver() {
        Dialog d = ShadowDialog.getLatestDialog();
        assertTrue(d.isShowing());
        puzzleEn(d.getWindow().getDecorView()).resuelto();
        assertFalse(d.isShowing());
    }

    @Test public void desactivarPorUnRatoPidePuzzle() {
        buscar("Desactivar el bloqueo").performClick();
        // La primera de la pantalla es la de este panel.
        buscar("15 minutos").performClick();
        assertEquals(0, ajustes.restaApagado());
        resolver();
        assertTrue(ajustes.restaApagado() > 14 * 60_000);
    }

    @Test public void arrepentirseDejaTodoIgual() {
        buscar("Desactivar el bloqueo").performClick();
        // La primera de la pantalla es la de este panel.
        buscar("15 minutos").performClick();
        ShadowDialog.getLatestDialog().cancel();
        assertEquals(0, ajustes.restaApagado());
    }

    @Test public void apagarUnInterruptorPidePuzzleYPrenderloNo() {
        Reglas.App ig = Reglas.APPS.get(0);
        CompoundButton s = (CompoundButton) en(MainActivity.REELS, "Sólo los Reels");
        s.performClick();
        assertTrue(s.isChecked());
        assertTrue(ajustes.bloquea(ig));
        resolver();
        assertFalse(s.isChecked());
        assertFalse(ajustes.bloquea(ig));

        ShadowDialog.reset();
        s.performClick();
        assertTrue(ajustes.bloquea(ig));
        assertEquals(null, ShadowDialog.getLatestDialog());
    }

    @Test public void prenderElDiagnosticoPidePuzzleYSalirNo() {
        CompoundButton s = (CompoundButton) en(MainActivity.AYUDA, "no se bloquea nada");
        s.performClick();
        assertFalse(ajustes.diagnostico());
        resolver();
        assertTrue(ajustes.diagnostico());
        s.performClick();
        assertFalse(ajustes.diagnostico());
    }
}
