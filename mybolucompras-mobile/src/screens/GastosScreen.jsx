import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
  TouchableOpacity,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useModal } from '../hooks/useModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useGastos } from '../hooks/queries/useGastos';
import { useNotificacionesPendientes } from '../hooks/queries/useNotificacionesPendientes';
import { useNotificacionesPendientesMutations } from '../hooks/mutations/useNotificacionesPendientesMutations';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useGastoMutations } from '../hooks/mutations/useGastoMutations';
import { getCuotasRestantes, gastoEntraEsteMes } from '../utils/cuotas';
import { useTheme } from '../context/ThemeContext';
import GastoCard from '../components/GastoCard';
import PendienteGastoCard from '../components/PendienteGastoCard';
import FilterBar from '../components/FilterBar';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { colors, spacing, radius, typography, TAB_BAR_CLEARANCE, accentText } from '../constants/theme';
import ProfileAvatarButton from '../components/nav/ProfileAvatarButton';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export default function GastosScreen({ navigation }) {
  const { gastos, loading, refetch } = useGastos();
  const { pendientes } = useNotificacionesPendientes();
  const { descartar: descartarPendienteMutation } = useNotificacionesPendientesMutations();
  const { mydata } = useConfiguracion();
  const { eliminar: eliminarMutation, marcarPagado: marcarPagadoMutation } = useGastoMutations();
  const { user } = useAuth();
  const { dark } = useTheme();
  const s = styles(dark);

  const [search, setSearch] = useState('');
  const [soloEsteMes, setSoloEsteMes] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tabActivo, setTabActivo] = useState('variables');
  const { showModal, modal } = useModal();

  useEffect(() => {
    AsyncStorage.getItem('@mybolu:soloEsteMes').then(val => {
      if (val !== null) setSoloEsteMes(val === 'true');
    });
  }, []);

  const toggleSoloEsteMes = useCallback(async () => {
    const next = !soloEsteMes;
    setSoloEsteMes(next);
    await AsyncStorage.setItem('@mybolu:soloEsteMes', String(next));
  }, [soloEsteMes]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const gastosFiltrados = useMemo(() => {
    let lista = gastos.filter(g => tabActivo === 'fijos' ? g.isFijo : !g.isFijo);
    if (search.trim()) {
      const q = search.toLowerCase();
      lista = lista.filter(g => g.objeto.toLowerCase().includes(q));
    }
    if (soloEsteMes) {
      if (tabActivo === 'variables') {
        lista = lista.filter(g => {
          const rest = getCuotasRestantes(g, mydata);
          return rest === 'N/A' || rest > 0;
        });
      } else {
        const now = new Date();
        const nowIndex = now.getFullYear() * 12 + now.getMonth();
        lista = lista.filter(g => {
          const [, m, y] = (g.fecha || '').split('/');
          const startIndex = Number(y) * 12 + (Number(m) - 1);
          if (nowIndex < startIndex) return false;
          const period = parseInt(g.cuotas) || 0;
          return period === 0 || nowIndex < startIndex + period;
        });
      }
    }
    return lista;
  }, [gastos, search, soloEsteMes, mydata, tabActivo]);

  // Las compras detectadas se muestran como si fueran gastos ya cargados,
  // arriba de todo, solo en la pestaña de variables (una compra recién
  // detectada nunca es un gasto fijo). No se filtran por mes/búsqueda: son
  // pocas y necesitan acción del usuario sin importar el filtro activo.
  const listaCombinada = useMemo(() => {
    if (tabActivo !== 'variables' || search.trim()) return gastosFiltrados;
    const pendientesTag = pendientes.map(p => ({ ...p, __type: 'pendiente' }));
    return [...pendientesTag, ...gastosFiltrados];
  }, [gastosFiltrados, pendientes, tabActivo, search]);

  const mostrarError = (e) => showModal({
    type: 'danger', title: 'No se pudo completar', message: e?.message || 'Error inesperado', confirmText: 'Entendido',
  });

  const handleDelete = (gasto) => {
    showModal({
      type: 'danger',
      title: 'Eliminar gasto',
      message: `¿Eliminar "${gasto.objeto}"?`,
      onConfirm: () => eliminarMutation.mutate(gasto.id, { onError: mostrarError }),
    });
  };

  // Cualquiera de las dos partes puede marcar el gasto compartido como pagado
  const esCompartido = (gasto) =>
    !!gasto.compartidoConNombre && !!gasto.compartidoConUserId;

  const handleMarkPaid = (gasto) => {
    showModal({
      type: 'check',
      title: 'Marcar como pagado',
      message: `¿Confirmas el pago de "${gasto.objeto}"? Se notificará a ${gasto.compartidoConNombre}.`,
      confirmText: 'Confirmar',
      onConfirm: () => marcarPagadoMutation.mutate({
        id: gasto.id,
        gasto,
        nombre: user?.user_metadata?.nombre || user?.email || 'Alguien',
        mydata,
      }, { onError: mostrarError }),
    });
  };

  const handleTabChange = (tab) => {
    setTabActivo(tab);
    setSearch('');
  };

  const renderItem = ({ item }) => {
    if (item.__type === 'pendiente') {
      return (
        <PendienteGastoCard
          pendiente={item}
          onPress={() => navigation.navigate('Agregar', { pendiente: item })}
          onDelete={() => showModal({
            type: 'danger',
            title: 'Descartar notificación',
            message: 'Se descarta esta notificación detectada y no se registra como gasto.',
            confirmText: 'Descartar',
            onConfirm: () => descartarPendienteMutation.mutate(item.id, { onError: mostrarError }),
          })}
        />
      );
    }
    return (
      <GastoCard
        gasto={item}
        mydata={mydata}
        onPress={() => navigation.navigate('EditarGasto', { gasto: item })}
        onDelete={() => handleDelete(item)}
        onMarkPaid={
          esCompartido(item) && !item.pagado && gastoEntraEsteMes(item, mydata)
            ? () => handleMarkPaid(item)
            : undefined
        }
      />
    );
  };

  const mesNombre = MESES[new Date().getMonth()];

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={s.titleRow}>
        <View style={s.titleLeft}>
          <Text style={s.title}>Mis gastos</Text>
          <Text style={s.count}>{gastosFiltrados.length}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <TouchableOpacity
            style={[s.mesChip, soloEsteMes && s.mesChipActive]}
            onPress={toggleSoloEsteMes}
            activeOpacity={0.7}
          >
            <Ionicons
              name={soloEsteMes ? 'calendar' : 'calendar-outline'}
              size={13}
              color={soloEsteMes ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
            />
            <Text style={[s.mesChipText, soloEsteMes && s.mesChipTextActive]}>
              {soloEsteMes ? mesNombre : 'Todos'}
            </Text>
          </TouchableOpacity>
          <ProfileAvatarButton size={30} />
        </View>
      </View>

      <View style={s.tabsRow}>
        <TouchableOpacity
          style={[s.tabBtn, tabActivo === 'variables' && s.tabBtnActiveVariables]}
          onPress={() => handleTabChange('variables')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="flash-outline"
            size={14}
            color={tabActivo === 'variables' ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
            style={s.tabBtnIcon}
          />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.tabBtnText, tabActivo === 'variables' && s.tabBtnTextActive]}>Variables</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, tabActivo === 'fijos' && s.tabBtnActiveFijos]}
          onPress={() => handleTabChange('fijos')}
          activeOpacity={0.7}
        >
          <Ionicons
            name="repeat-outline"
            size={14}
            color={tabActivo === 'fijos' ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
            style={s.tabBtnIcon}
          />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.tabBtnText, tabActivo === 'fijos' && s.tabBtnTextActive]}>Fijos</Text>
        </TouchableOpacity>
      </View>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
      />

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <FlatList
          data={listaCombinada}
          keyExtractor={item => item.__type === 'pendiente' ? `pendiente:${item.id}` : item.id}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={accentText(dark)}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyIcon}>📭</Text>
              <Text style={s.emptyText}>
                {search ? 'Sin resultados para la búsqueda' : 'No hay gastos registrados'}
              </Text>
            </View>
          }
          contentContainerStyle={listaCombinada.length === 0 ? s.emptyContainer : { paddingBottom: spacing.lg + TAB_BAR_CLEARANCE }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {modal}
    </SafeAreaView>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  titleLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light },
  count: {
    ...typography.captionMed,
    backgroundColor: dark ? '#0F3826' : '#E4EEE6',
    color: accentText(dark),
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  mesChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    backgroundColor: dark ? colors.surface.dark : colors.surface.light,
  },
  mesChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  mesChipText: {
    ...typography.captionMed,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
  },
  mesChipTextActive: { color: colors.onPrimary, fontWeight: '600' },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    backgroundColor: dark ? '#0F3826' : '#E4EEE6',
    borderRadius: radius.md,
    padding: 3,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md - 1,
  },
  tabBtnIcon: { marginRight: 5 },
  tabBtnActiveVariables: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  tabBtnActiveFijos: {
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  tabBtnText: { flexShrink: 1, textAlign: 'center', ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  tabBtnTextActive: { color: colors.onPrimary, fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: spacing.xl * 2 },
  emptyIcon: { fontSize: 48, marginBottom: spacing.md },
  emptyText: { ...typography.body, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, textAlign: 'center' },
  emptyContainer: { flexGrow: 1 },
});
