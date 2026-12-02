# Spec UI: tarjetas y cierres por tarjeta (mobile + desktop)

Mockup (interactivo, leer el `<script>` de cada board para estados y cálculo): https://claude.ai/artifact/7b8gWA7Ne6WFRnvtozt8wA
- `V2 · Mobile · Tarjetas y cierres` (`project/V2Tarjetas.dc.html`)
- `V2 · Escritorio · Tarjetas y cierres` (`project/V2EscTarjetas.dc.html`)

Requisito: el cierre y el vencimiento pasan de globales a **por tarjeta**. Esta spec cubre SOLO la interfaz. Esquema DB, servicios y cálculo van en los tickets del DBA, de Dev (back) y del analista contable. Hasta que existan `tarjetasService` y los hooks, construir la UI contra una interfaz `useTarjetas()` con datos mock y enchufar el servicio real al final.

**Restricciones:** sin dependencias nuevas. Mobile: solo `Animated` de RN, `useNativeDriver: true`, respetar reducir movimiento. Desktop: `react-icons`, tokens `var(--color-*)`, CSS 3D. Íconos SVG, sin emojis. Una tarjeta = banco + red (visa/mc/amex) + últimos 4 + alias. Rama sugerida: `feat/tarjetas-cierres`. Un commit por tarea. Sin push.

## Interfaz de datos (contrato de la UI)
`useTarjetas()` → `{ tarjetas: [{ id, banco, red, ultimos4, alias, color, cierre, vencimiento }], actualizar(id, {cierreDia, vencDias}), copiarATodas(id), loading }`. El ciclo (próximo cierre, vencimiento, último cierre, días restantes, % del ciclo, segundo ciclo) se calcula con una función pura `cicloTarjeta({cierreDia, vencDias}, hoy)` compartida; copiar la lógica de `info()` del board y validarla con el analista contable. Día de cierre 29-31 en meses cortos: se clampa al último día del mes. Vencimiento: 1-25 días después del cierre (regla actual de `validarFechasTarjeta`).

## Tarea 1 — Carrusel de tarjetas 3D (componente `TarjetaCarrusel`)
1. Coverflow: la tarjeta elegida al frente y a escala 1; las vecinas giran `rotateY(∓34°..38°)`, se alejan en Z (`translateZ -90px`), escala .86-.9 y opacidad .72 (±1) / .4 (±2). Perspectiva 1100-1200px. Transición 700ms `cubic-bezier(.2,.8,.2,1)`.
2. Se elige con: tap/clic en la tarjeta, flechas (desktop), puntos, swipe horizontal (mobile, `PanResponder`: umbral 40px o velocidad) y la fila de la tabla (desktop).
3. Datos SOBRE la tarjeta: banco, chip, •••• últimos4, panel de vidrio con CIERRE y VENCE (fecha corta "24 dic") y "en N días"; logo de red (VISA texto cursivo / dos círculos MC). Etiqueta "EDITANDO" cuando hay cambios sin guardar. Los datos se actualizan en vivo mientras se edita.
4. Estilo igual a `GastoCreditCard` (relieve, brillo superior, anillos, destello al hover/foco). Colores por tarjeta: lima, hielo, naranja, Move Green (degradés del board). Reutilizar la tarjeta existente donde se pueda; sin romper su uso en Dashboard.
5. Resplandor radial del color de la tarjeta detrás (crossfade 600ms al cambiar).
6. Accesibilidad: cada tarjeta `role="button"`, `aria-label="Galicia terminada en 4821"`, navegable con flechas del teclado en desktop; reduce-motion: sin transiciones ni destello (estado final).

## Tarea 2 — Editor de cierre (`CierreEditor`)
1. Grilla de día de cierre 1-31 (7 columnas; botones `aria-pressed`; el elegido con el color de la tarjeta).
2. Vencimiento: stepper − / + (1-25, deshabilitado en los topes) y atajos 5/10/15/20 días.
3. Línea de tiempo del ciclo: último cierre → HOY → cierre → vencimiento; relleno lima hasta hoy, marca naranja en el cierre, marca hielo en el vencimiento; transición de posición 600ms.
4. Tres tarjetas resumen: próximo cierre (+ días), vencimiento (+ días), ciclo % (+ duración).
5. Cartel "Así se calculan tus cuotas": "Las compras hasta el {cierre} entran en el resumen que vence el {vto}. Desde el {cierre+1} pasan al resumen de {mes}, que vence el {vto2}." (usa `cicloTarjeta`).
6. Acciones: Guardar (estado "Sin cambios" deshabilitado / "Guardar cierre de {banco}" / "Guardado" con check 2.2s), Deshacer (solo con cambios), "Usar estas fechas en todas las tarjetas" (pide confirmación si alguna tiene fechas distintas).
7. Validación inline con el texto de `validarFechasTarjeta`; guardado optimista con rollback y toast si falla.

## Tarea 3 — Desktop: página/sección "Tarjetas y cierres"
Ruta nueva `/tarjetas` (o sección dentro de Configuración si ya hay un lugar natural; dejar el item activo del sidebar en Configuración como en el board). Layout del board: panel izquierdo (carrusel + 3 stats + línea de tiempo) y derecho (editor); debajo tabla "Todas tus tarjetas" (tarjeta, próximo cierre, vencimiento, cierra en, estado Guardado/Sin guardar; clic en fila = seleccionar). Botón "Agregar tarjeta" (abre alta simple: banco, red, últimos 4, alias, color; mock hasta que exista el servicio). Reemplazar `CierreModal` / `ActualizarCierreModal` / la sección de cierre global de Configuración por esta vista (dejar un redirect o aviso si hay un único cierre legado).

## Tarea 4 — Mobile: pantalla "Tarjetas y cierres"
Pantalla accesible desde Configuración y desde la tarjeta del Dashboard (long-press o chip "Cierre"). Orden del board: header con volver, carrusel en panel con resplandor, 3 stats, línea de tiempo, editor, botón Guardar fijo abajo y "Usar en todas las tarjetas". Animaciones solo `Animated` (transform/opacidad, native driver). Reemplaza `ActualizarCierreModal` y el cierre global de `ConfiguracionScreen` / `OnboardingFlow` (el onboarding pide cierre por tarjeta con este mismo carrusel + editor).

## Tarea 5 — Estados y detalles
- Vacío: sin tarjetas → ilustración simple + CTA "Agregar tu primera tarjeta".
- Una sola tarjeta: sin flechas ni puntos, carrusel centrado.
- Cargando: skeleton con la misma distribución (reusar `Skeleton`).
- Error al guardar: mensaje en el editor, botón Reintentar.
- Claro y oscuro con tokens; contraste ≥ 4.5:1 (el texto de datos sobre la tarjeta usa el color de texto del degradé de cada tarjeta).
- Si el gasto no tiene tarjeta asignada, mostrar aviso "Sin tarjeta: se usa el cierre general" hasta terminar la migración.

## Aceptación
- Elegir tarjeta, editar y guardar actualiza al instante los datos de la tarjeta, la línea de tiempo, los stats y el cartel de cálculo.
- 60fps en el carrusel (mobile: sin `setState` por frame).
- Navegación completa por teclado en desktop; `aria-pressed`, labels y reduce-motion.
- `lint`/`build` sin errores nuevos; sin cambios en tests existentes; tests para `cicloTarjeta` con los casos del analista contable.
- Paralelizable: (a) `cicloTarjeta` + `useTarjetas` mock, (b) `TarjetaCarrusel`, (c) `CierreEditor`, (d) pantalla desktop, (e) pantalla mobile; integrar al final y conectar al servicio real cuando el ticket de DB/back esté listo.
