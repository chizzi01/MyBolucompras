package com.chizzi.bloqueoreels;

import org.json.JSONException;
import org.json.JSONObject;

/** Reglas que la persona eligió para una app cualquiera. */
final class AppElegida {

    /** Qué pasa cuando se termina el tiempo. */
    enum AlFinal { PUZZLE, ESPERA, MANIANA }

    boolean puzzleAlEntrar = true;
    /** 0: sin límite de tiempo. Así son las redes sociales: sólo tienen puzzle al entrar. */
    int minutos = 15;
    AlFinal alFinal = AlFinal.PUZZLE;
    /** Sólo si alFinal es ESPERA. */
    int minutosEspera = 15;

    static AppElegida soloPuzzle() {
        AppElegida a = new AppElegida();
        a.minutos = 0;
        return a;
    }

    String resumen() {
        return minutos + " min, después " + (alFinal == AlFinal.PUZZLE ? "otro puzzle"
                : alFinal == AlFinal.ESPERA ? "esperar " + minutosEspera + " min"
                : "hasta mañana");
    }

    /** Las reglas elegidas, contadas en una frase. */
    String explicacion() {
        String m = minutos == 1 ? "1 minuto" : minutos + " minutos";
        return (puzzleAlEntrar ? "Resolvés un puzzle y tenés " + m
                : "Entrás directo y tenés " + m)
                + (alFinal == AlFinal.MANIANA ? " por día. Cuando se terminan, se bloquea hasta "
                        + "mañana."
                : alFinal == AlFinal.ESPERA ? ". Cuando se terminan, descansás " + minutosEspera
                        + " minutos."
                : ". Cuando se terminan, otro puzzle te da " + m + " más.");
    }

    JSONObject aJson() throws JSONException {
        return new JSONObject().put("puzzle", puzzleAlEntrar).put("minutos", minutos)
                .put("final", alFinal.name()).put("espera", minutosEspera);
    }

    static AppElegida deJson(JSONObject o) throws JSONException {
        AppElegida a = new AppElegida();
        a.puzzleAlEntrar = o.getBoolean("puzzle");
        a.minutos = o.getInt("minutos");
        a.alFinal = AlFinal.valueOf(o.getString("final"));
        a.minutosEspera = o.getInt("espera");
        return a;
    }
}
