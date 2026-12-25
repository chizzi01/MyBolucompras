package com.chizzi.bloqueoreels;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.os.Build;
import android.view.View;
import android.view.WindowManager;

import java.util.List;

/** Capa transparente a los toques que dibuja un panel sobre cada reel del feed. */
final class Tapador {

    private final AccessibilityService servicio;
    /** null cuando no hay nada tapado. */
    Capa capa;

    Tapador(AccessibilityService servicio) {
        this.servicio = servicio;
    }

    boolean visible() {
        return capa != null;
    }

    void tapar(List<Rect> zonas) {
        if (zonas.isEmpty()) {
            quitar();
            return;
        }
        if (capa == null) {
            capa = new Capa(servicio);
            // Los toques pasan de largo: se puede seguir scrolleando con el dedo sobre el panel.
            WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                            | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                    PixelFormat.TRANSLUCENT);
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            servicio.getSystemService(WindowManager.class).addView(capa, lp);
        }
        if (!zonas.equals(capa.zonas)) {
            capa.zonas = zonas;
            capa.invalidate();
        }
    }

    void quitar() {
        if (capa == null) return;
        servicio.getSystemService(WindowManager.class).removeViewImmediate(capa);
        capa = null;
    }

    static final class Capa extends View {
        List<Rect> zonas = List.of();
        private final Paint fondo = new Paint();
        private final Paint borde = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint texto = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int[] origen = new int[2];

        Capa(Context c) {
            super(c);
            fondo.setColor(Estilo.TARJETA);
            borde.setColor(Estilo.LIMA);
            borde.setStrokeWidth(Estilo.dp(c, 2));
            texto.setColor(Estilo.TENUE);
            texto.setTextAlign(Paint.Align.CENTER);
            texto.setTextSize(15 * c.getResources().getDisplayMetrics().scaledDensity);
        }

        @Override
        protected void onDraw(Canvas c) {
            getLocationOnScreen(origen);
            c.translate(-origen[0], -origen[1]);
            for (Rect r : zonas) {
                c.save();
                c.clipRect(r);
                c.drawRect(r, fondo);
                float y = r.exactCenterY(), medio = r.width() * 0.08f;
                c.drawText("Reel oculto", r.exactCenterX(), y, texto);
                y += texto.getTextSize();
                c.drawLine(r.exactCenterX() - medio, y, r.exactCenterX() + medio, y, borde);
                c.restore();
            }
        }
    }
}
