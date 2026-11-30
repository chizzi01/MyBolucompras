import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, fonts, typography } from '../constants/theme';
import { getCurrencySymbol } from '../utils/formatters';
import { estadoPresupuesto } from '../utils/presupuestos';

// Paleta del ranking, por posición (idéntica al mockup). "Otras" va en gris.
const RANK_COLORS = ['#2E9B4F', '#3FB6B0', '#7FA896', '#FF7036', '#9DB5A6'];
const OTRAS_COLOR = '#7FA896';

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

// budgets: { [etiqueta]: { monto, gastado } } (ARS). Con tope, la barra mide el % del tope y toma el color del estado.
export default function EtiquetaRanking({ rows, total, moneda, dark, onPressRow, budgets }) {
  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const track = dark ? colors.border.dark : colors.border.light;
  const max = Math.max(...rows.map(r => r.value), 1);
  return rows.map(r => {
    const b = r.real && budgets?.[r.key];
    const est = b && b.monto > 0 ? estadoPresupuesto(b.gastado, b.monto) : null;
    return (
    <TouchableOpacity
      key={r.key}
      style={st.row}
      activeOpacity={onPressRow && r.real ? 0.7 : 1}
      onPress={() => onPressRow && r.real && onPressRow(r.label)}
      accessibilityLabel={est
        ? `${r.label}, ${fmt0(b.gastado, moneda)} de ${fmt0(b.monto, moneda)}, ${est.mensaje}`
        : `${r.label}, ${Math.round((r.value / total) * 100)} por ciento, ${fmt0(r.value, moneda)}`}
    >
      <View style={st.top}>
        <Text style={[st.name, { color: text }]} numberOfLines={1}>{r.label}</Text>
        {est ? (
          <Text style={[st.amt, { color: text2 }]}>
            <Text style={{ color: text, fontFamily: fonts.semibold }}>{fmt0(b.gastado, moneda)}</Text> / {fmt0(b.monto, moneda)}
          </Text>
        ) : (
          <Text style={[st.amt, { color: text }]}>
            <Text style={[st.pct, { color: text2 }]}>{Math.round((r.value / total) * 100)}% · </Text>
            {fmt0(r.value, moneda)}
          </Text>
        )}
      </View>
      <View style={[st.track, { backgroundColor: track }]}>
        <View style={[st.fill, { width: `${est ? Math.round(est.pct) : Math.round((r.value / max) * 100)}%`, backgroundColor: est ? est.color : r.color }]} />
      </View>
      {est && <Text style={[st.pct, { color: est.color, fontFamily: fonts.semibold }]}>{est.mensaje} · {Math.round(est.real)}%</Text>}
    </TouchableOpacity>
    );
  });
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
