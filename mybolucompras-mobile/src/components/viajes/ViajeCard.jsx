// src/components/viajes/ViajeCard.jsx
import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Grayscale } from 'react-native-color-matrix-image-filters';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography, fonts } from '../../constants/theme';
import { formatRangoFechas, getCurrencySymbol } from '../../utils/formatters';

const fmt = (n) =>
  new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(Math.abs(n));

const MAX_AVATARS = 4;
const hoyISO = () => new Date().toISOString().slice(0, 10);

// Estado derivado (igual que desktop): cerrado = finalizado; inicio futuro = próximo; resto en curso.
export function getEstadoViaje(v) {
  if (v.estado === 'cerrado') return 'finalizado';
  return v.fechaDesde && v.fechaDesde > hoyISO() ? 'proximo' : 'curso';
}

const diasHasta = (f) => Math.round((Date.parse(f) - Date.parse(hoyISO())) / 86400000);

const GRADS = {
  curso: ['#2E9B4F', '#0F5A33', '#0A2A1B'],
  proximo: ['#3B82F6', '#1E40AF', '#172554'],
  finalizado: ['#6B6B6B', '#3F3F3F', '#232323'],
};
const CHIP = {
  curso: { bg: '#92FF5F', fg: '#0F3B27' },
  proximo: { bg: '#60A5FA', fg: '#0B1F4D' },
  finalizado: { bg: '#E5E7EB', fg: '#374151' },
};
const ACCENT = { curso: '#2E9B4F', proximo: '#3B82F6', finalizado: '#9CA3AF' };
const TINT = { curso: 'rgba(16,185,129,0.18)', proximo: 'rgba(59,130,246,0.30)', finalizado: 'transparent' };

function Chip({ bg, fg, icon, children }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: radius.full, backgroundColor: bg }}>
      {!!icon && <Ionicons name={icon} size={12} color={fg} />}
      <Text style={{ fontSize: 12, fontFamily: fonts.bold, color: fg }} numberOfLines={1}>{children}</Text>
    </View>
  );
}

function Avatares({ participantes }) {
  const extra = participantes.length - MAX_AVATARS;
  const base = { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#0F3B27', backgroundColor: colors.primary };
  return (
    <View style={{ flexDirection: 'row' }}>
      {participantes.slice(0, MAX_AVATARS).map((p, i) => (
        <View key={p.userId} style={[base, i > 0 && { marginLeft: -8 }]}>
          <Text style={{ fontSize: 11, fontFamily: fonts.extrabold, color: colors.onPrimary }}>{p.nombre?.[0]?.toUpperCase()}</Text>
        </View>
      ))}
      {extra > 0 && (
        <View style={[base, { marginLeft: -8, backgroundColor: '#2B6148' }]}>
          <Text style={{ fontSize: 10, fontFamily: fonts.extrabold, color: '#fff' }}>+{extra}</Text>
        </View>
      )}
    </View>
  );
}

export default function ViajeCard({ viaje, onPress, dark }) {
  const est = getEstadoViaje(viaje);
  const texto = dark ? colors.text.dark : colors.text.light;
  const secundario = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const surface = dark ? colors.surface.dark : colors.surface.light;
  const borde = dark ? colors.border.dark : colors.border.light;

  const rango = formatRangoFechas(viaje.fechaDesde, viaje.fechaHasta);
  const nPers = viaje.participantes.length;
  const gastos = viaje._gastoCount ?? 0;
  const done = viaje._checklistDone ?? 0;
  const total = viaje._checklistTotal ?? 0;

  const tieneMonto = viaje._total !== undefined;
  const sim = getCurrencySymbol(viaje._moneda || 'ARS');
  const neto = viaje._miNeto ?? 0;
  const netoColor = neto > 0.5 ? (dark ? colors.positiveText.dark : colors.positiveText.light) : neto < -0.5 ? colors.negative : secundario;
  const netoTxt = neto > 0.5 ? `Te deben ${sim} ${fmt(neto)}` : neto < -0.5 ? `Debés ${sim} ${fmt(neto)}` : 'Estás al día';
  const gastadoTxt = `${sim} ${fmt(viaje._total ?? 0)}${viaje._multiMoneda ? ' *' : ''}`;

  const chip = CHIP[est];
  let chipTxt = 'En curso';
  let chipIcon = 'radio-button-on';
  if (est === 'proximo') {
    const d = diasHasta(viaje.fechaDesde);
    chipTxt = d === 1 ? 'Mañana' : `En ${d} días`;
    chipIcon = 'calendar-outline';
  } else if (est === 'finalizado') {
    chipTxt = 'Finalizado';
    chipIcon = 'checkmark-circle-outline';
  }

  const cover = (
    <View style={{ height: 96, padding: spacing.sm + 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
      <Chip bg={chip.bg} fg={chip.fg} icon={chipIcon}>{chipTxt}</Chip>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {gastos > 0 && <Chip bg="rgba(10,14,12,0.62)" fg="#fff" icon="wallet-outline">{gastos}</Chip>}
        {total > 0 && <Chip bg="rgba(10,14,12,0.62)" fg="#fff" icon="checkbox-outline">{done}/{total}</Chip>}
      </View>
    </View>
  );

  return (
    <TouchableOpacity
      style={{
        backgroundColor: surface, borderRadius: radius.lg, borderWidth: est === 'finalizado' ? 1 : 2,
        borderColor: est === 'finalizado' ? borde : ACCENT[est], marginBottom: spacing.md, overflow: 'hidden',
        opacity: est === 'finalizado' ? 0.88 : 1,
      }}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Viaje ${viaje.titulo}, ${chipTxt}. ${tieneMonto ? `Gastado ${gastadoTxt}. ${netoTxt}` : ''}`}
    >
      {viaje.imagenUrl ? (
        <View>
          {(() => {
            const img = <Image source={{ uri: viaje.imagenUrl }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />;
            return est === 'finalizado'
              ? <Grayscale style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>{img}</Grayscale>
              : img;
          })()}
          <LinearGradient colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.05)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          {est !== 'finalizado' && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: TINT[est] }} />}
          {cover}
        </View>
      ) : (
        <LinearGradient colors={GRADS[est]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>{cover}</LinearGradient>
      )}

      <View style={{ alignItems: 'center', paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
        <View style={{
          width: 52, height: 52, marginTop: -26, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center',
          backgroundColor: surface, borderWidth: 3, borderColor: surface, elevation: 3,
          shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
        }}>
          <Text style={{ fontSize: 28 }}>{viaje.emoji}</Text>
        </View>
        <Text style={{ ...typography.h3, color: texto, textAlign: 'center', marginTop: 6 }} numberOfLines={2}>{viaje.titulo}</Text>
        {!!rango && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}>
            <Ionicons name="calendar-outline" size={13} color={secundario} />
            <Text style={{ fontSize: 13, color: secundario, flexShrink: 1 }} numberOfLines={1}>{rango}</Text>
          </View>
        )}

        {tieneMonto && (
          <View style={{ flexDirection: 'row', alignSelf: 'stretch', marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: borde, gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, color: secundario }}>Gastado</Text>
              <Text style={{ fontSize: 20, fontFamily: fonts.display, color: texto, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{gastadoTxt}</Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 12, color: secundario }}>Tu balance</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 }}>
                <Ionicons name={neto > 0.5 ? 'arrow-down-circle-outline' : neto < -0.5 ? 'arrow-up-circle-outline' : 'checkmark-circle-outline'} size={16} color={netoColor} />
                <Text style={{ fontSize: 14, fontFamily: fonts.extrabold, color: netoColor, flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{netoTxt}</Text>
              </View>
            </View>
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: borde }}>
          <Avatares participantes={viaje.participantes} />
          <Text style={{ fontSize: 12, fontFamily: fonts.semibold, color: secundario }}>
            {nPers} viajero{nPers !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
