package com.chizzi.bloqueoreels;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.SpannableString;
import android.text.format.DateUtils;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final int[] MINUTOS = {1, 5, 10, 15, 20, 30, 45, 60};
    private static final int[] APAGADO = {5, 15, 30, Ajustes.MAX_MINUTOS_APAGADO};
    private static final int POR_FILA = 4;

    private Ajustes ajustes;
    private Anillo anillo;
    private TextView estado;
    private View activacion;
    private View opcionesMinutos;
    private final TextView[] fichas = new TextView[MINUTOS.length];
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

        LinearLayout raiz = Estilo.columna(this);
        raiz.setGravity(Gravity.CENTER_HORIZONTAL);
        int m = Estilo.dp(this, 20);
        raiz.setPadding(m, m, m, m * 2);

        TextView marca = Estilo.titulo(this, getString(R.string.app_name), 24);
        marca.setGravity(Gravity.CENTER);
        raiz.addView(marca, Estilo.ancho(this, 0));
        anillo = new Anillo(this);
        int lado = Estilo.dp(this, 270);
        raiz.addView(anillo, new LinearLayout.LayoutParams(lado, lado));
        estado = Estilo.titulo(this, "", 15);
        estado.setPadding(m, m / 2, m, m / 2);
        raiz.addView(estado, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        activacion = tarjetaActivacion();
        raiz.addView(activacion, Estilo.ancho(this, 24));
        tarjetaApagar = seccionApagar();
        raiz.addView(tarjetaApagar, Estilo.ancho(this, 16));
        raiz.addView(tarjetaApps(), Estilo.ancho(this, 24));
        raiz.addView(tarjetaPausa(), Estilo.ancho(this, 16));
        raiz.addView(tarjetaDiagnostico(), Estilo.ancho(this, 16));

        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.addView(raiz);
        setContentView(scroll);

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

    private View seccionApagar() {
        LinearLayout t = Estilo.columna(this);
        apagar = Estilo.boton(this, "", false, v -> {
            if (ajustes.restaApagado() > 0) ajustes.reactivar();
            else eligiendoApagado = !eligiendoApagado;
            actualizar();
        });
        t.addView(apagar, Estilo.ancho(this, 0));

        LinearLayout opciones = Estilo.tarjeta(this);
        opciones.addView(Estilo.texto(this, "¿Por cuántos minutos? Después se activa solo.",
                15, Estilo.TENUE));
        LinearLayout fila = new LinearLayout(this);
        opciones.addView(fila, Estilo.ancho(this, 12));
        for (int minutos : APAGADO) {
            agregarFicha(fila, minutos, () -> {
                ajustes.apagarPor(minutos);
                eligiendoApagado = false;
                actualizar();
            });
        }
        opcionesApagado = opciones;
        t.addView(opciones, Estilo.ancho(this, 10));
        return t;
    }

    private Button agregarFicha(LinearLayout fila, int minutos, Runnable accion) {
        Button f = Estilo.boton(this, String.valueOf(minutos), false, v -> accion.run());
        f.setContentDescription(minutos + " minutos");
        f.setMinHeight(Estilo.dp(this, 48));
        f.setMinimumWidth(0);
        Estilo.pintar(f, Estilo.FONDO, Estilo.BORDE, Estilo.TEXTO, 16);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        if (fila.getChildCount() > 0) p.leftMargin = Estilo.dp(this, 8);
        fila.addView(f, p);
        return f;
    }

    private View tarjetaActivacion() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Falta activarlo", 20));
        t.addView(Estilo.texto(this, "1. Abrí Accesibilidad, entrá a “Chau Reels” (puede estar en "
                + "“Apps instaladas” o “Apps descargadas”) y activalo.\n"
                + "2. Si dice “Configuración restringida”, volvé acá, tocá “Info de la app”, "
                + "después los tres puntitos de arriba a la derecha y “Permitir configuración "
                + "restringida”. Después repetí el paso 1.", 15, Estilo.TENUE),
                Estilo.ancho(this, 8));
        t.addView(Estilo.boton(this, "Abrir Accesibilidad", true,
                v -> startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))),
                Estilo.ancho(this, 18));
        t.addView(Estilo.boton(this, "Info de la app", false,
                v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)))),
                Estilo.ancho(this, 10));
        return t;
    }

    private View tarjetaApps() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Qué bloquear", 20));
        for (Reglas.App app : Reglas.APPS) {
            t.addView(interruptor(app.nombre, app.detalle, ajustes.bloquea(app),
                    valor -> ajustes.setBloquea(app, valor)), Estilo.ancho(this, 6));
        }
        t.addView(interruptor("Tapar los reels del feed", "Cubre los reels y Shorts que aparecen "
                + "entre las publicaciones de Instagram, Facebook y YouTube", ajustes.tapaFeed(),
                ajustes::setTapaFeed), Estilo.ancho(this, 6));
        return t;
    }

    private View tarjetaPausa() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Pausa por scrollear mucho", 20));
        t.addView(interruptor("Avisarme", "Cerrás la app o esperás " + AvisoPausa.ESPERA_S
                + " segundos. Vuelve a cero tras 5 minutos sin scrollear.", ajustes.pausa(),
                valor -> {
                    ajustes.setPausa(valor);
                    actualizar();
                }), Estilo.ancho(this, 6));

        LinearLayout opciones = Estilo.columna(this);
        opciones.addView(Estilo.texto(this, "Avisar después de (minutos)", 14, Estilo.TENUE),
                Estilo.ancho(this, 8));
        LinearLayout fila = null;
        for (int i = 0; i < MINUTOS.length; i++) {
            if (i % POR_FILA == 0) {
                fila = new LinearLayout(this);
                opciones.addView(fila, Estilo.ancho(this, 8));
            }
            int valor = MINUTOS[i];
            fichas[i] = agregarFicha(fila, valor, () -> {
                ajustes.setMinutosPausa(valor);
                actualizar();
            });
        }
        opcionesMinutos = opciones;
        t.addView(opciones);
        return t;
    }

    private View tarjetaDiagnostico() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Si algo no se bloquea", 20));
        t.addView(Estilo.texto(this, "Activá el diagnóstico, abrí la pantalla con el reel que no se bloquea, "
                + "esperá unos segundos, volvé acá y compartí el resultado. Incluye fragmentos de "
                + "la descripción de los videos, como el nombre de la cuenta.", 15, Estilo.TENUE),
                Estilo.ancho(this, 8));
        t.addView(interruptor("Modo diagnóstico", "Mientras está activo no se bloquea nada",
                ajustes.diagnostico(), valor -> {
                    ajustes.setDiagnostico(valor);
                    actualizar();
                }), Estilo.ancho(this, 6));
        compartir = Estilo.boton(this, "Compartir última pantalla", false,
                v -> compartirDiagnostico());
        t.addView(compartir, Estilo.ancho(this, 10));
        return t;
    }

    @Override
    protected void onResume() {
        super.onResume();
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
        tarjetaApagar.setVisibility(activo && !diagnostico ? View.VISIBLE : View.GONE);
        apagar.setText(apagado ? "Activar ahora"
                : eligiendoApagado ? "Cancelar" : "Desactivar el bloqueo");
        opcionesApagado.setVisibility(!apagado && eligiendoApagado ? View.VISIBLE : View.GONE);
        activacion.setVisibility(activo ? View.GONE : View.VISIBLE);

        for (int i = 0; i < MINUTOS.length; i++) {
            boolean elegida = MINUTOS[i] == ajustes.minutosPausa();
            Estilo.pintar(fichas[i], elegida ? Estilo.LIMA : Estilo.FONDO,
                    elegida ? Estilo.LIMA : Estilo.BORDE,
                    elegida ? Estilo.FONDO : Estilo.TEXTO, 16);
            fichas[i].setSelected(elegida);
        }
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

    private interface AlCambiar { void valor(boolean v); }

    private Switch interruptor(String nombre, String detalle, boolean valor, AlCambiar alCambiar) {
        SpannableString t = new SpannableString(nombre + "\n" + detalle);
        int desde = nombre.length() + 1;
        t.setSpan(new ForegroundColorSpan(Estilo.TENUE), desde, t.length(), 0);
        t.setSpan(new RelativeSizeSpan(0.82f), desde, t.length(), 0);

        Switch s = new Switch(this);
        s.setText(t);
        s.setTextSize(17);
        s.setTextColor(Estilo.TEXTO);
        s.setMinHeight(Estilo.dp(this, 60));
        s.setSwitchPadding(Estilo.dp(this, 16));
        s.setSwitchMinWidth(Estilo.dp(this, 54));
        s.setTrackDrawable(getDrawable(R.drawable.interruptor_pista));
        s.setThumbDrawable(getDrawable(R.drawable.interruptor_perilla));
        s.setTrackTintList(null);
        s.setThumbTintList(null);
        s.setBackground(null);
        s.setChecked(valor);
        s.setOnCheckedChangeListener((v, nuevo) -> alCambiar.valor(nuevo));
        return s;
    }
}
