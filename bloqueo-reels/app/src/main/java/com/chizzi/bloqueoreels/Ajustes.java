package com.chizzi.bloqueoreels;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.LongSupplier;

/** Preferencias y contador, compartidos entre la pantalla y el servicio. */
final class Ajustes {

    static final int MAX_MINUTOS_APAGADO = 60;

    /** Reemplazable en los tests: Robolectric no adelanta la hora del reloj. */
    static LongSupplier hora = System::currentTimeMillis;

    final SharedPreferences prefs;

    /** Última pantalla vista en modo diagnóstico. Sólo en memoria: no se guarda en disco. */
    static volatile String ultimaPantalla;

    Ajustes(Context c) {
        prefs = c.getSharedPreferences("ajustes", Context.MODE_PRIVATE);
    }

    boolean bloquea(Reglas.App app) {
        return prefs.getBoolean("app_" + app.clave, true);
    }

    void setBloquea(Reglas.App app, boolean valor) {
        prefs.edit().putBoolean("app_" + app.clave, valor).apply();
    }

    boolean diagnostico() {
        return prefs.getBoolean("diagnostico", false);
    }

    void setDiagnostico(boolean valor) {
        prefs.edit().putBoolean("diagnostico", valor).apply();
        if (!valor) ultimaPantalla = null;
    }

    /** Apps que eligió la persona, por paquete, incluidas las redes con puzzle al entrar. */
    Map<String, AppElegida> apps() {
        Map<String, AppElegida> apps = new LinkedHashMap<>();
        try {
            JSONObject o = new JSONObject(prefs.getString("apps", "{}"));
            for (Iterator<String> i = o.keys(); i.hasNext(); ) {
                String paquete = i.next();
                AppElegida app = AppElegida.deJson(o.getJSONObject(paquete));
                if (Reglas.deApp(paquete) != null) {
                    // Hasta la versión 1.9 las redes también podían tener minutos.
                    if (!app.puzzleAlEntrar) continue;
                    app = AppElegida.soloPuzzle();
                }
                apps.put(paquete, app);
            }
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return apps;
    }

    /** Las que tienen minutos: todas menos las redes. */
    Map<String, AppElegida> appsConLimite() {
        Map<String, AppElegida> apps = apps();
        apps.values().removeIf(a -> a.minutos == 0);
        return apps;
    }

    /** Cuántos avisos por scrollear hubo hoy; cada día empieza de cero. */
    int avisosHoy() {
        return hoy().equals(prefs.getString("dia_avisos", null)) ? prefs.getInt("avisos", 0) : 0;
    }

    void sumarAviso() {
        prefs.edit().putInt("avisos", avisosHoy() + 1).putString("dia_avisos", hoy()).apply();
    }

    private static String hoy() {
        return Instant.ofEpochMilli(hora.getAsLong()).atZone(ZoneId.systemDefault())
                .toLocalDate().toString();
    }

    void guardarApp(String paquete, AppElegida app) {
        Map<String, AppElegida> apps = apps();
        apps.put(paquete, app);
        guardar(apps);
    }

    void quitarApp(String paquete) {
        Map<String, AppElegida> apps = apps();
        apps.remove(paquete);
        guardar(apps);
    }

    private void guardar(Map<String, AppElegida> apps) {
        try {
            JSONObject o = new JSONObject();
            for (Map.Entry<String, AppElegida> e : apps.entrySet()) {
                o.put(e.getKey(), e.getValue().aJson());
            }
            prefs.edit().putString("apps", o.toString()).apply();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    void apagarPor(int minutos) {
        prefs.edit().putLong("apagado_hasta", hora.getAsLong() + minutos * 60_000L)
                .apply();
    }

    void reactivar() {
        prefs.edit().remove("apagado_hasta").apply();
    }

    /** Milisegundos que faltan para que el bloqueo vuelva solo; 0 si no está apagado. */
    long restaApagado() {
        long resta = prefs.getLong("apagado_hasta", 0) - hora.getAsLong();
        // Más del máximo sólo puede pasar si se atrasó el reloj del celular.
        return resta > MAX_MINUTOS_APAGADO * 60_000L ? 0 : Math.max(0, resta);
    }

    boolean tapaFeed() {
        return prefs.getBoolean("tapa_feed", false);
    }

    void setTapaFeed(boolean valor) {
        prefs.edit().putBoolean("tapa_feed", valor).apply();
    }

    boolean pausa() {
        return prefs.getBoolean("pausa", true);
    }

    void setPausa(boolean valor) {
        prefs.edit().putBoolean("pausa", valor).apply();
    }

    int minutosPausa() {
        return prefs.getInt("minutos_pausa", 10);
    }

    void setMinutosPausa(int valor) {
        prefs.edit().putInt("minutos_pausa", valor).apply();
    }

    int bloqueosHoy() {
        return LocalDate.now().toString().equals(prefs.getString("dia", null))
                ? prefs.getInt("cuenta", 0) : 0;
    }

    void sumarBloqueo() {
        int n = bloqueosHoy() + 1;
        prefs.edit().putString("dia", LocalDate.now().toString()).putInt("cuenta", n).apply();
    }
}
