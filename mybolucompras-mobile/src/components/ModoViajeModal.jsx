import React, { useState, useRef, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Animated, Easing, AccessibilityInfo } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useConfiguracionMutations } from '../hooks/mutations/useConfiguracionMutations';
import { navigate } from '../navigation/navigationRef';
import { colors, spacing, radius, typography, accentText } from '../constants/theme';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

const SWITCH_WIDTH = 68;
const SWITCH_HEIGHT = 36;
const THUMB_SIZE = 28;
const THUMB_TRAVEL = SWITCH_WIDTH - THUMB_SIZE - 8;
const HERO_H = 150;
const CLOUDS = [
  { w: 78, h: 20, top: 26, T: 15000, phase: 0.15, alpha: 0.22 },
  { w: 54, h: 15, top: 64, T: 10000, phase: 0.6, alpha: 0.3 },
  { w: 92, h: 22, top: 104, T: 19000, phase: 0.35, alpha: 0.16 },
];

// Cruza de un borde al otro y se reinicia; `phase` desfasa el arranque para que no vayan en bloque.
function drift(v, T, phase) {
  return Animated.sequence([
    Animated.timing(v, { toValue: 1, duration: T * (1 - phase), easing: Easing.linear, useNativeDriver: true }),
    Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      Animated.timing(v, { toValue: 1, duration: T, easing: Easing.linear, useNativeDriver: true }),
    ])),
  ]);
}

function TravelSwitch({ value, onValueChange, disabled, dark, reduced }) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;
  const thumbScale = useRef(new Animated.Value(1)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const first = useRef(true);

  useEffect(() => {
    Animated.spring(anim, { toValue: value ? 1 : 0, friction: 7, tension: 90, useNativeDriver: true }).start();
    if (first.current) { first.current = false; return; }
    if (reduced) return;
    Animated.sequence([
      Animated.spring(thumbScale, { toValue: 1.18, speed: 40, useNativeDriver: true }),
      Animated.spring(thumbScale, { toValue: 1, speed: 30, useNativeDriver: true }),
    ]).start();
    if (value) {
      ring.setValue(0);
      Animated.timing(ring, { toValue: 1, duration: 520, easing: EASE_OUT, useNativeDriver: true }).start();
    }
  }, [value]);

  const thumbTranslate = anim.interpolate({ inputRange: [0, 1], outputRange: [4, THUMB_TRAVEL + 4] });
  const iconRotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] });

  return (
    <View>
      <Animated.View
        pointerEvents="none"
        style={[
          s2.ring,
          {
            borderColor: colors.primary,
            opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] }) }],
          },
        ]}
      />
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={disabled}
        onPress={() => onValueChange(!value)}
        style={[s2.track, { backgroundColor: dark ? '#245440' : '#B7D3C2', opacity: disabled ? 0.6 : 1 }]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
          <LinearGradient
            colors={[colors.primary, colors.warning]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={s2.track}
          />
        </Animated.View>
        <Animated.View
          style={[
            s2.thumb,
            { backgroundColor: dark ? colors.surface.dark : '#fff', transform: [{ translateX: thumbTranslate }, { scale: thumbScale }] },
          ]}
        >
          <Animated.View style={{ transform: [{ rotate: iconRotate }] }}>
            <Ionicons name="airplane" size={15} color={value ? accentText(dark) : '#6F8F7E'} />
          </Animated.View>
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

const s2 = StyleSheet.create({
  track: {
    width: SWITCH_WIDTH,
    height: SWITCH_HEIGHT,
    borderRadius: SWITCH_HEIGHT / 2,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    width: SWITCH_WIDTH,
    height: SWITCH_HEIGHT,
    borderRadius: SWITCH_HEIGHT / 2,
    borderWidth: 2,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
});

export default function ModoViajeModal({ visible, viaje, onClose }) {
  const { dark } = useTheme();
  const { mydata } = useConfiguracion();
  const { actualizar } = useConfiguracionMutations();
  const s = styles(dark);

  const [activar, setActivar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [heroW, setHeroW] = useState(300);
  const [reduced, setReduced] = useState(false);

  const backdrop = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const stagger = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const fly = useRef(new Animated.Value(0)).current;
  const takeoff = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const clouds = useRef(CLOUDS.map(c => new Animated.Value(c.phase))).current;
  const sub = useRef(new Animated.Value(0)).current;
  const btnScale = useRef(new Animated.Value(1)).current;
  const loops = useRef([]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
  }, []);

  useEffect(() => {
    if (!visible) return;
    loops.current.forEach(a => a.stop());
    loops.current = [];
    takeoff.setValue(0);

    if (reduced) {
      backdrop.setValue(1); card.setValue(1);
      stagger.forEach(v => v.setValue(1));
      fly.setValue(0.5); glow.setValue(0.5);
      return;
    }

    backdrop.setValue(0); card.setValue(0);
    stagger.forEach(v => v.setValue(0));
    Animated.timing(backdrop, { toValue: 1, duration: 220, easing: EASE_OUT, useNativeDriver: true }).start();
    Animated.spring(card, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }).start();
    Animated.sequence([
      Animated.delay(120),
      Animated.stagger(70, stagger.map(v =>
        Animated.timing(v, { toValue: 1, duration: 380, easing: EASE_OUT, useNativeDriver: true }))),
    ]).start();

    const flight = Animated.loop(Animated.sequence([
      Animated.delay(450),
      Animated.timing(fly, { toValue: 1, duration: 3200, easing: EASE_IN_OUT, useNativeDriver: true }),
      Animated.delay(500),
      Animated.timing(fly, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    const sunGlow = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    fly.setValue(0);
    const cl = clouds.map((v, i) => { v.setValue(CLOUDS[i].phase); return drift(v, CLOUDS[i].T, CLOUDS[i].phase); });
    loops.current = [flight, sunGlow, ...cl];
    loops.current.forEach(a => a.start());

    return () => { loops.current.forEach(a => a.stop()); loops.current = []; };
  }, [visible, reduced]);

  useEffect(() => {
    Animated.timing(sub, { toValue: activar ? 1 : 0, duration: 200, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [activar]);

  if (!viaje) return null;

  const reveal = (v) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  });

  const handlePressIn = () => {
    Animated.timing(btnScale, { toValue: 0.97, duration: 110, easing: EASE_OUT, useNativeDriver: true }).start();
  };
  const handlePressOut = () => {
    Animated.timing(btnScale, { toValue: 1, duration: 140, easing: EASE_OUT, useNativeDriver: true }).start();
  };

  const handleConfirmar = async (overrideActivar) => {
    const activarFlag = overrideActivar !== undefined ? overrideActivar : activar;
    setLoading(true);
    try {
      if (activarFlag && !reduced) {
        // Despegue: el avión sale del cuadro antes de navegar al viaje.
        loops.current.forEach(a => a.stop());
        await new Promise(res => Animated.timing(takeoff, { toValue: 1, duration: 420, easing: Easing.bezier(0.5, 0, 0.9, 0.4), useNativeDriver: true }).start(res));
      }
      const promptedIds = [...new Set([...(mydata.modoViajePromptedIds || []), viaje.id])];
      await actualizar.mutateAsync({
        modoViajePromptedIds: promptedIds,
        ...(activarFlag ? { modoViajeActivo: true, modoViajeViajeId: viaje.id } : {}),
      });
      if (activarFlag) {
        navigate('ViajeDetail', { viajeId: viaje.id });
      }
    } catch (err) {
      // mutation already handles optimistic rollback — still log so failures
      // (e.g. Supabase schema cache not yet reloaded) aren't invisible
      console.warn('[ModoViaje] Error al guardar:', err?.message ?? err);
    } finally {
      setLoading(false);
      setActivar(false);
      onClose();
    }
  };

  const planeX = fly.interpolate({ inputRange: [0, 1], outputRange: [-110, heroW + 40] });
  const planeY = fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [58, 14, -14] });
  const planeOpacity = fly.interpolate({ inputRange: [0, 0.08, 0.9, 1], outputRange: [0, 1, 1, 0] });
  const takeoffX = takeoff.interpolate({ inputRange: [0, 1], outputRange: [0, heroW * 0.6] });
  const takeoffY = takeoff.interpolate({ inputRange: [0, 1], outputRange: [0, -HERO_H] });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={() => handleConfirmar(false)}
      statusBarTranslucent
    >
      <Animated.View style={[s.backdrop, { opacity: backdrop }]}>
        <Animated.View
          style={[
            s.card,
            {
              opacity: card,
              transform: [
                { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
                { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.93, 1] }) },
              ],
            },
          ]}
        >
          <View style={s.hero} onLayout={e => setHeroW(e.nativeEvent.layout.width)}>
            <LinearGradient colors={['#1F8A4D', '#0F5A33', '#0A2A1B']} style={StyleSheet.absoluteFill} />
            <Animated.View
              pointerEvents="none"
              style={[
                s.sun,
                {
                  opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] }),
                  transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.12] }) }],
                },
              ]}
            />
            {CLOUDS.map((c, i) => (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={{
                  position: 'absolute', top: c.top, width: c.w, height: c.h, borderRadius: c.h / 2,
                  backgroundColor: `rgba(255,255,255,${c.alpha})`,
                  transform: [{ translateX: clouds[i].interpolate({ inputRange: [0, 1], outputRange: [-c.w - 10, heroW + 10] }) }],
                }}
              />
            ))}
            <Animated.View
              pointerEvents="none"
              style={[s.planeWrap, { transform: [{ translateX: takeoffX }, { translateY: takeoffY }] }]}
            >
              <Animated.View
                style={{ opacity: planeOpacity, transform: [{ translateX: planeX }, { translateY: planeY }, { rotate: '-12deg' }] }}
              >
                <LinearGradient
                  colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.contrail}
                />
                <Ionicons name="airplane" size={38} color="#fff" />
              </Animated.View>
            </Animated.View>
          </View>

          <View style={s.body}>
            <Animated.Text style={[s.title, reveal(stagger[0])]}>¿Activar Modo Viaje?</Animated.Text>
            <Animated.Text style={[s.message, reveal(stagger[1])]}>
              {viaje.emoji} {viaje.titulo} ya empezó. Con Modo Viaje activado, la app te va a llevar directo a este viaje al abrirla.
            </Animated.Text>

            <Animated.View style={[{ width: '100%' }, reveal(stagger[2])]}>
              <View style={[s.switchRow, activar && s.switchRowActive]}>
                <View style={s.switchTexts}>
                  <Text style={s.switchLabel}>Activar Modo Viaje</Text>
                  <View style={s.subBox}>
                    <Animated.Text style={[s.switchSub, { opacity: sub.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
                      Desactivado
                    </Animated.Text>
                    <Animated.Text
                      style={[
                        s.switchSub, s.switchSubOn,
                        {
                          opacity: sub,
                          transform: [{ translateY: sub.interpolate({ inputRange: [0, 1], outputRange: [5, 0] }) }],
                        },
                      ]}
                    >
                      Se abre directo en el viaje
                    </Animated.Text>
                  </View>
                </View>
                <TravelSwitch value={activar} onValueChange={setActivar} disabled={loading} dark={dark} reduced={reduced} />
              </View>
            </Animated.View>

            <Animated.View style={[{ width: '100%' }, reveal(stagger[3])]}>
              <Animated.View style={{ transform: [{ scale: btnScale }] }}>
                <TouchableOpacity
                  style={s.primaryBtn}
                  onPress={() => handleConfirmar()}
                  onPressIn={handlePressIn}
                  onPressOut={handlePressOut}
                  activeOpacity={0.9}
                  disabled={loading}
                >
                  {loading
                    ? <ActivityIndicator size="small" color={colors.onPrimary} />
                    : <Text style={s.primaryBtnText}>Confirmar</Text>
                  }
                </TouchableOpacity>
              </Animated.View>
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = (dark) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: dark ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: dark ? colors.surface.dark : '#fff',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: dark ? 0.5 : 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  hero: { height: HERO_H, overflow: 'hidden' },
  sun: {
    position: 'absolute',
    top: -26,
    right: -14,
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: `${colors.warning}66`,
  },
  planeWrap: { position: 'absolute', left: 0, top: HERO_H / 2 - 19 },
  contrail: { position: 'absolute', left: -72, top: 18, width: 74, height: 2, borderRadius: 1 },
  body: {
    padding: spacing.lg + 4,
    paddingTop: spacing.lg,
    alignItems: 'center',
  },
  title: {
    ...typography.h2,
    color: dark ? colors.text.dark : colors.text.light,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  message: {
    ...typography.body,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: dark ? '#0F3826' : '#F7F9F7',
    marginBottom: spacing.lg,
  },
  switchRowActive: {
    borderColor: accentText(dark),
    backgroundColor: dark ? `${colors.primary}22` : `${colors.primary}12`,
  },
  switchTexts: { flex: 1, paddingRight: spacing.sm },
  switchLabel: {
    ...typography.bodyMed,
    color: dark ? colors.text.dark : colors.text.light,
  },
  subBox: { height: 16, marginTop: 2 },
  switchSub: {
    position: 'absolute',
    left: 0,
    fontSize: 12,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
  },
  switchSubOn: { color: accentText(dark), fontWeight: '700' },
  primaryBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  primaryBtnText: {
    ...typography.bodyMed,
    color: colors.onPrimary,
    fontWeight: '700',
  },
});
