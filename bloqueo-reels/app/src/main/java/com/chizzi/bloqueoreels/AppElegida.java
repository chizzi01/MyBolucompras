package com.chizzi.bloqueoreels;

import org.json.JSONException;
import org.json.JSONObject;

/** Reglas que la persona eligió para una app cualquiera. */
final class AppElegida {

    /** Qué pasa cuando se termina el tiempo. */
    enum AlFinal { PUZZLE, ESPERA, MANIANA }

    boolean puzzleAlEntrar = true;
    int minutos = 15;
    AlFinal alFinal = AlFinal.PUZZLE;
    /** Sólo si alFinal es ESPERA. */
    int minutosEspera = 15;

    String resumen() {
        return minutos + " min, después " + (alFinal == AlFinal.PUZZLE ? "otro puzzle"
                : alFinal == AlFinal.ESPERA ? "esperar " + minutosEspera + " min"
                : "hasta mañana");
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
