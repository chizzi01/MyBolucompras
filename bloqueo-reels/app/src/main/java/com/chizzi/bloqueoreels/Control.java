package com.chizzi.bloqueoreels;

import android.content.Context;
import android.content.SharedPreferences;

import java.time.Instant;
import java.time.ZoneId;

/** Lleva el tiempo de una app elegida y decide si se puede usar en este momento. */
final class Control {

    enum Paso { LIBRE, PUZZLE, ESPERA, MANIANA }

    /** Salir un ratito (contestar un mensaje) no obliga a resolver otro puzzle al volver. */
    static final long GRACIA_MS = 2 * 60_000;
    /** Entre dos revisiones seguidas pasa cerca de 1 s; un hueco mayor es que no se estaba usando. */
    private static final long HUECO_MAX_MS = 5_000;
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
    }

    /** Se llama cada segundo mientras la app está en pantalla. */
    Paso avanzar(AppElegida a, long ahora) {
        long limite = a.minutos * 60_000L;
        String hoy = Instant.ofEpochMilli(ahora).atZone(ZoneId.systemDefault()).toLocalDate()
                .toString();
        if (!hoy.equals(dia)) {
            dia = hoy;
            if (a.alFinal == AppElegida.AlFinal.MANIANA) usado = 0;
        }
        if (a.alFinal == AppElegida.AlFinal.MANIANA && usado >= limite) return Paso.MANIANA;
        if (a.alFinal == AppElegida.AlFinal.ESPERA && ahora < esperaHasta) return Paso.ESPERA;

        long afuera = ahora - ultimaVez;
        if (afuera > GRACIA_MS) {
            abierta = false;
            // Quien ya estuvo afuera lo que dura la espera, la cumplió.
            if (a.alFinal == AppElegida.AlFinal.ESPERA && afuera >= a.minutosEspera * 60_000L) {
                usado = 0;
            }
        }
        if (!abierta) {
            boolean falta = a.puzzleAlEntrar
                    || (vencida && a.alFinal == AppElegida.AlFinal.PUZZLE);
            if (falta) return Paso.PUZZLE;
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

    void puzzleResuelto(AppElegida a, long ahora) {
        abierta = true;
        vencida = false;
        ultimaVez = ahora;
        // En los otros modos el tiempo ya usado sigue contando: si no, bastaría con salir y entrar.
        if (a.alFinal == AppElegida.AlFinal.PUZZLE) usado = 0;
        guardar(ahora);
    }

    long resta(AppElegida a) {
        return Math.max(0, a.minutos * 60_000L - usado);
    }

    private void guardar(long ahora) {
        guardado = ahora;
        prefs.edit().putBoolean(p + "abierta", abierta).putBoolean(p + "vencida", vencida)
                .putLong(p + "usado", usado).putLong(p + "ultima", ultimaVez)
                .putLong(p + "espera", esperaHasta).putString(p + "dia", dia).apply();
    }
}
