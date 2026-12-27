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
import android.text.format.DateUtils;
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

    private Ajustes ajustes;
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
        raiz.addView(tarjetaElegidas(), Estilo.ancho(this, 24));
        raiz.addView(tarjetaApps(), Estilo.ancho(this, 16));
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
            if (ajustes.diagnostico()) diagnosticoSwitch.setChecked(false);
            else if (ajustes.restaApagado() > 0) ajustes.reactivar();
            else eligiendoApagado = !eligiendoApagado;
            actualizar();
        });
        t.addView(apagar, Estilo.ancho(this, 0));

        LinearLayout opciones = Estilo.tarjeta(this);
        opciones.addView(Estilo.texto(this, "¿Por cuántos minutos? Después se activa solo.",
                15, Estilo.TENUE));
        opciones.addView(new Fichas(this, APAGADO, minutos -> {
            Candado.pedir(this, "¿Seguro que querés desactivar el bloqueo por " + minutos
                    + " minutos?", () -> {
                ajustes.apagarPor(minutos);
                eligiendoApagado = false;
                actualizar();
            });
        }), Estilo.ancho(this, 4));
        opcionesApagado = opciones;
        t.addView(opciones, Estilo.ancho(this, 10));
        return t;
    }

    private View tarjetaActivacion() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Falta activarlo", 20));
        t.addView(Estilo.texto(this, "1. Abrí Accesibilidad, entrá a “Basta” (puede estar en "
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

    private View tarjetaElegidas() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Apps con límite", 20));
        t.addView(Estilo.texto(this, "Un juego o cualquier app que te saque tiempo: puzzle para "
                + "entrar y minutos contados.", 15, Estilo.TENUE), Estilo.ancho(this, 8));
        elegidas = Estilo.columna(this);
        t.addView(elegidas, Estilo.ancho(this, 6));
        t.addView(Estilo.boton(this, "Agregar una app", true,
                v -> startActivity(new Intent(this, ElegirAppActivity.class))),
                Estilo.ancho(this, 12));
        return t;
    }

    private void listarElegidas() {
        elegidas.removeAllViews();
        ajustes.apps().forEach((paquete, app) -> {
            LinearLayout fila = Estilo.filaApp(this);
            fila.setPadding(0, 0, 0, 0);
            Estilo.llenarFilaApp(fila, paquete,
                    ElegirAppActivity.nombreDe(getPackageManager(), paquete), app.resumen());
            fila.setOnClickListener(v -> startActivity(ConfigAppActivity.abrir(this, paquete)));
            elegidas.addView(fila);
        });
    }

    private View tarjetaApps() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Reels y videos cortos", 20));
        for (Reglas.App app : Reglas.APPS) {
            t.addView(Candado.interruptor(this, app.nombre, app.detalle, ajustes.bloquea(app),
                    false, "¿Seguro que querés dejar de bloquear " + app.nombre + "?",
                    valor -> ajustes.setBloquea(app, valor)), Estilo.ancho(this, 6));
        }
        t.addView(Candado.interruptor(this, "Tapar los reels del feed", "Cubre los reels y Shorts que aparecen "
                + "entre las publicaciones de Instagram, Facebook y YouTube", ajustes.tapaFeed(),
                false, "¿Seguro que querés ver los reels del feed?",
                ajustes::setTapaFeed), Estilo.ancho(this, 6));
        return t;
    }

    private View tarjetaPausa() {
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.titulo(this, "Pausa por scrollear mucho", 20));
        t.addView(Candado.interruptor(this, "Avisarme", "Cerrás la app o esperás " + AvisoPausa.ESPERA_S
                + " segundos. Vuelve a cero tras 5 minutos sin scrollear.", ajustes.pausa(),
                false, "¿Seguro que querés scrollear sin aviso?",
                valor -> {
                    ajustes.setPausa(valor);
                    actualizar();
                }), Estilo.ancho(this, 6));

        LinearLayout opciones = Estilo.columna(this);
        opciones.addView(Estilo.texto(this, "Avisar después de (minutos)", 14, Estilo.TENUE),
                Estilo.ancho(this, 8));
        fichas = new Fichas(this, MINUTOS, valor -> {
            ajustes.setMinutosPausa(valor);
            actualizar();
        });
        opciones.addView(fichas);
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
        diagnosticoSwitch = Candado.interruptor(this, "Modo diagnóstico", "Mientras está activo no se bloquea nada",
                ajustes.diagnostico(), true, "El diagnóstico apaga el bloqueo. ¿Seguro?",
                valor -> {
                    ajustes.setDiagnostico(valor);
                    actualizar();
                });
        t.addView(diagnosticoSwitch, Estilo.ancho(this, 6));
        compartir = Estilo.boton(this, "Compartir última pantalla", false,
                v -> compartirDiagnostico());
        t.addView(compartir, Estilo.ancho(this, 10));
        return t;
    }

    @Override
    protected void onResume() {
        super.onResume();
        listarElegidas();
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
        apagar.setText(diagnostico ? "Salir del diagnóstico" : apagado ? "Activar ahora"
                : eligiendoApagado ? "Cancelar" : "Desactivar el bloqueo");
        opcionesApagado.setVisibility(!apagado && !diagnostico && eligiendoApagado
                ? View.VISIBLE : View.GONE);
        activacion.setVisibility(activo ? View.GONE : View.VISIBLE);

        fichas.marcar(ajustes.minutosPausa());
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
