package com.chizzi.bloqueoreels;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Rect;
import android.view.accessibility.AccessibilityNodeInfo;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.xmlpull.v1.XmlPullParser;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RunWith(RobolectricTestRunner.class)
@org.robolectric.annotation.Config(shadows = NodoFalso.class)
public class DetectorTest {

    private static final Rect PANTALLA = new Rect(0, 0, 1080, 2400);

    private static AccessibilityNodeInfo nodo(String paquete, String id, Rect r) {
        AccessibilityNodeInfo n = AccessibilityNodeInfo.obtain();
        n.setPackageName(paquete);
        if (id != null) n.setViewIdResourceName(paquete + ":id/" + id);
        n.setBoundsInScreen(r);
        n.setVisibleToUser(true);
        return n;
    }

    private static boolean detecta(String paquete, AccessibilityNodeInfo hijo) {
        AccessibilityNodeInfo raiz = nodo(paquete, null, PANTALLA);
        shadowOf(raiz).addChild(hijo);
        return Detector.hayReels(raiz, Reglas.deApp(paquete));
    }

    private static final String IG = "com.instagram.android";
    private static final String FB = "com.facebook.katana";

    @Test public void instagramReelsAPantallaCompleta() {
        assertTrue(detecta(IG, nodo(IG, "clips_viewer_view_pager", new Rect(0, 0, 1080, 2250))));
    }

    @Test public void instagramFeedEHistoriasPasan() {
        assertFalse(detecta(IG, nodo(IG, "row_feed_photo_imageview", new Rect(0, 300, 1080, 1650))));
        assertFalse(detecta(IG, nodo(IG, "reel_viewer_root", PANTALLA)));
    }

    @Test public void reelsOcultosFueraDePantallaOEnMiniaturaPasan() {
        AccessibilityNodeInfo oculto = nodo(IG, "clips_viewer_view_pager", PANTALLA);
        oculto.setVisibleToUser(false);
        assertFalse(detecta(IG, oculto));
        assertFalse(detecta(IG, nodo(IG, "clips_viewer_view_pager", new Rect(1080, 0, 2160, 2400))));
        assertFalse(detecta(IG, nodo(IG, "clips_viewer_view_pager", new Rect(0, 900, 1080, 1500))));
    }

    @Test public void youtubeShorts() {
        String yt = "com.google.android.youtube";
        assertTrue(detecta(yt, nodo(yt, "reel_recycler", PANTALLA)));
        assertFalse(detecta(yt, nodo(yt, "watch_player", new Rect(0, 0, 1080, 608))));
    }

    @Test public void tiktokEntero() {
        assertTrue(detecta("com.zhiliaoapp.musically",
                nodo("com.zhiliaoapp.musically", null, PANTALLA)));
    }

    @Test public void facebookSoloConLaPestaniaElegida() {
        AccessibilityNodeInfo tab = nodo(FB, null, new Rect(180, 100, 360, 220));
        tab.setContentDescription("Reels, pestaña 2 de 6");
        assertFalse(detecta(FB, tab));
        tab.setSelected(true);
        assertTrue(detecta(FB, tab));
        tab.setContentDescription("Reels de Juan");
        assertFalse(detecta(FB, tab));
    }

    @Test public void elServicioEscuchaExactamenteLosPaquetesDeReglas() throws Exception {
        ServiceInfo info = RuntimeEnvironment.getApplication().getPackageManager().getServiceInfo(
                new ComponentName(RuntimeEnvironment.getApplication(), BloqueoService.class),
                PackageManager.GET_META_DATA);
        XmlPullParser xml = info.loadXmlMetaData(
                RuntimeEnvironment.getApplication().getPackageManager(),
                "android.accessibilityservice");
        while (xml.next() != XmlPullParser.START_TAG) { }
        String paquetes = xml.getAttributeValue(
                "http://schemas.android.com/apk/res/android", "packageNames");
        Set<String> esperados = new HashSet<>();
        for (Reglas.App a : Reglas.APPS) esperados.addAll(a.paquetes);
        assertEquals(esperados, new HashSet<>(Arrays.asList(paquetes.split(","))));
    }

    @Test public void reconoceReelsDelFeedPorSuDescripcion() {
        for (String si : List.of("Reel de fulana, 120 Me gusta", "Reel by someone",
                "Video de fulana", "Receta fácil, 3 M de vistas - reproducir Short",
                "Easy recipe, 3M views - play Short")) {
            assertTrue(si, ReelsDelFeed.esReel(si));
        }
        for (String no : List.of("Foto de fulana, 5 comentarios", "Reels", "Reels, pestaña 2 de 6",
                "Historia de fulana", "Reel de fulana en la fila 1, columna 2",
                "How to play short chords, 10 minutes")) {
            assertFalse(no, ReelsDelFeed.esReel(no));
        }
    }

    /** Medidas tomadas del diagnóstico de un celular real. */
    @Test public void tapaElVideoDelFeedDeInstagram() {
        AccessibilityNodeInfo raiz = nodo(IG, null, new Rect(0, 0, 1080, 2340));
        AccessibilityNodeInfo lista = nodo(IG, null, new Rect(0, 0, 1080, 2340));
        lista.setViewIdResourceName("android:id/list");
        AccessibilityNodeInfo video = nodo(IG, "video_container", new Rect(0, 0, 1080, 1813));
        shadowOf(video).addChild(nodo(IG, "video_container", new Rect(0, 0, 1080, 1802)));
        shadowOf(lista).addChild(video);
        shadowOf(lista).addChild(nodo(IG, "row_feed_photo_imageview", new Rect(0, 1900, 1080, 2100)));
        shadowOf(raiz).addChild(lista);
        shadowOf(raiz).addChild(nodo(IG, "tab_bar", new Rect(0, 2103, 1080, 2340)));
        shadowOf(raiz).addChild(nodo(IG, "action_bar_LinearLayout", new Rect(0, 0, 1080, 271)));
        assertEquals(List.of(new Rect(0, 271, 1080, 1813)), ReelsDelFeed.buscar(raiz, 240));
    }

    @Test public void noTapaVideosDeInstagramFueraDelFeed() {
        AccessibilityNodeInfo raiz = nodo(IG, null, PANTALLA);
        shadowOf(raiz).addChild(nodo(IG, "video_container", PANTALLA));
        assertEquals(List.of(), ReelsDelFeed.buscar(raiz, 240));
    }

    @Test public void laPantallaPrincipalAbre() {
        Robolectric.buildActivity(MainActivity.class, new Intent()).setup();
    }
}
