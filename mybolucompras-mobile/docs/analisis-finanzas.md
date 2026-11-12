# Análisis financiero — MyBolucompras mobile

Alcance: solo lectura. Rutas relativas a `mybolucompras-mobile/src/`. Fecha de referencia: 2026-11-12.
Archivos revisados: `services/deudoresService.js`, `services/gastosService.js`, `utils/cuotas.js`, `utils/proyeccion.js`, `utils/formatters.js`, `hooks/mutations/useDeudaMutations.js`, `screens/DeudoresScreen.jsx`, `screens/DashboardScreen.jsx`, `screens/AgregarScreen.jsx`, `components/DeudaCard.jsx`, `services/notificaciones*`, `supabase/migrations/20261001_primera_cuota.sql`.
No se ejecutó código ni tests: cada caso es de lectura y conviene convertirlo en test antes de arreglar.

Severidad: **A** = dinero/estado incorrecto o datos perdidos; **M** = cifra o estado inconsistente visible; **B** = menor.

## 1. Auditoría de reglas

### 1.1 Deudas: alta, pago, estado "pagada", saldos

**Modelo.** La tabla `deudores` solo tiene `pagado` (bool) y `fecha_pago`. No hay pago parcial, abono ni saldo restante: `grep` de `parcial|monto_pagado|abono|saldo` no encuentra nada de dominio. "Parcialmente compensado" (`components/DeudaCard.jsx:76`) es solo un texto de compensación cruzada, no un pago. Hoy una deuda es todo o nada. Si el Dev debe soportar pago parcial, hace falta columna `monto_pagado` o tabla `pagos_deuda`, y `pagado` debería derivarse (`monto_pagado >= monto`).

| ID | Sev | Dónde | Problema | Caso que lo reproduce |
|---|---|---|---|---|
| D-01 | A | `deudoresService.js:210-214` y `gastosService.js:289-293` | El estado "pagada" se reinicia cada mes solo si la deuda es multi-cuota, compartida y no fija. Las **fijas** (alquiler, suscripción) y las multi-cuota **no compartidas** quedan pagadas para siempre. | Deuda fija compartida de $50.000 marcada pagada en noviembre: en diciembre sigue "pagada" y desaparece de pendientes y de los totales. Una multi-cuota no compartida marcada pagada una vez cierra todas las cuotas restantes. |
| D-02 | A | `deudoresService.js:153-176` y `gastosService.js:252-280` | `Promise.all` de updates de supabase: el cliente devuelve `{error}` y no lanza, así que los errores no se revisan. El update propio (`:122-126`) ya se aplicó antes. Sin transacción ni rollback. | Pagás una deuda compartida sin red estable: la fila propia queda `pagado=true` y la del otro usuario queda pendiente. La app muestra éxito. |
| D-03 | A | `deudoresService.js:141-142,156-162` y `gastosService.js:260,268,276` | Las filas ligadas se buscan por `monto`/`precio` + `fecha`, no por id. Dos deudas del mismo monto y fecha se marcan juntas del lado del otro. | Dos cenas compartidas de $10.000 el mismo día con la misma persona: pagar una marca las dos del otro lado. |
| D-04 | A | `gastosService.js:170-178` | Al editar un gasto compartido se actualiza `precio` en la copia, pero "el monto de las deudas no se toca". Después `monto` ≠ `precio` y los `.eq('monto', precio)` de D-03 dejan de encontrar filas. | Gasto compartido de $1.000, se edita a $1.200. Marcar la deuda pagada no marca el gasto del otro ni el propio ligado, y sin error. |
| D-05 | A | `gastosService.js:196-203` | Al compartir un gasto ya existente (`actualizar` con `sharedWith.userId`) solo se inserta la copia. No se crean las dos deudas que sí crea `crear` (`:106-110`), y el error del insert no se revisa. Cada edición posterior con `sharedWith` inserta otra copia. | Editar un gasto y elegir "compartir": el otro usuario ve un gasto pero no hay deuda. Si guardás dos veces, ve el gasto duplicado. |
| D-06 | M | `deudoresService.js:84-95`, `gastosService.js:106-110` | Inserciones en paralelo sin transacción. Si falla una, la del dueño ya existe. | Falla la deuda del otro usuario: el dueño ve la deuda, el otro no; reintentar duplica la del dueño. |
| D-07 | M | `DeudoresScreen.jsx:70-73` | El total de un grupo "pagado" suma `d.monto` completo, el de pendientes suma `montoMensualDeuda` (cuota). | Deuda de $30.000 en 3 cuotas: pendiente muestra $10.000, al pagarla en "Pagadas" muestra $30.000. |
| D-08 | M | `DashboardScreen.jsx:201-212` vs `DeudoresScreen.jsx:258-276` | El Dashboard resta acreedor − deudor entre personas distintas. Deudores netea por persona y recién después suma. Los dos números no coinciden. | Te deben $1.000 (A) y debés $1.000 (B): Dashboard muestra neto 0, Deudores muestra "te deben $1.000" y "debés $1.000". No se puede compensar con personas distintas. |
| D-09 | M | `DeudaCard.jsx:61-80`, `DeudoresScreen.jsx:297-299` | La compensación cruzada es solo visual. Marcar pagada una sola punta no cancela la otra. | Te deben $5.000 y debés $3.000: pagás el neto $2.000. Hay que marcar las dos como pagadas a mano; si se marca una sola, el neto vuelve a mostrar los $3.000 o $5.000. |
| D-10 | B | `DeudoresScreen.jsx:371-387` | "Pagar todo" lanza N mutaciones. Cada `onMutate` guarda su propio `prev` y el rollback de una puede revertir el estado optimista de las otras. | Falla 1 de 5: las 5 vuelven a pendiente en pantalla aunque 4 sí se guardaron, hasta el refetch. |
| D-11 | B | `DeudoresScreen.jsx:37`, `DeudaCard.jsx:55` | Símbolo propio (`'$'` o el código) en vez de `getCurrencySymbol` (`formatters.js:63`). | USD aparece como `USD 100` en Deudores y `US$ 100` en Gastos. |

### 1.2 Cuotas

| ID | Sev | Dónde | Problema | Caso |
|---|---|---|---|---|
| C-01 | A | `proyeccion.js:51-55` y `AgregarScreen.jsx:136,713-719` | Para gastos fijos, `cuotas` significa "periodo en meses" y **0 = indefinido**. El formulario fuerza `cuotas='1'` al marcar fijo (`:136`) y `handleGuardar` hace `parseInt(...) \|\| 1` (`:222`). El fijo queda con período 1 y solo aparece un mes. El badge dice `∞` (`cuotas.js:139`). | Crear alquiler fijo sin tocar "Periodo en meses": en diciembre ya no figura en Dashboard ni en el total mensual. **Verificar con el usuario si el default pretendido era mes único.** |
| C-02 | M | `cuotas.js:130-136` | `calcularCuotasRestantes` no acota por arriba. Si `fecha` es futura, `diferenciaMeses` es negativo y devuelve más cuotas que el total. Con `cuotas` no numérico devuelve `NaN`. | Débito/otro con fecha del mes que viene y 3 cuotas: devuelve 4. |
| C-03 | M | `proyeccion.js:34-35` | Para meses pasados con crédito multi-cuota, el rango usa el mes de compra e ignora `primeraCuota`/cierre. Para el mes actual y futuros sí los usa. Una cuota se cobra "un mes antes" en el histórico. | Compra el 25/10 con cierre el 20/10 en 3 cuotas: se cobra nov-dic-ene. Con hoy en dic, el Dashboard de octubre y noviembre muestra cuota 1 en octubre y 2 en noviembre. |
| C-04 | M | `cuotas.js:193-196` vs `proyeccion.js:5-8` | `montoMensualDeuda` divide `monto/cuotas` para cualquier tipo. `getCostoMes` divide solo para `credito`. | Transferencia o débito con cuotas=3 y monto $3.000: gasto cuenta $3.000 en el mes de compra; deuda cuenta $1.000 por mes. |
| C-05 | M | `cuotas.js:187-197` y `proyeccion.js:5` | `montoMensualDeuda` ignora `cantidad` para fijas, `getCostoMes` la multiplica. | Fija de $1.000 x3 repeticiones: gasto $3.000, deuda $1.000. |
| C-06 | M | Todos los cálculos de cuota | `precio / cuotas` sin redondeo a centavos. La suma de cuotas mostradas no da el total. | $100 en 3 cuotas: se muestra $33,33 x3 = $99,99. Nadie absorbe el centavo restante. |
| C-07 | B | `gastosService.js:28,51`, `deudoresService.js` | `dividir` hace `precio/2` sin redondear. | $100,01 dividido: 50,005, cada lado ve 50,01 y suma 100,02. |
| C-08 | B | Migración `20261001_primera_cuota.sql:35-37` | Si al insertar no hay tarjeta configurada, `primera_cuota` queda como mes de compra y no se recalcula después (`NEW.primera_cuota IS NULL` solo se cumple en el primer alta). | Cargás compras antes de configurar la tarjeta: quedan con la primera cuota desfasada para siempre. |

SQL y JS coinciden en el cálculo de `primera_cuota` para los casos revisados (`indicePrimeraCuota` vs `calcular_primera_cuota`).

### 1.3 Gastos automáticos por notificación

No hay alta automática: el flujo es notificación → fila en `notificaciones_pendientes` → el usuario confirma en `AgregarScreen` (`:96-113`, `:240-255`). Eso es una buena regla; conviene mantenerla.

| ID | Sev | Dónde | Problema | Caso |
|---|---|---|---|---|
| N-01 | A | `notificacionesQueueProcessor.js:8,17` | `leerYVaciarCola()` vacía la cola antes de `getRecientes()` (`:17`). Si esa consulta falla (sin red, sesión vencida) lanza y se pierden todas las notificaciones leídas. | Drenar la cola en el subte sin datos: se pierden las N compras detectadas. |
| N-02 | A | `notificacionesQueueProcessor.js:52-59` | Si `crear` falla para una entrada, se hace `console.warn` y se descarta. La cola ya está vacía, no hay reintento. | Falla un insert por red: esa compra no vuelve a aparecer. |
| N-03 | M | `dedup.js:7-17` | Dedup por monto + últimos4 + ±5 min, sin moneda y sin comercio. | Dos compras iguales de $1.500 con la misma tarjeta en 5 minutos (dos pasajes): la segunda se descarta. Con `ultimos4` nulo, cualquier banco con el mismo monto cuenta como duplicado. |
| N-04 | M | `parseIA.js:60`, `queueProcessor:29-35` | `Number(parsed.monto) \|\| 0` crea pendientes con monto 0. Si la IA devuelve "12.000" o "1.234,56" pese al prompt, da 12 o 0. No se valida `monto > 0`. | Respuesta del modelo `"1.234,56"` → monto 0, el pendiente se crea igual. |
| N-05 | M | `parseIA.js:61`, `plantillas.js:7-13` | `moneda` de la IA no se normaliza (`usd`, `U$S`) y `getCurrencySymbol` cae a `'$'`. `parseMontoBancario` de la plantilla interpreta `$12.50` como 1250 y `$1,234.56` como 1.23456. | Moneda `"U$S"` se guarda tal cual y se muestra con `$`. |
| N-06 | M | `filtro.js:7`, plantillas | Solo pesos (`\$`). Una compra con "USD 10" sin `$` se filtra. No se extraen cuotas: una compra "3 cuotas de $X" se registra como pago único de $X. | Compra en 3 cuotas de $10.000: el pendiente trae $10.000 y la UI lo carga como 1 cuota. |
| N-07 | B | `AgregarScreen.jsx:244-249` | Si `confirmar` falla después de crear el gasto, solo hay `console.warn`: el pendiente sigue en la bandeja y se puede registrar de nuevo. | Gasto creado, falla la red al confirmar: el pendiente sigue y se duplica el gasto al reintentar. |

### 1.4 Totales, redondeo y monedas

| ID | Sev | Dónde | Problema | Caso |
|---|---|---|---|---|
| T-01 | M | `DashboardScreen.jsx:78-81` | "Gasto más caro" compara `getCostoMes` entre monedas distintas. | 500 US$ vs $50.000 ARS: gana el de $50.000. |
| T-02 | M | `DashboardScreen.jsx:119-128` | La comparación contra el mes anterior filtra por día de compra `<= hoy`, también fijos y cuotas. El mes actual cuenta el costo completo. | Hoy es 12; un fijo cargado el 28 del mes pasado queda fuera del comparable pero dentro del actual: la variación sale inflada. |
| T-03 | M | `DashboardScreen.jsx:130-139` | El promedio de 6 meses incluye el mes en curso parcial. | A mitad de mes el promedio baja por un mes incompleto. |
| T-04 | M | `DashboardScreen.jsx:162-170` | `disponible = fondos − ARS − USD × cotización`. Si `cotizacionDolar` es 0 o no cargó, el gasto en USD se ignora sin aviso. Otras monedas (EUR, BRL) no entran. | Falla la cotización: "disponible" sube por el gasto en USD sin indicación. |
| T-05 | M | `DashboardScreen.jsx:72-76` | `cuotasActivas` cuenta todo gasto con `restantes > 0`, y un pago único del mes actual da 1. | 10 compras en débito este mes → "10 cuotas activas". Verificar el rótulo en UI. |
| T-06 | M | `DashboardScreen.jsx:85` | Distribución por etiqueta solo en ARS (el título lo aclara). Gastos en otras monedas no tienen corte por etiqueta. | Un viaje en USD no aparece en "Por etiqueta". |
| T-07 | B | `AgregarScreen.jsx:211` | Valida `isNaN(Number(form.precio))` pero acepta `0` y negativos. | Precio `0` o `-500` se guarda. |
| T-08 | B | `formatters.js:25-30` (`parsePrecio`) | La cadena `"1.500"` se interpreta como 1,5. | OCR o texto pegado con punto de miles: monto 1.000 veces menor. |
| T-09 | B | `proyeccion.js:90-95` | `formatAmountShort`: `999500` → `"1000k"`; usa `.` decimal (`1.2M`) mientras el comentario promete `1,2M`; no maneja negativos. | |
| T-10 | B | General | Aritmética en `Number` (float) y sin política de redondeo. | Ver C-06/C-07. |

### 1.5 Reglas a fijar (criterios de aceptación para el Dev)

1. **Estado de pago por período.** Una deuda fija o multi-cuota (compartida o no) tiene pago por mes (`pagado` derivado de `fecha_pago` en el mes), una deuda de pago único tiene estado permanente. Corrige D-01.
2. **Vínculo por id.** Cada par gasto/deuda compartido lleva un `grupo_id` (uuid). Pagar, editar y borrar usan ese id, no monto+fecha. Corrige D-03, D-04, D-05.
3. **Escritura atómica.** Alta y pago compartidos van en una RPC de Postgres (una transacción). Corrige D-02, D-06.
4. **Pago parcial** (si se quiere): `monto_pagado numeric`, `pagado = monto_pagado >= monto`, saldo = `monto − monto_pagado`, validar `0 < pago <= saldo`. En cuotas, el pago se aplica a la cuota del mes.
5. **Redondeo.** Dinero en centavos: cuota = `round2(total / n)`, la última cuota absorbe la diferencia. `dividir`: la parte del creador absorbe el centavo extra.
6. **Cuota única para gastos y deudas.** Una sola función de costo mensual para ambos (C-04, C-05), con una sola regla para fijos (C-01).
7. **Notificaciones.** Drenar la cola solo después de persistir (o persistir primero en una cola local y borrar tras confirmar). Rechazar `monto <= 0`. Dedup incluye moneda y ventana configurable. (N-01 a N-05)
8. **Monedas.** Nunca sumar ni comparar montos de monedas distintas sin conversión explícita y visible (T-01, T-04).

## 2. Propuesta: reporte de gastos mobile

Hoy el Dashboard muestra total del mes, comparación con el mes anterior, últimos 6 meses con proyección, distribución por etiqueta (solo ARS), próximo mes y balance neto de deudas. Faltan cortes por medio de pago, por banco, por persona y comparación de períodos arbitrarios. Propongo una pantalla **Reportes** (tab o acceso desde el Dashboard) con un selector de período y filtros persistentes.

### 2.1 Períodos
- Mes (actual), mes anterior, últimos 3 / 6 / 12 meses, año en curso y rango personalizado.
- Un período de tarjeta (de cierre a cierre) como alternativa al mes calendario, porque lo que se paga es el resumen. Los datos ya existen en `getCicloTarjeta`.
- Moneda como selector (ARS / USD / otra); cada moneda por separado, sin sumar entre sí.

### 2.2 Métricas (tarjetas superiores)
1. Total del período y variación contra el período equivalente anterior (misma duración, sin el filtro por día de T-02).
2. Promedio mensual **sin** el mes en curso parcial (corrige T-03).
3. Gasto fijo vs variable vs cuotas (porcentaje del total): hoy el Dashboard ya separa fijo y cuotas para la proyección.
4. Compromiso futuro: suma de cuotas pendientes por mes durante los próximos 6 meses (ya lo permite `getGastosMes`).
5. Proyección de cierre del mes (ya existe: fijos + ritmo diario del variable).
6. Gasto compartido: lo que pagaste por otros / lo que te deben / lo que debés, en la misma moneda.
7. Top 5 gastos del período (por moneda, corrige T-01).

### 2.3 Cortes
- Por etiqueta (todas las monedas, un selector; hoy solo ARS).
- Por medio de pago y tarjeta/banco (campos `medio`, `banco`, `tipo` ya existen).
- Por tipo (débito / crédito / efectivo / transferencia).
- Por persona (gastos compartidos y deudas).
- Por comercio (útil con las notificaciones: `comercio_raw` y `comerciosAprendidos`).
- Por viaje (los gastos de viaje tienen `viajeId`).
- Filtros combinables: etiqueta + medio + persona.

### 2.4 Gráficos (react-native, `recharts` no aplica en RN; usar `react-native-svg` o `victory-native`)
- **Barras apiladas por mes** (fijo / cuotas / variable): evolución 6-12 meses. Reemplaza el sparkline actual.
- **Dona o barras horizontales** por etiqueta (top 6 + "Otros"), tocar para filtrar.
- **Línea de gasto acumulado del mes** contra el mes anterior (lectura inmediata del ritmo).
- **Barras de compromisos futuros** (cuotas por mes).
- **Calendario/heatmap de gasto diario** (opcional).
- Cada gráfico con tabla alternativa o etiquetas de valor (accesibilidad) y colores consistentes por etiqueta en toda la app.

### 2.5 Reglas para que el reporte sea correcto
- Una sola función de costo mensual (ver 1.5 punto 6) con un test que compare reporte, Dashboard y Deudores sobre los mismos datos.
- Un gasto de crédito se asigna al mes de **cobro** (`primeraCuota`), no al de compra (corrige C-03).
- Las compras en otras monedas se muestran en su moneda; el equivalente en ARS solo con la cotización y la fecha visibles.
- Los gastos compartidos se cuentan por la parte propia (después de `dividir`), no por el total.
- Estados: período vacío, una sola moneda, datos de un solo mes y carga con skeleton.

### 2.6 Orden sugerido
1. Extraer `costoMensual` único y arreglar C-01/C-03/C-04/C-05/T-01 con tests (`utils/__tests__/cuotas.test.js` ya existe).
2. Reporte básico: períodos + total + variación + barras apiladas por mes + corte por etiqueta/medio.
3. Compromisos futuros y corte por persona/comercio.
4. Rango personalizado y período de tarjeta.

## 3. Prioridad de arreglos (reglas de negocio)

1. A: D-01, D-02, D-03, D-04, D-05, N-01, N-02, C-01.
2. M: C-03, C-04, C-05, C-06, D-06 a D-09, N-03 a N-06, T-01 a T-06.
3. B: el resto.

## 4. Dudas para el negocio
- ¿El default de un gasto fijo es "indefinido" (C-01)?
- ¿Se quiere pago parcial de deudas? Hoy no existe y cambia el modelo (1.5 punto 4).
- ¿El saldo neto con una persona debe ser un solo pago que cierre ambas deudas (D-09)?
- ¿La moneda de reporte por defecto es la del Dashboard (ARS primero) o la preferida del usuario (`mydata.monedaPreferida`)?

## 5. Validación de los cambios del Dev (revisión 2026-11-12)

Revisado contra los criterios 1.5. Rutas relativas a `src/`. Lectura de código, sin ejecutar tests.

**OK:** `round2` y `costoMensual` (`utils/cuotas.js:200-212`) dan 33,33 / 33,33 / 33,34 para $100 en 3 cuotas. `pagadoDelMes` (`cuotas.js:216-221`) resuelve D-01 para filas con `fecha_pago`. `parsePrecio` (`formatters.js:53`) resuelve T-08 (`"1.500"` → 1500, `"1500.00"` → 1500). `montos.js` parsea bien `"12.000"`, `"1.234,56"`, `"$1,500"`, `"12.50"`, `"1,234.56"`. `parser.js:13` rechaza `monto <= 0`. Fijo indefinido: `AgregarScreen.jsx:137,223` y `EditarGastoModal.jsx:143` guardan 0. Dividir redondea a centavos (`gastosService.js:29,69`).

| ID | Sev | Dónde | Caso numérico que falla |
|---|---|---|---|
| V-01 | A | `proyeccion.js:6-12` | `getCostoMes` usa las cuotas restantes **de hoy**, no las del mes que se está viendo. $100 en 3 cuotas, hoy en la cuota 3 (`restantes=1`): el Dashboard muestra 33,34 en los 3 meses (suma 100,02). Hoy en la cuota 1 (`restantes=3`): el mes de la cuota 3 muestra 33,33 en vez de 33,34 (suma 99,99). Debe usar `restantes_mes = restantes_hoy − (mesObjetivo − mesHoy)`. |
| V-02 | A | `cuotas.js:208-211` + `proyeccion.js:53` | `costoMensual` divide por cuotas para cualquier tipo, pero `getGastosMes` solo muestra los no-crédito en el mes de compra. Gasto con `tipo=null/debito`, `cuotas=3`, precio $3.000 (se genera desde una deuda con cuotas, `deudoresService.js:53`): cuenta $1.000 una vez y los otros $2.000 no aparecen en ningún mes. Antes contaba $3.000. Hay que proyectar los no-crédito con cuotas>1 mes a mes o no dividirlos. |
| V-03 | A | `gastosService.js:221-222,240-241` | Las deudas de un gasto compartido se crean con `es_fijo:false` y copian `cuotas`. Gasto fijo compartido de $12.000 con período 12: la deuda queda como 12 cuotas y `montoMensualDeuda` da $1.000 por mes. Con período 0 (indefinido) la deuda queda "pago único" y `pagadoDelMes` la marca pagada para siempre (D-01 sigue para fijos compartidos). Copiar `es_fijo: finalGasto.isFijo`. |
| V-04 | M | `cuotas.js:216-221` + `DeudoresScreen.jsx:239-240` | `pagadoDelMes` solo mira el mes de `fecha_pago`. Deuda en 3 cuotas ene-mar, la última pagada en marzo: en abril `pagado=false`, `montoMensualDeuda=0` y la deuda vuelve a "pendientes" con $0 y se cuenta en el `count` del Dashboard (`:209`). Debe quedar saldada cuando se pagó la última cuota (o filtrarse por `restantes<=0`). Igual para fijos con período finito vencido. |
| V-05 | M | `DashboardScreen.jsx:194` | `statsProxMes` llama a `calcularTotalesPorMoneda(gastosProx)` sin `mydata`: el próximo mes no aplica el centavo de la última cuota y se desvía de la cifra que se muestra al navegar a ese mes. |
| V-06 | M | `montos.js:28-33` | `normalizarMoneda` devuelve `'ARS'` para cualquier código no listado, aunque la app soporta `CLP, UYU, GBP, JPY` (`formatters.js:63-66`). La IA devuelve `"UYU"` con monto 1.500: se guarda $1.500 ARS. Acepto lo listado en `CURRENCY_SYMBOLS` y para un código desconocido, no asumir ARS (marcar para revisión). Faltan además `DOLAR`/`DÓLAR` (singular). |
| V-07 | B | `montos.js:20` | Un solo separador con 3 dígitos se toma como miles. `"0,500"` → 500 y `"0.500"` → 500 (deberían ser 0,5). Agregar: si la parte entera es `0`, es decimal. |
| V-08 | B | `cuotas.js:221` (test `pagadoDelMes.test.js:15`) | Fijas o multi-cuota con `pagado=true` y `fecha_pago` nulo (filas anteriores a este cambio) quedan pagadas para siempre. Aceptable como legado; migrar con `fecha_pago = fecha` o resetear. |
| V-09 | B | `cuotas.js:209` | `costoMensual` no redondea el pago único (`precio=10.005` devuelve 10.005, mientras que fijo y cuota sí pasan por `round2`). |
| V-10 | B | `gastosService.js:29,69,201` | `dividir` da la misma mitad redondeada a ambos lados: $100,01 → 50,01 + 50,01 = 100,02. El criterio 5 pide que el creador absorba el centavo. |

Veredicto: criterios 1 (parcial), 5 y 6 cumplidos solo en el cálculo aislado. No cumplidos en uso: V-01, V-02 y V-03. Hasta corregirlos, no dar por cerrado el criterio 6.
