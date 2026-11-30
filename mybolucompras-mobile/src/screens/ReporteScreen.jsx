import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, Pressable, Share } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGastos } from '../hooks/queries/useGastos';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useDeudas } from '../hooks/queries/useDeudas';
import { useTheme } from '../context/ThemeContext';
import { totalesDeudas, getCuotasRestantes } from '../utils/cuotas';
import { getGastosMes, getCostoMes, getRangoMeses } from '../utils/proyeccion';
import { colors, spacing, radius, typography, fonts, accentText } from '../constants/theme';
import EtiquetaRanking, { rankEtiquetas, fmt0 } from '../components/EtiquetaRanking';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ABR = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const PERIODOS = [
  { key: 1, label: 'Este mes' }, { key: 3, label: '3 meses' }, { key: 6, label: '6 meses' },
  { key: 12, label: 'Año' }, { key: 'rango', label: 'Rango' },
];
const PAGOS = ['Crédito', 'Débito', 'Transferencia', 'Efectivo'];
const PAGO_COLORS = { Crédito: '#2E9B4F', Débito: '#3FB6B0', Transferencia: '#FF7036', Efectivo: '#7FA896' };
const C_FIJO = '#2E9B4F';
const C_CUOTA = '#FF7036';
const C_VAR = '#3FB6B0';
const BRAND = colors.primary;
const CHART_H = 140;

const idx = (m) => m.anio * 12 + m.mes;
const fromIdx = (i) => ({ mes: ((i % 12) + 12) % 12, anio: Math.floor(i / 12) });
const pagoDe = (g) =>
  g.medio === 'Efectivo' ? 'Efectivo' : g.medio === 'Transferencia' ? 'Transferencia' : g.tipo === 'credito' ? 'Crédito' : 'Débito';
const categoria = (g) =>
  g.isFijo ? 'fijos' : g.tipo === 'credito' && Number(g.cuotas) > 1 ? 'cuotas' : 'variables';
const esCompartido = (g) => !!(g.compartidoConNombre || g.compartidoConUserId);

// Tope "redondo" del eje Y: 842k -> 900k.
function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / (p / 2)) * (p / 2);
}
const axis = (v) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`);

export default function ReporteScreen({ navigation }) {
  const { gastos } = useGastos();
  const { mydata } = useConfiguracion();
  const { deudas } = useDeudas();
  const { dark } = useTheme();
  const s = styles(dark);
  const LINK = dark ? colors.primary : colors.text.light;
  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;

  const diaKey = new Date().toDateString();
  const hoy = useMemo(() => new Date(), [diaKey]);
  const hoyM = { mes: hoy.getMonth(), anio: hoy.getFullYear() };

  const [periodo, setPeriodo] = useState(1);
  const [anchor, setAnchor] = useState(hoyM);
  const [rango, setRango] = useState({ desde: fromIdx(idx(hoyM) - 2), hasta: hoyM });
  const [moneda, setMoneda] = useState('ARS');
  const [filtros, setFiltros] = useState({ etiquetas: [], pagos: [] });
  const [colSel, setColSel] = useState(null);
  const [sheet, setSheet] = useState(null); // 'filtros' | 'rango'

  const etiquetaColor = (nombre) => (mydata.etiquetas || []).find(e => e.nombre === nombre)?.color;
  const nFiltros = filtros.etiquetas.length + filtros.pagos.length;

  const data = useMemo(() => {
    const pasa = (g) =>
      (!filtros.etiquetas.length || filtros.etiquetas.includes(g.etiqueta || 'Sin etiqueta')) &&
      (!filtros.pagos.length || filtros.pagos.includes(pagoDe(g)));
    const entradas = (m, mon = moneda, filtrar = true) =>
      getGastosMes(gastos, m, mydata)
        .filter(g => (g.moneda || 'ARS') === mon && (!filtrar || pasa(g)))
        .map(g => ({ g, c: getCostoMes(g, mydata, m), m }));
    const totalMes = (m) => entradas(m).reduce((a, e) => a + e.c, 0);

    // Meses del reporte
    let meses;
    if (periodo === 'rango') {
      const n = Math.min(24, Math.max(1, idx(rango.hasta) - idx(rango.desde) + 1));
      meses = getRangoMeses(rango.hasta, n);
    } else meses = getRangoMeses(anchor, periodo);
    // Ventana de la tendencia (siempre >= 6 meses para dar contexto)
    const ventana = periodo === 'rango'
      ? getRangoMeses(rango.hasta, Math.min(12, Math.max(6, meses.length)))
      : getRangoMeses(anchor, Math.max(6, periodo));
    const efectivos = colSel != null ? [fromIdx(colSel)] : meses;

    const trend = ventana.map(m => {
      const t = { ...m, fijos: 0, cuotas: 0, variables: 0, total: 0 };
      entradas(m).forEach(e => { t[categoria(e.g)] += e.c; t.total += e.c; });
      return t;
    });
    const maxT = niceMax(Math.max(...trend.map(t => t.total), 1));
    const completos = trend.filter(t => idx(t) < idx(hoyM));
    const promedio = completos.length ? completos.reduce((a, t) => a + t.total, 0) / completos.length : 0;

    const ent = efectivos.flatMap(m => entradas(m));
    const total = ent.reduce((a, e) => a + e.c, 0);

    // Delta contra el período anterior de igual largo
    const primero = Math.min(...efectivos.map(idx));
    const prevMeses = efectivos.map((_, i) => fromIdx(primero - efectivos.length + i));
    const prevTotal = prevMeses.reduce((a, m) => a + totalMes(m), 0);
    const delta = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null;
    const prevLabel = efectivos.length === 1 ? MESES[prevMeses[0].mes].toLowerCase() : 'el período anterior';

    const otra = moneda === 'ARS' ? 'USD' : 'ARS';
    const otraTotal = efectivos.reduce((a, m) => a + entradas(m, otra).reduce((x, e) => x + e.c, 0), 0);

    // Días transcurridos del período (para "gasto por día")
    const dias = efectivos.reduce((a, m) => {
      if (idx(m) > idx(hoyM)) return a;
      return a + (idx(m) === idx(hoyM) ? hoy.getDate() : new Date(m.anio, m.mes + 1, 0).getDate());
    }, 0);
    const esMesActual = efectivos.length === 1 && idx(efectivos[0]) === idx(hoyM);

    const porCat = { fijos: 0, cuotas: 0, variables: 0 };
    const etiq = {}, pagos = {}, items = {};
    ent.forEach(({ g, c }) => {
      porCat[categoria(g)] += c;
      const e = g.etiqueta || 'Sin etiqueta';
      etiq[e] = (etiq[e] || 0) + c;
      const p = pagoDe(g);
      pagos[p] = (pagos[p] || 0) + c;
      const it = items[g.id ?? g.objeto] || (items[g.id ?? g.objeto] = { g, c: 0 });
      it.c += c;
    });
    const top = Object.values(items).sort((a, b) => b.c - a.c);
    const mayor = top[0]?.g ? Math.max(...ent.map(e => e.c)) : 0;

    // Ya comprometido: próximos 4 meses desde hoy (sólo cuotas y fijos)
    const comprometido = [1, 2, 3, 4].map(i => {
      const m = fromIdx(idx(hoyM) + i);
      return { ...m, total: entradas(m, moneda, false).filter(e => categoria(e.g) !== 'variables').reduce((a, e) => a + e.c, 0) };
    });

    // Compartidos y viajes
    const comp = ent.filter(e => esCompartido(e.g));
    const viajes = {};
    ent.forEach(({ g, c }) => { if (g.viajeId) { const v = viajes[g.viajeId] || (viajes[g.viajeId] = { nombre: g.viajeNombre || 'Viaje', c: 0 }); v.c += c; } });
    const teDeben = totalesDeudas(deudas, mydata).find(t => t.lado === 'deben' && t.moneda === moneda)?.total || 0;

    return {
      efectivos, total, delta, prevLabel, otra, otraTotal, dias, esMesActual, trend, maxT, promedio,
      mayor, porCat, etiq, pagos, top, comprometido, nGastos: top.length,
      compartido: comp.reduce((a, e) => a + e.c, 0), teDeben,
      viajes: Object.values(viajes).sort((a, b) => b.c - a.c), ent,
    };
  }, [gastos, mydata, deudas, periodo, anchor, rango, moneda, filtros, colSel, hoy]);

  const maxComp = Math.max(...data.comprometido.map(c => c.total), 1);
  const maxViaje = Math.max(...data.viajes.map(v => v.c), 1);
  const sinMasMeses = idx(anchor) >= idx(hoyM) || periodo === 'rango';
  const labelMes = periodo === 'rango'
    ? `${ABR[rango.desde.mes]} – ${ABR[rango.hasta.mes]} ${rango.hasta.anio}`
    : `${ABR[anchor.mes]} ${anchor.anio}`;
  const etiqRows = rankEtiquetas(data.etiq, etiquetaColor);
  const sel = new Set(data.efectivos.map(idx));

  const exportar = () => {
    const filas = data.ent.map(({ g, c }) => [g.fecha, `"${(g.objeto || '').replace(/"/g, '""')}"`, g.etiqueta || '', pagoDe(g), moneda, c.toFixed(2)].join(','));
    Share.share({ title: 'Reporte de gastos', message: ['fecha,objeto,etiqueta,pago,moneda,monto', ...filas].join('\n') }).catch(() => {});
  };
  const toggleEtiqueta = (e) => setFiltros(f => ({ ...f, etiquetas: f.etiquetas.includes(e) ? f.etiquetas.filter(x => x !== e) : [...f.etiquetas, e] }));

  const subtitulo = (g) => {
    const tag = g.isFijo ? 'Fijo'
      : esCompartido(g) ? `Compartido con ${g.compartidoConNombre || 'alguien'}`
      : Number(g.cuotas) > 1 ? (() => { const r = getCuotasRestantes(g, mydata); const n = Number(g.cuotas); return typeof r === 'number' ? `${pagoDe(g)} · Cuota ${Math.max(1, n - r + 1)} de ${n}` : pagoDe(g); })()
      : pagoDe(g);
    return [Number(g.cuotas) > 1 && !g.isFijo && !esCompartido(g) ? null : g.etiqueta, tag].filter(Boolean).join(' · ');
  };

  const vacio = data.total === 0;

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={s.header}>
          <Circle s={s} icon="arrow-back" label="Volver al dashboard" onPress={() => navigation.goBack()} color={text} size={20} />
          <Text style={s.title}>Reporte</Text>
          <Circle s={s} icon="download-outline" label="Exportar CSV" onPress={exportar} color={text} size={18} />
        </View>

        {/* Período */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
          {PERIODOS.map(p => {
            const on = periodo === p.key;
            return (
              <TouchableOpacity
                key={p.key}
                style={[s.pill, on ? s.pillOn : s.pillOff]}
                onPress={() => { setColSel(null); p.key === 'rango' ? setSheet('rango') : setPeriodo(p.key); }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[s.pillTxt, { color: on ? colors.onPrimary : text, fontFamily: on ? fonts.bold : fonts.semibold }]}>{p.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Filtros activos */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
          <TouchableOpacity style={[s.pill, s.filtroBtn]} onPress={() => setSheet('filtros')} accessibilityRole="button">
            <Ionicons name="filter-outline" size={16} color={LINK} />
            <Text style={[s.pillTxt, { color: LINK, fontFamily: fonts.bold }]}>Filtros{nFiltros ? ` (${nFiltros})` : ''}</Text>
          </TouchableOpacity>
          {filtros.etiquetas.map(e => (
            <TouchableOpacity key={e} style={[s.pill, s.pillSoft]} onPress={() => toggleEtiqueta(e)} accessibilityLabel={`Quitar filtro ${e}`}>
              {etiquetaColor(e) && <View style={[s.dot8, { backgroundColor: etiquetaColor(e) }]} />}
              <Text style={[s.pillTxt, { color: text, fontFamily: fonts.semibold }]}>{e}</Text>
              <Ionicons name="close" size={14} color={text2} />
            </TouchableOpacity>
          ))}
          {filtros.pagos.map(p => (
            <TouchableOpacity key={p} style={[s.pill, s.pillSoft]} onPress={() => setFiltros(f => ({ ...f, pagos: f.pagos.filter(x => x !== p) }))} accessibilityLabel={`Quitar filtro ${p}`}>
              <Text style={[s.pillTxt, { color: text, fontFamily: fonts.semibold }]}>{p}</Text>
              <Ionicons name="close" size={14} color={text2} />
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Mes + moneda */}
        <View style={s.monthRow}>
          <View style={s.monthNav}>
            <TouchableOpacity style={s.navBtn} disabled={periodo === 'rango'} onPress={() => { setColSel(null); setAnchor(fromIdx(idx(anchor) - 1)); }} accessibilityLabel="Mes anterior">
              <Ionicons name="chevron-back" size={20} color={periodo === 'rango' ? 'transparent' : text2} />
            </TouchableOpacity>
            <Text style={[s.monthTxt, { color: text }]}>{labelMes}</Text>
            <TouchableOpacity style={s.navBtn} disabled={sinMasMeses} onPress={() => { setColSel(null); setAnchor(fromIdx(idx(anchor) + 1)); }} accessibilityLabel="Mes siguiente">
              <Ionicons name="chevron-forward" size={20} color={sinMasMeses ? 'transparent' : text2} />
            </TouchableOpacity>
          </View>
          <View style={s.seg}>
            {['ARS', 'USD'].map(m => (
              <TouchableOpacity key={m} style={[s.segBtn, moneda === m && { backgroundColor: BRAND }]} onPress={() => setMoneda(m)} accessibilityRole="button" accessibilityState={{ selected: moneda === m }}>
                <Text style={[s.segTxt, { color: moneda === m ? colors.onPrimary : text2 }]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Hero + KPIs */}
        <View style={s.heroCard}>
          <Text style={s.eyebrow}>Total del período</Text>
          <Text style={[s.heroNum, { color: text }]} adjustsFontSizeToFit numberOfLines={1}>{fmt0(data.total, moneda)}</Text>
          <View style={s.badgeRow}>
            {data.delta != null && (
              <View style={[s.badge, { backgroundColor: data.delta >= 0 ? 'rgba(245,158,11,0.14)' : 'rgba(16,185,129,0.14)' }]}>
                <Text style={[s.badgeTxt, { color: data.delta >= 0 ? '#FBBF24' : '#34D399' }]}>
                  {data.delta >= 0 ? '▲' : '▼'} {Math.abs(Math.round(data.delta))}% {data.delta >= 0 ? 'más' : 'menos'} que {data.prevLabel}
                </Text>
              </View>
            )}
            {data.esMesActual && <Text style={s.mini}>Día {hoy.getDate()} de {new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate()}</Text>}
          </View>
          {data.otraTotal > 0 && (
            <TouchableOpacity style={[s.otraRow, { borderTopColor: dark ? colors.border.dark : colors.border.light }]} onPress={() => setMoneda(data.otra)} accessibilityRole="button">
              <Text style={{ fontSize: 13, color: text2, fontFamily: fonts.regular }}>
                También gastaste <Text style={{ color: text, fontFamily: fonts.bold }}>{fmt0(data.otraTotal, data.otra)}</Text>
              </Text>
              <Ionicons name="chevron-forward" size={16} color={text2} />
            </TouchableOpacity>
          )}
        </View>
        <View style={s.grid3}>
          <Kpi s={s} text={text} label="Promedio mensual" value={fmt0(data.promedio, moneda)} />
          <Kpi s={s} text={text} label="Gasto por día" value={fmt0(data.dias ? data.total / data.dias : 0, moneda)} />
          <Kpi s={s} text={text} label="Mayor gasto" value={fmt0(data.mayor, moneda)} />
        </View>

        {vacio && <Text style={[s.mini, { textAlign: 'center', marginTop: spacing.sm }]}>Sin gastos en {moneda} para este período.</Text>}

        {/* Tendencia mensual */}
        <View style={s.section}>
          <Text style={s.h2}>Tendencia mensual</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ height: CHART_H, justifyContent: 'space-between' }}>
              <Text style={s.mini}>{axis(data.maxT)}</Text><Text style={s.mini}>0</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={[s.chart, { borderBottomColor: dark ? colors.border.dark : colors.border.light }]}>
                <View style={{ position: 'absolute', left: 0, right: 0, bottom: (data.promedio / data.maxT) * CHART_H, height: 1, backgroundColor: text2, opacity: 0.6 }} />
                {data.trend.map(t => {
                  const on = sel.has(idx(t));
                  const h = (v) => (v / data.maxT) * (CHART_H - 8);
                  return (
                    <TouchableOpacity
                      key={idx(t)}
                      style={[s.col, { opacity: on ? 1 : 0.55 }]}
                      onPress={() => setColSel(colSel === idx(t) ? null : idx(t))}
                      accessibilityLabel={`${MESES[t.mes]}, ${fmt0(t.total, moneda)}${on ? ', seleccionado' : ''}`}
                    >
                      {[[t.fijos, C_FIJO], [t.cuotas, C_CUOTA], [t.variables, C_VAR]].filter(([v]) => v > 0).map(([v, c], i, arr) => (
                        <View key={c} style={{ height: Math.max(2, h(v)), backgroundColor: c, ...(i === arr.length - 1 && { borderTopLeftRadius: 4, borderTopRightRadius: 4 }) }} />
                      ))}
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {data.trend.map(t => (
                  <Text key={idx(t)} style={[s.mini, { flex: 1, textAlign: 'center' }, sel.has(idx(t)) && { color: text, fontFamily: fonts.bold }]}>{ABR[t.mes]}</Text>
                ))}
              </View>
            </View>
          </View>
          <View style={s.legendBox}>
            {[['Fijos', C_FIJO, data.porCat.fijos], ['Cuotas', C_CUOTA, data.porCat.cuotas], ['Variables', C_VAR, data.porCat.variables]].map(([l, c, v]) => (
              <View key={l} style={{ flex: 1, gap: 2 }}>
                <View style={s.legendLbl}><View style={[s.sq, { backgroundColor: c }]} /><Text style={s.mini}>{l}</Text></View>
                <Text style={{ fontSize: 13, fontFamily: fonts.bold, color: text }} numberOfLines={1} adjustsFontSizeToFit>{fmt0(v, moneda)}</Text>
              </View>
            ))}
          </View>
          <Text style={s.mini}>Línea: promedio de meses completos. Tocá una columna para filtrar el reporte.</Text>
        </View>

        {/* Por etiqueta */}
        {etiqRows.length > 0 && (
          <View style={[s.section, { paddingBottom: 4, gap: 4 }]}>
            <Text style={[s.h2, { marginBottom: 4 }]}>Por etiqueta</Text>
            <EtiquetaRanking rows={etiqRows} total={data.total} moneda={moneda} dark={dark} onPressRow={e => e !== '__otras' && toggleEtiqueta(e)} />
          </View>
        )}

        {/* Cómo pagaste */}
        {!vacio && (
          <View style={s.section}>
            <Text style={s.h2}>Cómo pagaste</Text>
            <View
              style={s.stack}
              accessible
              accessibilityRole="image"
              accessibilityLabel={PAGOS.filter(p => data.pagos[p]).map(p => `${p} ${Math.round((data.pagos[p] / data.total) * 100)} por ciento`).join(', ')}
            >
              {PAGOS.filter(p => data.pagos[p]).map(p => <View key={p} style={{ flex: data.pagos[p], backgroundColor: PAGO_COLORS[p] }} />)}
            </View>
            <View style={s.grid2}>
              {PAGOS.filter(p => data.pagos[p]).map(p => (
                <View key={p} style={{ width: '47%', gap: 2 }}>
                  <View style={s.legendLbl}><View style={[s.sq, { backgroundColor: PAGO_COLORS[p] }]} /><Text style={s.mini}>{p} · {Math.round((data.pagos[p] / data.total) * 100)}%</Text></View>
                  <Text style={{ fontSize: 15, fontFamily: fonts.bold, color: text }}>{fmt0(data.pagos[p], moneda)}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Ya comprometido */}
        <View style={s.section}>
          <View style={{ gap: 2 }}>
            <Text style={s.h2}>Ya comprometido</Text>
            <Text style={s.mini}>Cuotas y fijos de los próximos meses</Text>
          </View>
          {data.comprometido.map(c => (
            <View key={idx(c)} style={s.compRow}>
              <Text style={[s.mini, { width: 36, fontSize: 13 }]}>{ABR[c.mes]}</Text>
              <View style={[s.track10, { backgroundColor: dark ? colors.border.dark : colors.border.light }]}>
                <View style={{ width: `${Math.round((c.total / maxComp) * 100)}%`, height: 10, borderRadius: 9999, backgroundColor: C_CUOTA }} />
              </View>
              <Text style={{ width: 84, textAlign: 'right', fontSize: 13, fontFamily: fonts.bold, color: text }}>{fmt0(c.total, moneda)}</Text>
            </View>
          ))}
        </View>

        {/* Mayores gastos */}
        {data.top.length > 0 && (
          <View style={[s.section, { gap: 0, paddingBottom: 12 }]}>
            <Text style={[s.h2, { marginBottom: 4 }]}>Mayores gastos</Text>
            {data.top.slice(0, 5).map(({ g, c }, i, arr) => (
              <View key={g.id ?? i} style={[s.topRow, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: dark ? colors.border.dark : colors.border.light }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontFamily: fonts.semibold, color: text }} numberOfLines={1}>{g.objeto}</Text>
                  <Text style={s.mini} numberOfLines={1}>{subtitulo(g)}</Text>
                </View>
                <Text style={{ fontSize: 15, fontFamily: fonts.bold, color: text }}>{fmt0(c, moneda)}</Text>
              </View>
            ))}
            <TouchableOpacity style={s.verTodos} onPress={() => navigation.navigate('Tabs', { screen: 'Gastos' })} accessibilityRole="button">
              <Text style={{ fontSize: 15, fontFamily: fonts.bold, color: LINK }}>Ver los {data.nGastos} gastos</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Compartidos y viajes */}
        {(data.compartido > 0 || data.teDeben > 0 || data.viajes.length > 0) && (
          <View style={[s.section, { paddingBottom: 4 }]}>
            <Text style={s.h2}>Compartidos y viajes</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={[s.kpi, { flex: 1 }]}><Text style={s.mini}>Total compartido</Text><Text style={[s.kpiNum16, { color: text }]} numberOfLines={1} adjustsFontSizeToFit>{fmt0(data.compartido, moneda)}</Text></View>
              <View style={[s.kpi, { flex: 1 }]}><Text style={s.mini}>Te deben</Text><Text style={[s.kpiNum16, { color: C_VAR }]} numberOfLines={1} adjustsFontSizeToFit>{fmt0(data.teDeben, moneda)}</Text></View>
            </View>
            {data.viajes.map(v => (
              <View key={v.nombre} style={{ minHeight: 52, paddingVertical: 8, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 15, fontFamily: fonts.semibold, color: text }} numberOfLines={1}>Viaje · {v.nombre}</Text>
                  <Text style={{ fontSize: 15, fontFamily: fonts.regular, color: text }}>{fmt0(v.c, moneda)}</Text>
                </View>
                <View style={[s.track6, { backgroundColor: dark ? colors.border.dark : colors.border.light }]}>
                  <View style={{ width: `${Math.round((v.c / maxViaje) * 100)}%`, height: 6, borderRadius: 9999, backgroundColor: colors.primary }} />
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <FiltrosSheet
        visible={sheet === 'filtros'}
        onClose={() => setSheet(null)}
        dark={dark}
        s={s}
        etiquetas={[...new Set([...(mydata.etiquetas || []).map(e => e.nombre), ...gastos.map(g => g.etiqueta).filter(Boolean)])]}
        value={filtros}
        onApply={(f) => { setFiltros(f); setSheet(null); }}
      />
      <RangoSheet
        visible={sheet === 'rango'}
        onClose={() => setSheet(null)}
        dark={dark}
        s={s}
        value={rango}
        max={hoyM}
        onApply={(r) => { setRango(r); setPeriodo('rango'); setSheet(null); }}
      />
    </SafeAreaView>
  );
}

function Circle({ s, icon, label, onPress, color, size }) {
  return (
    <TouchableOpacity style={s.circle} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={size} color={color} />
    </TouchableOpacity>
  );
}

function Kpi({ s, text, label, value }) {
  return (
    <View style={[s.kpi, { flex: 1 }]}>
      <Text style={s.mini}>{label}</Text>
      <Text style={[s.kpiNum, { color: text }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

function Sheet({ visible, onClose, title, s, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: spacing.lg + insets.bottom }]}>
        <View style={s.grab} />
        <Text style={s.h2}>{title}</Text>
        {children}
      </View>
    </Modal>
  );
}

function FiltrosSheet({ visible, onClose, dark, s, etiquetas, value, onApply }) {
  const LINK = dark ? colors.primary : colors.text.light;
  const [draft, setDraft] = useState(value);
  React.useEffect(() => { if (visible) setDraft(value); }, [visible]);
  const text = dark ? colors.text.dark : colors.text.light;
  const tog = (k, v) => setDraft(d => ({ ...d, [k]: d[k].includes(v) ? d[k].filter(x => x !== v) : [...d[k], v] }));
  const Chip = ({ k, v }) => {
    const on = draft[k].includes(v);
    return (
      <TouchableOpacity style={[s.pill, on ? s.pillOn : s.pillOff]} onPress={() => tog(k, v)} accessibilityRole="button" accessibilityState={{ selected: on }}>
        <Text style={[s.pillTxt, { color: on ? colors.onPrimary : text, fontFamily: on ? fonts.bold : fonts.semibold }]}>{v}</Text>
      </TouchableOpacity>
    );
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Filtros" s={s}>
      <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12 }}>
        <Text style={s.eyebrow}>Etiqueta</Text>
        <View style={s.wrap}>{[...etiquetas, 'Sin etiqueta'].map(e => <Chip key={e} k="etiquetas" v={e} />)}</View>
        <Text style={s.eyebrow}>Cómo pagaste</Text>
        <View style={s.wrap}>{PAGOS.map(p => <Chip key={p} k="pagos" v={p} />)}</View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <TouchableOpacity style={[s.btn, s.btnGhost, { flex: 1 }]} onPress={() => setDraft({ etiquetas: [], pagos: [] })}><Text style={[s.btnTxt, { color: LINK }]}>Limpiar</Text></TouchableOpacity>
        <TouchableOpacity style={[s.btn, { flex: 1, backgroundColor: BRAND }]} onPress={() => onApply(draft)}><Text style={[s.btnTxt, { color: colors.onPrimary }]}>Aplicar</Text></TouchableOpacity>
      </View>
    </Sheet>
  );
}

function RangoSheet({ visible, onClose, dark, s, value, max, onApply }) {
  const LINK = dark ? colors.primary : colors.text.light;
  const [r, setR] = useState(value);
  React.useEffect(() => { if (visible) setR(value); }, [visible]);
  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const step = (k, d) => setR(p => {
    const n = fromIdx(idx(p[k]) + d);
    if (idx(n) > idx(max)) return p;
    const next = { ...p, [k]: n };
    if (idx(next.desde) > idx(next.hasta)) next[k === 'desde' ? 'hasta' : 'desde'] = n;
    return next;
  });
  const Row = ({ k, label }) => (
    <View style={s.rangoRow}>
      <Text style={[s.eyebrow, { width: 64 }]}>{label}</Text>
      <TouchableOpacity style={s.navBtn} onPress={() => step(k, -1)} accessibilityLabel={`${label}, mes anterior`}><Ionicons name="chevron-back" size={20} color={text2} /></TouchableOpacity>
      <Text style={[s.monthTxt, { color: text, minWidth: 100 }]}>{ABR[r[k].mes]} {r[k].anio}</Text>
      <TouchableOpacity style={s.navBtn} onPress={() => step(k, 1)} accessibilityLabel={`${label}, mes siguiente`}><Ionicons name="chevron-forward" size={20} color={text2} /></TouchableOpacity>
    </View>
  );
  return (
    <Sheet visible={visible} onClose={onClose} title="Rango de meses" s={s}>
      <Row k="desde" label="Desde" />
      <Row k="hasta" label="Hasta" />
      <TouchableOpacity style={[s.btn, { backgroundColor: BRAND, marginTop: 8 }]} onPress={() => onApply(r)}><Text style={[s.btnTxt, { color: colors.onPrimary }]}>Aplicar</Text></TouchableOpacity>
    </Sheet>
  );
}

const styles = (dark) => {
  const LINK = dark ? colors.primary : colors.text.light;
  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const surf = dark ? colors.surface.dark : colors.surface.light;
  const surf2 = dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light;
  const border = dark ? colors.border.dark : colors.border.light;
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
    scroll: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { flex: 1, fontSize: 22, fontFamily: fonts.bold, color: text },
    circle: { width: 44, height: 44, borderRadius: 9999, borderWidth: 1, borderColor: border, backgroundColor: surf, alignItems: 'center', justifyContent: 'center' },
    chipRow: { gap: spacing.sm, alignItems: 'center' },
    pill: { height: 44, paddingHorizontal: 14, borderRadius: 9999, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
    pillOn: { backgroundColor: BRAND },
    pillOff: { backgroundColor: surf, borderWidth: 1, borderColor: border },
    pillSoft: { backgroundColor: surf2, paddingHorizontal: 12, gap: 8 },
    filtroBtn: { borderWidth: 1, borderColor: accentText(dark) },
    pillTxt: { fontSize: 13 },
    dot8: { width: 8, height: 8, borderRadius: 9999 },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    monthNav: { flexDirection: 'row', alignItems: 'center' },
    navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    monthTxt: { fontSize: 15, fontFamily: fonts.bold, minWidth: 84, textAlign: 'center' },
    seg: { flexDirection: 'row', backgroundColor: surf, borderWidth: 1, borderColor: border, borderRadius: 9999, padding: 2 },
    segBtn: { minWidth: 52, height: 40, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
    segTxt: { fontSize: 12, fontFamily: fonts.bold },
    heroCard: { backgroundColor: surf, borderWidth: 1, borderColor: border, borderRadius: radius.xl, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 8, gap: 6 },
    eyebrow: { fontSize: 12, fontFamily: fonts.semibold, color: text2, letterSpacing: 0.7, textTransform: 'uppercase' },
    heroNum: { fontSize: 40, lineHeight: 44, fontFamily: fonts.display },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    badge: { borderRadius: 9999, paddingVertical: 4, paddingHorizontal: 10 },
    badgeTxt: { fontSize: 12, fontFamily: fonts.bold },
    mini: { fontSize: 12, fontFamily: fonts.regular, color: text2 },
    otraRow: { marginTop: 6, minHeight: 44, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    grid3: { flexDirection: 'row', gap: 8 },
    kpi: { backgroundColor: surf2, borderRadius: radius.md, padding: 10, gap: 4 },
    kpiNum: { fontSize: 14, fontFamily: fonts.display },
    kpiNum16: { fontSize: 16, fontFamily: fonts.display },
    section: { backgroundColor: surf, borderWidth: 1, borderColor: border, borderRadius: radius.lg, padding: spacing.md, gap: 12 },
    h2: { fontSize: 18, fontFamily: fonts.semibold, color: text },
    chart: { height: CHART_H, flexDirection: 'row', alignItems: 'flex-end', gap: 10, borderBottomWidth: 1 },
    col: { flex: 1, justifyContent: 'flex-start', flexDirection: 'column-reverse', gap: 2 },
    legendBox: { backgroundColor: surf2, borderRadius: radius.md, padding: 12, flexDirection: 'row', gap: 8 },
    legendLbl: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    sq: { width: 10, height: 10, borderRadius: 3 },
    stack: { height: 20, flexDirection: 'row', gap: 2, borderRadius: 9999, overflow: 'hidden' },
    grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
    compRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    track10: { flex: 1, height: 10, borderRadius: 9999 },
    track6: { height: 6, borderRadius: 9999 },
    topRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
    verTodos: { marginTop: 8, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: accentText(dark), alignItems: 'center', justifyContent: 'center' },
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
    sheet: { backgroundColor: surf, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.md, paddingBottom: spacing.lg, gap: 12 },
    grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: border },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    btn: { minHeight: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    btnGhost: { borderWidth: 1, borderColor: accentText(dark) },
    btnTxt: { fontSize: 15, fontFamily: fonts.bold },
    rangoRow: { flexDirection: 'row', alignItems: 'center' },
  });
};
