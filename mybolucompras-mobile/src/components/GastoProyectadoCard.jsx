import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, fonts } from '../constants/theme';
import { formatPrecioEuropeo } from '../utils/formatters';
import { HeroBackdrop, Relieve, EqBars, useReduceMotion } from './GastoCreditCard';

const fgP = (dark) => (dark ? '#3A1405' : '#FFF3EC');
const secP = (dark) => (dark ? '#7A3513' : '#FFC7A3');

// Tarjeta naranja para meses futuros: mismo lenguaje visual que la tarjeta
// del mes actual, pero sin flip — tocarla abre el desglose (ProyeccionModal)
// en vez de girar, porque acá no hay tendencia real que mostrar todavía.
export default function GastoProyectadoCard({ dark, totales, onPress }) {
  const entries = Object.entries(totales || {});
  const hayTotal = entries.length > 0;
  const reduce = useReduceMotion();
  const s = styles(dark);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.wrap, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <View style={s.face}>
        <HeroBackdrop dark={dark} still={reduce} tone="orange" />
        <Relieve dark={dark} still={reduce} rings tone="orange" />

        <View style={s.row1}>
          <Text style={s.brand}>GASTO PROYECTADO</Text>
          <View style={s.hint}>
            <Text style={s.hintText}>Proyectado</Text>
          </View>
        </View>

        <View style={s.row2}>
          <View style={{ flex: 1 }}>
            {hayTotal ? (
              entries.map(([moneda, total]) => (
                <Text key={moneda} style={s.amount} numberOfLines={1} adjustsFontSizeToFit>
                  {formatPrecioEuropeo(total, moneda)}
                  {entries.length > 1 && <Text style={s.amountMoneda}> {moneda}</Text>}
                </Text>
              ))
            ) : (
              <Text style={s.amount}>$ 0,00</Text>
            )}
          </View>
          <View style={{ marginBottom: 8 }}>
            <EqBars dark={dark} still={reduce} color={fgP(dark)} />
          </View>
        </View>

        <View style={s.row3}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={s.metricLbl}>Basado en</Text>
            <Text style={s.metricVal} numberOfLines={1}>
              {hayTotal ? 'Fijos y cuotas vigentes' : 'Sin gastos proyectados'}
            </Text>
          </View>
          <View style={s.cta}>
            <Text style={s.ctaText}>Ver desglose</Text>
            <Ionicons name="chevron-forward" size={13} color={dark ? '#FFF3EC' : '#3A1405'} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = (dark) => {
  const fg = fgP(dark);
  const sec = secP(dark);
  return StyleSheet.create({
    wrap: { aspectRatio: 1.586, width: '100%' },
    face: {
      flex: 1,
      borderRadius: radius.xl,
      paddingTop: 18, paddingHorizontal: 20, paddingBottom: 20,
      justifyContent: 'space-between',
      overflow: 'hidden',
      backgroundColor: dark ? '#FF8A57' : '#5A2208',
      shadowColor: dark ? '#FF7036' : '#3A1405',
      shadowOpacity: dark ? 0.35 : 0.22,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
      elevation: 6,
    },
    row1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    row2: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
    row3: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    brand: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.5, color: fg },
    hint: { flexDirection: 'row', alignItems: 'center' },
    hintText: { fontSize: 12, fontWeight: '700', color: sec },
    amount: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, color: fg, letterSpacing: -0.5 },
    amountMoneda: { fontFamily: fonts.regular, fontSize: 13, color: sec },
    metricLbl: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, color: sec, fontWeight: '800', marginBottom: 2 },
    metricVal: { fontSize: 14, fontWeight: '800', color: fg },
    cta: {
      flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 12,
      borderRadius: 99, backgroundColor: dark ? '#3A1405' : '#FF8A57',
    },
    ctaText: { fontSize: 13, fontWeight: '800', color: dark ? '#FFF3EC' : '#3A1405' },
  });
};
