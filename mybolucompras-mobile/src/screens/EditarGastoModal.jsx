import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useModal } from '../hooks/useModal';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useGastoMutations } from '../hooks/mutations/useGastoMutations';
import { useConfiguracionMutations } from '../hooks/mutations/useConfiguracionMutations';
import { colors, spacing, radius, typography, accentText } from '../constants/theme';
import { BANCOS, MEDIOS_DE_PAGO, MEDIOS_SIN_TARJETA, MEDIO_POR_RED, REDES_TARJETA } from '../constants/catalogos';
import { colorTarjeta } from '../components/TarjetaCarrusel';
import { nombreTarjeta } from '../services/tarjetasService';
import EtiquetaSelector from '../components/EtiquetaSelector';
import { parsePrecio, formatPrecioLive, getCurrencySymbol } from '../utils/formatters';
import { userService } from '../services/userService';
import { contactService } from '../services/contactService';

export default function EditarGastoScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { gasto } = route.params;
  const onClose = () => navigation.goBack();

  const { mydata } = useConfiguracion();
  const { editar: editarMutation } = useGastoMutations();
  const { actualizar: actualizarConfigMutation } = useConfiguracionMutations();
  const { dark } = useTheme();
  const s = styles(dark);

  const mediosDisponibles = mydata.mediosHabilitados?.length > 0
    ? mydata.mediosHabilitados
    : MEDIOS_DE_PAGO;
  const bancosDisponibles = mydata.bancosHabilitados?.length > 0
    ? mydata.bancosHabilitados
    : BANCOS;

  const tarjetas = mydata.tarjetas ?? [];
  const redesDisponibles = (() => {
    const hab = REDES_TARJETA.filter(r => mediosDisponibles.includes(r));
    return hab.length ? hab : REDES_TARJETA;
  })();

  const initPrecioDisplay = () => {
    const num = parsePrecio(gasto.precio);
    if (!num) return '';
    const { display } = formatPrecioLive(
      String(num).replace('.', ','),
      gasto.moneda || 'ARS'
    );
    return display;
  };

  const MEDIOS_SOLO_DEBITO = ['Efectivo', 'Transferencia'];

  const [form, setForm] = useState({
    objeto: gasto.objeto,
    fecha: gasto.fecha,
    // "Mercado Pago" y otros bancos no son medios: si un gasto viejo lo trae como medio, es el banco.
    medio: BANCOS.includes(gasto.medio) ? redesDisponibles[0] : gasto.medio,
    tipo: MEDIOS_SOLO_DEBITO.includes(gasto.medio) ? 'debito' : (gasto.tipo || 'debito'),
    banco: gasto.banco || (BANCOS.includes(gasto.medio) ? gasto.medio : ''),
    tarjetaId: gasto.tarjetaId || '',
    cuotas: String(gasto.cuotas),
    cantidad: String(gasto.cantidad),
    precio: String(parsePrecio(gasto.precio)),
    moneda: gasto.moneda || 'ARS',
    etiqueta: gasto.etiqueta || '',
    isFijo: gasto.isFijo || false,
  });
  const [precioDisplay, setPrecioDisplay] = useState(initPrecioDisplay);
  const loading = editarMutation.isPending;
  const { showModal, modal } = useModal();

  const [sharedUser, setSharedUser] = useState(null);
  const [shareMode, setShareMode] = useState('dividir');
  const [searchEmail, setSearchEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [recentContacts, setRecentContacts] = useState([]);

  const isAlreadyShared = !!gasto.compartidoConNombre;

  useEffect(() => {
    contactService.getRecent().then(setRecentContacts);
    if (isAlreadyShared) {
      setSharedUser({ nombre: gasto.compartidoConNombre, email: '' });
    }
  }, []);

  useEffect(() => {
    if (form.precio) {
      const { display } = formatPrecioLive(
        String(form.precio).replace('.', ','),
        form.moneda
      );
      setPrecioDisplay(display);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.moneda]);

  const handleSearchUser = async () => {
    if (!searchEmail.trim()) return;
    setSearching(true);
    try {
      const found = await userService.buscarPorEmail(searchEmail);
      if (found) {
        setSharedUser(found);
        const next = await contactService.saveContact(found);
        setRecentContacts(next);
      } else {
        showModal({ type: 'warning', title: 'No encontrado', message: 'No existe un usuario con ese email.' });
      }
    } catch (err) {
      showModal({ type: 'error', title: 'Error', message: 'Hubo un problema al buscar el usuario.' });
    } finally {
      setSearching(false);
    }
  };

  const set = (key, val) => setForm(prev => {
    const next = { ...prev, [key]: val };
    if (key === 'tipo' && val === 'debito') next.cuotas = '1';
    if (key === 'medio' && MEDIOS_SOLO_DEBITO.includes(val)) {
      next.tipo = 'debito';
      next.cuotas = '1';
      next.tarjetaId = '';
      if (val === 'Efectivo') next.banco = '';
    }
    // Crédito: la tarjeta (con su cierre/vto) reemplaza al banco; por defecto la primera.
    if (key === 'tipo' && val === 'credito' && tarjetas.length && !next.tarjetaId) {
      next.tarjetaId = tarjetas[0].id; next.banco = tarjetas[0].banco; next.medio = MEDIO_POR_RED[tarjetas[0].red] || next.medio;
    }
    return next;
  });

  const modoPago = MEDIOS_SOLO_DEBITO.includes(form.medio) ? form.medio : 'Tarjeta';
  const elegirModo = (m) => {
    if (m !== 'Tarjeta') return set('medio', m);
    setForm(prev => {
      const t = tarjetas.find(x => x.id === prev.tarjetaId) || tarjetas[0];
      return { ...prev, tarjetaId: t?.id || '', banco: t?.banco || prev.banco,
        medio: (t && MEDIO_POR_RED[t.red]) || (redesDisponibles.includes(prev.medio) ? prev.medio : redesDisponibles[0]) };
    });
  };
  const elegirTarjeta = (t) => setForm(prev => ({ ...prev, tarjetaId: t.id, banco: t.banco || prev.banco, medio: MEDIO_POR_RED[t.red] || prev.medio }));

  const handlePrecioChange = (val) => {
    const { display, cleanValue } = formatPrecioLive(val, form.moneda);
    setPrecioDisplay(display);
    set('precio', cleanValue);
  };

  const handleGuardar = async () => {
    if (!form.objeto.trim()) {
      return showModal({ type: 'warning', title: 'Campo requerido', message: 'Ingresá el objeto del gasto.' });
    }
    if (!(Number(form.precio) > 0)) {
      return showModal({ type: 'warning', title: 'Precio inválido', message: 'Ingresá un precio mayor a 0.' });
    }
    try {
      const sharedWith = (!isAlreadyShared && sharedUser) ? { userId: sharedUser.id, mode: shareMode, nombre: sharedUser.nombre || sharedUser.email } : null;
      await editarMutation.mutateAsync({
        id: gasto.id,
        gasto: {
          ...form,
          compartidoConNombre: gasto.compartidoConNombre || null,
          compartidoConUserId: gasto.compartidoConUserId || null,
          cuotas: form.isFijo ? (parseInt(form.cuotas) || 0) : (parseInt(form.cuotas) || 1),
          cantidad: parseInt(form.cantidad) || 1,
          precio: Number(form.precio),
        },
        sharedWith,
      });
      onClose();
    } catch (err) {
      showModal({ type: 'error', title: 'Error al guardar', message: err.message });
    }
  };

  const handleCrearEtiqueta = async (nuevaEtiqueta) => {
    const etiquetas = [...(mydata.etiquetas || []), nuevaEtiqueta];
    await actualizarConfigMutation.mutateAsync({ etiquetas });
  };

  const esCuotasHabilitado = form.tipo === 'credito' && !form.isFijo;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light }}
    >
      <SafeAreaView style={s.root} edges={['top']}>
        <View style={s.header}>
          <Text style={s.title}>Editar gasto</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={24} color={dark ? colors.text.dark : colors.text.light} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[s.scroll, { paddingBottom: spacing.xl + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
        >
          {gasto.compartidoConNombre && (
            <View style={[s.paidBanner, gasto.pagado && s.paidBannerGreen]}>
              <Ionicons
                name={gasto.pagado ? 'checkmark-circle' : 'time-outline'}
                size={15}
                color={gasto.pagado ? accentText(dark) : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
              />
              <Text style={[s.paidBannerText, gasto.pagado && s.paidBannerTextGreen]}>
                {gasto.pagado ? 'Pagado' : 'Pendiente de pago'}
              </Text>
            </View>
          )}

          <Label text="Objeto" dark={dark} />
          <TextInput style={s.input} value={form.objeto} onChangeText={v => set('objeto', v)} placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'} />

          <Label text="Precio" dark={dark} />
          <TextInput
            style={s.input}
            value={precioDisplay}
            onChangeText={handlePrecioChange}
            placeholder={`${getCurrencySymbol(form.moneda)} 0,00`}
            placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'}
            keyboardType="decimal-pad"
            returnKeyType="done"
          />

          <Label text="Fecha (DD/MM/AAAA)" dark={dark} />
          <TextInput style={s.input} value={form.fecha} onChangeText={v => set('fecha', v)} keyboardType="numeric" placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'} />

          <Label text="Pagás con" dark={dark} />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {[
              { key: 'Tarjeta', icon: 'card-outline' },
              { key: 'Efectivo', icon: 'cash-outline' },
              { key: 'Transferencia', icon: 'swap-horizontal-outline' },
            ].filter(op => op.key === 'Tarjeta' || mediosDisponibles.includes(op.key)).map(op => {
              const activo = modoPago === op.key;
              return (
                <TouchableOpacity key={op.key} style={[s.tipoBtn, activo && s.tipoBtnActive]} onPress={() => elegirModo(op.key)} activeOpacity={0.7}
                  accessibilityRole="button" accessibilityState={{ selected: activo }}>
                  <Ionicons name={op.icon} size={18} color={activo ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)} />
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.tipoBtnText, activo && s.tipoBtnTextActive]}>{op.key}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {modoPago === 'Tarjeta' && tarjetas.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingTop: spacing.sm }} keyboardShouldPersistTaps="handled">
              {tarjetas.map(t => {
                const activo = form.tarjetaId === t.id;
                return (
                  <TouchableOpacity key={t.id} style={[s.tarjetaChip, activo && s.tipoBtnActive]} onPress={() => elegirTarjeta(t)} activeOpacity={0.7}
                    accessibilityRole="button" accessibilityState={{ selected: activo }}>
                    <View style={[s.tarjetaDot, { backgroundColor: colorTarjeta(t).grad[1] }, activo && { borderColor: colors.onPrimary }]} />
                    <Text style={[s.tipoBtnText, activo && s.tipoBtnTextActive]}>{nombreTarjeta(t)}</Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity style={[s.tarjetaChip, !form.tarjetaId && s.tipoBtnActive]} onPress={() => set('tarjetaId', '')} activeOpacity={0.7}>
                <Text style={[s.tipoBtnText, !form.tarjetaId && s.tipoBtnTextActive]}>Otra</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {modoPago !== 'Efectivo' && !form.tarjetaId && (
            <>
              {modoPago === 'Tarjeta' && (
                <>
                  <Label text="Red" dark={dark} />
                  <MiniSelect options={redesDisponibles} value={form.medio} onChange={v => set('medio', v)} dark={dark} inputStyle={s.input} />
                </>
              )}
              <Label text="Banco" dark={dark} />
              <MiniSelect options={['', ...bancosDisponibles]} value={form.banco} onChange={v => set('banco', v)} dark={dark} inputStyle={s.input} placeholder="Sin banco" />
            </>
          )}

          {form.isFijo && (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Label text="Rep en el mes" dark={dark} />
                <TextInput style={s.input} value={form.cantidad} onChangeText={v => set('cantidad', v)} keyboardType="number-pad" placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'} />
              </View>
              <View style={{ flex: 1 }}>
                <Label text="Periodo en meses" dark={dark} />
                <TextInput style={s.input} value={form.cuotas} onChangeText={v => set('cuotas', v)} keyboardType="number-pad" placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'} />
              </View>
            </View>
          )}

          {!form.isFijo && !MEDIOS_SOLO_DEBITO.includes(form.medio) && (
            <>
              <Label text="Tipo de pago" dark={dark} />
              <TipoSelector value={form.tipo} onChange={v => set('tipo', v)} dark={dark} s={s} />
            </>
          )}

          {esCuotasHabilitado && (
            <>
              <Label text="Cuotas" dark={dark} />
              <TextInput style={s.input} value={form.cuotas} onChangeText={v => set('cuotas', v)} keyboardType="number-pad" />
            </>
          )}

          <Label text="Etiqueta" dark={dark} />
          <EtiquetaSelector
            value={form.etiqueta}
            onChange={v => set('etiqueta', v)}
            etiquetas={mydata.etiquetas || []}
            onCrearEtiqueta={handleCrearEtiqueta}
            dark={dark}
          />

          <View style={s.toggleRow}>
            <Text style={s.toggleLabel}>Gasto fijo / recurrente</Text>
            <Switch
              value={form.isFijo}
              onValueChange={v => set('isFijo', v)}
              trackColor={{ false: dark ? '#245440' : '#B7D3C2', true: colors.primary }}
              thumbColor="#fff"
            />
          </View>

          <View style={[s.shareCard, isAlreadyShared && s.shareCardDisabled]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
              <Text style={s.shareTitle}>Compartir gasto</Text>
              {isAlreadyShared && (
                <View style={s.sharedBadge}>
                  <Ionicons name="people" size={10} color={accentText(dark)} />
                  <Text style={[s.sharedBadgeText, { color: accentText(dark) }]}>YA COMPARTIDO</Text>
                </View>
              )}
            </View>
            {isAlreadyShared && (
              <Text style={{ ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, fontStyle: 'italic', marginBottom: spacing.sm }}>
                Cada usuario maneja su propia copia del gasto.
              </Text>
            )}

            {!sharedUser ? (
              <>
                <View style={s.row}>
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    placeholder="Email del contacto..."
                    placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'}
                    value={searchEmail}
                    onChangeText={setSearchEmail}
                    autoCapitalize="none"
                    editable={!isAlreadyShared}
                  />
                  <TouchableOpacity
                    style={[s.searchBtn, isAlreadyShared && { opacity: 0.5 }]}
                    onPress={handleSearchUser}
                    disabled={searching || isAlreadyShared}
                  >
                    {searching ? <ActivityIndicator color={colors.onPrimary} size="small" /> : <Ionicons name="search" size={20} color={colors.onPrimary} />}
                  </TouchableOpacity>
                </View>
                {!isAlreadyShared && recentContacts.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    {recentContacts.map(c => (
                      <TouchableOpacity key={c.id} style={s.recentPill} onPress={() => setSharedUser(c)}>
                        <Text style={s.recentPillText}>{c.nombre || c.email.split('@')[0]}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </>
            ) : (
              <View style={s.sharedInfo}>
                <View style={s.userInfo}>
                  <View style={s.miniAvatar}><Text style={s.miniAvatarText}>{sharedUser.nombre?.[0] || '?'}</Text></View>
                  <Text style={s.userName}>{sharedUser.nombre || sharedUser.email}</Text>
                </View>
                {!isAlreadyShared && (
                  <TouchableOpacity onPress={() => setSharedUser(null)}>
                    <Ionicons name="close-circle" size={20} color={colors.error} />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {sharedUser && (
              <View style={[s.modeRow, isAlreadyShared && { opacity: 0.7 }]}>
                <TouchableOpacity
                  style={[s.modeBtn, shareMode === 'dividir' && s.modeBtnActive]}
                  onPress={() => !isAlreadyShared && setShareMode('dividir')}
                  disabled={isAlreadyShared}
                >
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.modeBtnText, shareMode === 'dividir' && s.modeBtnTextActive]}>Dividir entre 2</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.modeBtn, shareMode === 'mismo' && s.modeBtnActive]}
                  onPress={() => !isAlreadyShared && setShareMode('mismo')}
                  disabled={isAlreadyShared}
                >
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.modeBtnText, shareMode === 'mismo' && s.modeBtnTextActive]}>Mismo monto</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <TouchableOpacity style={s.btn} onPress={handleGuardar} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.btnText}>Guardar cambios</Text>}
          </TouchableOpacity>
        </ScrollView>
        {modal}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function TipoSelector({ value, onChange, dark, s }) {
  const opciones = [
    { key: 'debito', label: 'Débito', icon: 'card-outline' },
    { key: 'credito', label: 'Crédito', icon: 'wallet-outline' },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
      {opciones.map(op => {
        const activo = value === op.key;
        return (
          <TouchableOpacity
            key={op.key}
            style={[s.tipoBtn, activo && s.tipoBtnActive]}
            onPress={() => onChange(op.key)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={op.icon}
              size={18}
              color={activo ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
            />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[s.tipoBtnText, activo && s.tipoBtnTextActive]}>{op.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}


function Label({ text, dark }) {
  return (
    <Text style={{ ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginBottom: 6, marginTop: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {text}
    </Text>
  );
}

function MiniSelect({ options, value, onChange, dark, inputStyle, placeholder }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <TouchableOpacity style={[inputStyle, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]} onPress={() => setOpen(o => !o)}>
        <Text style={{ ...typography.body, color: value ? (dark ? colors.text.dark : colors.text.light) : (dark ? '#4F6F5E' : '#6F8F7E') }}>{value || placeholder || 'Seleccionar'}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={dark ? colors.textSecondary.dark : colors.textSecondary.light} />
      </TouchableOpacity>
      {open && (
        <ScrollView style={{ backgroundColor: dark ? colors.surface.dark : '#fff', borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, borderRadius: radius.md, maxHeight: 160, zIndex: 20 }} nestedScrollEnabled>
          {options.map(opt => (
            <TouchableOpacity key={opt} style={{ paddingHorizontal: spacing.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: dark ? colors.border.dark : colors.border.light }} onPress={() => { onChange(opt); setOpen(false); }}>
              <Text style={{ ...typography.body, color: opt === value ? accentText(dark) : (dark ? colors.text.dark : colors.text.light), fontWeight: opt === value ? '600' : '400' }}>{opt || placeholder || '—'}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: dark ? colors.border.dark : colors.border.light },
  title: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light },
  scroll: { padding: spacing.md, paddingBottom: spacing.xl },
  input: { backgroundColor: dark ? '#08261A' : '#F7F9F7', borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12, ...typography.body, color: dark ? colors.text.dark : colors.text.light },
  tipoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 12, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
  },
  tipoBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tipoBtnText: { flexShrink: 1, textAlign: 'center', ...typography.bodyMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  tipoBtnTextActive: { color: colors.onPrimary },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, marginBottom: spacing.lg, paddingVertical: spacing.sm, borderTopWidth: 1, borderBottomWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light },
  toggleLabel: { ...typography.bodyMed, color: dark ? colors.text.dark : colors.text.light },
  btn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  btnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  shareCard: { backgroundColor: dark ? colors.surface.dark : colors.onPrimary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, marginVertical: spacing.md },
  shareTitle: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginBottom: spacing.sm, textTransform: 'uppercase' },
  searchBtn: { backgroundColor: colors.primary, borderRadius: radius.md, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sharedInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: dark ? '#08261A' : '#F7F9F7', padding: 10, borderRadius: radius.md },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  miniAvatarText: { color: colors.onPrimary, fontWeight: '700', fontSize: 14 },
  userName: { ...typography.bodyMed, color: dark ? colors.text.dark : colors.text.light },
  modeRow: { flexDirection: 'row', gap: 10, marginTop: spacing.md },
  modeBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, alignItems: 'center' },
  modeBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeBtnText: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  modeBtnTextActive: { color: colors.onPrimary, fontWeight: '600' },
  tarjetaChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.full, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, backgroundColor: dark ? '#08261A' : '#F7F9F7' },
  tarjetaDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  recentPill: { backgroundColor: dark ? '#0F3826' : '#E4EEE6', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light },
  recentPillText: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  shareCardDisabled: { opacity: 0.8, backgroundColor: dark ? '#0F3826' : '#F7F9F7' },
  sharedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary + '20', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full },
  sharedBadgeText: { fontSize: 10, fontWeight: '700' },
  paidBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: dark ? '#0F3826' : '#E4EEE6',
    borderRadius: radius.md, padding: spacing.sm + 2,
    marginBottom: spacing.md,
    borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light,
  },
  paidBannerGreen: {
    backgroundColor: dark ? '#0d2e1e' : '#D1FAE5',
    borderColor: accentText(dark),
  },
  paidBannerText: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  paidBannerTextGreen: { color: accentText(dark), fontWeight: '600' },
});
