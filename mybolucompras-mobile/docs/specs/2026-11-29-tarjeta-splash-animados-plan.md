# Plan: tarjeta hero con relieve + splash animado

Mockup: https://claude.ai/artifact/7b8gWA7Ne6WFRnvtozt8wA — boards `V2 · Tarjeta con relieve` y `V2 · Splash animado` (fila y=3860). Las animaciones corren en loop en el board; leer los keyframes del HTML (`project/V2Tarjeta.dc.html`, `project/V2Splash.dc.html`) para tiempos y curvas.

**Rama:** sobre `feat/paleta-signal-lime` (usa sus tokens). Sin push ni merge a main sin pedirlo. Un commit por tarea.

**Restricciones:** solo `Animated` de React Native, sin dependencias nuevas (no hay reanimated ni react-native-svg). `useNativeDriver: true` en transform/opacity. Respetar "reducir movimiento" (`AccessibilityInfo.isReduceMotionEnabled`): sin animación, estado final fijo. Sin cambios de lógica ni de datos.

## Tarea A — `GastoCreditCard.jsx` (tarjeta con relieve)
Colores: oscuro = lima `#92FF5F` (degradé `#C4FFA0 → #92FF5F → #6FE23F`, texto `onPrimary`); claro = Move Green (degradé `#1F6A46 → #0F3B27 → #0A2A1B`, texto Soft White, chip lima).
1. **Relieve:** borde interior claro arriba / oscuro abajo (1.5px), brillo superior (gradiente translúcido, 55% alto), anillos concéntricos con filo, sombra de contacto + sombra de color (`elevation` en Android), título y total con sombra de texto tipo grabado, chip EMV.
2. **Loop suave:** flotar ±4px (6s), destello diagonal cada 6s, 3 barras de ecualizador en el header (scaleY 3.2s), flecha del chip subiendo/bajando 2px (2.4s).
3. **Entrada:** total cuenta de 0 al valor en ~1.3s (ease-out cúbico, delay 250ms); barra de progreso inferior se llena en 1.6s.
4. **Tilt 3D:** `PanResponder` sobre la tarjeta: rotateX ±6°, rotateY ±8° (con `perspective: 900`) y reflejo radial que sigue el dedo; vuelve a 0 al soltar (spring, 700ms).
5. **Flip al tocar** (ya existe): 800ms, mantener; barras del dorso crecen escalonadas 80ms con leve rebote.
6. El chip de la tarjeta queda en la misma fila que el total, alineado a su base.
Gradientes: `expo-linear-gradient` si ya está instalado; si no, avisar antes de agregarlo.

## Tarea B — Splash animado (`AnimatedSplash`)
El splash nativo de Expo es imagen fija: dejarlo y continuar con una pantalla propia.
1. Nuevo `src/components/AnimatedSplash.jsx`, fondo `#0F3B27` (igual a `app.json` → `splash.backgroundColor`), logo en el mismo centro que el splash nativo para que no haya salto. Montarlo en `App.js` sobre la app hasta que termine el arranque (fuentes/sesión), con `SplashScreen.hideAsync()` al montar. Desmontar tras el fade de salida.
2. Línea de tiempo (7s en el mockup es solo demo; en la app: entra ~0.9s, sostiene mientras carga, mínimo ~2.2s total, salida fade 300ms):
   - Logo: escala .72→1, opacidad 0→1, sube 14px (blur no está en RN: omitir).
   - Barras del logo: 3 rects separados que crecen de abajo (scaleY desde el borde inferior, escalonadas 120ms, rebote leve). Para eso hacen falta el logo SIN barras + las barras como `View` (radio 18, degradé lima). El PNG actual las trae; pedir a diseño el asset sin barras o taparlas con un `View` del color del fondo del logo (`#012212`) como en el mockup.
   - Halo lima radial detrás (respira .35↔.9) y 3 anillos lima que salen del logo (scale .4→1.5, opacidad .55→0, escalonados 350ms).
   - Wordmark "BudgetBuddy" (Archivo Black 34) letra por letra, 60ms entre letras. Eslogan "Tus gastos, claros" (13px, mayúsculas, lima) abre su espaciado.
   - Línea de progreso lima abajo.
3. Con reducir movimiento: logo + wordmark fijos y fade de salida.

## Tarea C — Botón + del bottom bar y animación de agregar gasto
Mockup: board `V2 · Agregar gasto + botón +` (`project/V2Agregar.dc.html`, fila y=3860, x=940). Archivos: `ModoPreviaTabBar` en `App.js` + pantalla/modal de agregar gasto (`AgregarScreen`). Solo `Animated`, `useNativeDriver: true`, respetar reduce-motion.
1. **Botón + (idle, loop 4.2s):** círculo lima 64px (degradé `#C4FFA0 → #92FF5F → #6FE23F`, borde 5px `#0A2A1B`), centrado vertical y horizontal en la barra (la barra y sus 4 íconos comparten línea central). A 56–94% del ciclo: squash (scale 1.14×.84) → salto −20px (.94×1.1) → aterriza (1.1×.9) → rebote −5px → reposo. El + gira 180° durante el salto. 4 destellos de estrella (lima/hielo/menta) salen en diagonal en el salto y se desvanecen. Resplandor lima que respira (opacity de una sombra/halo, 2.4s). Sin pulso de ondas ni cartel. Presionar: scale .9 (120ms).
2. **Al tocar:** círculo lima desde el centro del botón escala a cubrir pantalla (opacity .95→0, 800ms) mientras la hoja "Nuevo gasto" se revela con máscara circular desde el mismo punto (700ms; en RN: `View` fondo `#0F3B27` con scale 0→1 + opacity, o `overflow:hidden` + círculo grande escalado). Contenido entra escalonado 80ms desde 380ms: título, monto, etiquetas, detalle, botón (opacity 0→1, translateY 26→0, 550ms).
3. **Monto:** cuenta $0 → valor en 900ms (ease-out cúbico, delay 450ms) con barra de 3px que se llena.
4. **Guardar:** botón se contrae a círculo 56px (400ms, rebote), aparece check dibujado (stroke 3.4, sin svg: dos `View` rotadas que crecen, o `Animated` sobre un check de `@expo/vector-icons` con scale pop .4→1.18→1), confeti 16 partículas (lima/naranja/hielo/menta, cuadradas y redondas) en abanico, 950ms, ease-out. A los 1.3s cierra la hoja; el gasto nuevo cae en la lista (translateY −22→+3→0, 700ms, delay 550ms) con destello lima de fondo 1.6s.
5. Sin cambios de lógica de guardado: la animación acompaña el flujo real.

## Aceptación
- Probar en dispositivo claro y oscuro; 60fps en la tarjeta (sin `setState` por frame salvo el contador; el contador puede usar `Animated.Value` + listener o `Text` con `setNativeProps`).
- Texto de la tarjeta ≥ 4.5:1 en ambos modos; touch target de la tarjeta sin cambios.
- Sin cambios en tests/lógica; build release sin errores; APK instalado.
- Paralelizable en subagentes: A y B son independientes (archivos distintos: `GastoCreditCard.jsx` vs `AnimatedSplash.jsx` + `App.js`).
