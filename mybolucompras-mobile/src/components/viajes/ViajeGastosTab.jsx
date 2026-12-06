import React, { useMemo, useRef, useState } from 'react';
import ViajeBalanceTab from './ViajeBalanceTab';
import { View, Text, TextInput, ScrollView, FlatList, TouchableOpacity, StyleSheet, RefreshControl, Animated, PanResponder } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, accentText } from '../../constants/theme';
import { formatMontoEuropeo } from '../../utils/formatters';
import { useViajeGastoMutations } from '../../hooks/mutations/useViajeGastoMutations';
import { useModal } from '../../hooks/useModal';
import { useAuth } from '../../context/AuthContext';
import EditarViajeGastoModal from './EditarViajeGastoModal';

const DELETE_WIDTH = 68;

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function parseFecha(dateStr) {
  if (!dateStr) return null;
  if (dateStr.includes('/')) {
    const [day, month, year] = dateStr.split('/');
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  const [year, month, day] = dateStr.split('T')[0].split('-');
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function formatDateSep(dateStr) {
  const d = parseFecha(dateStr);
  if (!d) return 'Sin fecha';
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(d, today)) return 'Hoy';
  if (isSameDay(d, yesterday)) return 'Ayer';
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}

function groupGastos(gastos) {
  const sorted = [...gastos].sort((a, b) => {
    const da = parseFecha(a.fecha);
    const db = parseFecha(b.fecha);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return db - da;
  });
  const items = [];
  let lastKey = null;
  let sep = null;
  for (const g of sorted) {
    const dateKey = g.fecha ? g.fecha.slice(0, 10) : 'sin-fecha';
    if (dateKey !== lastKey) {
      sep = { type: 'sep', label: formatDateSep(g.fecha), key: `sep-${dateKey}-${items.length}` };
      items.push(sep);
      lastKey = dateKey;
    }
    sep.count = (sep.count || 0) + 1;
    sep.total = (sep.total || 0) + (g.precio || 0);
    items.push({ type: 'gasto', ...g, key: g.id });
  }
  return items;
}

function SwipeableGastoRow({ g, activo, editable, surfaceBg, textColor, subtextColor, borderColor, dark, onDelete, onEdit, participantColor, viaje }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderMove: (_, gs) => {
        const base = open ? -DELETE_WIDTH : 0;
        const next = Math.min(0, Math.max(base + gs.dx, -DELETE_WIDTH));
        translateX.setValue(next);
      },
      onPanResponderRelease: (_, gs) => {
        if (!open && gs.dx < -DELETE_WIDTH / 2) {
          Animated.spring(translateX, { toValue: -DELETE_WIDTH, useNativeDriver: true, bounciness: 4 }).start();
          setOpen(true);
        } else if (open && gs.dx > DELETE_WIDTH / 2) {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
          setOpen(false);
        } else {
          Animated.spring(translateX, { toValue: open ? -DELETE_WIDTH : 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      },
    })
  ).current;

  const close = () => {
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    setOpen(false);
  };

  const color = participantColor(g.pagadoPor);
  const initial = g.pagadorNombre?.[0]?.toUpperCase() || '?';
  const n = g.participantes.length || viaje.participantes.length;
  const splitText = g.modoSplit === 'solo' ? 'solo él/ella' : `÷ ${n} personas`;

  return (
    <View style={swipeStyles.row}>
      {activo && (
        <View style={[swipeStyles.deleteAction, { width: DELETE_WIDTH }]}>
          <TouchableOpacity style={swipeStyles.deleteBtn} onPress={() => { close(); onDelete(g); }} activeOpacity={0.8}>
            <Ionicons name="trash-outline" size={20} color="#fff" />
            <Text style={swipeStyles.deleteText}>Eliminar</Text>
          </TouchableOpacity>
        </View>
      )}
      <Animated.View
        style={{ transform: [{ translateX }], flex: 1, backgroundColor: surfaceBg }}
        {...(activo ? panResponder.panHandlers : {})}
      >
        <TouchableOpacity
          activeOpacity={editable || open ? 0.7 : 1}
          disabled={!editable && !open}
          onPress={() => (open ? close() : onEdit(g))}
          accessibilityRole={editable ? 'button' : undefined}
          accessibilityLabel={editable ? `Editar ${g.objeto}` : undefined}
          style={[styles.item, { backgroundColor: surfaceBg, borderColor }]}
        >
          <View style={[styles.avatar, { backgroundColor: color }]}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.objeto, { color: textColor }]} numberOfLines={1}>{g.objeto}</Text>
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, { color: subtextColor }]}>{g.pagadorNombre}</Text>
              <View style={[styles.metaDot, { backgroundColor: dark ? '#245440' : '#B7D3C2' }]} />
              <Text style={[styles.metaText, { color: subtextColor }]}>{splitText}</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.monto, { color: textColor }]}>${formatMontoEuropeo(g.precio)}</Text>
            {g.modoSplit !== 'solo' && n > 1 && (
              <Text style={[styles.ppp, { color: accentText(dark) }]}>${formatMontoEuropeo(g.precio / n)} c/u</Text>
            )}
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

export default function ViajeGastosTab({ viaje, gastos, pagos, onGastoAdded, participantColor, dark, onRefresh, refreshing }) {
  const navigation = useNavigation();
  const activo = viaje.estado === 'activo';
  const { eliminar } = useViajeGastoMutations(viaje.id);
  const { user } = useAuth();
  const [gastoEdit, setGastoEdit] = useState(null);
  const { showModal, modal } = useModal();
  const bg = dark ? colors.background.dark : colors.background.light;
  const surfaceBg = dark ? '#0F3826' : '#fff';
  const textColor = dark ? colors.text.dark : colors.text.light;
  const subtextColor = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const borderColor = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';

  const handleAgregarGasto = () => {
    navigation.navigate('Agregar', {
      viajeId: viaje.id, viajeNombre: `${viaje.emoji} ${viaje.titulo}`,
    });
  };

  const handleDeleteGasto = (g) => {
    showModal({
      type: 'danger',
      title: 'Eliminar gasto',
      message: `¿Eliminar "${g.objeto}"?`,
      onConfirm: () => eliminar.mutate(g.id),
    });
  };

  const [query, setQuery] = useState('');
  const [quien, setQuien] = useState(null);
  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gastos.filter(g => (!quien || g.pagadoPor === quien) && (!q || (g.objeto || '').toLowerCase().includes(q)));
  }, [gastos, query, quien]);
  const flatItems = useMemo(() => groupGastos(filtrados), [filtrados]);
  const hayFiltro = !!query.trim() || !!quien;
  const borderSoft = dark ? colors.border.dark : colors.border.light;

  const renderItem = ({ item }) => {
    if (item.type === 'sep') {
      return (
        <View style={styles.sepRow}>
          <Text style={[styles.dateSep, { color: subtextColor }]}>{item.label}</Text>
          <View style={[styles.sepCount, { backgroundColor: dark ? '#15472F' : '#E4EEE6' }]}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: subtextColor }}>{item.count}</Text>
          </View>
          <Text style={[styles.sepTotal, { color: textColor }]}>${formatMontoEuropeo(item.total)}</Text>
        </View>
      );
    }

    return (
      <SwipeableGastoRow
        g={item}
        activo={activo}
        surfaceBg={surfaceBg}
        textColor={textColor}
        subtextColor={subtextColor}
        borderColor={borderColor}
        dark={dark}
        onDelete={handleDeleteGasto}
        editable={activo && item.pagadoPor === user?.id}
        onEdit={setGastoEdit}
        participantColor={participantColor}
        viaje={viaje}
      />
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {!activo && (
        <View style={styles.readonlyBanner}>
          <Ionicons name="lock-closed-outline" size={14} color="#F59E0B" />
          <Text style={styles.readonlyText}>Solo lectura</Text>
        </View>
      )}
      <FlatList
        data={flatItems}
        keyExtractor={item => item.key}
        renderItem={renderItem}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={gastos.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <ViajeBalanceTab embedded viaje={viaje} gastos={gastos} pagos={pagos} participantColor={participantColor} dark={dark} onRefresh={onRefresh} />
            <View style={[styles.search, { backgroundColor: surfaceBg, borderColor: borderSoft }]}>
              <Ionicons name="search" size={16} color={subtextColor} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar gasto"
                placeholderTextColor={subtextColor}
                style={[styles.searchInput, { color: textColor }]}
                accessibilityLabel="Buscar gasto"
                returnKeyType="search"
              />
              {!!query && (
                <TouchableOpacity onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Borrar búsqueda">
                  <Ionicons name="close-circle" size={16} color={subtextColor} />
                </TouchableOpacity>
              )}
            </View>
            {viaje.participantes.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {[{ userId: null, nombre: 'Todos' }, ...viaje.participantes].map(p => {
                  const on = quien === p.userId;
                  return (
                    <TouchableOpacity
                      key={p.userId ?? 'todos'}
                      onPress={() => setQuien(p.userId)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={[styles.chipQ, { borderColor: on ? colors.primary : borderSoft, backgroundColor: on ? colors.primary : surfaceBg }]}
                    >
                      {p.userId && <View style={[styles.chipDot, { backgroundColor: participantColor(p.userId) }]} />}
                      <Text style={{ fontSize: 13, fontWeight: '700', color: on ? colors.onPrimary : subtextColor }}>{p.userId ? p.nombre.split(' ')[0] : p.nombre}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        ) : null}
        refreshControl={<RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={accentText(dark)} colors={[accentText(dark)]} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={[styles.emptyIc, { backgroundColor: dark ? '#15472F' : '#E4EEE6' }]}>
              <Ionicons name={hayFiltro ? 'search-outline' : 'receipt-outline'} size={30} color={accentText(dark)} />
            </View>
            <Text style={[styles.emptyTitle, { color: textColor }]}>{hayFiltro ? 'Nada coincide con la búsqueda' : 'Sin gastos todavía'}</Text>
            {!hayFiltro && <Text style={[styles.emptyText, { color: subtextColor }]}>Cargá el primer gasto y la app reparte las cuentas.</Text>}
          </View>
        }
      />
      {activo && (
        <TouchableOpacity style={styles.fab} onPress={handleAgregarGasto} activeOpacity={0.9}>
          <Ionicons name="add" size={22} color={colors.onPrimary} />
          <Text style={styles.fabText}>Agregar gasto</Text>
        </TouchableOpacity>
      )}
      <EditarViajeGastoModal
        visible={!!gastoEdit}
        gasto={gastoEdit}
        viaje={viaje}
        currentUserId={user?.id}
        dark={dark}
        onClose={() => setGastoEdit(null)}
      />
      {modal}
    </View>
  );
}

const swipeStyles = StyleSheet.create({
  row: {
    marginBottom: 5,
    overflow: 'hidden',
    borderRadius: 10,
  },
  deleteAction: {
    position: 'absolute',
    right: 0, top: 0, bottom: 0,
    borderRadius: 10,
    overflow: 'hidden',
  },
  deleteBtn: {
    flex: 1,
    backgroundColor: colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  deleteText: { color: '#fff', fontSize: 11, fontWeight: '600' },
});

const styles = StyleSheet.create({
  sepRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, marginBottom: 6 },
  dateSep: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  sepCount: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sepTotal: { marginLeft: 'auto', fontSize: 13, fontWeight: '800' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  chipQ: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: 9999, borderWidth: 1 },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  emptyIc: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: 10, paddingVertical: 14, borderRadius: 10, borderWidth: 1,
  },
  avatar: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  objeto: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaDot: { width: 3, height: 3, borderRadius: 1.5 },
  metaText: { fontSize: 11 },
  monto: { fontSize: 14, fontWeight: '800' },
  ppp: { fontSize: 11, color: colors.primary, fontWeight: '600' },
  readonlyBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F59E0B20', padding: spacing.sm, paddingHorizontal: spacing.md,
  },
  readonlyText: { color: '#F59E0B', fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: 60, gap: spacing.sm },
  emptyText: { ...typography.body, textAlign: 'center' },
  fab: {
    position: 'absolute', bottom: 24, right: spacing.md,
    backgroundColor: colors.primary, borderRadius: radius.full,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: spacing.md, paddingVertical: 14,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45, shadowRadius: 10, elevation: 8,
  },
  fabText: { color: colors.onPrimary, fontWeight: '700', fontSize: 15 },
});
