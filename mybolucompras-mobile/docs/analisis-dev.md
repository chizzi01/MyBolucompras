# Análisis Dev — MyBolucompras (mobile + desktop)

Solo lectura, sin fixes aplicados. Fecha: 2026-11-12. Partes marcadas 'sospecha' dependen de RLS/config no visible en el repo.

# 1. Causa raíz: la deuda a veces no se salda al tocar "pagada"

Flujo: `DeudoresScreen.jsx:332` (`handleMarkPaid`) → `useDeudaMutations.js:59` (`marcarPagada`) → `deudoresService.js:117` (`marcarPagadaConNotificacion`).

El método hace 1 update propio + hasta 3 updates "espejo" (deuda del otro, gasto del otro, mi gasto). Hay varias fallas independientes; todas producen "toqué pagada y a veces no queda pagada / queda a medias".

## 1.1 Updates espejo con errores ignorados (causa principal) — Alta
`deudoresService.js:153-176`. El `Promise.all` espera 3 builders de supabase-js, que **no lanzan**: devuelven `{ error }`. Nadie lee ese `error` ni el conteo de filas. Efectos:
- Si falla la red/RLS/timeout en cualquiera de los 3 updates, la mutation termina en éxito, el push "Deuda saldada" igual sale (`:178`) y la contraparte queda `pagado=false`. Al abrir la app del otro usuario la deuda sigue pendiente.
- Un `UPDATE` bloqueado por RLS no da error: afecta 0 filas. Las políticas de `gastos`/`deudores` no están en el repo (solo viajes, `supabase/migrations/20260528_modo_viaje.sql:74+`), así que **no se pudo verificar** que exista política que permita al usuario A actualizar filas con `user_id = B`. Si no existe, todo el bloque espejo es un no-op permanente.
- El propio update (`:122-126`) tampoco usa `.select()`: 0 filas afectadas = "éxito" y el optimistic update queda en pantalla hasta el refetch.

Fix: `.select('id')` en cada update, validar `data.length`, reunir `error`s y lanzar; mover la lógica a una RPC `SECURITY DEFINER` transaccional (`marcar_deuda_pagada(deuda_id)`) que resuelva la contraparte por id y no por coincidencia de campos.

## 1.2 Correspondencia por (monto + fecha) en vez de por id — Alta
`deudoresService.js:136-142, 156-170`. Las filas ligadas se buscan con `eq('monto')`/`eq('precio')` + `eq('fecha_deuda'/'fecha')`. Se rompe cuando:
- Se editó el gasto compartido: `gastosService.js:164-177` actualiza `precio` y `fecha` de la copia del otro pero comenta "El monto de las deudas no se toca" → `deuda.monto != gasto.precio`, el `.eq('precio', monto)` no encuentra el gasto y no se marca (pagada la deuda, gasto sigue impago).
- Se editó la deuda (`deudoresService.actualizar`, `:106`) sin propagar a la contraparte: monto/fecha divergen.
- Modo `dividir`: `precio/2` en el gasto vs `precioNum` en la deuda; floats (`/3` cuotas, `/2` impares) pueden diferir en el último decimal → igualdad numérica falla.
- Dos deudas del mismo par con igual monto y fecha: el update marca ambas (sin filtro por `descripcion`).
- `fechaDeuda` vacía/inválida: `fechaDeudaISO` queda `''`/`undefined` y `.eq('fecha','')` no matchea o lanza 22007.

Fix: guardar un `link_id` (uuid) compartido entre las 4 filas al crear (`gastosService.crear` y `deudoresService.crear`) y filtrar por él; backfill por (user_id pareja, fecha, monto).

## 1.3 Rechazo silencioso por "no entra este mes" — Media
`useDeudaMutations.js:60-65` rechaza con `Error` si `gastoEntraEsteMes` da false, pero `DeudoresScreen.jsx:160` ya oculta el botón en ese caso y `handleMarkAllPaid` (`:372`) filtra. Ninguna mutation tiene `onError` con feedback (`useDeudaMutations.js:76`): el usuario ve la animación, el rollback devuelve el estado previo y no hay mensaje. Casos en que el cálculo cambia entre render y confirm (cierre configurado a medias, `mydata` en `placeholderData` → `cierre:''` → "sí entra", luego llega el dato real → "no entra"; `useConfiguracion.js:21`) producen "no se pudo y no sé por qué".
Además `gastoEntraEsteMes` usa la tarjeta de quien mira (`primera_cuota` null o copia vieja) → el acreedor puede ver la deuda como "entra este mes" y el deudor no (o al revés); uno marca, el otro no puede.

Fix: `onError` con `showModal`/toast usando `error.message`; resolver el chequeo en servidor (RPC) con `primera_cuota`.

## 1.4 Mark-all: N mutations paralelas con snapshots pisados — Media
`DeudoresScreen.jsx:383-385` dispara `forEach(mutate)`. Cada `onMutate` toma `prev` (`useDeudaMutations.js:66-75`) tras `cancelQueries`; si una falla, su `onError` restaura un `prev` anterior a las otras optimistas → las que sí se guardaron aparecen impagas hasta el refetch, y viceversa. Además el `onSettled` invalida N veces (N refetch). Fix: una sola mutation `marcarVariasPagadas(ids)` con un snapshot y un solo invalidate.

## 1.5 Id temporal tras crear — Media (sospecha)
`useDeudaMutations.js:20` inserta `id: temp-<ts>` en cache. Si el usuario toca "pagada" antes del `onSettled`/refetch, `.eq('id','temp-…')` contra columna uuid da error 22P02 (visible como rollback mudo, ver 1.3). Fix: deshabilitar acciones si `String(id).startsWith('temp-')`.

## 1.6 Semántica mensual inconsistente de `pagado` — Media
`deudoresService.js:210-214`: solo en deudas compartidas multi-cuota `pagado` se reinterpreta como "pagado este mes" (`fecha_pago` del mes). En deudas **no compartidas** en cuotas `pagado=true` es permanente: tras pagar la cuota 1 la deuda desaparece de pendientes y nunca vuelve a pedir la cuota siguiente. Para compartidas, el espejo "re-marcado mensual" (`:154`) depende de que `fecha_pago` se escriba en ambos lados (ver 1.1). Fix: modelar cuotas pagadas (`cuotas_pagadas` o tabla de pagos) en vez de reinterpretar `fecha_pago`.

## 1.7 Staleness / realtime — Baja
`useDeudas.js:10` `staleTime` 3 min; realtime (`useRealtimeInvalidation.js:22-29`) solo escucha filas con `user_id=eq.<yo>`. Si el otro marca pagada, mi fila cambia (si el espejo funcionó) y se invalida; si el espejo falló (1.1) no hay evento. Además `fecha_pago` se calcula con `toISODate(new Date())` del dispositivo (`:120`): día local, no UTC → cerca de medianoche cambia de mes respecto del servidor (`isSameYearMonth` usa fecha local también; coherente en cliente, no con SQL).

## Orden de fix sugerido
1) leer `error`/filas en los updates (1.1, ~10 líneas) + `onError` visible (1.3); 2) `link_id` o RPC transaccional (1.1+1.2); 3) mutation única para mark-all (1.4); 4) guard de ids temporales (1.5).

---

# 2. Causa raíz: notificaciones que a veces no agendan el gasto automático

Importante: la app **nunca crea el gasto sola**; crea una fila en `notificaciones_pendientes` y el usuario debe tocarla y confirmar (`NotificationsModal.jsx:153`, `ConfiguracionScreen.jsx:136`). "No agenda" = esa fila no llega a existir o no se ve.

Pipeline: listener nativo → headless task (`index.js:13`) → `encolarDesdeHeadless` filtro (`notificationListenerBridge.js:92`) → cola AsyncStorage → `procesarColaDeNotificaciones` (`notificacionesQueueProcessor.js:7`, disparado en `App.js:296-310`) → parser (plantilla Galicia / IA) → dedup → insert en Supabase.

## 2.1 La cola se vacía antes de procesar y los fallos se pierden — Alta (causa principal)
`notificacionesQueueProcessor.js:8` llama `leerYVaciarCola()` (destructivo) **antes** de cualquier trabajo. Después:
- `getRecientes()` (`:17`) puede lanzar (sin red, sesión expirada, `No autenticado`): excepción fuera del `try`, la cola ya está vacía → se pierden todas las notificaciones del lote. `App.js:300` solo hace `console.warn`.
- `crear()` falla por red/RLS (`:37`): el `catch` (`:52`) loguea y sigue. La entrada ya no está en la cola → nunca se reintenta. Es el escenario típico "a veces": app abierta al salir del banco con mala señal / token vencido.
- Fallo del fetch a IA (`parseIA.js:67-69`) devuelve `null` = "no es compra" → descartada para siempre, indistinguible de un rechazo legítimo.

Fix: leer sin vaciar; borrar de la cola solo cada entrada procesada con éxito (o descartada por filtro/dedup); reencolar en errores transitorios (red, 5xx, 429) con contador de intentos; separar "error" de "no es compra" en `parseConIA`.

## 2.2 Sin API key en el build, todo banco que no sea Galicia se descarta — Alta
`parser.js:15-26`: solo existe la plantilla Galicia (`plantillas.js:22-47`). Para cualquier otro formato se necesita `apiKey`; si es falsy, `return null` con un `console.log`. `keys.js:2` lee `process.env.EXPO_PUBLIC_OPENROUTER_API_KEY`; esa variable vive en `.env` (gitignored: `.gitignore:16 *.env`) y `eas.json` no define `env` ni secrets. Un build EAS (`eas build`) sin la variable configurada en el dashboard de EAS produce `apiKey = undefined`: la detección funciona en dev y no en producción (o solo para Galicia). No verificable desde el repo si el secret está en EAS: **confirmar**. Segundo riesgo: la key `EXPO_PUBLIC_*` queda embebida en el bundle (extraíble); lo mismo `EXPO_PUBLIC_RESEND_API_KEY` (`keys.js:3`). Mover IA a una Edge Function de Supabase.

## 2.3 Dos ejecuciones concurrentes duplican/saltan dedup — Media
`App.js:296-310` llama `procesar()` al montar y en cada `AppState 'active'`; no hay mutex (el lock de `notificationListenerBridge.js:36-42` solo serializa leer/escribir la cola). Dos corridas solapadas leen su propio `recientes` snapshot (`:17`) → dos filas iguales. Fix: flag `procesando` a nivel de módulo.

## 2.4 Dedup descarta compras legítimas — Media
`dedup.js:7-17`: igual monto + mismos `ultimos4` (o ambos null) en ≤ 5 min = duplicado. Dos compras reales del mismo importe (café x2, dos pasajes iguales, mismo comercio en rafaga) pierden la segunda. Con `ultimos4=null` (casi todo lo que viene de IA o bancos sin dígitos) es peor: cualquier compra del mismo monto en 5 min colisiona, aun en distintos comercios. Estado `confirmado` también cuenta (`:9` solo excluye `descartado`). Fix: incluir `comercio_raw` normalizado y/o texto crudo + `packageName` en la clave; ventana más corta (≤ 60 s) o hash de `texto_raw`.

## 2.5 El filtro de contenido tiene falsos negativos — Media
`filtro.js:7-24`: exige `$`+dígitos (`PATRON_MONTO`): rechaza "ARS 1.200", "USD 20", "1200 pesos", montos en `U$S`. `PALABRAS_EXCLUIR` se evalúa sobre título+texto completos: un comercio llamado "Oferta…", "…Resumen…" o "Vencimiento" mata la compra; "te envió" excluye pagos QR de billeteras ("Mercado Pago: Pagaste…, te envió comprobante"). Requiere además una de `pagaste|compra|consumo|operación aprobada|realizada`: faltan "Débito aprobado", "Pago realizado", "Gastaste", "Aprobamos tu compra con", "Tarjeta … autorizó". Se aplica **dos veces** (en `encolarDesdeHeadless:95` y en `parser.js:10`), así que una regla estricta descarta antes de que la IA lo vea. Fix: filtrar por package de banco/billetera conocidos + regex más amplio; dejar que la IA decida lo ambiguo; loguear descartes en una tabla de debug.

## 2.6 Montos mal parseados — Media
- `plantillas.js:7-13`: `"$1,500"` → `1.5`; `"$12.5"` → `125`; solo asume formato AR. Validar con regex y rechazar ambiguos.
- `parseIA.js:60`: `Number("12.000")` = 12 si el modelo ignora la instrucción de punto decimal; sin sanity check. Reusar `parseMontoBancario` y comparar contra el monto visible en el texto.

## 2.7 La UI no se entera cuando entra una pendiente — Media
`notificacionesQueueProcessor.js` no invalida `['notificacionesPendientes', user.id]` y `App.js:300` tampoco. La query (`useNotificacionesPendientes.js:10`) tiene `staleTime` 60 s y `placeholderData: []`: el badge/lista no refleja la nueva fila hasta que expire y haya un refetch (o reabrir la pantalla). Se percibe como "no agendó". Fix: `queryClient.invalidateQueries` al terminar `procesar()` si `creadas > 0`, y/o realtime sobre `notificaciones_pendientes`.

## 2.8 Listener no se re-vincula / permiso — Media (sospecha)
`ConfiguracionScreen.jsx:105-138` solo chequea el permiso al abrir Configuración; no hay llamada a `requestRebind`/`getPermissionStatus` periódica. En Android (One UI/MIUI) el `NotificationListenerService` puede quedar sin bindear tras matar la app o actualizar; el plugin de foreground (`plugins/withNotificationListenerForegroundFix.js`) evita el ANR pero no el rebind. Resultado: tras horas/días deja de llegar nada sin aviso. Fix: banner si falta permiso al abrir Dashboard, `requestRebind` al `AppState active`, y guía de excluir de optimización de batería.

## 2.9 Pérdida por ventana de procesamiento del lote — Baja
`timestampAISO` usa `Date.now()` si `time` no es válido (`notificationListenerBridge.js:80`): una notificación vieja procesada tarde se registra con la fecha de ahora. El procesamiento serial con `await fetch` a IA sin timeout (`parseIA.js:21`) bloquea el lote entero si OpenRouter cuelga (sin `AbortController`).

## Orden de fix sugerido
1) no vaciar la cola hasta confirmar cada entrada + reintentos (2.1); 2) confirmar secret de IA en EAS / moverlo a Edge Function (2.2); 3) mutex + invalidar query (2.3, 2.7); 4) afinar dedup y filtro (2.4, 2.5).

---

# 3. Bugs en flujos mobile

Nota: no se leyó en detalle BiometricLock, Login, Configuración ni tabs/modales de ViajeDetail.


Leyenda: "sospecha" = depende de estado de DB/RLS no verificable solo con el codigo. Lineas aproximadas.
No incluye: "marcar deuda pagada" ni "notificaciones no agendan gasto".
Cobertura: auth/onboarding, gastos, deudas, viajes, cache, proyeccion, OCR, push, notificaciones. No alcanzados a leer en detalle: BiometricLockScreen, LoginScreen, ConfiguracionScreen, tabs/modales de ViajeDetail, cotizacionService, send-daily-viaje-summary.

## CRITICA

| # | Ubicacion | Descripcion | Escenario | Fix |
|---|-----------|-------------|-----------|-----|
| C1 | `supabase/functions/send-push-notification/index.ts` (handler) + `src/services/pushNotificationService.js` | La edge function solo comprueba que `Authorization` empiece con "Bearer "; no valida JWT ni que el token FCM pertenezca al usuario. Acepta `token/title/body/data` arbitrarios del cliente. CORS `*`. (verify_jwt en config.toml no verificado: sospecha) | Cualquiera con la anon key (publica en el bundle) envia push con texto arbitrario (phishing) a cualquier token FCM. | `supabase.auth.getUser(jwt)` en la funcion, rechazar si falla; resolver el token desde `profiles` server-side segun `user_id` destino y validar relacion (participante de viaje / deudor). |

## ALTA

| # | Ubicacion | Descripcion | Escenario | Fix |
|---|-----------|-------------|-----------|-----|
| A1 | `src/config/keys.js` (`EXPO_PUBLIC_OPENROUTER_API_KEY`, tambien RESEND definido) | Claves con prefijo `EXPO_PUBLIC_` quedan en el bundle JS. | Extraer APK, leer la key y consumir cuota/dinero en OpenRouter. | Mover llamadas OCR/parseo de notificaciones a edge function con la key como secret; rotar la key actual. |
| A2 | `supabase/migrations/20260528_modo_viaje.sql` (`vp_select`: `user_id = auth.uid() OR viaje en creados por mi`) | Un participante no creador solo ve su propia fila de `viaje_participantes`. `viajesService.getAll/getById` (embed), `calcularBalance`, split "todos" en `viajeGastosService.agregarGasto` y `cerrar` usan lista incompleta. (sospecha: depende de si una migracion posterior cambio la policy) | Participante B agrega gasto "todos": el split se reparte solo entre B (o falta gente); balance y cierre incorrectos. | Policy `viaje_id IN (select viaje_id from viaje_participantes where user_id = auth.uid())` via funcion `security definer` para evitar recursion. |
| A3 | `src/hooks/queries/useConfiguracion.js:31` + `App.js:70-79` (DataGate) | `loading = !!user && dataUpdatedAt === 0`. Si el primer fetch falla y no hay cache persistida (offline en primer arranque tras login), `dataUpdatedAt` queda 0 para siempre. | Splash infinito sin reintento ni mensaje. | `loading = isLoading` (o `isPending && fetchStatus !== 'idle'`) y cortar con `isError`; mostrar boton reintentar. |
| A4 | `src/services/notificacionesQueueProcessor.js:8 vs :17` | `leerYVaciarCola()` vacia la cola antes de `getRecientes()`/`crear`. Si no hay sesion u offline, `getRecientes` lanza "No autenticado" y toda la cola se pierde; un `crear` fallido pierde esa entrada. | Compra notificada sin red/sesion: gasto perdido definitivamente. | Leer cola sin vaciar; borrar solo entradas procesadas con exito (o re-encolar las fallidas en `catch`). |
| A5 | `src/services/viajesService.js` `cerrar` (~l.91) y `reabrir` (~l.145) | `delete().eq('viaje_id')` sin chequear `{error}`; no transaccional; inserta gastos resumen con `user_id` de OTROS usuarios (depende de RLS de `gastos`); `reabrir` borra bajo RLS, probablemente solo filas propias. (sospecha en RLS) | Cierre falla a medias: viaje cerrado sin gastos para algunos, o al reabrir/recerrar quedan gastos resumen duplicados de otros usuarios. | Pasar a RPC `security definer` transaccional (cerrar/reabrir); chequear `{error}` de cada paso. |

## MEDIA

| # | Ubicacion | Descripcion | Escenario | Fix |
|---|-----------|-------------|-----------|-----|
| M1 | `src/services/gastosService.js` `crear` (l.20-123) y `deudoresService.crear` | Insert principal + `Promise.all` de copia/deudas sin transaccion. Si fallan los secundarios se lanza error con el gasto principal ya creado. | Gasto dividido: falla red tras el primer insert; usuario reintenta y queda duplicado y sin deuda. | RPC transaccional o rollback (delete del principal) en `catch`. |
| M2 | `gastosService.js` `actualizar` (~l.199) | `await supabase.from('gastos').insert(...)` de la copia del otro usuario ignora `{error}`. | Edicion que debe crear copia: falla silenciosa, el otro usuario nunca la recibe. | Desestructurar `{error}` y lanzar. |
| M3 | `gastosService.js` l.166-187 y 254-277; `deudoresService.js` l.90-129 | Editar `precio` no actualiza `deudores.monto`; luego los matches por `.eq('monto', precio)`/fecha+precio no encuentran fila y quedan en no-op silencioso; los matches por fecha+precio pueden tocar varias filas. UPDATE bajo RLS que afecta 0 filas no da error. | Editar precio de gasto compartido y luego pagar/actualizar: deuda del otro nunca cambia. | Actualizar `deudores.monto` al editar; enlazar por `gasto_id` en vez de fecha+precio. |
| M4 | `gastosService.js` `marcarPagadoConNotificacion` (l.252-278) | `Promise.all` con updates cuyo `{error}` no se verifica. | Fallo de red parcial: UI muestra pagado, DB no. | Chequear `error` de cada resultado y lanzar. |
| M5 | `useGastoMutations.js` / `useDeudaMutations.js` | Alta optimista usa id `temp-*`; el usuario puede editar/borrar el item antes de `onSuccess` -> uuid invalido en DB. El optimista ignora mitad por `dividir` y campos compartidos (flicker/valor erroneo hasta refetch). | Agregar y borrar rapido el gasto recien creado: error de uuid. | Deshabilitar acciones sobre ids `temp-` o esperar `onSuccess`; replicar `precio/2` en el optimista. |
| M6 | `GastosScreen.jsx` (delete/pagar/descartar pendiente) | Mutaciones sin `onError` visible; el rollback es silencioso. Descartar pendiente sin confirmacion. | Falla el borrado: el item reaparece sin explicacion. | `onError: Alert/toast`; confirmar descarte. |
| M7 | `src/hooks/useRealtimeInvalidation.js` | Solo suscribe `gastos` y `deudores`. `viajes`, `viaje_gastos`, `viaje_pagos`, `notificaciones_pendientes` no. `useViajeGastoMutations` solo invalida `viaje-gastos` (no `viaje_pagos`, balance ni `gastos`). | Otro participante agrega gasto de viaje: no se ve hasta staleTime (2-3 min) o pull to refresh. | Agregar tablas al canal realtime; invalidar `['viaje-gastos', id]` y `['viaje_pagos', id]`. |
| M8 | `src/lib/queryClient.js` + `AuthContext.signOut` | Cache persistida en AsyncStorage (24h) no se limpia al cerrar sesion; `BIOMETRIC_KEY` no es por usuario. | Usuario A cierra sesion, B entra en el mismo dispositivo: ve datos de A hasta refetch (las keys con `user.id` mitigan parte; `['viaje', id]`, `['gastos']` etc. no). | `queryClient.clear()` + `persister.removeClient()` en signOut; key biometrica con userId. |
| M9 | `AuthContext.jsx` `completeOnboarding` (l.164-171) | `upsert` sin `onConflict` y `{error}` ignorado; igual setea `onboardingNeeded=false`. | Falla el guardado: usuario entra, pero el onboarding reaparece en el proximo arranque (o se pierden preferencias). | Chequear `error` y no avanzar si falla; `onConflict: 'user_id'`. |
| M10 | `AuthContext.jsx` init + `onAuthStateChange` | Ambos ejecutan `necesitaOnboarding`/`registerAndSaveToken` en cada login/refresh. `verifyEmail` ignora error del upsert a `profiles`. | Doble registro de token/consultas; perfil sin crear si falla. | Dedupe por user id; chequear error. |
| M11 | `App.js` l.282-290 | Tap de notificacion se descarta si `!navigationRef.isReady()` (cold start) o si la app esta bloqueada/no en Main; no hay `getLastNotificationResponse`. | Tocar push con app cerrada: abre sin navegar. | Guardar respuesta pendiente y navegar al estar `ready`+autenticado; consultar `getLastNotificationResponseAsync`. |
| M12 | `App.js` `procesarColaDeNotificaciones` al montar | Corre antes de tener sesion (ver A4). | Arranque en frio sin sesion: pierde cola. | Ejecutar al tener `user`. |
| M13 | `src/utils/proyeccion.js` `getGastosMes` | Meses pasados de credito con cuotas>1 usan rango de mes de compra (`compraIndex`..+cuotas) ignorando `primeraCuota`/ciclo; meses actual/futuros usan logica de ciclo. | Historial, delta y grafico de 6 meses inconsistentes con el mes actual para compras posteriores al cierre. | Usar la misma funcion de mes de facturacion para todos los meses. |
| M14 | `src/utils/cuotas.js` `getSingleCuotaBillingIndex` (l.508-514) | Con `remaining<=0` devuelve el mes de compra; una compra credito 1 cuota hecha despues del cierre salta retroactivamente del mes de facturacion al de compra al estar pagada. | Marcar pagado un gasto posterior al cierre: cambia de mes en totales. | Mantener el indice de facturacion independientemente de `pagado`. |
| M15 | `AgregarScreen.jsx` l.211 | Validacion `!form.precio \|\| isNaN` acepta `0`, `"0."`, negativos. `EditarGastoModal.jsx`: precio vacio -> `Number('')=0` guardado sin error. | Gasto de $0 en listas y promedios. | Exigir `Number(precio) > 0`. |
| M16 | `AgregarScreen.jsx` `handleSaveBulk` (l.339-362) y l.250-252 | Bulk secuencial: fallo parcial deja items guardados y error generico; reintentar duplica. Confirmar pendiente falla solo con `console.warn`: el pendiente sigue y el usuario lo puede duplicar. | Guardar 5 items, falla el 3.: reintento duplica 1-2. | Quitar de la lista los guardados con exito; mostrar error en confirmacion de pendiente. |
| M17 | `supabase/migrations/20260528_modo_viaje.sql` `vg_all`, `vpagos_all` | Cualquier participante puede editar/borrar cualquier gasto de viaje e insertar pagos entre cualquier par (falsificacion). | Participante malicioso borra gastos o registra pagos falsos que alteran el balance. | Policies separadas: UPDATE/DELETE solo `pagador_id = auth.uid()` o creador; pagos solo donde `pagador = auth.uid()`. |
| M18 | `viajesService.js` `crear` (l.43-54) | Si el insert de participantes falla, el viaje queda huerfano sin limpieza. | Viaje sin participantes visible solo para el creador. | Delete del viaje en `catch` o RPC transaccional. |
| M19 | `viajesService.js` `quitarParticipante` / `calcularBalance` | Se puede quitar participante con gastos; `calcularBalance` incluye netos de usuarios que ya no estan en `porPersona`, el balance no suma 0. Redondeo por persona `Math.round(share*100)/100` acumula centavos. | Balance con diferencia de centavos o monto "fantasma". | Bloquear quitar con gastos; asignar el resto de centavos al pagador. |
| M20 | `viajesService.js` `cerrar` | Gastos resumen con `moneda: 'ARS'` fija; gastos de viaje sin moneda. | Viaje en USD cierra como ARS. | Guardar moneda en `viaje_gastos` y usarla. |
| M21 | `viajeGastosService.js` l.109 | `participantes` vacio en split "algunos" se trata como todos. | Deseleccionar todos y guardar: reparte entre todos sin avisar. | Validar al menos 1 participante. |
| M22 | `src/services/ocrService.js` `cleanPrice` | `"1.234"` se parsea como 1.234; `"1,234.56"` (formato US) da valor erroneo. | Ticket con miles con punto: monto 1000 veces menor. | Detectar separador decimal por ultima ocurrencia y cantidad de digitos tras el separador. |
| M23 | `src/services/notificaciones/filtro.js` | `PATRON_MONTO` solo reconoce `$`. | Compras en USD/otra moneda se descartan. | Ampliar patron (`US\$`, `USD`, `u$s`). |

## BAJA

| # | Ubicacion | Descripcion | Escenario | Fix |
|---|-----------|-------------|-----------|-----|
| B1 | `DashboardScreen.jsx` (~l.150) | `const hoy = new Date()` por render y en deps de `useMemo`: se recalcula siempre y queda desactualizado tras medianoche. `disponible` solo resta ARS y USD. | Rendimiento; app abierta pasada medianoche muestra mes viejo. | Memoizar `hoy` (por dia) y sumar otras monedas o convertirlas. |
| B2 | `ModoViajeChecker.jsx` (l.33 y `tryNavigate`) | `actualizar.mutateAsync` sin catch (unhandled rejection si config no cargada); polling con `setTimeout` sin cleanup al desmontar. | Warning/leak, navegacion tras desmontar. | `try/catch` y `clearTimeout` en el cleanup. |
| B3 | `CierreChecker.jsx` | Modal reaparece en cada montaje mientras cierre < hoy. | Molestia tras descartar. | Guardar "visto hoy" en estado persistido. |
| B4 | `deudoresService.js` `enviarRecordatorio` (l.145) | `{error}` del update ignorado. | Recordatorio marcado sin guardarse. | Chequear error. |
| B5 | `EditarGastoModal.jsx` | Reescribe `pagado: gasto.pagado ?? false`; en compartidas multi-cuota `pagado` se calcula por mes. | Editar nota cambia estado pagado de cuotas. | No enviar `pagado` si no se modifico. |
| B6 | `utils/proyeccion.js` `montoMensualDeuda` | Fijo devuelve `monto` sin `cantidad`, mientras `getCostoMes` usa `precio*cantidad`. | Inconsistencia en totales con cantidad>1. | Unificar calculo. |
| B7 | `notificaciones/dedup.js` | Ventana 5 min por monto+ultimos4 fusiona compras legitimas repetidas. | Dos cafes iguales seguidos -> uno solo. | Incluir comercio/timestamp exacto. |
| B8 | `viajeGastosService.js` push body | Texto con `$` fijo sin moneda. | Mensaje erroneo en viajes no ARS. | Usar simbolo de moneda. |
| B9 | `configuracionService.js` | `upsert({user_id,...})` sin `onConflict` (depende de PK). (sospecha) | Duplicado/error si user_id no es PK. | `onConflict: 'user_id'`. |
| B10 | `hooks/mutations/useViajeNotasMutations.js` `agregarItem/agregarNota` | Sin `onError`/invalidacion; toggle lee-modifica-escribe `completados_por` (race entre dos usuarios pierde una marca). | Dos usuarios marcan a la vez: se pierde una marca. | RPC con `array_append`/`array_remove` atomico. |
| B11 | `useViajeMutations.js` `cerrar` | Optimista marca cerrado sin invalidar `viaje-gastos`; el viaje en cache cambia aunque cierre falle parcialmente. | UI inconsistente transitoria. | Invalidar `viaje-gastos` en `onSettled`. |

---

# 4. Diff mobile vs desktop


Mobile = `mybolucompras-mobile/src`, Desktop = `mybolucompras/src` (ambos en el mismo repo git; mismo log). Fix reciente clave: `6e700c3 fixes de deudas` (cuotas.js reescrito, primera_cuota, validación de tarjeta, deudas) y `7b3c376 fix(config)` (upsert parcial). Desktop no recibió ninguno de esos cambios.

Prioridad: A = lógica financiera (datos/dinero mal), B = UX, C = estética.

## A. Lógica financiera (13)

| # | Item | Mobile | Desktop | Qué falta / cambia | Fix propuesto para desktop |
|---|------|--------|---------|--------------------|----------------------------|
| A1 | Parseo de fechas en zona horaria | `utils/formatters.js:7-33` (`parseFecha` con `new Date(y,m-1,d)`, `toISODate`, `parseISODate`) | `utils/formatters.js:2-6` (`new Date(\`${y}-${m}-${d}\`)` = UTC); `cuotas.js:25-28,109-112,139`; `Dashboard.jsx:173,177`; `Table.jsx:684-685`; `CierreChecker.jsx:12`; `MainPage.jsx:120-131,184`; `Modal.jsx:788`; `DeudoresContext.jsx:61`; `deudoresService.js:42,113`; `ModoViajeChecker.jsx:11`; `ViajeGastoModal.jsx:6` | En UTC-3 `new Date('YYYY-MM-DD')` cae el día anterior a las 21:00 y `toISOString()` da el día siguiente de noche. Desfasa cierre, "entra este mes", fecha_pago. | Copiar `parseFecha`, `toISODate`, `parseISODate` de mobile a `formatters.js` y reemplazar todos los `new Date(mydata.cierre...)` / `toISOString().split('T')[0]` por ellos. |
| A2 | Ciclo de tarjeta (`getCicloTarjeta`, `addMonths`) | `utils/cuotas.js:26-31,63-86` | no existe | Mobile avanza el ciclo de a un mes si el cierre ya pasó sin actualizar y deriva "anteriores" faltantes/inconsistentes restando un mes. Desktop usa las 4 fechas crudas. | Portar `addMonths`, `getCicloTarjeta`, `indicePrimeraCuota` (cuotas.js:19-31,57-109). |
| A3 | `validarFechasTarjeta` | `utils/cuotas.js:35-55`; usado en `hooks/mutations/useConfiguracionMutations.js` (6e700c3) | no existe; `DataContext.jsx:98-110` y `MainPage.jsx:115-153` guardan sin validar | Venc entre 1-25 días del cierre; cierre anterior 20-45 días antes. Sin esto una config mala desfasa todas las cuotas. | Portar la función y llamarla en `actualizarCierre`/`ConfiguracionPage` antes de `configuracionService.actualizar`; toast con el mensaje. |
| A4 | `calcularCuotasRestantesCredito` | `cuotas.js:114-128` (firma `(fecha, cuotas, mydata, hoy, primeraCuota)`, usa ciclo + `monthIndex`) | `cuotas.js:19-61` (firma de 6 args fechas strings, `new Date(iso)`) | Lógica vieja con fast path y `refVenc`; no maneja compras anteriores a 2+ ciclos ni ciclo vencido. Cambia la firma: hay que actualizar llamadores `Dashboard.jsx:149,190`, `Table.jsx:193`, `Modal.jsx:171`, `Table.jsx:32` (re-export). | Reemplazar por la versión mobile y pasar `mydata` completo + `gasto.primeraCuota`. |
| A5 | `primera_cuota` (mes fijo de primera cuota, YYYY-MM) | `cuotas.js:92-95,123,151,177`; `services/gastosService.js:314`, `deudoresService.js:234`; `supabase/migrations/20261001_primera_cuota.sql` (columna + triggers `set_primera_cuota_*`) | no existe (grep 0 resultados; `supabase-schema.sql` sin columna) | Gasto compartido ve la misma cuota en ambas puntas con tarjetas distintas. Desktop recalcula con SU tarjeta y no lee la columna. | Ya hay columna/trigger en la DB (migración corrida desde mobile): sólo mapear `primera_cuota -> primeraCuota` en `gastosService.mapFromDB` y `deudoresService.mapFromDB`, usar `indicePrimeraCuotaGuardada` en cuotas.js. Agregar la migración a `supabase-schema.sql`. |
| A6 | `gastoEntraEsteMes` | `cuotas.js:171-181` (usa `primeraCuota` o `fechaCompra <= ciclo.c0`) | `cuotas.js:134-150`; `Table.jsx:684` | Desktop devuelve `true` apenas pasa el cierre (`new Date() > cierre`) y exige `cierreAnterior`; compras post-cierre quedan contadas en el mes equivocado. | Portar versión mobile (con `hoy` inyectable). |
| A7 | `getSingleCuotaBillingIndex` / `getCreditoBillingStartIndex` | `cuotas.js:146-167` | `cuotas.js:95-130` | Misma causa que A4/A6: depende de fechas crudas e ignora `primeraCuota`. | Portar ambas funciones. |
| A8 | Total del mes (`useCalculations`) / proyección | `utils/proyeccion.js:15-52` (`getGastosMes`: mes actual usa `getCuotasRestantes` + `gastoEntraEsteMes`, no el rango por fecha de compra; "se perdía la última cuota de compras hechas después del cierre") | `hooks/useCalculations.js:22-34` usa `hoyIndex in [compraIndex, compraIndex+cuotas)`; `Dashboard.jsx:173-192` proyección de 6 meses con `fechaCompra <= cierreAnterior` | Última cuota de compras post-cierre se pierde en el total y la proyección de pagos; fijos con `cuotas` tratados distinto. | En `useCalculations` y `Dashboard.pagosProyectados` usar `getGastosMes`/`getCostoMes` (copiar `proyeccion.js`) y `getCreditoBillingStartIndex` como mes de inicio de cuotas. |
| A9 | `montoMensualDeuda` | `cuotas.js:187-197`; usado en `screens/DeudoresScreen.jsx:71,264,297-298`, `DashboardScreen.jsx:207` | no existe; `pages/DeudoresPage.jsx:58-59` suma `d.monto` completo | Deuda en cuotas se cuenta entera en vez de la cuota mensual, y deudas que no entran este mes se suman. | Portar la función y usarla en totales de `DeudoresPage` (líneas 55-61) y en cada fila (monto mostrado, 232). |
| A10 | Compensación neta entre personas | `DeudoresScreen.jsx:260-325` (totales netos por persona+moneda, `compensaciones` por deuda), `components/DeudaCard.jsx:59-95,282-318` (banner + monto neto 1 a 1), `DashboardScreen.jsx:199-209,305-316,400-430` (balance neto por moneda) | no existe; `DeudoresPage.jsx:55-61` totales brutos "A cobrar/A pagar" separados, agrupa por `nombre__esAcreedor` (47) | Si A me debe y yo le debo a A, desktop muestra ambas brutas. Mobile agrupa por `compartidoConUserId || nombre` + moneda y netea. | Portar el `useMemo` de totales y `compensaciones` a `DeudoresPage` y mostrar chip/banner de neto; agrupar por persona sin `esAcreedor` en la key. |
| A11 | Marcar pagada: fecha local y filas ligadas | `deudoresService.js:117-186` (`marcarPagadaConNotificacion`; `toISODate(new Date())`; mi gasto ligado sólo si `gastoEntraEsteMes`; filtra `fecha_deuda`) | `deudoresService.js:111-165` (`toISOString` UTC; marca mi gasto sin chequear si entra este mes); `DeudoresContext.jsx:56-72` | Fecha de pago puede ser el día siguiente de noche; marca gastos en cuotas que todavía no cobran. Sin push al otro. (Desktop sí valida `deudaEntraEsteMes` en el contexto y filtra por user_id - mantener.) | Usar `toISODate`, seleccionar `misGastos` (`id, es_fijo, tipo, fecha, primera_cuota`) y filtrar con `gastoEntraEsteMes` antes del update; opcional insertar en `notifications`. |
| A12 | `pagado` mensual en multi-cuota compartida (`fecha_pago` del mes) | `deudoresService.js:209-214,239-244` y `gastosService.js:288-293,318-323` (`isSameYearMonth(fecha_pago)`) | `deudoresService.js:187` y `gastosService.js:127-144` (`pagado: row.pagado`; gastos ni siquiera exponen `pagado`/`fechaPago`) | En deudas/gastos compartidos en cuotas el "pagado" debe resetearse cada mes; en desktop queda pagado para siempre. | Copiar `isSameYearMonth` y la condición `isMultiCuotaCompartida` en ambos `mapFromDB`; exponer `pagado`, `compartidoConUserId`, `precioNum`. |
| A13 | `configuracionService` upsert parcial | `services/configuracionService.js:17-25,58-83` (`DB_FIELDS`, sólo columnas presentes en el patch); `mapFromDB:46` normaliza etiquetas string a `{nombre,color}` | `services/configuracionService.js:17-25,86-101` (escribe las 11 columnas siempre); `DataContext.jsx:41,98,104,110`, `MainPage.jsx:153`, `ConfiguracionPage.jsx:61` | Un guardado con snapshot viejo pisa etiquetas/presupuestos/fondos (bug de `7b3c376` que el desktop aún tiene; `actualizarModoViaje` ya mitiga sólo modo-viaje). Etiquetas legacy string rompen UI. | Reemplazar `mapToDB` por el esquema `DB_FIELDS` y pasar patches (`{cierre, vencimiento,...}`) desde `actualizarCierre`/settings; agregar normalización de etiquetas. |

## A2. Servicios (otros) (6)

| # | Item | Mobile | Desktop | Qué falta | Fix |
|---|------|--------|---------|-----------|-----|
| S1 | `gastosService.crear` compartido: crea deudas espejo | `services/gastosService.js:48-120` (inserta gasto del otro + `deudaCreador` + `deudaOtro` con `es_acreedor`, `fecha_deuda`, `cuotas`, push) | `services/gastosService.js:36-50` (sólo gasto del otro + `notifications`) | Compartir un gasto desde desktop no genera deudas, así que no aparecen en Deudores ni en el neto. | Portar bloque de deudas; guardar `compartido_con_user_id` (mapToDB:344 mobile) en ambas filas. |
| S2 | Dividir precio | `gastosService.js:27-29` (`gasto.precio / 2`) | `gastosService.js:22-24` (`parsePrecio(gasto.precio) / 2`) | Desktop es mejor (mobile asume número). Sólo informativo: no portar. | n/a (considerar corregir mobile). |
| S3 | `actualizar` propaga a filas ligadas | `gastosService.js:144-187` (copia del otro + deudas de ambos: fecha/cuotas/tipo/medio/moneda) | `gastosService.js:55-92` (sólo inserta otro gasto nuevo -> duplica al reeditar) | Editar gasto compartido en desktop duplica la copia del otro usuario y deja desfasada la cuota. | Portar lógica `previo`/`otroUserId`; no insertar copia si el gasto ya tiene `compartidoConUserId`. |
| S4 | `renombrarEtiqueta` | `gastosService.js:220-231` | no existe (`etiquetasService.js` y `quitarEtiquetaDeTodos`:115) | Renombrar etiqueta en desktop no migra gastos (vínculo por nombre). | Agregar `renombrarEtiqueta` y llamarla desde la edición de etiquetas. |
| S5 | `mapFromDB` gastos campos extra | `gastosService.js:288-316` (`precioNum`, `viajeId`, `viajeNombre`, `compartidoConUserId`, `pagado`, `primeraCuota`) | `gastosService.js:128-143` | Faltan campos usados por A5/A11/A12/S3. | Agregarlos. |
| S6 | Deudas sin fecha (inverso: desktop mejor) | `deudoresService.js:43-45,266` (`fecha_deuda` siempre con fallback hoy) | `deudoresService.js:36-42,73,216` (acepta deuda sin fecha, `eq('fecha_deuda')` condicional en 128-153) y `.eq('user_id')` en update/delete | Mobile quedó atrás en estos dos puntos; no portar a desktop. | n/a (revisar mobile `actualizar`/`eliminar` sin `user_id`, `fecha_deuda` vacío en `marcarPagadaConNotificacion:141,162`). |

## B. UX / validaciones (5)

| # | Item | Mobile | Desktop | Qué falta | Fix |
|---|------|--------|---------|-----------|-----|
| B1 | `CierreChecker` compara por día | `components/CierreChecker.jsx:9-19` (cierre vigente todo el día; `hoy > cierre`) | `components/CierreChecker.jsx:10-16` (`new Date() > new Date('YYYY-MM-DD')`: dispara desde las 21:00 del día de cierre en UTC-3 / a las 00:00 UTC) | Modal "nuevo período" aparece el mismo día del cierre. | Usar `parseISODate` y comparar contra hoy a medianoche local. Idem `MainPage.jsx:184` y `Modal.jsx:788`. |
| B2 | `ActualizarCierreModal`: error visible y fecha local | `components/ActualizarCierreModal.jsx` (usa `toISODate`, muestra error del `validarFechasTarjeta`) | `ActualizarCierreModal.jsx:14-16,49,58-75` (`toISOString`, error genérico "Error al actualizar el cierre") | Mensaje de validación específico y fechas locales. | Usar `toISODate` y `addToast(err.message)`. |
| B3 | `handleChangeCierre` en MainPage | `ActualizarCierreModal` + `sumarDiasHabiles(10)` | `pages/MainPage.jsx:117-153` (suma 10 días corridos y salta domingo/viernes `getDay()===0||5`; cierre anterior = -1 mes con el mismo salto) | Dos algoritmos de vencimiento distintos (días hábiles vs corridos); salto a viernes parece bug (sábado=6). | Unificar con `sumarDiasHabiles(cierre, 10)` + `addMonths(cierre,-1)` y validar con A3. |
| B4 | Estado "Próximo mes" en deuda | `DeudaCard.jsx` (monto 0 / sin acción si no entra) | `DeudoresPage.jsx:240-260` ya tiene badge "Próximo mes" | Ya existe; depende de A6 para ser correcto. | Sólo A6. |
| B5 | Cuotas restantes de gastos fijos | `cuotas.js:138-140` (siempre `'∞'`) | `cuotas.js:73-78` (fijo con `cuotas>1` -> restantes numéricas) | Criterios distintos; `proyeccion.js:54-61` en mobile sí respeta `cuotas` de fijos como período. | Decisión de producto: alinear (probable que desktop sea la referencia y mobile deba usar `period`). |

## C. Estética / tokens (6)

| # | Item | Mobile | Desktop | Diferencia | Fix |
|---|------|--------|---------|------------|-----|
| C1 | Paleta claro | `constants/theme.js:13-35` "Modo Previa": bg `#FBF8F3` cálido, surface `#FFF`, surface2 `#F3EEE4`, texto `#211D2E`, secundario `#726C87`, borde `#E8E1D3` | `styles/base.css:4-44`: bg `#F1F5F9`, texto `#1E293B`, secundario `#475569`, borde `#E2E8F0` (slate frío) | Mobile migró a neutros cálidos; desktop sigue slate. | Opcional: actualizar tokens `--color-bg`, `--color-border`, `--color-text-*` del modo claro a los valores cálidos. |
| C2 | Paleta oscuro | `theme.js:13-35`: bg `#0B0A10`, surface `#18151F`, surface2 `#1F1B2B`, texto `#F3F1FA`, secundario `#9691B0`, borde `#2A2740`, primary dark `#6366F1`/light `#818CF8` | `base.css:62-103`: bg `#0F172A`, surface `#1E293B`, borde `#334155`, texto `#F1F5F9`, primary `#818CF8` | Mobile casi negro violáceo; desktop azul slate. Marca (índigo `#6366F1`, verde `#10B981`, error `#EF4444`, warning `#F59E0B`, info `#3B82F6`) coincide en claro. En oscuro desktop usa variantes más claras (`#F87171`, `#FCD34D`). | Si se quiere paridad: remapear variables en `[data-theme="dark"]`. |
| C3 | Tipografía | `theme.js:49-56,79-91`: Manrope 400-800 + Archivo Black para números grandes (display 34/22); h1 28, h2 22, h3 18, body 15, caption 12 | `base.css:1,129`, `App.css:33,53,183`: Inter (y Poppins en App.css); sin fuente display | Números hero/KPI en Archivo Black sólo en mobile. | Agregar `@import` Manrope + Archivo Black y clase `.num-display` para KPI de Dashboard (opcional). |
| C4 | Radios | `theme.js:71-77`: 6/12/16/24/full | `base.css:57-62`: 6/10/14/20/full | Pequeña diferencia. | Ajustar `--radius-*` a 6/12/16/24 si se busca paridad. |
| C5 | Spacing | `theme.js:58-64`: 4/8/16/24/32 | `base.css:64-74`: escala de 4px (`--space-1..12`) | Equivalentes, desktop más granular. | Sin acción. |
| C6 | Dark mode | `context/ThemeContext.jsx`: `light`/`dark`/`system` (sigue `useColorScheme`), persiste en AsyncStorage | `context/ThemeContext.jsx:6-17`: `light`/`dark` sólo, default `light`, sin seguir `prefers-color-scheme` | Falta modo "sistema". Además `getContrastText` (colorUtils.js) existe sólo en desktop (etiquetas) - mobile podría adoptarlo. | Default `window.matchMedia('(prefers-color-scheme: dark)')` si no hay `localStorage.theme`; añadir opción "Sistema". |

## Resumen de prioridad

1. A1 + A2 + A4-A7 (fechas locales y ciclo de tarjeta): base de todos los cálculos de cuotas; portar `cuotas.js` + `formatters.js` de mobile completos y actualizar los 5 llamadores.
2. A5/A12/S5: mapear `primera_cuota`, `pagado` mensual, `compartidoConUserId` en los servicios.
3. A13: pasar la config a upsert parcial (evita borrado de etiquetas/presupuestos).
4. A9-A11 + S1/S3: deudas (monto mensual, neto, marcar pagada, gastos compartidos con deudas espejo).
5. A3/A8, B1-B3: validaciones de tarjeta y proyección.
6. C1-C6 sólo si se busca paridad visual.

Nota: el código de `cuotas.js` de mobile tiene tests en `src/utils/__tests__/cuotas.test.js` (143 líneas agregadas en 6e700c3); portarlos junto con la lógica. Desktop no tiene tests de cuotas.
