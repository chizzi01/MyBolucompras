import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, ImageBackground,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { useViajeDetalle } from '../hooks/queries/useViajeDetalle';
import { colors, accentText } from '../constants/theme';
import { formatMontoEuropeo, formatRangoFechas } from '../utils/formatters';
import ViajeGastosTab from '../components/viajes/ViajeGastosTab';
import ViajeBalanceTab from '../components/viajes/ViajeBalanceTab';
import ViajeNotasTab from '../components/viajes/ViajeNotasTab';
import ViajeOpcionesSheet from '../components/viajes/ViajeOpcionesSheet';
import ViajeCalendarioTab from '../components/viajes/ViajeCalendarioTab';
import { getEstadoViaje } from '../components/viajes/ViajeCard';

const TABS = [
  { label: 'Gastos', icon: 'cash-outline' },
  { label: 'Balance', icon: 'swap-horizontal-outline' },
  { label: 'Notas', icon: 'checkmark-circle-outline' },
  { label: 'Calendario', icon: 'calendar-outline' },
];
const PARTICIPANT_COLORS = ['#2E9B4F', '#3FB6B0', '#F59E0B', '#FF7036', '#8B5CF6', '#EC4899'];
const MAX_AVATARS = 4;
const ESTADO_UI = {
  curso: { label: 'En curso', icon: 'radio-button-on', bg: '#92FF5F', fg: '#0F3B27' },
  proximo: { label: 'Próximo', icon: 'calendar-outline', bg: '#0B5C63', fg: '#FFFFFF' },
  finalizado: { label: 'Finalizado', icon: 'checkmark-circle-outline', bg: 'rgba(18,22,20,0.85)', fg: '#FFFFFF' },
};

export default function ViajeDetailScreen() {
  const { dark } = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const { viajeId } = route.params;
  const insets = useSafeAreaInsets();

  const { viaje, gastos, pagos, loading, isRefetching, refetch } = useViajeDetalle(viajeId);
  const [tabIdx, setTabIdx] = useState(0);
  const [showOpciones, setShowOpciones] = useState(false);

  useFocusEffect(useCallback(() => { refetch(); }, []));

  const participantColor = (userId) => {
    if (!viaje) return PARTICIPANT_COLORS[0];
    const idx = viaje.participantes.findIndex(p => p.userId === userId);
    return PARTICIPANT_COLORS[Math.max(0, idx) % PARTICIPANT_COLORS.length];
  };

  const totalGastado = gastos.reduce((sum, g) => sum + g.precio, 0);
  const activo = viaje?.estado === 'activo';
  const porPersona = viaje && viaje.participantes.length > 0
    ? totalGastado / viaje.participantes.length
    : 0;

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: dark ? colors.background.dark : colors.background.light }}>
        <ActivityIndicator color={accentText(dark)} size="large" />
      </View>
    );
  }

  if (!viaje) return null;

  const est = getEstadoViaje(viaje);
  const rangoFechas = formatRangoFechas(viaje.fechaDesde, viaje.fechaHasta);
  const visibleParticipants = viaje.participantes.slice(0, MAX_AVATARS);
  const overflowCount = viaje.participantes.length - MAX_AVATARS;

  const headerContent = (
    <View style={[styles.headerInner, { paddingTop: insets.top + 12 }]}>
      <View style={styles.headerTop}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={18} color="#fff" />
          <Text style={styles.backText}>Mis Viajes</Text>
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Tabs')}
            style={styles.iconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 4 }}
            accessibilityLabel="Ir al inicio"
            accessibilityRole="button"
          >
            <Ionicons name="home-outline" size={18} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowOpciones(true)}
            style={styles.iconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            accessibilityLabel="Opciones del viaje"
            accessibilityRole="button"
          >
            <Ionicons name="ellipsis-horizontal" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.titleRow}>
        <View style={styles.emojiBox}>
          <Text style={{ fontSize: 24 }}>{viaje.emoji}</Text>
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.viajeTitulo} numberOfLines={1}>{viaje.titulo}</Text>
          <View style={[styles.badge, { backgroundColor: ESTADO_UI[est].bg, borderColor: 'transparent' }]}>
            <Ionicons name={ESTADO_UI[est].icon} size={11} color={ESTADO_UI[est].fg} />
            <Text style={[styles.badgeText, { color: ESTADO_UI[est].fg }]}>{ESTADO_UI[est].label}</Text>
          </View>
        </View>
      </View>

      {!!rangoFechas && (
        <View style={styles.fechaRow}>
          <Ionicons name="calendar-outline" size={13} color="rgba(255,255,255,0.75)" />
          <Text style={styles.fechaText}>{rangoFechas}</Text>
        </View>
      )}

      <View style={styles.avatarsRow}>
        {visibleParticipants.map((p, i) => (
          <View
            key={p.userId}
            style={[styles.av, { backgroundColor: PARTICIPANT_COLORS[i % PARTICIPANT_COLORS.length], marginLeft: i === 0 ? 0 : -7, zIndex: MAX_AVATARS - i }]}
          >
            <Text style={styles.avText}>{p.nombre[0]?.toUpperCase()}</Text>
          </View>
        ))}
        {overflowCount > 0 && (
          <View style={[styles.av, styles.avOverflow, { marginLeft: -7, zIndex: 0 }]}>
            <Text style={styles.avText}>+{overflowCount}</Text>
          </View>
        )}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>TOTAL</Text>
          <Text style={styles.statVal}>${formatMontoEuropeo(totalGastado)}</Text>
          <Text style={styles.statSub}>{gastos.length} {gastos.length === 1 ? 'gasto' : 'gastos'}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>POR PERSONA</Text>
          <Text style={styles.statVal}>${formatMontoEuropeo(porPersona)}</Text>
          <Text style={styles.statSub}>{viaje.participantes.length} {viaje.participantes.length === 1 ? 'persona' : 'personas'}</Text>
        </View>
      </View>

      <View style={styles.segmented}>
        {TABS.map((tab, i) => (
          <TouchableOpacity
            key={tab.label}
            style={[styles.segTab, tabIdx === i && styles.segTabActive]}
            onPress={() => setTabIdx(i)}
          >
            <Ionicons
              name={tab.icon}
              size={14}
              color={tabIdx === i ? colors.onPrimary : 'rgba(255,255,255,0.6)'}
              style={styles.segTabIcon}
            />
            <Text
              style={[styles.segTabText, tabIdx === i && styles.segTabTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light }} edges={['bottom']}>
      {viaje.imagenUrl ? (
        <ImageBackground
          source={{ uri: viaje.imagenUrl }}
          style={styles.headerBg}
          resizeMode="cover"
        >
          <LinearGradient
            colors={['rgba(0,0,0,0.20)', 'rgba(0,0,0,0.65)']}
            style={StyleSheet.absoluteFill}
          />
          {headerContent}
        </ImageBackground>
      ) : (
        <LinearGradient colors={['#0F3826', colors.background.dark]} style={styles.headerBg}>
          {headerContent}
        </LinearGradient>
      )}

      {tabIdx === 0 && (
        <ViajeGastosTab
          viaje={viaje}
          gastos={gastos}
          onGastoAdded={refetch}
          participantColor={participantColor}
          dark={dark}
          onRefresh={refetch}
          refreshing={isRefetching}
        />
      )}
      {tabIdx === 1 && (
        <ViajeBalanceTab
          viaje={viaje}
          gastos={gastos}
          pagos={pagos}
          participantColor={participantColor}
          dark={dark}
          onRefresh={refetch}
          refreshing={isRefetching}
        />
      )}
      {tabIdx === 2 && (
        <ViajeNotasTab
          viaje={viaje}
          dark={dark}
        />
      )}
      {tabIdx === 3 && (
        <ViajeCalendarioTab
          viaje={viaje}
          dark={dark}
        />
      )}

      <ViajeOpcionesSheet
        visible={showOpciones}
        onClose={() => setShowOpciones(false)}
        viaje={viaje}
        gastos={gastos}
        onUpdated={refetch}
        onDeleted={() => navigation.goBack()}
        dark={dark}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerBg: { width: '100%' },
  headerInner: { paddingHorizontal: 16 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { color: '#fff', fontSize: 15 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  emojiBox: {
    width: 46, height: 46, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  titleBlock: { flex: 1 },
  viajeTitulo: { fontSize: 30, fontWeight: '800', color: '#fff', letterSpacing: -0.3, marginBottom: 4 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1, borderRadius: 20,
    paddingHorizontal: 8, paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  badgeDot: { width: 5, height: 5, borderRadius: 2.5 },
  badgeText: { fontSize: 9, fontWeight: '700' },
  fechaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 10 },
  fechaText: { fontSize: 12, color: 'rgba(255,255,255,0.75)', fontWeight: '600' },
  avatarsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  av: {
    width: 26, height: 26, borderRadius: 13,
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  avOverflow: { backgroundColor: 'rgba(255,255,255,0.2)' },
  avText: { fontSize: 10, fontWeight: '800', color: '#fff' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12, padding: 9,
  },
  statLabel: { fontSize: 12, color: 'rgba(255,255,255,0.6)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 },
  statVal: { fontSize: 20, color: '#fff', fontWeight: '800', marginBottom: 2 },
  statSub: { fontSize: 10, color: 'rgba(255,255,255,0.5)' },
  segmented: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 11, padding: 3, gap: 2 },
  segTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 9, paddingHorizontal: 8, borderRadius: 9 },
  segTabActive: { backgroundColor: colors.primary },
  segTabIcon: { marginTop: -1 },
  segTabText: { flexShrink: 1, textAlign: 'center', fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: '600' },
  segTabTextActive: { color: colors.onPrimary, fontWeight: '800' },
});
