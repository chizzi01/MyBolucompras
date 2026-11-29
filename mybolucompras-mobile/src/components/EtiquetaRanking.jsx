import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, fonts, typography } from '../constants/theme';
import { getCurrencySymbol } from '../utils/formatters';

// Paleta del ranking, por posición (idéntica al mockup). "Otras" va en gris.
const RANK_COLORS = ['#818CF8', '#34D399', '#60A5FA', '#F59E0B', '#F472B6'];
const OTRAS_COLOR = '#9691B0';

// $ 842.300 / US$ 120 — sin decimales, como en el mockup.
export function fmt0(v, moneda = 'ARS') {
  return `${getCurrencySymbol(moneda)} ${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(Math.round(v))}`;
}

// { etiqueta: total } -> filas [{ key, label, value, color, real }]: top 5 + "Otras (n)".
export function rankEtiquetas(porEtiqueta, colorOf, max = 5) {
  const sorted = Object.entries(porEtiqueta).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const rows = sorted.slice(0, max).map(([k, v], i) => ({ key: k, label: k, value: v, color: colorOf?.(k) || RANK_COLORS[i], real: true }));
  const resto = sorted.slice(max);
  if (resto.length) {
    rows.push({
      key: '__otras', label: resto.length > 1 ? `Otras (${resto.length})` : resto[0][0],
      value: resto.reduce((a, [, v]) => a + v, 0), color: OTRAS_COLOR, real: resto.length === 1,
    });
  }
  return rows;
}

export default function EtiquetaRanking({ rows, total, moneda, dark, onPressRow }) {
  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const track = dark ? colors.border.dark : colors.border.light;
  const max = Math.max(...rows.map(r => r.value), 1);
  return rows.map(r => (
    <TouchableOpacity
      key={r.key}
      style={st.row}
      activeOpacity={onPressRow && r.real ? 0.7 : 1}
      onPress={() => onPressRow && r.real && onPressRow(r.label)}
      accessibilityLabel={`${r.label}, ${Math.round((r.value / total) * 100)} por ciento, ${fmt0(r.value, moneda)}`}
    >
      <View style={st.top}>
        <Text style={[st.name, { color: text }]} numberOfLines={1}>{r.label}</Text>
        <Text style={[st.amt, { color: text }]}>
          <Text style={[st.pct, { color: text2 }]}>{Math.round((r.value / total) * 100)}% · </Text>
          {fmt0(r.value, moneda)}
        </Text>
      </View>
      <View style={[st.track, { backgroundColor: track }]}>
        <View style={[st.fill, { width: `${Math.round((r.value / max) * 100)}%`, backgroundColor: r.color }]} />
      </View>
    </TouchableOpacity>
  ));
}

const st = StyleSheet.create({
  row: { minHeight: 52, paddingVertical: 8, gap: 6, justifyContent: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontSize: 15, fontFamily: fonts.semibold, flex: 1 },
  amt: { fontSize: 15, fontFamily: fonts.regular },
  pct: { ...typography.caption },
  track: { height: 6, borderRadius: 9999 },
  fill: { height: 6, borderRadius: 9999 },
});
