// src/components/viajes/ViajeCard.jsx
import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, fonts } from '../../constants/theme';
import { formatRangoFechas, getCurrencySymbol } from '../../utils/formatters';

const fmt = (n) =>
  new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(Math.abs(n));

// Activo: card grande con "Gastado" y "Tu balance". Archivado: fila compacta.
export default function ViajeCard({ viaje, onPress, dark }) {
  const activo = viaje.estado === 'activo';
  const texto = dark ? colors.text.dark : colors.text.light;
  const secundario = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const surface = dark ? colors.surface.dark : colors.surface.light;
  const borde = dark ? colors.border.dark : colors.border.light;

  const rangoFechas = formatRangoFechas(viaje.fechaDesde, viaje.fechaHasta);
  const nPers = viaje.participantes.length;
  const meta = [rangoFechas, `${nPers} ${nPers === 1 ? 'persona' : 'personas'}`].filter(Boolean).join(' · ');

  const tieneMonto = viaje._total !== undefined;
  const sim = getCurrencySymbol(viaje._moneda || 'ARS');
  const neto = viaje._miNeto ?? 0;
  const netoColor = neto > 0.5 ? colors.positive : neto < -0.5 ? colors.negative : secundario;
  const netoTxt = neto > 0.5 ? `Te deben ${sim} ${fmt(neto)}` : neto < -0.5 ? `Debés ${sim} ${fmt(neto)}` : 'Estás al día';
  const gastadoTxt = `${sim} ${fmt(viaje._total ?? 0)}${viaje._multiMoneda ? ' *' : ''}`;

  if (!activo) {
    return (
      <TouchableOpacity
        style={{
          flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
          backgroundColor: surface, borderRadius: radius.md, borderWidth: 1, borderColor: borde,
          paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, marginBottom: spacing.sm,
        }}
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityLabel={`Viaje archivado ${viaje.titulo}`}
      >
        <Text style={{ fontSize: 24 }}>{viaje.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ ...typography.bodyBold, color: texto }} numberOfLines={1}>{viaje.titulo}</Text>
          <Text style={{ fontSize: 12, color: secundario, marginTop: 1 }} numberOfLines={1}>
            {meta} · Archivado
          </Text>
        </View>
        {tieneMonto && (
          <Text style={{ fontSize: 14, fontFamily: fonts.bold, color: texto }}>{gastadoTxt}</Text>
        )}
        <Ionicons name="chevron-forward" size={16} color={secundario} />
      </TouchableOpacity>
    );
  }

  const nombres = viaje.participantes.map(p => p.nombre.split(' ')[0]);
  const gastos = viaje._gastoCount ?? 0;
  const done = viaje._checklistDone ?? 0;
  const total = viaje._checklistTotal ?? 0;
  const extra = [gastos > 0 ? `${gastos} gastos` : null, total > 0 ? `checklist ${done}/${total}` : null]
    .filter(Boolean).join(' · ');

  return (
    <TouchableOpacity
      style={{
        backgroundColor: surface, borderRadius: radius.lg, borderWidth: 1, borderColor: borde,
        padding: spacing.md, marginBottom: spacing.md, overflow: 'hidden',
      }}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityLabel={`Viaje ${viaje.titulo}. ${tieneMonto ? `Gastado ${gastadoTxt}. ${netoTxt}` : ''}`}
    >
      {!!viaje.imagenUrl && (
        <Image
          source={{ uri: viaje.imagenUrl }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 70, opacity: dark ? 0.35 : 0.5 }}
          resizeMode="cover"
        />
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Text style={{ fontSize: 32 }}>{viaje.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ ...typography.h3, color: texto }} numberOfLines={1}>{viaje.titulo}</Text>
          <Text style={{ fontSize: 12, color: secundario, marginTop: 2 }} numberOfLines={1}>{meta}</Text>
        </View>
        <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, backgroundColor: colors.positive + '22' }}>
          <Text style={{ fontSize: 12, fontFamily: fonts.semibold, color: colors.positive }}>Activo</Text>
        </View>
      </View>

      {tieneMonto && (
        <View style={{
          flexDirection: 'row', marginTop: spacing.md, paddingTop: spacing.sm,
          borderTopWidth: 1, borderTopColor: borde,
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: secundario }}>Gastado</Text>
            <Text style={{ fontSize: 20, fontFamily: fonts.display, color: texto, marginTop: 2 }} numberOfLines={1}>{gastadoTxt}</Text>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 12, color: secundario }}>Tu balance</Text>
            <Text style={{ fontSize: 15, fontFamily: fonts.extrabold, color: netoColor, marginTop: 5 }} numberOfLines={1}>{netoTxt}</Text>
          </View>
        </View>
      )}

      <Text style={{ fontSize: 12, color: secundario, marginTop: spacing.sm }} numberOfLines={1}>
        {nombres.join(', ')}{extra ? ` · ${extra}` : ''}
      </Text>
    </TouchableOpacity>
  );
}
