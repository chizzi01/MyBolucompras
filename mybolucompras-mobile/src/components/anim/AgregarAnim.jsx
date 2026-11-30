import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/theme';
import useReduceMotion from './useReduceMotion';

const out = Easing.out(Easing.cubic);

const CREST = 64;

// Una capa de líquido: cuerpo lima con cresta ondulada arriba y abajo (círculos que se
// desplazan en loop). Sube de abajo hacia arriba y sale por el techo (1.3s).
function LiquidLayer({ color, delay, width, height, onEnd }) {
  const rise = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 1300, delay, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(onEnd);
    const l = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [rise, wave, delay, onEnd]);
  const bodyH = height * 1.25;
  const y0 = height + CREST;
  const y1 = -(bodyH + CREST);
  const sp = width / 4;       // separación de crestas
  const n = Math.ceil(width / sp) + 4;
  const circles = Array.from({ length: n }, (_, i) => {
    const h = i % 2 ? CREST * 0.6 : CREST;   // altura de cada cresta
    return { h, x: i * sp - sp };
  });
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
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width, height: bodyH,
        transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [y0, y1] }) }] }}
    >
      <View style={{ position: 'absolute', left: 0, top: 0, width, height: bodyH, backgroundColor: color }} />
      <View style={{ position: 'absolute', left: 0, top: -CREST, width, height: CREST, overflow: 'hidden' }}>{row(true, shift)}</View>
      <View style={{ position: 'absolute', left: 0, top: bodyH, width, height: CREST, overflow: 'hidden' }}>{row(false, shiftRev)}</View>
    </Animated.View>
  );
}

// Apertura "líquido": dos capas lima (oscura adelantada, clara detrás) suben de abajo hacia
// arriba, cubren la pantalla y salen por arriba revelando el formulario.
export function OpenReveal() {
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const [done, setDone] = React.useState(false);
  const end = React.useCallback(() => setDone(true), []);
  if (reduce || done) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 50, overflow: 'hidden' }]}>
      <LiquidLayer color="#6FE23F" delay={0} width={width} height={height} />
      <LiquidLayer color="#92FF5F" delay={130} width={width} height={height} onEnd={end} />
    </View>
  );
}

// Contenido: aparece justo cuando el líquido cubre todo (~780ms) y el borde inferior lo revela.
export function EnterIn({ delay = 780, children, style }) {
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
