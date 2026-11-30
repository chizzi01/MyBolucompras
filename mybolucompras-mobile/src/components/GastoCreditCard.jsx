import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing, PanResponder, AccessibilityInfo } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, fonts, typography } from '../constants/theme';
import { formatPrecioEuropeo } from '../utils/formatters';
import { formatAmountShort } from '../utils/proyeccion';

const CHART_HEIGHT = 62;
const FLIP_DURATION = 800;
const TEXTURE_STRIPES = Array.from({ length: 9 });

// Fondo de la tarjeta: degradé base + textura de líneas diagonales finas +
// brillo de esquina + viñeta + el ícono de la app en grande como marca de
// agua — para que no sea un degradé plano.
// Texto/trazos sobre el hero: Move Green sobre lima (oscuro), Soft White sobre Move Green (claro).
export const fgOf = (dark, a) => (dark ? `rgba(15,59,39,${a})` : `rgba(247,249,247,${a})`);

// Fondo del hero según el mockup: color plano + dos círculos.
const heroBg = (dark) => (dark ? '#92FF5F' : '#0F3B27');
const heroSec = (dark) => (dark ? '#2F5642' : '#B7D3C2');
// Cada círculo deriva en loop (ida y vuelta) con fases distintas; native driver.
function useDrift(duration, delay = 0, enabled = true) {
  const v = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (!enabled) { v.setValue(0); return undefined; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay, enabled]);
  return v;
}
function HeroBackdrop({ dark, still }) {
  const c1 = dark ? 'rgba(196,255,160,0.55)' : 'rgba(146,255,95,0.16)';
  const c2 = dark ? 'rgba(15,59,39,0.07)' : 'rgba(146,255,95,0.10)';
  const a = useDrift(5200, 0, !still);
  const b = useDrift(6800, 600, !still);
  const mv = (v, x, y, sc) => ({
    transform: [
      { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, sc] }) },
    ],
  });
  return (
    <>
      <LinearGradient
        colors={dark ? ['#C4FFA0', '#92FF5F', '#6FE23F'] : ['#1F6A46', '#0F3B27', '#0A2A1B']}
        locations={[0, dark ? 0.42 : 0.48, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}
      />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: -60, top: -70, width: 220, height: 220, borderRadius: 110, backgroundColor: c1 }, mv(a, -38, 30, 1.12)]} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 30, bottom: -90, width: 190, height: 190, borderRadius: 95, backgroundColor: c2 }, mv(b, 46, -26, 1.18)]} />
    </>
  );
}

const useReduceMotion = () => {
  const [r, setR] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setR(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setR);
    return () => { live = false; sub.remove(); };
  }, []);
  return r;
};

// Cuenta de 0 (o del valor anterior) al total; setState por frame solo acá, ~1.3s.
function CountUp({ value, moneda, style, enabled }) {
  const [shown, setShown] = useState(enabled ? 0 : value);
  const prev = useRef(enabled ? 0 : value);
  useEffect(() => {
    if (!enabled) { prev.current = value; setShown(value); return undefined; }
    const from = prev.current;
    const v = new Animated.Value(0);
    const id = v.addListener(({ value: p }) => setShown(from + (value - from) * p));
    const a = Animated.timing(v, {
      toValue: 1, duration: 1300, delay: from === 0 ? 250 : 0,
      easing: Easing.out(Easing.cubic), useNativeDriver: false,
    });
    a.start(({ finished }) => { if (finished) { prev.current = value; setShown(value); } });
    return () => { a.stop(); v.removeListener(id); };
  }, [value, enabled]);
  return (
    <Text style={style} numberOfLines={1} adjustsFontSizeToFit>
      {formatPrecioEuropeo(shown, moneda)}
    </Text>
  );
}

// Anillos concéntricos con filo + brillo superior + destello diagonal periódico.
function Relieve({ dark, still, rings }) {
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(sweep, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.delay(4900),
      Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [still, sweep]);
  const ringHi = dark ? 'rgba(15,59,39,0.16)' : 'rgba(146,255,95,0.28)';
  const hi = dark ? 'rgba(220,255,200,0.85)' : 'rgba(146,255,95,0.45)';
  const lo = dark ? 'rgba(15,59,39,0.28)' : 'rgba(0,0,0,0.45)';
  return (
    <>
      <LinearGradient
        colors={dark ? ['rgba(196,255,160,0.6)', 'rgba(196,255,160,0)'] : ['rgba(146,255,95,0.16)', 'rgba(146,255,95,0)']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%' }}
        pointerEvents="none"
      />
      {rings && [250, 190, 130].map((d) => (
        <View
          key={d}
          pointerEvents="none"
          style={{
            position: 'absolute', right: 55 - d / 2, top: 45 - d / 2, width: d, height: d, borderRadius: d / 2,
            borderWidth: 1, borderColor: ringHi,
          }}
        />
      ))}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', top: '-20%', bottom: '-20%', left: '30%', width: 60,
          transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-160, 330] }) }, { skewX: '-18deg' }],
        }}
      >
        <LinearGradient
          colors={dark ? ['rgba(196,255,160,0)', 'rgba(196,255,160,0.7)', 'rgba(196,255,160,0)'] : ['rgba(146,255,95,0)', 'rgba(146,255,95,0.32)', 'rgba(146,255,95,0)']}
          start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }}
        />
      </Animated.View>
      <View
        pointerEvents="none"
        style={{
          ...StyleSheet.absoluteFillObject, borderRadius: radius.xl, borderWidth: 1.5,
          borderTopColor: hi, borderLeftColor: hi, borderBottomColor: lo, borderRightColor: 'transparent',
        }}
      />
    </>
  );
}

function EqBars({ dark, still }) {
  const v = useDrift(1600, 0, !still); // ida y vuelta = ciclo de 3.2s
  const cfg = [[8, 0.55, 1], [12, 0.8, 0.45], [16, 1, 0.6]];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 16 }}>
      {cfg.map(([h, a, b], i) => (
        <Animated.View
          key={i}
          style={{
            width: 4, height: h, borderRadius: 2, backgroundColor: dark ? '#0F3B27' : '#F7F9F7', opacity: 0.85,
            transform: [
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [((1 - a) * h) / 2, ((1 - b) * h) / 2] }) },
              { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [a, b] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

export function CardBackdrop({ colors: gradientColors, start, end, dark = true }) {
  return (
    <>
      <LinearGradient colors={gradientColors} start={start} end={end} style={StyleSheet.absoluteFill} />
      <View style={cardBgStyles.stripesLayer} pointerEvents="none">
        {TEXTURE_STRIPES.map((_, i) => (
          <View key={i} style={[cardBgStyles.stripe, { left: `${i * 13 - 15}%` }]} />
        ))}
      </View>
      <LinearGradient
        colors={[fgOf(dark, 0.28), fgOf(dark, 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.7, y: 0.7 }}
        style={cardBgStyles.sheen}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.22)']}
        start={{ x: 0.4, y: 0.4 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Ionicons
        name="wallet"
        size={172}
        color={fgOf(dark, 0.1)}
        style={cardBgStyles.watermark}
      />
    </>
  );
}

const cardBgStyles = StyleSheet.create({
  stripesLayer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  stripe: {
    position: 'absolute',
    top: '-60%',
    width: 2,
    height: '220%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    transform: [{ rotate: '-18deg' }],
  },
  sheen: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '65%',
  },
  watermark: {
    position: 'absolute', right: -34, bottom: -30,
    transform: [{ rotate: '-14deg' }],
  },
});

// Tarjeta de crédito animada que resume el mes: de un lado el total gastado
// y la comparación contra el mes anterior, del otro la tendencia de los
// últimos 6 meses con la proyección de cierre — reemplaza al KPI estático
// de "cuotas activas", que no orientaba ninguna decisión.
const TILT_X = 6; // deg
const TILT_Y = 8;
const MAX_BARS = 12;

export default function GastoCreditCard({
  dark,
  moneda,
  mesAnteriorLabel,
  totalActual,
  totalComparable,
  deltaPct,
  isHoy,
  dia,
  diasEnMes,
  historial,
  promedio,
  proyeccion,
  otrasMonedas,
  disponible,
}) {
  const s = styles(dark);
  const reduce = useReduceMotion();
  const [flipped, setFlipped] = useState(false);
  const [cw, setCw] = useState(340);
  const flipAnim = useRef(new Animated.Value(0)).current;
  const barAnims = useRef(Array.from({ length: MAX_BARS }, () => new Animated.Value(1))).current;

  const toggleFlip = () => {
    Animated.timing(flipAnim, {
      toValue: flipped ? 0 : 1,
      duration: FLIP_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    if (!flipped && !reduce) {
      barAnims.forEach((v) => v.setValue(0));
      Animated.sequence([
        Animated.delay(350),
        Animated.stagger(80, barAnims.slice(0, (historial || []).length).map((v) =>
          Animated.spring(v, { toValue: 1, bounciness: 10, speed: 8, useNativeDriver: true }))),
      ]).start();
    }
    setFlipped(!flipped);
  };

  // Flotar ±4px (ciclo 6s).
  const float = useDrift(3000, 0, !reduce);
  // Progreso inferior: se llena en 1.6s hasta el avance del mes.
  const prog = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) { prog.setValue(1); return; }
    Animated.timing(prog, { toValue: 1, duration: 1600, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [reduce, prog]);
  const ratio = isHoy && diasEnMes ? Math.min(1, dia / diasEnMes) : 1;
  const arrowBob = useDrift(1200, 0, !reduce);

  // Tilt 3D: el dedo inclina la tarjeta; el reflejo sigue al dedo; vuelve con spring.
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const box = useRef(null);
  const wrapRef = useRef(null);
  const release = () => {
    Animated.parallel([
      Animated.spring(tx, { toValue: 0, stiffness: 90, damping: 11, mass: 1, useNativeDriver: true }),
      Animated.spring(ty, { toValue: 0, stiffness: 90, damping: 11, mass: 1, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
    onPanResponderGrant: () => {
      wrapRef.current?.measureInWindow((x, y, w, h) => { box.current = { x, y, w, h }; });
      Animated.timing(glow, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    },
    onPanResponderMove: (_, g) => {
      const b = box.current;
      if (!b) return;
      const clamp = (n) => Math.max(-1, Math.min(1, n));
      tx.setValue(clamp(((g.moveX - b.x) / b.w) * 2 - 1));
      ty.setValue(clamp(((g.moveY - b.y) / b.h) * 2 - 1));
    },
    onPanResponderRelease: release,
    onPanResponderTerminate: release,
  })).current;
  const ch = cw / 1.586;
  const rotX = ty.interpolate({ inputRange: [-1, 1], outputRange: [`${TILT_X}deg`, `-${TILT_X}deg`] });
  const rotY = tx.interpolate({ inputRange: [-1, 1], outputRange: [`-${TILT_Y}deg`, `${TILT_Y}deg`] });

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  const bajo = deltaPct != null && deltaPct <= 0;
  const fgColor = dark ? '#0F3B27' : '#F7F9F7';
  const fgColor2 = dark ? '#0F3B27' : '#92FF5F';
  const subLine = otrasMonedas && otrasMonedas.length > 0
    ? otrasMonedas.map(([m, total]) => `+ ${formatPrecioEuropeo(total, m)}`).join('   ')
    : null;

  const maxValue = Math.max(1, ...(historial || []).map(h => h.total), proyeccion || 0);
  const barWidth = historial && historial.length ? `${100 / historial.length}%` : '16%';

  const glowEl = (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: cw / 2 - 70, top: ch / 2 - 70, width: 140, height: 140, borderRadius: 70,
        backgroundColor: dark ? 'rgba(196,255,160,0.6)' : 'rgba(146,255,95,0.16)', opacity: glow,
        transform: [
          { translateX: tx.interpolate({ inputRange: [-1, 1], outputRange: [-cw / 2, cw / 2] }) },
          { translateY: ty.interpolate({ inputRange: [-1, 1], outputRange: [-ch / 2, ch / 2] }) },
        ],
      }}
    />
  );

  return (
    <View>
      <Animated.View
        ref={wrapRef}
        onLayout={(e) => setCw(e.nativeEvent.layout.width)}
        style={{
          transform: [
            { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] }) },
            { perspective: 900 }, { rotateX: rotX }, { rotateY: rotY },
          ],
        }}
        {...(reduce ? {} : pan.panHandlers)}
      >
        <Pressable
          onPress={toggleFlip}
          style={({ pressed }) => [s.wrap, pressed && { transform: [{ scale: 0.98 }] }]}
        >
          <Animated.View
            style={[s.face, { transform: [{ perspective: 1000 }, { rotateY: frontRotate }] }]}
          >
            <HeroBackdrop dark={dark} still={reduce} />
            <Relieve dark={dark} still={reduce} rings />
            {glowEl}

            <View style={s.row1}>
              <Text style={s.brand}>GASTO DEL MES</Text>
              <View style={s.hint2}>
                <Ionicons name="sync-outline" size={12} color={heroSec(dark)} />
                <Text style={s.hint2Text}>Tendencia</Text>
              </View>
            </View>

            <View style={s.row2}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.lbl}>
                  Total gastado{isHoy ? ` · día ${dia} de ${diasEnMes}` : ''}
                </Text>
                <CountUp value={totalActual} moneda={moneda} enabled={!reduce} style={s.amount} />
                {subLine ? <Text style={s.sub} numberOfLines={1}>{subLine}</Text> : null}
              </View>
              <View style={{ marginBottom: 8 }}>
                <EqBars dark={dark} still={reduce} />
              </View>
            </View>

            <View style={s.row3}>
              {deltaPct != null ? (
                <View style={s.chip}>
                  <Animated.View style={{ transform: [{ translateY: arrowBob.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }] }}>
                    <Ionicons name={bajo ? 'arrow-down' : 'arrow-up'} size={11} color={bajo && !dark ? '#92FF5F' : '#FF7036'} />
                  </Animated.View>
                  <Text style={s.chipText}>{Math.abs(Math.round(deltaPct))}% vs. {mesAnteriorLabel}</Text>
                </View>
              ) : <View />}
              <View style={{ alignItems: 'flex-end' }}>
                {disponible != null ? (
                  <>
                    <Text style={s.metricLbl}>Dinero disponible</Text>
                    <Text style={[s.metricVal, { fontSize: 16, color: disponible < 0 ? (dark ? '#B83F14' : '#FF7036') : fgColor }]}>
                      {formatAmountShort(disponible, moneda)}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={s.metricLbl}>{isHoy ? `Mismo día, ${mesAnteriorLabel}` : `Total ${mesAnteriorLabel}`}</Text>
                    <Text style={s.metricVal}>{formatAmountShort(totalComparable, moneda)}</Text>
                  </>
                )}
              </View>
            </View>

            <View pointerEvents="none" style={[s.progTrack, { backgroundColor: dark ? 'rgba(15,59,39,0.18)' : 'rgba(0,0,0,0.35)' }]}>
              <Animated.View
                style={{
                  height: 5, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: fgColor2,
                  transform: [
                    { translateX: prog.interpolate({ inputRange: [0, 1], outputRange: [-cw / 2, (-cw * (1 - ratio)) / 2] }) },
                    { scaleX: prog.interpolate({ inputRange: [0, 1], outputRange: [0, ratio] }) },
                  ],
                }}
              />
            </View>
          </Animated.View>

          <Animated.View
            style={[s.face, { transform: [{ perspective: 1000 }, { rotateY: backRotate }] }]}
          >
            <HeroBackdrop dark={dark} still={reduce} />
            <Relieve dark={dark} still={reduce} />
            <View style={s.flipTag}>
              <Ionicons name="sync-outline" size={11} color={heroSec(dark)} />
              <Text style={s.flipTagText}>Volver</Text>
            </View>

            <View style={s.topRow}>
              <View>
                <Text style={[s.brand, { fontSize: 13 }]} numberOfLines={1}>6 MESES{proyeccion != null ? ' + PROYECCIÓN' : ''}</Text>
                <View style={s.avgRow}>
                  <Text style={s.metricLbl}>Promedio real</Text>
                  <Text style={s.metricVal}>{formatAmountShort(promedio, moneda)}</Text>
                </View>
              </View>
            </View>

            <View style={s.chartRow}>
              {(historial || []).map((h, idx) => {
                const actualH = Math.max(4, Math.round((h.total / maxValue) * CHART_HEIGHT));
                const projTotalH = h.esActual && proyeccion != null
                  ? Math.max(actualH, Math.round((proyeccion / maxValue) * CHART_HEIGHT))
                  : actualH;
                const projH = projTotalH - actualH;
                const grow = barAnims[idx % MAX_BARS];
                return (
                  <View key={idx} style={[s.barCol, { width: barWidth }]}>
                    <View style={s.barStack}>
                      <Animated.View
                        style={{
                          alignItems: 'center',
                          transform: [
                            { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [projTotalH / 2, 0] }) },
                            { scaleY: grow },
                          ],
                        }}
                      >
                        {projH > 0 && (
                          <View style={[s.barProjected, { height: projH }]} />
                        )}
                        <View style={[s.bar, h.esActual ? s.barCurrent : null, { height: actualH }]} />
                      </Animated.View>
                    </View>
                    <Text style={[s.mLabel, h.esActual && s.mLabelCurrent]}>{h.label}</Text>
                  </View>
                );
              })}
            </View>

            {isHoy && proyeccion != null && (
              <View style={s.footRow}>
                <View style={s.legendRow}>
                  <View style={s.legendItem}>
                    <View style={s.swatchSolid} />
                    <Text style={s.legendText}>Real</Text>
                  </View>
                  <View style={s.legendItem}>
                    <View style={s.swatchDashed} />
                    <Text style={s.legendText}>Proyectado</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.metricLbl}>Ritmo actual → fin de mes</Text>
                  <Text style={[s.metricVal, { color: fgColor }]}>{formatAmountShort(proyeccion, moneda)}</Text>
                </View>
              </View>
            )}
          </Animated.View>
        </Pressable>
      </Animated.View>

      <View style={s.hintRow}>
        <Ionicons name="finger-print-outline" size={12} color={dark ? colors.textSecondary.dark : colors.textSecondary.light} />
        <Text style={s.hintText}>Tocá la tarjeta para ver la tendencia y la proyección</Text>
      </View>
    </View>
  );
}

const styles = (dark) => {
  const fg = dark ? colors.onPrimary : '#F7F9F7';
  const sec = heroSec(dark);
  const fgA = (a) => fgOf(dark, a);
  const engrave = {
    textShadowColor: dark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: dark ? 0 : 2,
  };
  return StyleSheet.create({
  wrap: {
    aspectRatio: 1.586,
    width: '100%',
  },
  face: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.xl,
    paddingTop: 18, paddingHorizontal: 20, paddingBottom: 20,
    justifyContent: 'space-between',
    overflow: 'hidden',
    backgroundColor: heroBg(dark),
    backfaceVisibility: 'hidden',
    shadowColor: dark ? '#92FF5F' : '#0F3B27',
    shadowOpacity: dark ? 0.35 : 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  flipTag: {
    position: 'absolute', top: 12, right: 14, zIndex: 2,
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  flipTagText: { fontSize: 10, fontWeight: '800', color: sec, textTransform: 'uppercase', letterSpacing: 0.4 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', paddingRight: 74 },
  row1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row2: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  row3: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sub: { fontFamily: fonts.display, fontSize: 16, color: sec },
  hint2: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hint2Text: { fontSize: 12, fontWeight: '700', color: sec },
  brand: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.5, color: fg, ...engrave },
  avgRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  lbl: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, color: sec, fontWeight: '800' },
  amount: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, color: fg, letterSpacing: -0.5, ...engrave },
  amountRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  progTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, overflow: 'hidden' },
  otrasMonedas: { fontFamily: fonts.display, fontSize: 18, color: sec, marginTop: 4 },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  metricLbl: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, color: sec, fontWeight: '800', marginBottom: 2 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 12,
    borderRadius: 99, backgroundColor: dark ? '#0F3B27' : '#92FF5F',
  },
  chipText: { fontSize: 13, fontWeight: '800', color: dark ? '#F7F9F7' : '#0F3B27' },
  metricVal: { fontSize: 14, fontWeight: '800', color: fg },

  chartRow: { flexDirection: 'row', alignItems: 'flex-end' },
  barCol: { alignItems: 'center' },
  barStack: { height: CHART_HEIGHT, width: '100%', justifyContent: 'flex-end', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: fgA(0.3) },
  bar: { width: 18, borderRadius: 3, backgroundColor: fgA(0.32) },
  barCurrent: { backgroundColor: fg },
  barProjected: {
    width: 18, borderTopLeftRadius: 3, borderTopRightRadius: 3,
    borderWidth: 1.3, borderColor: fgA(0.85), borderStyle: 'dashed', borderBottomWidth: 0,
    backgroundColor: fgA(0.1),
  },
  mLabel: { fontSize: 8, fontWeight: '700', color: fgA(0.6), marginTop: 4, textTransform: 'uppercase' },
  mLabelCurrent: { color: fg },

  footRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: spacing.sm },
  legendRow: { flexDirection: 'row', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatchSolid: { width: 8, height: 8, borderRadius: 2, backgroundColor: fg },
  swatchDashed: { width: 8, height: 8, borderRadius: 2, backgroundColor: fgA(0.1), borderWidth: 1, borderColor: fgA(0.85), borderStyle: 'dashed' },
  legendText: { fontSize: 9, fontWeight: '700', color: fgA(0.72), textTransform: 'uppercase' },

  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm, marginBottom: spacing.xs },
  hintText: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
});
};
