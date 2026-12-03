// src/components/viajes/ViajeNotasTab.jsx
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { viajeNotasService } from '../../services/viajeNotasService';
import { useViajeNotas } from '../../hooks/queries/useViajeNotas';
import { useViajeNotasMutations } from '../../hooks/mutations/useViajeNotasMutations';
import { colors, spacing, radius, typography, accentText } from '../../constants/theme';

const PARTICIPANT_COLORS = ['#2E9B4F', '#3FB6B0', '#F59E0B', '#FF7036', '#8B5CF6', '#EC4899'];

const norm = (t) => (t ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default function ViajeNotasTab({ viaje, dark }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const bg = dark ? colors.background.dark : colors.background.light;
  const surfaceBg = dark ? '#0F3826' : '#fff';
  const textColor = dark ? colors.text.dark : colors.text.light;
  const subtextColor = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const border = dark ? colors.border.dark : colors.border.light;

  const [nuevoItem, setNuevoItem] = useState('');
  const [nuevaNota, setNuevaNota] = useState('');
  const [showItemInput, setShowItemInput] = useState(false);
  const [showNotaInput, setShowNotaInput] = useState(false);
  const [checklistTab, setChecklistTab] = useState('general');
  const [qItem, setQItem] = useState('');

  const activo = viaje.estado === 'activo';
  const { checklist, notas, loading } = useViajeNotas(viaje.id);
  const { agregarItem, toggleItem, eliminarItem, agregarNota, eliminarNota } = useViajeNotasMutations(viaje.id);

  useEffect(() => {
    const channel = viajeNotasService.subscribeChecklist(viaje.id, () => {
      queryClient.invalidateQueries({ queryKey: ['viaje-checklist', viaje.id] });
    });
    return () => { channel.unsubscribe(); };
  }, [viaje.id, queryClient]);

  const handleToggle = (item) => {
    const marcar = !(item.completadosPor ?? []).includes(user?.id);
    toggleItem.mutate({ itemId: item.id, userId: user?.id, marcar });
  };

  const handleAgregarItem = () => {
    if (!nuevoItem.trim()) return;
    if (checklist.some(i => i.tipo === checklistTab && norm(i.texto) === norm(nuevoItem))) {
      Alert.alert('Ya está en la lista', `"${nuevoItem.trim()}" ya existe en ${checklistTab === 'general' ? 'la lista del grupo' : 'tu lista'}.`);
      return;
    }
    agregarItem.mutate({ texto: nuevoItem.trim(), tipo: checklistTab }, {
      onSuccess: () => { setNuevoItem(''); setShowItemInput(false); },
      onError: (err) => Alert.alert('Error', err.message),
    });
  };

  const handleEliminarItem = (id) => eliminarItem.mutate(id);

  const handleAgregarNota = () => {
    if (!nuevaNota.trim()) return;
    agregarNota.mutate(nuevaNota.trim(), {
      onSuccess: () => { setNuevaNota(''); setShowNotaInput(false); },
      onError: (err) => Alert.alert('Error', err.message),
    });
  };

  const handleEliminarNota = (id) => eliminarNota.mutate(id);

  const participantColor = (userId) => {
    const idx = viaje.participantes.findIndex(p => p.userId === userId);
    return PARTICIPANT_COLORS[Math.max(0, idx) % PARTICIPANT_COLORS.length];
  };

  const sectionHeader = (title, onAdd) => (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionLabel, { color: subtextColor }]}>{title}</Text>
      {activo && (
        <TouchableOpacity onPress={onAdd}>
          <Ionicons name="add-circle-outline" size={22} color={accentText(dark)} />
        </TouchableOpacity>
      )}
    </View>
  );

  const isDone = (item) => item.tipo === 'personal'
    ? (item.completadosPor ?? []).includes(user?.id)
    : viaje.participantes.length > 0 && viaje.participantes.every(p => (item.completadosPor ?? []).includes(p.userId));
  const lista = checklist.filter(i => i.tipo === checklistTab);
  const qi = norm(nuevoItem) || norm(qItem);
  const listaFiltrada = qi ? lista.filter(i => norm(i.texto).includes(qi)) : lista;
  const yaExiste = !!norm(nuevoItem) && lista.some(i => norm(i.texto) === norm(nuevoItem));
  const hechos = lista.filter(isDone).length;
  const pct = lista.length ? Math.round((hechos / lista.length) * 100) : 0;
  const countTipo = (k) => checklist.filter(i => i.tipo === k).length;

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: bg }}>
        <ActivityIndicator color={accentText(dark)} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={{ padding: spacing.md, paddingBottom: showItemInput || showNotaInput ? 320 : 40 }} keyboardShouldPersistTaps="handled">
      <View style={[styles.cardHead, { backgroundColor: surfaceBg }]}>
        <View style={styles.headRow}>
          <Ionicons name="list-outline" size={18} color={accentText(dark)} />
          <Text style={[styles.headTitle, { color: textColor }]}>Qué llevar</Text>
          <Text style={[styles.headAside, { color: subtextColor }]}>{hechos}/{lista.length} listos</Text>
          {activo && (
            <TouchableOpacity onPress={() => setShowItemInput(v => !v)} hitSlop={8}>
              <Ionicons name={showItemInput ? 'close-circle' : 'add-circle'} size={26} color={accentText(dark)} />
            </TouchableOpacity>
          )}
        </View>
        <View style={[styles.progressBg, { backgroundColor: dark ? '#245440' : '#DCE8DF' }]}>
          <View style={[styles.progressFill, { width: `${pct}%` }]} />
        </View>
        <View style={[styles.seg, { backgroundColor: bg, borderColor: border }]}>
          {[['general', 'Del grupo'], ['personal', 'Mía']].map(([k, label]) => {
            const on = checklistTab === k;
            return (
              <TouchableOpacity
                key={k}
                style={[styles.segBtn, on && styles.checklistTabBtnActive]}
                onPress={() => { setChecklistTab(k); setShowItemInput(false); setNuevoItem(''); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.checklistTabText, { color: subtextColor }, on && styles.checklistTabTextActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {label} {countTipo(k)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {showItemInput && yaExiste && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
          <Ionicons name="alert-circle" size={15} color={colors.error} />
          <Text style={{ color: colors.error, fontSize: 13, fontWeight: '700' }}>Ya está en la lista</Text>
        </View>
      )}

      {showItemInput && activo && (
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: dark ? '#08261A' : '#F7F9F7', borderColor: border, color: textColor }]}
            placeholder={checklistTab === 'general' ? 'Ej: Protector solar...' : 'Ej: Mi pasaporte...'}
            placeholderTextColor={subtextColor}
            value={nuevoItem}
            onChangeText={setNuevoItem}
            onSubmitEditing={handleAgregarItem}
            autoFocus
          />
          <TouchableOpacity style={styles.addBtn} onPress={handleAgregarItem} disabled={agregarItem.isPending}>
            {agregarItem.isPending ? <ActivityIndicator color={colors.onPrimary} size="small" /> : <Ionicons name="checkmark" size={18} color={colors.onPrimary} />}
          </TouchableOpacity>
        </View>
      )}

      {lista.length > 0 && (
        <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm, backgroundColor: surfaceBg, borderColor: border }]}>
          <Ionicons name="search" size={16} color={subtextColor} />
          <TextInput
            style={{ flex: 1, color: textColor, padding: 0 }}
            placeholder="Buscar en la lista"
            placeholderTextColor={subtextColor}
            value={qItem}
            onChangeText={setQItem}
            returnKeyType="search"
          />
          {!!qItem && (
            <TouchableOpacity onPress={() => setQItem('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={subtextColor} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {listaFiltrada.map(item => {
        const esPersonal = item.tipo === 'personal';
        const completadosPor = item.completadosPor ?? [];
        const completadoPorMi = completadosPor.includes(user?.id);
        const pendientes = esPersonal ? [] : viaje.participantes.filter(p => !completadosPor.includes(p.userId));
        const todosCompletaron = esPersonal ? completadoPorMi : (viaje.participantes.length > 0 && pendientes.length === 0);
        const alguienMarcó = completadosPor.length > 0;

        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.checkItem, { backgroundColor: surfaceBg }]}
            onPress={() => handleToggle(item)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={todosCompletaron ? 'checkmark-circle' : completadoPorMi ? 'checkmark-circle-outline' : 'ellipse-outline'}
              size={22}
              color={todosCompletaron || completadoPorMi ? '#10B981' : subtextColor}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.checkText, { color: todosCompletaron ? subtextColor : textColor, textDecorationLine: todosCompletaron ? 'line-through' : 'none' }]}>
                {item.texto}
              </Text>
              {!esPersonal && !todosCompletaron && alguienMarcó && (
                <Text style={styles.esperando}>
                  Esperando a: {pendientes.map(p => p.nombre.split(' ')[0]).join(', ')}
                </Text>
              )}
            </View>
            {!esPersonal && <Text style={[styles.autor, { color: subtextColor }]}>{item.autorNombre.split(' ')[0]}</Text>}
            {item.createdBy === user?.id && activo && (
              <TouchableOpacity onPress={() => handleEliminarItem(item.id)}>
                <Ionicons name="trash-outline" size={16} color={colors.error} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        );
      })}

      {listaFiltrada.length === 0 && (
        <View style={styles.emptyBox}>
          <Ionicons name="checkbox-outline" size={30} color={subtextColor} />
          <Text style={[styles.checklistEmpty, { color: subtextColor }]}>
            {lista.length > 0 ? 'Ningún ítem coincide' : checklistTab === 'general' ? 'Nada en la lista del grupo todavía' : 'Nada en tu lista todavía'}
          </Text>
        </View>
      )}

      <View style={{ height: spacing.lg }} />

      {sectionHeader('Notas del grupo', () => setShowNotaInput(v => !v))}

      {showNotaInput && activo && (
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: dark ? '#08261A' : '#F7F9F7', borderColor: border, color: textColor }]}
            placeholder="Escribe una nota..."
            placeholderTextColor={subtextColor}
            value={nuevaNota}
            onChangeText={setNuevaNota}
            multiline
            autoFocus
          />
          <TouchableOpacity style={styles.addBtn} onPress={handleAgregarNota} disabled={agregarNota.isPending}>
            {agregarNota.isPending ? <ActivityIndicator color={colors.onPrimary} size="small" /> : <Ionicons name="checkmark" size={18} color={colors.onPrimary} />}
          </TouchableOpacity>
        </View>
      )}

      {notas.map(nota => (
        <View key={nota.id} style={[styles.notaCard, { backgroundColor: surfaceBg }]}>
          <View style={styles.notaHeader}>
            <View style={[styles.notaAvatar, { backgroundColor: participantColor(nota.createdBy) }]}>
              <Text style={styles.notaAvatarTxt}>{nota.autorNombre?.[0]?.toUpperCase()}</Text>
            </View>
            <Text style={[styles.notaAutor, { color: textColor }]} numberOfLines={1}>{nota.autorNombre}</Text>
            <Text style={[styles.notaTs, { color: subtextColor }]}>
              {new Date(nota.createdAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
            </Text>
            {nota.createdBy === user?.id && activo && (
              <TouchableOpacity onPress={() => handleEliminarNota(nota.id)}>
                <Ionicons name="trash-outline" size={16} color={colors.error} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={[styles.notaTexto, { color: textColor }]}>{nota.texto}</Text>
        </View>
      ))}
      {notas.length === 0 && (
        <View style={styles.emptyBox}>
          <Ionicons name="document-text-outline" size={30} color={subtextColor} />
          <Text style={[styles.checklistEmpty, { color: subtextColor }]}>Todavía no hay notas</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  sectionLabel: { ...typography.captionMed, fontSize: 13 },
  cardHead: { borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm, gap: spacing.sm },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headTitle: { ...typography.bodyBold, flex: 1 },
  headAside: { fontSize: 12, fontWeight: '700' },
  progressBg: { height: 6, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 4, backgroundColor: '#10B981' },
  seg: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 22, borderWidth: 1 },
  segBtn: { flex: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { alignItems: 'center', gap: 6, paddingVertical: spacing.lg },
  notaAvatar: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  notaAvatarTxt: { color: '#fff', fontSize: 11, fontWeight: '800' },
  inputRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10, ...typography.body },
  addBtn: { backgroundColor: colors.primary, borderRadius: radius.md, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: 12, borderRadius: radius.md, marginBottom: 6 },
  checkText: { ...typography.body },
  esperando: { fontSize: 11, color: '#F59E0B', marginTop: 2 },
  autor: { fontSize: 11 },
  checklistTabsRow: { flexDirection: 'row', gap: 6, marginBottom: spacing.sm },
  checklistTabBtn: {
    flex: 1, paddingVertical: 6, borderRadius: radius.md,
    alignItems: 'center', backgroundColor: 'transparent',
    borderWidth: 1, borderColor: 'transparent',
  },
  checklistTabBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  checklistTabText: { fontSize: 13, fontWeight: '800' },
  checklistTabTextActive: { color: colors.onPrimary },
  checklistEmpty: { ...typography.body, textAlign: 'center', paddingVertical: spacing.md },
  notaCard: { borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  notaHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 6 },
  notaAutor: { ...typography.captionMed, fontWeight: '700', flex: 1 },
  notaTs: { fontSize: 11 },
  notaTexto: { ...typography.body, lineHeight: 22 },
});
