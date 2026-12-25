package com.chizzi.bloqueoreels;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Colores y piezas visuales compartidas por la pantalla principal y el aviso. */
final class Estilo {

    static final int FONDO = 0xFF07090F;
    static final int TARJETA = 0xFF10141F;
    static final int BORDE = 0xFF252D40;
    static final int TEXTO = 0xFFF2F5FC;
    static final int TENUE = 0xFF93A0BC;
    static final int LIMA = 0xFFC8FF3D;
    static final int CIAN = 0xFF3DE8FF;
    static final int CORAL = 0xFFFF5C7A;
    static final int AMBAR = 0xFFFFB84D;

    static int dp(Context c, float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    static TextView texto(Context c, String t, float sp, int color) {
        TextView v = new TextView(c);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        v.setLineSpacing(0, 1.15f);
        return v;
    }

    static TextView titulo(Context c, String t, float sp) {
        TextView v = texto(c, t, sp, TEXTO);
        v.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return v;
    }

    static LinearLayout columna(Context c) {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    static LinearLayout tarjeta(Context c) {
        LinearLayout l = columna(c);
        l.setPadding(dp(c, 20), dp(c, 18), dp(c, 20), dp(c, 18));
        l.setBackground(forma(c, TARJETA, BORDE, 24));
        return l;
    }

    static LinearLayout.LayoutParams ancho(Context c, float arriba) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(c, arriba);
        return p;
    }

    static Button boton(Context c, String t, boolean principal, View.OnClickListener l) {
        Button b = new Button(c);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(16);
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(c, 54));
        b.setStateListAnimator(null);
        b.setOnClickListener(l);
        pintar(b, principal ? LIMA : TARJETA, principal ? LIMA : BORDE,
                principal ? FONDO : TEXTO, 18);
        return b;
    }

    static void pintar(TextView v, int relleno, int borde, int texto, float radio) {
        v.setTextColor(texto);
        Drawable d = forma(v.getContext(), relleno, borde, radio);
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40808080), d, null));
    }

    private static GradientDrawable forma(Context c, int relleno, int borde, float radio) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(relleno);
        g.setCornerRadius(dp(c, radio));
        g.setStroke(dp(c, 1), borde);
        return g;
    }

    private Estilo() {}
}
