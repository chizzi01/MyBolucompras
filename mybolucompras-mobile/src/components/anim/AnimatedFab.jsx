import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../constants/theme';
import useReduceMotion from './useReduceMotion';

const SIZE = 64;
const CYCLE = 4200;
// 4 destellos: [dx, dy, color] hacia donde salen en el salto.
const SPARKS = [[-30, -34, '#92FF5F'], [30, -38, '#BFF2F0'], [-38, -8, '#CFF1D2'], [38, -12, '#92FF5F']];

// Botón "+" del bottom bar: idle en loop de 4.2s (squash → salto → aterriza → rebote),
// halo que respira y destellos. Todo con Animated nativo; con reduce-motion queda estático.
// Resplandor del botón: vive en el fondo de la barra (ver GlowBg); acá solo el disco.
export default function AnimatedFab({ onPress, style, borderColor }) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduce) { t.setValue(0); return undefined; }
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: CYCLE, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce, t]);

  const K = [0, 0.56, 0.62, 0.7, 0.8, 0.86, 0.92, 1];
  const translateY = t.interpolate({ inputRange: K, outputRange: [0, 0, 2, -20, 0, -5, 0, 0] });
  const scaleX = t.interpolate({ inputRange: K, outputRange: [1, 1, 1.14, 0.94, 1.1, 1, 1, 1] });
  const scaleY = t.interpolate({ inputRange: K, outputRange: [1, 1, 0.84, 1.1, 0.9, 1, 1, 1] });
  // El + es simétrico: gira 180° en el salto y resetea sin que se note.
  const rotate = t.interpolate({ inputRange: [0, 0.62, 0.8, 0.8001, 1], outputRange: ['0deg', '0deg', '180deg', '0deg', '0deg'] });

  const pressTo = (v) => Animated.timing(press, { toValue: v, duration: 120, useNativeDriver: true }).start();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => pressTo(0.9)}
      onPressOut={() => pressTo(1)}
      style={[styles.hit, style]}
      accessibilityRole="button"
      accessibilityLabel="Agregar gasto"
    >
      {!reduce && SPARKS.map(([dx, dy, c], i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[styles.spark, {
            opacity: t.interpolate({ inputRange: [0.62, 0.7, 0.82, 1], outputRange: [0, 1, 0, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0.62, 0.82], outputRange: [0, dx], extrapolate: 'clamp' }) },
              { translateY: t.interpolate({ inputRange: [0.62, 0.82], outputRange: [0, dy], extrapolate: 'clamp' }) },
            ],
          }]}
        >
          <Ionicons name="star" size={10} color={c} />
        </Animated.View>
      ))}
      <Animated.View style={[styles.disc, { borderColor }, { transform: [{ translateY }, { scaleX }, { scaleY }, { scale: press }] }]}>
        <LinearGradient colors={['#C4FFA0', '#92FF5F', '#6FE23F']} style={StyleSheet.absoluteFill} />
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Ionicons name="add" size={32} color={colors.onPrimary} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { position: 'absolute', width: SIZE + 24, height: SIZE + 24, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
  disc: {
    width: SIZE, height: SIZE, borderRadius: 999, borderWidth: 5, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', elevation: 12,
  },
});

// Luz difusa detrás del "+": círculos concéntricos muy tenues (sin gradiente radial en RN)
// que respiran. Va DENTRO de la píldora (overflow hidden), nunca sobresale de la barra.
export function GlowBg({ radius = 30 }) {
  const reduce = useReduceMotion();
  const g = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) { g.setValue(0.5); return undefined; }
    const l = Animated.loop(Animated.sequence([
      Animated.timing(g, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(g, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, [reduce, g]);
  const op = g.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View style={{ opacity: op, alignItems: 'center', justifyContent: 'center' }}>
        {[190, 160, 132, 108, 88].map(d => (
          <View key={d} style={{ position: 'absolute', width: d, height: d, borderRadius: d, backgroundColor: 'rgba(146,255,95,0.045)' }} />
        ))}
      </Animated.View>
    </View>
  );
}
