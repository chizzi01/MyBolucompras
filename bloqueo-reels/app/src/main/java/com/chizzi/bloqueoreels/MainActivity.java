package com.chizzi.bloqueoreels;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private Ajustes ajustes;
    private TextView estado;
    private TextView contador;
    private LinearLayout activacion;
    private Button compartir;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ajustes = new Ajustes(this);

        LinearLayout raiz = columna();
        int m = dp(24);
        raiz.setPadding(m, m, m, m);

        raiz.addView(texto(getString(R.string.app_name), 28));
        estado = texto("", 18);
        raiz.addView(estado);
        contador = texto("", 16);
        raiz.addView(contador);

        activacion = columna();
        activacion.addView(texto("Para activarlo:\n"
                + "1. Tocá el botón de abajo, entrá a “Chau Reels” (puede estar en “Apps "
                + "instaladas” o “Apps descargadas”) y activalo.\n"
                + "2. Si dice “Configuración restringida”, volvé acá, tocá “Info de la app”, "
                + "después los tres puntitos de arriba a la derecha y “Permitir configuración "
                + "restringida”. Después repetí el paso 1.", 16));
        activacion.addView(boton("Abrir Accesibilidad",
                v -> startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))));
        activacion.addView(boton("Info de la app",
                v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)))));
        raiz.addView(activacion);

        raiz.addView(texto("Qué bloquear", 20));
        for (Reglas.App app : Reglas.APPS) {
            raiz.addView(interruptor(app.nombre, ajustes.bloquea(app),
                    valor -> ajustes.setBloquea(app, valor)));
        }

        raiz.addView(texto("Si algo no se bloquea", 20));
        raiz.addView(texto("Activá el diagnóstico, abrí la pantalla de reels que no se bloquea, "
                + "esperá unos segundos, volvé acá y compartí el resultado. Mientras está activo "
                + "no se bloquea nada.", 14));
        raiz.addView(interruptor("Modo diagnóstico", ajustes.diagnostico(), valor -> {
            ajustes.setDiagnostico(valor);
            actualizar();
        }));
        compartir = boton("Compartir última pantalla", v -> compartirDiagnostico());
        raiz.addView(compartir);

        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.addView(raiz);
        setContentView(scroll);
    }

    @Override
    protected void onResume() {
        super.onResume();
        actualizar();
    }

    private void actualizar() {
        boolean activo = servicioActivo();
        estado.setText(!activo ? "● Desactivado"
                : ajustes.diagnostico() ? "● En diagnóstico (no bloquea)" : "● Activo");
        estado.setTextColor(!activo ? 0xFFD93025
                : ajustes.diagnostico() ? 0xFFB26A00 : 0xFF1E8E3E);
        activacion.setVisibility(activo ? View.GONE : View.VISIBLE);
        contador.setText("Bloqueos hoy: " + ajustes.bloqueosHoy());
        compartir.setVisibility(ajustes.diagnostico() ? View.VISIBLE : View.GONE);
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

    private Switch interruptor(String nombre, boolean valor, AlCambiar alCambiar) {
        Switch s = new Switch(this);
        s.setText(nombre);
        s.setTextSize(16);
        s.setMinHeight(dp(48));
        s.setChecked(valor);
        s.setOnCheckedChangeListener((v, nuevo) -> alCambiar.valor(nuevo));
        return s;
    }

    private Button boton(String t, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setOnClickListener(l);
        return b;
    }

    private TextView texto(String t, int sp) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setPadding(0, dp(sp >= 20 ? 20 : 6), 0, dp(6));
        return v;
    }

    private LinearLayout columna() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
