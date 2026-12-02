import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Switch, Dimensions, FlatList,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuth } from '../context/AuthContext';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useConfiguracionMutations } from '../hooks/mutations/useConfiguracionMutations';
import { useTarjetaMutations } from '../hooks/mutations/useTarjetaMutations';
import { useTheme } from '../context/ThemeContext';
import { colors, spacing, radius, typography, accentText } from '../constants/theme';
import { MONEDAS, BANCOS, MEDIOS_DE_PAGO } from '../constants/catalogos';
import { sumarDiasHabiles } from '../utils/cuotas';
import { toISODate } from '../utils/formatters';

const { width } = Dimensions.get('window');

export default function OnboardingFlow() {
  const { completeOnboarding, biometricEnabled, biometricAvailable, enableBiometric } = useAuth();
  const { mydata } = useConfiguracion();
  const { actualizar } = useConfiguracionMutations();
  const { crear: crearTarjeta } = useTarjetaMutations();
  const { dark, mode, setTheme } = useTheme();
  const s = styles(dark);

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  // States for the fields
  const [fondos, setFondos] = useState('');
  const [cierreDate, setCierreDate] = useState(new Date());
  const [showCierre, setShowCierre] = useState(false);
  const [tarjetaBanco, setTarjetaBanco] = useState('');
  const [tarjetaRed, setTarjetaRed] = useState('visa');
  const [tarjetaUltimos4, setTarjetaUltimos4] = useState('');
  const [moneda, setMoneda] = useState(mydata.monedaPreferida || 'ARS');
  const [selectedBancos, setSelectedBancos] = useState([]);
  const [selectedMedios, setSelectedMedios] = useState([]);

  const next = () => setStep(s => s + 1);
  const skip = () => {
    if (step === 4) handleFinish();
    else next();
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      await completeOnboarding();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const saveFondos = async () => {
    if (fondos) {
      setLoading(true);
      await actualizar.mutateAsync({ fondos: Number(fondos) });
      setLoading(false);
    }
    next();
  };

  const formatDateToDB = toISODate;

  const formatDateToDisplay = (date) => {
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  // Cierre por tarjeta; las globales quedan como fallback para gastos sin tarjeta.
  const saveFechas = async () => {
    setLoading(true);
    try {
      const fechas = {
        cierre: formatDateToDB(cierreDate),
        vencimiento: formatDateToDB(sumarDiasHabiles(cierreDate, 10)),
        cierreAnterior: '',
        vencimientoAnterior: '',
      };
      if (tarjetaBanco) {
        await crearTarjeta.mutateAsync({ banco: tarjetaBanco, red: tarjetaRed, ultimos4: tarjetaUltimos4, ...fechas });
      }
      await actualizar.mutateAsync(fechas);
      next();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const saveMoneda = async () => {
    setLoading(true);
    await actualizar.mutateAsync({ monedaPreferida: moneda });
    setLoading(false);
    next();
  };

  const savePagos = async () => {
    setLoading(true);
    await actualizar.mutateAsync({ bancosHabilitados: selectedBancos, mediosHabilitados: selectedMedios });
    setLoading(false);
    next();
  };

  const toggleBanco = (banco) => {
    setSelectedBancos(prev => 
      prev.includes(banco) ? prev.filter(b => b !== banco) : [...prev, banco]
    );
  };

  const toggleMedio = (medio) => {
    setSelectedMedios(prev => 
      prev.includes(medio) ? prev.filter(m => m !== medio) : [...prev, medio]
    );
  };

  const STEPS = [
    {
      title: 'Fondos disponibles',
      desc: '¿Con cuánto dinero contás hoy para tus gastos?',
      content: (
        <View style={s.stepContent}>
          <TextInput
            style={s.input}
            placeholder="0.00"
            placeholderTextColor={dark ? '#4F6F5E' : '#6F8F7E'}
            keyboardType="decimal-pad"
            value={fondos}
            onChangeText={setFondos}
          />
          <TouchableOpacity style={s.primaryBtn} onPress={saveFondos} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryBtnText}>Siguiente</Text>}
          </TouchableOpacity>
        </View>
      )
    },
    {
      title: 'Fechas de Tarjeta',
      desc: 'Configurá tu tarjeta principal. Después podés sumar más en Configuración.',
      content: (
        <View style={s.stepContent}>
          <Text style={s.label}>Banco</Text>
          <View style={s.selectionGrid}>
            {BANCOS.filter(b => b !== 'Ninguno').map(banco => (
              <TouchableOpacity key={banco} style={[s.selectionItem, tarjetaBanco === banco && s.selectionItemActive]} onPress={() => setTarjetaBanco(banco)}>
                <Text style={[s.selectionText, tarjetaBanco === banco && s.selectionTextActive]}>{banco}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={s.label}>Red</Text>
          <View style={s.selectionGrid}>
            {[['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'Amex']].map(([id, nombre]) => (
              <TouchableOpacity key={id} style={[s.selectionItem, tarjetaRed === id && s.selectionItemActive]} onPress={() => setTarjetaRed(id)}>
                <Text style={[s.selectionText, tarjetaRed === id && s.selectionTextActive]}>{nombre}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={s.label}>Últimos 4 dígitos</Text>
          <TextInput style={s.dateField} value={tarjetaUltimos4} onChangeText={t => setTarjetaUltimos4(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} placeholder="1234" />
          <Text style={s.label}>Cierre</Text>
          <TouchableOpacity style={s.dateField} onPress={() => setShowCierre(true)}>
            <Text style={s.dateText}>{formatDateToDisplay(cierreDate)}</Text>
            <Ionicons name="calendar-outline" size={20} color={accentText(dark)} />
          </TouchableOpacity>
          {showCierre && (
            <DateTimePicker
              value={cierreDate}
              mode="date"
              display="default"
              onChange={(e, date) => {
                setShowCierre(false);
                if (date) setCierreDate(date);
              }}
            />
          )}
          
          <Text style={s.helperText}>El vencimiento se calculará como 10 días hábiles después del cierre.</Text>

          <TouchableOpacity style={s.primaryBtn} onPress={saveFechas} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryBtnText}>Siguiente</Text>}
          </TouchableOpacity>
        </View>
      )
    },
    {
      title: 'Moneda Preferida',
      desc: '¿En qué moneda querés ver tus gastos por defecto?',
      content: (
        <View style={s.stepContent}>
          <View style={s.monedaGrid}>
            {MONEDAS.map(m => (
              <TouchableOpacity
                key={m.codigo}
                style={[s.monedaItem, moneda === m.codigo && s.monedaItemActive]}
                onPress={() => setMoneda(m.codigo)}
              >
                <Text style={[s.monedaSimbolo, moneda === m.codigo && s.monedaTextActive]}>{m.simbolo}</Text>
                <Text style={[s.monedaNombre, moneda === m.codigo && s.monedaTextActive]}>{m.codigo}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={s.primaryBtn} onPress={saveMoneda} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryBtnText}>Siguiente</Text>}
          </TouchableOpacity>
        </View>
      )
    },
    {
      title: 'Medios de Pago y Bancos',
      desc: 'Seleccioná los medios y bancos que usás.',
      content: (
        <View style={s.stepContent}>
          <Text style={s.sectionLabel}>Medios de Pago</Text>
          <View style={s.selectionGrid}>
            {MEDIOS_DE_PAGO.map(medio => (
              <TouchableOpacity
                key={medio}
                style={[s.selectionItem, selectedMedios.includes(medio) && s.selectionItemActive]}
                onPress={() => toggleMedio(medio)}
              >
                <Text style={[s.selectionText, selectedMedios.includes(medio) && s.selectionTextActive]}>
                  {medio}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.sectionLabel}>Bancos</Text>
          <View style={s.selectionGrid}>
            {BANCOS.filter(b => b !== 'Ninguno').map(banco => (
              <TouchableOpacity
                key={banco}
                style={[s.selectionItem, selectedBancos.includes(banco) && s.selectionItemActive]}
                onPress={() => toggleBanco(banco)}
              >
                <Text style={[s.selectionText, selectedBancos.includes(banco) && s.selectionTextActive]}>
                  {banco}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={s.primaryBtn} onPress={savePagos} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryBtnText}>Siguiente</Text>}
          </TouchableOpacity>
        </View>
      )
    },
    {
      title: 'Apariencia',
      desc: 'Elegí el estilo visual que más te guste.',
      content: (
        <View style={s.stepContent}>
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
                  size={24}
                  color={mode === opt.key ? colors.onPrimary : (dark ? colors.textSecondary.dark : colors.textSecondary.light)}
                />
                <Text style={[s.themeBtnText, mode === opt.key && s.themeBtnTextActive]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={s.primaryBtn} onPress={next}>
            <Text style={s.primaryBtnText}>Siguiente</Text>
          </TouchableOpacity>
        </View>
      )
    },
    {
      title: 'Seguridad Biométrica',
      desc: '¿Querés proteger tu app con Huella o Face ID?',
      content: (
        <View style={s.stepContent}>
          <View style={s.bioCard}>
            <Ionicons name="finger-print" size={48} color={accentText(dark)} />
            <Text style={s.bioText}>
              {biometricAvailable 
                ? 'Tu dispositivo soporta biometría.' 
                : 'Biometría no disponible en este dispositivo.'}
            </Text>
            {biometricAvailable && (
              <Switch
                value={biometricEnabled}
                onValueChange={enableBiometric}
                trackColor={{ false: '#245440', true: colors.primary }}
              />
            )}
          </View>
          <TouchableOpacity style={s.primaryBtn} onPress={handleFinish} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.primaryBtnText}>Finalizar</Text>}
          </TouchableOpacity>
        </View>
      )
    }
  ];

  const cur = STEPS[step];

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <View style={s.progressBar}>
          <View style={[s.progressFill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} />
        </View>
        <TouchableOpacity onPress={skip} style={s.skipBtn}>
          <Text style={s.skipText}>Omitir</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.iconContainer}>
            <Ionicons
              name={
                step === 0 ? 'cash-outline' :
                step === 1 ? 'calendar-outline' :
                step === 2 ? 'logo-usd' :
                step === 3 ? 'card-outline' :
                'lock-closed-outline'
              }
              size={60} color={accentText(dark)}
            />
          </View>

          <Text style={s.title}>{cur.title}</Text>
          <Text style={s.desc}>{cur.desc}</Text>

          {cur.content}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  header: { padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  progressBar: { flex: 1, height: 6, backgroundColor: dark ? '#0F3826' : '#DCE8DF', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary },
  skipBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  skipText: { color: dark ? '#6F8F7E' : '#6F8F7E', fontWeight: '600' },
  scroll: { padding: spacing.xl, alignItems: 'center' },
  iconContainer: { marginBottom: spacing.xl, width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light, textAlign: 'center', marginBottom: spacing.sm },
  desc: { ...typography.body, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, textAlign: 'center', marginBottom: spacing.xl },
  stepContent: { width: '100%' },
  input: {
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    ...typography.body,
    color: dark ? colors.text.dark : colors.text.light,
    marginBottom: spacing.lg,
  },
  dateField: {
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
    borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  dateText: { ...typography.body, color: dark ? colors.text.dark : colors.text.light },
  label: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginBottom: 8, textTransform: 'uppercase' },
  sectionLabel: { ...typography.bodyBold, color: dark ? colors.text.dark : colors.text.light, marginBottom: spacing.md, marginTop: spacing.md },
  helperText: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginBottom: spacing.lg, fontStyle: 'italic' },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  primaryBtnText: { color: colors.onPrimary, fontWeight: '700', fontSize: 16 },
  monedaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.lg },
  monedaItem: { flex: 1, minWidth: '45%', padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, alignItems: 'center', backgroundColor: dark ? '#08261A' : '#F7F9F7' },
  monedaItemActive: { borderColor: accentText(dark), backgroundColor: colors.primary + '10' },
  monedaSimbolo: { fontSize: 24, fontWeight: '700', color: dark ? colors.text.dark : colors.text.light },
  monedaNombre: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginTop: 4 },
  monedaTextActive: { color: accentText(dark) },
  selectionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  selectionItem: { flex: 1, minWidth: '45%', paddingVertical: 12, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, alignItems: 'center', backgroundColor: dark ? '#08261A' : '#F7F9F7' },
  selectionItemActive: { borderColor: accentText(dark), backgroundColor: colors.primary + '10' },
  selectionText: { ...typography.body, color: dark ? colors.text.dark : colors.text.light, fontWeight: '500' },
  selectionTextActive: { color: accentText(dark), fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  themeRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  themeBtn: {
    flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 16, borderRadius: radius.md, borderWidth: 1,
    borderColor: dark ? colors.border.dark : colors.border.light,
    backgroundColor: dark ? '#08261A' : '#F7F9F7',
  },
  themeBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  themeBtnText: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  themeBtnTextActive: { color: colors.onPrimary, fontWeight: '600' },
  bioCard: { padding: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: dark ? colors.border.dark : colors.border.light, alignItems: 'center', gap: spacing.md, marginBottom: spacing.xl, backgroundColor: dark ? '#08261A' : '#F7F9F7' },
  bioText: { ...typography.body, textAlign: 'center', color: dark ? colors.text.dark : colors.text.light },
});
