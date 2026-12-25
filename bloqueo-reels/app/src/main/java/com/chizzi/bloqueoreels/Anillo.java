package com.chizzi.bloqueoreels;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.view.View;
import android.view.animation.LinearInterpolator;

/** Anillo luminoso con un número al centro. Gira (estado) o se completa (cuenta regresiva). */
final class Anillo extends View {

    private static final int MARCAS = 72;

    private final Paint arco = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint marca = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint halo = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint numero = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint leyenda = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Matrix rotacion = new Matrix();
    private ValueAnimator animador;
    private SweepGradient barrido;

    private String textoNumero = "";
    private String textoLeyenda = "";
    private int colorA = Estilo.CIAN;
    private int colorB = Estilo.LIMA;
    private boolean girar;
    private float progreso = 1;
    private float angulo;

    Anillo(Context c) {
        super(c);
        arco.setStyle(Paint.Style.STROKE);
        arco.setStrokeCap(Paint.Cap.ROUND);
        arco.setStrokeWidth(Estilo.dp(c, 7));
        marca.setStrokeWidth(Estilo.dp(c, 1.5f));
        marca.setStrokeCap(Paint.Cap.ROUND);
        numero.setColor(Estilo.TEXTO);
        numero.setTextAlign(Paint.Align.CENTER);
        numero.setTypeface(Typeface.create("sans-serif-thin", Typeface.NORMAL));
        leyenda.setColor(Estilo.TENUE);
        leyenda.setTextAlign(Paint.Align.CENTER);
        leyenda.setTextSize(13 * c.getResources().getDisplayMetrics().scaledDensity);
    }

    void textos(String numero, String leyenda) {
        textoNumero = numero;
        textoLeyenda = leyenda;
        ajustarNumero();
        setContentDescription(numero + " " + leyenda);
        invalidate();
    }

    void colores(int a, int b) {
        if (a == colorA && b == colorB) return;
        colorA = a;
        colorB = b;
        prepararColores();
        invalidate();
    }

    void girar(boolean valor) {
        girar = valor;
        animar(isShown());
    }

    /** De 0 a 1. */
    void progreso(float valor) {
        progreso = valor;
        invalidate();
    }

    @Override
    public void onVisibilityAggregated(boolean visible) {
        super.onVisibilityAggregated(visible);
        animar(visible);
    }

    /** Sólo gasta batería mientras se ve. */
    private void animar(boolean visible) {
        if (!visible || !girar) {
            if (animador != null) animador.cancel();
            animador = null;
        } else if (animador == null) {
            animador = ValueAnimator.ofFloat(0, 360);
            animador.setDuration(9000);
            animador.setInterpolator(new LinearInterpolator());
            animador.setRepeatCount(ValueAnimator.INFINITE);
            animador.addUpdateListener(a -> {
                angulo = (float) a.getAnimatedValue();
                invalidate();
            });
            animador.start();
        }
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        prepararColores();
        ajustarNumero();
    }

    private void ajustarNumero() {
        float lado = Math.min(getWidth(), getHeight());
        numero.setTextSize(lado * 0.32f);
        float ancho = numero.measureText(textoNumero);
        if (ancho > lado * 0.52f) {
            numero.setTextSize(numero.getTextSize() * lado * 0.52f / ancho);
        }
    }

    private void prepararColores() {
        if (getWidth() == 0) return;
        float cx = getWidth() / 2f, cy = getHeight() / 2f;
        barrido = new SweepGradient(cx, cy, new int[]{colorA, colorB, colorA}, null);
        arco.setShader(barrido);
        halo.setShader(new RadialGradient(cx, cy, Math.min(cx, cy),
                new int[]{0, colorA & 0x00FFFFFF, (colorA & 0x00FFFFFF) | 0x38000000,
                        colorA & 0x00FFFFFF},
                new float[]{0, 0.45f, 0.78f, 1}, Shader.TileMode.CLAMP));
    }

    @Override
    protected void onDraw(Canvas c) {
        float cx = getWidth() / 2f, cy = getHeight() / 2f, lado = Math.min(cx, cy);
        float r = lado * 0.78f;
        c.drawCircle(cx, cy, lado, halo);

        for (int i = 0; i < MARCAS; i++) {
            boolean encendida = i < progreso * MARCAS;
            marca.setColor(encendida ? colorB : Estilo.BORDE);
            marca.setAlpha(encendida ? 150 : 255);
            c.save();
            c.rotate(i * 360f / MARCAS - angulo / 4, cx, cy);
            c.drawLine(cx, cy - r * 0.86f, cx, cy - r * (i % 6 == 0 ? 0.77f : 0.82f), marca);
            c.restore();
        }

        rotacion.setRotate(angulo - 90, cx, cy);
        barrido.setLocalMatrix(rotacion);
        if (girar) {
            // Tres tramos que dan vueltas.
            for (int i = 0; i < 3; i++) {
                c.drawArc(cx - r, cy - r, cx + r, cy + r, angulo - 90 + i * 120, 96, false, arco);
            }
        } else if (progreso > 0) {
            c.drawArc(cx - r, cy - r, cx + r, cy + r, -90, 360 * progreso, false, arco);
        }

        float base = cy + numero.getTextSize() * 0.24f;
        c.drawText(textoNumero, cx, base, numero);
        c.drawText(textoLeyenda, cx, base + leyenda.getTextSize() * 1.9f, leyenda);
    }
}
