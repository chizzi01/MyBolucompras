import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  ScrollView, ActivityIndicator, FlatList, Animated, PanResponder
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { notificationService } from '../services/notificationService';
import { useTheme } from '../context/ThemeContext';
import { colors, spacing, radius, typography, fonts, accentText } from '../constants/theme';
import { formatFecha, formatPrecioEuropeo } from '../utils/formatters';
import { useNotificacionesPendientes } from '../hooks/queries/useNotificacionesPendientes';
import { useNotificacionesPendientesMutations } from '../hooks/mutations/useNotificacionesPendientesMutations';


const diaClave = (f) => {
  const d = new Date(f); d.setHours(0, 0, 0, 0);
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const dif = Math.round((hoy - d) / 86400000);
  return dif <= 0 ? 'Hoy' : dif === 1 ? 'Ayer' : dif < 7 ? 'Esta semana' : 'Antes';
};

const hace = (f) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(f).getTime()) / 60000));
  if (min < 1) return 'Ahora';
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d`;
  return new Date(f).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
};

const DELETE_WIDTH = 80;

function NotificationRow({ item, dark, onPress, onDelete }) {
  const s = styles(dark);
  const translateX = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);
  const esPendiente = item.__type === 'pendiente';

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

  return (
    <View style={s.rowContainer}>
      <View style={s.deleteContainer}>
        <TouchableOpacity style={s.deleteBtn} onPress={onDelete} activeOpacity={0.8}>
          <Ionicons name="trash-outline" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <Animated.View style={{ transform: [{ translateX }] }} {...panResponder.panHandlers}>
        <TouchableOpacity
          style={[s.item, esPendiente ? s.pendienteItem : (!item.read && s.unreadItem)]}
          onPress={() => { if (open) { close(); } else { onPress(); } }}
          activeOpacity={0.75}
        >
          <View style={[s.iconTile, esPendiente ? s.iconTilePend : (!item.read && s.iconTileUnread)]}>
            <Ionicons
              name={esPendiente ? 'card' : 'notifications'}
              size={18}
              color={esPendiente || !item.read ? accentText(dark) : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
            />
          </View>
          <View style={s.itemBody}>
            <View style={s.itemHeader}>
              <Text style={[s.itemTitle, !esPendiente && item.read && s.itemTitleRead]} numberOfLines={1}>
                {esPendiente ? (item.comercioRaw || 'Comercio desconocido') : item.title}
              </Text>
              <Text style={s.itemDate}>{hace(esPendiente ? item.fechaDetectada : item.created_at)}</Text>
            </View>
            {esPendiente ? (
              <>
                <Text style={s.itemMessage} numberOfLines={1}>
                  {item.banco || 'Banco no identificado'}
                  {item.medio ? ` · ${item.medio}` : ''}
                  {item.ultimos4 ? ` ····${item.ultimos4}` : ''}
                </Text>
                <View style={s.pendFoot}>
                  {item.monto != null && (
                    <Text style={s.itemMonto} numberOfLines={1}>{formatPrecioEuropeo(item.monto, item.moneda || 'ARS')}</Text>
                  )}
                  <View style={s.ctaPill}>
                    <Text style={s.ctaTxt}>Registrar</Text>
                    <Ionicons name="arrow-forward" size={12} color={colors.onPrimary} />
                  </View>
                </View>
              </>
            ) : (
              <Text style={s.itemMessage} numberOfLines={3}>{item.message}</Text>
            )}
          </View>
          {!esPendiente && !item.read && <View style={s.unreadDot} />}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

export default function NotificationsModal({ visible, onClose, onRefresh, navigation }) {
  const { dark } = useTheme();
  const s = styles(dark);
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const { pendientes } = useNotificacionesPendientes();
  const { descartar } = useNotificacionesPendientesMutations();

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const data = await notificationService.getAll();
      setNotifications(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      fetchNotifications();
    }
  }, [visible]);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
      onRefresh(); // Update unread count in dashboard
    } catch (e) {}
  };

  const handleDelete = async (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    try {
      await notificationService.delete(id);
      onRefresh(); // Update unread count in dashboard
    } catch (e) {
      fetchNotifications(); // algo falló — volvemos a traer la lista real
    }
  };

  const combined = useMemo(() => {
    const notifItems = notifications.map((n) => ({ ...n, __type: 'notification', __fecha: n.created_at }));
    const pendienteItems = pendientes.map((p) => ({ ...p, __type: 'pendiente', __fecha: p.fechaDetectada }));
    const ordenados = [...notifItems, ...pendienteItems].sort(
      (a, b) => new Date(b.__fecha).getTime() - new Date(a.__fecha).getTime(),
    );
    const out = [];
    let prev = null;
    ordenados.forEach((it) => {
      const k = diaClave(it.__fecha);
      if (k !== prev) { out.push({ __type: 'header', id: k, label: k }); prev = k; }
      out.push(it);
    });
    return out;
  }, [notifications, pendientes]);

  const sinLeer = notifications.filter(n => !n.read).length;
  const porRegistrar = pendientes.length;
  const subtitulo = [
    sinLeer > 0 && `${sinLeer} sin leer`,
    porRegistrar > 0 && `${porRegistrar} por registrar`,
  ].filter(Boolean).join(' · ') || 'Todo al día';

  const handlePressItem = (item) => {
    if (item.__type === 'pendiente') {
      onClose();
      navigation.navigate('Agregar', { pendiente: item });
    } else {
      handleMarkAsRead(item.id);
    }
  };

  const handleDeleteItem = (item) => {
    if (item.__type === 'pendiente') {
      descartar.mutate(item.id);
    } else {
      handleDelete(item.id);
    }
  };

  const renderItem = ({ item }) => item.__type === 'header' ? (
    <Text style={s.sectionLabel}>{item.label}</Text>
  ) : (
    <NotificationRow
      item={item}
      dark={dark}
      onPress={() => handlePressItem(item)}
      onDelete={() => handleDeleteItem(item)}
    />
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={s.overlay}>
        <View style={[s.content, { paddingBottom: insets.bottom }]}>
          <View style={s.grabber} />
          <View style={s.header}>
            <View style={s.headIc}>
              <Ionicons name="notifications" size={20} color={accentText(dark)} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>Notificaciones</Text>
              <Text style={s.subtitle}>{subtitulo}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={s.closeBtn} accessibilityLabel="Cerrar" hitSlop={8}>
              <Ionicons name="close" size={20} color={dark ? colors.text.dark : colors.text.light} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={s.center}><ActivityIndicator color={accentText(dark)} /></View>
          ) : (
            <FlatList
              data={combined}
              keyExtractor={item => `${item.__type}:${item.id}`}
              showsVerticalScrollIndicator={false}
              renderItem={renderItem}
              contentContainerStyle={s.list}
              ListEmptyComponent={
                <View style={s.center}>
                  <View style={s.emptyIc}>
                    <Ionicons name="notifications-off-outline" size={32} color={accentText(dark)} />
                  </View>
                  <Text style={s.emptyTitle}>Todo al día</Text>
                  <Text style={s.emptyText}>Acá vas a ver los avisos y las compras detectadas por registrar.</Text>
                </View>
              }
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = (dark) => {
  const text = dark ? colors.text.dark : colors.text.light;
  const sub = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const surface = dark ? colors.surface.dark : colors.surface.light;
  const tint = dark ? '#15472F' : '#E4EEE6';
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    content: {
      backgroundColor: dark ? colors.background.dark : colors.background.light,
      height: '82%', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, overflow: 'hidden',
    },
    grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: 10, backgroundColor: border },
    header: {
      flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2,
      paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md,
      borderBottomWidth: 1, borderBottomColor: border,
    },
    headIc: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tint },
    title: { ...typography.h3, color: text },
    subtitle: { fontSize: 12, fontFamily: fonts.semibold, color: sub, marginTop: 1 },
    closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' },
    list: { padding: spacing.md, paddingBottom: spacing.xl },
    sectionLabel: { fontSize: 12, fontFamily: fonts.bold, letterSpacing: 0.6, textTransform: 'uppercase', color: sub, marginTop: spacing.sm, marginBottom: spacing.sm, marginLeft: 4 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
    emptyIc: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: tint, marginBottom: spacing.md },
    emptyTitle: { ...typography.h3, color: text },
    emptyText: { ...typography.body, color: sub, marginTop: 6, textAlign: 'center' },
    rowContainer: { marginBottom: spacing.sm, overflow: 'hidden', borderRadius: radius.lg },
    deleteContainer: { position: 'absolute', right: 0, top: 0, bottom: 0, width: DELETE_WIDTH, borderRadius: radius.lg, overflow: 'hidden' },
    deleteBtn: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.error },
    item: {
      flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 2, padding: spacing.md,
      borderRadius: radius.lg, backgroundColor: surface, borderWidth: 1, borderColor: border,
    },
    unreadItem: { borderColor: accentText(dark) + '66' },
    pendienteItem: { borderColor: accentText(dark), borderWidth: 1.5 },
    iconTile: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' },
    iconTileUnread: { backgroundColor: tint },
    iconTilePend: { backgroundColor: tint },
    itemBody: { flex: 1, minWidth: 0 },
    itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
    unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 6 },
    itemTitle: { fontSize: 15, fontFamily: fonts.bold, color: text, flexShrink: 1 },
    itemTitleRead: { fontFamily: fonts.semibold, color: sub },
    itemDate: { fontSize: 12, fontFamily: fonts.semibold, color: sub, flexShrink: 0 },
    itemMessage: { fontSize: 13, lineHeight: 18, color: sub, marginTop: 2 },
    pendFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.sm },
    itemMonto: { flex: 1, fontSize: 17, fontFamily: fonts.display, color: text },
    ctaPill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 12, borderRadius: radius.full, backgroundColor: colors.primary },
    ctaTxt: { fontSize: 12, fontFamily: fonts.extrabold, color: colors.onPrimary },
  });
};
