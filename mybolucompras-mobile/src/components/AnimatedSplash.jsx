import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Animated, Easing, StyleSheet, AccessibilityInfo } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from 'expo-font';
import { ArchivoBlack_400Regular } from '@expo-google-fonts/archivo-black';

// Pantalla de arranque propia (continúa el splash nativo, que es imagen fija).
// still=true → estado final sin animar (reducir movimiento, o pantallas de
// carga posteriores al overlay, para que no se reinicie la animación).
// leave=true → tras el mínimo de MIN_MS desde el montaje, fade de salida y onDone.
export const SPLASH_BG = '#012414'; // = fondo del PNG del logo y de app.json splash

const MIN_MS = 2200;
const LOGO = 220;
const K = LOGO / 1254; // px de pantalla por px del PNG
const LIME = '#92FF5F';
const WORD = 'BudgetBuddy'.split('');
// Barras del logo en coords del PNG (x, alto, top) — el PNG las trae, se tapan y se redibujan.
const BARS = [
  { x: 652, top: 716, h: 72 },
  { x: 724, top: 675, h: 113 },
  { x: 796, top: 625, h: 163 },
];
const BAR_W = 54;
const COVER = { x: 650, y: 620, w: 206, h: 174 };

const t = (v, to, duration, o = {}) =>
  Animated.timing(v, { toValue: to, duration, useNativeDriver: true, easing: Easing.out(Easing.cubic), ...o });

export default function AnimatedSplash({ still = false, leave = false, onDone }) {
  const [reduce, setReduce] = useState(false);
  const [fontOk] = useFonts({ ArchivoBlack_400Regular });
  const quiet = still || reduce;
  const f = quiet ? 1 : 0;
  const mounted = useRef(Date.now()).current;

  const logo = useRef(new Animated.Value(f)).current;
  const bars = useRef(BARS.map(() => new Animated.Value(f))).current;
  const letters = useRef(WORD.map(() => new Animated.Value(f))).current;
  const tag = useRef(new Animated.Value(f)).current;
  const prog = useRef(new Animated.Value(f)).current;
  const halo = useRef(new Animated.Value(0.6)).current;
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (still) return undefined;
    let cancelled = false;
    let anim;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (cancelled) return;
      if (r) { setReduce(true); [logo, tag, prog, ...bars, ...letters].forEach((v) => v.setValue(1)); return; }
      anim = Animated.parallel([
        t(logo, 1, 900, { easing: Easing.out(Easing.back(1.4)) }),
        ...bars.map((v, i) => t(v, 1, 520, { delay: 500 + i * 120, easing: Easing.out(Easing.back(1.8)) })),
        ...letters.map((v, i) => t(v, 1, 300, { delay: 900 + i * 60 })),
        t(tag, 1, 500, { delay: 1600 }),
        t(prog, 1, MIN_MS, { easing: Easing.inOut(Easing.cubic) }),
        Animated.loop(Animated.sequence([
          t(halo, 0.9, 1800, { easing: Easing.inOut(Easing.sin) }),
          t(halo, 0.35, 1800, { easing: Easing.inOut(Easing.sin) }),
        ])),
        ...rings.map((v, i) => Animated.sequence([
          Animated.delay(i * 350),
          Animated.loop(Animated.sequence([
            t(v, 1, 2100, { easing: Easing.out(Easing.quad) }),
            Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
          ])),
        ])),
      ]);
      anim.start();
    });
    return () => { cancelled = true; anim?.stop(); };
  }, [still]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!leave) return undefined;
    const id = setTimeout(
      () => Animated.timing(fade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => onDone?.()),
      Math.max(0, MIN_MS - (Date.now() - mounted)),
    );
    return () => clearTimeout(id);
  }, [leave]); // eslint-disable-line react-hooks/exhaustive-deps

  const lerp = (v, a, b) => v.interpolate({ inputRange: [0, 1], outputRange: [a, b] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.root, { opacity: fade }]} pointerEvents={still ? 'auto' : 'none'}>
      <View style={s.center}>
        <Animated.View style={[s.halo, { opacity: halo }]}>
          <LinearGradient colors={['rgba(146,255,95,0.45)', 'rgba(146,255,95,0)']} style={{ flex: 1, borderRadius: 160 }} />
        </Animated.View>
        {rings.map((v, i) => (
          <Animated.View
            key={i}
            style={[s.ring, { opacity: lerp(v, 0.55, 0), transform: [{ scale: lerp(v, 0.4, 1.5) }] }]}
          />
        ))}
        <Animated.View style={{ width: LOGO, height: LOGO, borderRadius: LOGO / 2, overflow: 'hidden', opacity: logo, transform: [{ translateY: lerp(logo, 14, 0) }, { scale: lerp(logo, 0.72, 1) }] }}>
          <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
          <View style={[s.cover, { left: COVER.x * K, top: COVER.y * K, width: COVER.w * K, height: COVER.h * K }]} />
          {BARS.map((b, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute', left: b.x * K, top: b.top * K, width: BAR_W * K, height: b.h * K,
                borderRadius: 18 * K * 1.5, overflow: 'hidden',
                transform: [{ translateY: lerp(bars[i], (b.h * K) / 2, 0) }, { scaleY: bars[i] }],
              }}
            >
              <LinearGradient colors={['#C4FFA0', LIME]} style={{ flex: 1 }} />
            </Animated.View>
          ))}
        </Animated.View>

        <View style={s.word}>
          {WORD.map((c, i) => (
            <Animated.Text
              key={i}
              style={[s.letter, { opacity: fontOk ? letters[i] : 0, transform: [{ translateY: lerp(letters[i], 10, 0) }] }]}
            >
              {c}
            </Animated.Text>
          ))}
        </View>
        <Animated.Text style={[s.tag, { opacity: tag, transform: [{ scaleX: lerp(tag, 0.88, 1) }] }]}>
          TUS GASTOS, CLAROS
        </Animated.Text>
      </View>

      <View style={s.progTrack}>
        <Animated.View style={[s.prog, { transform: [{ translateX: lerp(prog, -60, 0) }, { scaleX: prog }] }]} />
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: SPLASH_BG, alignItems: 'center', justifyContent: 'center', zIndex: 999 },
  center: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 320, height: 320, top: LOGO / 2 - 160 },
  ring: {
    position: 'absolute', width: LOGO, height: LOGO, borderRadius: LOGO / 2,
    top: 0, borderWidth: 1.5, borderColor: LIME,
  },
  logo: { width: LOGO, height: LOGO },
  cover: { position: 'absolute', backgroundColor: SPLASH_BG },
  word: { flexDirection: 'row', marginTop: 20 },
  letter: { fontFamily: 'ArchivoBlack_400Regular', fontSize: 34, color: '#F7F9F7' },
  tag: { marginTop: 8, fontSize: 13, fontWeight: '800', letterSpacing: 3, color: LIME },
  progTrack: { position: 'absolute', bottom: 64, width: 120, height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(146,255,95,0.18)' },
  prog: { width: 120, height: 3, backgroundColor: LIME },
});
