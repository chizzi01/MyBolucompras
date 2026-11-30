import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, PanResponder } from 'react-native';
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, accentText } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getCuotasRestantes, gastoEntraEsteMes } from '../utils/cuotas';
import { formatPrecioEuropeo, parsePrecio } from '../utils/formatters';

const DELETE_WIDTH_SINGLE = 80;
const DELETE_WIDTH_DOUBLE = 160;

const MEDIO_ICON_MAP = {
  'Visa':             { lib: 'fa5', name: 'cc-visa' },
  'MasterCard':       { lib: 'fa5', name: 'cc-mastercard' },
  'Mastercard':       { lib: 'fa5', name: 'cc-mastercard' },
  'American Express': { lib: 'fa5', name: 'cc-amex' },
  'Efectivo':         { lib: 'ion', name: 'cash-outline' },
  'Transferencia':    { lib: 'ion', name: 'swap-horizontal-outline' },
  'Mercado Pago':     { lib: 'mci', name: 'credit-card-fast-outline' },
};

function MedioIcon({ medio, dark }) {
  const def = MEDIO_ICON_MAP[medio];
  const color = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  if (!def) return <Text style={{ ...typography.caption, color }}>{medio}</Text>;
  if (def.lib === 'fa5') return <FontAwesome5 name={def.name} size={22} color={color} brand />;
  if (def.lib === 'mci') return <MaterialCommunityIcons name={def.name} size={18} color={color} />;
  return <Ionicons name={def.name} size={18} color={color} />;
}

// Badge circular de color por categoría — mismo lenguaje que "Modo Previa":
// ícono blanco chico sobre un fondo del color de la etiqueta. Si el gasto
// tiene etiqueta, se muestra el ícono elegido para esa etiqueta; si no,
// se mantiene el ícono del medio de pago como antes.
function CategoryBadge({ medio, color, icono }) {
  const def = MEDIO_ICON_MAP[medio];
  return (
    <View style={[cbStyles.badge, { backgroundColor: color }]}>
      {icono ? (
        <Ionicons name={icono} size={16} color="#fff" />
      ) : def?.lib === 'fa5' ? (
        <FontAwesome5 name={def.name} size={14} color="#fff" brand />
      ) : def?.lib === 'mci' ? (
        <MaterialCommunityIcons name={def.name} size={16} color="#fff" />
      ) : (
        <Ionicons name={def?.name || 'pricetag'} size={16} color="#fff" />
      )}
    </View>
  );
}

const cbStyles = StyleSheet.create({
  badge: {
    width: 38, height: 38, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    marginRight: spacing.sm,
  },
});

const resolveEtiqueta = (nombre, etiquetas = []) => {
  const found = etiquetas.find(e => (typeof e === 'string' ? e : e.nombre) === nombre);
  if (!found) return { nombre, color: colors.primary, icono: null };
  if (typeof found === 'string') return { nombre: found, color: colors.primary, icono: null };
  return { icono: null, ...found };
};

function BoardingPassContent({ gasto, precioDisplay, dark }) {
  const mainBg = dark ? '#051A12' : '#F7F9F7';
  const titleColor = dark ? '#DCE8DF' : '#051A12';
  const priceColor = dark ? '#92FF5F' : '#0F3B27';
  const labelColor = dark ? '#92FF5F' : '#92FF5F';
  const dateColor = dark ? '#6F8F7E' : '#6F8F7E';
  const dividerColor = dark ? '#08261A' : '#CFF1D2';

  return (
    <View style={bpStyles.card}>
      <View style={[bpStyles.main, { backgroundColor: mainBg, borderRightColor: dividerColor }]}>
        <Text style={[bpStyles.tripLabel, { color: labelColor }]}>VIAJE</Text>
        <Text style={[bpStyles.objeto, { color: titleColor }]} numberOfLines={2}>{gasto.objeto}</Text>
        <Text style={[bpStyles.precio, { color: priceColor }]}>{precioDisplay}</Text>
        <Text style={[bpStyles.fecha, { color: dateColor }]}>{gasto.fecha}</Text>
      </View>
      <View style={bpStyles.stub}>
        <Text style={bpStyles.planeEmoji}>✈️</Text>
        <Text style={bpStyles.stubText} numberOfLines={5}>{gasto.viajeNombre}</Text>
      </View>
    </View>
  );
}

const bpStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    minHeight: 80,
  },
  main: {
    flex: 1,
    padding: 12,
    borderRightWidth: 1,
  },
  tripLabel: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  objeto: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  precio: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  fecha: {
    fontSize: 10,
  },
  stub: {
    width: 64,
    backgroundColor: '#92FF5F',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 8,
  },
  planeEmoji: {
    fontSize: 20,
  },
  stubText: {
    color: '#CFF1D2',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
});

export default function GastoCard({ gasto, mydata, onPress, onDelete, onMarkPaid }) {
  const { dark } = useTheme();

  const hasDoubleAction = !!onMarkPaid;
  const DELETE_WIDTH = hasDoubleAction ? DELETE_WIDTH_DOUBLE : DELETE_WIDTH_SINGLE;

  const s = styles(dark, gasto.pagado && !!gasto.compartidoConNombre);

  const translateX = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => {
        const base = open ? -DELETE_WIDTH : 0;
        const next = Math.min(0, Math.max(base + g.dx, -DELETE_WIDTH));
        translateX.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        if (!open && g.dx < -DELETE_WIDTH / 2) {
          Animated.spring(translateX, { toValue: -DELETE_WIDTH, useNativeDriver: true, bounciness: 4 }).start();
          setOpen(true);
        } else if (open && g.dx > DELETE_WIDTH / 2) {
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

  const handleDelete = () => { close(); onDelete(); };
  const handleMarkPaid = () => { close(); onMarkPaid(); };

  const cuotasRest = getCuotasRestantes(gasto, mydata);
  const cuotasColor = getCuotasColor(cuotasRest, dark);
  const entraEsteMes = gastoEntraEsteMes(gasto, mydata);

  const esCuotado = !gasto.isFijo && Number(gasto.cuotas) > 1;
  const precioNum = parsePrecio(gasto.precio);
  const precioCuota = esCuotado ? precioNum / Number(gasto.cuotas) : precioNum;
  const precioDisplay = formatPrecioEuropeo(precioCuota, gasto.moneda);
  const precioTotal = esCuotado ? formatPrecioEuropeo(precioNum, gasto.moneda) : null;
  const etiquetaObj = gasto.etiqueta ? resolveEtiqueta(gasto.etiqueta, mydata.etiquetas) : null;

  const isPaidShared = gasto.pagado && !!gasto.compartidoConNombre;

  return (
    <View style={s.row}>
      <View style={[s.actionsContainer, { width: DELETE_WIDTH }]}>
        {hasDoubleAction && (
          <TouchableOpacity style={s.paidBtn} onPress={handleMarkPaid} activeOpacity={0.8}>
            <Ionicons name="checkmark-circle" size={22} color="#fff" />
            <Text style={s.actionText}>Pagado</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={s.deleteBtn} onPress={handleDelete} activeOpacity={0.8}>
          <Ionicons name="trash-outline" size={22} color="#fff" />
          <Text style={s.actionText}>Eliminar</Text>
        </TouchableOpacity>
      </View>

      <Animated.View
        style={{ transform: [{ translateX }], flex: 1, zIndex: 1, elevation: 1 }}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity
          style={gasto.viajeId ? null : s.card}
          onPress={() => { if (open) { close(); } else { onPress(); } }}
          activeOpacity={0.75}
        >
          {gasto.viajeId ? (
            <BoardingPassContent
              gasto={gasto}
              precioDisplay={precioDisplay}
              dark={dark}
            />
          ) : (
            <View style={[s.rowContent, !entraEsteMes && s.contentDimmed]}>
              <CategoryBadge medio={gasto.medio} color={etiquetaObj?.color || (dark ? '#245440' : '#D8CBAE')} icono={etiquetaObj?.icono} />
              <View style={s.left}>
                <Text style={s.objeto} numberOfLines={1}>{gasto.objeto}</Text>
                <View style={s.meta}>
                  {etiquetaObj ? (
                    <Text style={s.metaText} numberOfLines={1}>{etiquetaObj.nombre}</Text>
                  ) : null}
                  {isPaidShared ? (
                    <View style={s.paidBadge}>
                      <Ionicons name="checkmark-circle" size={10} color={accentText(dark)} />
                      <Text style={s.paidBadgeText}>Pagado</Text>
                    </View>
                  ) : gasto.compartidoConNombre ? (
                    <View style={s.sharedBadge}>
                      <Ionicons name="people-outline" size={10} color={dark ? '#6F8F7E' : '#6F8F7E'} />
                      <Text style={s.sharedBadgeText} numberOfLines={1}>{gasto.compartidoConNombre}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          )}
          {!gasto.viajeId && (
            <View style={[s.right, !entraEsteMes && s.contentDimmed]}>
              <Text style={s.precio}>{precioDisplay}</Text>
              {precioTotal && <Text style={s.precioTotal}>{precioTotal}</Text>}
              <View style={s.badgesRow}>
                {!entraEsteMes && (
                  <View style={s.nextMonthBadge}>
                    <Ionicons name="time-outline" size={11} color={dark ? '#6F8F7E' : '#6F8F7E'} />
                  </View>
                )}
                <View style={[s.cuotasBadge, { backgroundColor: cuotasColor.bg }]}>
                  <Text style={[s.cuotasText, { color: cuotasColor.text }]}>
                    {gasto.isFijo ? '∞' : typeof cuotasRest === 'number' ? `${Math.min(Number(gasto.cuotas), Number(gasto.cuotas) - cuotasRest + 1)}/${gasto.cuotas}` : cuotasRest}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

function getCuotasColor(cuotasRest, dark) {
  if (cuotasRest === '∞') return { bg: dark ? '#1a3a2e' : '#D1FAE5', text: '#10B981' };
  if (cuotasRest === 'N/A') return { bg: dark ? '#0F3826' : '#E4EEE6', text: dark ? '#6F8F7E' : '#6F8F7E' };
  if (cuotasRest <= 0) return { bg: dark ? '#0F3826' : '#E4EEE6', text: dark ? '#4F6F5E' : '#6F8F7E' };
  if (cuotasRest === 1) return { bg: dark ? '#2d2010' : '#FEF3C7', text: '#F59E0B' };
  return { bg: dark ? '#1a3a2e' : '#D1FAE5', text: '#10B981' };
}

const styles = (dark, isPaidShared) => StyleSheet.create({
  row: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    overflow: 'hidden',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: dark ? colors.surface.dark : colors.surface.light,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 6,
    borderWidth: isPaidShared ? 1.5 : 0,
    borderColor: isPaidShared ? accentText(dark) : 'transparent',
    elevation: 1,
    zIndex: 1,
  },
  contentDimmed: { opacity: 0.4 },
  rowContent: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: spacing.sm },
  left: { flex: 1 },
  objeto: { ...typography.bodyBold, color: dark ? colors.text.dark : colors.text.light, marginBottom: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  right: { alignItems: 'flex-end' },
  precio: { ...typography.bodyBold, color: dark ? colors.text.dark : colors.text.light, marginBottom: 2 },
  precioTotal: { ...typography.caption, color: dark ? '#4F6F5E' : '#6F8F7E', marginBottom: 4 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cuotasBadge: { borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 2, minWidth: 44, alignItems: 'center' },
  cuotasText: { ...typography.captionMed, fontWeight: '600' },
  nextMonthBadge: {
    width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: dark ? '#0F3826' : '#E4EEE6',
    borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light,
  },
  actionsContainer: {
    position: 'absolute',
    right: 0, top: 0, bottom: 0,
    flexDirection: 'row',
    borderRadius: radius.lg,
    overflow: 'hidden',
    zIndex: 0,
    elevation: 0,
  },
  paidBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
  },
  deleteBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.error,
  },
  actionText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  sharedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: dark ? '#0F3826' : '#E4EEE6',
    paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: radius.full, borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    maxWidth: 120,
  },
  sharedBadgeText: {
    ...typography.caption, fontSize: 10,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
  },
  paidBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: dark ? '#0d2e1e' : '#D1FAE5',
    paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: radius.full, borderWidth: 1,
    borderColor: accentText(dark),
    maxWidth: 120,
  },
  paidBadgeText: {
    ...typography.caption, fontSize: 10,
    color: accentText(dark), fontWeight: '600',
  },
});
