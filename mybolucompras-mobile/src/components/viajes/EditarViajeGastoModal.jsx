// src/components/viajes/EditarViajeGastoModal.jsx
// Edición de un gasto de viaje (descripción, monto, moneda, fecha, división y etiqueta).
// RLS vg_update exige pagado_por = auth.uid(): solo se abre para gastos que pagó el usuario actual.
import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal, ScrollView,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius, typography } from '../../constants/theme';
import { toISODate, parseISODate, parseFecha, parsePrecio, getCurrencySymbol } from '../../utils/formatters';
import { useViajeGastoMutations } from '../../hooks/mutations/useViajeGastoMutations';
import { useConfiguracion } from '../../hooks/queries/useConfiguracion';
import { FEATURES } from '../../config/features';
import DateTimeField from '../common/DateTimeField';
import SplitPanel from './SplitPanel';

const MONEDAS = ['ARS', 'USD'];

const precioToText = (n) => {
  if (!n) return '';
  const r = Math.round(Number(n) * 100) / 100;
  return String(r).replace('.', ',');
};

export default function EditarViajeGastoModal({ visible, onClose, gasto, viaje, currentUserId, dark }) {
  const insets = useSafeAreaInsets();
  const { editar } = useViajeGastoMutations(viaje.id);
  const { mydata } = useConfiguracion();
  const etiquetas = mydata?.etiquetas || [];
  const participantes = viaje.participantes || [];

  const [objeto, setObjeto] = useState('');
  const [precioTxt, setPrecioTxt] = useState('');
  const [moneda, setMoneda] = useState('ARS');
  const [fecha, setFecha] = useState(null);
  const [etiqueta, setEtiqueta] = useState('');
  const [split, setSplit] = useState({ modoSplit: 'todos', participanteIds: [] });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible || !gasto) return;
    setObjeto(gasto.objeto || '');
    setPrecioTxt(precioToText(gasto.precio));
    setMoneda(gasto.moneda === 'USD' ? 'USD' : 'ARS');
    setFecha((gasto.fecha?.includes('/') ? parseFecha(gasto.fecha) : parseISODate(gasto.fecha)) || new Date());
    setEtiqueta(gasto.etiqueta || '');
    const validIds = (gasto.participantes || []).filter(id => participantes.some(p => p.userId === id));
    if (gasto.modoSplit === 'algunos') {
      setSplit({ modoSplit: 'algunos', participanteIds: validIds.includes(currentUserId) ? validIds : [currentUserId, ...validIds] });
    } else if (gasto.modoSplit === 'solo') {
      setSplit({ modoSplit: 'solo', participanteIds: [currentUserId] });
    } else {
      setSplit({ modoSplit: 'todos', participanteIds: participantes.map(p => p.userId) });
    }
    setError('');
  }, [visible, gasto?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const precio = parsePrecio(precioTxt);
  const saving = editar.isPending;

  const handleGuardar = async () => {
    if (saving) return;
    if (!(precio > 0)) { setError('Ingresá un monto mayor a 0.'); return; }
    if (!objeto.trim()) { setError('Poné una descripción.'); return; }
    if (split.modoSplit === 'algunos' && split.participanteIds.length < 2) {
      setError('Elegí con quién dividirlo.'); return;
    }
    setError('');
    try {
      await editar.mutateAsync({
        gastoId: gasto.id,
        gastoData: {
          objeto: objeto.trim(),
          precio: Math.round(precio * 100) / 100,
          fecha: fecha ? toISODate(fecha) : null,
          moneda,
          etiqueta: etiqueta.trim() || null,
        },
        splitConfig: split,
        viajeParticipantes: participantes,
      });
      onClose();
    } catch (err) {
      setError('No se pudieron guardar los cambios: ' + (err?.message || 'error desconocido'));
    }
  };

  const bg = dark ? colors.background.dark : '#fff';
  const textColor = dark ? colors.text.dark : colors.text.light;
  const subtextColor = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const inputBg = dark ? '#08261A' : '#F7F9F7';
  const border = dark ? colors.border.dark : colors.border.light;
  const placeholder = dark ? '#4F6F5E' : '#6F8F7E';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={styles.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Cerrar" />
          <View style={[styles.sheet, { backgroundColor: bg, paddingBottom: insets.bottom + spacing.md }]}>
            <View style={styles.handle} />
            <Text style={[styles.title, { color: textColor }]}>Editar gasto</Text>
            <Text style={[styles.subtitle, { color: subtextColor }]}>{viaje.emoji} {viaje.titulo}</Text>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={[styles.label, { color: subtextColor }]}>MONTO</Text>
              <View style={styles.row}>
                {FEATURES.viajeMoneda && (
                  <View style={[styles.curWrap, { borderColor: border, backgroundColor: inputBg }]}>
                    {MONEDAS.map(m => {
                      const on = moneda === m;
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => setMoneda(m)}
                          style={[styles.curBtn, on && styles.curBtnOn]}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: on }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '700', color: on ? colors.onPrimary : subtextColor }}>{m}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
                <View style={[styles.amountWrap, { backgroundColor: inputBg, borderColor: border }]}>
                  <Text style={[styles.sym, { color: subtextColor }]}>{getCurrencySymbol(moneda)}</Text>
                  <TextInput
                    style={[styles.amountInput, { color: textColor }]}
                    value={precioTxt}
                    onChangeText={t => { setPrecioTxt(t.replace(/[^\d.,]/g, '')); setError(''); }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={placeholder}
                    accessibilityLabel="Monto total"
                  />
                </View>
              </View>

              <Text style={[styles.label, { color: subtextColor }]}>DESCRIPCIÓN</Text>
              <TextInput
                style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: textColor }]}
                placeholder="Ej: Cena en la costanera"
                placeholderTextColor={placeholder}
                value={objeto}
                maxLength={80}
                onChangeText={t => { setObjeto(t); setError(''); }}
              />

              <Text style={[styles.label, { color: subtextColor }]}>FECHA</Text>
              <DateTimeField value={fecha} onChange={setFecha} dark={dark} placeholder="Fecha" style={{ marginBottom: spacing.md }} />

              {participantes.length > 1 && (
                <SplitPanel
                  participantes={participantes}
                  currentUserId={currentUserId}
                  value={split}
                  onChange={v => { setSplit(v); setError(''); }}
                  precio={precio}
                  dark={dark}
                />
              )}

              <Text style={[styles.label, { color: subtextColor }]}>
                ETIQUETA <Text style={{ textTransform: 'none', fontWeight: '400' }}>(opcional)</Text>
              </Text>
              {etiquetas.length > 0 ? (
                <View style={styles.tags}>
                  {etiquetas.map(t => {
                    const on = etiqueta === t.nombre;
                    return (
                      <TouchableOpacity
                        key={t.nombre}
                        onPress={() => setEtiqueta(v => (v === t.nombre ? '' : t.nombre))}
                        style={[styles.tag, { borderColor: on ? colors.primary : border, backgroundColor: on ? colors.primary : inputBg }]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <View style={[styles.tagDot, { backgroundColor: t.color || subtextColor }]} />
                        <Text style={{ fontSize: 13, fontWeight: '600', color: on ? colors.onPrimary : textColor }}>{t.nombre}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <TextInput
                  style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: textColor }]}
                  placeholder="Ej: Comida"
                  placeholderTextColor={placeholder}
                  value={etiqueta}
                  maxLength={30}
                  onChangeText={setEtiqueta}
                />
              )}

              {!!error && <Text style={styles.error}>{error}</Text>}

              <TouchableOpacity style={styles.btn} onPress={handleGuardar} disabled={saving}>
                {saving ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.btnText}>Guardar cambios</Text>}
              </TouchableOpacity>

              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={saving}>
                <Text style={{ color: subtextColor }}>Cancelar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.md, maxHeight: '90%' },
  handle: { width: 40, height: 4, backgroundColor: '#B7D3C2', borderRadius: 2, alignSelf: 'center', marginBottom: spacing.md },
  title: { ...typography.h2 },
  subtitle: { ...typography.caption, marginTop: 2, marginBottom: spacing.md },
  label: { ...typography.captionMed, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  curWrap: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, padding: 3 },
  curBtn: { paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.md - 2 },
  curBtnOn: { backgroundColor: colors.primary },
  amountWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md },
  sym: { fontSize: 18, fontWeight: '700', marginRight: 6 },
  amountInput: { flex: 1, fontSize: 22, fontWeight: '800', paddingVertical: 10 },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12, ...typography.body, marginBottom: spacing.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 12, borderRadius: 9999, borderWidth: 1 },
  tagDot: { width: 8, height: 8, borderRadius: 4 },
  error: { color: colors.error, fontSize: 13, marginBottom: spacing.sm },
  btn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginBottom: spacing.sm, marginTop: spacing.xs },
  btnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  cancelBtn: { alignItems: 'center', paddingVertical: 10 },
});
