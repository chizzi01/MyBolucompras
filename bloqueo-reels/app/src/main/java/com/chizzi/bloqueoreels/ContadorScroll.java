package com.chizzi.bloqueoreels;

/** Suma el tiempo de scroll, aunque se cambie de una app vigilada a otra. */
final class ContadorScroll {

    /** Una pausa más larga entre dos scrolls (un video, un chat) no se cuenta como scroll. */
    static final long HUECO_MAX_MS = 60_000;
    /** Tanto tiempo sin scrollear es un descanso de verdad: se empieza de cero. */
    static final long DESCANSO_MS = 5 * 60_000;

    private long ultimo = -1;
    private long acumulado;

    /** Registra un scroll y devuelve el tiempo acumulado. */
    long registrar(long ahora) {
        if (ultimo >= 0) {
            long hueco = ahora - ultimo;
            if (hueco >= DESCANSO_MS) acumulado = 0;
            else if (hueco <= HUECO_MAX_MS) acumulado += hueco;
        }
        ultimo = ahora;
        return acumulado;
    }

    void reiniciar() {
        ultimo = -1;
        acumulado = 0;
    }
}
