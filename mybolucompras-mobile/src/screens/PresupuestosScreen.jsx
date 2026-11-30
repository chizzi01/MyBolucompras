import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useGastos } from '../hooks/queries/useGastos';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useCotizacionDolar } from '../hooks/queries/useCotizacionDolar';
import { useConfiguracionMutations } from '../hooks/mutations/useConfiguracionMutations';
import { getGastosMes, getCostoMes } from '../utils/proyeccion';
import { estadoPresupuesto, gastoEtiquetaArs, conPresupuesto } from '../utils/presupuestos';
import { fmt0 } from '../components/EtiquetaRanking';
import { colors, spacing, radius, typography, fonts } from '../constants/theme';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const numStr = (t) => Number(String(t).replace(/\./g, '').replace(',', '.')) || 0;

export default function PresupuestosScreen() {
  const { dark } = useTheme();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { gastos } = useGastos();
  const { mydata } = useConfiguracion();
  const { cotizacion } = useCotizacionDolar();
  const { actualizar } = useConfiguracionMutations();
  const s = styles(dark);
  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const border = dark ? colors.border.dark : colors.border.light;
  const surf = dark ? colors.surface.dark : colors.surface.light;

  const mesSel = useMemo(() => { const h = new Date(); return { mes: h.getMonth(), anio: h.getFullYear() }; }, []);
  const gastadoPor = useMemo(() => {
    const porMon = { ARS: {}, USD: {} };
    getGastosMes(gastos, mesSel, mydata).forEach(g => {
      const m = g.moneda || 'ARS';
      if (!porMon[m]) return;
      const k = g.etiqueta || 'Sin etiqueta';
      porMon[m][k] = (porMon[m][k] || 0) + getCostoMes(g, mydata, mesSel);
    });
    return gastoEtiquetaArs(porMon, cotizacion);
  }, [gastos, mydata, mesSel, cotizacion]);
  const totalGastado = Object.values(gastadoPor).reduce((a, v) => a + v, 0);

  const presupuestos = mydata.presupuestos || {};
  const tope = Number(mydata.presupuestoMensualMax) || 0;
  const [verOcultas, setVerOcultas] = useState(false);
  const etiquetas = (mydata.etiquetas || []).filter(e => verOcultas || presupuestos[e.nombre]?.visible !== false);
  const nOcultas = (mydata.etiquetas || []).filter(e => presupuestos[e.nombre]?.visible === false).length;

  // editor: { nombre } para una etiqueta, { nombre: null } para el tope global
  const [edit, setEdit] = useState(null);
  const [valor, setValor] = useState('');
  const abrir = (nombre) => {
    const actual = nombre === null ? tope : presupuestos[nombre]?.monto || 0;
    setValor(actual ? String(actual) : '');
    setEdit({ nombre });
  };
  const guardar = () => {
    const monto = Math.max(0, numStr(valor));
    if (edit.nombre === null) actualizar.mutate({ presupuestoMensualMax: monto });
    else actualizar.mutate({ presupuestos: conPresupuesto(presupuestos, edit.nombre, { monto }) });
    setEdit(null);
  };
  const toggleVisible = (nombre) => {
    const visible = presupuestos[nombre]?.visible === false;
    actualizar.mutate({ presupuestos: conPresupuesto(presupuestos, nombre, { visible }) });
    setEdit(null);
  };

  const gastadoEdit = edit ? (edit.nombre === null ? totalGastado : gastadoPor[edit.nombre] || 0) : 0;
  const prev = estadoPresupuesto(gastadoEdit, numStr(valor));
  const estTope = estadoPresupuesto(totalGastado, tope);

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: spacing.sm }} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text style={s.title}>Presupuestos</Text>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={s.hero} activeOpacity={0.85} onPress={() => abrir(null)} accessibilityRole="button" accessibilityLabel="Editar tope mensual">
          <Text style={s.heroLabel}>TOPE MENSUAL · {MESES[mesSel.mes].toUpperCase()}</Text>
          <Text style={s.heroBig}>
            {fmt0(totalGastado)}
            <Text style={s.heroSmall}>{tope > 0 ? `  / ${fmt0(tope)}` : '  · tocá para definir un tope'}</Text>
          </Text>
          {tope > 0 && (
            <>
              <View style={s.heroTrack}><View style={[s.heroFill, { width: `${estTope.pct}%` }]} /></View>
              <View style={s.rowBetween}>
                <Text style={s.heroSub}>{tope - totalGastado >= 0 ? `Te quedan ${fmt0(tope - totalGastado)}` : `Excedido por ${fmt0(totalGastado - tope)}`}</Text>
                <Text style={s.heroSub}>{Math.round(estTope.real)}%</Text>
              </View>
            </>
          )}
        </TouchableOpacity>

        <View style={s.rowBetween}>
          <Text style={[s.eyebrow, { color: text2 }]}>POR ETIQUETA</Text>
          {nOcultas > 0 && (
            <TouchableOpacity onPress={() => setVerOcultas(v => !v)} accessibilityRole="button">
              <Text style={[s.eyebrowBtn, { color: text2 }]}>{verOcultas ? 'Ocultar ocultas' : `Mostrar ocultas (${nOcultas})`}</Text>
            </TouchableOpacity>
          )}
        </View>

        {etiquetas.length === 0 && <Text style={[s.hint, { color: text2 }]}>No hay etiquetas. Creá una desde Configuración.</Text>}
        {etiquetas.map(e => {
          const p = presupuestos[e.nombre];
          const gastado = gastadoPor[e.nombre] || 0;
          const est = estadoPresupuesto(gastado, p?.monto);
          const oculta = p?.visible === false;
          return (
            <TouchableOpacity
              key={e.nombre}
              style={[s.card, { backgroundColor: surf, borderColor: border }, oculta && { opacity: 0.55 }]}
              activeOpacity={0.8}
              onPress={() => abrir(e.nombre)}
              accessibilityRole="button"
              accessibilityLabel={`${e.nombre}, ${est.mensaje}`}
            >
              <View style={s.rowBetween}>
                <View style={s.nameRow}>
                  <View style={[s.dot, { backgroundColor: e.color || est.color }]} />
                  <Text style={[s.name, { color: text }]} numberOfLines={1}>{e.nombre}</Text>
                </View>
                <Text style={[s.amt, { color: text2 }]}>
                  <Text style={{ color: text, fontFamily: fonts.semibold }}>{fmt0(gastado)}</Text>
                  {p?.monto > 0 ? ` / ${fmt0(p.monto)}` : ''}
                </Text>
              </View>
              {p?.monto > 0 ? (
                <>
                  <View style={[s.track, { backgroundColor: border }]}><View style={[s.fill, { width: `${est.pct}%`, backgroundColor: est.color }]} /></View>
                  <View style={s.rowBetween}>
                    <Text style={[s.stTxt, { color: est.color, fontFamily: fonts.semibold }]}>
                      {est.estado === 'bad' ? `Excedido por ${fmt0(gastado - p.monto)}` : est.mensaje}
                    </Text>
                    <Text style={[s.stTxt, { color: text2 }]}>{Math.round(est.real)}%</Text>
                  </View>
                </>
              ) : (
                <Text style={[s.stTxt, { color: text2, marginTop: 6 }]}>{oculta ? 'Oculta' : 'Sin presupuesto · tocá para definir'}</Text>
              )}
            </TouchableOpacity>
          );
        })}
        {!cotizacion && <Text style={[s.hint, { color: text2 }]}>Sin cotización del dólar: los gastos en USD no suman a los presupuestos.</Text>}
      </ScrollView>

      <Modal visible={!!edit} transparent animationType="slide" onRequestClose={() => setEdit(null)} statusBarTranslucent>
        <KeyboardAvoidingView style={s.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setEdit(null)} />
          <View style={[s.sheet, { backgroundColor: dark ? '#123524' : '#fff', borderColor: border, paddingBottom: 28 + insets.bottom }]}>
            <View style={[s.grab, { backgroundColor: border }]} />
            <Text style={[s.sheetTitle, { color: text }]}>{edit?.nombre === null ? 'Tope mensual' : edit?.nombre}</Text>
            <Text style={[s.hint, { color: text2 }]}>Gastaste {fmt0(gastadoEdit)} en {MESES[mesSel.mes].toLowerCase()}. Los USD se convierten a ARS.</Text>
            <View style={[s.inputWrap, { borderColor: colors.primary, backgroundColor: dark ? '#0D2A1B' : '#E8F1EA' }]}>
              <Text style={[s.inputPre, { color: text2 }]}>$</Text>
              <TextInput
                style={[s.input, { color: text }]}
                value={valor}
                onChangeText={setValor}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={text2}
                autoFocus
                selectTextOnFocus
              />
            </View>
            <Text style={[s.hint, { color: numStr(valor) > 0 ? prev.color : text2 }]}>
              {numStr(valor) > 0 ? `${prev.mensaje} · ${Math.round(prev.real)}% usado` : 'Sin tope'}
            </Text>
            <View style={s.btns}>
              {edit && edit.nombre !== null && (
                <TouchableOpacity style={[s.btn, { borderColor: border }]} onPress={() => toggleVisible(edit.nombre)} accessibilityRole="button">
                  <Text style={[s.btnTxt, { color: text2 }]}>{presupuestos[edit.nombre]?.visible === false ? 'Mostrar' : 'Ocultar'}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[s.btn, { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={guardar} accessibilityRole="button">
                <Text style={[s.btnTxt, { color: colors.onPrimary }]}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  title: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light },
  scroll: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  hero: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.md, gap: 6, marginBottom: spacing.sm },
  heroLabel: { fontSize: 11, fontFamily: fonts.bold, letterSpacing: 1, color: colors.onPrimary, opacity: 0.75 },
  heroBig: { fontSize: 26, fontFamily: fonts.display, color: colors.onPrimary },
  heroSmall: { fontSize: 13, fontFamily: fonts.semibold, opacity: 0.7 },
  heroTrack: { height: 7, borderRadius: 99, backgroundColor: 'rgba(15,59,39,0.18)', overflow: 'hidden' },
  heroFill: { height: 7, borderRadius: 99, backgroundColor: colors.onPrimary },
  heroSub: { fontSize: 12, fontFamily: fonts.medium, color: colors.onPrimary },
  eyebrow: { fontSize: 11, fontFamily: fonts.bold, letterSpacing: 1, marginTop: spacing.sm },
  eyebrowBtn: { fontSize: 12, fontFamily: fonts.medium, marginTop: spacing.sm },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontSize: 15, fontFamily: fonts.semibold, flexShrink: 1 },
  amt: { fontSize: 13, fontFamily: fonts.regular },
  track: { height: 7, borderRadius: 99, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 99 },
  stTxt: { fontSize: 12, fontFamily: fonts.regular },
  hint: { ...typography.caption },
  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0, padding: spacing.md, paddingBottom: 28, gap: 10 },
  grab: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center' },
  sheetTitle: { ...typography.h3 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 12 },
  inputPre: { fontSize: 20, fontFamily: fonts.medium, marginRight: 6 },
  input: { flex: 1, fontSize: 22, fontFamily: fonts.bold, paddingVertical: 10 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 4 },
  btn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, borderWidth: 1 },
  btnTxt: { fontSize: 14, fontFamily: fonts.bold },
});
