import React, { useRef, useEffect, useState, useMemo } from 'react';
import { View, Text, Pressable, Animated, PanResponder, Easing, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '../constants/theme';
import useReduceMotion from './anim/useReduceMotion';
import { cicloTarjeta, urgenciaVenc } from '../utils/cicloTarjeta';
import { estadoVenc, useVencEstados } from '../utils/vencimientoEstado';

// Degradés del board V2 Tarjetas. fg = color de texto sobre la tarjeta (contraste >= 4.5).
export const COLORES_TARJETA = {
  lima: { grad: ['#C4FFA0', '#92FF5F', '#6FE23F'], fg: '#0F3B27', pan: 'rgba(15,59,39,.14)', acc: '#92FF5F' },
  hielo: { grad: ['#E6FBFA', '#BFF2F0', '#8FDCD8'], fg: '#0F3B27', pan: 'rgba(15,59,39,.12)', acc: '#BFF2F0' },
  naranja: { grad: ['#FF9A6B', '#FF7036', '#E5531C'], fg: '#0F3B27', pan: 'rgba(15,59,39,.16)', acc: '#FF7036' },
  green: { grad: ['#1F6A46', '#0F3B27', '#0A2A1B'], fg: '#F7F9F7', pan: 'rgba(255,255,255,.09)', acc: '#92FF5F' },
};
export const colorTarjeta = t => COLORES_TARJETA[t?.color] || COLORES_TARJETA.lima;

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fechaCorta = d => `${d.getDate()} ${MES[d.getMonth()]}`;
const enDias = n => (n === 0 ? 'Cierra hoy' : `en ${n} ${n === 1 ? 'día' : 'días'}`);

const CARD_W = 300, CARD_H = 190, STEP = 118;
const OFFS = [-3, -2, -1, 0, 1, 2, 3];
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);

function RedLogo({ red, fg }) {
  if (red === 'mc' || red === 'mastercard') {
    return (
      <View style={{ width: 32, height: 20 }} accessibilityElementsHidden importantForAccessibility="no">
        <View style={[st.mc, { left: 0, backgroundColor: '#FF7036', opacity: 0.92 }]} />
        <View style={[st.mc, { right: 0, backgroundColor: '#F4C95D', opacity: 0.9 }]} />
      </View>
    );
  }
  return <Text style={{ color: fg, fontFamily: fonts.display, fontStyle: 'italic', fontSize: 15 }}>{red === 'amex' ? 'AMEX' : 'VISA'}</Text>;
}

const Dato = ({ l, v, c }) => (
  <View>
    <Text style={{ color: c, opacity: 0.75, fontSize: 8, fontFamily: fonts.extrabold, letterSpacing: 0.9 }}>{l}</Text>
    <Text style={{ color: c, fontFamily: fonts.display, fontSize: 16, lineHeight: 18 }}>{v}</Text>
  </View>
);

function Card({ t, i, pos, sel, editando, onPick }) {
  const c = colorTarjeta(t);
  useVencEstados();
  const x = cicloTarjeta(t, new Date());
  const urg = urgenciaVenc(x.diasAlProximoVenc, estadoVenc(t.id, x.proximoVencimiento) === 'pagado');
  const tf = out => pos.interpolate({ inputRange: OFFS.map(k => i + k), outputRange: out, extrapolate: 'clamp' });
  return (
    <Animated.View
      style={[st.card, {
        zIndex: 10 - Math.abs(i - sel),
        opacity: tf([0, 0.4, 0.72, 1, 0.72, 0.4, 0]),
        transform: [
          { perspective: 1200 },
          { translateX: tf(OFFS.map(k => -k * STEP)) },
          { rotateY: tf(OFFS.map(k => `${k * 38}deg`)) },
          { scale: tf([0.86, 0.86, 0.86, 1, 0.86, 0.86, 0.86]) },
        ],
      }]}
    >
      <Pressable
        onPress={onPick}
        accessibilityRole="button"
        accessibilityLabel={`${t.banco} terminada en ${t.ultimos4}`}
        accessibilityState={{ selected: i === sel }}
        style={{ flex: 1 }}
      >
        <LinearGradient colors={c.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.cardIn}>
          <LinearGradient colors={['rgba(255,255,255,.38)', 'rgba(255,255,255,0)']} start={{ x: 0.2, y: 0 }} end={{ x: 0.7, y: 0.6 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <View style={st.ring} pointerEvents="none" />
          <View style={st.row}>
            <Text style={{ color: c.fg, fontFamily: fonts.display, fontSize: 14 }}>{t.banco}</Text>
            <View style={st.rowGap}>
              {editando && i === sel && (
                <View style={[st.badge, { backgroundColor: c.fg }]}>
                  <Text style={{ color: c.acc, fontSize: 8, fontFamily: fonts.extrabold, letterSpacing: 0.4 }}>EDITANDO</Text>
                </View>
              )}
              <Ionicons name="wifi" size={16} color={c.fg} style={{ transform: [{ rotate: '90deg' }] }} />
            </View>
          </View>
          <View style={st.rowGap}>
            <View style={st.chip} />
            <Text style={{ color: c.fg, opacity: 0.85, fontSize: 12, fontFamily: fonts.extrabold, letterSpacing: 2.4 }}>{'•••• ' + t.ultimos4}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 8 }}>
            <View style={[st.pan, { backgroundColor: c.pan }]}>
              <Dato l="CIERRE" v={fechaCorta(x.proximoCierre)} c={c.fg} />
              <View style={{ width: 1, backgroundColor: c.fg, opacity: 0.22 }} />
              <Dato l="VENCE" v={fechaCorta(x.proximoVencimiento)} c={c.fg} />
              <View style={{ marginLeft: 'auto', alignSelf: 'center', alignItems: 'flex-end', gap: 3 }}>
                <Text style={{ color: c.fg, fontSize: 9, fontFamily: fonts.extrabold, textAlign: 'right' }}>{x.diasAlCierre === 0 ? 'Cierra hoy' : `Cierra ${enDias(x.diasAlCierre)}`}</Text>
                <View style={{ backgroundColor: urg.bg, borderRadius: 9999, paddingHorizontal: 7, paddingVertical: 2 }}>
                  <Text style={{ color: urg.fg, fontSize: 9, fontFamily: fonts.extrabold }}>{urg.texto}</Text>
                </View>
              </View>
            </View>
            <View style={{ justifyContent: 'flex-end', paddingBottom: 2 }}><RedLogo red={t.red} fg={c.fg} /></View>
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

// tarjetas: [{id, banco, red, ultimos4, color, cierreDia, vencDias}] (valores guardados).
// drafts: {id: {cierreDia, vencDias}} cambios sin guardar; los datos de la tarjeta se actualizan en vivo.
export default function TarjetaCarrusel({ tarjetas, selected = 0, onSelect, drafts = {}, dark = true }) {
  const reduce = useReduceMotion();
  const n = tarjetas.length;
  const pos = useRef(new Animated.Value(selected)).current;
  const selRef = useRef(selected);
  const [sel, setSel] = useState(selected);
  const live = useRef({});
  live.current = { n, reduce, onSelect };

  const goTo = (i) => {
    const { n: len, reduce: rm, onSelect: cb } = live.current;
    const k = Math.max(0, Math.min(len - 1, i));
    selRef.current = k;
    setSel(k);
    cb?.(k);
    if (rm) pos.setValue(k);
    else Animated.timing(pos, { toValue: k, duration: 700, easing: EASE, useNativeDriver: true }).start();
  };

  // Selección cambiada desde afuera.
  useEffect(() => { if (selected !== selRef.current) goTo(selected); }, [selected]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => pos.stopAnimation(),
    // sin setState por frame: el arrastre mueve el Animated.Value directo
    onPanResponderMove: (_, g) => pos.setValue(selRef.current - g.dx / STEP),
    onPanResponderRelease: (_, g) => {
      const i = selRef.current;
      goTo(Math.abs(g.dx) > 40 || Math.abs(g.vx) > 0.5 ? i + (g.dx < 0 ? 1 : -1) : i);
    },
    onPanResponderTerminate: () => goTo(selRef.current),
  }), []);

  const full = tarjetas.map(t => ({ ...t, ...drafts[t.id] }));

  return (
    <View style={[st.panel, { backgroundColor: dark ? '#15472F' : '#FFFFFF', borderColor: dark ? '#2B6148' : '#DCE8DF' }]}>
      {/* resplandor: una capa por tarjeta, crossfade por opacidad */}
      {full.map((t, i) => (
        <Animated.View key={t.id} pointerEvents="none" style={[st.glow, { opacity: pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }]}>
          <View style={[st.glowIn, { backgroundColor: colorTarjeta(t).acc, opacity: dark ? 0.12 : 0.2, width: 340, height: 340 }]} />
          <View style={[st.glowIn, { backgroundColor: colorTarjeta(t).acc, opacity: dark ? 0.18 : 0.28, width: 220, height: 220, top: 60 }]} />
        </Animated.View>
      ))}
      <View style={st.stage} {...pan.panHandlers}>
        {full.map((t, i) => (
          <Card key={t.id} t={t} i={i} pos={pos} sel={sel} editando={!!drafts[t.id]} onPick={() => goTo(i)} />
        ))}
      </View>
      {n > 1 && (
        <View style={st.dots}>
          {full.map((t, i) => (
            <Pressable key={t.id} onPress={() => goTo(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Elegir ${t.banco} terminada en ${t.ultimos4}`} accessibilityState={{ selected: i === sel }}
              style={[st.dot, { width: i === sel ? 22 : 8, backgroundColor: i === sel ? '#92FF5F' : (dark ? '#2B6148' : '#B9CFC0') }]} />
          ))}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  panel: { borderRadius: 24, borderWidth: 1, paddingTop: 18, paddingBottom: 14, overflow: 'hidden' },
  stage: { height: 220, alignItems: 'center' },
  glow: { position: 'absolute', top: 20, left: 0, right: 0, height: 340, alignItems: 'center' },
  glowIn: { position: 'absolute', borderRadius: 9999 },
  card: { position: 'absolute', top: 0, width: CARD_W, height: CARD_H, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,.3)', elevation: 8, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 10 } },
  cardIn: { flex: 1, padding: 16, justifyContent: 'space-between' },
  ring: { position: 'absolute', right: -59, top: -67, width: 202, height: 202, borderRadius: 9999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,.22)' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { height: 17, paddingHorizontal: 7, borderRadius: 9999, justifyContent: 'center' },
  chip: { width: 32, height: 24, borderRadius: 5, backgroundColor: '#E3C877' },
  pan: { flex: 1, flexDirection: 'row', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,.18)', paddingVertical: 7, paddingHorizontal: 10, gap: 12 },
  mc: { position: 'absolute', top: 0, width: 20, height: 20, borderRadius: 10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { height: 8, borderRadius: 9999 },
});
