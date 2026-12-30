package com.chizzi.bloqueoreels;

import android.content.Context;
import android.widget.Button;
import android.widget.LinearLayout;

import java.util.function.IntConsumer;

/** Botones para elegir una cantidad de minutos. */
final class Fichas extends LinearLayout {

    private static final int POR_FILA = 4;

    private final int[] valores;
    private final Button[] botones;

    Fichas(Context c, int[] valores, IntConsumer alElegir) {
        super(c);
        this.valores = valores;
        botones = new Button[valores.length];
        setOrientation(VERTICAL);
        LinearLayout fila = null;
        for (int i = 0; i < valores.length; i++) {
            if (i % POR_FILA == 0) {
                fila = new LinearLayout(c);
                addView(fila, Estilo.ancho(c, 8));
            }
            int valor = valores[i];
            Button b = Estilo.boton(c, valor + " min", false,
                    v -> alElegir.accept(valor));
            b.setContentDescription(valor + (valor == 1 ? " minuto" : " minutos"));
            b.setTextSize(14);
            b.setMaxLines(1);
            b.setPadding(0, 0, 0, 0);
            b.setMinHeight(Estilo.dp(c, 48));
            b.setMinimumWidth(0);
            LayoutParams p = new LayoutParams(0, LayoutParams.WRAP_CONTENT, 1);
            if (i % POR_FILA > 0) p.leftMargin = Estilo.dp(c, 8);
            fila.addView(b, p);
            botones[i] = b;
        }
        marcar(-1);
    }

    void marcar(int valor) {
        for (int i = 0; i < valores.length; i++) {
            Estilo.pintarOpcion(botones[i], valores[i] == valor);
        }
    }
}
