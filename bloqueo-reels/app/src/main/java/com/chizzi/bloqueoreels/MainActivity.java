package com.chizzi.bloqueoreels;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    static final int INICIO = 0, LIMITES = 1, REDES = 2, AYUDA = 3;
    private static final String[] PESTANIAS = {"Inicio", "Límites", "Redes", "Ayuda"};
    private static final int[] ICONOS = {R.drawable.ic_inicio, R.drawable.ic_reloj,
            R.drawable.ic_video, R.drawable.ic_ayuda};

    private static final int[] MINUTOS = {1, 5, 10, 15, 20, 30, 45, 60};
    private static final int[] APAGADO = {5, 15, 30, Ajustes.MAX_MINUTOS_APAGADO};

    private Ajustes ajustes;
    private final View[] paginas = new View[PESTANIAS.length];
    private final TextView[] pestanias = new TextView[PESTANIAS.length];
    private int pestania;
    private TextView explicacion;
    private LinearLayout resumen;
    private LinearLayout redes;
    private TextView avisos;
    private Anillo anillo;
    private TextView estado;
    private View activacion;
    private View opcionesMinutos;
    private Fichas fichas;
    private Switch diagnosticoSwitch;
    private LinearLayout elegidas;
    private Button compartir;
    private View tarjetaApagar;
    private Button apagar;
    private View opcionesApagado;
    private boolean eligiendoApagado;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable reloj = this::actualizar;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ajustes = new Ajustes(this);

        FrameLayout contenido = new FrameLayout(this);
        View[] cuerpos = {paginaInicio(), paginaLimites(), paginaRedes(), paginaAyuda()};
        LinearLayout abajo = new LinearLayout(this);
        abajo.setBackgroundColor(Estilo.TARJETA);
        for (int i = 0; i < cuerpos.length; i++) {
            paginas[i] = Estilo.desplazable(this, cuerpos[i]);
            contenido.addView(paginas[i]);
            abajo.addView(botonPestania(i), new LinearLayout.LayoutParams(
                    0, Estilo.dp(this, 64), 1));
        }

        LinearLayout raiz = Estilo.columna(this);
        raiz.setFitsSystemWindows(true);
        raiz.addView(contenido, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        raiz.addView(abajo);
        setContentView(raiz);
        irA(b == null ? INICIO : b.getInt("pestania"));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 0);
        }
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permisos, resultados);
        if (servicioActivo()) Notificacion.mostrar(this, ajustes);
    }

    private TextView botonPestania(int i) {
        TextView t = Estilo.titulo(this, PESTANIAS[i], 12);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, Estilo.dp(this, 9), 0, 0);
        t.setAccessibilityDelegate(new View.AccessibilityDelegate() {
            @Override
            public void onInitializeAccessibilityNodeInfo(View v, AccessibilityNodeInfo n) {
                super.onInitializeAccessibilityNodeInfo(v, n);
                n.setClassName("android.widget.TabWidget");
            }
        });
        t.setOnClickListener(v -> irA(i));
        pestanias[i] = t;
        return t;
    }

    void irA(int cual) {
        pestania = cual;
        for (int i = 0; i < paginas.length; i++) {
            boolean elegida = i == cual;
            paginas[i].setVisibility(elegida ? View.VISIBLE : View.GONE);
            int color = elegida ? Estilo.LIMA : Estilo.TENUE;
            pestanias[i].setTextColor(color);
            pestanias[i].setSelected(elegida);
            pestanias[i].setCompoundDrawablesRelative(
                    null, Estilo.icono(this, ICONOS[i], color, 24), null, null);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putInt("pestania", pestania);
    }

    @Override
    public void onBackPressed() {
        if (pestania != INICIO) irA(INICIO);
        else super.onBackPressed();
    }

    /** @param ayuda qué se hace en esta página; null si no hace falta. */
    private LinearLayout pagina(String titulo, String ayuda) {
        LinearLayout p = Estilo.columna(this);
        int m = Estilo.dp(this, 20);
        p.setPadding(m, m, m, m);
        if (titulo != null) p.addView(Estilo.titulo(this, titulo, 26));
        if (ayuda != null) {
            p.addView(Estilo.texto(this, ayuda, 15, Estilo.TENUE), Estilo.ancho(this, 6));
        }
        return p;
    }

    private View paginaInicio() {
        LinearLayout p = pagina(null, null);
        p.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView marca = Estilo.titulo(this, getString(R.string.app_name), 24);
        marca.setGravity(Gravity.CENTER);
        p.addView(marca, Estilo.ancho(this, 0));
        anillo = new Anillo(this);
        int lado = Estilo.dp(this, 230);
        p.addView(anillo, new LinearLayout.LayoutParams(lado, lado));
        estado = Estilo.titulo(this, "", 15);
        int m = Estilo.dp(this, 18);
        estado.setPadding(m, m / 2, m, m / 2);
        p.addView(estado, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        explicacion = Estilo.texto(this, "", 15, Estilo.TENUE);
        explicacion.setGravity(Gravity.CENTER);
        p.addView(explicacion, Estilo.ancho(this, 12));

        activacion = tarjetaActivacion();
        p.addView(activacion, Estilo.ancho(this, 20));
        tarjetaApagar = seccionApagar();
        p.addView(tarjetaApagar, Estilo.ancho(this, 20));
        resumen = Estilo.columna(this);
        p.addView(resumen, Estilo.ancho(this, 8));
        return p;
    }

    private void resumir() {
        resumen.removeAllViews();
        int limites = ajustes.appsConLimite().size();
        resumen.addView(atajo(R.drawable.ic_reloj, Estilo.CIAN, "Apps con límite",
                limites == 0 ? "Todavía ninguna. Tocá para agregar un juego u otra app"
                        : limites == 1 ? "1 app con minutos contados"
                        : limites + " apps con minutos contados", LIMITES), Estilo.ancho(this, 12));
        int reels = 0;
        for (Reglas.App app : Reglas.APPS) if (ajustes.bloquea(app)) reels++;
        resumen.addView(atajo(R.drawable.ic_video, Estilo.LIMA, "Redes sociales",
                "Reels bloqueados en " + reels + " de " + Reglas.APPS.size() + " apps", REDES),
                Estilo.ancho(this, 12));
        resumen.addView(atajo(R.drawable.ic_scroll, Estilo.AMBAR, "Aviso por scrollear mucho",
                ajustes.pausa() ? "Cada " + ajustes.minutosPausa() + " min de scroll"
                        : "Apagado", REDES), Estilo.ancho(this, 12));
    }

    private View atajo(int icono, int color, String titulo, String detalle, int destino) {
        LinearLayout f = Estilo.encabezado(this, icono, color, titulo, detalle);
        int m = Estilo.dp(this, 16);
        f.setPadding(m, m, m, m);
        Estilo.fondoTocable(f);
        ImageView ir = new ImageView(this);
        ir.setImageDrawable(Estilo.icono(this, R.drawable.ic_ir, Estilo.TENUE, 24));
        f.addView(ir, new LinearLayout.LayoutParams(Estilo.dp(this, 24), Estilo.dp(this, 24)));
        f.setOnClickListener(v -> irA(destino));
        return f;
    }

    private View seccionApagar() {
        LinearLayout t = Estilo.columna(this);
        apagar = Estilo.boton(this, "", false, v -> {
            if (ajustes.diagnostico()) diagnosticoSwitch.setChecked(false);
            else if (ajustes.restaApagado() > 0) ajustes.reactivar();
            else eligiendoApagado = !eligiendoApagado;
            actualizar();
        });
        t.addView(apagar, Estilo.ancho(this, 0));

        LinearLayout opciones = Estilo.tarjeta(this);
        opciones.addView(Estilo.titulo(this, "¿Por cuánto tiempo?", 18));
        opciones.addView(Estilo.texto(this, "Elegí los minutos y resolvé un puzzle para "
                + "confirmar. Después se activa solo.", 14, Estilo.TENUE), Estilo.ancho(this, 4));
        opciones.addView(new Fichas(this, APAGADO, minutos -> {
            Candado.pedir(this, "¿Seguro que querés desactivar el bloqueo por " + minutos
                    + " minutos?", () -> {
                ajustes.apagarPor(minutos);
                eligiendoApagado = false;
                actualizar();
            });
        }), Estilo.ancho(this, 8));
        opcionesApagado = opciones;
        t.addView(opciones, Estilo.ancho(this, 10));
        return t;
    }

    private View tarjetaActivacion() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.encabezado(this, R.drawable.ic_accesibilidad, Estilo.CORAL,
                "Falta un permiso", "Basta necesita Accesibilidad para ver qué app está abierta"));
        t.addView(Estilo.paso(this, 1, "Tocá “Abrir Accesibilidad”."), Estilo.ancho(this, 18));
        t.addView(Estilo.paso(this, 2, "Buscá “Basta”. En Samsung está dentro de "
                + "“Apps instaladas”."), Estilo.ancho(this, 12));
        t.addView(Estilo.paso(this, 3, "Prendé el interruptor y aceptá."),
                Estilo.ancho(this, 12));
        t.addView(Estilo.boton(this, R.drawable.ic_accesibilidad, "Abrir Accesibilidad", true,
                v -> startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))),
                Estilo.ancho(this, 18));
        t.addView(Estilo.titulo(this, "¿Dice “Configuración restringida”?", 16),
                Estilo.ancho(this, 22));
        t.addView(Estilo.texto(this, "Abrí la info de la app, tocá los tres puntitos de arriba "
                + "a la derecha y elegí “Permitir configuración restringida”. Después volvé "
                + "al paso 1.", 14, Estilo.TENUE), Estilo.ancho(this, 4));
        t.addView(Estilo.boton(this, R.drawable.ic_info, "Info de la app", false,
                v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)))),
                Estilo.ancho(this, 12));
        return t;
    }

    private View paginaLimites() {
        LinearLayout p = pagina("Apps con límite", "Para juegos u otras apps que te saquen "
                + "tiempo. Tocá una para cambiar sus reglas.");
        elegidas = Estilo.columna(this);
        p.addView(elegidas, Estilo.ancho(this, 8));
        p.addView(Estilo.boton(this, R.drawable.ic_agregar, "Agregar una app", true,
                v -> startActivity(new Intent(this, ElegirAppActivity.class))),
                Estilo.ancho(this, 16));
        return p;
    }

    private void listarElegidas() {
        elegidas.removeAllViews();
        if (ajustes.appsConLimite().isEmpty()) {
            LinearLayout t = Estilo.tarjeta(this);
            t.addView(Estilo.titulo(this, "Cómo funciona", 18));
            t.addView(Estilo.paso(this, 1, "Elegís una app de tu celular."),
                    Estilo.ancho(this, 14));
            t.addView(Estilo.paso(this, 2, "Para entrar te pide un puzzle y te da los minutos "
                    + "que vos decidas."), Estilo.ancho(this, 12));
            t.addView(Estilo.paso(this, 3, "Cuando se terminan: otro puzzle, un descanso o "
                    + "hasta mañana."), Estilo.ancho(this, 12));
            elegidas.addView(t, Estilo.ancho(this, 8));
        }
        ajustes.appsConLimite().forEach((paquete, app) -> {
            Control.Estado e = new Control(this, paquete).estado(app, Ajustes.hora.getAsLong());
            LinearLayout t = Estilo.columna(this);
            int m = Estilo.dp(this, 16);
            t.setPadding(m, m / 2, m, m);
            Estilo.fondoTocable(t);
            LinearLayout fila = Estilo.filaApp(this);
            fila.setPadding(0, 0, 0, 0);
            Estilo.llenarFilaApp(fila, paquete,
                    ElegirAppActivity.nombreDe(getPackageManager(), paquete), e.texto);
            ImageView ir = new ImageView(this);
            ir.setImageDrawable(Estilo.icono(this, R.drawable.ic_ir, Estilo.TENUE, 24));
            fila.addView(ir, new LinearLayout.LayoutParams(
                    Estilo.dp(this, 24), Estilo.dp(this, 24)));
            t.addView(fila);
            ProgressBar medidor = Estilo.medidor(this);
            medidor.setProgress(Math.round(e.resta * 1000));
            t.addView(medidor, new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, Estilo.dp(this, 6)));
            TextView reglas = Estilo.texto(this, app.resumen(), 13, Estilo.TENUE);
            t.addView(reglas, Estilo.ancho(this, 10));
            t.setOnClickListener(v -> startActivity(ConfigAppActivity.abrir(this, paquete)));
            elegidas.addView(t, Estilo.ancho(this, 12));
        });
    }

    private View paginaRedes() {
        LinearLayout p = pagina("Redes sociales",
                "Bloqueá los reels, pedí un puzzle para entrar, o las dos cosas.");
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.encabezado(this, R.drawable.ic_video, Estilo.LIMA,
                "Bloquear reels", "Te saca de los reels y te deja usar el resto"));
        for (Reglas.App app : Reglas.APPS) {
            t.addView(Estilo.conIcono(Candado.interruptor(this, app.nombre, app.detalle,
                    ajustes.bloquea(app), false,
                    "¿Seguro que querés dejar de bloquear " + app.nombre + "?",
                    valor -> {
                        ajustes.setBloquea(app, valor);
                        listarRedes();
                        actualizar();
                    }), iconoDe(app), 34), Estilo.ancho(this, 6));
        }
        p.addView(t, Estilo.ancho(this, 18));

        redes = Estilo.tarjeta(this);
        p.addView(redes, Estilo.ancho(this, 14));

        t = Estilo.tarjeta(this);
        t.addView(Estilo.conIcono(Candado.interruptor(this, "Tapar los reels del feed",
                "Los cubre cuando aparecen entre las publicaciones de Instagram, Facebook y "
                + "YouTube", ajustes.tapaFeed(), false, "¿Seguro que querés ver los reels del feed?",
                ajustes::setTapaFeed),
                Estilo.icono(this, R.drawable.ic_video, Estilo.LIMA, 26), 26),
                Estilo.ancho(this, 0));
        p.addView(t, Estilo.ancho(this, 14));
        p.addView(tarjetaPausa(), Estilo.ancho(this, 14));
        return p;
    }

    /** Puzzle para entrar a cada red instalada. */
    private void listarRedes() {
        redes.removeAllViews();
        redes.addView(Estilo.encabezado(this, R.drawable.ic_puzzle, Estilo.CIAN,
                "Puzzle para entrar", "Uno distinto cada vez que abrís la red"));
        boolean hayRedes = false, hayCompletas = false;
        for (Reglas.App red : Reglas.APPS) {
            String paquete = instalada(red);
            if (paquete == null) continue;
            hayRedes = true;
            hayCompletas |= red.completa;
            boolean puesto = ajustes.apps().containsKey(paquete);
            // En una app bloqueada entera, el puzzle afloja; en las demás, afloja sacarlo.
            boolean total = red.completa && ajustes.bloquea(red);
            redes.addView(Estilo.conIcono(Candado.interruptor(this, red.nombre,
                    puesto ? "Te pide un puzzle al entrar" : total ? "Ahora está bloqueada entera"
                            : "Ahora entrás directo",
                    puesto, total, total
                            ? "¿Seguro que querés poder entrar a " + red.nombre + "?"
                            : "¿Seguro que querés entrar a " + red.nombre + " sin puzzle?",
                    valor -> {
                        if (valor) {
                            ajustes.guardarApp(paquete, AppElegida.soloPuzzle());
                        } else {
                            ajustes.quitarApp(paquete);
                        }
                        // Después: este interruptor todavía está en uso.
                        handler.post(() -> {
                            listarRedes();
                            actualizar();
                        });
                    }), iconoDe(red), 34), Estilo.ancho(this, 6));
        }
        redes.addView(Estilo.texto(this, "Si salís y volvés antes de 5 minutos, no te lo pide "
                + "de nuevo." + (hayCompletas ? " En TikTok y Kwai reemplaza al bloqueo total."
                : ""), 13, Estilo.TENUE), Estilo.ancho(this, 10));
        redes.setVisibility(hayRedes ? View.VISIBLE : View.GONE);
    }

    /** Su paquete en este celular; null si no está. */
    private String instalada(Reglas.App app) {
        for (String paquete : app.paquetes) {
            try {
                getPackageManager().getApplicationInfo(paquete, 0);
                return paquete;
            } catch (PackageManager.NameNotFoundException e) {
                // Se prueba con el siguiente.
            }
        }
        return null;
    }

    /** El de la app si está instalada. */
    private Drawable iconoDe(Reglas.App app) {
        String paquete = instalada(app);
        Drawable d = null;
        try {
            if (paquete != null) d = getPackageManager().getApplicationIcon(paquete);
        } catch (PackageManager.NameNotFoundException e) {
            // Se desinstaló recién.
        }
        return d != null ? d : Estilo.icono(this, R.drawable.ic_video, Estilo.TENUE, 34);
    }

    private View tarjetaPausa() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.conIcono(Candado.interruptor(this, "Aviso por scrollear mucho",
                "Cada vez cuesta más seguir",
                ajustes.pausa(), false, "¿Seguro que querés scrollear sin aviso?",
                valor -> {
                    ajustes.setPausa(valor);
                    actualizar();
                }), Estilo.icono(this, R.drawable.ic_scroll, Estilo.AMBAR, 26), 26),
                Estilo.ancho(this, 0));

        LinearLayout opciones = Estilo.columna(this);
        opciones.addView(Estilo.paso(this, 1, "Primer aviso del día: esperás 30 segundos."),
                Estilo.ancho(this, 10));
        opciones.addView(Estilo.paso(this, 2, "Segundo: esperás 1 minuto."),
                Estilo.ancho(this, 10));
        opciones.addView(Estilo.paso(this, 3, "Del tercero en adelante: resolvés un puzzle."),
                Estilo.ancho(this, 10));
        avisos = Estilo.texto(this, "", 14, Estilo.AMBAR);
        opciones.addView(avisos, Estilo.ancho(this, 12));
        opciones.addView(Estilo.texto(this, "Avisarme después de scrollear:", 14, Estilo.TENUE),
                Estilo.ancho(this, 10));
        fichas = new Fichas(this, MINUTOS, valor -> {
            ajustes.setMinutosPausa(valor);
            actualizar();
        });
        opciones.addView(fichas);
        opciones.addView(Estilo.texto(this, "La cuenta vuelve a cero si pasás 5 minutos sin "
                + "scrollear.", 13, Estilo.TENUE), Estilo.ancho(this, 10));
        opcionesMinutos = opciones;
        t.addView(opciones);
        return t;
    }

    private View paginaAyuda() {
        LinearLayout p = pagina("Ayuda", null);
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.encabezado(this, R.drawable.ic_puzzle, Estilo.CIAN,
                "¿Cuándo me pide un puzzle?", null));
        t.addView(Estilo.texto(this, "• Al entrar a una app con límite. Vale hasta que gastes tus "
                + "minutos, aunque salgas y vuelvas. Si pasás más de 30 minutos sin usarla, "
                + "empieza de nuevo.\n"
                + "• Al entrar a una red, si lo activaste en Redes.\n"
                + "• Desde el tercer aviso por scrollear del día.\n"
                + "• Al desactivar cualquier bloqueo. Volver a activarlo es libre.",
                15, Estilo.TENUE), Estilo.ancho(this, 12));
        p.addView(t, Estilo.ancho(this, 16));

        t = Estilo.tarjeta(this);
        t.addView(Estilo.encabezado(this, R.drawable.ic_reloj, Estilo.LIMA,
                "¿Deja de funcionar solo?", null));
        t.addView(Estilo.texto(this, "El celular puede cerrarlo para ahorrar batería. Abrí la "
                + "info de la app, entrá en Batería y elegí “Sin restricciones”.",
                15, Estilo.TENUE), Estilo.ancho(this, 12));
        t.addView(Estilo.boton(this, R.drawable.ic_info, "Info de la app", false,
                v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)))),
                Estilo.ancho(this, 14));
        p.addView(t, Estilo.ancho(this, 14));
        p.addView(tarjetaDiagnostico(), Estilo.ancho(this, 14));
        return p;
    }

    private View tarjetaDiagnostico() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.encabezado(this, R.drawable.ic_video, Estilo.AMBAR,
                "¿Un reel no se bloquea?", null));
        t.addView(Estilo.paso(this, 1, "Activá el modo diagnóstico."), Estilo.ancho(this, 16));
        t.addView(Estilo.paso(this, 2, "Abrí el reel que no se bloquea y esperá unos segundos."),
                Estilo.ancho(this, 12));
        t.addView(Estilo.paso(this, 3, "Volvé acá y compartí la última pantalla."),
                Estilo.ancho(this, 12));
        diagnosticoSwitch = Candado.interruptor(this, "Modo diagnóstico",
                "Mientras está activo no se bloquea nada",
                ajustes.diagnostico(), true, "El diagnóstico apaga el bloqueo. ¿Seguro?",
                valor -> {
                    ajustes.setDiagnostico(valor);
                    actualizar();
                });
        t.addView(diagnosticoSwitch, Estilo.ancho(this, 12));
        compartir = Estilo.boton(this, R.drawable.ic_compartir, "Compartir última pantalla",
                true, v -> compartirDiagnostico());
        t.addView(compartir, Estilo.ancho(this, 10));
        t.addView(Estilo.texto(this, "Incluye fragmentos de la descripción de los videos, como "
                + "el nombre de la cuenta.", 13, Estilo.TENUE), Estilo.ancho(this, 10));
        return t;
    }

    @Override
    protected void onResume() {
        super.onResume();
        listarElegidas();
        listarRedes();
        actualizar();
    }

    @Override
    protected void onPause() {
        super.onPause();
        handler.removeCallbacks(reloj);
    }

    private void actualizar() {
        handler.removeCallbacks(reloj);
        boolean activo = servicioActivo();
        boolean diagnostico = ajustes.diagnostico();
        long resta = ajustes.restaApagado();
        boolean apagado = activo && resta > 0;
        if (apagado) handler.postDelayed(reloj, (resta - 1) % 1000 + 1);
        int color = !activo ? Estilo.CORAL : diagnostico || apagado ? Estilo.AMBAR : Estilo.LIMA;

        int hoy = ajustes.bloqueosHoy();
        anillo.textos(String.valueOf(hoy), hoy == 1 ? "bloqueo hoy" : "bloqueos hoy");
        anillo.colores(!activo || diagnostico || apagado ? color : Estilo.CIAN,
                !activo ? Estilo.AMBAR : color);
        anillo.girar(activo && !apagado);
        estado.setText(!activo ? "Desactivado"
                : diagnostico ? "En diagnóstico, no bloquea"
                : apagado ? "Desactivado, vuelve en " + DateUtils.formatElapsedTime(
                        (resta + 999) / 1000)
                : "Protección activa");
        Estilo.pintar(estado, Estilo.TARJETA, color, color, 24);
        tarjetaApagar.setVisibility(activo ? View.VISIBLE : View.GONE);
        explicacion.setText(!activo ? "Todavía no puede bloquear nada. Seguí estos pasos:"
                : diagnostico ? "Cuando termines, salí del diagnóstico para volver a bloquear."
                : apagado ? "No se bloquea nada hasta que termine la cuenta."
                : "Todo listo, no tenés que hacer nada más.");
        boolean volver = diagnostico || apagado;
        Estilo.pintar(apagar, volver ? Estilo.LIMA : Estilo.TARJETA,
                volver ? Estilo.LIMA : Estilo.BORDE, volver ? Estilo.FONDO : Estilo.TEXTO, 18);
        Estilo.rotular(apagar, volver ? R.drawable.ic_activar
                        : eligiendoApagado ? R.drawable.ic_cerrar : R.drawable.ic_pausa,
                diagnostico ? "Salir del diagnóstico" : apagado ? "Activar ahora"
                        : eligiendoApagado ? "Cancelar" : "Desactivar el bloqueo");
        opcionesApagado.setVisibility(!apagado && !diagnostico && eligiendoApagado
                ? View.VISIBLE : View.GONE);
        resumen.setVisibility(activo ? View.VISIBLE : View.GONE);
        resumir();
        activacion.setVisibility(activo ? View.GONE : View.VISIBLE);

        fichas.marcar(ajustes.minutosPausa());
        int n = ajustes.avisosHoy();
        avisos.setText((n == 0 ? "Hoy todavía no hubo avisos." : n == 1 ? "Hoy hubo 1 aviso."
                : "Hoy hubo " + n + " avisos.") + " Mañana empieza de cero.");
        opcionesMinutos.setVisibility(ajustes.pausa() ? View.VISIBLE : View.GONE);
        compartir.setVisibility(diagnostico ? View.VISIBLE : View.GONE);
    }

    private boolean servicioActivo() {
        String activos = Settings.Secure.getString(getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (activos == null) return false;
        ComponentName propio = new ComponentName(this, BloqueoService.class);
        for (String s : activos.split(":")) {
            if (propio.equals(ComponentName.unflattenFromString(s))) return true;
        }
        return false;
    }

    private void compartirDiagnostico() {
        String pantalla = Ajustes.ultimaPantalla;
        if (pantalla == null) {
            Toast.makeText(this, "Todavía no hay ninguna pantalla registrada",
                    Toast.LENGTH_LONG).show();
            return;
        }
        startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                .setType("text/plain").putExtra(Intent.EXTRA_TEXT, pantalla), null));
    }
}
