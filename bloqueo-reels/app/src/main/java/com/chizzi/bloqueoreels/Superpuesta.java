package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.graphics.PixelFormat;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.LinearLayout;
import android.widget.ScrollView;

import java.util.function.Predicate;

/** Lo común a las pantallas que tapan una app entera. */
final class Superpuesta {

    /** Con scroll, para que en horizontal los botones queden siempre al alcance. */
    static View agregar(AccessibilityService servicio, LinearLayout contenido) {
        contenido.setGravity(Gravity.CENTER);
        int m = Estilo.dp(servicio, 28);
        contenido.setPadding(m, m, m, m);
        ScrollView scroll = new ScrollView(contenido.getContext());
        scroll.setBackgroundColor(Estilo.FONDO);
        scroll.setFillViewport(true);
        scroll.addView(contenido);

        // Sin foco: "atrás" e "inicio" siguen funcionando y nunca se queda trabado el celular.
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.OPAQUE);
        servicio.getSystemService(WindowManager.class).addView(scroll, lp);
        return scroll;
    }

    static void sacar(AccessibilityService servicio, View vista) {
        servicio.getSystemService(WindowManager.class).removeViewImmediate(vista);
    }

    /** Estas pantallas quedan por encima de todo: hay que sacarlas si abajo ya hay otra app. */
    static boolean salio(AccessibilityService servicio, Predicate<CharSequence> esLaApp) {
        boolean hayOtra = false;
        for (AccessibilityWindowInfo v : servicio.getWindows()) {
            if (v.getType() != AccessibilityWindowInfo.TYPE_APPLICATION
                    || v.isInPictureInPictureMode()) continue;
            AccessibilityNodeInfo raiz = v.getRoot();
            if (raiz == null) continue;
            if (esLaApp.test(raiz.getPackageName())) return false;
            hayOtra |= v.isFocused() || v.isActive();
        }
        return hayOtra;
    }

    private Superpuesta() {}
}
