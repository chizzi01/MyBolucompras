// src/screens/ViajesScreen.jsx
import React, { useState } from 'react';
import {
  View, Text, FlatList, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useViajes } from '../hooks/queries/useViajes';
import { colors, spacing, radius, typography, fonts, TAB_BAR_CLEARANCE } from '../constants/theme';
import ViajeCard, { getEstadoViaje } from '../components/viajes/ViajeCard';
import CrearViajeModal from '../components/viajes/CrearViajeModal';
import ViajeResumenModal from '../components/viajes/ViajeResumenModal';
import ProfileAvatarButton from '../components/nav/ProfileAvatarButton';

const FILTROS = [['todos', 'Todos'], ['curso', 'En curso'], ['proximo', 'Próximos'], ['finalizado', 'Finalizados']];

export default function ViajesScreen() {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { viajes, loading, refetch } = useViajes();
  const navigation = useNavigation();
  const [showCrear, setShowCrear] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCerrado, setSelectedCerrado] = useState(null);

  const [filtro, setFiltro] = useState('todos');
  const conteo = (f) => (f === 'todos' ? viajes.length : viajes.filter(v => getEstadoViaje(v) === f).length);
  const visibles = filtro === 'todos' ? viajes : viajes.filter(v => getEstadoViaje(v) === filtro);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: dark ? colors.background.dark : colors.background.light }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: dark ? colors.text.dark : colors.text.light }]}>
            Viajes
          </Text>
          <Text style={[styles.subtitle, { color: dark ? colors.textSecondary.dark : colors.textSecondary.light }]}>
            {conteo('curso')} en curso · {conteo('proximo')} próximo{conteo('proximo') !== 1 ? 's' : ''} · {conteo('finalizado')} finalizado{conteo('finalizado') !== 1 ? 's' : ''}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.newBtn}
            onPress={() => setShowCrear(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={18} color={colors.onPrimary} />
            <Text style={styles.newBtnText}>Nuevo</Text>
          </TouchableOpacity>
          <ProfileAvatarButton size={30} />
        </View>
      </View>

      <FlatList
        data={[]}
        keyExtractor={() => 'empty'}
        renderItem={null}
        ListHeaderComponent={
          <View style={{ padding: spacing.md, paddingBottom: spacing.md + TAB_BAR_CLEARANCE + insets.bottom }}>
            {viajes.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.md }} contentContainerStyle={styles.filtros}>
                {FILTROS.map(([k, label]) => {
                  const on = filtro === k;
                  return (
                    <TouchableOpacity
                      key={k}
                      onPress={() => setFiltro(k)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      style={[styles.filtro, { borderColor: on ? colors.primary : (dark ? colors.border.dark : colors.border.light), backgroundColor: on ? colors.primary : (dark ? colors.surface.dark : colors.surface.light) }]}
                    >
                      <Text style={[styles.filtroText, { color: on ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light) }]}>
                        {label} <Text style={{ opacity: 0.75 }}>{conteo(k)}</Text>
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            {visibles.map(v => (
              <ViajeCard
                key={v.id}
                viaje={v}
                dark={dark}
                onPress={v.estado === 'cerrado'
                  ? () => setSelectedCerrado(v)
                  : () => navigation.navigate('ViajeDetail', { viajeId: v.id })}
              />
            ))}
            {viajes.length > 0 && (
              <TouchableOpacity style={[styles.nuevo, { borderColor: dark ? colors.border.dark : colors.border.light }]} onPress={() => setShowCrear(true)} activeOpacity={0.7}>
                <Ionicons name="add" size={26} color={dark ? colors.textSecondary.dark : colors.textSecondary.light} />
                <Text style={[styles.filtroText, { color: dark ? colors.textSecondary.dark : colors.textSecondary.light }]}>Planear otro viaje</Text>
              </TouchableOpacity>
            )}
            {!viajes.length && !loading && (
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>✈️</Text>
                <Text style={[styles.emptyText, { color: dark ? colors.textSecondary.dark : colors.textSecondary.light }]}>
                  No tenés viajes todavía.{'\n'}¡Creá uno para empezar!
                </Text>
              </View>
            )}
          </View>
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />

      <CrearViajeModal visible={showCrear} onClose={() => setShowCrear(false)} />
      <ViajeResumenModal
        viaje={selectedCerrado}
        visible={!!selectedCerrado}
        onClose={() => setSelectedCerrado(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  headerLeft: { flexShrink: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h3 },
  subtitle: { ...typography.caption, marginTop: 2 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.full },
  newBtnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 14 },
  filtros: { paddingHorizontal: spacing.md, gap: spacing.sm, paddingBottom: spacing.md },
  filtro: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  filtroText: { fontSize: 13, fontFamily: fonts.bold },
  nuevo: { minHeight: 96, borderWidth: 2, borderStyle: 'dashed', borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: 2 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm, marginTop: spacing.md },
  sectionTitle: { ...typography.captionMed, fontSize: 12 },
  empty: { alignItems: 'center', paddingTop: 80, gap: spacing.md },
  emptyEmoji: { fontSize: 56 },
  emptyText: { ...typography.body, textAlign: 'center', lineHeight: 24 },
});
