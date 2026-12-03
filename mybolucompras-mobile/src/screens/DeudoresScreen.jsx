import React, { useState, useMemo, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
  TouchableOpacity, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useModal } from '../hooks/useModal';
import { useDeudas } from '../hooks/queries/useDeudas';
import { useDeudaMutations } from '../hooks/mutations/useDeudaMutations';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import DeudaCard from '../components/DeudaCard';
import { colors, spacing, radius, typography, fonts, TAB_BAR_CLEARANCE, accentText } from '../constants/theme';
import ProfileAvatarButton from '../components/nav/ProfileAvatarButton';
import { montoMensualDeuda, gastoEntraEsteMes, costoMensual, totalesDeudas } from '../utils/cuotas';
import { getCurrencySymbol } from '../utils/formatters';

const deudaEntraEsteMes = (deuda, mydata) =>
  gastoEntraEsteMes({ ...deuda, fecha: deuda.fechaDeuda }, mydata);

const fmtMonto = (n) =>
  new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

function PersonaGroupCard({ grupo, compensacion, mydata, onMarkPaid, onMarkAllPaid, onDelete, onRecordar, onPress, onCompensacion }) {
  const [expanded, setExpanded] = useState(true);
  const { dark } = useTheme();

  const deuda0 = grupo.deudas[0];
  if (!deuda0) return null;

  const moneda = deuda0.moneda || 'ARS';
  const sim = getCurrencySymbol(moneda);
  const isAcreedor = deuda0.esAcreedor;
  const isPagadas = deuda0.pagado;
  // "Pagar todo" solo actúa sobre la misma dirección que muestra la card (nunca mezcla lo que debo con lo que me deben).
  const pendientes = grupo.deudas.filter(d => !d.pagado && deudaEntraEsteMes(d, mydata) && d.esAcreedor === isAcreedor);
  // Una sola semántica: verde a mi favor / cobrado, rojo debo.
  const accentColor = isPagadas || isAcreedor ? colors.positive : colors.negative;
  const textColor = dark ? colors.text.dark : colors.text.light;
  const subColor = dark ? colors.textSecondary.dark : colors.textSecondary.light;

  const totalGrupo = grupo.deudas.reduce(
    (sum, d) => sum + (isPagadas
      ? costoMensual({ precio: d.monto, cantidad: d.cantidad, cuotas: d.cuotas, isFijo: d.isFijo }) // D-07: misma base (cuota) que pendientes
      : montoMensualDeuda(d, mydata)),
    0
  );

  let montoDisplay = totalGrupo;
  if (compensacion && !isPagadas) {
    montoDisplay = isAcreedor
      ? Math.max(0, compensacion.montoNeto)
      : Math.max(0, -compensacion.montoNeto);
  }

  const etiqueta = isPagadas ? (isAcreedor ? 'Te pagó' : 'Le pagaste') : (isAcreedor ? 'Te debe' : 'Le debés');
  const n = grupo.deudas.length;
  const sub = `${etiqueta} · ${n} ${n === 1 ? 'deuda' : 'deudas'}`;

  let chip = null;
  if (compensacion && !isPagadas) {
    const netoAbs = fmtMonto(Math.abs(compensacion.montoNeto));
    chip = compensacion.montoNeto > 0
      ? `Neto ${sim} ${netoAbs} a favor`
      : compensacion.montoNeto < 0 ? `Neto ${sim} ${netoAbs} en contra` : 'Se compensan exacto';
  }

  const gs = groupStyles(dark);

  return (
    <View style={gs.wrapper}>
      <TouchableOpacity
        style={gs.header}
        onPress={() => setExpanded(e => !e)}
        activeOpacity={0.75}
        accessibilityLabel={`${deuda0.nombre}. ${etiqueta} ${sim} ${fmtMonto(montoDisplay)}`}
      >
        <View style={gs.headerRow}>
          <View style={[gs.avatar, { backgroundColor: accentColor + '25' }]}>
            <Text style={[gs.avatarLetter, { color: accentColor }]}>
              {deuda0.nombre[0]?.toUpperCase() || '?'}
            </Text>
          </View>
          <View style={gs.headerMid}>
            <Text style={[gs.nombre, { color: textColor }]} numberOfLines={1}>{deuda0.nombre}</Text>
            <View style={gs.subRow}>
              <Ionicons name={isPagadas ? 'checkmark-done-outline' : isAcreedor ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'} size={13} color={accentColor} />
              <Text style={[gs.cant, { color: subColor, marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>{sub}</Text>
            </View>
          </View>
          <Text style={[gs.monto, { color: accentColor }]}>{sim} {fmtMonto(montoDisplay)}</Text>
          <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={16} color={subColor} />
        </View>
        {(chip || pendientes.length > 1) && (
          <View style={gs.footerRow}>
            {chip ? (
              <TouchableOpacity style={gs.chip} onPress={() => onCompensacion(grupo, compensacion)} activeOpacity={0.7}>
                <Ionicons name="swap-horizontal-outline" size={13} color={accentText(dark)} />
                <Text style={gs.chipText}>{chip}</Text>
              </TouchableOpacity>
            ) : <View />}
            {pendientes.length > 1 && (
              <TouchableOpacity style={gs.pagarTodo} onPress={() => onMarkAllPaid(grupo)} activeOpacity={0.8}>
                <Ionicons name="checkmark-done-outline" size={15} color={colors.onPrimary} />
                <Text style={gs.pagarTodoText}>Pagar todo</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </TouchableOpacity>

      {expanded && grupo.deudas.map(deuda => (
        <DeudaCard
          key={deuda.id}
          deuda={deuda}
          mydata={mydata}
          onMarkPaid={!deuda.pagado && deudaEntraEsteMes(deuda, mydata) ? () => onMarkPaid(deuda) : undefined}
          onDelete={() => onDelete(deuda)}
          onRecordar={deuda.esAcreedor && deuda.compartidoConUserId && !deuda.pagado ? () => onRecordar(deuda) : undefined}
          onPress={() => onPress(deuda)}
        />
      ))}
    </View>
  );
}

const groupStyles = (dark) => ({
  wrapper: { marginBottom: spacing.md },
  header: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.xs,
    backgroundColor: dark ? colors.surface.dark : colors.surface.light,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontSize: 16, fontFamily: fonts.bold },
  headerMid: { flex: 1 },
  nombre: { ...typography.bodyBold },
  cant: { fontSize: 12, marginTop: 1 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  monto: { fontSize: 18, fontFamily: fonts.extrabold, marginRight: 4 },
  footerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm,
    marginTop: 8, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: dark ? colors.border.dark : colors.border.light,
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full,
    backgroundColor: colors.primary + '1A',
  },
  chipText: { fontSize: 12, fontFamily: fonts.semibold, color: accentText(dark), flexShrink: 1 },
  pagarTodo: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 32, borderRadius: radius.md, justifyContent: 'center',
    backgroundColor: colors.positive,
  },
  pagarTodoText: { fontSize: 12, fontFamily: fonts.bold, color: colors.onPrimary },
});

export default function DeudoresScreen({ navigation }) {
  const { user } = useAuth();
  const { deudas, loading, refetch } = useDeudas();
  const { mydata } = useConfiguracion();
  const {
    marcarPagada: marcarPagadaMutation,
    marcarVariasPagadas: marcarVariasMutation,
    eliminar: eliminarMutation,
    enviarRecordatorio: recordatorioMutation,
  } = useDeudaMutations();
  const { dark } = useTheme();
  const s = styles(dark);
  const { showModal, modal } = useModal();

  const [tabActivo, setTabActivo] = useState('deudores');
  const [search, setSearch] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const deudoresPendientes = useMemo(() => deudas.filter(d => d.esAcreedor && !d.pagado), [deudas]);
  const misDeudas = useMemo(() => deudas.filter(d => !d.esAcreedor && !d.pagado), [deudas]);

  const listaFiltrada = useMemo(() => {
    let base;
    if (tabActivo === 'pagadas') base = deudas.filter(d => d.pagado);
    else if (tabActivo === 'misdeudas') base = misDeudas;
    else base = deudoresPendientes;

    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter(d =>
      d.nombre.toLowerCase().includes(q) ||
      d.descripcion?.toLowerCase().includes(q)
    );
  }, [deudoresPendientes, misDeudas, deudas, tabActivo, search]);

  // Totales netos: agrupa por persona+moneda usando el monto mensual efectivo
  // (cuota del mes para deudas en cuotas) y descuenta la compensación cruzada.
  const { totalDeudores, totalMisDeudas } = useMemo(() => {
    const deudores = {}, misDeudas = {};
    totalesDeudas(deudas, mydata).forEach(t => { (t.lado === 'deben' ? deudores : misDeudas)[t.moneda] = t.total; });
    return { totalDeudores: deudores, totalMisDeudas: misDeudas };
  }, [deudas, mydata]);

  // Para cada persona que aparece en ambos lados (acreedor y deudor) con la misma moneda,
  // calcular el monto neto y pasarlo a la card para mostrarlo como compensación visual.
  // Para deudas en cuotas se usa el monto mensual (monto/cuotas), igual que en gastos.
  const compensaciones = useMemo(() => {
    const result = {};
    const pendientes = deudas.filter(d => !d.pagado);

    // Agrupar por persona+moneda: clave = userId si está linkeado, sino nombre normalizado
    const grupos = {};
    pendientes.forEach(d => {
      const personaKey = (d.compartidoConUserId || d.nombre.toLowerCase().trim()) + '_' + (d.moneda || 'ARS');
      if (!grupos[personaKey]) grupos[personaKey] = { acreedor: [], deudor: [] };
      if (d.esAcreedor) grupos[personaKey].acreedor.push(d);
      else grupos[personaKey].deudor.push(d);
    });

    Object.values(grupos).forEach(({ acreedor, deudor }) => {
      if (acreedor.length === 0 || deudor.length === 0) return;

      const totalACobrar = acreedor.reduce((s, d) => s + montoMensualDeuda(d, mydata), 0);
      const totalADeberles = deudor.reduce((s, d) => s + montoMensualDeuda(d, mydata), 0);
      const neto = totalACobrar - totalADeberles;
      // Si hay más de 1 registro en cualquiera de los lados no tiene sentido mostrar
      // el neto del grupo en el monto individual de cada card.
      const esUnoAUno = acreedor.length === 1 && deudor.length === 1;

      acreedor.forEach(d => {
        result[d.id] = {
          esAcreedor: true,
          totalCompensado: totalADeberles,
          totalACobrar,
          montoNeto: neto,
          esUnoAUno,
          moneda: d.moneda || 'ARS',
        };
      });
      deudor.forEach(d => {
        result[d.id] = {
          esAcreedor: false,
          totalCompensado: totalACobrar,
          totalADeberles,
          montoNeto: neto,
          esUnoAUno,
          moneda: d.moneda || 'ARS',
        };
      });
    });

    return result;
  }, [deudas, mydata]);

  const secundario = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const monedasHero = useMemo(
    () => [...new Set([...Object.keys(totalDeudores), ...Object.keys(totalMisDeudas)])],
    [totalDeudores, totalMisDeudas],
  );

  const formatTotal = (total) =>
    new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(total);

  const mostrarError = (e) => showModal({
    type: 'danger', title: 'No se pudo completar', message: e?.message || 'Error inesperado', confirmText: 'Entendido',
  });

  const handleMarkPaid = (deuda) => {
    showModal({
      type: 'check',
      title: 'Marcar como pagada',
      message: deuda.esAcreedor
        ? `¿Confirmas que ${deuda.nombre} te pagó "${deuda.descripcion || 'esta deuda'}"?`
        : `¿Confirmas que pagaste "${deuda.descripcion || 'esta deuda'}" a ${deuda.nombre}?`,
      confirmText: 'Confirmar',
      onConfirm: () => marcarPagadaMutation.mutate({
        id: deuda.id,
        deuda,
        nombre: user?.user_metadata?.nombre || user?.email || 'Alguien',
        mydata,
      }, { onError: mostrarError }),
    });
  };

  const handleCompensacion = (grupo, comp) => {
    const sim = getCurrencySymbol(comp.moneda);
    const aCobrar = comp.esAcreedor ? comp.totalACobrar : comp.totalCompensado;
    const aDeberles = comp.esAcreedor ? comp.totalCompensado : comp.totalADeberles;
    const neto = comp.esAcreedor ? comp.montoNeto : comp.montoNeto;
    showModal({
      type: 'info',
      title: `Neto con ${grupo.nombre}`,
      message: `Te debe: ${sim} ${formatTotal(aCobrar)}\nLe debés: ${sim} ${formatTotal(aDeberles)}\n\n${neto > 0 ? 'Neto a tu favor' : neto < 0 ? 'Neto en tu contra' : 'Se compensan exacto'}: ${sim} ${formatTotal(Math.abs(neto))}`,
      confirmText: 'Entendido',
    });
  };

  const handleDelete = (deuda) => {
    showModal({
      type: 'danger',
      title: 'Eliminar deuda',
      message: `¿Eliminar la deuda de "${deuda.nombre}"?`,
      onConfirm: () => eliminarMutation.mutate(deuda.id, { onError: mostrarError }),
    });
  };

  const handleRecordar = (deuda) => {
    showModal({
      type: 'check',
      title: 'Enviar recordatorio',
      message: `Se le enviará una notificación a ${deuda.compartidoConNombre} recordándole la deuda pendiente.`,
      confirmText: 'Enviar',
      onConfirm: () => recordatorioMutation.mutate({
        deuda,
        nombre: user?.user_metadata?.nombre || user?.email || 'Alguien',
      }, { onError: mostrarError }),
    });
  };

  const handleMarkAllPaid = (grupo) => {
    const dir0 = grupo.deudas[0]?.esAcreedor;
    const pendientes = grupo.deudas.filter(d => !d.pagado && deudaEntraEsteMes(d, mydata) && d.esAcreedor === dir0);
    if (pendientes.length === 0) return;
    const nombre = pendientes[0].nombre;
    const nombreUsuario = user?.user_metadata?.nombre || user?.email || 'Alguien';
    showModal({
      type: 'check',
      title: 'Marcar todas como pagadas',
      message: pendientes.length === 1
        ? `¿Confirmas que se pagó la deuda de "${nombre}"?`
        : `¿Confirmas que se pagaron las ${pendientes.length} deudas de "${nombre}"?`,
      confirmText: 'Confirmar',
      onConfirm: () => marcarVariasMutation.mutate(
        { deudas: pendientes, nombre: nombreUsuario, mydata },
        { onError: mostrarError },
      ),
    });
  };

  const gruposPorPersona = useMemo(() => {
    const map = {};
    listaFiltrada.forEach(d => {
      const key = d.compartidoConUserId || d.nombre.toLowerCase().trim();
      if (!map[key]) map[key] = { key, nombre: d.nombre, deudas: [] };
      map[key].deudas.push(d);
    });
    return Object.values(map);
  }, [listaFiltrada]);

  const renderGrupo = ({ item: grupo }) => (
    <PersonaGroupCard
      grupo={grupo}
      compensacion={compensaciones[grupo.deudas[0]?.id]}
      mydata={mydata}
      onMarkPaid={handleMarkPaid}
      onMarkAllPaid={handleMarkAllPaid}
      onDelete={handleDelete}
      onRecordar={handleRecordar}
      onCompensacion={handleCompensacion}
      onPress={(deuda) => navigation.navigate('EditarDeuda', { deuda })}
    />
  );

  const emptyIcon = tabActivo === 'pagadas' ? '✅' : tabActivo === 'misdeudas' ? '💸' : '🤝';
  const emptyText = loading
    ? 'Cargando...'
    : tabActivo === 'pagadas'
      ? 'No hay deudas pagadas aún'
      : tabActivo === 'misdeudas'
        ? 'No tenés deudas pendientes'
        : 'Nadie te debe nada por ahora';

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={s.titleRow}>
        <View style={s.titleLeft}>
          <Text style={s.title}>Deudas</Text>
          {deudoresPendientes.length > 0 && (
            <View style={s.pendienteBadge}>
              <Text style={s.pendienteBadgeText}>{deudoresPendientes.length}</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity
            onPress={() => { if (buscando) setSearch(''); setBuscando(b => !b); }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Buscar"
          >
            <Ionicons name="search-outline" size={22} color={buscando ? accentText(dark) : secundario} />
          </TouchableOpacity>
          <TouchableOpacity
            style={s.addBtn}
            onPress={() => navigation.navigate('AgregarDeuda', {})}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={22} color={colors.onPrimary} />
          </TouchableOpacity>
          <ProfileAvatarButton size={30} />
        </View>
      </View>

      <View style={s.hero}>
        <View style={s.heroLabelRow}><Ionicons name="swap-vertical-outline" size={14} color={secundario} /><Text style={s.heroLabel}>Neto del mes</Text></View>
        {monedasHero.length === 0 && <Text style={[s.heroAmount, { color: secundario }]}>$ 0,00</Text>}
        {monedasHero.map((moneda, i) => {
          const deben = totalDeudores[moneda] || 0;
          const debo = totalMisDeudas[moneda] || 0;
          const neto = deben - debo;
          const sim = getCurrencySymbol(moneda);
          const color = neto > 0 ? (dark ? colors.positiveText.dark : colors.positiveText.light) : neto < 0 ? colors.negative : secundario;
          return (
            <View key={moneda} style={i > 0 && { marginTop: spacing.xs }}>
              <Text
                numberOfLines={1} adjustsFontSizeToFit
                style={[i === 0 ? s.heroAmount : s.heroAmountSm, { color }]}
                accessibilityLabel={`Neto del mes ${neto >= 0 ? 'a favor' : 'en contra'} ${formatTotal(Math.abs(neto))} ${moneda}`}
              >
                {neto > 0 ? '+' : neto < 0 ? '-' : ''}{sim} {formatTotal(Math.abs(neto))}
              </Text>
              <View style={s.heroChips}>
                <View style={[s.heroChip, { backgroundColor: colors.positive + '1F' }]}>
                  <Ionicons name="arrow-down-circle-outline" size={15} color={(dark ? colors.positiveText.dark : colors.positiveText.light)} />
                  <Text style={[s.heroChipText, { color: (dark ? colors.positiveText.dark : colors.positiveText.light) }]}>Te deben {sim} {formatTotal(deben)}</Text>
                </View>
                <View style={[s.heroChip, { backgroundColor: colors.negative + '1F' }]}>
                  <Ionicons name="arrow-up-circle-outline" size={15} color={colors.negative} />
                  <Text style={[s.heroChipText, { color: colors.negative }]}>Debés {sim} {formatTotal(debo)}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <View style={s.tabsRow}>
        {[
          { key: 'deudores', icon: 'arrow-down-circle-outline', label: 'Me deben', color: (dark ? colors.positiveText.dark : colors.positiveText.light), count: deudoresPendientes.length },
          { key: 'misdeudas', icon: 'arrow-up-circle-outline', label: 'Debo', color: colors.negative, count: misDeudas.length },
          { key: 'pagadas', icon: 'checkmark-done-outline', label: 'Pagadas', color: accentText(dark), count: deudas.filter(d => d.pagado).length },
        ].map(t => (
          <TouchableOpacity
            key={t.key}
            style={[s.tabBtn, tabActivo === t.key && s.tabBtnActive]}
            onPress={() => { setTabActivo(t.key); setSearch(''); }}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: tabActivo === t.key }}
          >
            <Ionicons name={t.icon} size={15} color={tabActivo === t.key ? colors.onPrimary : secundario} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.tabBtnText, tabActivo === t.key && s.tabBtnTextActive]}>
              {t.label}
            </Text>
            {t.count > 0 && (
              <View style={[s.tabBadge, { backgroundColor: tabActivo === t.key ? 'rgba(15,59,39,0.15)' : t.color + '26' }]}>
                <Text style={[s.tabBadgeText, { color: tabActivo === t.key ? colors.onPrimary : t.color }]}>{t.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {(buscando || search.length > 0) && (
        <View style={s.searchRow}>
          <Ionicons name="search-outline" size={16} color={secundario} style={{ marginLeft: spacing.sm }} />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar por nombre..."
            placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoFocus
          />
        </View>
      )}

      <FlatList
        data={gruposPorPersona}
        keyExtractor={item => item.key}
        renderItem={renderGrupo}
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
            <Text style={s.emptyIcon}>{emptyIcon}</Text>
            <Text style={s.emptyText}>{emptyText}</Text>
            {tabActivo === 'deudores' && !loading && (
              <TouchableOpacity
                style={s.emptyBtn}
                onPress={() => navigation.navigate('AgregarDeuda', {})}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle-outline" size={16} color={accentText(dark)} />
                <Text style={s.emptyBtnText}>Agregar deudor</Text>
              </TouchableOpacity>
            )}
          </View>
        }
        contentContainerStyle={gruposPorPersona.length === 0 ? s.emptyContainer : { paddingBottom: spacing.lg + TAB_BAR_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      />

      {modal}
    </SafeAreaView>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  titleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xs,
  },
  titleLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light },
  pendienteBadge: {
    backgroundColor: colors.positive + '22',
    borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3,
  },
  pendienteBadgeText: { ...typography.captionMed, color: dark ? colors.positiveText.dark : colors.positiveText.light },
  addBtn: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    width: 36, height: 36, alignItems: 'center', justifyContent: 'center',
  },
  hero: {
    marginHorizontal: spacing.md, marginBottom: spacing.md,
    backgroundColor: dark ? colors.surface.dark : colors.surface.light,
    borderRadius: radius.lg, borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    paddingHorizontal: spacing.md, paddingVertical: spacing.md,
  },
  heroLabel: { fontSize: 12, fontFamily: fonts.bold, letterSpacing: 0.6, textTransform: 'uppercase', color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  heroAmount: { fontSize: 34, fontFamily: fonts.display, marginTop: 2 },
  heroAmountSm: { fontSize: 22, fontFamily: fonts.display },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  heroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full },
  heroChipText: { fontSize: 13, fontFamily: fonts.semibold },
  tabsRow: {
    flexDirection: 'row', marginHorizontal: spacing.md, marginBottom: spacing.md,
    backgroundColor: dark ? '#0F3826' : '#E4EEE6',
    borderRadius: radius.md, padding: 3,
  },
  tabBtn: { flex: 1, flexDirection: 'row', gap: 5, paddingVertical: 9, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - 1 },
  tabBtnActive: { backgroundColor: colors.primary },
  tabBtnText: { flexShrink: 1, textAlign: 'center', fontSize: 13, fontFamily: fonts.semibold, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  tabBtnTextActive: { color: colors.onPrimary },
  tabBadge: { borderRadius: 99, minWidth: 20, paddingHorizontal: 6, paddingVertical: 1, alignItems: 'center' },
  tabBadgeText: { fontSize: 12, fontFamily: fonts.bold },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    marginHorizontal: spacing.md, marginBottom: spacing.sm,
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
    borderRadius: radius.md, borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    height: 40,
  },
  searchInput: {
    flex: 1, paddingHorizontal: spacing.xs,
    ...typography.body, color: dark ? colors.text.dark : colors.text.light,
    height: 40,
  },
  empty: { alignItems: 'center', paddingTop: spacing.xl * 2 },
  emptyIcon: { fontSize: 48, marginBottom: spacing.md },
  emptyText: { ...typography.body, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, textAlign: 'center', marginBottom: spacing.lg },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.full, borderWidth: 1, borderColor: accentText(dark) },
  emptyBtnText: { ...typography.captionMed, color: accentText(dark) },
  emptyContainer: { flexGrow: 1 },
});
