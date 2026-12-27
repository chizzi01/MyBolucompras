package com.chizzi.bloqueoreels;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;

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
        raiz.setPadding(m, m, m, m * 2);
        LinearLayout cabecera = Estilo.filaApp(this);
        cabecera.setPadding(0, 0, 0, 0);
        Estilo.llenarFilaApp(cabecera, paquete,
                ElegirAppActivity.nombreDe(getPackageManager(), paquete), null);
        raiz.addView(cabecera, Estilo.ancho(this, 0));

        LinearLayout entrar = Estilo.tarjeta(this);
        entrar.addView(Estilo.interruptor(this, "Puzzle para entrar",
                "Uno distinto cada vez. Si salís menos de 2 minutos no te lo vuelve a pedir.",
                app.puzzleAlEntrar, valor -> {
                    app.puzzleAlEntrar = valor;
                    guardar();
                }), Estilo.ancho(this, 0));
        raiz.addView(entrar, Estilo.ancho(this, 24));

        LinearLayout adentro = Estilo.tarjeta(this);
        adentro.addView(Estilo.titulo(this, "Tiempo adentro (minutos)", 20));
        tiempo = new Fichas(this, TIEMPOS, v -> {
            app.minutos = v;
            guardar();
        });
        adentro.addView(tiempo, Estilo.ancho(this, 6));
        raiz.addView(adentro, Estilo.ancho(this, 16));

        LinearLayout alFinal = Estilo.tarjeta(this);
        alFinal.addView(Estilo.titulo(this, "Cuando se termina el tiempo", 20));
        opcion(alFinal, AppElegida.AlFinal.PUZZLE, "Resolver otro puzzle para seguir");
        opcion(alFinal, AppElegida.AlFinal.ESPERA, "Esperar un rato para volver");
        opcion(alFinal, AppElegida.AlFinal.MANIANA, "Bloqueada hasta mañana");
        LinearLayout bloque = Estilo.columna(this);
        bloque.addView(Estilo.texto(this, "Minutos de espera", 15, Estilo.TENUE),
                Estilo.ancho(this, 16));
        espera = new Fichas(this, ESPERAS, v -> {
            app.minutosEspera = v;
            guardar();
        });
        bloque.addView(espera);
        bloqueEspera = bloque;
        alFinal.addView(bloque);
        raiz.addView(alFinal, Estilo.ancho(this, 16));

        raiz.addView(Estilo.boton(this, "Listo", true, v -> finish()), Estilo.ancho(this, 24));
        raiz.addView(Estilo.boton(this, "Dejar de controlar esta app", false,
                v -> Candado.pedir(this, "¿Seguro que querés sacarle el límite?", () -> {
                    ajustes.quitarApp(paquete);
                    finish();
                })), Estilo.ancho(this, 10));

        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.addView(raiz);
        setContentView(scroll);
        mostrar();
    }

    private void opcion(LinearLayout donde, AppElegida.AlFinal valor, String texto) {
        Button b = Estilo.boton(this, texto, false, v -> {
            app.alFinal = valor;
            guardar();
        });
        finales.put(valor, b);
        donde.addView(b, Estilo.ancho(this, 10));
    }

    private void guardar() {
        ajustes.guardarApp(paquete, app);
        mostrar();
    }

    private void mostrar() {
        tiempo.marcar(app.minutos);
        espera.marcar(app.minutosEspera);
        finales.forEach((valor, b) -> Estilo.pintarOpcion(b, valor == app.alFinal));
        bloqueEspera.setVisibility(
                app.alFinal == AppElegida.AlFinal.ESPERA ? View.VISIBLE : View.GONE);
    }
}
