package com.chizzi.bloqueoreels;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.app.Dialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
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
import org.robolectric.Shadows;
import org.robolectric.shadows.ShadowDialog;
import org.robolectric.shadows.ShadowLooper;

import java.util.ArrayList;

@RunWith(RobolectricTestRunner.class)
public class CandadoTest {

    private static final String TIKTOK = "com.zhiliaoapp.musically";

    private MainActivity pantalla;
    private Ajustes ajustes;

    @Before public void abrir() {
        Ajustes.hora = System::currentTimeMillis;
        Context c = RuntimeEnvironment.getApplication();
        Settings.Secure.putString(c.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
                new ComponentName(c, BloqueoService.class).flattenToString());
        for (String p : new String[]{"com.instagram.android", TIKTOK}) {
            PackageInfo i = new PackageInfo();
            i.packageName = p;
            i.applicationInfo = new ApplicationInfo();
            i.applicationInfo.packageName = p;
            Shadows.shadowOf(c.getPackageManager()).installPackage(i);
        }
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
        CompoundButton s = (CompoundButton) en(MainActivity.REDES, "Sólo los Reels");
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

    @Test public void ponerPuzzleAUnaRedEsLibreYSacarloNo() {
        en(MainActivity.REDES, "entrás directo").performClick();
        assertTrue(ajustes.apps().get("com.instagram.android").puzzleAlEntrar);
        ShadowLooper.idleMainLooper();
        CompoundButton s = (CompoundButton) buscar("después otro puzzle");
        assertTrue(s.isChecked());
        s.performClick();
        assertFalse(ajustes.apps().isEmpty());
        resolver();
        assertTrue(ajustes.apps().isEmpty());
    }

    @Test public void enTiktokElPuzzleAflojaElBloqueoTotalAsiQueSePideAlPonerlo() {
        en(MainActivity.REDES, "bloqueada entera").performClick();
        assertTrue(ajustes.apps().isEmpty());
        resolver();
        assertTrue(ajustes.apps().containsKey(TIKTOK));
        ShadowLooper.idleMainLooper();
        buscar("después otro puzzle").performClick();
        assertTrue(ajustes.apps().isEmpty());
    }
}
