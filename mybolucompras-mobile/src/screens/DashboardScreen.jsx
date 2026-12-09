import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGastos } from '../hooks/queries/useGastos';
import { useConfiguracion } from '../hooks/queries/useConfiguracion';
import { useDeudas } from '../hooks/queries/useDeudas';
import { useNotificacionesPendientes } from '../hooks/queries/useNotificacionesPendientes';
import { useCotizacionDolar } from '../hooks/queries/useCotizacionDolar';
import { useTheme } from '../context/ThemeContext';
import { getCuotasRestantes, montoMensualDeuda, round2 } from '../utils/cuotas';
import { getGastosMes, getCostoMes, calcularTotalesPorMoneda, formatAmountShort, getRangoMeses } from '../utils/proyeccion';
import { aUI } from '../hooks/useTarjetasUI';
import { urgenciaVenc } from '../utils/cicloTarjeta';
import { cicloConEstado, useVencEstados } from '../utils/vencimientoEstado';
import { getCurrencySymbol } from '../utils/formatters';
import { colors, spacing, radius, typography, fonts, TAB_BAR_CLEARANCE, accentText } from '../constants/theme';
import ProfileAvatarButton from '../components/nav/ProfileAvatarButton';
import GastoCreditCard from '../components/GastoCreditCard';
import GastoProyectadoCard from '../components/GastoProyectadoCard';
import EtiquetaRanking, { rankEtiquetas, fmt0 } from '../components/EtiquetaRanking';
import { gastoEtiquetaArs } from '../utils/presupuestos';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const MESES_ABR = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

import { notificationService } from '../services/notificationService';
import NotificationsModal from './NotificationsModal';
import ProyeccionModal from '../components/ProyeccionModal';

export default function DashboardScreen({ navigation }) {
  const { gastos } = useGastos();
  const { mydata } = useConfiguracion();
  useVencEstados();
  const { deudas } = useDeudas();
  const { dark } = useTheme();
  const s = styles(dark);
  const { pendientes } = useNotificacionesPendientes();
  const { cotizacion: cotizacionDolar } = useCotizacionDolar();

  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  React.useEffect(() => {
    notificationService.getUnreadCount()
      .then(setUnreadCount)
      .catch(() => {});
  }, []);

  const notifBadgeCount = unreadCount + pendientes.length;

  // B1: referencia estable durante el día (antes un Date nuevo por render invalidaba memos).
  const diaKey = new Date().toDateString();
  const hoy = useMemo(() => new Date(), [diaKey]);
  const [mesSel, setMesSel] = useState({ mes: hoy.getMonth(), anio: hoy.getFullYear() });

  const isHoy = mesSel.mes === hoy.getMonth() && mesSel.anio === hoy.getFullYear();

  const mesSelIndex = mesSel.anio * 12 + mesSel.mes;
  const hoyIndex = hoy.getFullYear() * 12 + hoy.getMonth();
  const esMesFuturo = mesSelIndex > hoyIndex;
  const esMesLimite = mesSelIndex >= hoyIndex + 6;
  const [showProyeccionModal, setShowProyeccionModal] = useState(false);
  const [etiqSel, setEtiqSel] = useState(null);

  const prevMes = () => setMesSel(p =>
    p.mes === 0 ? { mes: 11, anio: p.anio - 1 } : { mes: p.mes - 1, anio: p.anio }
  );
  const nextMes = () => {
    if (!esMesLimite) setMesSel(p =>
      p.mes === 11 ? { mes: 0, anio: p.anio + 1 } : { mes: p.mes + 1, anio: p.anio }
    );
  };

  const stats = useMemo(() => {
    const gastosMes = getGastosMes(gastos, mesSel, mydata);
    const totalesPorMoneda = calcularTotalesPorMoneda(gastosMes, mydata, mesSel);

    const cuotasActivas = gastos.filter(g => {
      if (g.isFijo) return true;
      if (!(Number(g.cuotas) > 1)) return false; // T-05: un pago único no es una cuota activa
      const r = getCuotasRestantes(g, mydata);
      return r === 'N/A' || r > 0;
    }).length;

    const porEtiquetaMon = { ARS: {}, USD: {} };
    gastosMes.forEach(g => {
      const m = g.moneda || 'ARS';
      if (!porEtiquetaMon[m]) return;
      const etiq = g.etiqueta || 'Sin etiqueta';
      porEtiquetaMon[m][etiq] = (porEtiquetaMon[m][etiq] || 0) + getCostoMes(g, mydata, mesSel);
    });

    const cuotasPendientes = gastosMes.filter(
      g => !g.isFijo && g.tipo === 'credito' && Number(g.cuotas) > 1
    ).length;
    const fijosMes = gastosMes.filter(g => g.isFijo).length;

    return { totalesPorMoneda, cuotasActivas, porEtiquetaMon, gastosMes, cuotasPendientes, fijosMes };
  }, [gastos, mydata, mesSel]);

  // Datos de la tarjeta de crédito del hero: total del mes, comparación contra
  // el mes anterior y tendencia de los últimos 6 meses con proyección de cierre.
  const cardData = useMemo(() => {
    if (esMesFuturo) return null;
    const monedaPrincipal = stats.totalesPorMoneda.ARS != null
      ? 'ARS'
      : Object.keys(stats.totalesPorMoneda)[0];
    if (!monedaPrincipal) return null;

    const totalActual = stats.totalesPorMoneda[monedaPrincipal] || 0;

    const mesAnteriorSel = mesSel.mes === 0
      ? { mes: 11, anio: mesSel.anio - 1 }
      : { mes: mesSel.mes - 1, anio: mesSel.anio };
    const gastosMesAnterior = getGastosMes(gastos, mesAnteriorSel, mydata)
      .filter(g => (g.moneda || 'ARS') === monedaPrincipal);

    const dia = hoy.getDate();
    const diasEnMes = new Date(mesSel.anio, mesSel.mes + 1, 0).getDate();

    const totalComparable = isHoy
      ? gastosMesAnterior
        .filter(g => {
          // T-02: fijos y cuotas ya cuentan el mes completo en el actual; sólo el gasto variable se corta por día.
          if (g.isFijo || Number(g.cuotas) > 1) return true;
          const d = parseInt((g.fecha || '').split('/')[0], 10);
          return isNaN(d) || d <= dia;
        })
        .reduce((sum, g) => sum + getCostoMes(g, mydata, mesAnteriorSel), 0)
      : gastosMesAnterior.reduce((sum, g) => sum + getCostoMes(g, mydata, mesAnteriorSel), 0);

    const deltaPct = totalComparable > 0 ? ((totalActual - totalComparable) / totalComparable) * 100 : null;

    const rango6 = getRangoMeses(mesSel, 6);
    const historial = rango6.map((m, idx) => {
      const esActual = idx === rango6.length - 1;
      const total = esActual
        ? totalActual
        : calcularTotalesPorMoneda(getGastosMes(gastos, m, mydata), mydata, m)[monedaPrincipal] || 0;
      return { label: MESES_ABR[m.mes], total, esActual };
    });

    // T-03: el mes en curso está incompleto, no entra en el promedio.
    const previos = historial.filter(h => !h.esActual);
    const promedio = previos.length ? previos.reduce((sum, h) => sum + h.total, 0) / previos.length : 0;

    // Proyección: sólo el gasto variable (débito/efectivo/crédito de un pago)
    // se extrapola por ritmo diario. Los fijos y las cuotas ya representan el
    // mes completo apenas se cargan, así que se suman a valor real — si no,
    // un alquiler cargado el día 3 hace parecer que "el ritmo" es carísimo y
    // la proyección se dispara muy por encima de lo que realmente vas a gastar.
    const esFijoOCuota = (g) => g.isFijo || (g.tipo === 'credito' && Number(g.cuotas) > 1);
    const gastosMesPrincipal = stats.gastosMes.filter(g => (g.moneda || 'ARS') === monedaPrincipal);
    const fijoYCuotas = gastosMesPrincipal
      .filter(esFijoOCuota)
      .reduce((sum, g) => sum + getCostoMes(g, mydata, mesSel), 0);
    const variableHastaHoy = totalActual - fijoYCuotas;

    const proyeccion = isHoy && dia > 0
      ? fijoYCuotas + (variableHastaHoy / dia) * diasEnMes
      : null;

    // Gastos de este mes en otras monedas — no entran en la comparativa/proyección
    // (que son sobre la moneda principal), pero deben sumar al total mostrado.
    const otrasMonedas = Object.entries(stats.totalesPorMoneda)
      .filter(([m]) => m !== monedaPrincipal);

    // Dinero disponible: fondos cargados en Configuración menos lo gastado
    // este mes. Los fondos se guardan como un único monto en ARS, así que
    // sólo tiene sentido cuando la moneda principal del mes es ARS. Los
    // gastos en USD se convierten a ARS con la cotización del dólar blue
    // para que también descuenten del disponible.
    const gastoUSD = stats.totalesPorMoneda.USD || 0;
    // T-04: sin cotización (o con otras monedas sin convertir) no se muestra un disponible engañoso.
    const sinConvertir = (gastoUSD > 0 && !cotizacionDolar)
      || Object.entries(stats.totalesPorMoneda).some(([m, v]) => m !== 'ARS' && m !== 'USD' && v > 0);
    const disponible = monedaPrincipal === 'ARS' && mydata.fondos != null && !sinConvertir
      ? mydata.fondos - totalActual - (gastoUSD * (cotizacionDolar || 0))
      : null;

    return {
      moneda: monedaPrincipal,
      totalActual,
      totalComparable,
      deltaPct,
      dia,
      diasEnMes,
      historial,
      promedio,
      proyeccion,
      otrasMonedas,
      disponible,
      mesAnteriorLabel: MESES[mesAnteriorSel.mes],
    };
  }, [esMesFuturo, stats.totalesPorMoneda, mesSel, gastos, mydata, isHoy, hoy, cotizacionDolar]);

  const statsProxMes = useMemo(() => {
    const proxMesSel = mesSel.mes === 11
      ? { mes: 0, anio: mesSel.anio + 1 }
      : { mes: mesSel.mes + 1, anio: mesSel.anio };
    const gastosProx = getGastosMes(gastos, proxMesSel, mydata);
    return {
      totalesPorMoneda: calcularTotalesPorMoneda(gastosProx, mydata, proxMesSel),
      mesNombre: MESES[proxMesSel.mes],
    };
  }, [gastos, mydata, mesSel]);

  const [monedaEtiq, setMonedaEtiq] = useState('ARS');
  const etiqMap = stats.porEtiquetaMon[monedaEtiq] || {};
  const etiqTotal = Object.values(etiqMap).reduce((a, v) => a + v, 0);
  const etiqRows = rankEtiquetas(etiqMap, n => (mydata.etiquetas || []).find(e => e.nombre === n)?.color);
  // Presupuestos (en ARS): solo en la pestaña ARS, con gasto convertido igual que en la pantalla Presupuestos.
  const budgets = useMemo(() => {
    if (monedaEtiq !== 'ARS') return null;
    const gastado = gastoEtiquetaArs(stats.porEtiquetaMon, cotizacionDolar);
    const out = {};
    Object.entries(mydata.presupuestos || {}).forEach(([k, p]) => {
      if (p?.monto > 0 && p.visible !== false) out[k] = { monto: p.monto, gastado: gastado[k] || 0 };
    });
    return out;
  }, [monedaEtiq, stats.porEtiquetaMon, cotizacionDolar, mydata.presupuestos]);

  // Deudas con amigos: una fila por persona y moneda, neto (+ te debe / − le debés).
  const deudasPersona = useMemo(() => {
    const grupos = {};
    deudas.filter(d => !d.pagado).forEach(d => {
      const moneda = d.moneda || 'ARS';
      const key = (d.compartidoConUserId || String(d.nombre ?? '').toLowerCase().trim()) + '_' + moneda;
      const g = grupos[key] || (grupos[key] = { key, nombre: d.nombre || '—', moneda, neto: 0, count: 0 });
      g.neto = round2(g.neto + (d.esAcreedor ? 1 : -1) * montoMensualDeuda(d, mydata));
      g.count += 1;
    });
    return Object.values(grupos).filter(g => g.neto !== 0).sort((a, b) => Math.abs(b.neto) - Math.abs(a.neto));
  }, [deudas, mydata]);

  const text = dark ? colors.text.dark : colors.text.light;
  const text2 = dark ? colors.textSecondary.dark : colors.textSecondary.light;
  const accent = dark ? colors.primary : colors.text.light;
  const border = dark ? colors.border.dark : colors.border.light;
  const surf = dark ? colors.surface.dark : colors.surface.light;
  const card = { backgroundColor: surf, borderWidth: 1, borderColor: border, borderRadius: radius.lg };
  const prox = statsProxMes.mesNombre;

  return (
    <SafeAreaView style={s.root} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={s.headerRow}>
          <Text style={s.pageTitle}>Dashboard</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              style={[s.circleBtn, { borderColor: border, backgroundColor: surf }]}
              onPress={() => setShowNotifications(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Notificaciones${notifBadgeCount > 0 ? `, ${notifBadgeCount} sin leer` : ''}`}
            >
              <Ionicons
                name={notifBadgeCount > 0 ? 'notifications' : 'notifications-outline'}
                size={20}
                color={notifBadgeCount > 0 ? accent : text2}
              />
              {notifBadgeCount > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{notifBadgeCount > 9 ? '9+' : notifBadgeCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <ProfileAvatarButton size={44} />
          </View>
        </View>

        {/* Navegación de mes */}
        <View style={s.monthNav}>
          <TouchableOpacity onPress={prevMes} style={s.monthNavBtn} accessibilityLabel="Mes anterior">
            <Ionicons name="chevron-back" size={20} color={text2} />
          </TouchableOpacity>
          <Text style={[s.monthLabel, esMesFuturo && { color: '#F97316' }]}>
            {MESES[mesSel.mes]} {mesSel.anio}
          </Text>
          <TouchableOpacity onPress={nextMes} style={s.monthNavBtn} disabled={esMesLimite} accessibilityLabel="Mes siguiente">
            <Ionicons name="chevron-forward" size={20} color={esMesLimite ? 'transparent' : text2} />
          </TouchableOpacity>
        </View>

        {/* Tarjeta del mes */}
        {esMesFuturo ? (
          <GastoProyectadoCard
            dark={dark}
            totales={stats.totalesPorMoneda}
            onPress={() => setShowProyeccionModal(true)}
          />
        ) : cardData ? (
          <View>
            <GastoCreditCard
              dark={dark}
              moneda={cardData.moneda}
              mesAnteriorLabel={cardData.mesAnteriorLabel}
              totalActual={cardData.totalActual}
              totalComparable={cardData.totalComparable}
              deltaPct={cardData.deltaPct}
              isHoy={isHoy}
              dia={cardData.dia}
              diasEnMes={cardData.diasEnMes}
              historial={cardData.historial}
              promedio={cardData.promedio}
              proyeccion={cardData.proyeccion}
              otrasMonedas={cardData.otrasMonedas}
              disponible={cardData.disponible}
            />
          </View>
        ) : (
          <View style={s.totalHero}>
            <Text style={s.totalHeroEmpty}>$ 0,00</Text>
            <Text style={s.totalHeroLabel}>sin gastos este mes</Text>
          </View>
        )}

        {mydata?.tarjetas?.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {mydata.tarjetas
              .map(t => ({ t, ...cicloConEstado(aUI(t)) }))
              // De la que vence más pronto a la más lejana (las pagadas cuentan desde su próximo resumen).
              .sort((a, b) => a.diasOrden - b.diasOrden)
              .map(({ t, ciclo: x, pagada }) => {
              const urg = urgenciaVenc(x.diasAlProximoVenc, pagada);
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[s.reporteBtn, { borderColor: border, backgroundColor: surf, paddingVertical: 8, gap: 8 }]}
                  onPress={() => navigation.navigate('TarjetasCierres', { tarjetaId: t.id })}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.banco}: cierre ${x.diasAlCierre === 0 ? 'hoy' : `en ${x.diasAlCierre} días`}. ${urg.texto}`}
                >
                  <Ionicons name="card-outline" size={16} color={accent} />
                  <Text style={[s.reporteTxt, { color: text, fontSize: 13 }]}>{t.banco} · Cierre {x.diasAlCierre === 0 ? 'hoy' : `en ${x.diasAlCierre}d`}</Text>
                  <View style={{ backgroundColor: urg.bg, borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: urg.fg, fontSize: 11, fontWeight: '800' }}>{urg.texto}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <TouchableOpacity
          style={[s.reporteBtn, { borderColor: border, backgroundColor: surf }]}
          onPress={() => navigation.navigate('Reporte')}
          accessibilityRole="button"
          accessibilityLabel="Ver reporte completo"
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="stats-chart-outline" size={18} color={accent} />
            <Text style={[s.reporteTxt, { color: text }]}>Ver reporte completo</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={text2} />
        </TouchableOpacity>

        {/* Compras detectadas */}
        {pendientes.length > 0 && (
          <View style={[card, s.detectadas]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[s.detTitulo, { color: text }]}>
                {pendientes.length} compra{pendientes.length !== 1 ? 's' : ''} detectada{pendientes.length !== 1 ? 's' : ''}
              </Text>
              <Text style={s.hintTxt}>Confirmalas para sumarlas a tus gastos</Text>
            </View>
            <TouchableOpacity
              style={s.revisarBtn}
              onPress={() => navigation.navigate('PendientesCompras')}
              accessibilityRole="button"
            >
              <Text style={s.revisarTxt}>Revisar</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Tiles */}
        <View style={s.tiles}>
          <View style={[card, s.tile]}>
            <Text style={s.hintTxt}>Gastos del mes</Text>
            <Text style={[s.tileNum, { color: text }]}>{stats.gastosMes.length}</Text>
            <Text style={s.hintTxt}>{stats.cuotasPendientes} en cuotas · {stats.fijosMes} fijos</Text>
          </View>
          {!esMesLimite && (
            <TouchableOpacity style={[card, s.tile]} onPress={nextMes} activeOpacity={0.7} accessibilityRole="button">
              <Text style={s.hintTxt}>{prox}, ya comprometido</Text>
              <Text style={[s.tileNum, { color: dark ? colors.warn.dark : colors.warn.light }]} numberOfLines={1} adjustsFontSizeToFit>{fmt0(statsProxMes.totalesPorMoneda.ARS || 0, 'ARS')}</Text>
              <Text style={s.hintTxt}>Igual que el proyectado</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Por etiqueta */}
        <View style={{ gap: 12 }}>
          <View style={s.sectionHead}>
            <Text style={[s.h2, { color: text }]}>Por etiqueta</Text>
            <View style={[s.seg, { backgroundColor: surf, borderColor: border }]}>
              {['ARS', 'USD'].map(m => (
                <TouchableOpacity
                  key={m}
                  style={[s.segBtn, monedaEtiq === m && { backgroundColor: colors.primary }]}
                  onPress={() => setMonedaEtiq(m)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: monedaEtiq === m }}
                >
                  <Text style={[s.segTxt, { color: monedaEtiq === m ? colors.onPrimary : text2 }]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={[card, { paddingHorizontal: spacing.md, paddingVertical: 4 }]}>
            {etiqRows.length > 0
              ? <EtiquetaRanking rows={etiqRows} total={etiqTotal} moneda={monedaEtiq} dark={dark} budgets={budgets} onPressRow={setEtiqSel} />
              : <Text style={[s.hintTxt, { paddingVertical: 16, textAlign: 'center' }]}>Sin gastos en {monedaEtiq} este mes.</Text>}
          </View>
          <TouchableOpacity
            style={[s.reporteBtn, { borderColor: border, backgroundColor: surf }]}
            onPress={() => navigation.navigate('Presupuestos')}
            accessibilityRole="button"
            accessibilityLabel="Gestionar presupuestos"
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="speedometer-outline" size={18} color={accent} />
              <Text style={[s.reporteTxt, { color: text }]}>Gestionar presupuestos</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={text2} />
          </TouchableOpacity>
        </View>

        {/* Deudas con amigos */}
        {!esMesFuturo && deudasPersona.length > 0 && (
          <View style={{ gap: 12 }}>
            <View style={s.sectionHead}>
              <Text style={[s.h2, { color: text }]}>Deudas con amigos</Text>
              <TouchableOpacity style={s.verTodas} onPress={() => navigation.navigate('Deudores')} accessibilityRole="button">
                <Text style={s.verTodasTxt}>Ver todas</Text>
              </TouchableOpacity>
            </View>
            <View style={[card, { paddingHorizontal: spacing.md, paddingVertical: 4 }]}>
              {deudasPersona.map((d, i) => {
                const teDebe = d.neto > 0;
                return (
                  <View key={d.key} style={[s.deudaRow, i < deudasPersona.length - 1 && { borderBottomWidth: 1, borderBottomColor: border }]}>
                    <View style={[s.avatar, { backgroundColor: dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light }]}>
                      <Text style={s.avatarTxt}>{String(d.nombre).slice(0, 2).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.deudaNombre, { color: text }]} numberOfLines={1}>{d.nombre}</Text>
                      <Text style={s.hintTxt}>{teDebe ? 'Te debe' : 'Le debés'} · {d.count} deuda{d.count !== 1 ? 's' : ''}</Text>
                    </View>
                    <Text style={[s.deudaMonto, { color: teDebe ? '#34D399' : '#FB923C' }]}>
                      {teDebe ? '+' : '−'} {fmt0(Math.abs(d.neto), d.moneda)}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <View style={{ height: spacing.xl }} />
      </ScrollView>

      <NotificationsModal
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
        navigation={navigation}
        onRefresh={() => {
          notificationService.getUnreadCount().then(setUnreadCount);
        }}
      />

      <ProyeccionModal
        visible={showProyeccionModal}
        onClose={() => setShowProyeccionModal(false)}
        gastos={stats.gastosMes}
        mes={mesSel}
        mydata={mydata}
      />

      <ProyeccionModal
        visible={!!etiqSel}
        onClose={() => setEtiqSel(null)}
        titulo={etiqSel === '__otras' ? 'Otras' : etiqSel}
        porEtiqueta={etiqSel === '__otras'}
        gastos={stats.gastosMes.filter(g => {
          const e = g.etiqueta || 'Sin etiqueta';
          return (g.moneda || 'ARS') === monedaEtiq && (etiqSel === '__otras' ? !etiqRows.some(r => r.real && r.label === e) : e === etiqSel);
        })}
        mes={mesSel}
        mydata={mydata}
      />
    </SafeAreaView>
  );
}

function KPICard({ label, value, dark, accent }) {
  const s = StyleSheet.create({
    card: {
      flex: 1,
      height: 92,
      backgroundColor: dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light,
      borderRadius: radius.lg,
      padding: spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    val: { fontSize: 26, fontFamily: fonts.display, color: accent, marginBottom: 4 },
    lbl: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light, textAlign: 'center' },
  });
  return (
    <View style={s.card}>
      <Text style={s.val}>{value}</Text>
      <Text style={s.lbl} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
    </View>
  );
}

function ProxMesKPI({ totales, mesNombre, onPress, dark }) {
  const arsTotal = totales['ARS'];
  const firstEntry = Object.entries(totales)[0];
  const displayText = arsTotal != null
    ? formatAmountShort(arsTotal, 'ARS')
    : firstEntry
      ? formatAmountShort(firstEntry[1], firstEntry[0])
      : '$ 0';

  const s = StyleSheet.create({
    card: {
      flex: 1,
      height: 92,
      backgroundColor: dark ? 'rgba(249,115,22,0.14)' : '#FFF1E6',
      borderRadius: radius.lg,
      padding: spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    val: { fontSize: 13, fontWeight: '700', color: '#F97316', marginBottom: 2, textAlign: 'center' },
    lbl: { fontSize: 10, fontWeight: '500', color: '#F97316', textAlign: 'center', opacity: 0.8 },
  });

  return (
    <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.7}>
      <Text style={s.val} numberOfLines={1} adjustsFontSizeToFit>{displayText}</Text>
      <Text style={s.lbl} numberOfLines={1}>{mesNombre} →</Text>
    </TouchableOpacity>
  );
}

const styles = (dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: dark ? colors.background.dark : colors.background.light },
  notifBtn: {
    padding: 4,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: colors.error,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: dark ? colors.background.dark : colors.background.light,
  },
  badgeText: {
    color: colors.onPrimary,
    fontSize: 9,
    fontWeight: '800',
  },
  scroll: { padding: spacing.md, paddingBottom: spacing.md + TAB_BAR_CLEARANCE },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  pageTitle: { ...typography.h2, color: dark ? colors.text.dark : colors.text.light },
  monthNav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, marginBottom: spacing.sm,
  },
  monthNavBtn: { padding: 4 },
  monthLabel: {
    ...typography.bodyMed,
    color: dark ? colors.text.dark : colors.text.light,
    minWidth: 130,
    textAlign: 'center',
  },
  totalHero: {
    alignItems: 'flex-start',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    marginBottom: spacing.sm,
  },
  totalHeroLabel: {
    ...typography.caption,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
    marginTop: 6,
  },
  totalHeroEmpty: {
    fontSize: 36,
    fontFamily: fonts.display,
    color: dark ? '#245440' : '#DCD3BF',
  },
  circleBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  hintRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  hintTxt: { ...typography.caption, color: dark ? colors.textSecondary.dark : colors.textSecondary.light },
  reporteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 48, paddingHorizontal: spacing.md, borderWidth: 1, borderRadius: radius.lg,
    marginTop: spacing.sm, marginBottom: spacing.md,
  },
  reporteTxt: { fontSize: 15, fontFamily: fonts.semibold },
  detectadas: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, marginBottom: spacing.md },
  detTitulo: { fontSize: 15, fontFamily: fonts.semibold },
  revisarBtn: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  revisarTxt: { color: colors.onPrimary, fontSize: 14, fontFamily: fonts.semibold },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  tile: { flex: 1, padding: spacing.md, gap: 4 },
  tileNum: { fontSize: 24, fontFamily: fonts.display },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h2: { fontSize: 18, fontFamily: fonts.bold },
  seg: { flexDirection: 'row', borderWidth: 1, borderRadius: 9999, padding: 2 },
  segBtn: { minHeight: 32, minWidth: 48, paddingHorizontal: 12, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  segTxt: { fontSize: 13, fontFamily: fonts.semibold },
  verTodas: { minHeight: 44, justifyContent: 'center' },
  verTodasTxt: { ...typography.captionMed, color: accentText(dark) },
  deudaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 13, fontFamily: fonts.bold, color: dark ? colors.text.dark : colors.text.light },
  deudaNombre: { fontSize: 15, fontFamily: fonts.semibold },
  deudaMonto: { fontSize: 15, fontFamily: fonts.bold },
  deudaNetaStrip: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  totalHeroMiDeuda: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.error,
    letterSpacing: -0.5,
  },
  totalHeroMiDeudaLabel: {
    ...typography.caption,
    color: colors.error,
    marginTop: 2,
    opacity: 0.8,
  },
  section: {
    ...typography.captionMed,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  kpiRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  destacado: {
    backgroundColor: dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  destacadoLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  destacadoBadge: {
    width: 34, height: 34, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.warning,
  },
  destacadoObj: { ...typography.bodyMed, color: dark ? colors.text.dark : colors.text.light, flex: 1, marginRight: spacing.sm },
  destacadoVal: { ...typography.bodyBold, color: dark ? colors.text.dark : colors.text.light },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: spacing.sm },
  barLabel: {
    ...typography.caption,
    color: dark ? colors.textSecondary.dark : colors.textSecondary.light,
    width: 90,
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: dark ? '#245440' : '#DCE8DF',
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: { height: 8, backgroundColor: colors.primary, borderRadius: 4 },
  barVal: {
    ...typography.caption,
    color: dark ? colors.text.dark : colors.text.light,
    width: 80,
    textAlign: 'right',
  },
  deudaCard: {
    backgroundColor: dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  miDeudaCard: {
    backgroundColor: dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  deudaCardSaldada: {
    backgroundColor: dark ? colors.surfaceSecondary.dark : colors.surfaceSecondary.light,
    borderRadius: radius.lg,
    padding: spacing.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  deudaBadge: {
    width: 34, height: 34, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  deudaLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  deudaCount: { ...typography.bodyBold, color: colors.warning },
  miDeudaCount: { ...typography.bodyBold, color: colors.error },
  deudaAmounts: { alignItems: 'flex-end', justifyContent: 'center' },
  deudaAmount: { fontSize: 18, fontWeight: '800', color: colors.warning, letterSpacing: -0.5 },
  miDeudaAmount: { fontSize: 18, fontWeight: '800', color: colors.error, letterSpacing: -0.5 },
});
