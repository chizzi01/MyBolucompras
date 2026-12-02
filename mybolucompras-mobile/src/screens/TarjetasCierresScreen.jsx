import React, { useState, useRef, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, Alert, Animated, StyleSheet, TextInput, Modal } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { colors, fonts } from '../constants/theme';
import { useTarjetasUI as useTarjetas } from '../hooks/useTarjetasUI';
import TarjetaCarrusel, { COLORES_TARJETA } from '../components/TarjetaCarrusel';
import CierreEditor, { GuardarBar } from '../components/CierreEditor';
import { SkeletonBox } from '../components/LoadingSkeleton';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { BANCOS } from '../constants/catalogos';
import useReduceMotion from '../components/anim/useReduceMotion';

const same = (a, b) => a.cierreDia === b.cierreDia && a.vencDias === b.vencDias;

function Toast({ msg }) {
  const reduce = useReduceMotion();
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!msg) return;
    o.setValue(0);
    Animated.sequence([
      Animated.timing(o, { toValue: 1, duration: reduce ? 0 : 180, useNativeDriver: true }),
      Animated.delay(3200),
      Animated.timing(o, { toValue: 0, duration: reduce ? 0 : 250, useNativeDriver: true }),
    ]).start();
  }, [msg]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[st.toast, { opacity: o }]}>
      <Text style={{ color: '#fff', fontFamily: fonts.semibold, fontSize: 13 }}>{msg.t}</Text>
    </Animated.View>
  );
}

export default function TarjetasCierresScreen({ navigation, route }) {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { tarjetas, actualizar, agregar, editar, actualizarFechas, copiarATodas, borrar, loading, error, refetch } = useTarjetas();
  const [form, setForm] = useState(null); // null | 'nueva' | tarjeta en edición
  const tarjetaId = route?.params?.tarjetaId;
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

  // Entrada desde el Dashboard: abre con esa tarjeta seleccionada.
  useEffect(() => {
    const i = tarjetaId ? tarjetas?.findIndex(x => x.id === tarjetaId) : -1;
    if (i >= 0) setSel(i);
  }, [tarjetaId, tarjetas?.length]);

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
  const correr = async (fn, id, limpiar = true) => {
    setFallo(null); setOk(true);
    clearTimeout(okTimer.current);
    okTimer.current = setTimeout(() => setOk(false), 2200);
    try {
      await fn();
      if (limpiar) setDrafts(d => { const n = { ...d }; delete n[id]; return n; });
    } catch {
      clearTimeout(okTimer.current); setOk(false);
      setFallo({ retry: () => correr(fn, id, limpiar) });
      setToast({ t: 'No se pudo guardar. Se restauró el cierre anterior.' });
    }
  };

  const guardar = () => correr(() => actualizar(t.id, draft), t.id);

  const usarEnTodas = () => {
    const v = { cierreDia: draft?.cierreDia ?? t.cierreDia, vencDias: draft?.vencDias ?? t.vencDias };
    const distintas = tarjetas.some(o => o.id !== t.id && !same(o, v));
    const run = () => correr(() => copiarATodas(v), t.id);
    if (!distintas) return run();
    Alert.alert('Usar en todas las tarjetas', `Algunas tarjetas tienen fechas distintas. Se reemplazarán por cierre el ${v.cierreDia} y vencimiento ${v.vencDias} días después.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Usar en todas', onPress: run },
    ]);
  };

  const guardarFechas = f => correr(() => actualizarFechas(t.id, f), t.id, false);

  const eliminar = tj => Alert.alert('Eliminar tarjeta', `Se elimina ${tj.banco} •${tj.ultimos4}. Sus gastos quedan sin tarjeta y usan el cierre global.`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Eliminar', style: 'destructive', onPress: async () => {
      try {
        await borrar(tj.id);
        setForm(null); setSel(0);
        setDrafts(d => { const n = { ...d }; delete n[tj.id]; return n; });
      } catch (e) { setToast({ t: e?.message || 'No se pudo eliminar la tarjeta.' }); }
    } },
  ]);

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
      onPress={() => setForm('nueva')} tx={tx} mut={mut} />;
  } else {
    body = (
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Pressable onPress={() => setForm(t)} accessibilityRole="button" accessibilityLabel={`Editar tarjeta ${t.banco}`} hitSlop={8}
            style={[st.editBtn, { borderColor: bd }]}>
            <Ionicons name="create-outline" size={16} color={tx} />
            <Text style={{ color: tx, fontFamily: fonts.extrabold, fontSize: 13 }}>Editar</Text>
          </Pressable>
        </View>
        <TarjetaCarrusel tarjetas={tarjetas} selected={sel} onSelect={i => { setSel(i); setOk(false); setFallo(null); }} drafts={drafts} dark={dark} />
        <CierreEditor key={t.id} tarjeta={t} draft={draft} dark={dark} onChange={setDraft}
          onDeshacer={() => setDrafts(d => { const n = { ...d }; delete n[t.id]; return n; })} onCopiarATodas={usarEnTodas} onGuardarFechas={guardarFechas} />
        <Pressable onPress={() => setForm('nueva')} accessibilityRole="button" style={{ alignItems: 'center', padding: 12 }}>
          <Text style={{ color: tx, fontFamily: fonts.extrabold, fontSize: 13 }}>+ Agregar tarjeta</Text>
        </Pressable>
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
      {!!form && <TarjetaForm visible inicial={form && form !== 'nueva' ? form : null} onClose={() => setForm(null)} agregar={agregar} editar={editar} eliminar={eliminar} onError={m => setToast({ t: m })} tx={tx} mut={mut} bg={bg} bd={bd} />}
    </SafeAreaView>
  );
}

const REDES = [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'Amex']];
const VACIA = { banco: '', red: 'visa', ultimos4: '', alias: '', color: 'lima' };

// Alta (inicial = null) y edición. Bancos: los habilitados del usuario o el catálogo (sin 'Ninguno').
function TarjetaForm({ visible, inicial, onClose, agregar, editar, eliminar, onError, tx, mut, bg, bd }) {
  const { mydata } = useConfiguracion();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState(inicial ? { banco: inicial.banco, red: inicial.red || 'visa', ultimos4: inicial.ultimos4, alias: inicial.alias, color: inicial.color || 'lima' } : VACIA);
  const [busy, setBusy] = useState(false);
  const base = (mydata?.bancosHabilitados?.length ? mydata.bancosHabilitados : BANCOS).filter(b => b !== 'Ninguno');
  const bancos = f.banco && !base.includes(f.banco) ? [f.banco, ...base] : base;
  const ok = f.banco.trim() && /^\d{4}$/.test(f.ultimos4);
  const inp = { color: tx, borderColor: bd, borderWidth: 1, borderRadius: 12, padding: 12, fontFamily: fonts.semibold };
  const chip = act => ({ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 9999, borderWidth: 1, borderColor: act ? colors.primary : bd, backgroundColor: act ? colors.primary : 'transparent' });
  const lbl = { color: mut, fontFamily: fonts.bold, fontSize: 12 };
  const guardar = async () => {
    setBusy(true);
    try {
      const datos = { ...f, banco: f.banco.trim(), alias: f.alias.trim() };
      if (inicial) await editar(inicial.id, datos); else await agregar(datos);
      setF(VACIA); onClose();
    } catch (e) { onError(e?.message || 'No se pudo guardar la tarjeta.'); }
    setBusy(false);
  };
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.5)' }}>
        <ScrollView style={{ maxHeight: '90%', flexGrow: 0, backgroundColor: bg, borderTopLeftRadius: 24, borderTopRightRadius: 24 }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 20 + Math.max(insets.bottom, 16) }} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={{ color: tx, fontFamily: fonts.extrabold, fontSize: 18 }}>{inicial ? 'Editar tarjeta' : 'Agregar tarjeta'}</Text>
          <Text style={lbl}>Banco</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {bancos.map(b => (
              <Pressable key={b} onPress={() => setF({ ...f, banco: b })} accessibilityRole="button" accessibilityState={{ selected: f.banco === b }} style={chip(f.banco === b)}>
                <Text style={{ color: f.banco === b ? colors.onPrimary : tx, fontFamily: fonts.semibold }}>{b}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={lbl}>Red</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {REDES.map(([k, l]) => (
              <Pressable key={k} onPress={() => setF({ ...f, red: k })} accessibilityRole="button" accessibilityState={{ selected: f.red === k }} style={chip(f.red === k)}>
                <Text style={{ color: f.red === k ? colors.onPrimary : tx, fontFamily: fonts.semibold }}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput style={inp} placeholder="Últimos 4 dígitos" placeholderTextColor={mut} keyboardType="number-pad" maxLength={4} value={f.ultimos4} onChangeText={v => setF({ ...f, ultimos4: v.replace(/\D/g, '') })} />
          <TextInput style={inp} placeholder="Alias (opcional)" placeholderTextColor={mut} value={f.alias} onChangeText={v => setF({ ...f, alias: v })} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {Object.entries(COLORES_TARJETA).map(([k, c]) => (
              <Pressable key={k} onPress={() => setF({ ...f, color: k })} accessibilityRole="button" accessibilityLabel={`Color ${k}`}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.grad[1], borderWidth: 3, borderColor: f.color === k ? tx : 'transparent' }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <Pressable onPress={onClose} accessibilityRole="button" style={[st.cta, { marginTop: 0, flex: 1, backgroundColor: 'transparent', borderWidth: 1, borderColor: bd }]}>
              <Text style={{ color: tx, fontFamily: fonts.extrabold }}>Cancelar</Text>
            </Pressable>
            <Pressable onPress={guardar} disabled={!ok || busy} accessibilityRole="button" style={[st.cta, { marginTop: 0, flex: 1, opacity: ok && !busy ? 1 : 0.5 }]}>
              <Text style={{ color: colors.onPrimary, fontFamily: fonts.extrabold }}>Guardar</Text>
            </Pressable>
          </View>
          {!!inicial && (
            <Pressable onPress={() => eliminar(inicial)} accessibilityRole="button" style={{ alignItems: 'center', padding: 12 }}>
              <Text style={{ color: colors.error, fontFamily: fonts.extrabold, fontSize: 14 }}>Eliminar tarjeta</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </Modal>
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
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 9999, borderWidth: 1 },
  cta: { height: 48, paddingHorizontal: 24, borderRadius: 9999, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  toast: { position: 'absolute', left: 20, right: 20, bottom: 100, backgroundColor: '#B83F14', borderRadius: 14, padding: 14 },
});
