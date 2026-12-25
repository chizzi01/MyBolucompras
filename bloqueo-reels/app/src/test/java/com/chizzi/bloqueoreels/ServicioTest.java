package com.chizzi.bloqueoreels;

import static org.junit.Assert.assertEquals;
import static org.robolectric.Shadows.shadowOf;

import android.accessibilityservice.AccessibilityService;
import android.graphics.Rect;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

@RunWith(RobolectricTestRunner.class)
@org.robolectric.annotation.Config(shadows = NodoFalso.class)
public class ServicioTest {

    private static final int ATRAS = AccessibilityService.GLOBAL_ACTION_BACK;
    private static final int INICIO = AccessibilityService.GLOBAL_ACTION_HOME;

    /** Celular simulado: la pantalla actual y lo que pasa con cada botón. */
    public static class Falso extends BloqueoService {
        String paquete = "com.instagram.android";
        boolean reels = true;
        boolean atrasFunciona = true;
        final List<Integer> acciones = new ArrayList<>();

        @Override public AccessibilityNodeInfo getRootInActiveWindow() {
            AccessibilityNodeInfo raiz = AccessibilityNodeInfo.obtain();
            raiz.setPackageName(paquete);
            raiz.setBoundsInScreen(new Rect(0, 0, 1080, 2400));
            raiz.setVisibleToUser(true);
            if (reels) {
                AccessibilityNodeInfo n = AccessibilityNodeInfo.obtain();
                n.setViewIdResourceName(paquete + ":id/clips_viewer_view_pager");
                n.setBoundsInScreen(new Rect(0, 0, 1080, 2400));
                n.setVisibleToUser(true);
                shadowOf(raiz).addChild(n);
            }
            return raiz;
        }

        @Override void ejecutar(int accion) {
            acciones.add(accion);
            if (accion == INICIO) paquete = "launcher";
            else if (atrasFunciona) reels = false;
        }
    }

    private Falso s;

    @Before public void crear() {
        s = org.robolectric.Robolectric.setupService(Falso.class);
        s.onServiceConnected();
    }

    private void evento() {
        AccessibilityEvent e = AccessibilityEvent.obtain(
                AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED);
        e.setPackageName(s.paquete);
        s.onAccessibilityEvent(e);
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(10));
    }

    @Test public void vuelveAlFeedConUnSoloAtras() {
        evento();
        evento();
        assertEquals(List.of(ATRAS), s.acciones);
        assertEquals(1, new Ajustes(s).bloqueosHoy());
    }

    @Test public void siAtrasNoAlcanzaVaAlInicio() {
        s.atrasFunciona = false;
        evento();
        assertEquals(List.of(ATRAS, ATRAS, INICIO), s.acciones);
    }

    @Test public void tiktokVaDirectoAlInicio() {
        s.paquete = "com.zhiliaoapp.musically";
        evento();
        assertEquals(List.of(INICIO), s.acciones);
    }

    @Test public void feedDesactivadoYDiagnosticoNoBloquean() {
        s.reels = false;
        evento();
        s.reels = true;
        new Ajustes(s).setBloquea(Reglas.deApp(s.paquete), false);
        evento();
        new Ajustes(s).setBloquea(Reglas.deApp(s.paquete), true);
        new Ajustes(s).setDiagnostico(true);
        evento();
        assertEquals(List.of(), s.acciones);
        assertEquals(true, Ajustes.ultimaPantalla.contains("clips_viewer_view_pager"));
    }
}
