package com.chizzi.bloqueoreels;

import android.graphics.Rect;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Busca los reels mezclados en el feed por la descripción que cada app le da al lector de
 * pantalla. Depende del idioma: están contemplados español e inglés.
 */
final class ReelsDelFeed {

    private static final int MAX_NODOS = 1500;

    // "Reel de fulana, 120 Me gusta" / "Reel by ...". En Instagram todo video es un reel.
    private static final Pattern REEL = Pattern.compile(
            "^(reel|v[ií]deo) (de|by|from) .*", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    // "Título, 3 M de vistas - reproducir Short" / "... - play Short".
    private static final Pattern SHORT = Pattern.compile(
            ".*\\b(reproducir|ver|play|watch) (el )?short\\W*$",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    // Grilla de un perfil o de la búsqueda: "... fila 1, columna 2". No es el feed.
    private static final Pattern GRILLA = Pattern.compile(
            ".*\\b(fila|row) \\d.*", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

    /** Barras de abajo: el feed sigue por detrás y no hay que taparlas. */
    private static final List<String> BARRAS = List.of("tab_bar", "pivot_bar");
    /** Comentarios o compartir, abiertos encima del feed. */
    private static final List<String> PANELES = List.of(
            "layout_container_bottom_sheet", "bottom_sheet_container");

    /** @param minimo lado mínimo en px, para no tapar íconos ni textos sueltos. */
    static List<Rect> buscar(AccessibilityNodeInfo raiz, int minimo) {
        List<Rect> zonas = new ArrayList<>();
        Rect visible = new Rect();
        raiz.getBoundsInScreen(visible);
        for (String id : PANELES) {
            if (zonaDe(raiz, id) != null) return zonas;
        }
        for (String id : BARRAS) {
            Rect barra = zonaDe(raiz, id);
            if (barra != null && barra.top > visible.centerY()) {
                visible.bottom = Math.min(visible.bottom, barra.top);
            }
        }

        ArrayDeque<AccessibilityNodeInfo> cola = new ArrayDeque<>();
        cola.add(raiz);
        for (int i = 0; i < MAX_NODOS && !cola.isEmpty(); i++) {
            AccessibilityNodeInfo nodo = cola.poll();
            if (nodo.isVisibleToUser() && esReel(nodo.getContentDescription())) {
                Rect r = new Rect();
                nodo.getBoundsInScreen(r);
                // El tamaño se mira antes de recortar: a medio salir de pantalla también se tapa.
                if (r.width() >= minimo && r.height() >= minimo && r.intersect(visible)) {
                    zonas.add(r);
                    continue;
                }
            }
            for (int h = 0; h < nodo.getChildCount(); h++) {
                AccessibilityNodeInfo hijo = nodo.getChild(h);
                if (hijo != null) cola.add(hijo);
            }
        }
        return zonas;
    }

    static boolean esReel(CharSequence descripcion) {
        if (descripcion == null) return false;
        String d = descripcion.toString().trim();
        return (REEL.matcher(d).matches() && !GRILLA.matcher(d).matches())
                || SHORT.matcher(d).matches();
    }

    private static Rect zonaDe(AccessibilityNodeInfo raiz, String id) {
        List<AccessibilityNodeInfo> nodos =
                raiz.findAccessibilityNodeInfosByViewId(raiz.getPackageName() + ":id/" + id);
        if (nodos == null) return null;
        for (AccessibilityNodeInfo n : nodos) {
            Rect r = new Rect();
            n.getBoundsInScreen(r);
            if (n.isVisibleToUser() && !r.isEmpty()) return r;
        }
        return null;
    }

    private ReelsDelFeed() {}
}
