import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/theme';
import useReduceMotion from './useReduceMotion';

const out = Easing.out(Easing.cubic);

// Apertura motion-graphic (1.1s), nace del botón "+" (centro-abajo):
// 3 ondas de choque (anillos) → disco lima que cubre la pantalla → "+" gigante que gira y se
// agranda → todo se desvanece revelando el formulario. Se desmonta solo.
export function OpenReveal() {
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  const [done, setDone] = React.useState(false);
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }).start(() => setDone(true));
  }, [v]);
  if (reduce || done) return null;
  const D = 64;
  const cx = width / 2;
  const cy = height - Math.max(insets.bottom, 14) - 38;
  const k = (Math.hypot(width, height) * 2) / D;
  const at = (inR, outR, ease) => v.interpolate({ inputRange: inR, outputRange: outR, easing: ease, extrapolate: 'clamp' });
  const base = { position: 'absolute', left: cx - D / 2, top: cy - D / 2, width: D, height: D, borderRadius: D / 2 };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
      {[0, 0.1, 0.2].map((d, i) => (
        <Animated.View
          key={i}
          style={[base, { borderWidth: 3, borderColor: i === 1 ? '#BFF2F0' : colors.primary,
            opacity: at([d, d + 0.5], [0.9, 0], out),
            transform: [{ scale: at([d, d + 0.5], [1, k * 0.55], out) }] }]}
        />
      ))}
      <Animated.View
        style={[base, { backgroundColor: colors.primary,
          opacity: at([0.05, 0.4, 1], [1, 1, 0], Easing.in(Easing.quad)),
          transform: [{ scale: at([0.05, 0.45], [1, k], Easing.inOut(Easing.cubic)) }] }]}
      />
      <Animated.View
        style={{ position: 'absolute', left: cx - 70, top: height / 2 - 70, width: 140, height: 140, alignItems: 'center', justifyContent: 'center',
          opacity: at([0.15, 0.3, 0.55, 0.75], [0, 1, 1, 0]),
          transform: [
            { scale: at([0.15, 0.75], [0.3, 1.6], out) },
            { rotate: at([0.15, 0.75], ['-90deg', '90deg'], Easing.inOut(Easing.cubic)) },
          ] }}
      >
        <Ionicons name="add" size={140} color="#0A2A1B" />
      </Animated.View>
    </View>
  );
}

// Contenido que entra con rebote: opacity 0→1, translateY 44→0, scale .94→1, 650ms.
export function EnterIn({ delay = 420, children, style }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 650, delay, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [v, delay]);
  if (reduce) return <View style={style}>{children}</View>;
  return (
    <Animated.View style={[style, {
      opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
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
