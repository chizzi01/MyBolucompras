# Rediseño UX: Deudas y Viajes (mobile)

Artefacto visual: `2026-11-29-deudas-viajes-ux-redesign.mockup.html` (abrir en navegador; toggle claro/oscuro).
Archivos hoy: `src/screens/DeudoresScreen.jsx`, `src/components/DeudaCard.jsx`, `src/screens/ViajesScreen.jsx`, `src/components/viajes/ViajeCard.jsx`, `src/screens/ViajeDetailScreen.jsx`, `src/components/viajes/ViajeBalanceTab.jsx`, `ViajeGastosTab.jsx`.

## 1. Diagnóstico

### Deudas
| # | Problema | Evidencia |
|---|----------|-----------|
| D1 | Semántica de color invertida: "a cobrar" (plata a favor) es ámbar/warning, igual que el tab y el badge. Verde = pagada. El usuario no distingue "me deben" de "pendiente". | `DeudoresScreen` `totalCard`, `accentColor`, `tabBtnActiveDeudores` |
| D2 | Número total chico (20px) dentro de una caja amarilla. No es el héroe de la pantalla. Multi-moneda apila líneas sin jerarquía. | `totalAmount` |
| D3 | Dos niveles de card (grupo persona + DeudaCard) repiten nombre, avatar y monto. Cada deuda hija vuelve a mostrar nombre de persona. | `PersonaGroupCard` + `DeudaCard` |
| D4 | Card hija sobrecargada: descripción, nombre, badge tipo, badge Fija, ícono medio, badge compartido, badge pagada, recordatorio, y a la derecha monto, tachado, cuota, $/mes, fecha, cobrado. 10+ datos en 2 columnas apretadas. | `DeudaCard` |
| D5 | Monto inconsistente: header del grupo muestra cuota del mes, la card hija muestra `deuda.monto` total. Mismo dato, dos números distintos, sin rótulo. | `montoDisplay` vs `montoFormatted` |
| D6 | Acciones solo por swipe, anidado (swipe de grupo + swipe de card). No se descubre. "Pagar todo" y "Pagada/Recordar/Eliminar" escondidos. | `PanResponder` x2 |
| D7 | Banner de compensación en texto de 11px con fórmula (`te deben X − debés Y`), duplicado en grupo y en card. | `bannerText`, `CompensacionBanner` |
| D8 | Contenido atenuado al 40% (compra en cuotas que entra el mes próximo) sin explicación visible, solo un reloj de 11px. | `contentDimmed` |
| D9 | Fecha cruda (`deuda.fechaDeuda` ISO). Colores hardcodeados slate (`#1e293b`, `#F1F5F9`, `#0F172A`) que rompen el tema "Modo Previa". | estilos |
| D10 | Tab Pagadas sin total ni agrupación por fecha. Búsqueda siempre visible ocupa 40px aun con 3 deudas. | |

### Viajes
| # | Problema | Evidencia |
|---|----------|-----------|
| V1 | `ViajeCard` no muestra plata. Un viaje de gastos compartidos no dice cuánto se gastó ni cuánto debo/me deben. | `ViajeCard` |
| V2 | Estilos slate hardcodeados (`#1E293B`, `#334155`). Cerrados con `opacity 0.7` bajan contraste de todo el texto. | `ViajeCard` |
| V3 | Lista usa `FlatList data={[]}` + header como hack; sin skeleton; archivado abre un modal y activo abre pantalla (comportamiento distinto sin pista). | `ViajesScreen` |
| V4 | Header del detalle ocupa ~330px antes del contenido: back, ícono home, menú, emoji, título 30px, badge 9px, fechas, avatares, 2 stat cards, tabs. En pantalla chica el contenido útil queda en 40%. Header no colapsa al scrollear. | `ViajeDetailScreen` |
| V5 | Stats sin moneda clara (`$`), label 12px mayúsculas, sub 10px a 50% opacidad (ilegible sobre foto). | `statLabel`, `statSub` |
| V6 | Botón home dentro del viaje es ambiguo; dos formas de salir (back "Mis Viajes" + home). | `headerActions` |
| V7 | Tab Notas usa ícono checkmark (es checklist + notas). 4 tabs con texto autoajustado a 0.7. | `TABS` |
| V8 | Balance: lo accionable (transferencias pendientes) está debajo de "Cuánto puso cada uno". Orden inverso a la importancia. | `ViajeBalanceTab` |
| V9 | Balance: leyenda de barra `$0 … $max` es ruido. Neto `+$ / -$` sin palabra ("le deben"/"debe"). Flecha con "debe" abajo se lee torpe. Tamaños 9-13px. | `barLegend`, `transDebeText` |
| V10 | Mi situación (cuánto debo yo en este viaje) no aparece de forma directa; hay que deducirla de la lista. | |

## 2. Principios

1. **Semántica de color única, en toda la app**: verde `colors.accent` = a mi favor / cobrado; rojo `colors.error` = debo; ámbar `colors.warning` = atención (vence, recordatorio, pendiente de cuota). Indigo `colors.primary` = acciones/selección.
2. **Un héroe numérico por pantalla**, en `fonts.display` (Archivo Black), 32-36px. El resto de montos en `fonts.bold`/`extrabold` 16-18px. Nunca montos < 12px.
3. **Una persona = una fila expandible**; el detalle aparece al expandir. No repetir nombre/avatar.
4. **Acciones visibles**: botón primario en la fila; swipe queda como atajo, no como único camino.
5. **Tokens del tema**, cero hex slate. Agregar a `theme.js`: `colors.positive`, `colors.negative` (alias de accent/error) y `colors.surfaceRaised` si hace falta.
6. **Etiquetar cada número**: "Cuota del mes", "Total", "Te debe", "Debés".

## 3. Deudas — diseño propuesto

### 3.1 Estructura de pantalla
```
Deudas                     [+]  (avatar)
┌──────────────────────────────────────┐
│ NETO DEL MES                         │
│ + $ 184.500,00                       │  display 34px, verde si >0, rojo si <0
│ Te deben $ 242.000  ·  Debés $ 57.500│  2 chips (verde / rojo), 13px
│ (si hay otra moneda: USD 120 ▸ chip) │
└──────────────────────────────────────┘
[ Me deben 4 ] [ Debo 2 ] [ Pagadas ]     segmented, activo = indigo, contador por tab
🔍 (ícono en header → abre buscador, no fijo)
── Marcos Ruiz ─────────  $ 90.000 ▾
   Te debe · 3 deudas · Pagar todo (botón)
   ├ Cena viernes          $ 30.000   [Pagada ✓]
   │  Crédito · cuota 2/6 · vence 12 dic
   ├ Netflix (fija)        $ 4.500    [Pagada ✓]
...
```

### 3.2 Cambios concretos
- **Hero neto** (D1, D2): reemplaza `totalCard`. Muestra neto = deben − debo por moneda y dos chips. El tab activo ya no cambia el color de la tarjeta; el color lo da el signo del monto. Multi-moneda: moneda principal grande, resto como chips scrolleables.
- **Tabs** (D1): "Me deben / Debo / Pagadas" (lenguaje de usuario, no "Deudores"). Todos activos en `colors.primary`; contador numérico al lado. Fin de tres colores de tab.
- **Fila de persona** (D3, D5): avatar + nombre + "Te debe" / "Le debés" (texto, no solo color) + monto de la cuota del mes en 18px extrabold con color semántico. Subtítulo: `3 deudas · próxima: 12 dic`. Chevron.
- **Banner de compensación** (D7): una sola vez, en la fila de persona, como chip tocable: `⇄ Neto $ 32.500 a favor`. Tap → bottom sheet con el desglose (`Te debe 90.000 / Le debés 57.500 / Neto 32.500`). Se elimina el banner de la card hija.
- **Card hija compacta** (D4, D5): 2 líneas.
  - Línea 1: descripción (izq) + monto de la cuota del mes (der, bold).
  - Línea 2: `Crédito · cuota 2/6 · de $ 180.000` (izq, caption) + estado (der): `Pendiente` ámbar / `Pagada` verde / `Entra en enero` gris.
  - Badges tipo/medio/fija/compartido → un solo texto separado por `·`; compartido = ícono `people` 12px junto al nombre. Medio = ícono 16px opcional al inicio.
  - Sin avatar (ya está en la fila de persona).
- **Acción visible** (D6): botón `Marcar pagada` (outline verde, 36px alto) al pie de cada fila pendiente; `Recordar` (ícono campana) si aplica; `⋯` abre action sheet con Editar / Eliminar. En la cabecera de persona: botón `Pagar todo`. Swipe sobrevive solo en la card hija como atajo (se quita el swipe del grupo; elimina un `PanResponder`).
- **Estado "no entra este mes"** (D8): reemplazar opacity .4 por texto `Empieza en enero` (ámbar-gris) + monto en `textSecondary`. Mantener legibilidad.
- **Fechas** (D9): `formatFechaCorta` → `12 dic`; con año si ≠ actual. Pagadas: `Cobrado el 3 nov`.
- **Pagadas** (D10): total cobrado/pagado del mes en el hero; lista agrupada por mes (`Noviembre 2026`).
- **Búsqueda** (D10): ícono lupa en la barra de título; se expande a input. Visible solo si hay ≥ 6 personas o al tocar.
- **Vacío**: ilustración + CTA según tab ("Nadie te debe nada 🎉", "Agregar deuda").

### 3.3 Tokens/estilos
Mover `groupStyles`/`styles` hex slate a tokens de `theme.js`. Fuentes: hero `fonts.display`; montos `fonts.extrabold`; texto `fonts.medium`/`regular`; captions mínimo 12px.

## 4. Viajes — diseño propuesto

### 4.1 Lista de viajes
```
Viajes                 [+ Nuevo] (avatar)
┌──────────────────────────────────┐
│ [foto/gradiente]            ● Activo │  card activa grande (alto 150)
│ ✈️ Bariloche                      │
│ 12–19 dic · 5 personas  🧑🧑🧑+2    │
│ ─────────────────────────────── │
│ Gastado           Tu balance      │
│ $ 842.000         + $ 64.000 ▲    │  verde = te deben / rojo = debés
└──────────────────────────────────┘
Archivados
 🏖️ Mar del Plata  · feb 2026   $ 310.000 total   ›   (fila compacta, sin opacity)
```
- **V1**: card muestra `Gastado` y `Tu balance` (palabra + color + signo). Dato ya disponible en `useViajes` (agregar `_total` y `_miNeto` en la query/servicio; ver Apéndice).
- **V2**: tokens de tema; archivados sin `opacity`, solo badge `Archivado` gris y fila compacta.
- **V3**: reemplazar hack `FlatList data={[]}` por `SectionList` (Activos/Archivados), skeleton ya existente (`ViajesSkeleton` en web; crear equivalente RN). Archivado abre la misma pantalla de detalle en modo lectura (el modal resumen pasa a ser el tab Balance). Un solo comportamiento.
- Chips `💸 N gastos`, `✅ x/y` se mueven a una línea de texto secundaria; emojis decorativos se sustituyen por íconos Ionicons de 14px.
- Título sin emoji ("Viajes"); el ✈️ vive en el vacío.

### 4.2 Detalle de viaje
- **Header colapsable** (V4): estado expandido = foto + título + fechas + avatares (~170px). Al scrollear >40px colapsa a barra de 56px: `‹  ✈️ Bariloche   ⋯`. Con `Animated`/Reanimated `interpolate` sobre `scrollY` (componentes de tab reciben `onScroll`). Tabs quedan pegados (sticky) debajo.
- **Stats** (V5): se sacan del header; pasan a ser la primera franja del tab activo (Gastos): `Total $ 842.000` (display 28px) y `Por persona $ 168.400` + `Tu parte $ X`. Texto ≥ 12px, opacidad ≥ 0.85, símbolo de moneda del viaje.
- **Navegación** (V6): quitar botón home. Solo back (`‹ Viajes`) y `⋯`. Tabs: **Gastos · Balance · Checklist · Calendario** (V7; "Notas" → "Checklist" si el contenido es checklist, ícono `checkbox-outline`). Iconos arriba del texto, 12px, sin `adjustsFontSizeToFit`.
- **Tab Balance reordenado** (V8, V9, V10):
  1. **Tarjeta "Tu situación"**: `Debés $ 24.000 a Lucía` o `Te deben $ 64.000` en grande, color semántico. Botón primario `Registrar pago`.
  2. **Para saldar**: lista de transferencias `Ana → Lucía  $ 24.000  [Registrar pago]`. Flecha sola, sin la palabra "debe". Nombre abreviado con `numberOfLines=1` y ancho flexible.
  3. **Quién puso cuánto**: barra proporcional sin leyenda `$0/$max`; texto `Pagó $ 210.000 · le deben $ 42.000`.
  4. **Pagos registrados**: colapsado por defecto (`Ver 3 pagos ▾`).
  5. Estado saldado: tarjeta verde `Todo saldado ✓`.
- **Gastos**: agrupar por día con subtotal (`Sáb 14 dic · $ 85.000`), cada gasto con avatar de quien pagó y monto a la derecha. Filtro por persona como chips horizontales.

## 5. Accesibilidad y consistencia
- Contraste ≥ 4.5:1 en texto sobre foto: gradiente inferior más fuerte (`rgba(0,0,0,0.75)`), no opacidad de texto.
- Targets táctiles ≥ 44px (botón `Marcar pagada` 36px alto + `hitSlop` 4).
- Color nunca es el único canal: siempre palabra (`Te debe`, `Debés`, `Pagada`).
- `accessibilityLabel` en montos: "Te deben 90 mil pesos".
- Dark/light: ambos probados con tokens de `theme.js`.

## 6. Plan por fases (para implementar)
1. **Tokens + helpers**: `colors.positive/negative`, `formatFechaCorta`, componente `MontoText` (símbolo + display/bold + color por signo). Reusado en las 4 pantallas.
2. **Deudas**: hero neto, tabs, fila de persona, card compacta, bottom sheet de compensación, botones visibles, quitar swipe de grupo.
3. **Viajes lista**: card con total/balance, SectionList, archivados unificados.
4. **Detalle**: header colapsable, stats al tab, tabs renombrados, quitar home.
5. **Balance**: reorden + "Tu situación".
6. QA con skill `break-ui`: nombres largos, 0 deudas, multi-moneda, 10 participantes, deudas en cuotas del mes siguiente.

## 7. Apéndice: datos nuevos
- `useViajes`: agregar `_total` (suma gastos) y `_miNeto` (de `viajeGastosService.calcularBalance`) por viaje. Evitar N queries: calcular en el mismo select ya usado para `_gastoCount`.
- Deudas: sin cambios de datos; `montoMensualDeuda`, `totalesDeudas` ya cubren hero y fila. Agregar neto = suma `deben` − suma `debo` por moneda.

## 8. Fuera de alcance
Cambios de lógica de dinero/compensación, esquema DB, notificaciones, modo viaje.
