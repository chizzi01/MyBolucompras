package com.chizzi.bloqueoreels;

import java.util.List;

/**
 * Qué se bloquea en cada app. Si una app se actualiza y deja de bloquearse, se corrige acá
 * (los ids nuevos salen del diagnóstico de la pantalla principal).
 */
final class Reglas {

    static final class App {
        final String clave;
        final String nombre;
        final String detalle;
        final List<String> paquetes;
        /** true: no se puede entrar a la app. false: sólo se bloquea la pantalla de reels. */
        final boolean completa;
        /** Ids del reproductor a pantalla completa. */
        final List<String> ids;
        /** Pestaña que, si está seleccionada, muestra reels. null si no se usa. */
        final String pestania;
        /** Si se pueden tapar los reels mezclados en su feed. */
        final boolean tapaFeed;

        App(String clave, String nombre, String detalle, List<String> paquetes,
            boolean completa, List<String> ids, String pestania) {
            this.clave = clave;
            this.nombre = nombre;
            this.detalle = detalle;
            this.paquetes = paquetes;
            this.completa = completa;
            this.ids = ids;
            this.pestania = pestania;
            this.tapaFeed = List.of("instagram", "facebook", "youtube").contains(clave);
        }
    }

    // Ojo en Instagram: los ids "reel_viewer_*" son las historias, no los reels ("clips_*").
    static final List<App> APPS = List.of(
            new App("instagram", "Instagram", "Sólo los Reels",
                    List.of("com.instagram.android"),
                    false, List.of("clips_viewer_view_pager"), null),
            new App("tiktok", "TikTok", "Toda la app",
                    List.of("com.zhiliaoapp.musically",
                    "com.ss.android.ugc.trill", "com.zhiliaoapp.musically.go"),
                    true, List.of(), null),
            new App("youtube", "YouTube", "Sólo los Shorts",
                    List.of("com.google.android.youtube"),
                    false, List.of("reel_recycler", "reel_player_page_container",
                    "reel_watch_fragment_root"), null),
            // Facebook ofusca sus ids: sólo queda mirar qué pestaña está elegida.
            new App("facebook", "Facebook", "La pestaña Reels",
                    List.of("com.facebook.katana"),
                    false, List.of(), "reels"),
            new App("snapchat", "Snapchat", "Sólo Spotlight",
                    List.of("com.snapchat.android"),
                    false, List.of("spotlight_container"), "spotlight"),
            new App("kwai", "Kwai", "Toda la app",
                    List.of("com.kwai.video"),
                    true, List.of(), null));

    static App deApp(CharSequence paquete) {
        if (paquete == null) return null;
        for (App app : APPS) {
            if (app.paquetes.contains(paquete.toString())) return app;
        }
        return null;
    }

    private Reglas() {}
}
