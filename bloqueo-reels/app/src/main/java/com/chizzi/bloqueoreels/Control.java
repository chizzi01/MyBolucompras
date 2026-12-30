package com.chizzi.bloqueoreels;

import android.content.Context;
import android.content.SharedPreferences;

import java.time.Instant;
import java.time.ZoneId;

/** Lleva el tiempo de una app elegida y decide si se puede usar en este momento. */
final class Control {

    enum Paso { LIBRE, PUZZLE, ESPERA, MANIANA }

    /**
     * Resuelto el puzzle, vale hasta gastar los minutos, aunque se salga y se vuelva. Recién tras
     * tanto tiempo sin usar la app se empieza de cero: puzzle y minutos completos.
     */
    static final long SESION_MS = 30 * 60_000;
    /** En una app sin límite de tiempo, tanto tiempo afuera es volver a entrar. */
    static final long REENTRADA_MS = 5 * 60_000;
    /** Entre dos revisiones seguidas pasa cerca de 1 s; un hueco mayor es que no se estaba usando. */
    private static final long HUECO_MAX_MS = 10_000;
    private static final long ENTRE_GUARDADOS_MS = 15_000;

    private final SharedPreferences prefs;
    private final String p;
    private boolean abierta;
    /** Se terminó el tiempo y falta el puzzle, aunque no se pida al entrar. */
    boolean vencida;
    private long usado;
    private long ultimaVez;
    long esperaHasta;
    private String dia;
    private long guardado;
    private String historial;
    private boolean entradaAnotada;

    Control(Context c, String paquete) {
        // En otro archivo que los ajustes: se escribe seguido y no es una preferencia.
        prefs = c.getSharedPreferences("uso", Context.MODE_PRIVATE);
        p = paquete + "/";
        abierta = prefs.getBoolean(p + "abierta", false);
        vencida = prefs.getBoolean(p + "vencida", false);
        usado = prefs.getLong(p + "usado", 0);
        ultimaVez = prefs.getLong(p + "ultima", 0);
        esperaHasta = prefs.getLong(p + "espera", 0);
        dia = prefs.getString(p + "dia", "");
        historial = prefs.getString(p + "historial", "");
    }

    /** Se llama cada segundo mientras la app está en pantalla. */
    Paso avanzar(AppElegida a, long ahora) {
        if (a.minutos == 0) return avanzarSinLimite(ahora);
        long limite = a.minutos * 60_000L;
        String hoy = diaDe(ahora);
        if (!hoy.equals(dia)) {
            dia = hoy;
            if (a.alFinal == AppElegida.AlFinal.MANIANA) usado = 0;
        }
        if (a.alFinal == AppElegida.AlFinal.MANIANA && usado >= limite) return Paso.MANIANA;
        if (a.alFinal == AppElegida.AlFinal.ESPERA && ahora < esperaHasta) return Paso.ESPERA;

        long afuera = ahora - ultimaVez;
        if (afuera > SESION_MS) {
            abierta = false;
            // Los minutos de una partida vieja no se descuentan de la nueva.
            if (a.alFinal == AppElegida.AlFinal.PUZZLE && !vencida) usado = 0;
        }
        // Quien ya estuvo afuera lo que dura la espera, la cumplió.
        if (a.alFinal == AppElegida.AlFinal.ESPERA && afuera >= a.minutosEspera * 60_000L) {
            usado = 0;
        }
        if (!abierta) {
            boolean falta = a.puzzleAlEntrar
                    || (vencida && a.alFinal == AppElegida.AlFinal.PUZZLE);
            if (falta) {
                if (!vencida && !entradaAnotada) {
                    entradaAnotada = true;
                    anotar(ahora, ultimaVez == 0 ? "Puzzle de entrada" : "Puzzle de entrada: "
                            + "pasaron " + afuera / 60_000 + " min sin usarla");
                }
                return Paso.PUZZLE;
            }
            abierta = true;
            ultimaVez = ahora;
        }

        long hueco = ahora - ultimaVez;
        if (hueco > 0 && hueco <= HUECO_MAX_MS) usado += hueco;
        ultimaVez = ahora;
        if (usado < limite) {
            if (Math.abs(ahora - guardado) >= ENTRE_GUARDADOS_MS) guardar(ahora);
            return Paso.LIBRE;
        }

        abierta = false;
        anotar(ahora, "Se cumplieron los " + a.minutos + " min");
        Paso paso;
        switch (a.alFinal) {
            case ESPERA:
                usado = 0;
                esperaHasta = ahora + a.minutosEspera * 60_000L;
                paso = Paso.ESPERA;
                break;
            case MANIANA:
                paso = Paso.MANIANA;
                break;
            default:
                vencida = true;
                paso = Paso.PUZZLE;
        }
        guardar(ahora);
        return paso;
    }

    private Paso avanzarSinLimite(long ahora) {
        vencida = false;
        if (ahora - ultimaVez > REENTRADA_MS) abierta = false;
        if (!abierta) return Paso.PUZZLE;
        ultimaVez = ahora;
        if (Math.abs(ahora - guardado) >= ENTRE_GUARDADOS_MS) guardar(ahora);
        return Paso.LIBRE;
    }

    void puzzleResuelto(AppElegida a, long ahora) {
        abierta = true;
        vencida = false;
        entradaAnotada = false;
        ultimaVez = ahora;
        // En los otros modos el tiempo ya usado sigue contando: si no, bastaría con salir y entrar.
        if (a.alFinal == AppElegida.AlFinal.PUZZLE) usado = 0;
        anotar(ahora, "Puzzle resuelto: " + minutos(resta(a)) + " min disponibles");
        guardar(ahora);
    }

    long resta(AppElegida a) {
        return Math.max(0, a.minutos * 60_000L - usado);
    }

    /** Redondea para arriba: con 14:20 por delante, quedan 15. */
    static long minutos(long ms) {
        return (ms + 59_999) / 60_000;
    }

    /** Cuánto queda ahora, para mostrar, sin cambiar nada. */
    static final class Estado {
        final String texto;
        /** De 0 (sin tiempo) a 1 (completo). */
        final float resta;

        Estado(String texto, float resta) {
            this.texto = texto;
            this.resta = resta;
        }
    }

    Estado estado(AppElegida a, long ahora) {
        long afuera = ahora - ultimaVez;
        boolean completo = false;
        switch (a.alFinal) {
            case ESPERA:
                if (ahora < esperaHasta) {
                    return new Estado("En descanso, faltan " + minutos(esperaHasta - ahora)
                            + " min", 0);
                }
                completo = afuera >= a.minutosEspera * 60_000L;
                break;
            case MANIANA:
                completo = !diaDe(ahora).equals(dia);
                if (!completo && resta(a) == 0) return new Estado("Listo por hoy", 0);
                break;
            default:
                if (vencida) return new Estado("Sin tiempo: puzzle para seguir", 0);
                completo = afuera > SESION_MS;
        }
        if (completo || resta(a) >= a.minutos * 60_000L) {
            return new Estado(a.minutos + " min disponibles", 1);
        }
        return new Estado("Te quedan " + minutos(resta(a)) + " de " + a.minutos + " min",
                resta(a) / (a.minutos * 60_000f));
    }

    /** Lo último que pasó, de más nuevo a más viejo: "milisegundos|texto". */
    String[] historial() {
        return historial.isEmpty() ? new String[0] : historial.split("\n");
    }

    private void anotar(long ahora, String que) {
        StringBuilder sb = new StringBuilder().append(ahora).append('|').append(que);
        String[] viejas = historial();
        for (int i = 0; i < Math.min(viejas.length, 7); i++) sb.append('\n').append(viejas[i]);
        historial = sb.toString();
        prefs.edit().putString(p + "historial", historial).apply();
    }

    private static String diaDe(long ahora) {
        return Instant.ofEpochMilli(ahora).atZone(ZoneId.systemDefault()).toLocalDate()
                .toString();
    }

    private void guardar(long ahora) {
        guardado = ahora;
        prefs.edit().putBoolean(p + "abierta", abierta).putBoolean(p + "vencida", vencida)
                .putLong(p + "usado", usado).putLong(p + "ultima", ultimaVez)
                .putLong(p + "espera", esperaHasta).putString(p + "dia", dia).apply();
    }
}
