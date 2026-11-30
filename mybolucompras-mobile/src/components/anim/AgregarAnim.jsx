import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/theme';
import useReduceMotion from './useReduceMotion';

const out = Easing.out(Easing.cubic);

const CREST = 26;     // altura de las olas chicas
const DOME = 120;     // altura del "hinchazón" central (nace del botón +)
const FRONT = 200;    // alto del frente líquido
const LIME = '#92FF5F';

// Revelado "ola": una ola lima nace del botón + y sube; detrás de ella el formulario queda
// al descubierto de abajo hacia arriba (ventana de recorte que sube y contra-traslada el
// contenido, todo con native driver). El frente se desvanece al llegar arriba.
export function LiquidReveal({ onDone, children }) {
  const reduce = useReduceMotion();
  const { width, height: H } = useWindowDimensions();
  const p = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const [done, setDone] = React.useState(false);

  useEffect(() => {
    if (reduce) { onDone?.(); return undefined; }
    const l = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    Animated.timing(p, { toValue: 1, duration: 1000, easing: Easing.bezier(0.33, 0, 0.1, 1), useNativeDriver: true })
      .start(() => { l.stop(); setDone(true); onDone?.(); });
    return () => l.stop();
  }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  if (reduce || done) return <View style={{ flex: 1 }}>{children}</View>;

  const sp = width / 5;
  const circles = Array.from({ length: 9 }, (_, i) => ({ h: i % 2 ? CREST * 0.55 : CREST, x: i * sp - sp }));
  const shift = wave.interpolate({ inputRange: [0, 1], outputRange: [0, -2 * sp] });
  const winY = p.interpolate({ inputRange: [0, 1], outputRange: [H, 0] });
  const innerY = p.interpolate({ inputRange: [0, 1], outputRange: [-H, 0] });
  const frontO = p.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  const domeO = p.interpolate({ inputRange: [0, 0.35, 0.6], outputRange: [1, 1, 0] });
  const dd = width * 1.2;

  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Animated.View style={{ flex: 1, overflow: 'hidden', transform: [{ translateY: winY }] }}>
        <Animated.View style={{ flex: 1, transform: [{ translateY: innerY }] }}>{children}</Animated.View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height: FRONT, opacity: frontO, transform: [{ translateY: winY }] }}>
        {/* cuerpo: lima que se disuelve hacia abajo */}
        <LinearGradient colors={[LIME, 'rgba(146,255,95,0.55)', 'rgba(146,255,95,0)']} style={{ position: 'absolute', left: 0, top: 0, width, height: FRONT }} />
        {/* olas chicas */}
        <View style={{ position: 'absolute', left: 0, top: -CREST, width, height: CREST + 2, overflow: 'hidden' }}>
          <Animated.View style={{ width, height: CREST + 2, transform: [{ translateX: shift }] }}>
            {circles.map(({ h, x }, i) => (
              <View key={i} style={{ position: 'absolute', left: x, top: CREST - h, width: sp * 1.2, height: sp * 1.2, borderRadius: sp, backgroundColor: LIME }} />
            ))}
          </Animated.View>
        </View>
        {/* hinchazón central: la gota que sale del botón */}
        <Animated.View style={{ position: 'absolute', left: 0, top: -DOME, width, height: DOME, overflow: 'hidden', opacity: domeO }}>
          <View style={{ position: 'absolute', left: (width - dd) / 2, top: 0, width: dd, height: dd, borderRadius: dd, backgroundColor: LIME }} />
        </Animated.View>
      </Animated.View>
    </View>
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
