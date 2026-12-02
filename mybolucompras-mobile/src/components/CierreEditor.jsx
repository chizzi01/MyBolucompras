import React, { useRef, useEffect, useState } from 'react';
import { View, Text, Pressable, Animated, Easing, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, fonts, accentText } from '../constants/theme';
import useReduceMotion from './anim/useReduceMotion';
import { cicloTarjeta, fechasIniciales } from '../utils/cicloTarjeta';
import { validarFechasTarjeta } from '../utils/cuotas';
import { colorTarjeta, fechaCorta } from './TarjetaCarrusel';

const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dias = n => `en ${n} ${n === 1 ? 'día' : 'días'}`;
const DAY = 864e5;
const toDate = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const toISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dmy = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

const pal = dark => ({
  surf: dark ? '#15472F' : colors.surface.light,
  inner: dark ? '#0F3B27' : colors.surfaceSecondary.light,
  bd: dark ? '#2B6148' : colors.border.light,
  tx: dark ? colors.text.dark : colors.text.light,
  mut: dark ? colors.textSecondary.dark : colors.textSecondary.light,
  warn: dark ? colors.warn.dark : colors.warn.light,
  ice: dark ? colors.ice : '#2A6F6B',
  lima: accentText(dark),
});

// Posición animada (nativa) de una marca a fracción f (0..1) del ancho W, centrada y sin salirse.
function Marca({ f, W, w, children, style }) {
  const x = f.interpolate({
    inputRange: W > 0 && w < W ? [0, w / 2 / W, 1 - w / 2 / W, 1] : [0, 1],
    outputRange: W > 0 && w < W ? [0, 0, W - w, W - w] : [0, 0],
    extrapolate: 'clamp',
  });
  return <Animated.View style={[{ position: 'absolute', width: w, transform: [{ translateX: x }] }, style]}>{children}</Animated.View>;
}

function Linea({ x, tarjeta, p, reduce }) {
  const [W, setW] = useState(0);
  const tot = x.duracion + tarjeta.vencDias;
  const el = Math.round((new Date(new Date().setHours(0, 0, 0, 0)) - x.ultimoCierre) / DAY);
  const fHoy = Math.min(1, Math.max(0, el / tot)), fCierre = x.duracion / tot;
  const aHoy = useRef(new Animated.Value(fHoy)).current;
  const aCierre = useRef(new Animated.Value(fCierre)).current;
  useEffect(() => {
    const go = (v, to) => (reduce ? v.setValue(to) : Animated.timing(v, { toValue: to, duration: 600, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start());
    go(aHoy, fHoy); go(aCierre, fCierre);
  }, [fHoy, fCierre, reduce]);
  const fill = aHoy.interpolate({ inputRange: [0, 1], outputRange: [-W, 0] });
  const a = (f, off = 0) => f.interpolate({ inputRange: [0, 1], outputRange: [off, W + off] });
  return (
    <View style={[st.card, { backgroundColor: p.surf, borderColor: p.bd, paddingBottom: 8 }]} onLayout={e => setW(e.nativeEvent.layout.width - 36)}
      accessible accessibilityLabel={`Ciclo: último cierre ${fechaCorta(x.ultimoCierre)}, hoy, cierre ${fechaCorta(x.proximoCierre)}, vence ${fechaCorta(x.vencimiento)}`}>
      <View style={{ height: 80 }}>
        <View style={[st.track, { backgroundColor: p.inner, borderColor: p.bd }]}>
          <View style={{ flex: 1, overflow: 'hidden', borderRadius: 9999 }}>
            <Animated.View style={{ flex: 1, backgroundColor: '#92FF5F', transform: [{ translateX: fill }] }} />
          </View>
        </View>
        <Animated.View style={[st.mark, { backgroundColor: '#FF7036', transform: [{ translateX: a(aCierre, -2) }] }]} />
        <View style={[st.mark, { right: -2, backgroundColor: p.ice }]} />
        <Animated.View style={[st.hoy, { borderColor: '#92FF5F', transform: [{ translateX: a(aHoy, -9) }] }]} />
        <Marca f={aHoy} W={W} w={40} style={{ top: 0 }}><Text style={[st.hoyTx, { color: p.tx }]}>HOY</Text></Marca>
        <Text style={[st.lbl, { left: 0, color: p.mut, top: 50 }]}>Último cierre{'\n'}<Text style={{ color: p.tx, fontFamily: fonts.bold }}>{fechaCorta(x.ultimoCierre)}</Text></Text>
        <Marca f={aCierre} W={W} w={56} style={{ top: 50 }}><Text style={[st.lbl, { color: p.warn, textAlign: 'center' }]}>Cierre{'\n'}<Text style={{ fontFamily: fonts.bold }}>{fechaCorta(x.proximoCierre)}</Text></Text></Marca>
        <Text style={[st.lbl, { right: 0, color: p.ice, textAlign: 'right', top: 50 }]}>Vence{'\n'}<Text style={{ fontFamily: fonts.bold }}>{fechaCorta(x.vencimiento)}</Text></Text>
      </View>
    </View>
  );
}

const Stat = ({ p, l, v, s, c }) => (
  <View style={[st.stat, { backgroundColor: p.surf, borderColor: p.bd }]} accessible accessibilityLabel={`${l} ${v}, ${s}`}>
    <Text style={[st.statL, { color: p.mut }]}>{l}</Text>
    <Text style={[st.statV, { color: p.tx }]}>{v}</Text>
    <Text style={[st.statS, { color: c }]}>{s}</Text>
  </View>
);

const Btn = ({ onPress, disabled, label, children, style }) => (
  <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
    style={({ pressed }) => [style, { opacity: disabled ? 0.35 : pressed ? 0.8 : 1 }]}>{children}</Pressable>
);

function FechaField({ label, value, onChange, p }) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.sec, { color: p.mut, marginBottom: 6 }]}>{label}</Text>
      <Btn onPress={() => setShow(true)} label={`${label}: ${dmy(value)}`} style={[st.fecha, { backgroundColor: p.inner, borderColor: p.bd }]}>
        <Ionicons name="calendar-outline" size={16} color={p.lima} />
        <Text style={{ color: p.tx, fontFamily: fonts.semibold, fontSize: 14 }}>{dmy(value)}</Text>
      </Btn>
      {show && (
        <DateTimePicker value={toDate(value)} mode="date" display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, d) => { setShow(Platform.OS === 'ios'); if (d) onChange(toISO(d)); }} />
      )}
    </View>
  );
}

// Colapsable: 4 fechas exactas del ciclo (último cierre/venc., próximo cierre/venc.), con su propio Guardar.
function FechasExactas({ tarjeta, p, onGuardar }) {
  const ini = fechasIniciales(tarjeta, new Date());
  const key = JSON.stringify(ini);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(ini);
  useEffect(() => { setF(ini); }, [key]);
  const error = validarFechasTarjeta(f);
  const dirty = key !== JSON.stringify(f);
  const set = k => v => setF(o => ({ ...o, [k]: v }));
  return (
    <View style={[st.card, { backgroundColor: p.surf, borderColor: p.bd, gap: 14 }]}>
      <Btn onPress={() => setOpen(o => !o)} label="Fechas exactas del ciclo" style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: p.tx, fontFamily: fonts.extrabold, fontSize: 16, flex: 1 }}>Fechas exactas del ciclo</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={p.mut} />
      </Btn>
      {open && (
        <>
          <Text style={{ color: p.mut, fontFamily: fonts.semibold, fontSize: 12 }}>Para corregir un ciclo ya cerrado o un resumen con fechas atípicas.</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <FechaField label="ÚLTIMO CIERRE" value={f.cierreAnterior} onChange={set('cierreAnterior')} p={p} />
            <FechaField label="SU VENCIMIENTO" value={f.vencimientoAnterior} onChange={set('vencimientoAnterior')} p={p} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <FechaField label="PRÓXIMO CIERRE" value={f.cierre} onChange={set('cierre')} p={p} />
            <FechaField label="SU VENCIMIENTO" value={f.vencimiento} onChange={set('vencimiento')} p={p} />
          </View>
          {!!error && <Text style={{ color: p.warn, fontFamily: fonts.semibold, fontSize: 12 }} accessibilityLiveRegion="polite">{error}</Text>}
          <Btn onPress={() => onGuardar(f)} disabled={!dirty || !!error} label="Guardar fechas exactas"
            style={[st.save, { height: 44, backgroundColor: dirty && !error ? '#92FF5F' : p.inner, borderColor: p.bd }]}>
            <Text style={{ color: dirty && !error ? '#0F3B27' : p.mut, fontFamily: fonts.extrabold, fontSize: 14 }}>Guardar fechas</Text>
          </Btn>
        </>
      )}
    </View>
  );
}

// tarjeta: {id, banco, color, cierreDia, vencDias} guardada; draft: valores en edicion (o null).
export default function CierreEditor({ tarjeta, draft, dark = true, onChange, onDeshacer, onCopiarATodas, onGuardarFechas }) {
  const p = pal(dark);
  const reduce = useReduceMotion();
  const c = colorTarjeta(tarjeta);
  const v = { cierreDia: tarjeta.cierreDia, vencDias: tarjeta.vencDias, ...draft };
  const x = cicloTarjeta(v, new Date());
  const dirty = !!draft;
  const mes2 = MESL[x.vencimiento2.getMonth()];
  return (
    <View style={{ gap: 18 }}>
      <View style={st.stats}>
        <Stat p={p} l="CIERRA" v={fechaCorta(x.proximoCierre)} s={x.diasAlCierre === 0 ? 'hoy' : dias(x.diasAlCierre)} c={p.warn} />
        <Stat p={p} l="VENCE" v={fechaCorta(x.vencimiento)} s={dias(x.diasAlVencimiento)} c={p.ice} />
        <Stat p={p} l="CICLO" v={`${x.pct}%`} s={`${x.duracion} días de ciclo`} c={p.mut} />
      </View>
      <Linea x={x} tarjeta={v} p={p} reduce={reduce} />

      <View style={[st.card, { backgroundColor: p.surf, borderColor: p.bd, gap: 16 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: p.tx, fontFamily: fonts.extrabold, fontSize: 16, flex: 1 }}>Cierre de {tarjeta.banco}</Text>
          {dirty && (
            <Btn onPress={onDeshacer} label="Deshacer cambios" style={[st.pill, { borderColor: p.bd }]}>
              <Text style={{ color: p.mut, fontFamily: fonts.extrabold, fontSize: 12 }}>Deshacer</Text>
            </Btn>
          )}
        </View>

        <View>
          <Text style={[st.sec, { color: p.mut }]}>DÍA DE CIERRE · CADA MES</Text>
          <View style={st.grid} accessibilityLabel="Día del mes del cierre">
            {Array.from({ length: 31 }, (_, k) => k + 1).map(d => {
              const on = d === v.cierreDia;
              return (
                <View key={d} style={st.cell}>
                  <Pressable onPress={() => onChange({ ...v, cierreDia: d })} accessibilityRole="button" accessibilityLabel={`Día ${d}`} accessibilityState={{ selected: on }}
                    style={[st.day, { backgroundColor: on ? c.acc : p.inner, borderColor: on ? c.acc : p.bd }]}>
                    <Text style={{ color: on ? '#0F3B27' : p.tx, fontFamily: on ? fonts.extrabold : fonts.semibold, fontSize: 14 }}>{d}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>

        <View>
          <Text style={[st.sec, { color: p.mut }]}>VENCIMIENTO</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Btn onPress={() => onChange({ ...v, vencDias: v.vencDias - 1 })} disabled={v.vencDias <= 1} label="Menos días" style={[st.step, { backgroundColor: p.inner, borderColor: p.bd }]}>
              <Ionicons name="remove" size={20} color={p.tx} />
            </Btn>
            <Text style={{ flex: 1, textAlign: 'center', color: p.tx, fontFamily: fonts.display, fontSize: 26 }} accessibilityLiveRegion="polite">
              {v.vencDias}<Text style={{ fontFamily: fonts.bold, fontSize: 13, color: p.mut }}>  días después</Text>
            </Text>
            <Btn onPress={() => onChange({ ...v, vencDias: v.vencDias + 1 })} disabled={v.vencDias >= 25} label="Más días" style={[st.step, { backgroundColor: p.inner, borderColor: p.bd }]}>
              <Ionicons name="add" size={20} color={p.tx} />
            </Btn>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {[5, 10, 15, 20].map(n => {
              const on = v.vencDias === n;
              return (
                <Pressable key={n} onPress={() => onChange({ ...v, vencDias: n })} accessibilityRole="button" accessibilityLabel={`${n} días`} accessibilityState={{ selected: on }}
                  style={[st.atajo, { backgroundColor: on ? c.acc : 'transparent', borderColor: on ? c.acc : p.bd }]}>
                  <Text style={{ color: on ? '#0F3B27' : p.tx, fontFamily: fonts.extrabold, fontSize: 12 }}>{n} días</Text>
                </Pressable>
              );
            })}
          </View>
          {!!x.error && <Text style={{ color: p.warn, fontFamily: fonts.semibold, fontSize: 12, marginTop: 10 }} accessibilityLiveRegion="polite">{x.error}</Text>}
        </View>

        <View style={[st.info, { backgroundColor: p.inner, borderColor: p.bd }]}>
          <View style={st.infoIc}><Ionicons name="calculator-outline" size={18} color="#92FF5F" /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: p.tx, fontFamily: fonts.bold, fontSize: 13 }}>Así se calculan tus cuotas</Text>
            <Text style={[st.infoTx, { color: p.mut }]}>Las compras hasta el {fechaCorta(x.proximoCierre)} entran en el resumen que vence el {fechaCorta(x.vencimiento)}.</Text>
            <Text style={[st.infoTx, { color: p.mut }]}>Desde el {fechaCorta(x.inicioSegundoCiclo)} pasan al resumen de {mes2}, que vence el {fechaCorta(x.vencimiento2)}.</Text>
          </View>
        </View>
      </View>

      {onGuardarFechas && <FechasExactas tarjeta={tarjeta} p={p} onGuardar={onGuardarFechas} />}

      <Btn onPress={onCopiarATodas} label="Usar estas fechas en todas las tarjetas" style={{ height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.lima, fontFamily: fonts.extrabold, fontSize: 13 }}>Usar en todas las tarjetas</Text>
      </Btn>
    </View>
  );
}

// Barra fija abajo: "Sin cambios" / "Guardar cierre de X" / "Guardado".
export function GuardarBar({ banco, dirty, ok, invalido, onGuardar, dark = true }) {
  const p = pal(dark);
  const activo = (dirty && !invalido) || ok;
  const label = ok ? 'Guardado' : dirty ? `Guardar cierre de ${banco}` : 'Sin cambios';
  return (
    <Btn onPress={onGuardar} disabled={!dirty || invalido} label={label}
      style={[st.save, { backgroundColor: activo ? '#92FF5F' : p.surf, borderColor: activo ? 'transparent' : p.bd }]}>
      {ok && <Ionicons name="checkmark" size={20} color="#0F3B27" />}
      <Text style={{ color: activo ? '#0F3B27' : p.mut, fontFamily: fonts.extrabold, fontSize: 15 }}>{label}</Text>
    </Btn>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 12 },
  statL: { fontSize: 10, fontFamily: fonts.extrabold, letterSpacing: 0.7 },
  statV: { fontSize: 18, fontFamily: fonts.display, marginTop: 3 },
  statS: { fontSize: 11, fontFamily: fonts.bold },
  card: { borderRadius: 20, borderWidth: 1, padding: 18 },
  track: { position: 'absolute', left: 0, right: 0, top: 26, height: 8, borderRadius: 9999, borderWidth: 1 },
  mark: { position: 'absolute', top: 18, left: 0, width: 4, height: 24, borderRadius: 2 },
  hoy: { position: 'absolute', top: 21, left: 0, width: 18, height: 18, borderRadius: 9999, backgroundColor: '#F7F9F7', borderWidth: 4 },
  hoyTx: { fontSize: 11, fontFamily: fonts.extrabold, letterSpacing: 0.4, textAlign: 'center' },
  lbl: { position: 'absolute', fontSize: 11, fontFamily: fonts.bold, lineHeight: 15 },
  pill: { height: 30, paddingHorizontal: 12, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  sec: { fontSize: 11, fontFamily: fonts.extrabold, letterSpacing: 0.8, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: { width: '14.2857%', padding: 3 },
  day: { height: 42, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  step: { width: 44, height: 44, borderRadius: 9999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  atajo: { flex: 1, height: 34, borderRadius: 9999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  info: { borderRadius: 16, borderWidth: 1, padding: 14, flexDirection: 'row', gap: 12 },
  infoIc: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(146,255,95,.13)', alignItems: 'center', justifyContent: 'center' },
  infoTx: { fontSize: 13, lineHeight: 19, fontFamily: fonts.semibold },
  fecha: { height: 44, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  save: { height: 52, borderRadius: 9999, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
