# Propuesta de mejora de interfaz mobile — MyBolucompras

Alcance: `mybolucompras-mobile/src` (screens, components, navigation, theme). Solo lectura, sin código. Fecha: 2026-11-12. Líneas `path:line` marcadas `~` son aproximadas: ubicar por el texto citado.

Resumen: la base visual "Modo Previa" es sólida. Deuda en 5 frentes: accesibilidad, tokens de color/tipografía, feedback (sin toasts), acciones solo por swipe, estados de error/vacío. El reporte de gastos no existe como pantalla; se propone en la sección C.

## A. Problemas de UX por pantalla

### 0. Hallazgos transversales (aplican a varias pantallas)

- T1. Accesibilidad casi nula: solo 14 usos de `accessibilityLabel/Role` en todo `src` (AgregarScreen x2, ConfiguracionScreen x2, ViajeDetailScreen x4, ModoPreviaTabBar x4, ProfileAvatarButton x2). El resto de botones solo-icono (cerrar, borrar, ojo de password, notificaciones, chevrons de mes, flash de camara) no tiene etiqueta ni rol. Mejora: definir un wrapper de boton-icono comun (label obligatorio, area minima 44px) y migrar las pantallas.
- T2. Colores hex hardcodeados fuera del tema: unas 480 ocurrencias; peores AgregarScreen (45), LoginScreen (32), GastoCard (28), EditarGastoModal (25), ConfiguracionScreen (22), AgregarDeudaModal (21), OnboardingFlow (18). Quedan restos de la paleta slate anterior (`#0F172A`, `#1E293B`, `#F8FAFC`, `#475569`, `#94A3B8`, `#EEF2FF`, `#2d1010`, `#FEF2F2`) que chocan con la paleta calida "Modo Previa" de `theme.js`. Mejora: agregar tokens semanticos (placeholder, inputBg, errorBg, successBg, overlay, accentOrange) y reemplazar.
- T3. Tipografia: hay `fontWeight` + `fontSize` sueltos (9, 10, 11 px) en vez de `typography.*`; no se usa `fonts.*` con pesos (se mezcla `fontWeight:'800'` con Manrope). Tamanos 9-11 px en badges/labels son ilegibles con fuente grande del sistema. Mejora: minimo 12 px (caption) y completar la escala (caption pequeno, overline, button).
- T4. Sin sistema de feedback ligero: no existe ningun toast/snackbar. Todo exito/error pasa por `showModal` (modal bloqueante) o por nada. Acciones frecuentes (borrar, marcar pagado, guardar) deberian confirmar con toast + "Deshacer".
- T5. Swipe sin alternativa visible: borrar/pagar en `GastoCard`, `DeudaCard`, `PendienteGastoCard`, `PendienteCompraCard`, `NotificationRow`, `ViajeGastosTab` y "pagar todo" en `PersonaGroupCard` solo existen via gesto con `PanResponder` propio (no `Swipeable`/Gesture Handler); no hay menu "...", ni long-press, ni pista visual de que se puede deslizar, y lectores de pantalla no pueden accionarlos. Mejora: afordancia (icono "..." o chevron), `accessibilityActions`, y unificar en un unico componente de fila deslizable (hoy hay 6 copias con anchos 68/80/90/160 distintos).
- T6. Touch targets <44 px muy frecuentes: iconos con `padding:4` y `hitSlop` 8-10 (notifBtn, monthNavBtn, close de modales, eyeBtn, trash en OCR). Detalle por pantalla abajo.
- T7. Errores silenciosos: `.catch(() => {})` en Dashboard:43, `catch (e) {}` en NotificationsModal:132, `console.error` solo en NotificationsModal:114; ninguna lista (Gastos, Deudores, Viajes, Notificaciones) tiene estado de error con "Reintentar".
- T8. Teclado: en Android `AgregarScreen:447`, `EditarGastoModal:161`, `AgregarDeudaModal:154` pasan `behavior={undefined}` (depende de `adjustResize` del manifest, no verificado); `Login/Onboarding` usan `'height'`. Modales sin `KeyboardAvoidingView`: bulk OCR de AgregarScreen:803, NotificationsModal, CrearEtiquetaModal, RegistrarPagoModal. Faltan `returnKeyType`/`onSubmitEditing`/refs para encadenar campos casi en todos los formularios.
- T9. Consistencia de encabezado: titulo de pantalla usa `typography.h2` en Dashboard/Gastos/Deudores/Config/Agregar pero `h3` en Viajes (`ViajesScreen:123`) y 30 px hardcodeado en ViajeDetail (`:267`). Titulos distintos al nombre del tab ("Deudas" vs tab "Deudores", "Mis Viajes" vs "Viajes", "Mis gastos" vs "Gastos").

### 1. LoginScreen (`src/screens/LoginScreen.jsx`)

1. `:300,316,334,344,381,391` icono y placeholder con `#475569/#94A3B8` hardcodeado; `#94A3B8` sobre blanco ~2.6:1 y `#475569` sobre `surface.dark` ~2.4:1 (falla AA). Mejora: token placeholder con contraste >=4.5:1.
2. `:343,390` boton ojo (`eyeBtn` `:613`) sin `accessibilityLabel` ni ancho minimo; area ~26x42. Mejora: label "Mostrar/Ocultar contrasena", 44x44.
3. `:317-326,335-342` sin `autoComplete`/`textContentType` (email, password, newPassword) ni `returnKeyType/onSubmitEditing`: el gestor de contrasenas no rellena y Enter no avanza/envia. Mejora: agregar hints de autocompletado y encadenar foco hasta enviar.
4. No hay "Olvide mi contrasena" visible en modo login (solo se sugiere dentro de un modal en `:110`). Mejora: link directo bajo el campo contrasena.
5. `:399` boton principal sin `accessibilityRole`, y mientras `loading` no hay texto de estado; error de login solo via modal. Mejora: mensaje inline bajo el formulario ademas del modal.
6. `:413-420` `switchBtn` con `paddingVertical: 8` -> alto ~34px (<44). Mejora: mas padding vertical.
7. `:289` `appName` con `fontSize:28/fontWeight:'800'` hardcodeado en lugar de `typography`/`fonts.extrabold` (lo mismo en BiometricLock `:fontSize 26`). Mejora: unificar marca en un estilo comun.
8. `:348-366` medidor de fuerza usa color/label solo (sin texto accesible); `#1E293B/#E2E8F0` hardcodeados.

### 2. OnboardingFlow (`src/screens/OnboardingFlow.jsx`)

1. `:309-318` el icono grande por paso esta mal mapeado: hay 6 pasos (Fondos, Fechas, Moneda, Medios, Apariencia, Biometria) pero la cadena ternaria solo cubre 5 y el paso 4 (Apariencia) y el 5 (Biometria) muestran ambos `lock-closed-outline`; Apariencia no tiene icono propio. Mejora: icono por paso desde el propio array STEPS.
2. No hay boton "Atras" (solo `next` `:39`); un error en un paso obliga a avanzar o a Omitir. Mejora: boton volver y paso N de M textual.
3. `:295` "Omitir" (`skipBtn` `:337`, padding 12x6 -> ~30px alto) por debajo de 44px; `:338` color `#94A3B8/#64748B` hardcodeado. Mejora: area 44px y token.
4. `:292` barra de progreso sin `accessibilityRole="progressbar"`/valor; solo visual.
5. `:272-276` `Switch` con `trackColor` false `#334155` fijo; sin label asociado ni accesibilidad; texto "Biometria no disponible" sin alternativa (el paso se muestra igual). Mejora: saltear el paso si no hay biometria.
6. `:123` input de fondos `decimal-pad` sin formato de miles ni moneda visible; el usuario no ve que es ARS.
7. `:279` y demas `primaryBtn` sin estado disabled visual consistente ni `accessibilityRole`.
8. `:302` KAV con `'height'` en Android puede dejar espacios en blanco; contenido centrado en ScrollView alineado `center` sin `flexGrow`.

### 3. BiometricLockScreen (`src/screens/BiometricLockScreen.jsx`)

1. `:23-26` si el usuario cancela (`user_cancel`) no se muestra nada: queda solo el boton; aceptable pero sin mensaje de que debe tocar para reintentar. Mejora: texto de ayuda tras cancelar.
2. No hay fallback a PIN/contrasena del dispositivo ni contador de intentos; si la biometria falla el unico escape es "Cerrar sesion" (destructivo). Mejora: boton "Usar PIN del dispositivo".
3. `signOutBtn` (`:~95`) texto pequeno, sin confirmacion, sin `accessibilityRole`; cerrar sesion con un toque desde el lock es riesgoso.
4. `backgroundColor: '#EEF2FF'` (iconWrap), `#2d1010/#FEF2F2/#7f1d1d/#FECACA` hardcodeados (errorWrap). Mejora: tokens de estado.
5. `:79` el icono de huella decorativo de 72px no es tocable: el usuario espera tocarlo para reintentar. Mejora: hacerlo pulsable o indicarlo.
6. Auto-prompt en `useEffect` sin foco cuando la app vuelve de segundo plano multiple: verificar que no re-dispare dialogos duplicados.

### 4. DashboardScreen (`src/screens/DashboardScreen.jsx`)

1. `:~176-189` `notifBtn` `padding:4` + icono 20 -> ~28px (<44); sin `accessibilityLabel` ("Notificaciones, N sin leer"). Mejora: 44px + label con contador.
2. `:~196-218` `monthNavBtn` `padding:4` + icono 18 + hitSlop 10 -> ~46 efectivo pero hit visual 26; chevron "siguiente" se pinta `transparent` cuando esta deshabilitado (`esMesLimite`): el boton invisible sigue ocupando espacio y un lector lo anuncia. Mejora: ocultar por completo o mostrarlo atenuado.
3. `:43` `.catch(() => {})` ignora error de conteo de no leidos; el badge puede quedar en 0 sin avisar.
4. `:~210` `'#F97316'` (mes futuro) texto naranja sobre fondo `#FBF8F3` ~2.8:1; y `:504` `lbl` 10px con el mismo color y `opacity .8`. Mejora: token `warning` mas oscuro en light y min 12px.
5. `:537` `fontSize: 9`, `:504` 10px en las tarjetas de "proximo mes": ilegible.
6. Sin estado de carga/vacio/error global: se calcula todo con `useMemo` aunque `gastos` este cargando; un usuario nuevo ve tarjetas en cero sin CTA "Agregar primer gasto". Mejora: skeleton inicial y estado vacio con accion.
7. `:373,390` `numberOfLines={1}` en objeto mas caro y etiquetas de barras sin `ellipsizeMode` ni accesibilidad: nombres largos se cortan sin forma de verlos completos.
8. `:478,509` `adjustsFontSizeToFit` en montos: la altura/tamano cambia entre tarjetas vecinas (inconsistencia visual) y con numeros grandes cae a ilegible.
9. Pantalla scrollea muchas tarjetas con jerarquia plana despues del hero (`GastoCreditCard`): no hay encabezados de seccion que expliquen deuda neta, etiquetas, historial. Mejora: titulos de seccion con tipografia `h3` y espaciado `lg`.
10. `ScrollView` sin `RefreshControl` (a diferencia de Gastos/Deudores/Viajes): no se puede actualizar tirando. Mejora: agregar.

### 5. GastosScreen (`src/screens/GastosScreen.jsx`)

1. `:~237-250` `mesChip` `paddingVertical:7` + icono 13 -> ~28px (<44); texto "Todos"/mes ambiguo (alterna entre "Todos" y el nombre del mes; el estado activo solo cambia color). Mejora: etiqueta "Solo <mes>" / "Todos los meses" y 44px.
2. `:~254-271` tabs Variables/Fijos: `paddingVertical:8`, icono 14, texto 12-13 -> ~34px de alto; sin `accessibilityRole="tab"`/`selected`. Mejora: 44px y roles.
3. `:~273` `FilterBar` solo busca texto: no hay filtro por etiqueta/medio/banco/estado pagado aunque existen en los datos; el chip de mes es el unico filtro. Mejora: chips de filtro colapsables o un modal de filtros.
4. `FilterBar.jsx:22-34` sin `accessibilityLabel`, el boton limpiar sin label, sin `returnKeyType="search"`.
5. `:~225-240` estado vacio: usa emoji `📭` y texto; no distingue "no hay gastos este mes" de "no hay gastos"; sin CTA para agregar el primero. Mejora: boton "Agregar gasto".
6. No hay estado de error de red (solo skeleton/lista): si la query falla se ve "No hay gastos registrados" (engañoso).
7. `:100-125` acciones de borrar/pagar abren modal de confirmacion pero luego no hay feedback de exito ni deshacer (T4). El count junto al titulo (`s.count`) es un numero suelto sin contexto.
8. Lista mezcla `PendienteGastoCard` y `GastoCard` sin separadores/encabezado de seccion: el usuario no distingue "detectados por notificacion" de gastos confirmados.

### 6. AgregarScreen (`src/screens/AgregarScreen.jsx`, 1410 lineas)

1. Archivo monolitico: formulario, OCR/camara, modal bulk, selectores y estilos en un solo archivo; 45 hex hardcodeados. Mejora: dividir en secciones/componentes (cabecera, monto, comparticion, detalles, OCR) para poder mantener consistencia.
2. `:459-466` boton cerrar: label ok, pero `Ionicons size 22` + hitSlop 10 -> ~42px; el titulo "Nuevo gasto" no cambia cuando llega `pendiente` (compra detectada) ni indica el origen.
3. `:469` `scanBtn` sin `accessibilityLabel`; durante `isScanning` solo overlay `:749`, sin cancelar.
4. `:475-480` "Eliminar registro detectado" es un boton destructivo prominente al inicio del form (riesgo de toque accidental) y sin separacion visual. Mejora: moverlo a menu secundario.
5. `:482-562` cuatro variantes de banner de viaje (cargando / FAB / 1 activo / 2+) con colores `#10B981`, `#10B98112` hardcodeados; el toggle ON/OFF (`:501-512`) mide ~40x28 (<44) y no usa `Switch` ni `accessibilityRole="switch"`. Mejora: componente unico + switch nativo.
6. `:544-559` selector de viaje como radios hecho a mano, sin `accessibilityRole="radio"`; fila sin altura minima definida.
7. `:576-591` monto con `autoFocus`: abre el teclado siempre al entrar, tapando contexto; `placeholderTextColor '#3A3652'/'#D8CBAE'` casi invisible (contraste ~1.5:1). Falta indicador de error en rojo si el monto es 0 (la validacion es solo por modal `:209-215`).
8. `:604-612` Categoria + `:614-670` bloque "Compartir gasto": busqueda por email con `TextInput` sin `keyboardType="email-address"` (`:621-628`) y `searchBtn` solo icono sin label; boton quitar usuario `:639` (icono 20, sin hitSlop) ~20px.
9. `:643-651` contactos recientes como pills sin altura minima; `modeBtn` (Dividir/Mismo monto) sin roles.
10. `:675-680` toggle "Mas detalles": buena decision de jerarquia (progressive disclosure), pero fecha/medio/banco/cuotas quedan ocultos: si el medio por defecto es incorrecto el usuario puede guardar un gasto mal categorizado sin verlo. Mejora: mostrar un resumen de los valores por defecto en una linea ("Hoy · Efectivo · Debito") junto al toggle.
11. `:710,713` inputs numericos hardcodean `placeholderTextColor '#475569/#94A3B8'`, labels "Rep en el mes" / "Periodo en meses" ambiguos y abreviados. Mejora: copy claro ("Repeticiones por mes", "Duracion (meses)") y ayuda.
12. `:737` boton "Guardar gasto" al final del ScrollView: en formularios largos queda fuera de pantalla; no hay barra de accion fija. Mejora: boton sticky inferior.
13. `:759-800` modal de camara: sin `onRequestClose` (el back de Android no cierra), botones sin label, cerrar `padding 8 + icono 28` ok pero flash `padding 10 + 24`; viewfinder fijo 280x400 no se adapta a pantallas chicas; `#FFD700` hardcodeado.
14. `:803-910` modal de revision OCR: sin `onRequestClose`, sin KAV, filas con `TextInput` sin placeholder/label y boton basura (`:884`) 20px sin hitSlop; `next[idx].objeto = v` muta estado previo (riesgo de re-render erroneo); el boton de confirmar tiene `backgroundColor '#1e293b'/'#f1f5f9'` como primario (parece secundario).
15. `:1125` dropdown con `ScrollView nestedScrollEnabled` dentro del ScrollView principal: en Android el scroll interno compite con el externo y se corta; `SelectRow` como lista desplegable en lugar de bottom sheet.
16. `:275-277` exito: modal "¡Guardado!" bloquea y obliga a tocar para continuar; no ofrece "Agregar otro". Mejora: toast + permanecer / opcion rapida.

### 7. EditarGastoModal (`src/screens/EditarGastoModal.jsx`)

1. `:207` la fecha es un `TextInput` numerico libre (`keyboardType="numeric"`), mientras Agregar usa `DatePickerField`. Inconsistencia y riesgo de formatos invalidos. Mejora: reutilizar el mismo selector de fecha.
2. `:415` `input` usa `#0F172A/#F8FAFC` (paleta antigua) distinta de AgregarScreen; mismos placeholders `#475569/#94A3B8` (`:207,219,223`).
3. `:219,223,238` campos `cantidad`/`cuotas` duplicados con distinto contexto y sin etiqueta clara; `:238` input sin placeholder ni texto de ayuda.
4. `:398` dropdown `ScrollView nestedScrollEnabled` con `maxHeight:160` y `zIndex` dentro de scroll principal (mismo problema que Agregar).
5. `:447` `sharedBadgeText` 10px.
6. Sin confirmacion de "cambios sin guardar" al cerrar; sin boton eliminar dentro del modal (solo por swipe en lista).
7. Se presenta como modal/pagina completa pero su titulo/cierre no usan el mismo encabezado que Agregar (diferente jerarquia). Mejora: header comun para pantallas de formulario.

### 8. DeudoresScreen (`src/screens/DeudoresScreen.jsx`)

1. `:433-439` boton "+" (`addBtn`, ~36px, `:573`) <44px y sin label; titulo "Deudas" (`:425`) distinto del tab "Deudores".
2. `:466-506` tres tabs (Deudores/Mis deudas/Pagadas) con `paddingVertical` pequeno ~34px, iconos 14, sin roles; con textos largos puede truncar en pantallas chicas.
3. `:444-464` tarjetas de total muestran una linea por moneda; `totalLabel` 10px (`:586`). La tarjeta se oculta si no hay deudas: el cambio de layout provoca saltos al cambiar de tab.
4. `:508-519` buscador propio (no reutiliza `FilterBar`), `placeholderTextColor '#475569/#94A3B8'`; funcional distinto al de Gastos.
5. `:413` en estado de carga el unico indicador es el texto "Cargando..." dentro del empty state (no skeleton como Gastos). Mejora: `LoadingSkeleton`.
6. `:537-546` CTA "Agregar deudor" solo en tab Deudores; en "Mis deudas" y "Pagadas" el vacio no tiene accion.
7. `:109-117` accion de grupo "Pagar todo" solo por swipe (T5), 90px de ancho, `fontSize:11` en dos lineas.
8. `DeudaCard.jsx:354-392` badges de 10-11px, `recordatorioText` 10px en naranja `warning` sobre claro (contraste ~2.1:1), acciones 80px solo texto 11px. Mejora: texto >=12px y colores con contraste.
9. `:333-380` varias confirmaciones por modal con copy inconsistente ("Confirmas" sin tilde vs "¿Confirmás?" en otras pantallas; voseo mezclado con neutro). Mejora: guia de copy.

### 9. AgregarDeudaModal (`src/screens/AgregarDeudaModal.jsx`)

1. Duplica casi todo el formulario de Agregar (monto, selector de usuario por email, cuotas) con otros estilos (21 hex).
2. `:220` `numberOfLines={2}` en descripcion sin `multiline` explicito/altura; `:308,326,336` tres inputs `number-pad` sin label visible suficiente (cuotas, dia, recordatorio).
3. `:368-370` buscar usuario por email con boton de lupa que se activa con submit del teclado; sin feedback de "buscando" claro ni estado "encontrado" persistente.
4. `:545` `fontSize:11` en labels; `:564,574,623` colores `#fff` sueltos.
5. Boton guardar al final del scroll (no sticky) y sin confirmar descarte de cambios.

### 10. ConfiguracionScreen (`src/screens/ConfiguracionScreen.jsx`)

1. `:293-301` boton volver con label OK pero `backBtn` ~22px +hitSlop 10; coherente con otros? ViajeDetail usa texto "Mis Viajes", Config usa solo chevron.
2. `:317-481` seis `AccordionSection` abiertas/cerradas de forma desigual (`defaultOpen` en Apariencia, Etiquetas, Fondos): el estado abierto no persiste entre visitas y no hay indice. Mejora: agrupar por categorias con resumen de valor actual en la cabecera.
3. `:325-337` selector de tema (`themeBtn`) sin roles `radio`; el cambio es inmediato pero no hay confirmacion visual mas alla del color.
4. `:346-370` selector de moneda como dropdown inline dentro del scroll; sin `accessibilityRole`.
5. `:381-388,402-409` pills de medios/bancos: `togglePill` guarda al instante (toggleMedio/toggleBanco) sin feedback ni undo; permite deshabilitar un medio usado por gastos existentes sin advertir.
6. `:426-440` chip de etiqueta anida `TouchableOpacity` dentro de `TouchableOpacity` (editar + borrar): el borde de la "x" es ~16px (hitSlop 6 -> ~28px), toque accidental frecuente; sin confirmacion visible mas alla de `handleEliminarEtiqueta`.
7. `:468-481` campo de fondos con `#475569/#94A3B8`, boton "Actualizar fondos" con modal de exito (`:205`), sin formateo del valor actual al editar.
8. `:126-137` el toggle de "deteccion automatica de compras" explica el permiso solo en un modal; la pantalla no muestra estado actual claro (activo/inactivo) con el mismo patron que otros switches. Mejora: fila con `Switch` y subtitulo explicativo.
9. `:128-129` el texto indica ruta manual de Ajustes en Android; sin boton para abrir los ajustes directamente en el caso de desactivar.
10. 766 lineas con 22 hex, tipografia mezclada (`typography.body` y `fontSize` sueltos).

### 11. Notificaciones (`src/screens/NotificationsModal.jsx`) y PendientesComprasScreen

1. `:180` `Modal` sin `onRequestClose` (back de Android no lo cierra) ni cierre al tocar el overlay.
2. `:185` `closeBtn padding:4` + icono 24 -> 32px (<44), sin label.
3. `:114,132` errores silenciados (`console.error`, `catch (e) {}`); `handleMarkAsRead` falla sin feedback.
4. `:190-205` empty state con `#334155/#CBD5E1` hardcodeado; sin estado de error ni pull-to-refresh.
5. Marcar como leida ocurre al tocar la fila; no hay "Marcar todas como leidas" ni agrupacion por fecha; borrar solo por swipe (T5).
6. `:69,87` titulos `numberOfLines={1}` cortan nombre de comercio ("Compra detectada: ...") — se pierde el dato relevante. Mejora: 2 lineas o mostrar monto primero.
7. `:213-220` overlay oscuro fijo, `height:'80%'`: en pantallas chicas o teclado abierto no se adapta.
8. `PendientesComprasScreen.jsx:39` empty simple; `PendienteCompraCard` repite el patron swipe-only (T5). Pantalla duplicada funcionalmente con las notificaciones tipo `pendiente`: dos entradas para lo mismo. Mejora: un solo lugar.

### 12. Viajes: lista (`src/screens/ViajesScreen.jsx`) y componentes

1. `:80-99` `FlatList data={[]}` con todo en `ListHeaderComponent`: se pierde virtualizacion y el empty se renderiza dentro del header; carga (`loading`) no muestra skeleton, solo pantalla vacia hasta que carga.
2. `:68-75` boton "Nuevo" padding vertical 8 -> ~34px; sin label.
3. `:123` titulo `h3` y emoji en el texto "Mis Viajes ✈️" (inconsistente con otros titulos, T9). `:63` pluralizacion manual.
4. `:88-95` empty state sin boton "Crear viaje" (solo texto). Mejora: CTA.
5. `:98` `RefreshControl` sin `tintColor`/`colors` del tema (otras pantallas si).
6. `:127` `sectionTitle` en mayusculas con `captionMed` 12px; `ViajeCard` (78 lineas) sin `accessibilityRole`; toca para ver detalle pero archivados abren modal resumen (comportamiento distinto sin pista visual).
7. `CrearViajeModal.jsx` (14 hex), `EditarViajeModal`: usan KAV pero fecha/participantes con `ParticipantesPicker` sin estado vacio ("agregar participante" sin resultados).
8. `ViajeOpcionesSheet`/`EliminarViajeModal`/`CerrarViajeModal`: acciones destructivas en hoja con colores hex propios (`CerrarViajeModal` 9 hex); `RegistrarPagoModal.jsx:102` handle `#CBD5E1` hardcodeado (drag handle decorativo sin gesto real).

### 13. Viaje detalle (`src/screens/ViajeDetailScreen.jsx`) y tabs

1. `:53-61,61` `if (!viaje) return null` muestra pantalla en blanco si el viaje no existe o falla la carga (sin error ni "Volver").
2. `:70-73` boton atras con texto "Mis Viajes" (hardcode 15px `:250`), sin `accessibilityLabel`/hitSlop; `:252-257` `iconBtn` 30x30 (<44), hitSlop 8 -> ~46 efectivo pero visual 30.
3. `:75-83` boton "Ir al inicio" (home) junto al menu: dos formas de salir (back y home) mas el gesto; el home es poco usual en un stack. Mejora: eliminar o justificar.
4. `:192` gradiente `#6366F1/#4338CA` hardcodeado; `:25` paleta de participantes con hex fijos; `:285,295` textos 10px y `rgba(255,255,255,0.5)` sobre indigo (contraste ~2.5:1).
5. `:103-110` badge 9px (`:275`) ilegible.
6. `:150-173` tabs segmentados (`segTab`) sin `accessibilityRole="tab"`/`selected`; usan `adjustsFontSizeToFit minimumFontScale 0.7` (texto de 9-10 px en pantallas chicas); no hay swipe horizontal entre tabs ni se recuerda la tab al volver.
7. Header ocupa gran parte de la pantalla (titulo 30px + avatares + dos stat cards + segmentado) y el contenido de los tabs queda en el tercio inferior; no colapsa al scrollear. Mejora: header colapsable/sticky.
8. `:39` `useFocusEffect(refetch)` cada vez que se enfoca: parpadeo de datos viejos sin indicador salvo `isRefetching` en pull.
9. `ViajeGastosTab.jsx:61` swipe-only para borrar (T5), `DELETE_WIDTH 68`; `:30` "Sin fecha" ok; `:199-202` empty minimo sin CTA "Agregar gasto del viaje".
10. `ViajeBalanceTab.jsx`: colores hex (10) para deuda/credito: significado solo por color (daltonismo); `RegistrarPagoModal` (120 lineas) sin teclado/KAV ni validacion de monto visible.
11. `ViajeNotasTab.jsx:176` empty por checklist ok; usa `Alert.alert` nativo (2 usos) mezclado con `AppModal` (inconsistencia visual y de copy). Igual `ViajeCalendarioTab` y `AgregarActividadModal` (`Alert.alert`).
12. `ViajeCalendarioTab.jsx:220` "Sin actividades para este dia" sin boton para agregar; el calendario es propio (284 lineas) sin etiquetas de accesibilidad por dia.
13. `ImagenGaleriaModal.jsx:130` "Sin imagen (usar gradiente)" con 12 hex; sin estado de carga/error de imagen.
14. `ViajeResumenModal.jsx:178` "No hay gastos registrados" sin estilo de empty comun.

### 14. Modales comunes y componentes compartidos

1. `AppModal.jsx:33,75` `Modal` con `onRequestClose` correcto, pero 15 hex; boton cerrar 40x40 (`:232-233`, <44); sin `accessibilityViewIsModal`/foco inicial; `type` solo cambia icono/color (sin sonido/haptic). Mejora: tokens y 44px.
2. `useModal` obliga a modal para cualquier mensaje (T4): exito de guardado, errores de validacion de campo y confirmaciones usan el mismo componente intrusivo.
3. `CrearEtiquetaModal.jsx:181-193` selectores de color 28px y 34px (<44, muy juntos); sin nombre accesible para cada color; 10 hex.
4. `ActualizarCierreModal.jsx` (228), `ModoViajeModal.jsx` (303), `ProyeccionModal.jsx:194` (boton 36px): modales largos sin footer fijo, y `ProyeccionModal.jsx:34` empty de una linea.
5. `DateTimeField.jsx` y `DatePickerField` (en Agregar) conviven: dos selectores de fecha distintos. Mejora: unificar en `common/DateTimeField`.
6. `LoadingSkeleton.jsx` existe pero solo lo usa Gastos; Dashboard, Deudores, Viajes, Notificaciones usan texto, spinner o nada.
7. `EtiquetaSelector.jsx` (88 lineas): chips con scroll horizontal sin indicador de mas elementos; crear etiqueta abre modal anidado.
8. `GastoCard.jsx:125,140,350,362` textos 9-11px, 28 hex; el precio "cuota/total" duplica numeros en la misma fila (jerarquia confusa en gastos cuotados). `GastoCreditCard.jsx` (305 lineas) tarjeta hero con 12 hex y numeros `adjustsFontSizeToFit`.
9. `ModoPreviaTabBar.jsx` bien etiquetado (4 labels), pero el FAB central "Agregar gasto" flota sobre el contenido: `TAB_BAR_CLEARANCE=90` fijo puede quedar corto con fuente grande o en pantallas con gesto de navegacion. Verificar tapado del ultimo item.
10. `ProfileAvatarButton.jsx` 30px por defecto (usado en todos los headers): label ok, pero area tactil 30px; mejorar a 44px con hitSlop.

### 15. Navegacion (`App.js`, `src/navigation/navigationRef.js`)

1. `App.js:119-130` 4 tabs (Dashboard, Gastos, Viajes, Deudores) + FAB Agregar; Configuracion solo accesible por el avatar de cada header (no es obvio) y Notificaciones solo desde Dashboard. Mejora: acceso a Notificaciones desde mas pantallas o badge en avatar.
2. Sin `linking` (deep links) configurado en el contenedor: las notificaciones push/detecciones no abren la pantalla destino (se usa `navigationRef.navigate` imperativo, `navigationRef.js:5-8`, que se ignora silenciosamente si no esta `isReady`). Mejora: configurar linking y encolar navegaciones pendientes.
3. `App.js:162-199` `gestureEnabled: true` solo en algunas pantallas del `AuthStack`; Agregar/EditarGasto como modales a pantalla completa sin indicador de cierre uniforme (Agregar usa X, Config usa chevron, ViajeDetail usa texto). Mejora: patron de header consistente.
4. `headerShown:false` en todo: cada pantalla reimplementa su cabecera con espaciados distintos (`paddingTop spacing.sm` vs `insets.top+12`). Mejora: componente `ScreenHeader`.
5. Flujo Login -> Onboarding -> Lock -> Main sin transiciones/estado de carga entre ellos (ver pantalla en blanco potencial mientras se resuelve sesion).


## B. Mejoras priorizadas (impacto A/M/B · esfuerzo B/M/A)

Orden sugerido: quick wins (impacto A, esfuerzo B: filas 6, 7, 11, 12, 13, 14, 15) → fundaciones (1, 2, 3, 4) → deuda grande (5, 8) → resto.


| # | Mejora | Pantallas | Impacto | Esfuerzo |
|---|--------|-----------|---------|----------|
| 1 | Sistema de toast/snackbar con "Deshacer" y reemplazar modales de exito | Todas | A | M |
| 2 | Alternativa visible a swipe (menu "...", accessibilityActions) y componente unico de fila deslizable | Gastos, Deudores, Notificaciones, Viajes | A | M |
| 3 | Estados de error con "Reintentar" en listas y eliminar catch silenciosos | Gastos, Deudores, Viajes, Notificaciones, Dashboard | A | M |
| 4 | Pasada de accesibilidad: wrapper de boton-icono con label y 44px, roles tab/radio/switch | Todas | A | M |
| 5 | Tokens de color/tipografia (placeholder, inputBg, estados) y eliminar hex y fontSize 9-11 | Todas | A | A |
| 6 | Corregir contraste de placeholders (#475569/#94A3B8), naranja #F97316 y blancos translucidos | Login, Agregar, Editar, Deudores, Dashboard, ViajeDetail | A | B |
| 7 | Touch targets minimos 44px (chips, tabs, notif, +, close, eye, trash, selectores de color) | Todas | A | B |
| 8 | Boton guardar sticky + dividir AgregarScreen en secciones/componentes | Agregar, Editar, AgregarDeuda | M | A |
| 9 | Unificar selector de fecha (reutilizar DateTimeField en Editar) y copy de campos (Rep en el mes, etc.) | Agregar, Editar | M | B |
| 10 | KAV Android coherente, encadenar foco/returnKeyType, KAV en modal OCR y otros modales | Agregar, Editar, Deuda, OCR, Login | M | M |
| 11 | Onboarding: boton Atras, iconos por paso (Apariencia mal mapeada), saltear biometria si no hay | Onboarding | M | B |
| 12 | Login: autocomplete/textContentType, "Olvide mi contrasena", error inline | Login | M | B |
| 13 | BiometricLock: fallback PIN y confirmar cierre de sesion | BiometricLock | M | B |
| 14 | Estados vacios con CTA (Gastos, Viajes, Deudores misdeudas/pagadas, tabs de Viaje) y skeleton unificado | Varias | M | B |
| 15 | `onRequestClose`/cierre por overlay en NotificationsModal y modal camara/OCR | Notificaciones, Agregar | M | B |
| 16 | Header colapsable en ViajeDetail y swipe entre tabs; manejar `!viaje` con pantalla de error | ViajeDetail | M | M |
| 17 | Reemplazar `Alert.alert` por AppModal/toast en tabs de Viaje | Viajes | B | B |
| 18 | Configurar deep links (`linking`) y cola de navegacion para `navigationRef` | Navegacion | M | M |
| 19 | Componente `ScreenHeader` comun (titulo h2, back/close, acciones) y alinear titulos con tabs | Todas | M | M |
| 20 | Filtros adicionales en Gastos (etiqueta, medio, pagado) y RefreshControl en Dashboard | Gastos, Dashboard | M | M |
| 21 | Configuracion: resumen de valores en acordeones, switch para deteccion de compras, advertir al deshabilitar medios usados | Configuracion | B | M |
| 22 | Unificar Pendientes y Notificaciones (dos entradas para lo mismo) | Notificaciones, Pendientes | B | M |


## C. Rediseño pantalla de Reporte de gastos

Hoy no existe pantalla de reporte. Lo más parecido es `DashboardScreen.jsx` (hero `GastoCreditCard`, etiquetas ARS-only, historial 6 meses) y `GastosScreen.jsx` (lista + búsqueda). `FilterBar.jsx` solo busca texto. Propuesta: pantalla nueva `Reporte` en el `AuthStack` (pantalla completa, como Config), abierta desde un link "Ver reporte" en el Dashboard bajo el hero y desde el header de Gastos. No agrega tab: la barra ya tiene 4 destinos + FAB.

### C.1 Restricciones técnicas
- Instalado: `View`, `Animated` (RN core), `expo-linear-gradient`, `@expo/vector-icons`, `gesture-handler`, `safe-area-context`, `datetimepicker`.
- NO instalado: `react-native-svg`, libs de charts, skia, reanimated (verificado en `node_modules`). Sin líneas/curvas/donut reales. Todos los gráficos = barras con `View` (ancho/alto proporcional), degradé con `LinearGradient`, entrada con `Animated.timing`.
- Datos ya resueltos por utils: `getGastosMes`, `getCostoMes`, `calcularTotalesPorMoneda`, `getRangoMeses`, `formatAmountShort` (`src/utils/proyeccion.js`); ciclo de tarjeta en `utils/cuotas.js`. El reporte reutiliza esto, no recalcula (evita divergir del Dashboard).

### C.2 Layout (un solo ScrollView, de arriba a abajo)

1. **Header** (`ScreenHeader` común, mejora 19): atrás, título "Reporte", acción "Exportar" (fase 3).
2. **Selector de período** (sticky): chips `Este mes` · `3 meses` · `6 meses` · `Año` · `Personalizado`. Con "Este mes" aparecen chevrons ‹ Nov 2026 › (mismo `mesSel` del Dashboard, tope +6 meses). "Personalizado" abre `datetimepicker` desde/hasta. Chips ≥44px de alto.
3. **Barra de filtros activos** (sticky, scroll horizontal): botón "Filtros (n)" + chips removibles de lo aplicado ("Comida ✕", "Crédito ✕"). "Filtros" abre bottom sheet (C.3).
4. **Selector de moneda** (segmentado ARS | USD, solo si hay >1 moneda con gastos). Todo el reporte es de UNA moneda a la vez; nunca se mezclan montos. Si hay otra moneda, línea "También gastaste US$ X" tocable.
5. **KPI hero**: total del período en Archivo Black (`display`), delta vs período anterior (▲/▼ + % + color, con texto además del color), subtítulo "vs Oct". Debajo 3 mini-KPIs: Promedio mensual · Gasto diario promedio · Mayor gasto (nombre a 2 líneas).
6. **Tendencia mensual** (gráfico 1, columnas apiladas): una columna por mes del período (máx 12; scroll horizontal si más). Apilado por tipo: Fijos (primary) / Cuotas (info) / Variables (accent), alto proporcional al máximo. Mes seleccionado resaltado, resto opacidad .55. Línea de promedio = `View` de 1px posicionada absoluta. Tap en columna → tooltip fijo (mes, total, desglose) y filtra el resto del reporte a ese mes. Eje Y solo con 2 etiquetas (máx y 0) vía `formatAmountShort`.
7. **Distribución por etiqueta** (gráfico 2, ranking de barras horizontales): top 6 + "Otras". Fila = color/emoji de etiqueta, nombre, barra con `LinearGradient` del color de la etiqueta (ancho = monto/máx), monto y % del total. Orden descendente. Tap → drill-down (C.4). Reemplaza `porEtiqueta`/`maxEtiqueta` del Dashboard, hoy ARS-only.
8. **Cómo pagaste** (gráfico 3, barra segmentada 100%): una barra horizontal dividida en Efectivo / Débito / Crédito / Transferencia (por `medio`/`tipo`), leyenda debajo (color + % + monto). Hace de "donut" sin SVG. Segmentos <4% van a "Otros".
9. **Compromisos futuros** (barras horizontales cortas): próximos 3-6 meses de cuotas (`primeraCuota` + `cuotas`) y fijos ya comprometidos. Meses futuros en color warning con etiqueta de texto "comprometido".
10. **Top gastos** (5): mayores del período en `GastoCard` compacto. Botón "Ver los N gastos" → lista filtrada.
11. **Compartidos / Viajes** (solo si hay datos): total compartido, cuánto te deben, gasto por viaje (mismo ranking que el punto 7).

### C.3 Filtros (bottom sheet, aplican a TODA la pantalla)
Orden por frecuencia: Período (arriba) → Etiquetas (multi, chips con color) → Medio (efectivo/débito/crédito/transfer) → Banco (si crédito) → Tipo (Fijos / Variables / Cuotas) → Estado (Pagado / Pendiente) → Compartidos (Todos / Solo míos / Con otros) → Viaje. Footer fijo: "Limpiar" + "Ver resultados (N)" con conteo en vivo. Persisten en `AsyncStorage` (`@mybolu:reporteFiltros`), igual que `@mybolu:soloEsteMes`. Opciones salen de la config del usuario (`medios`, `bancos`, etiquetas), no hardcodeadas.

### C.4 Drill-down
Tap en etiqueta, segmento de medio, columna de mes o "Top gastos" → lista (reutilizar `GastosScreen` con filtros iniciales por params, o `FlatList` + `GastoCard`) con encabezado "Comida · Nov 2026 · $ 120.000 · 14 gastos". Volver conserva scroll y filtros. No duplicar UI de lista.

### C.5 Estados
- Cargando: `LoadingSkeleton` (existe, hoy solo lo usa Gastos) con bloques del tamaño del hero y de las barras.
- Vacío por filtros: "No hay gastos con estos filtros" + "Limpiar filtros". Vacío total: "Todavía no hay gastos" + CTA "Agregar gasto".
- Error: mensaje + "Reintentar" (hoy ninguna lista lo tiene, T7).
- Pull-to-refresh con `RefreshControl` tematizado.

### C.6 Visual y accesibilidad
- Lenguaje "Modo Previa": tarjetas `surface`, radios de `theme.radius`, números Archivo Black, texto Manrope. Solo colores de `theme.js` (T2).
- El significado nunca depende solo del color: leyenda con texto y %, deltas con signo y flecha.
- Cada barra con `accessibilityLabel` ("Comida, 120.000 pesos, 24 por ciento"); columnas del gráfico 1 como botones. Texto ≥12px, targets 44px.
- Animación: barras crecen de 0 al valor (~400ms, ease-out) al montar y al cambiar filtro; respetar `AccessibilityInfo.isReduceMotionEnabled`.
- Rendimiento: un único `useMemo` por (gastos, filtros, período, moneda); gráficos como componentes puros `memo`.

### C.7 Faseado
1. **Fase 1 (esfuerzo M)**: selector de período y moneda, KPI hero, ranking por etiqueta, barra de medios, filtros etiqueta/medio, estados vacío/carga. Entrada desde Dashboard.
2. **Fase 2 (M)**: tendencia apilada con tap-to-filtrar, bottom sheet completo, drill-down, persistencia de filtros.
3. **Fase 3 (B)**: compromisos futuros, compartidos/viajes, exportar CSV.

### C.8 A validar con Analista contable
- Qué entra en el total del mes para crédito (ciclo de cierre vs mes calendario): mismo criterio que `gastoEntraEsteMes`/`getCostoMes`.
- Cuotas: el reporte muestra costo mensual (cuota), no total de la compra; aclarar en tooltip.
- USD: no convertir a ARS salvo línea opcional "equivalente" con cotización y fecha usadas.
