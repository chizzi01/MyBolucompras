package com.chizzi.bloqueoreels;

import android.graphics.Rect;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.ArrayDeque;
import java.util.List;
import java.util.Locale;

/** Decide si lo que hay en pantalla son reels. */
final class Detector {

    private static final int MAX_NODOS = 1500;

    static boolean hayReels(AccessibilityNodeInfo raiz, Reglas.App app) {
        if (app.completa) return true;
        Rect pantalla = new Rect();
        raiz.getBoundsInScreen(pantalla);
        for (String id : app.ids) {
            List<AccessibilityNodeInfo> nodos =
                    raiz.findAccessibilityNodeInfosByViewId(raiz.getPackageName() + ":id/" + id);
            if (nodos == null) continue;
            for (AccessibilityNodeInfo nodo : nodos) {
                if (nodo != null && nodo.isVisibleToUser() && ocupaLaPantalla(nodo, pantalla)) {
                    return true;
                }
            }
        }
        return app.pestania != null && pestaniaElegida(raiz, app.pestania);
    }

    /** Descarta carruseles y miniaturas dentro del feed, y pantallas que asoman por un costado. */
    private static boolean ocupaLaPantalla(AccessibilityNodeInfo nodo, Rect pantalla) {
        Rect r = new Rect();
        nodo.getBoundsInScreen(r);
        return r.intersect(pantalla)
                && r.width() >= pantalla.width() * 0.7
                && r.height() >= pantalla.height() * 0.5;
    }

    private static boolean pestaniaElegida(AccessibilityNodeInfo raiz, String nombre) {
        ArrayDeque<AccessibilityNodeInfo> cola = new ArrayDeque<>();
        cola.add(raiz);
        for (int i = 0; i < MAX_NODOS && !cola.isEmpty(); i++) {
            AccessibilityNodeInfo nodo = cola.poll();
            if (nodo.isSelected() && nodo.isVisibleToUser()
                    && (esPestania(nodo.getContentDescription(), nombre)
                    || esPestania(nodo.getText(), nombre))) {
                return true;
            }
            for (int h = 0; h < nodo.getChildCount(); h++) {
                AccessibilityNodeInfo hijo = nodo.getChild(h);
                if (hijo != null) cola.add(hijo);
            }
        }
        return false;
    }

    /** Acepta "Reels" y "Reels, pestaña 2 de 6", pero no "Reels de Juan". */
    private static boolean esPestania(CharSequence texto, String nombre) {
        if (texto == null) return false;
        String t = texto.toString().trim().toLowerCase(Locale.ROOT);
        return t.equals(nombre) || t.startsWith(nombre + ",");
    }

    /** Estructura de la pantalla, sin textos salvo la descripción de lo seleccionado y de los videos. */
    static String describir(AccessibilityNodeInfo raiz) {
        StringBuilder sb = new StringBuilder(raiz.getPackageName()).append('\n');
        ArrayDeque<AccessibilityNodeInfo> cola = new ArrayDeque<>();
        cola.add(raiz);
        Rect r = new Rect();
        for (int i = 0; i < MAX_NODOS && !cola.isEmpty(); i++) {
            AccessibilityNodeInfo nodo = cola.poll();
            if (nodo.isVisibleToUser()
                    && (nodo.getViewIdResourceName() != null || nodo.isSelected()
                    || nodo.isScrollable() || hablaDeVideos(nodo))) {
                nodo.getBoundsInScreen(r);
                sb.append(nodo.getViewIdResourceName()).append(' ')
                        .append(nodo.getClassName()).append(' ').append(r.toShortString());
                if (nodo.isScrollable()) sb.append(" scroll");
                if (nodo.isSelected()) {
                    sb.append(" elegido=").append(nodo.getContentDescription());
                }
                if (hablaDeVideos(nodo)) {
                    String d = nodo.getContentDescription().toString().replace('\n', ' ');
                    sb.append(" video=").append(d.length() <= 60 ? d
                            : d.substring(0, 30) + "…" + d.substring(d.length() - 25));
                }
                sb.append('\n');
            }
            for (int h = 0; h < nodo.getChildCount(); h++) {
                AccessibilityNodeInfo hijo = nodo.getChild(h);
                if (hijo != null) cola.add(hijo);
            }
        }
        return sb.toString();
    }

    private static boolean hablaDeVideos(AccessibilityNodeInfo nodo) {
        CharSequence d = nodo.getContentDescription();
        if (d == null) return false;
        String t = d.toString().toLowerCase(Locale.ROOT);
        return t.contains("reel") || t.contains("video") || t.contains("vídeo")
                || t.contains("short");
    }

    private Detector() {}
}
