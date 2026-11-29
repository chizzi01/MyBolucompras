import React, { useRef, useState, useMemo, memo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, fonts } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { getCuotasRestantes, gastoEntraEsteMes, montoMensualDeuda } from '../utils/cuotas';
import { getCurrencySymbol, formatFechaCorta } from '../utils/formatters';

const ACTION_W = 80;

const fmtN = (n) =>
  new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const TIPO_LABEL = { debito: 'Débito', credito: 'Crédito', transferencia: 'Transferencia' };

function getCuotasDeuda(deuda, mydata) {
  if (deuda.isFijo) return '∞';
  const cuotas = parseInt(deuda.cuotas) || 1;
  if (cuotas <= 1) return null;
  const restantes = getCuotasRestantes({ ...deuda, fecha: deuda.fechaDeuda }, mydata);
  if (restantes === '∞') return '∞';
  const restantesNum = Number(restantes);
  if (isNaN(restantesNum) || restantesNum <= 0) return `${cuotas}/${cuotas}`;
  const current = Math.max(1, cuotas - restantesNum + 1);
  return `${current}/${cuotas}`;
}

// Card compacta (2 líneas). El swipe queda como atajo; "Marcar pagada" es visible.
const DeudaCard = memo(function DeudaCard({ deuda, mydata, onMarkPaid, onDelete, onRecordar, onPress }) {
  const { dark } = useTheme();

  const actions = [
    onRecordar && { key: 'recordar', color: colors.warning, icon: 'notifications-outline', label: 'Recordar', fn: onRecordar },
    onMarkPaid && { key: 'paid', color: colors.positive, icon: 'checkmark-circle', label: 'Pagada', fn: onMarkPaid },
    { key: 'delete', color: colors.negative, icon: 'trash-outline', label: 'Eliminar', fn: onDelete },
  ].filter(Boolean);

  const DELETE_WIDTH = actions.length * ACTION_W;
  const s = styles(dark, deuda.pagado);

  const translateX = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => {
        const base = open ? -DELETE_WIDTH : 0;
        translateX.setValue(Math.min(0, Math.max(base + g.dx, -DELETE_WIDTH)));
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

  const cuotasInfo = useMemo(
    () => deuda.pagado ? null : getCuotasDeuda(deuda, mydata),
    [deuda.pagado, deuda.isFijo, deuda.cuotas, deuda.fechaDeuda, deuda.tipo, mydata]
  );
  // Compra en cuotas hecha después del cierre: entra recién el mes que viene.
  const entraEsteMes = deuda.pagado || gastoEntraEsteMes({ ...deuda, fecha: deuda.fechaDeuda }, mydata);
  const simbolo = getCurrencySymbol(deuda.moneda);
  const secundario = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  // Mismo número que el header del grupo: cuota del mes (o monto si ya está pagada).
  const montoMes = deuda.pagado ? deuda.monto : montoMensualDeuda(deuda, mydata);
  const colorMonto = !entraEsteMes ? secundario : (deuda.pagado || deuda.esAcreedor ? colors.positive : colors.negative);
  const enCuotas = cuotasInfo && cuotasInfo !== '∞';

  const sub = [
    deuda.isFijo ? 'Fija' : (TIPO_LABEL[deuda.tipo] || deuda.tipo),
    enCuotas ? `cuota ${cuotasInfo}` : null,
    enCuotas ? `de ${simbolo} ${fmtN(deuda.monto)}` : null,
    deuda.medio || null,
  ].filter(Boolean).join(' · ');

  let estado = null;
  if (deuda.pagado) {
    estado = {
      txt: deuda.fechaPago ? `${deuda.esAcreedor ? 'Cobrado' : 'Pagado'} el ${formatFechaCorta(deuda.fechaPago)}` : 'Pagada',
      color: colors.positive, icon: 'checkmark-circle-outline',
    };
  } else if (!entraEsteMes) {
    estado = { txt: 'Empieza el mes próximo', color: colors.warning, icon: 'time-outline' };
  } else if (deuda.fechaDeuda) {
    estado = { txt: `Desde ${formatFechaCorta(deuda.fechaDeuda)}`, color: secundario, icon: 'calendar-outline' };
  }

  const ultimoRecordatorio = useMemo(() => {
    if (!deuda.ultimoRecordatorio) return null;
    const dias = Math.floor((Date.now() - new Date(deuda.ultimoRecordatorio).getTime()) / 86400000);
    if (dias === 0) return 'Recordatorio enviado hoy';
    if (dias === 1) return 'Recordatorio hace 1 día';
    return `Recordatorio hace ${dias} días`;
  }, [deuda.ultimoRecordatorio]);

  return (
    <View style={s.row}>
      <View style={[s.actionsContainer, { width: DELETE_WIDTH }]}>
        {actions.map(a => (
          <TouchableOpacity
            key={a.key}
            style={[s.actionBtn, { backgroundColor: a.color }]}
            onPress={() => { close(); a.fn(); }}
            activeOpacity={0.8}
          >
            <Ionicons name={a.icon} size={22} color="#fff" />
            <Text style={s.actionText}>{a.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Animated.View
        style={{ transform: [{ translateX }], flex: 1, zIndex: 1, elevation: 1 }}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity
          style={s.card}
          onPress={() => { if (open) { close(); } else { onPress?.(); } }}
          activeOpacity={0.75}
          accessibilityLabel={`${deuda.descripcion || 'Deuda'} con ${deuda.nombre}, ${simbolo} ${fmtN(montoMes)}`}
        >
          <View style={s.line}>
            <View style={s.titleWrap}>
              <Text style={s.titulo} numberOfLines={1}>{deuda.descripcion || `Deuda con ${deuda.nombre}`}</Text>
              {!!deuda.compartidoConNombre && <Ionicons name="people-outline" size={13} color={colors.primary} />}
            </View>
            <Text style={[s.monto, { color: colorMonto }]}>{simbolo} {fmtN(montoMes)}</Text>
          </View>
          <View style={s.line}>
            <Text style={s.sub} numberOfLines={1}>{sub}</Text>
            {estado && (
              <View style={s.estadoWrap}>
                <Ionicons name={estado.icon} size={13} color={estado.color} />
                <Text style={[s.estado, { color: estado.color }]} numberOfLines={1}>{estado.txt}</Text>
              </View>
            )}
          </View>
          {ultimoRecordatorio && !deuda.pagado && (
            <View style={s.recWrap}>
              <Ionicons name="notifications-outline" size={13} color={colors.warning} />
              <Text style={s.recordatorioText}>{ultimoRecordatorio}</Text>
            </View>
          )}
          {!!onMarkPaid && (
            <TouchableOpacity
              style={s.pagarBtn}
              onPress={onMarkPaid}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              activeOpacity={0.8}
            >
              <Ionicons name="checkmark-circle-outline" size={16} color={(dark ? colors.positiveText.dark : colors.positiveText.light)} />
              <Text style={s.pagarBtnText}>Marcar pagada</Text>
            </TouchableOpacity>
          )}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
});

export default DeudaCard;

const styles = (dark, isPaid) => {
  const sec = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  return StyleSheet.create({
    row: { marginHorizontal: spacing.md, marginVertical: spacing.xs / 2 + 1, overflow: 'hidden' },
    card: {
      backgroundColor: dark ? colors.surface.dark : colors.surface.light,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      borderWidth: isPaid ? 1 : 0,
      borderColor: isPaid ? colors.positive + '80' : 'transparent',
      elevation: 1, zIndex: 1,
    },
    line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
    titulo: { ...typography.bodyBold, flexShrink: 1, color: dark ? colors.text.dark : colors.text.light },
    monto: { fontSize: 16, fontFamily: fonts.extrabold },
    sub: { flex: 1, fontSize: 12, color: sec, marginTop: 2 },
    estadoWrap: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, maxWidth: '50%' },
    estado: { fontSize: 12, fontFamily: fonts.semibold, flexShrink: 1, textAlign: 'right' },
    recWrap: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
    recordatorioText: { fontSize: 12, color: colors.warning },
    pagarBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      marginTop: spacing.sm, height: 36, borderRadius: radius.md,
      borderWidth: 1, borderColor: colors.positive,
    },
    pagarBtnText: { fontSize: 13, fontFamily: fonts.bold, color: dark ? colors.positiveText.dark : colors.positiveText.light },
    actionsContainer: {
      position: 'absolute', right: 0, top: 0, bottom: 0,
      flexDirection: 'row', borderRadius: radius.lg, overflow: 'hidden',
      zIndex: 0, elevation: 0,
    },
    actionBtn: { width: ACTION_W, justifyContent: 'center', alignItems: 'center', gap: 4 },
    actionText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  });
};
