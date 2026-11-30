import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../constants/theme';
import useReduceMotion from './useReduceMotion';

const out = Easing.out(Easing.cubic);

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
