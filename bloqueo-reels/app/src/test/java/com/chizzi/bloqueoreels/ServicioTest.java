package com.chizzi.bloqueoreels;

import android.view.View;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.accessibilityservice.AccessibilityService;
import android.app.Notification;
import android.app.NotificationManager;
import android.graphics.Rect;
import android.os.Looper;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.shadow.api.Shadow;
import org.robolectric.shadows.ShadowAccessibilityWindowInfo;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.function.LongSupplier;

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
        String enElFeed;
        /** Android a veces no informa qué hay en pantalla. */
        boolean ciego;
        Rect lugar = new Rect(0, 400, 1080, 1700);
        final List<Integer> acciones = new ArrayList<>();

        @Override public AccessibilityNodeInfo getRootInActiveWindow() {
            if (ciego) return null;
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
            if (enElFeed != null) {
                AccessibilityNodeInfo n = AccessibilityNodeInfo.obtain();
                n.setContentDescription(enElFeed);
                n.setBoundsInScreen(lugar);
                n.setVisibleToUser(true);
                shadowOf(raiz).addChild(n);
                AccessibilityNodeInfo barra = AccessibilityNodeInfo.obtain();
                barra.setViewIdResourceName(paquete + ":id/tab_bar");
                barra.setBoundsInScreen(new Rect(0, 2250, 1080, 2400));
                barra.setVisibleToUser(true);
                shadowOf(raiz).addChild(barra);
            }
            return raiz;
        }

        @Override public List<AccessibilityWindowInfo> getWindows() {
            AccessibilityWindowInfo v = AccessibilityWindowInfo.obtain();
            ShadowAccessibilityWindowInfo sombra = Shadow.extract(v);
            sombra.setType(AccessibilityWindowInfo.TYPE_APPLICATION);
            sombra.setRoot(getRootInActiveWindow());
            sombra.setId(paquete.hashCode());
            sombra.setFocused(true);
            return List.of(v);
        }

        @Override void ejecutar(int accion) {
            acciones.add(accion);
            if (accion == INICIO) paquete = "launcher";
            else if (atrasFunciona) reels = false;
        }
    }

    private Falso s;

    @Before public void crear() {
        Ajustes.hora = () -> 1_800_000_000_000L + SystemClock.elapsedRealtime();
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

    private static void pasar(int segundos) {
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(segundos));
    }

    /** Scrollea el feed cada 10 segundos. */
    private void scrollear(int segundos) {
        s.reels = false;
        for (int t = 0; t <= segundos; t += 10) {
            AccessibilityEvent e = AccessibilityEvent.obtain(AccessibilityEvent.TYPE_VIEW_SCROLLED);
            e.setPackageName(s.paquete);
            s.onAccessibilityEvent(e);
            if (t < segundos) pasar(10);
        }
    }

    @Test public void avisaAlLlegarAlLimiteYDejaSeguirTras30Segundos() {
        scrollear(590);
        assertFalse(s.aviso.visible());
        pasar(10);
        scrollear(0);
        assertTrue(s.aviso.visible());
        pasar(29);
        assertFalse(s.aviso.seguir.isEnabled());
        pasar(1);
        assertTrue(s.aviso.seguir.isEnabled());
        s.aviso.seguir.performClick();
        assertFalse(s.aviso.visible());
        scrollear(590);
        assertFalse(s.aviso.visible());
        assertEquals(List.of(), s.acciones);
    }

    @Test public void losAvisosDelDiaSonCadaVezMasDificilesYSeReinicianAlOtroDia() {
        scrollear(600);
        pasar(30);
        s.aviso.seguir.performClick();
        scrollear(600);
        pasar(59);
        assertFalse(s.aviso.seguir.isEnabled());
        pasar(1);
        s.aviso.seguir.performClick();
        for (int i = 3; i <= 5; i++) {
            scrollear(600);
            assertTrue(s.aviso.visible());
            pasar(120);
            assertTrue(s.aviso.visible());
            s.aviso.puzzle.resuelto();
            assertFalse(s.aviso.visible());
        }
        assertEquals(5, new Ajustes(s).avisosHoy());
        LongSupplier antes = Ajustes.hora;
        Ajustes.hora = () -> antes.getAsLong() + 24 * 3_600_000L;
        scrollear(600);
        assertEquals(1, new Ajustes(s).avisosHoy());
        assertEquals(null, s.aviso.puzzle);
        pasar(30);
        assertTrue(s.aviso.seguir.isEnabled());
    }

    @Test public void cerrarYVolverEsElMismoAvisoPeroTrasDescansarEsOtro() {
        scrollear(600);
        for (int i = 0; i < 3; i++) {
            s.aviso.cerrar.performClick();
            s.paquete = "com.instagram.android";
            scrollear(0);
            assertTrue(s.aviso.visible());
            assertEquals(1, new Ajustes(s).avisosHoy());
        }
        s.aviso.cerrar.performClick();
        pasar(300);
        s.paquete = "com.instagram.android";
        scrollear(600);
        assertTrue(s.aviso.visible());
        assertEquals(2, new Ajustes(s).avisosHoy());
    }

    /** También las que tenían minutos de una versión anterior. */
    @Test public void unaRedPidePuzzleSoloAlEntrarYElAvisoPorScrollearSigue() {
        s.reels = false;
        new Ajustes(s).guardarApp(s.paquete, new AppElegida());
        assertTrue(new Ajustes(s).appsConLimite().isEmpty());
        evento();
        s.barrera.puzzle.resuelto();
        pasar(3 * 3600);
        assertFalse(s.barrera.visible());
        scrollear(600);
        assertTrue(s.aviso.visible());
        pasar(30);
        s.aviso.seguir.performClick();

        s.paquete = "launcher";
        pasar(4 * 60);
        s.paquete = "com.instagram.android";
        evento();
        assertFalse(s.barrera.visible());
        s.paquete = "launcher";
        pasar(6 * 60);
        s.paquete = "com.instagram.android";
        evento();
        assertTrue(s.barrera.visible());
    }

    @Test public void cerrarVaAlInicioYSiVuelveEnseguidaAvisaDeNuevo() {
        scrollear(600);
        s.aviso.cerrar.performClick();
        assertFalse(s.aviso.visible());
        assertEquals(List.of(INICIO), s.acciones);
        s.paquete = "com.instagram.android";
        scrollear(0);
        assertTrue(s.aviso.visible());
    }

    @Test public void elAvisoDesapareceSiSaleDeLaApp() {
        scrollear(600);
        s.paquete = "launcher";
        pasar(1);
        assertFalse(s.aviso.visible());
    }

    @Test public void unDescansoReiniciaLaCuentaYSePuedeDesactivar() {
        scrollear(500);
        pasar(300);
        scrollear(500);
        assertFalse(s.aviso.visible());
        new Ajustes(s).setPausa(false);
        scrollear(1200);
        assertFalse(s.aviso.visible());
    }

    @Test public void tapaLosReelsDelFeedSoloSiSeActiva() {
        s.reels = false;
        s.enElFeed = "Reel de fulana, 120 Me gusta";
        evento();
        assertFalse(s.tapador.visible());

        new Ajustes(s).setTapaFeed(true);
        evento();
        assertEquals(List.of(s.lugar), s.tapador.capa.zonas);
        assertEquals(List.of(), s.acciones);

        // Sigue al reel cuando se mueve, sin pisar la barra de abajo.
        s.lugar = new Rect(0, 1500, 1080, 2800);
        pasar(1);
        assertEquals(List.of(new Rect(0, 1500, 1080, 2250)), s.tapador.capa.zonas);

        s.enElFeed = "Foto de fulana, 120 Me gusta";
        pasar(1);
        assertFalse(s.tapador.visible());
    }

    @Test public void loTapadoSeVaAlSalirDeLaApp() {
        s.reels = false;
        s.enElFeed = "Reel by someone";
        new Ajustes(s).setTapaFeed(true);
        evento();
        assertTrue(s.tapador.visible());
        s.paquete = "launcher";
        pasar(1);
        assertFalse(s.tapador.visible());
    }

    @Test public void notificaMientrasEstaActivo() {
        NotificationManager nm = s.getSystemService(NotificationManager.class);
        Notification n = shadowOf(nm).getNotification(Notificacion.ID);
        assertEquals("Bloqueo activo", n.extras.getString(Notification.EXTRA_TITLE));
        s.onDestroy();
        assertEquals(0, shadowOf(nm).size());
    }

    private String titulo() {
        return shadowOf(s.getSystemService(NotificationManager.class))
                .getNotification(Notificacion.ID).extras.getString(Notification.EXTRA_TITLE);
    }

    @Test public void apagadoPorUnRatoVuelveSoloYBloqueaLoQueEsteEnPantalla() {
        new Ajustes(s).apagarPor(5);
        evento();
        assertEquals("Bloqueo desactivado", titulo());
        pasar(280);
        assertEquals(List.of(), s.acciones);
        // Sin ningún evento nuevo de la app.
        pasar(20);
        assertEquals("Bloqueo activo", titulo());
        assertEquals(List.of(ATRAS), s.acciones);
    }

    @Test public void sePuedeReactivarAntes() {
        new Ajustes(s).apagarPor(60);
        evento();
        new Ajustes(s).reactivar();
        pasar(1);
        assertEquals("Bloqueo activo", titulo());
        assertEquals(List.of(ATRAS), s.acciones);
    }

    private static final String JUEGO = "com.ejemplo.juego";

    private void elegirJuego(AppElegida a) {
        s.paquete = JUEGO;
        s.reels = false;
        new Ajustes(s).guardarApp(JUEGO, a);
        evento();
    }

    @Test public void unaAppElegidaPidePuzzleYDespuesCuentaElTiempo() {
        AppElegida a = new AppElegida();
        a.minutos = 5;
        a.alFinal = AppElegida.AlFinal.ESPERA;
        a.minutosEspera = 5;
        elegirJuego(a);
        assertEquals(Control.Paso.PUZZLE, s.barrera.paso);
        assertTrue(s.barrera.visible());

        s.barrera.puzzle.resuelto();
        assertFalse(s.barrera.visible());
        pasar(280);
        assertFalse(s.barrera.visible());
        pasar(40);
        assertTrue(s.barrera.visible());
        assertEquals(Control.Paso.ESPERA, s.barrera.paso);

        // Cumplida la espera, vuelve a pedir el puzzle.
        pasar(310);
        assertEquals(Control.Paso.PUZZLE, s.barrera.paso);
        assertEquals(List.of(), s.acciones);
    }

    /** Un juego casi no manda eventos: si se pierde de vista un momento, no hay que dejar de contar. */
    @Test public void perderDeVistaLaAppNoPideOtroPuzzleAntesDeTiempo() {
        AppElegida a = new AppElegida();
        a.minutos = 10;
        elegirJuego(a);
        s.barrera.puzzle.resuelto();
        pasar(60);
        s.ciego = true;
        pasar(3);
        s.ciego = false;
        pasar(240);
        evento();
        assertFalse(s.barrera.visible());
        // Y el tiempo se siguió contando: a los 10 minutos sí la frena.
        pasar(270);
        assertFalse(s.barrera.visible());
        pasar(30);
        assertTrue(s.barrera.visible());
    }

    @Test public void volverAlJuegoSinEventosSigueContando() {
        AppElegida a = new AppElegida();
        a.minutos = 5;
        elegirJuego(a);
        s.barrera.puzzle.resuelto();
        pasar(60);
        s.paquete = "launcher";
        pasar(60);
        s.paquete = JUEGO;
        pasar(230);
        assertFalse(s.barrera.visible());
        pasar(20);
        assertTrue(s.barrera.visible());
    }

    @Test public void unJuegoQueNuncaInformaSuContenidoSigueContando() {
        AppElegida a = new AppElegida();
        elegirJuego(a);
        s.barrera.puzzle.resuelto();
        pasar(30);
        s.ciego = true;
        pasar(14 * 60);
        assertFalse(s.barrera.visible());
        pasar(40);
        assertTrue(s.barrera.visible());
        ArrayList<View> titulo = new ArrayList<>();
        s.barrera.vista.findViewsWithText(titulo, "Se terminó", View.FIND_VIEWS_WITH_TEXT);
        assertEquals(1, titulo.size());
    }

    @Test public void salirMediaHoraSiPideOtroPuzzle() {
        elegirJuego(new AppElegida());
        s.barrera.puzzle.resuelto();
        pasar(30);
        s.paquete = "launcher";
        pasar(20 * 60);
        s.paquete = JUEGO;
        pasar(5);
        assertFalse(s.barrera.visible());
        s.paquete = "launcher";
        pasar(31 * 60);
        s.paquete = JUEGO;
        evento();
        assertTrue(s.barrera.visible());
    }

    @Test public void cerrarLaBarreraVaAlInicioYSalirLaSaca() {
        elegirJuego(new AppElegida());
        s.barrera.cerrar.performClick();
        pasar(5);
        assertEquals(List.of(INICIO), s.acciones);
        assertFalse(s.barrera.visible());

        s.paquete = JUEGO;
        evento();
        assertTrue(s.barrera.visible());
        s.paquete = "launcher";
        pasar(2);
        assertFalse(s.barrera.visible());
    }

    @Test public void apagadoNoPidePuzzleYLasNoElegidasPasan() {
        new Ajustes(s).apagarPor(5);
        elegirJuego(new AppElegida());
        assertFalse(s.barrera.visible());
        new Ajustes(s).reactivar();
        pasar(1);
        assertTrue(s.barrera.visible());
        new Ajustes(s).quitarApp(JUEGO);
        s.barrera.ocultar();
        evento();
        assertFalse(s.barrera.visible());
    }

    @Test public void arrancaBienAunqueEsteApagadoPorUnRato() {
        new Ajustes(s).apagarPor(5);
        Falso otro = org.robolectric.Robolectric.setupService(Falso.class);
        otro.onServiceConnected();
        assertFalse(otro.aviso.visible());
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

    @Test public void tiktokConPuzzleDejaEntrarAlResolverloYSinReglasVuelveABloquearse() {
        s.paquete = "com.zhiliaoapp.musically";
        new Ajustes(s).guardarApp(s.paquete, new AppElegida());
        evento();
        assertTrue(s.barrera.visible());
        s.barrera.puzzle.resuelto();
        evento();
        assertFalse(s.barrera.visible());
        assertEquals(List.of(), s.acciones);
        new Ajustes(s).quitarApp(s.paquete);
        evento();
        assertEquals(List.of(INICIO), s.acciones);
    }

    @Test public void instagramConPuzzleIgualBloqueaLosReels() {
        s.reels = false;
        new Ajustes(s).guardarApp(s.paquete, new AppElegida());
        evento();
        assertTrue(s.barrera.visible());
        s.barrera.puzzle.resuelto();
        s.reels = true;
        evento();
        assertFalse(s.barrera.visible());
        assertEquals(List.of(ATRAS), s.acciones);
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
