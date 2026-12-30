package com.chizzi.bloqueoreels;

import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.SpannableString;
import android.text.style.ForegroundColorSpan;
import android.text.style.ImageSpan;
import android.text.style.RelativeSizeSpan;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Switch;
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

    /** Botón con ícono pegado al texto. */
    static Button boton(Context c, int icono, String t, boolean principal,
                        View.OnClickListener l) {
        Button b = boton(c, t, principal, l);
        rotular(b, icono, t);
        return b;
    }

    /** Cambia ícono y texto, con el color de texto que tenga el botón en ese momento. */
    static void rotular(TextView v, int icono, String t) {
        Drawable d = icono(v.getContext(), icono, v.getCurrentTextColor(), 20);
        // ALIGN_CENTER lo deja apenas alto respecto de las letras.
        Rect r = new Rect(d.getBounds());
        r.offset(0, dp(v.getContext(), 4));
        d.setBounds(r);
        SpannableString s = new SpannableString("i\u2002" + t);
        s.setSpan(new ImageSpan(d, ImageSpan.ALIGN_CENTER), 0, 1, 0);
        v.setText(s);
        v.setContentDescription(t);
    }

    static Drawable icono(Context c, int icono, int color, float lado) {
        Drawable d = c.getDrawable(icono).mutate();
        d.setTint(color);
        d.setBounds(0, 0, dp(c, lado), dp(c, lado));
        return d;
    }

    /** Ícono dentro de un cuadrado redondeado de su color, apenas visible. */
    static ImageView insignia(Context c, int icono, int color, float lado) {
        ImageView v = new ImageView(c);
        int borde = dp(c, lado * 0.25f);
        v.setPadding(borde, borde, borde, borde);
        v.setImageDrawable(icono(c, icono, color, lado / 2));
        v.setBackground(forma(c, (color & 0x00FFFFFF) | 0x22000000,
                (color & 0x00FFFFFF) | 0x55000000, lado * 0.3f));
        return v;
    }

    /** Ícono a la izquierda; título y explicación a la derecha. */
    static LinearLayout encabezado(Context c, int icono, int color, String titulo,
                                   String explicacion) {
        LinearLayout f = new LinearLayout(c);
        f.setGravity(Gravity.CENTER_VERTICAL);
        f.addView(insignia(c, icono, color, 40),
                new LinearLayout.LayoutParams(dp(c, 40), dp(c, 40)));
        LinearLayout textos = columna(c);
        textos.addView(titulo(c, titulo, 18));
        if (explicacion != null) textos.addView(texto(c, explicacion, 14, TENUE), ancho(c, 2));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        p.leftMargin = dp(c, 14);
        f.addView(textos, p);
        return f;
    }

    /** Indicación numerada. */
    static LinearLayout paso(Context c, int numero, String t) {
        LinearLayout f = new LinearLayout(c);
        f.setBaselineAligned(false);
        TextView n = titulo(c, String.valueOf(numero), 14);
        n.setGravity(Gravity.CENTER);
        n.setTextColor(LIMA);
        n.setBackground(forma(c, 0x22C8FF3D, 0x55C8FF3D, 13));
        f.addView(n, new LinearLayout.LayoutParams(dp(c, 26), dp(c, 26)));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        p.leftMargin = dp(c, 12);
        p.topMargin = dp(c, 2);
        f.addView(texto(c, t, 15, TEXTO), p);
        return f;
    }

    /** Título de una pantalla secundaria, con flecha para volver. */
    static LinearLayout barra(Activity a, String t) {
        LinearLayout f = new LinearLayout(a);
        f.setGravity(Gravity.CENTER_VERTICAL);
        ImageButton volver = new ImageButton(a);
        volver.setImageDrawable(icono(a, R.drawable.ic_volver, TEXTO, 24));
        volver.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40808080),
                forma(a, TARJETA, BORDE, 16), null));
        volver.setContentDescription("Volver");
        volver.setOnClickListener(v -> a.finish());
        f.addView(volver, new LinearLayout.LayoutParams(dp(a, 48), dp(a, 48)));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        p.leftMargin = dp(a, 14);
        f.addView(titulo(a, t, 22), p);
        return f;
    }

    static ScrollView desplazable(Context c, View contenido) {
        ScrollView s = new ScrollView(c);
        s.setVerticalScrollBarEnabled(false);
        s.addView(contenido);
        return s;
    }

    /** Tarjeta que se toca entera. */
    static void fondoTocable(View v) {
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40808080),
                forma(v.getContext(), TARJETA, BORDE, 24), null));
    }

    static ProgressBar medidor(Context c) {
        ProgressBar b = new ProgressBar(c, null, android.R.attr.progressBarStyleHorizontal);
        b.setMax(1000);
        b.setProgressDrawable(c.getDrawable(R.drawable.medidor));
        b.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return b;
    }

    /** Agrega el ícono a la izquierda de un interruptor. */
    static Switch conIcono(Switch s, Drawable d, float lado) {
        d.setBounds(0, 0, dp(s.getContext(), lado), dp(s.getContext(), lado));
        s.setCompoundDrawablesRelative(d, null, null, null);
        s.setCompoundDrawablePadding(dp(s.getContext(), 14));
        return s;
    }

    static void pintar(TextView v, int relleno, int borde, int texto, float radio) {
        v.setTextColor(texto);
        Drawable d = forma(v.getContext(), relleno, borde, radio);
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40808080), d, null));
    }

    static void pintarOpcion(TextView v, boolean elegida) {
        pintar(v, elegida ? LIMA : FONDO, elegida ? LIMA : BORDE, elegida ? FONDO : TEXTO, 16);
        v.setSelected(elegida);
    }

    interface AlCambiar { void valor(boolean v); }

    static Switch interruptor(Context c, String nombre, String detalle, boolean valor,
                              AlCambiar alCambiar) {
        Switch s = new Switch(c);
        s.setText(dosLineas(nombre, detalle));
        s.setTextSize(17);
        s.setTextColor(TEXTO);
        s.setMinHeight(dp(c, 60));
        s.setSwitchPadding(dp(c, 16));
        s.setSwitchMinWidth(dp(c, 54));
        s.setTrackDrawable(c.getDrawable(R.drawable.interruptor_pista));
        s.setThumbDrawable(c.getDrawable(R.drawable.interruptor_perilla));
        s.setTrackTintList(null);
        s.setThumbTintList(null);
        s.setBackground(null);
        s.setChecked(valor);
        s.setOnCheckedChangeListener((v, nuevo) -> alCambiar.valor(nuevo));
        return s;
    }

    private static CharSequence dosLineas(String nombre, String detalle) {
        SpannableString t = new SpannableString(nombre + "\n" + detalle);
        int desde = nombre.length() + 1;
        t.setSpan(new ForegroundColorSpan(TENUE), desde, t.length(), 0);
        t.setSpan(new RelativeSizeSpan(0.82f), desde, t.length(), 0);
        return t;
    }

    /** Fila con ícono y nombre de una app; se completa con llenarFilaApp. */
    static LinearLayout filaApp(Context c) {
        LinearLayout f = new LinearLayout(c);
        f.setGravity(Gravity.CENTER_VERTICAL);
        f.setMinimumHeight(dp(c, 64));
        f.setPadding(dp(c, 20), 0, dp(c, 20), 0);
        f.addView(new ImageView(c), new LinearLayout.LayoutParams(dp(c, 42), dp(c, 42)));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        p.leftMargin = dp(c, 14);
        f.addView(texto(c, "", 17, TEXTO), p);
        return f;
    }

    static void llenarFilaApp(LinearLayout fila, String paquete, String nombre, String detalle) {
        ImageView icono = (ImageView) fila.getChildAt(0);
        try {
            icono.setImageDrawable(fila.getContext().getPackageManager()
                    .getApplicationIcon(paquete));
        } catch (PackageManager.NameNotFoundException e) {
            icono.setImageDrawable(null);
        }
        ((TextView) fila.getChildAt(1)).setText(
                detalle == null ? nombre : dosLineas(nombre, detalle));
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
