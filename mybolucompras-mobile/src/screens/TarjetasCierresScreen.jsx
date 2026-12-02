import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, Alert, Animated, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { colors, fonts } from '../constants/theme';
import { useTarjetas } from '../hooks/useTarjetasMock'; // ponytail: mock; enchufar queries/useTarjetas al integrar
import TarjetaCarrusel from '../components/TarjetaCarrusel';
import CierreEditor, { GuardarBar } from '../components/CierreEditor';
import { SkeletonBox } from '../components/LoadingSkeleton';
import { cicloTarjeta } from '../utils/cicloTarjeta';

const same = (a, b) => a.cierreDia === b.cierreDia && a.vencDias === b.vencDias;

function Toast({ msg }) {
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!msg) return;
    o.setValue(0);
    Animated.sequence([
      Animated.timing(o, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(3200),
      Animated.timing(o, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [msg]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[st.toast, { opacity: o }]}>
      <Text style={{ color: '#fff', fontFamily: fonts.semibold, fontSize: 13 }}>{msg.t}</Text>
    </Animated.View>
  );
}

export default function TarjetasCierresScreen({ navigation }) {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { tarjetas, actualizar, loading, error, refetch } = useTarjetas();
  const [sel, setSel] = useState(0);
  const [drafts, setDrafts] = useState({}); // {id: {cierreDia, vencDias}} sin guardar
  const [ok, setOk] = useState(false);
  const [fallo, setFallo] = useState(null); // {msg, retry}
  const [toast, setToast] = useState(null);
  const okTimer = useRef(null);
  useEffect(() => () => clearTimeout(okTimer.current), []);

  const tx = dark ? colors.text.dark : colors.text.light;
  const mut = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const bg = dark ? colors.background.dark : colors.background.light;
  const surf = dark ? '#15472F' : colors.surface.light;
  const bd = dark ? '#2B6148' : colors.border.light;

  const t = tarjetas?.[Math.min(sel, (tarjetas?.length || 1) - 1)];
  const draft = t ? drafts[t.id] : null;
  const invalido = !!(draft && cicloTarjeta(draft, new Date()).error);

  const setDraft = useCallback(v => {
    setOk(false); setFallo(null);
    setDrafts(d => {
      const n = { ...d };
      if (same(v, t)) delete n[t.id]; else n[t.id] = { cierreDia: v.cierreDia, vencDias: v.vencDias };
      return n;
    });
  }, [t]);

  // Optimista: la UI ya muestra lo guardado; si falla, el hook revierte y el borrador sigue ahí.
  const correr = async (fn, id) => {
    setFallo(null); setOk(true);
    clearTimeout(okTimer.current);
    okTimer.current = setTimeout(() => setOk(false), 2200);
    try {
      await fn();
      setDrafts(d => { const n = { ...d }; delete n[id]; return n; });
    } catch {
      clearTimeout(okTimer.current); setOk(false);
      setFallo({ retry: () => correr(fn, id) });
      setToast({ t: 'No se pudo guardar. Se restauró el cierre anterior.' });
    }
  };

  const guardar = () => correr(() => actualizar(t.id, draft), t.id);

  const usarEnTodas = () => {
    const v = { cierreDia: draft?.cierreDia ?? t.cierreDia, vencDias: draft?.vencDias ?? t.vencDias };
    const distintas = tarjetas.some(o => o.id !== t.id && !same(o, v));
    // ponytail: actualizar por tarjeta; copiarATodas del mock lee un estado viejo. Con el servicio real, usar copiarATodas(id).
    const run = () => correr(() => Promise.all(tarjetas.map(o => actualizar(o.id, v))), t.id);
    if (!distintas) return run();
    Alert.alert('Usar en todas las tarjetas', `Algunas tarjetas tienen fechas distintas. Se reemplazarán por cierre el ${v.cierreDia} y vencimiento ${v.vencDias} días después.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Usar en todas', onPress: run },
    ]);
  };

  const vacia = !loading && !error && (!tarjetas || tarjetas.length === 0);
  const hdr = (
    <View style={st.header}>
      <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Volver" style={[st.back, { backgroundColor: surf, borderColor: bd }]}>
        <Ionicons name="arrow-back" size={18} color={tx} />
      </Pressable>
      <View>
        <Text accessibilityRole="header" style={{ color: tx, fontFamily: fonts.extrabold, fontSize: 22 }}>Tarjetas y cierres</Text>
        <Text style={{ color: mut, fontFamily: fonts.semibold, fontSize: 12 }}>Elegí una tarjeta y ajustá su ciclo</Text>
      </View>
    </View>
  );

  let body;
  if (loading) {
    const b = dark ? '#245440' : '#DCE8DF';
    body = (
      <View style={{ gap: 18 }}>
        <SkeletonBox style={{ height: 260, borderRadius: 24, backgroundColor: b }} />
        <View style={{ flexDirection: 'row', gap: 10 }}>{[0, 1, 2].map(i => <SkeletonBox key={i} style={{ flex: 1, height: 78, borderRadius: 16, backgroundColor: b }} />)}</View>
        <SkeletonBox style={{ height: 100, borderRadius: 20, backgroundColor: b }} />
        <SkeletonBox style={{ height: 380, borderRadius: 20, backgroundColor: b }} />
      </View>
    );
  } else if (error) {
    body = <Centro icon="cloud-offline-outline" titulo="No pudimos cargar tus tarjetas" cta="Reintentar" onPress={refetch} tx={tx} mut={mut} />;
  } else if (vacia) {
    body = <Centro icon="card-outline" titulo="Todavía no tenés tarjetas" sub="Agregá una para definir su cierre y vencimiento." cta="Agregar tu primera tarjeta"
      onPress={() => Alert.alert('Próximamente', 'El alta de tarjetas se habilita con el servicio de tarjetas.')} tx={tx} mut={mut} />;
  } else {
    body = (
      <View style={{ gap: 18 }}>
        <TarjetaCarrusel tarjetas={tarjetas} selected={sel} onSelect={i => { setSel(i); setOk(false); setFallo(null); }} drafts={drafts} dark={dark} />
        <CierreEditor key={t.id} tarjeta={t} draft={draft} dark={dark} onChange={setDraft}
          onDeshacer={() => setDrafts(d => { const n = { ...d }; delete n[t.id]; return n; })} onCopiarATodas={usarEnTodas} />
        {fallo && (
          <View style={[st.err, { borderColor: colors.error }]} accessibilityLiveRegion="polite">
            <Text style={{ color: dark ? colors.warn.dark : colors.warn.light, fontFamily: fonts.semibold, fontSize: 13, flex: 1 }}>No se pudo guardar el cierre.</Text>
            <Pressable onPress={fallo.retry} accessibilityRole="button" accessibilityLabel="Reintentar" hitSlop={8}>
              <Text style={{ color: tx, fontFamily: fonts.extrabold, fontSize: 13 }}>Reintentar</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  const mostrarGuardar = !loading && !error && !vacia;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: mostrarGuardar ? 110 + insets.bottom : 32 }} showsVerticalScrollIndicator={false}>
        {hdr}
        {body}
      </ScrollView>
      {mostrarGuardar && (
        <View style={[st.bar, { backgroundColor: bg, borderTopColor: bd, paddingBottom: 12 + insets.bottom }]}>
          <GuardarBar banco={t.banco} dirty={!!draft} ok={ok} invalido={invalido} onGuardar={guardar} dark={dark} />
        </View>
      )}
      <Toast msg={toast} />
    </SafeAreaView>
  );
}

function Centro({ icon, titulo, sub, cta, onPress, tx, mut }) {
  return (
    <View style={{ alignItems: 'center', gap: 12, paddingVertical: 56 }}>
      <Ionicons name={icon} size={56} color={mut} />
      <Text style={{ color: tx, fontFamily: fonts.extrabold, fontSize: 18, textAlign: 'center' }}>{titulo}</Text>
      {!!sub && <Text style={{ color: mut, fontFamily: fonts.semibold, fontSize: 13, textAlign: 'center' }}>{sub}</Text>}
      <Pressable onPress={onPress} accessibilityRole="button" style={st.cta}>
        <Text style={{ color: colors.onPrimary, fontFamily: fonts.extrabold, fontSize: 14 }}>{cta}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 44, height: 44, borderRadius: 9999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  err: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  cta: { height: 48, paddingHorizontal: 24, borderRadius: 9999, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  toast: { position: 'absolute', left: 20, right: 20, bottom: 100, backgroundColor: '#B83F14', borderRadius: 14, padding: 14 },
});
