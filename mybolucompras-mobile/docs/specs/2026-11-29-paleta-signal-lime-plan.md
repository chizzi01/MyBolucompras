# Plan: renovación de paleta "Signal Lime / Move Green"

Mockup de referencia (artefacto de diseño, filas V2): https://claude.ai/artifact/7b8gWA7Ne6WFRnvtozt8wA
Boards: `V2 · Paleta y roles`, `V2 · Dashboard oscuro`, `V2 · Dashboard claro`.

**Rama:** crear `feat/paleta-signal-lime` desde `main`. No mezclar con `fix/mobile-bugs-fases-1-4` ni con el trabajo de Deudas/Viajes. Sin commit a main ni push sin pedirlo.

## Alcance
Solo color. Sin cambios de layout, tipografía (Archivo Black + Manrope), lógica ni dependencias. Un cambio por fase, verificable por separado.

## Paleta

| Token | Hex | Uso |
|---|---|---|
| Signal Lime | `#92FF5F` | acento único: botón agregar, selección, avatar, hero (oscuro), "te debe" |
| Move Green | `#0F3B27` | fondo oscuro; hero (claro); texto sobre lima |
| Soft White | `#F7F9F7` | fondo claro; texto sobre oscuro |
| Orange | `#FF7036` | solo salida de plata: "le debés", ya comprometido, aumentos, badge |
| Ice | `#BFF2F0` | segunda serie en gráficos, avatares secundarios |
| Mint | `#CFF1D2` | banner de compras detectadas, avatares |

Nota: en la imagen de la paleta los hex vienen corridos una posición; los de arriba son los correctos.

Derivados (no están en la paleta, decididos en el mockup):

| Token | Oscuro | Claro |
|---|---|---|
| background | `#0F3B27` | `#F7F9F7` |
| surface | `#15472F` | `#FFFFFF` |
| surfaceSecondary | `#0A2A1B` | `#E4EEE6` |
| border | `#2B6148` | `#DCE8DF` |
| text | `#F7F9F7` | `#0F3B27` |
| textSecondary | `#A9C9B6` | `#4F6F5E` |
| tabBar | `#0A2A1B` | `#0F3B27` |
| warn texto (chico) | `#FF7036` solo cifras grandes | `#B83F14` |
| positivo texto | `#92FF5F` | `#1E7A3C` |
| barras ranking (si la etiqueta no trae color) | `#92FF5F #BFF2F0 #CFF1D2 #FF7036 #7FA896` | `#2E9B4F #3FB6B0 #0F3B27 #FF7036 #9DB5A6` |

## Fases

### 1. Tokens (`src/constants/theme.js`)
- `primary` → `#92FF5F`; `primaryLight` → `#B8FF94`.
- Agregar `onPrimary` (`#0F3B27`): todo texto o icono sobre `primary` lo usa. Hoy hay texto blanco sobre `primary` en botones; con lima eso es ilegible.
- Agregar `warn` por modo (tabla de arriba) y `positive` por modo.
- Reemplazar `background`, `surface`, `surfaceSecondary`, `text`, `textSecondary`, `border`, `tabBar`, `glow` por los de la tabla.
- `error`/`negative` → `#FF7036`; `accent`/`positive`/`success` → lima en oscuro, `#1E7A3C` en claro. `warning` (ámbar `#F59E0B`) se mantiene solo si hay un uso distinto de "salida de plata"; si no, unificar en `warn`.
- Actualizar el comentario de cabecera del archivo.

### 2. Hardcodes
Hay unos 29 usos de `#4F46E5 / #6366F1 / #818CF8 / #A5B4FC` y más de 150 hex sueltos fuera de `theme.js`. Reemplazar por tokens, no por otro hex:
- `grep -rIn "#4F46E5\|#6366F1\|#818CF8\|#A5B4FC\|#C7D2FE" src App.js`
- Orden por cantidad de hex: `LoginScreen`, `AgregarScreen`, `GastoCard`, `EditarGastoModal`, `DashboardScreen`, `AgregarDeudaModal`, `ReporteScreen`, `ConfiguracionScreen`, `AppModal`, `OnboardingFlow`, `ProyeccionModal`, `components/viajes/*`.
- Regla: fondo con `colors.primary` → texto/icono con `colors.onPrimary`. Texto "peligro" chico en modo claro → `warn.light`.
- `App.js:79` (`#0F172A`/`#FFFFFF`) y `App.js:83` (`#6366F1`): pasar a tokens.
- Colores propios de cada etiqueta (`mydata.etiquetas[].color`) y `catalogos.js` no se tocan.

### 3. Componentes clave (revisar contra el mockup)
- `GastoCreditCard.jsx`: hero lima (oscuro) / Move Green (claro) en lugar del gradiente índigo. Texto `onPrimary` sobre lima; sobre Move Green, Soft White. Chip de variación: fondo opuesto al hero, flecha naranja.
- `ModoPreviaTabBar` (en `App.js`): barra `tabBar`, ítem activo lima (oscuro) / lima sobre Move Green (claro), botón agregar lima con `+` verde.
- `DashboardScreen.jsx`: banner "compras detectadas" en Mint con botón Move Green/lima; selector ARS|USD seleccionado en lima (oscuro) / Move Green con texto lima (claro); "ya comprometido" y "le debés" en `warn`; "te debe" en `positive`.
- `EtiquetaRanking.jsx`: `RANK_COLORS` por modo (tabla), y gris de "Otras" `#7FA896` / `#9DB5A6`.
- `ReporteScreen.jsx`: columnas Fijos / Cuotas / Variables y KPIs con la paleta nueva. Series sugeridas: Fijos `#92FF5F`, Cuotas `#FF7036`, Variables `#BFF2F0` (oscuro).
- `GastoProyectadoCard`, `ProyeccionModal`, `AppModal`, modales de viajes: mismo criterio de tokens.

### 4. Nativo
- `app.json`: `splash.backgroundColor` y `adaptiveIcon.backgroundColor` (hoy `#0E0B2E`) → `#0F3B27`. Revisar que el ícono/splash siga legible sobre verde; si el logo es índigo, avisar a diseño antes de cambiarlo.
- StatusBar / barra de navegación de Android: confirmar estilo claro sobre verde.

## Criterios de aceptación
- Cero `#4F46E5`, `#6366F1`, `#818CF8`, `#A5B4FC`, `#C7D2FE` en `src` y `App.js` (salvo `catalogos.js` si son colores de etiqueta).
- Ningún texto sobre lima en blanco; todo `onPrimary`.
- Texto normal ≥ 4.5:1 y texto grande ≥ 3:1 en ambos modos. Naranja `#FF7036` solo en cifras grandes sobre oscuro; texto chico en claro usa `#B83F14`.
- Naranja solo para plata que sale; lima solo como acento, un foco por pantalla.
- Probar en dispositivo en claro y oscuro: Login, Onboarding, Dashboard, Reporte, Gastos, Agregar/Editar gasto, Deudas, Viajes (lista, detalle y modales), Configuración, modo de tema "Sistema".
- Sin cambios en tests ni en lógica; `npx expo export` o build release sin errores.

## Fuera de alcance
Layout, tipografía, nuevas pantallas, rediseño de Deudas/Viajes (ver `2026-11-29-deudas-viajes-ux-redesign.md`).

## Riesgos
- Lima sobre superficies claras no da contraste: en modo claro el lima solo aparece como fondo con texto verde, nunca como texto.
- Hay textos de la tarjeta menores a 12px (deuda de accesibilidad previa); no se resuelve acá.
