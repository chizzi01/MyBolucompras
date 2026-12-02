# Spec: cierres unificados en desktop (tarjetas + general = una sola opción)

Rama: `feat/tarjetas-cierres`. Solo desktop (`mybolucompras/`). Sin deps nuevas. Extiende `mybolucompras/docs/superpowers/specs/2026-12-02-tarjetas-cierres-ui.md`.

## Problema
Tocar "cierre" en desktop abre `CierreModal` con el cierre **general** (`mydata.cierre`). Las tarjetas se editan aparte en `/tarjetas`. Son dos cosas separadas. Debe ser una sola: al tocar un cierre en cualquier lado se ve y edita el de las tarjetas; el general es una opción más dentro del mismo componente.

## Decisión de diseño
El cierre general pasa a ser un **item más del carrusel/tabla** de `/tarjetas` (pseudo-tarjeta "General", al final). No hay modal ni sección aparte.

### 1. Datos — `hooks/useTarjetas.js`
- `tarjetas` devuelve las reales + una pseudo-tarjeta al final: `{ id: 'general', general: true, banco: 'General', alias: 'Cierre general', red: null, ultimos4: '', color: 'hielo', cierre, vencimiento, cierreAnterior, vencimientoAnterior }` tomada de `mydata`, pasada por `conFechas` (mismo cálculo `cierreDia`/`vencDias`).
- Se muestra siempre si `mydata.cierre` existe, o si no hay tarjetas (cubre usuarios legados y gastos "Sin tarjeta").
- `actualizar` / `actualizarFechas` con `id === 'general'` → `useData().actualizarCierre(cierre, vencimiento, cierreAnterior, vencimientoAnterior)` en vez de `tarjetasService.actualizar`. Mismo rollback/toast.
- `copiarATodas` incluye la general.

### 2. Carrusel / página `/tarjetas`
- `TarjetaCarrusel`: si `t.general`, la cara muestra icono `LuLandmark`, texto "GENERAL" y subtítulo "Sin tarjeta"; sin red ni •••• (no hay logo). aria-label "Cierre general".
- `TarjetasPage`: la general se selecciona, edita con `CierreEditor` y aparece en la tabla "Todas tus tarjetas" igual que las otras. Para ella se ocultan Editar/Eliminar tarjeta (no es una tarjeta). Botón "Agregar tarjeta" intacto.
- Sin tarjetas reales: ya no muestra estado vacío; muestra la general + CTA "Agregar tu primera tarjeta" encima.
- `AltaModal` texto de borrado ya dice "usan el cierre general": se mantiene.
- Aceptar `?tarjeta=<id>` en la URL para preseleccionar (`sel` inicial).

### 3. Puntos de entrada (todos van a `/tarjetas`)
- `KpiRow` "Próximo cierre": muestra el cierre **más próximo entre todas** (tarjetas + general), con el banco debajo ("Galicia •4821"); anillo de días con ese cierre. Click → `navigate('/tarjetas?tarjeta=<id>')`. Prop `onCierreClick` se reemplaza por navegación; ya no recibe `mydata.cierre` como fuente única.
- `PageHeader`: "Cierre de tarjeta: dd/mm" → cierre más próximo de todas, con banco. Sin cierre → "sin definir".
- `Table` dropdown "Actualizar cierre" → navega a `/tarjetas`.
- `ConfiguracionPage`: ya enlaza a "Administrar tarjetas y cierres"; quitar `cierre`/`cierreAnterior` del estado y del guardado si no tienen otro uso (verificar que no pisan `mydata`).
- `CierreChecker` / `ActualizarCierreModal`: sin cambios (ya itera tarjetas + fallback global).

### 4. Eliminar
- `components/CierreModal.jsx`, su import y el bloque `modalType === 'vencimiento'` en `MainPage.jsx`, `handleChangeCierre` si queda sin uso, y `'vencimiento'` de las listas de exclusión del FAB calculadora. Limpiar CSS `cz-*` solo si no se usa en otro lado.

## Helper compartido
`utils/cicloTarjeta.js` (o `hooks/useTarjetas.js`): `proximoCierre(tarjetas)` → la entrada con menor `diasAlCierre >= 0` (si todas pasadas, la menos vencida). Lo usan `KpiRow` y `PageHeader`.

## Aceptación
- Ningún flujo desktop abre `CierreModal`; tocar cierre lleva a `/tarjetas` con esa tarjeta elegida.
- General aparece como una opción del carrusel y de la tabla; se edita y guarda con `CierreEditor`; persiste en `mydata` vía `actualizarCierre`.
- KpiRow y PageHeader muestran el cierre más próximo entre tarjetas y general, con nombre.
- Test para `proximoCierre` (varias tarjetas, solo general, todas pasadas). `lint`/`build` limpios; tests existentes sin cambios.
- Usuario sin tarjetas: ve solo la general, editable, sin romper gastos sin tarjeta.

## Fuera de alcance
Mobile (pantalla `TarjetasCierresScreen` ya trabajada aparte). Migración DB: ninguna (la general sigue en `configuracion`).
