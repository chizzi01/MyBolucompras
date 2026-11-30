# Spec: rediseño desktop (Signal Lime, iconos, sidebar, tabla)

Mockup: https://claude.ai/artifact/7b8gWA7Ne6WFRnvtozt8wA — board `V2 · Escritorio (tabla)` (`project/V2Escritorio.dc.html`, 1440×960, modo oscuro). Leer el HTML para medidas, colores y estados hover.

**App:** `mybolucompras/` (Vite + React 18 + react-router 7 + react-icons 5). **Rama:** nueva `feat/desktop-redesign` desde `feat/paleta-signal-lime` (los tokens `--color-*` de `src/styles/base.css` ya tienen Signal Lime). Sin push ni merge sin pedirlo. Un commit por tarea.

**Restricciones:** sin dependencias nuevas (`react-icons` ya está: usar set `Lu*` o `Fi*`, uno solo, trazo 2 como mobile). Sin cambios de lógica, datos, rutas ni contexto. Mantener la **vista de tabla** (mismas 9 columnas, orden, filtros por columna, paginación/virtualización actual). Colores solo vía tokens (`var(--color-*)`); nada hardcodeado. Claro y oscuro deben verse bien (mockup solo oscuro: derivar el claro con los tokens de claro).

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
Reemplazar emojis por iconos `react-icons` (mismo set) en: `Modal.jsx` (32), `CrearViajeModal.jsx` (21), `ViajeDetallePage.jsx` (13), `RegisterPage.jsx` (9), `ViajesPage.jsx` (6), `DeudoresPage.jsx` (5), `LoginPage.jsx` (4), `DeudaModal.jsx`, `ForgotPasswordPage.jsx`, `ErrorBoundary.jsx`, `Table.jsx`, y los demás con 1 (`AgregarActividadModal`, `RegistrarPagoModal`, `ViajeGastoModal`, `ConfiguracionPage`). Encontrarlos con una búsqueda de rangos Unicode de emoji (`\u{1F300}-\u{1FAFF}`, `☀-➿`). Ojo: los emojis de categorías/etiquetas elegidos por el usuario y los datos guardados NO se tocan; solo textos de UI. Si un emoji sirve de dato (p. ej. icono de categoría de viaje guardado), dejarlo y listarlo en el reporte.

## Tarea 5 — Modales y resto de pantallas (pasada de consistencia)
Modales (`Modal.jsx`, `modal.css`): overlay oscuro, panel superficie radio 20, título 20px/800, campos 44px radio 12 borde `--color-border`, foco lima, botón primario lima (texto on-primary), secundario borde. Agregar gasto: pasos/etiquetas con chips como en mobile. Deudores, Viajes, Configuración, Login y Registro: mismos tokens, radios y botones; sin cambios de estructura. Quitar degradés de texto y violetas/azules residuales.

## Aceptación
- Claro y oscuro; contraste texto ≥ 4.5:1 (probar `--color-text-muted` sobre superficie).
- Ventana 1280×720 y 1920×1080 sin scroll horizontal; < 1100px sidebar colapsado.
- Navegación por teclado completa (Tab, foco visible, `Ctrl K`), `aria-label` en botones solo-icono, respetar `prefers-reduced-motion` (hover/transition off).
- Tabla con 500+ filas igual de fluida que hoy (no romper virtualización/paginación).
- Sin cambios de lógica; `npm run lint` y `npm run build` sin errores nuevos; correr tests si existen. Build Electron (`dist_electron`) abre y navega bien.
- Paralelizable: Tarea 1 (shell) → luego 2 y 3 (archivos distintos) y 4 en paralelo; 5 al final.
