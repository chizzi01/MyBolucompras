import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Switch, Platform, AppState,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useModal } from '../hooks/useModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useConfiguracionMutations } from '../hooks/mutations/useConfiguracionMutations';
import { useViajes } from '../hooks/queries/useViajes';
import { useTheme } from '../context/ThemeContext';
import { navigate } from '../navigation/navigationRef';
import { colors, spacing, radius, typography, accentText } from '../constants/theme';
import { formatARS, toISODate } from '../utils/formatters';
import { addMonths } from '../utils/cuotas';
import { BANCOS, MEDIOS_DE_PAGO, MONEDAS, ETIQUETA_ICON_DEFAULT } from '../constants/catalogos';
import { notificationListenerBridge } from '../services/notificationListenerBridge';
import { gastosService } from '../services/gastosService';
import CrearEtiquetaModal from '../components/CrearEtiquetaModal';
import { useQueryClient } from '@tanstack/react-query';

function AccordionSection({ title, children, dark, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: open ? spacing.sm : 0,
      paddingVertical: 2,
    },
    label: {
      ...typography.captionMed,
      color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
  });
  return (
    <>
      <TouchableOpacity style={s.header} onPress={() => setOpen(v => !v)} activeOpacity={0.7}>
        <Text style={s.label}>{title}</Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={15}
          color={dark ? colors.textSecondary.dark : colors.textSecondary.light}
        />
      </TouchableOpacity>
      {open && children}
    </>
  );
}

export default function ConfiguracionScreen({ navigation }) {
  const { user, signOut, biometricEnabled, biometricAvailable, enableBiometric } = useAuth();
  const { mydata } = useConfiguracion();
  const { actualizar } = useConfiguracionMutations();
  const { viajesActivos } = useViajes();
  const { dark, mode, setTheme } = useTheme();
  const s = styles(dark);
  const { showModal, modal } = useModal();

  const today = toISODate(new Date());
  const viajeModoActivo = mydata.modoViajeActivo
    ? viajesActivos.find(v => v.id === mydata.modoViajeViajeId)
    : null;
  const viajesEnCurso = viajesActivos.filter(
    v => v.fechaDesde && v.fechaHasta && v.fechaDesde <= today && today <= v.fechaHasta
  );
  const viajeParaActivar = viajesEnCurso.length > 0
    ? viajesEnCurso.reduce((max, v) => (v.fechaDesde > max.fechaDesde ? v : max), viajesEnCurso[0])
    : null;
  const modoViajeSubtitle = viajeModoActivo
    ? `Activo: ${viajeModoActivo.emoji} ${viajeModoActivo.titulo}`
    : viajeParaActivar
      ? `Tocá para activarlo: ${viajeParaActivar.emoji} ${viajeParaActivar.titulo}`
      : 'No hay ningún viaje en curso';

  const handleToggleModoViaje = async (nextValue) => {
    try {
      if (nextValue) {
        if (!viajeParaActivar) return;
        const promptedIds = [...new Set([...(mydata.modoViajePromptedIds || []), viajeParaActivar.id])];
        await actualizar.mutateAsync({
          modoViajeActivo: true,
          modoViajeViajeId: viajeParaActivar.id,
          modoViajePromptedIds: promptedIds,
        });
        navigate('ViajeDetail', { viajeId: viajeParaActivar.id });
      } else {
        await actualizar.mutateAsync({ modoViajeActivo: false, modoViajeViajeId: null });
      }
    } catch (err) {
      console.warn('[ModoViaje] Error al cambiar estado:', err?.message ?? err);
    }
  };

  const nombre = user?.user_metadata?.nombre || user?.email?.split('@')[0] || 'Usuario';

  const [deteccionAutomaticaActiva, setDeteccionAutomaticaActiva] = useState(false);
  const [bateriaOk, setBateriaOk] = useState(true);

  const revisarPermisoNotificaciones = useCallback(async () => {
    if (Platform.OS !== 'android') return;
    try {
      const tiene = await notificationListenerBridge.tienePermiso();
      setDeteccionAutomaticaActiva(tiene);
      setBateriaOk(await notificationListenerBridge.ignoraOptimizacionBateria());
    } catch {
      setDeteccionAutomaticaActiva(false);
    }
  }, []);

  useEffect(() => {
    revisarPermisoNotificaciones();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') revisarPermisoNotificaciones();
    });
    return () => subscription.remove();
  }, [revisarPermisoNotificaciones]);

  const handleToggleDeteccionAutomatica = () => {
    if (deteccionAutomaticaActiva) {
      showModal({
        type: 'info',
        title: 'Desactivar detección automática',
        message: 'Para desactivarla, quitá el permiso desde Ajustes del sistema → Notificaciones → Acceso a notificaciones → Budget Buddy.',
      });
      return;
    }
    showModal({
      type: 'info',
      title: 'Detectar compras automáticamente',
      message: 'Budget Buddy va a leer las notificaciones de tu app de banco para sugerirte cargar la compra. No lee WhatsApp ni mensajes personales, y nunca carga un gasto sin que lo confirmes vos.',
      confirmText: 'Ir a Ajustes',
      onConfirm: () => notificationListenerBridge.abrirAjustesDePermiso(),
    });
  };

  const [fondos, setFondos] = useState(String(mydata.fondos || ''));
  
  const [cierreDate, setCierreDate] = useState(new Date());
  const [vencimientoDate, setVencimientoDate] = useState(new Date());
  const [cierreAnteriorDate, setCierreAnteriorDate] = useState(new Date());
  const [vencimientoAnteriorDate, setVencimientoAnteriorDate] = useState(new Date());
  
  const [showPicker, setShowPicker] = useState(null); // 'cierre', 'vencimiento', etc.
  
  const [loadingFondos, setLoadingFondos] = useState(false);
  const [loadingFechas, setLoadingFechas] = useState(false);

  const [mediosHabilitados, setMediosHabilitados] = useState(
    mydata.mediosHabilitados?.length > 0 ? mydata.mediosHabilitados : [...MEDIOS_DE_PAGO]
  );
  const [bancosHabilitados, setBancosHabilitados] = useState(
    mydata.bancosHabilitados?.length > 0 ? mydata.bancosHabilitados : [...BANCOS]
  );
  const [monedaPreferida, setMonedaPreferida] = useState(mydata.monedaPreferida || 'ARS');
  const [monedaOpen, setMonedaOpen] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [etiquetas, setEtiquetas] = useState(mydata.etiquetas || []);
  const [modalEtiquetaVisible, setModalEtiquetaVisible] = useState(false);
  const [etiquetaEditando, setEtiquetaEditando] = useState(null);
  const queryClient = useQueryClient();

  // Helper to parse YYYY-MM-DD to Date
  const parseDBDate = (str) => {
    if (!str) return new Date();
    const [y, m, d] = str.split('-');
    return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
  };

  const formatDateToDB = toISODate;
  const formatDateToDisplay = (date) => {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  useEffect(() => {
    setFondos(String(mydata.fondos || ''));
    setCierreDate(parseDBDate(mydata.cierre));
    setVencimientoDate(parseDBDate(mydata.vencimiento));
    // Sin "anteriores" guardados se proponen un mes antes del actual, no la fecha de hoy.
    setCierreAnteriorDate(mydata.cierreAnterior
      ? parseDBDate(mydata.cierreAnterior)
      : addMonths(parseDBDate(mydata.cierre), -1));
    setVencimientoAnteriorDate(mydata.vencimientoAnterior
      ? parseDBDate(mydata.vencimientoAnterior)
      : addMonths(parseDBDate(mydata.vencimiento), -1));
    setEtiquetas(mydata.etiquetas || []);
    setMonedaPreferida(mydata.monedaPreferida || 'ARS');
    if (mydata.mediosHabilitados?.length > 0) setMediosHabilitados(mydata.mediosHabilitados);
    if (mydata.bancosHabilitados?.length > 0) setBancosHabilitados(mydata.bancosHabilitados);
  }, [mydata]);

  const handleGuardarFondos = async () => {
    setLoadingFondos(true);
    try {
      await actualizar.mutateAsync({ fondos: Number(fondos) });
      showModal({ type: 'success', title: 'Fondos actualizados', message: 'Los fondos disponibles fueron guardados.' });
    } catch (err) {
      showModal({ type: 'error', title: 'Error', message: err.message });
    } finally {
      setLoadingFondos(false);
    }
  };

  const handleGuardarFechas = async () => {
    setLoadingFechas(true);
    try {
      await actualizar.mutateAsync({
        cierre: formatDateToDB(cierreDate),
        vencimiento: formatDateToDB(vencimientoDate),
        cierreAnterior: formatDateToDB(cierreAnteriorDate),
        vencimientoAnterior: formatDateToDB(vencimientoAnteriorDate),
      });
      showModal({ type: 'success', title: 'Fechas actualizadas', message: 'Las fechas de tarjeta fueron guardadas.' });
    } catch (err) {
      showModal({ type: 'error', title: 'Error', message: err.message });
    } finally {
      setLoadingFechas(false);
    }
  };

  const toggleMedio = async (medio) => {
    const next = mediosHabilitados.includes(medio)
      ? mediosHabilitados.filter(m => m !== medio)
      : [...mediosHabilitados, medio];
    setMediosHabilitados(next);
    await actualizar.mutateAsync({ mediosHabilitados: next });
  };

  const toggleBanco = async (banco) => {
    const next = bancosHabilitados.includes(banco)
      ? bancosHabilitados.filter(b => b !== banco)
      : [...bancosHabilitados, banco];
    setBancosHabilitados(next);
    await actualizar.mutateAsync({ bancosHabilitados: next });
  };

  const handleMoneda = async (moneda) => {
    setMonedaPreferida(moneda);
    setMonedaOpen(false);
    await actualizar.mutateAsync({ monedaPreferida: moneda });
  };

  const handleGuardarEtiqueta = async (data) => {
    if (etiquetaEditando) {
      const nombreAnterior = etiquetaEditando.nombre;
      const next = etiquetas.map(e => {
        const nombre = typeof e === 'string' ? e : e.nombre;
        return nombre === nombreAnterior ? data : e;
      });
      if (data.nombre !== nombreAnterior) {
        await gastosService.renombrarEtiqueta(nombreAnterior, data.nombre);
        queryClient.invalidateQueries({ queryKey: ['gastos', user.id] });
      }
      await actualizar.mutateAsync({ etiquetas: next });
      setEtiquetas(next);
    } else {
      const next = [...etiquetas, data];
      await actualizar.mutateAsync({ etiquetas: next });
      setEtiquetas(next);
    }
  };

  const handleEliminarEtiqueta = async (nombre) => {
    const next = etiquetas.filter(e => (typeof e === 'string' ? e : e.nombre) !== nombre);
    await actualizar.mutateAsync({ etiquetas: next });
    setEtiquetas(next);
  };

  const handleLogout = () => {
    showModal({
      type: 'confirm',
      title: 'Cerrar sesión',
      message: '¿Seguro que querés cerrar sesión?',
      confirmText: 'Salir',
      onConfirm: signOut,
    });
  };

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      {modal}
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.pageHeader}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={s.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons name="chevron-back" size={22} color={dark ? colors.text.dark : colors.text.light} />
          </TouchableOpacity>
          <Text style={s.pageTitle}>Configuración</Text>
        </View>

        {/* Perfil */}
        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{nombre[0]?.toUpperCase()}</Text>
          </View>
          <View style={s.profileInfo}>
            <Text style={s.profileNombre}>{nombre}</Text>
            <Text style={s.profileEmail}>{user?.email}</Text>
          </View>
        </View>

        {/* Tarjetas y cierres */}
        <TouchableOpacity
          style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
          onPress={() => navigation.navigate('TarjetasCierres')}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Tarjetas y cierres"
        >
          <Ionicons name="card-outline" size={22} color={accentText(dark)} />
          <View style={{ flex: 1 }}>
            <Text style={{ ...typography.bodyBold, color: dark ? colors.text.dark : colors.text.light }}>Tarjetas y cierres</Text>
            <Text style={{ ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light }}>Cierre y vencimiento de cada tarjeta</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={dark ? colors.textSecondary.dark : colors.textSecondary.light} />
        </TouchableOpacity>

        {/* Apariencia */}
        <AccordionSection title="Apariencia" dark={dark} defaultOpen>
          <View style={s.card}>
            <View style={s.themeRow}>
              {[
                { key: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
                { key: 'light', label: 'Claro', icon: 'sunny-outline' },
                { key: 'dark', label: 'Oscuro', icon: 'moon-outline' },
              ].map(opt => (
                <TouchableOpacity
                  key={opt.key}
                  style={[s.themeBtn, mode === opt.key && s.themeBtnActive]}
                  onPress={() => setTheme(opt.key)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={opt.icon}
                    size={20}
                    color={mode === opt.key ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
                  />
                  <Text style={[s.themeBtnText, mode === opt.key && s.themeBtnTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </AccordionSection>

        {/* Moneda preferida */}
        <AccordionSection title="Moneda preferida" dark={dark}>
          <View style={s.card}>
            <TouchableOpacity
              style={[s.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
              onPress={() => setMonedaOpen(v => !v)}
            >
              <Text style={{ ...typography.body, color: dark ? colors.text.dark : colors.text.light }}>
                {MONEDAS.find(m => m.codigo === monedaPreferida)?.nombre || monedaPreferida}
              </Text>
              <Ionicons name={monedaOpen ? 'chevron-up' : 'chevron-down'} size={16} color={dark ? colors.textSecondary.dark : colors.textSecondary.light} />
            </TouchableOpacity>
            {monedaOpen && (
              <View style={s.dropdownList}>
                {MONEDAS.map(m => (
                  <TouchableOpacity
                    key={m.codigo}
                    style={[s.dropdownItem, monedaPreferida === m.codigo && s.dropdownItemActive]}
                    onPress={() => handleMoneda(m.codigo)}
                  >
                    <Text style={[s.dropdownItemText, monedaPreferida === m.codigo && s.dropdownItemTextActive]}>
                      {m.simbolo}  {m.nombre} ({m.codigo})
                    </Text>
                    {monedaPreferida === m.codigo && <Ionicons name="checkmark" size={16} color={accentText(dark)} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </AccordionSection>

        {/* Medios habilitados — pills */}
        <AccordionSection title="Medios de pago" dark={dark}>
          <View style={s.card}>
            <View style={s.pillsWrap}>
              {MEDIOS_DE_PAGO.map(medio => {
                const enabled = mediosHabilitados.includes(medio);
                return (
                  <TouchableOpacity
                    key={medio}
                    style={[s.togglePill, enabled && s.togglePillActive]}
                    onPress={() => toggleMedio(medio)}
                    activeOpacity={0.7}
                  >
                    <Text style={[s.togglePillText, enabled && s.togglePillTextActive]}>{medio}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </AccordionSection>

        {/* Bancos habilitados — pills */}
        <AccordionSection title="Bancos" dark={dark}>
          <View style={s.card}>
            <View style={s.pillsWrap}>
              {BANCOS.map(banco => {
                const enabled = bancosHabilitados.includes(banco);
                return (
                  <TouchableOpacity
                    key={banco}
                    style={[s.togglePill, enabled && s.togglePillActive]}
                    onPress={() => toggleBanco(banco)}
                    activeOpacity={0.7}
                  >
                    <Text style={[s.togglePillText, enabled && s.togglePillTextActive]}>{banco}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </AccordionSection>

        {/* Etiquetas */}
        <AccordionSection title="Etiquetas" dark={dark} defaultOpen>
          <View style={s.card}>
            <View style={s.tagsWrap}>
              {etiquetas.map(tag => {
                const nombre = typeof tag === 'string' ? tag : tag.nombre;
                const color = typeof tag === 'string' ? colors.primary : tag.color;
                const icono = (typeof tag === 'string' ? null : tag.icono) || ETIQUETA_ICON_DEFAULT;
                const tagObj = typeof tag === 'string' ? { nombre: tag, color: colors.primary, icono } : tag;
                return (
                  <TouchableOpacity
                    key={nombre}
                    style={[s.tagChip, { backgroundColor: color + '25', borderColor: color }]}
                    onPress={() => { setEtiquetaEditando(tagObj); setModalEtiquetaVisible(true); }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name={icono} size={13} color={color} />
                    <Text style={[s.tagChipText, { color }]}>{nombre}</Text>
                    <TouchableOpacity
                      onPress={() => handleEliminarEtiqueta(nombre)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Ionicons name="close-circle" size={16} color={color} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              style={[s.saveBtn, { marginTop: spacing.md, flexDirection: 'row', gap: 6 }]}
              onPress={() => { setEtiquetaEditando(null); setModalEtiquetaVisible(true); }}
            >
              <Ionicons name="add" size={18} color={colors.onPrimary} />
              <Text style={s.saveBtnText}>Nueva etiqueta</Text>
            </TouchableOpacity>
          </View>
        </AccordionSection>

        <CrearEtiquetaModal
          visible={modalEtiquetaVisible}
          onClose={() => { setModalEtiquetaVisible(false); setEtiquetaEditando(null); }}
          onGuardar={handleGuardarEtiqueta}
          etiqueta={etiquetaEditando}
          existentes={etiquetas}
        />

        {/* Fondos */}
        <AccordionSection title="Fondos disponibles" dark={dark} defaultOpen>
          <View style={s.card}>
            <Text style={s.cardLabel}>
              Fondos actuales: <Text style={s.fondosValue}>$ {formatARS(mydata.fondos)}</Text>
            </Text>
            <TextInput
              style={s.input}
              value={fondos}
              onChangeText={setFondos}
              keyboardType="decimal-pad"
              placeholder="Nuevo monto"
              placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'}
            />
            <TouchableOpacity style={s.saveBtn} onPress={handleGuardarFondos} disabled={loadingFondos}>
              {loadingFondos
                ? <ActivityIndicator color={colors.onPrimary} size="small" />
                : <Text style={s.saveBtnText}>Actualizar fondos</Text>
              }
            </TouchableOpacity>
          </View>
        </AccordionSection>

        {/* Fechas tarjeta */}
        <AccordionSection title="Fechas de tarjeta" dark={dark}>
          <View style={s.card}>
            <Text style={s.hint}>Usadas para calcular cuotas restantes en crédito</Text>
            
            <FieldLabel text="Cierre actual" dark={dark} />
            <TouchableOpacity style={s.input} onPress={() => setShowPicker('cierre')}>
              <Text style={{ color: dark ? colors.text.dark : colors.text.light }}>{formatDateToDisplay(cierreDate)}</Text>
            </TouchableOpacity>
            {showPicker === 'cierre' && (
              <DateTimePicker
                value={cierreDate}
                mode="date"
                display="default"
                onChange={(e, date) => {
                  setShowPicker(null);
                  if (date) setCierreDate(date);
                }}
              />
            )}

            <FieldLabel text="Vencimiento actual" dark={dark} />
            <TouchableOpacity style={s.input} onPress={() => setShowPicker('vencimiento')}>
              <Text style={{ color: dark ? colors.text.dark : colors.text.light }}>{formatDateToDisplay(vencimientoDate)}</Text>
            </TouchableOpacity>
            {showPicker === 'vencimiento' && (
              <DateTimePicker
                value={vencimientoDate}
                mode="date"
                display="default"
                onChange={(e, date) => {
                  setShowPicker(null);
                  if (date) setVencimientoDate(date);
                }}
              />
            )}

            <FieldLabel text="Cierre anterior" dark={dark} />
            <TouchableOpacity style={s.input} onPress={() => setShowPicker('cierreAnterior')}>
              <Text style={{ color: dark ? colors.text.dark : colors.text.light }}>{formatDateToDisplay(cierreAnteriorDate)}</Text>
            </TouchableOpacity>
            {showPicker === 'cierreAnterior' && (
              <DateTimePicker
                value={cierreAnteriorDate}
                mode="date"
                display="default"
                onChange={(e, date) => {
                  setShowPicker(null);
                  if (date) setCierreAnteriorDate(date);
                }}
              />
            )}

            <FieldLabel text="Vencimiento anterior" dark={dark} />
            <TouchableOpacity style={s.input} onPress={() => setShowPicker('vencimientoAnterior')}>
              <Text style={{ color: dark ? colors.text.dark : colors.text.light }}>{formatDateToDisplay(vencimientoAnteriorDate)}</Text>
            </TouchableOpacity>
            {showPicker === 'vencimientoAnterior' && (
              <DateTimePicker
                value={vencimientoAnteriorDate}
                mode="date"
                display="default"
                onChange={(e, date) => {
                  setShowPicker(null);
                  if (date) setVencimientoAnteriorDate(date);
                }}
              />
            )}

            <TouchableOpacity style={s.saveBtn} onPress={handleGuardarFechas} disabled={loadingFechas}>
              {loadingFechas
                ? <ActivityIndicator color={colors.onPrimary} size="small" />
                : <Text style={s.saveBtnText}>Guardar fechas</Text>
              }
            </TouchableOpacity>
          </View>
        </AccordionSection>

        {/* Seguridad */}
        <AccordionSection title="Seguridad" dark={dark}>
          <View style={s.card}>
            <View style={s.bioRow}>
              <View style={s.bioInfo}>
                <Ionicons name="finger-print" size={22} color={biometricEnabled ? accentText(dark) : (dark ? '#4F6F5E' : '#6F8F7E')} />
                <View style={{ flex: 1 }}>
                  <Text style={s.bioTitle}>Huella / Face ID</Text>
                  <Text style={s.bioSub}>
                    {biometricAvailable
                      ? 'Desbloquear la app con biometría'
                      : 'No disponible en este dispositivo'}
                  </Text>
                </View>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={biometricAvailable ? enableBiometric : undefined}
                disabled={!biometricAvailable}
                trackColor={{ false: dark ? '#245440' : '#B7D3C2', true: colors.primary }}
                thumbColor="#fff"
              />
            </View>
          </View>
        </AccordionSection>

        {/* Detección automática */}
        {Platform.OS === 'android' && (
          <AccordionSection title="Detección automática" dark={dark}>
            <View style={s.card}>
              <View style={s.bioRow}>
                <View style={s.bioInfo}>
                  <Ionicons
                    name="notifications-outline"
                    size={22}
                    color={deteccionAutomaticaActiva ? accentText(dark) : (dark ? '#4F6F5E' : '#6F8F7E')}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.bioTitle}>Detectar compras automáticamente</Text>
                    <Text style={s.bioSub}>
                      Lee las notificaciones de tu app de banco y te sugiere cargar la compra.
                    </Text>
                  </View>
                </View>
                <Switch
                  value={deteccionAutomaticaActiva}
                  onValueChange={handleToggleDeteccionAutomatica}
                  trackColor={{ false: dark ? '#245440' : '#B7D3C2', true: colors.primary }}
                  thumbColor="#fff"
                />
              </View>
              {deteccionAutomaticaActiva && !bateriaOk && (
                <TouchableOpacity onPress={() => notificationListenerBridge.pedirIgnorarOptimizacionBateria()}>
                  <Text style={[s.bioSub, { color: accentText(dark), marginTop: 8 }]}>
                    El sistema puede frenar la detección con la app cerrada. Tocá para excluirla del ahorro de batería.
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </AccordionSection>
        )}

        {/* Viajes */}
        <AccordionSection title="Viajes" dark={dark}>
          <View style={s.card}>
            <View style={s.bioRow}>
              <View style={s.bioInfo}>
                <Ionicons name="airplane-outline" size={22} color={(mydata.modoViajeActivo || viajeParaActivar) ? accentText(dark) : (dark ? '#4F6F5E' : '#6F8F7E')} />
                <View style={{ flex: 1 }}>
                  <Text style={s.bioTitle}>Modo Viaje</Text>
                  <Text style={s.bioSub}>{modoViajeSubtitle}</Text>
                </View>
              </View>
              <Switch
                value={mydata.modoViajeActivo}
                onValueChange={(mydata.modoViajeActivo || viajeParaActivar) ? handleToggleModoViaje : undefined}
                disabled={!mydata.modoViajeActivo && !viajeParaActivar}
                trackColor={{ false: dark ? '#245440' : '#B7D3C2', true: colors.primary }}
                thumbColor="#fff"
              />
            </View>
          </View>
        </AccordionSection>

        {/* Cerrar sesión */}
        <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
          <Text style={s.logoutText}>Cerrar sesión</Text>
        </TouchableOpacity>

        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function FieldLabel({ text, dark }) {
  return (
    <Text style={{
      ...typography.captionMed,
      color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
      marginBottom: 6,
      marginTop: spacing.sm,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    }}>
      {text}
    </Text>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  scroll: { padding: spacing.md },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.md },
  backBtn: { padding: 4, marginLeft: -4 },
  pageTitle: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: dark ? colors.surface.dark : colors.surface.light,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    gap: spacing.md,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.onPrimary, fontSize: 20, fontWeight: '700' },
  profileInfo: { flex: 1 },
  profileNombre: { ...typography.bodyBold, color: dark ? colors.text.dark : colors.text.light },
  profileEmail: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginTop: 2 },
  card: {
    backgroundColor: dark ? colors.surface.dark : colors.surface.light,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    marginBottom: spacing.sm,
  },
  cardLabel: { ...typography.body, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginBottom: spacing.sm },
  fondosValue: { color: accentText(dark), fontWeight: '700' },
  hint: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginBottom: spacing.sm, fontStyle: 'italic' },
  input: {
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    ...typography.body,
    color: dark ? colors.text.dark : colors.text.light,
    marginBottom: spacing.sm,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 11,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  saveBtnText: { color: colors.onPrimary, fontWeight: '600', fontSize: 15 },
  themeRow: { flexDirection: 'row', gap: spacing.sm },
  themeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 11, borderRadius: radius.md, borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
  },
  themeBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  themeBtnText: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  themeBtnTextActive: { color: colors.onPrimary, fontWeight: '600' },
  // Pills para medios/bancos
  pillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  togglePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
  },
  togglePillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  togglePillText: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  togglePillTextActive: { color: colors.onPrimary, fontWeight: '600' },
  // Dropdown moneda
  dropdownList: { borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, borderRadius: radius.md, marginTop: 4, overflow: 'hidden' },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: dark ? colors.border.dark : colors.border.light },
  dropdownItemActive: { backgroundColor: dark ? '#0F3826' : '#E4EEE6' },
  dropdownItemText: { ...typography.body, color: dark ? colors.text.dark : colors.text.light },
  dropdownItemTextActive: { color: accentText(dark), fontWeight: '600' },
  // Etiquetas
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tagChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 6 },
  tagChipText: { ...typography.captionMed },
  // Biometric
  bioRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bioInfo: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  bioTitle: { ...typography.bodyMed, color: dark ? colors.text.dark : colors.text.light },
  bioSub: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginTop: 2 },
  // Logout
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.sm, marginTop: spacing.lg, paddingVertical: 14,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.error,
  },
  logoutText: { ...typography.bodyMed, color: colors.error },
});
