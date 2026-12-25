package com.chizzi.bloqueoreels;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.text.format.DateFormat;

import java.util.Date;

/** Notificación fija y silenciosa mientras el bloqueo está activo. */
final class Notificacion {

    static final int ID = 1;
    private static final String CANAL = "estado";

    /** Si falta el permiso de notificaciones, Android simplemente no la muestra. */
    static void mostrar(Context c, Ajustes ajustes) {
        boolean diagnostico = ajustes.diagnostico();
        long resta = ajustes.restaApagado();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel canal = new NotificationChannel(
                CANAL, "Bloqueo activo", NotificationManager.IMPORTANCE_LOW);
        canal.setShowBadge(false);
        nm.createNotificationChannel(canal);
        nm.notify(ID, new Notification.Builder(c, CANAL)
                .setSmallIcon(R.drawable.ic_frente)
                .setColor(Estilo.FONDO)
                .setContentTitle(diagnostico || resta > 0
                        ? "Bloqueo desactivado" : "Bloqueo de reels activo")
                .setContentText(diagnostico ? "El modo diagnóstico está prendido"
                        : resta > 0 ? "Vuelve solo a las " + DateFormat.getTimeFormat(c)
                                .format(new Date(Ajustes.hora.getAsLong() + resta))
                        : "Tocá para cambiar qué se bloquea")
                .setOngoing(true)
                .setShowWhen(false)
                .setContentIntent(PendingIntent.getActivity(c, 0,
                        new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
                .build());
    }

    static void quitar(Context c) {
        c.getSystemService(NotificationManager.class).cancel(ID);
    }

    private Notificacion() {}
}
