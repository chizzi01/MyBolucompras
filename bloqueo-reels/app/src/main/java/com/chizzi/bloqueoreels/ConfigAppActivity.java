package com.chizzi.bloqueoreels;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.text.format.DateUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.util.EnumMap;
import java.util.Map;

/** Reglas de una app elegida. Cada cambio se guarda en el momento. */
public class ConfigAppActivity extends Activity {

    private static final int[] TIEMPOS = {1, 5, 10, 15, 20, 30, 45, 60};
    private static final int[] ESPERAS = {5, 15, 30, 60};

    private Ajustes ajustes;
    private String paquete;
    private AppElegida app;
    private Fichas tiempo;
    private Fichas espera;
    private View bloqueEspera;
    private LinearLayout fila;
    private ProgressBar medidor;
    private TextView resumen;
    private LinearLayout historial;
    private final Map<AppElegida.AlFinal, Button> finales =
            new EnumMap<>(AppElegida.AlFinal.class);

    static Intent abrir(Context c, String paquete) {
        return new Intent(c, ConfigAppActivity.class).putExtra("paquete", paquete);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ajustes = new Ajustes(this);
        paquete = getIntent().getStringExtra("paquete");
        app = ajustes.apps().get(paquete);
        if (app == null) {
            finish();
            return;
        }

        LinearLayout raiz = Estilo.columna(this);
        int m = Estilo.dp(this, 20);
        raiz.setPadding(m, m, m, m);
        raiz.addView(Estilo.barra(this, "Reglas de la app"));

        LinearLayout ahora = Estilo.tarjeta(this);
        LinearLayout cabecera = Estilo.filaApp(this);
        cabecera.setPadding(0, 0, 0, 0);
        ahora.addView(cabecera);
        medidor = Estilo.medidor(this);
        ahora.addView(medidor, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, Estilo.dp(this, 6)));
        resumen = Estilo.texto(this, "", 15, Estilo.TEXTO);
        ahora.addView(resumen, Estilo.ancho(this, 14));
        fila = cabecera;
        raiz.addView(ahora, Estilo.ancho(this, 18));

        LinearLayout entrar = Estilo.tarjeta(this);
        entrar.addView(Estilo.conIcono(Estilo.interruptor(this, "Puzzle para entrar",
                "Uno distinto cada vez", app.puzzleAlEntrar, valor -> {
                    app.puzzleAlEntrar = valor;
                    guardar();
                }), Estilo.icono(this, R.drawable.ic_puzzle, Estilo.CIAN, 26), 26),
                Estilo.ancho(this, 0));
        raiz.addView(entrar, Estilo.ancho(this, 14));

        LinearLayout adentro = Estilo.tarjeta(this);
        adentro.addView(Estilo.encabezado(this, R.drawable.ic_reloj, Estilo.LIMA,
                "¿Cuánto tiempo?", "Sólo cuenta mientras la app está en pantalla"));
        tiempo = new Fichas(this, TIEMPOS, v -> {
            app.minutos = v;
            guardar();
        });
        adentro.addView(tiempo, Estilo.ancho(this, 8));
        raiz.addView(adentro, Estilo.ancho(this, 14));

        LinearLayout alFinal = Estilo.tarjeta(this);
        alFinal.addView(Estilo.encabezado(this, R.drawable.ic_espera, Estilo.AMBAR,
                "¿Y cuando se termina?", "Elegí una"));
        opcion(alFinal, AppElegida.AlFinal.PUZZLE, "Otro puzzle para seguir");
        opcion(alFinal, AppElegida.AlFinal.ESPERA, "Descansar un rato");
        opcion(alFinal, AppElegida.AlFinal.MANIANA, "Bloquear hasta mañana");
        LinearLayout bloque = Estilo.columna(this);
        bloque.addView(Estilo.texto(this, "¿Cuánto descanso?", 15, Estilo.TENUE),
                Estilo.ancho(this, 16));
        espera = new Fichas(this, ESPERAS, v -> {
            app.minutosEspera = v;
            guardar();
        });
        bloque.addView(espera);
        bloqueEspera = bloque;
        alFinal.addView(bloque);
        raiz.addView(alFinal, Estilo.ancho(this, 14));

        historial = Estilo.columna(this);
        raiz.addView(historial, Estilo.ancho(this, 14));

        raiz.addView(Estilo.boton(this, R.drawable.ic_listo, "Listo", true, v -> finish()),
                Estilo.ancho(this, 20));
        raiz.addView(Estilo.boton(this, R.drawable.ic_borrar, "Quitar el límite", false,
                v -> Candado.pedir(this, "¿Seguro que querés sacarle el límite?", () -> {
                    ajustes.quitarApp(paquete);
                    finish();
                })), Estilo.ancho(this, 10));

        View scroll = Estilo.desplazable(this, raiz);
        scroll.setFitsSystemWindows(true);
        setContentView(scroll);
        mostrar();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (app != null) mostrar();
    }

    private void opcion(LinearLayout donde, AppElegida.AlFinal valor, String texto) {
        Button b = Estilo.boton(this, texto, false, v -> {
            app.alFinal = valor;
            guardar();
        });
        b.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        b.setPadding(Estilo.dp(this, 16), 0, Estilo.dp(this, 16), 0);
        finales.put(valor, b);
        donde.addView(b, Estilo.ancho(this, 10));
    }

    private void listarHistorial(String[] lineas) {
        historial.removeAllViews();
        if (lineas.length == 0) return;
        LinearLayout t = Estilo.tarjeta(this);
        t.addView(Estilo.encabezado(this, R.drawable.ic_historial, Estilo.CIAN,
                "Lo último que pasó", "Por qué apareció cada puzzle"));
        for (String linea : lineas) {
            int corte = linea.indexOf('|');
            t.addView(Estilo.texto(this, DateUtils.formatDateTime(this,
                    Long.parseLong(linea.substring(0, corte)), DateUtils.FORMAT_SHOW_TIME
                            | DateUtils.FORMAT_SHOW_DATE | DateUtils.FORMAT_NUMERIC_DATE
                            | DateUtils.FORMAT_NO_YEAR)
                    + "  " + linea.substring(corte + 1), 14, Estilo.TENUE), Estilo.ancho(this, 10));
        }
        historial.addView(t);
    }

    private void guardar() {
        ajustes.guardarApp(paquete, app);
        mostrar();
    }

    private void mostrar() {
        tiempo.marcar(app.minutos);
        espera.marcar(app.minutosEspera);
        finales.forEach((valor, b) -> {
            boolean elegida = valor == app.alFinal;
            Estilo.pintarOpcion(b, elegida);
            b.setCompoundDrawablePadding(Estilo.dp(this, 12));
            b.setCompoundDrawablesRelative(Estilo.icono(this,
                    valor == AppElegida.AlFinal.PUZZLE ? R.drawable.ic_puzzle
                            : valor == AppElegida.AlFinal.ESPERA ? R.drawable.ic_espera
                            : R.drawable.ic_luna, b.getCurrentTextColor(), 22), null,
                    elegida ? Estilo.icono(this, R.drawable.ic_listo, Estilo.FONDO, 22) : null,
                    null);
        });
        Control control = new Control(this, paquete);
        Control.Estado e = control.estado(app, Ajustes.hora.getAsLong());
        Estilo.llenarFilaApp(fila, paquete,
                ElegirAppActivity.nombreDe(getPackageManager(), paquete), e.texto);
        medidor.setProgress(Math.round(e.resta * 1000));
        resumen.setText(app.explicacion());
        listarHistorial(control.historial());
        bloqueEspera.setVisibility(
                app.alFinal == AppElegida.AlFinal.ESPERA ? View.VISIBLE : View.GONE);
    }
}
