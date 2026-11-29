import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radius, fonts, typography } from '../constants/theme';
import { formatPrecioEuropeo } from '../utils/formatters';
import { formatAmountShort } from '../utils/proyeccion';

const CHART_HEIGHT = 54;
const FLIP_DURATION = 480;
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
function useDrift(duration, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay]);
  return v;
}
function HeroBackdrop({ dark }) {
  const c1 = dark ? 'rgba(255,255,255,0.35)' : 'rgba(146,255,95,0.18)';
  const c2 = dark ? 'rgba(15,59,39,0.08)' : 'rgba(146,255,95,0.10)';
  const a = useDrift(5200);
  const b = useDrift(6800, 600);
  const mv = (v, x, y, sc) => ({
    transform: [
      { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, sc] }) },
    ],
  });
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: -60, top: -70, width: 220, height: 220, borderRadius: 110, backgroundColor: c1 }, mv(a, -38, 30, 1.12)]} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 30, bottom: -90, width: 190, height: 190, borderRadius: 95, backgroundColor: c2 }, mv(b, 46, -26, 1.18)]} />
    </>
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
  const [flipped, setFlipped] = useState(false);
  const flipAnim = useRef(new Animated.Value(0)).current;

  const toggleFlip = () => {
    Animated.timing(flipAnim, {
      toValue: flipped ? 0 : 1,
      duration: FLIP_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    setFlipped(!flipped);
  };

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  const bajo = deltaPct != null && deltaPct <= 0;
  const fgColor = dark ? '#0F3B27' : '#F7F9F7';

  const maxValue = Math.max(1, ...(historial || []).map(h => h.total), proyeccion || 0);
  const barWidth = historial && historial.length ? `${Math.floor(100 / historial.length) - 4}%` : '10%';

  return (
    <View>
      <Pressable
        onPress={toggleFlip}
        style={({ pressed }) => [s.wrap, pressed && { transform: [{ scale: 0.98 }] }]}
      >
        <Animated.View
          style={[s.face, { transform: [{ perspective: 1000 }, { rotateY: frontRotate }] }]}
        >
          <HeroBackdrop dark={dark} />
          <View style={s.flipTag}>
            <Ionicons name="sync-outline" size={11} color={heroSec(dark)} />
            <Text style={s.flipTagText}>Tendencia</Text>
          </View>

          <View style={s.topRow}>
            <Text style={s.brand}>GASTO DEL MES</Text>
          </View>

          <View>
            <Text style={s.lbl}>
              Total gastado{isHoy ? ` · día ${dia} de ${diasEnMes}` : ''}
            </Text>
            <Text style={s.amount}>{formatPrecioEuropeo(totalActual, moneda)}</Text>
            {otrasMonedas && otrasMonedas.length > 0 && (
              <Text style={s.otrasMonedas}>
                {otrasMonedas.map(([m, total]) => `+ ${formatPrecioEuropeo(total, m)}`).join('   ')}
              </Text>
            )}
          </View>

          <View style={s.bottomRow}>
            {deltaPct == null ? <View /> : (
              <View style={s.chip}>
                <Ionicons name={bajo ? 'arrow-down' : 'arrow-up'} size={11} color={bajo ? (dark ? '#92FF5F' : '#1E7A3C') : '#FF7036'} />
                <Text style={s.chipText}>{Math.abs(Math.round(deltaPct))}% vs. {mesAnteriorLabel}</Text>
              </View>
            )}
            {disponible != null ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.metricLbl}>Dinero disponible</Text>
                <Text style={[s.metricVal, { fontSize: 16, color: disponible < 0 ? (dark ? '#B83F14' : '#FF7036') : fgColor }]}>
                  {formatAmountShort(disponible, moneda)}
                </Text>
              </View>
            ) : (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.metricLbl}>{isHoy ? `Mismo día, ${mesAnteriorLabel}` : `Total ${mesAnteriorLabel}`}</Text>
                <Text style={s.metricVal}>{formatAmountShort(totalComparable, moneda)}</Text>
              </View>
            )}
          </View>
        </Animated.View>

        <Animated.View
          style={[s.face, { transform: [{ perspective: 1000 }, { rotateY: backRotate }] }]}
        >
          <HeroBackdrop dark={dark} />
          <View style={s.flipTag}>
            <Ionicons name="sync-outline" size={11} color={heroSec(dark)} />
            <Text style={s.flipTagText}>Volver</Text>
          </View>

          <View style={s.topRow}>
            <View>
              <Text style={s.brand}>ÚLTIMOS 6 MESES{proyeccion != null ? ' + PROYECCIÓN' : ''}</Text>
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
              return (
                <View key={idx} style={[s.barCol, { width: barWidth }]}>
                  <View style={s.barStack}>
                    {projH > 0 && (
                      <View style={[s.barProjected, { height: projH }]} />
                    )}
                    <View style={[s.bar, h.esActual ? s.barCurrent : null, { height: actualH }]} />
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
  return StyleSheet.create({
  wrap: {
    aspectRatio: 1.586,
    width: '100%',
  },
  face: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.xl,
    padding: spacing.md,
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
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingRight: 74 },
  brand: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 0.5, color: fg },
  avgRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  lbl: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.8, color: sec, fontWeight: '800', marginBottom: 4 },
  amount: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, color: fg, letterSpacing: -0.5 },
  otrasMonedas: { fontFamily: fonts.display, fontSize: 18, color: sec, marginTop: 4 },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  metricLbl: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, color: sec, fontWeight: '800', marginBottom: 2 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 12,
    borderRadius: 99, backgroundColor: dark ? '#0F3B27' : '#92FF5F',
  },
  chipText: { fontSize: 13, fontWeight: '800', color: dark ? '#F7F9F7' : '#0F3B27' },
  metricVal: { fontSize: 14, fontWeight: '800', color: fg },

  chartRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  barCol: { alignItems: 'center' },
  barStack: { height: CHART_HEIGHT, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: 14, borderRadius: 3, backgroundColor: fgA(0.32) },
  barCurrent: { backgroundColor: fg },
  barProjected: {
    width: 14, borderTopLeftRadius: 3, borderTopRightRadius: 3,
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
