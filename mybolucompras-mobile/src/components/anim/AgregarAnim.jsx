import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/theme';
import useReduceMotion from './useReduceMotion';

const out = Easing.out(Easing.cubic);

const CREST = 64;
const BTN_D = 64;

// Capa de líquido: una gota nace del botón "+" y se expande; detrás sube el cuerpo lima con
// cresta ondulada arriba y abajo (círculos en loop) desde la altura del botón, cubre la
// pantalla y sale por arriba. `delay` escalona las capas.
function LiquidLayer({ color, delay, width, height, cx, cy, onEnd }) {
  const blob = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(blob, { toValue: 1, duration: 550, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.timing(rise, { toValue: 1, duration: 1000, delay: delay + 220, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(onEnd);
    const l = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [blob, rise, wave, delay, onEnd]);
  const bodyH = height * 1.25;
  const y0 = cy + CREST;
  const y1 = -(bodyH + CREST);
  const sp = width / 4;
  const n = Math.ceil(width / sp) + 4;
  const circles = Array.from({ length: n }, (_, i) => ({ h: i % 2 ? CREST * 0.6 : CREST, x: i * sp - sp }));
  const shift = wave.interpolate({ inputRange: [0, 1], outputRange: [0, -2 * sp] });
  const shiftRev = wave.interpolate({ inputRange: [0, 1], outputRange: [-2 * sp, 0] });
  const row = (isTop, tx) => (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width, height: CREST, transform: [{ translateX: tx }] }}>
      {circles.map(({ h, x }, i) => {
        const d = sp * 1.2;
        return (
          <View key={i} style={{ position: 'absolute', left: x, width: d, height: d, borderRadius: d, backgroundColor: color,
            top: isTop ? CREST - h : h - d }} />
        );
      })}
    </Animated.View>
  );
  const kBlob = (width * 1.7) / BTN_D;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: cx - BTN_D / 2, top: cy - BTN_D / 2, width: BTN_D, height: BTN_D, borderRadius: BTN_D / 2, backgroundColor: color,
          opacity: blob.interpolate({ inputRange: [0, 0.01], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ scale: blob.interpolate({ inputRange: [0, 1], outputRange: [0.9, kBlob] }) }] }}
      />
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, width, height: bodyH,
          opacity: rise.interpolate({ inputRange: [0, 0.01], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [y0, y1] }) }] }}
      >
        <View style={{ position: 'absolute', left: 0, top: 0, width, height: bodyH, backgroundColor: color }} />
        <View style={{ position: 'absolute', left: 0, top: -CREST, width, height: CREST, overflow: 'hidden' }}>{row(true, shift)}</View>
        <View style={{ position: 'absolute', left: 0, top: bodyH, width, height: CREST, overflow: 'hidden' }}>{row(false, shiftRev)}</View>
      </Animated.View>
    </>
  );
}

// Apertura "líquido" desde el botón "+": dos capas lima (oscura adelante, clara detrás).
// Llama onDone al terminar (o de inmediato con reduce-motion) → ahí se abre el teclado.
export function OpenReveal({ onDone }) {
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [done, setDone] = React.useState(false);
  const end = React.useCallback(() => setDone(true), []);
  useEffect(() => { if (done || reduce) onDone?.(); }, [done, reduce, onDone]);
  if (reduce || done) return null;
  const cx = width / 2;
  const cy = height - Math.max(insets.bottom, 14) - 38;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 50, overflow: 'hidden' }]}>
      <LiquidLayer color="#6FE23F" delay={0} width={width} height={height} cx={cx} cy={cy} />
      <LiquidLayer color="#92FF5F" delay={130} width={width} height={height} cx={cx} cy={cy} onEnd={end} />
    </View>
  );
}

// Contenido: aparece justo cuando el líquido cubre todo (~780ms) y el borde inferior lo revela.
export function EnterIn({ delay = 900, children, style }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 500, delay, easing: out, useNativeDriver: true }).start();
  }, [v, delay]);
  if (reduce) return <View style={style}>{children}</View>;
  return (
    <Animated.View style={[style, {
      opacity: v.interpolate({ inputRange: [0, 0.2], outputRange: [0, 1], extrapolate: 'clamp' }),
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
    }]}>
      {children}
    </Animated.View>
  );
}

const CONFETTI = ['#92FF5F', '#FF7036', '#BFF2F0', '#CFF1D2'];

// Check + confeti en abanico al guardar; llama onDone a los 1.3s. Va sobre la pantalla.
export function SaveSuccess({ onDone }) {
  const reduce = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const parts = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const ang = (-160 + (140 * i) / 15) * (Math.PI / 180);
    const dist = 90 + ((i * 37) % 80);
    return { dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, rot: ((i * 53) % 360) - 180, c: CONFETTI[i % 4], round: i % 3 === 0, s: 7 + (i % 3) * 2 };
  }), []);
  useEffect(() => {
    Animated.timing(pop, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
    if (!reduce) Animated.timing(burst, { toValue: 1, duration: 950, easing: out, useNativeDriver: true }).start();
    const id = setTimeout(onDone, reduce ? 700 : 1300);
    return () => clearTimeout(id);
  }, [pop, burst, reduce, onDone]);
  return (
    <View style={styles.overlay}>
      <View style={styles.center}>
        {!reduce && parts.map((p, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', width: p.s, height: p.s, borderRadius: p.round ? p.s : 2, backgroundColor: p.c,
              opacity: burst.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
                { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] }) },
              ],
            }}
          />
        ))}
        <Animated.View style={[styles.disc, { transform: [{ scale: pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.4, 1.18, 1] }) }] }]}>
          <Ionicons name="checkmark" size={34} color={colors.onPrimary} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(8,38,26,0.86)', alignItems: 'center', justifyContent: 'center', zIndex: 60 },
  center: { alignItems: 'center', justifyContent: 'center' },
  disc: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
