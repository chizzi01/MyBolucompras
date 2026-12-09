import React, { useEffect, useRef, useState } from 'react';
import { AppState, Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useTarjetasUI } from '../hooks/useTarjetasUI';
import { cicloTarjeta } from '../utils/cicloTarjeta';
import { estadoVenc } from '../utils/vencimientoEstado';
import { colors, radius, spacing, typography } from '../constants/theme';

const ROJO = '#E5484D';
const fechaLarga = d => d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });

// Al entrar, el día que vence el resumen de una tarjeta, pregunta qué hacer (una tarjeta por vez).
// "Recordar más tarde" dura hasta que la app pasa a segundo plano: al volver a entrar, aparece de nuevo.
// "Ya pagué" / "No volver a recordar" se guardan en la tarjeta (base de datos), así valen en todos los dispositivos.
export default function VencimientoRecordatorio() {
  const { dark } = useTheme();
  const { tarjetas, marcarAvisoVenc, refetch } = useTarjetasUI();
  const [errorGuardar, setErrorGuardar] = useState(false);
  const [cola, setCola] = useState([]);
  const [entrada, setEntrada] = useState(0);
  const pospuestas = useRef(new Set());
  const firma = tarjetas.map(t => `${t.id}:${t.cierreDia}:${t.vencDias}:${t.vencAvisoEstado}:${t.vencAvisoFecha}`).join('|');

  // Cada vuelta desde segundo plano cuenta como una nueva entrada (y trae lo marcado en otro dispositivo).
  useEffect(() => {
    let previo = AppState.currentState;
    const sub = AppState.addEventListener('change', estado => {
      if (estado === 'active' && previo !== 'active') {
        pospuestas.current.clear();
        setEntrada(e => e + 1);
        refetch?.();
      }
      previo = estado;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const hoy = new Date();
    setCola(tarjetas
      .map(t => { const c = cicloTarjeta(t, hoy); return { t, venc: c.proximoVencimiento, dias: c.diasAlProximoVenc }; })
      .filter(x => x.dias === 0 && !pospuestas.current.has(x.t.id) && !estadoVenc(x.t, x.venc)));
  }, [firma, entrada]); // eslint-disable-line react-hooks/exhaustive-deps

  const actual = cola[0];

  const resolver = (accion) => {
    if (!actual) return;
    setErrorGuardar(false);
    if (accion === 'despues') { pospuestas.current.add(actual.t.id); setCola(c => c.slice(1)); return; }
    // Optimista: la tarjeta sale de la cola al actualizarse el cache. Con el estado guardado, el push
    // de Supabase no se manda. Si falla, el cache vuelve atrás y el modal reaparece con el aviso de error.
    marcarAvisoVenc(actual.t.id, actual.venc, accion).catch(() => setErrorGuardar(true));
  };

  if (!actual) return null;
  const { t, venc } = actual;
  const s = styles(dark);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => resolver('despues')} statusBarTranslucent>
      <View style={s.backdrop}>
        <View style={s.card} accessibilityViewIsModal>
          <View style={s.iconCircle}>
            <Ionicons name="card" size={40} color={ROJO} />
          </View>
          <Text style={s.title} accessibilityRole="header">Hoy vence tu tarjeta</Text>
          <Text style={s.message}>
            Vence el resumen de <Text style={s.bold}>{t.banco}</Text> terminada en <Text style={s.bold}>{t.ultimos4}</Text> ({fechaLarga(venc)}). No te olvides de pagarlo.
          </Text>
          {cola.length > 1 && <Text style={s.count}>1 de {cola.length} tarjetas que vencen hoy</Text>}
          {errorGuardar && <Text style={s.error}>No se pudo guardar. Probá de nuevo.</Text>}

          <TouchableOpacity style={s.primaryBtn} onPress={() => resolver('pagado')} activeOpacity={0.85} accessibilityRole="button">
            <Ionicons name="checkmark-circle" size={18} color={colors.onPrimary} />
            <Text style={s.primaryText}>Ya pagué</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.secondaryBtn} onPress={() => resolver('despues')} activeOpacity={0.7} accessibilityRole="button">
            <Ionicons name="time-outline" size={18} color={s.secondaryText.color} />
            <Text style={s.secondaryText}>Recordar más tarde</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.linkBtn} onPress={() => resolver('omitido')} activeOpacity={0.6} accessibilityRole="button">
            <Text style={s.linkText}>No volver a recordar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = (dark) => StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: dark ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0.52)',
    justifyContent: 'center', alignItems: 'center', padding: spacing.lg,
  },
  card: {
    width: '100%', maxWidth: 340, alignItems: 'center',
    backgroundColor: dark ? '#0F3826' : '#fff', borderRadius: radius.xl,
    paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.md,
  },
  iconCircle: {
    width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(229,72,77,0.14)', marginBottom: spacing.md,
  },
  title: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light, textAlign: 'center', marginBottom: spacing.sm },
  message: { ...typography.body, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, textAlign: 'center', lineHeight: 21 },
  bold: { fontWeight: '800', color: dark ? colors.text.dark : colors.text.light },
  count: { ...typography.captionMed, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, marginTop: spacing.sm },
  primaryBtn: {
    marginTop: spacing.lg, width: '100%', minHeight: 48, borderRadius: radius.md, backgroundColor: colors.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  primaryText: { color: colors.onPrimary, fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    marginTop: spacing.sm, width: '100%', minHeight: 48, borderRadius: radius.md, borderWidth: 1.5,
    borderColor: dark ? colors.border.dark : colors.border.light,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  secondaryText: { color: dark ? colors.text.dark : colors.text.light, fontWeight: '700', fontSize: 15 },
  error: { color: colors.error, fontSize: 13, fontWeight: '600', marginTop: spacing.sm, textAlign: 'center' },
  linkBtn: { marginTop: spacing.xs, minHeight: 44, paddingHorizontal: spacing.md, justifyContent: 'center' },
  linkText: { color: dark ? colors.textSecondary.dark : colors.textSecondary.light, fontSize: 14, fontWeight: '600' },
});
