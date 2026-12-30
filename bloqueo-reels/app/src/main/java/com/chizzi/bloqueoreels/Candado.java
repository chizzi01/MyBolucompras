package com.chizzi.bloqueoreels;

import android.app.Activity;
import android.app.Dialog;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;

/** Pide un puzzle antes de cualquier cambio que apague un bloqueo. Volver a prenderlo es libre. */
final class Candado {

    static Dialog pedir(Activity a, String pregunta, Runnable alResolver) {
        Dialog d = new Dialog(a, R.style.AppTheme);
        LinearLayout col = Estilo.columna(a);
        col.setGravity(Gravity.CENTER);
        int m = Estilo.dp(a, 28);
        col.setPadding(m, m, m, m);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                Estilo.dp(a, 60), Estilo.dp(a, 60));
        col.addView(Estilo.insignia(a, R.drawable.ic_puzzle, Estilo.AMBAR, 60), p);
        TextView titulo = Estilo.titulo(a, pregunta, 24);
        titulo.setGravity(Gravity.CENTER);
        col.addView(titulo, Estilo.ancho(a, 16));
        TextView ayuda = Estilo.texto(a, "Para confirmar, resolvé esto:", 15, Estilo.TENUE);
        ayuda.setGravity(Gravity.CENTER);
        col.addView(ayuda, Estilo.ancho(a, 6));
        col.addView(Puzzle.alAzar(a, () -> {
            d.dismiss();
            alResolver.run();
        }), Estilo.ancho(a, 14));
        col.addView(Estilo.boton(a, R.drawable.ic_escudo, "Mejor no, dejarlo activado", true, v -> d.dismiss()),
                Estilo.ancho(a, 24));

        ScrollView scroll = new ScrollView(a);
        scroll.setFitsSystemWindows(true);
        scroll.setFillViewport(true);
        scroll.addView(col);
        d.setContentView(scroll, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        d.show();
        return d;
    }

    /** @param debilita posición del interruptor que apaga algún bloqueo y por eso pide puzzle. */
    static Switch interruptor(Activity a, String nombre, String detalle, boolean valor,
                              boolean debilita, String pregunta, Estilo.AlCambiar alCambiar) {
        boolean[] resuelto = {false};
        Switch[] s = {null};
        s[0] = Estilo.interruptor(a, nombre, detalle, valor, nuevo -> {
            if (nuevo != debilita || resuelto[0]) {
                alCambiar.valor(nuevo);
                return;
            }
            // Vuelve a su lugar (sin avisar de nuevo) hasta que se resuelva.
            s[0].setChecked(!debilita);
            pedir(a, pregunta, () -> {
                resuelto[0] = true;
                s[0].setChecked(debilita);
                resuelto[0] = false;
            });
        });
        return s[0];
    }

    private Candado() {}
}
