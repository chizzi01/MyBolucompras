package com.chizzi.bloqueoreels;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.TreeSet;

/** Un desafío corto que se resuelve tocando, sin teclado. Avisa una sola vez, al resolverlo. */
abstract class Puzzle extends LinearLayout {

    static final int TIPOS = 3;

    final Random azar;
    private final Runnable alResolver;
    final TextView consigna;

    private static final Random AZAR = new Random();
    private static int ultimoTipo = -1;

    /** Nunca el mismo tipo dos veces seguidas. */
    static Puzzle alAzar(Context c, Runnable alResolver) {
        ultimoTipo = ultimoTipo < 0 ? AZAR.nextInt(TIPOS)
                : (ultimoTipo + 1 + AZAR.nextInt(TIPOS - 1)) % TIPOS;
        return crear(c, ultimoTipo, AZAR, alResolver);
    }

    static Puzzle crear(Context c, int tipo, Random azar, Runnable alResolver) {
        switch (tipo) {
            case 0: return new Cuentas(c, azar, alResolver);
            case 1: return new Memoria(c, azar, alResolver);
            default: return new Ordenar(c, azar, alResolver);
        }
    }

    private Puzzle(Context c, Random azar, Runnable alResolver) {
        super(c);
        this.azar = azar;
        this.alResolver = alResolver;
        setOrientation(VERTICAL);
        consigna = Estilo.texto(c, "", 16, Estilo.TENUE);
        consigna.setGravity(Gravity.CENTER);
        consigna.setMinLines(2);
        addView(consigna, Estilo.ancho(c, 0));
    }

    void resuelto() {
        alResolver.run();
    }

    /** Agrega botones iguales en filas. */
    List<Button> grilla(List<String> textos, int porFila, int alto) {
        List<Button> botones = new ArrayList<>();
        LinearLayout fila = null;
        for (int i = 0; i < textos.size(); i++) {
            if (i % porFila == 0) {
                fila = new LinearLayout(getContext());
                // Si no, los textos de distinto tamaño corren los botones y se cortan.
                fila.setBaselineAligned(false);
                addView(fila, Estilo.ancho(getContext(), 8));
            }
            Button b = Estilo.boton(getContext(), textos.get(i), false, null);
            b.setTextSize(20);
            b.setMinHeight(Estilo.dp(getContext(), alto));
            b.setMinimumWidth(0);
            LayoutParams p = new LayoutParams(0, LayoutParams.WRAP_CONTENT, 1);
            if (i % porFila > 0) p.leftMargin = Estilo.dp(getContext(), 8);
            fila.addView(b, p);
            botones.add(b);
        }
        return botones;
    }

    /** Dos cuentas mentales seguidas. */
    static final class Cuentas extends Puzzle {
        private static final int CUANTAS = 2;
        private final TextView cuenta;
        private String escrito = "";
        private String enunciado;
        private int bien;
        int resultado;

        Cuentas(Context c, Random azar, Runnable alResolver) {
            super(c, azar, alResolver);
            cuenta = Estilo.titulo(c, "", 30);
            cuenta.setGravity(Gravity.CENTER);
            addView(cuenta, Estilo.ancho(c, 8));
            List<String> teclas = List.of("1", "2", "3", "4", "5", "6", "7", "8", "9",
                    "Borrar", "0", "Listo");
            List<Button> botones = grilla(teclas, 3, 52);
            for (Button b : botones) {
                String t = b.getText().toString();
                if (t.length() > 1) b.setTextSize(16);
                b.setOnClickListener(v -> tecla(t));
            }
            Estilo.rotular(botones.get(9), R.drawable.ic_borrar, "Borrar");
            Estilo.rotular(botones.get(11), R.drawable.ic_listo, "Listo");
            nueva("Cuenta 1 de " + CUANTAS + ". Escribí el resultado y tocá Listo");
        }

        private void nueva(String aviso) {
            int a = 12 + azar.nextInt(17), b = 3 + azar.nextInt(7), s = 5 + azar.nextInt(35);
            resultado = a * b + s;
            enunciado = a + " × " + b + " + " + s + " = ";
            escrito = "";
            consigna.setText(aviso);
            cuenta.setText(enunciado + "?");
        }

        private void tecla(String t) {
            if (t.equals("Listo")) {
                if (escrito.isEmpty()) return;
                if (Integer.parseInt(escrito) != resultado) nueva("No era. Probá con esta otra");
                else if (++bien == CUANTAS) resuelto();
                else nueva("¡Bien! Cuenta " + (bien + 1) + " de " + CUANTAS);
                return;
            }
            if (t.equals("Borrar")) {
                if (!escrito.isEmpty()) escrito = escrito.substring(0, escrito.length() - 1);
            } else if (escrito.length() < 4) {
                escrito += t;
            }
            cuenta.setText(enunciado + (escrito.isEmpty() ? "?" : escrito));
        }
    }

    /** Repetir una secuencia de luces. */
    static final class Memoria extends Puzzle {
        private static final int LARGO = 5;
        private static final int[] COLORES =
                {Estilo.CIAN, Estilo.LIMA, Estilo.CORAL, Estilo.AMBAR};
        private static final String[] NOMBRES = {"Cian", "Verde", "Rojo", "Naranja"};
        private final Handler handler = new Handler(Looper.getMainLooper());
        final List<Button> luces;
        final int[] secuencia = new int[LARGO];
        private int tocadas;
        private boolean mostrando;

        Memoria(Context c, Random azar, Runnable alResolver) {
            super(c, azar, alResolver);
            luces = grilla(List.of("", "", "", ""), 2, 96);
            for (int i = 0; i < luces.size(); i++) {
                int cual = i;
                luces.get(i).setContentDescription(NOMBRES[i]);
                luces.get(i).setOnClickListener(v -> tocar(cual));
                luz(i, false);
            }
            nueva("Mirá en qué orden se prenden las luces");
        }

        private void nueva(String aviso) {
            for (int i = 0; i < LARGO; i++) secuencia[i] = azar.nextInt(COLORES.length);
            tocadas = 0;
            mostrando = true;
            consigna.setText(aviso);
            for (int i = 0; i < LARGO; i++) {
                int cual = secuencia[i];
                long t = 900 + i * 650L;
                handler.postDelayed(() -> luz(cual, true), t);
                handler.postDelayed(() -> luz(cual, false), t + 420);
            }
            handler.postDelayed(() -> {
                mostrando = false;
                consigna.setText("Ahora vos: tocá las " + LARGO + " luces en el mismo orden");
            }, 900 + LARGO * 650L);
        }

        private void luz(int i, boolean prendida) {
            int color = COLORES[i];
            Estilo.pintar(luces.get(i), prendida ? color : (color & 0x00FFFFFF) | 0x26000000,
                    color, Estilo.TEXTO, 22);
        }

        private void tocar(int i) {
            if (mostrando) return;
            if (secuencia[tocadas] != i) {
                nueva("No era esa. Mirá de nuevo");
                return;
            }
            luz(i, true);
            handler.postDelayed(() -> luz(i, false), 180);
            if (++tocadas == LARGO) {
                mostrando = true;
                resuelto();
            }
        }

        @Override
        protected void onDetachedFromWindow() {
            handler.removeCallbacksAndMessages(null);
            super.onDetachedFromWindow();
        }
    }

    /** Tocar los números de menor a mayor. */
    static final class Ordenar extends Puzzle {
        private static final int CUANTOS = 12;
        final List<Button> botones;
        private final List<Integer> orden;
        private int van;

        Ordenar(Context c, Random azar, Runnable alResolver) {
            super(c, azar, alResolver);
            TreeSet<Integer> numeros = new TreeSet<>();
            while (numeros.size() < CUANTOS) numeros.add(1 + azar.nextInt(99));
            orden = new ArrayList<>(numeros);
            List<Integer> mezclados = new ArrayList<>(orden);
            java.util.Collections.shuffle(mezclados, azar);
            List<String> textos = new ArrayList<>();
            for (int n : mezclados) textos.add(String.valueOf(n));
            botones = grilla(textos, 3, 62);
            for (Button b : botones) {
                int n = Integer.parseInt(b.getText().toString());
                b.setOnClickListener(v -> tocar(b, n));
            }
            consigna.setText("Tocá los " + CUANTOS + " números de menor a mayor");
        }

        private void tocar(Button b, int n) {
            if (n == orden.get(van)) {
                Estilo.pintar(b, Estilo.TARJETA, Estilo.LIMA, Estilo.LIMA, 18);
                b.setEnabled(false);
                if (++van == CUANTOS) resuelto();
                return;
            }
            van = 0;
            consigna.setText("Ese no era el siguiente. Empezá de nuevo");
            for (Button x : botones) {
                x.setEnabled(true);
                Estilo.pintar(x, Estilo.TARJETA, Estilo.BORDE, Estilo.TEXTO, 18);
            }
        }
    }
}
