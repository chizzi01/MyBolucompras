# Spec: rediseño desktop (Signal Lime, iconos, sidebar, tabla)

Mockup: https://claude.ai/artifact/7b8gWA7Ne6WFRnvtozt8wA — board `V2 · Escritorio (tabla)` (`project/V2Escritorio.dc.html`, 1440×960, modo oscuro). Leer el HTML para medidas, colores y estados hover.

**App:** `mybolucompras/` (Vite + React 18 + react-router 7 + react-icons 5). **Rama:** nueva `feat/desktop-redesign` desde `feat/paleta-signal-lime` (los tokens `--color-*` de `src/styles/base.css` ya tienen Signal Lime). Sin push ni merge sin pedirlo. Un commit por tarea.

**Restricciones:** sin dependencias nuevas (`react-icons` ya está: usar set `Lu*` o `Fi*`, uno solo, trazo 2 como mobile). Sin cambios de lógica, datos, rutas ni contexto. Mantener la **vista de tabla** (mismas 9 columnas, orden, filtros por columna, paginación/virtualización actual). Colores solo vía tokens (`var(--color-*)`); nada hardcodeado. Claro y oscuro deben verse bien (mockup solo oscuro: derivar el claro con los tokens de claro).

**Estado (2026-11-30, según git de `feat/desktop-redesign`):** HECHO Tareas 1, 2, 3, 4 y solo el pase de tokens en modales/pantallas (commit `ab6cfac`). PENDIENTE: rediseño estructural de las pantallas de la Tarea 5 (5a–5f). Antes de cada subtarea, comparar la pantalla actual con el mockup y hacer solo lo que falte.

## Tokens (oscuro, referencia)
Fondo `#0F3B27`, sidebar/encabezado de tabla/pie `#0A2A1B`, superficie `#15472F`, borde `#2B6148`, divisor de fila `#1F5239`, hover de fila `#1A5036`, texto `#F7F9F7`, texto suave `#A9C9B6`, lima `#92FF5F` (degradé `#C4FFA0 → #92FF5F → #6FE23F`, texto sobre lima `#0F3B27`), naranja `#FF7036` (alertas/badges). Si falta un token (`--color-nav`, `--color-border-soft`, `--color-row-hover`), agregarlo en `base.css` para ambos temas.
Tipografía: Manrope (cuerpo) + Archivo Black (marca y cifras grandes) en lugar de Inter. Importar en `base.css`.

## Tarea 1 — Shell: sidebar en vez de navbar superior (`Navbar.jsx`, `navbar.css`, `App.jsx`)
1. Sidebar fijo 248px, fondo nav: logo + "Budget**Buddy**" (Buddy en lima), ítems 44px radio 12 con icono + texto: Mis gastos `/`, Deudores `/deudores` (badge naranja con pendientes si existe el dato), Viajes `/viajes`, Reporte (abre el modal de reporte actual: `onReporteClick`), Ayuda `/preguntas`. Activo: fondo superficie + barra lima 3px a la izquierda + icono lima. Hover: fondo superficie.
2. Abajo: bloque Presupuesto (porcentaje + barra lima + "$ gastado de $ límite", reemplaza el chip `navbar-presupuesto-chip`; clic abre el modal de presupuesto; color de alerta naranja ≥80%, rojo-token si excede), Configuración `/configuracion`, avatar + nombre + botón cerrar sesión (sustituye el menú del avatar).
3. Chips Reporte/Fondos salen del navbar: Fondos pasa a KPI (tarea 2). Conservar los handlers `onPresupuestoClick`, `onFondosClick`, `onReporteClick`.
4. Header de página (en `MainPage`): título + subtítulo "Cierre de tarjeta: …", selector de mes en píldora (`‹ Noviembre 2026 ›`), buscador en píldora con atajo `Ctrl K` (enfoca el filtro global actual), botones circulares 44px: calculadora, tema (sol/luna), notificaciones; CTA **Agregar gasto** (píldora, degradé lima, icono +, hover sube 1px + glow, active scale .97). Calculadora y tema mantienen su lógica actual.
5. Sin emojis ni iconos de color suelto en el shell. Foco visible: outline 2px lima. Targets ≥ 44px.
Responsive: < 1100px el sidebar colapsa a 72px (solo iconos con `title`/`aria-label`).

## Tarea 2 — KPIs de resumen (`MainPage.jsx` o `Dashboard.jsx`, `dashboard.css`)
Fila de 4 tarjetas (`grid 1.25fr 1fr 1fr 1fr`, gap 16, radio 20): **Gasto del mes** (lima con degradé, círculo de brillo, chip "↑ 12% vs. mes anterior" con flecha naranja; cifra Archivo Black 34), **Fondos disponibles** (`mydata.fondos − gastado ARS`; negativo en color de error), **Próximo cierre** (fecha de `mydata.cierre`, días restantes, cuotas pendientes), **Deudores** (total que te deben, personas). Superficie `--color-surface` con borde, título 12px mayúsculas, icono lima a la derecha. Usar los datos que ya calcula la app; si un dato no existe hoy, omitir esa tarjeta y avisar (no inventar lógica).

## Tarea 3 — Tabla (`Table.jsx`, `table.css`)
1. Mantener `<table>` semántica y las 9 columnas (Objeto, Fecha, Medio, Cuotas, Banco, Cant., Precio, Etiqueta, Acciones), ordenamiento por encabezado y filtros por columna existentes. Contenedor radio 20, borde, `overflow:hidden`.
2. Encabezado 48px fondo nav, 12px mayúsculas, texto suave, icono de orden pequeño (activo en lima). Filas 60px, divisor 1px, hover fondo `row-hover`, números `tabular-nums`. Alinear Precio a la derecha; Objeto/Fecha/Medio a la izquierda (hoy están centrados).
3. **Objeto:** cuadrado 34px radio 10 con icono lima por medio: tarjeta (crédito/débito con banco), billete (efectivo), flechas (transferencia), repetir (fijo). Reemplaza los iconos de colores sueltos (`#3181ff`, `#11af00`, `#e773d4`, `#ff9a15`). Badge de compartido: píldora hielo `#BFF2F0` texto verde oscuro con icono de personas + nombre.
4. **Precio:** lima si es gasto fijo, texto normal si no; símbolo según moneda (lógica actual).
5. **Etiqueta:** chip píldora 26px con punto del color de la etiqueta, fondo y borde del mismo color al 12%/35% (el color sale de la etiqueta, como mobile).
6. **Acciones:** botones 34px radio 10 (editar, compartir, eliminar) visibles al hover/focus de la fila y siempre en táctil; eliminar con fondo naranja translúcido. `aria-label` en cada uno.
7. Barra sobre la tabla: píldoras Todos / Crédito / Débito / Fijos con contador (activa = lima), botón Filtros con badge de filtros activos, Exportar (si ya existe la función; si no, omitir). Pie: "Mostrando N de M gastos" + total filtrado (Archivo Black) + total USD en lima.
8. Skeleton de carga con las mismas alturas (60px). Estado vacío con icono + texto + CTA agregar gasto.

## Tarea 4 — Emojis fuera, iconos en su lugar
Reemplazar emojis por iconos `react-icons` (mismo set) en: `CrearViajeModal.jsx` (21), `ViajeDetallePage.jsx` (13), `RegisterPage.jsx` (9), `ViajesPage.jsx` (6), `DeudoresPage.jsx` (5), `LoginPage.jsx` (4), `DeudaModal.jsx`, `ForgotPasswordPage.jsx`, `ErrorBoundary.jsx`, `Table.jsx`, y los demás con 1 (`AgregarActividadModal`, `RegistrarPagoModal`, `ViajeGastoModal`, `ConfiguracionPage`). Encontrarlos con una búsqueda de rangos Unicode de emoji (`\u{1F300}-\u{1FAFF}`, `☀-➿`). Ojo: los emojis de categorías/etiquetas elegidos por el usuario y los datos guardados NO se tocan; solo textos de UI. Si un emoji sirve de dato (p. ej. icono de categoría de viaje guardado), dejarlo y listarlo en el reporte.

## Tarea 5 — Resto de pantallas
Mockups (mismo artefacto, fila bajo el board de Mis gastos): `V2 · Escritorio · Deudores | Viajes | Detalle de viaje | Configuración | Ayuda | Login` (`project/V2Esc*.dc.html`). Mismo sidebar, tokens, radios, botones y foco que Tarea 1. Sin cambios de lógica/datos; si un elemento del mockup no tiene funcionalidad hoy, omitirlo y listarlo en el reporte. Una subtarea por pantalla (paralelizables, archivos distintos):
- **5a Deudores** (`DeudoresPage.jsx`, `deudores.css`): 2 KPIs (A cobrar lima, A pagar naranja), filtros en píldoras (rol, moneda, activas/pagadas), grupos por persona en tarjetas 2 columnas con avatar, subtotal Archivo Black, filas 64px con acciones (pagar/editar/eliminar) y badges Pagado / Próximo mes con icono (sin ⏳).
- **5b Viajes** (`ViajesPage.jsx`, `viajes.css`): grilla 3 columnas de tarjetas con portada degradé según estado, chip de estado, fechas, avatares apilados, total, barra de progreso; filtros Todos/En curso/Próximos/Finalizados; tarjeta "Planear otro viaje".
- **5c Detalle de viaje** (`ViajeDetallePage.jsx`, `viajes.css`): header con volver + estado + Agregar gasto (el FAB pasa a botón del header), 3 KPIs (total, por persona, tu balance), gastos agrupados por día con avatar y "c/u", columna derecha con "Cuánto puso cada uno" (barras) y "Transferencias pendientes" con Registrar pago.
- **5d Configuración** (`ConfiguracionPage.jsx`, `configuracion.css`): tarjetas por tema (Perfil, Presupuesto, Tarjetas y cierre, Apariencia y moneda), campos 46px, selector segmentado para tema/moneda, switches, barra de uso; zona sensible al final. Solo lo que existe hoy (omitir cambiar foto, avisos, exportar, eliminar si no hay lógica).
- **5e Ayuda** (`Preguntas.jsx`, `App.css`): acordeón accesible (`<button aria-expanded>`), buscador, filtros por tema si hay categorías (si no, omitir), bloque de contacto solo si existe canal.
- **5f Login / Registro / Olvidé contraseña** (`LoginPage.jsx`, `RegisterPage.jsx`, `ForgotPasswordPage.jsx`, `auth.css`): pantalla dividida (panel lima con marca, titular "Tus gastos, claros." y 3 beneficios; formulario a la derecha con iconos en campos, mostrar/ocultar contraseña, "Recordarme" si existe). Omitir "Continuar con Google" si no hay OAuth.
**Excluido:** el modal de Nuevo gasto (`Modal.jsx`, `modal.css`) NO se rediseña ni se toca en esta spec (tampoco sus emojis; quitar `Modal.jsx` de la Tarea 4). Los demás modales (Deuda, Viaje, etc.) solo heredan tokens, sin cambios de estructura.

## Tarea 6 — Skeletons nuevos (misma distribución que las pantallas rediseñadas)
Reemplazar todos los skeletons: `PageSkeleton.jsx` (Mis gastos), `DeudoresSkeleton.jsx`, `ViajesSkeleton.jsx`, `ViajeDetalleSkeleton.jsx`, el skeleton de filas dentro de `Table.jsx` y el CSS `skeleton-*` en `base.css`/`table.css`. Cada uno replica 1:1 el layout final (mismos grids, alturas, radios y gaps de los boards `V2 · Escritorio · *`) para que no haya salto al cargar. Si una pantalla de la Tarea 5 aún no está implementada, hacer su skeleton sobre el layout del mockup y ajustarlo cuando se implemente.
1. **Base:** bloques `--color-surface-2`/superficie con shimmer lima muy tenue (gradiente que barre 1.6s, `transform: translateX` en pseudo-elemento, no `background-position`); sin shimmer con `prefers-reduced-motion` (bloque estático). Contenedores `aria-busy="true"` + `aria-label="Cargando"`; contraste suficiente en claro y oscuro. Un solo componente `Skeleton` (props `w`, `h`, `r`, `circle`) reutilizable en vez de CSS por pantalla.
2. **Shell:** sidebar y header de página reales (no skeleton) cuando ya están disponibles; si hay que mostrar skeleton de shell, sidebar 248px con 5 ítems 44px, bloque de presupuesto y avatar.
3. **Mis gastos:** header (título + subtítulo, selector de mes píldora, buscador, CTA), fila de 4 KPIs (`1.25fr 1fr 1fr 1fr`, la primera con tono lima), barra de píldoras, tabla con encabezado 48px y 9 columnas con anchos del grid real y 8 filas de 60px (cuadrado 34px + línea en Objeto, chip 26px en Etiqueta, 3 botones circulares en Acciones), pie de 52px.
4. **Deudores:** 2 KPIs, fila de píldoras, grid 2 columnas de tarjetas (avatar 44 circular + nombre + subtotal, 3 filas de 64px).
5. **Viajes:** píldoras de filtro + grid 3 columnas de tarjetas (portada 150px, título, fechas, avatares apilados, total, barra).
6. **Detalle de viaje:** header con volver, 3 KPIs, columna izquierda con lista de gastos (separador de día + filas de 68px con avatar 40) y columna derecha con 2 tarjetas (barras de balance y transferencias).
7. **Configuración / Ayuda:** grid 2 columnas de tarjetas con campos de 46px / lista de filas de acordeón 56px.
8. Eliminar los skeletons y estilos viejos que queden sin uso.
Aceptación: sin layout shift (CLS ≈ 0) al pasar de skeleton a contenido en 1280×720 y 1920×1080; shimmer a 60fps; reduce-motion sin animación; `lint`/`build` sin errores nuevos; commit por pantalla.

## Tarea 7 — Reporte de gastos interactivo (página propia)
Mockup interactivo: board `V2 · Escritorio · Reporte interactivo` (`project/V2EscReporte.dc.html`, 1440×1180). Leer su `<script>` (`renderVals`) para la lógica de agregación y los estados; probar las interacciones en el board.
Hoy: modal `'reporte'` en `Modal.jsx` abierto desde `MainPage` (`openModal('reporte')`) y el ítem Reporte del sidebar (`Navbar.jsx`). Pasa a **ruta propia `/reporte`** (item activo del sidebar, deja de ser modal; mantener el modal viejo solo si algo más lo usa, si no borrarlo). Archivos nuevos sugeridos: `src/pages/ReportePage.jsx`, `src/components/reporte/*` (KpiReporte, EvolucionChart, DonaEtiquetas, MayoresGastos, Insights), `src/styles/reporte.css`. Reutilizar los datos/hooks que el modal ya usa (DataContext, gastos, etiquetas, presupuesto): sin cambios de servicios ni de datos. `recharts` ya está instalado: usarlo para barras (stack por etiqueta) y dona si cubre el diseño; si no, CSS/SVG propio. Sin dependencias nuevas.
1. **Header:** título "Reporte" + subtítulo (período · etiqueta), selector segmentado Semana / Mes / Trimestre / Año (`aria-pressed`), selector de mes/año con flechas, switch "Comparar con {período anterior}" (`role="switch"`), botón Exportar (reusar export existente; omitir si no hay).
2. **KPIs (4):** Total gastado (lima, con chip de variación vs. período anterior y flecha), Promedio por día, Mayor gasto (monto + nombre), Presupuesto (porcentaje + barra; color lima <80%, amarillo ≥80%, naranja ≥100%, usar tokens).
3. **Evolución:** barras por bucket (semana: días; mes: tramos de 5 días; trimestre: meses; año: meses), apiladas por etiqueta con el color de cada etiqueta, ejes con 4 líneas de guía y escala "linda", tooltip al hover/foco (total, bucket, valor anterior si compara), barras fantasma punteadas del período anterior con "Comparar". Transición 550ms ease-out de altura; chip de etiqueta activa con ✕ (icono) para limpiar filtro. Barras focusables por teclado.
4. **Por etiqueta:** dona (conic/SVG) con total o etiqueta seleccionada al centro + leyenda clicable (nombre, monto, %, barra); clic filtra TODO el reporte (KPIs, barras, mayores gastos, insights); segundo clic limpia; las demás etiquetas se atenúan (opacidad .45).
5. **Mayores gastos:** top 5 del período y filtro vigente (nombre, etiqueta con punto de color, fecha, monto); clic abre el gasto si existe esa acción.
6. **Lo que notamos:** 3 tarjetas calculadas (etiqueta mayor o seleccionada con % del total; sube/baja % vs. período anterior; estado del presupuesto), icono + color por tono.
7. Estados: skeleton con la misma distribución (agregar a Tarea 6), vacío ("Sin gastos en este período" + CTA agregar gasto), error. Persistir período y comparar en `localStorage` (con try/catch). Claro y oscuro con tokens; contraste ≥ 4.5:1; `prefers-reduced-motion` sin transiciones.
8. Rendimiento: agregaciones con `useMemo` por (gastos, período, etiqueta); sin recalcular en hover. Mismas reglas de moneda que la tabla (ARS + USD convertido con `usdToArs`).
Aceptación: período y etiqueta recalculan todo en < 100ms con 1000+ gastos; totales del reporte = totales de la tabla del mismo período; navegación completa por teclado; `lint`/`build` sin errores nuevos; commit por componente. Paralelizable: (a) `ReportePage` + ruta + sidebar + header, (b) KPIs + Insights, (c) EvolucionChart, (d) Dona + Mayores gastos; integrar al final (los hijos reciben datos ya agregados por props desde un hook `useReporteData`, definirlo primero).

## Aceptación
- Claro y oscuro; contraste texto ≥ 4.5:1 (probar `--color-text-muted` sobre superficie).
- Ventana 1280×720 y 1920×1080 sin scroll horizontal; < 1100px sidebar colapsado.
- Navegación por teclado completa (Tab, foco visible, `Ctrl K`), `aria-label` en botones solo-icono, respetar `prefers-reduced-motion` (hover/transition off).
- Tabla con 500+ filas igual de fluida que hoy (no romper virtualización/paginación).
- Sin cambios de lógica; `npm run lint` y `npm run build` sin errores nuevos; correr tests si existen. Build Electron (`dist_electron`) abre y navega bien.
- Paralelizable: Tarea 1 (shell) primero → luego 2, 3, 4 y 5a–5f en paralelo con subagentes (un subagente por tarea/pantalla; archivos distintos; `viajes.css` compartido por 5b/5c: secuenciar o coordinar).
