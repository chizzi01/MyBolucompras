# Desktop: migración a TanStack Query — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la app desktop (`mybolucompras/`) pinte al instante desde caché, no vuelva a consultar al navegar, y se actualice sola solo cuando hay datos nuevos (realtime), sin quedar nunca desactualizada.

**Architecture:** TanStack Query v5 como capa única de datos, con caché persistida en `localStorage`. Un solo hook `useRealtimeSync` escucha Supabase Realtime y parcha o invalida solo las queries afectadas; al reconectar (online / re-subscribe) invalida todo. Los hooks públicos existentes (`useData`, `useDeudores`, `useViajes`) mantienen su API para que las pages casi no cambien; pasan a leer/escribir el caché de TanStack en vez de `useState`.

**Tech Stack:** React 18, Vite, react-router-dom 7 (HashRouter), Supabase JS v2, `@tanstack/react-query` ^5, `@tanstack/react-query-persist-client` ^5, `@tanstack/query-sync-storage-persister` ^5, `vitest` (dev, solo lógica pura).

**Spec:** auditoría del 2026-12-01 (resumida abajo). Referencia de patrón: mobile ya migró — `mybolucompras-mobile/docs/superpowers/specs/2026-05-28-performance-tanstack-query-design.md` y `mybolucompras-mobile/src/hooks/useRealtimeInvalidation.js`.

### Hallazgos de la auditoría (lo que este plan corrige)
1. `DeudoresProvider`/`ViajesProvider` montados por ruta (`src/App.jsx:81-86`): se desmontan al navegar → skeleton + refetch completo en cada visita.
2. `ViajeDetallePage` (`:633`) hace 3 queries sin caché por visita; cada mutación llama `cargar()` que re-trae todo.
3. `ModoViajeChecker` (`:22`) duplica `configuracionService.get()` + `viajesService.getAll()`.
4. Deudores / Viajes / Detalle de viaje sin realtime → cambios de otros participantes o del celu no aparecen hasta recargar.
5. `DataContext` realtime filtra por `user_id`; Supabase no filtra eventos `DELETE` → borrados remotos no llegan.
6. Cualquier cambio en `gastos` re-trae la tabla entera (`select('*')`).
7. `value` de `AuthContext`/`ViajesContext`/`DeudoresContext` sin memo → re-render global en cada refresh de token.

## Global Constraints

- Solo tocar `mybolucompras/` (desktop). NO tocar `mybolucompras-mobile/`.
- Trabajar en branch `feat/desktop-tanstack-query` creada desde `feat/desktop-redesign`. No push salvo pedido.
- Commits Conventional, en español, terminando con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Mantener firma pública de `useData()`, `useDeudores()`, `useViajes()` (mismos nombres de campos y funciones). `loading` = `true` solo si NO hay datos en caché.
- Modo demo (`isDemoMode()` en `src/lib/demoMode.js`) debe seguir funcionando sin red: queries `enabled: false` y datos demo sembrados con `setQueryData`.
- Query keys exactas (Task 1, `src/lib/queryKeys.js`): `['gastos', uid]`, `['config', uid]`, `['deudas', uid]`, `['viajes', uid]`, `['viaje', id]`, `['viaje-gastos', id]`, `['viaje-pagos', id]`, `['viaje-actividades', id]`, `['viaje-notas', id]`.
- QueryClient defaults: `staleTime: 5 * 60_000`, `gcTime: 24 * 60 * 60_000`, `refetchOnWindowFocus: true`, `refetchOnReconnect: true`, `retry: 1`.
- Persistencia: `localStorage` key `bb_rq_v1`, `maxAge: 24h`, `buster` = `version` de `mybolucompras/package.json`. Al `SIGNED_OUT` o `signOut()`: `queryClient.clear()` + borrar `bb_rq_v1`. Borrar también el caché viejo `bb_cache_v1_*` (ya lo hace `clearDataCache` en `AuthContext`; mantenerlo).
- Verificación de cada task: `cd mybolucompras && npx vitest run && npx vite build` en verde. ESLint del repo está roto de antes: no usarlo como gate.
- Sin `console.log` nuevos.

## Review Focus

1. **Logout → login con otro usuario:** no debe verse ni un gasto del usuario anterior (caché persistido limpio). Test en Task 1 (`clearPersistedCache` borra `bb_rq_v1`).
2. **Notebook dormida / sin red y vuelve:** los eventos realtime perdidos no deben dejar datos viejos → al `online` y al re-`SUBSCRIBED` del canal se invalidan todas las queries. Test en Task 2 (`shouldInvalidateAllOnStatus`).
3. **Gasto borrado desde el celu:** debe desaparecer en desktop sin recargar (DELETE sin filtro + `applyRowChange`). Test en Task 2.
4. **Evento realtime de una fila propia recién creada (eco de la mutación):** no duplicar en la lista (dedupe por `id`). Test en Task 2.
5. **Mutación optimista que falla (deudas/viajes):** la lista vuelve exactamente al estado previo. Test en Task 4 (`rollback` restaura snapshot) — lógica pura en `src/lib/optimistic.js`.

---

### Task 1: Infra de TanStack Query + persistencia

**Files:**
- Modify: `mybolucompras/package.json` (deps + script `"test": "vitest run"`)
- Create: `mybolucompras/src/lib/queryKeys.js`
- Create: `mybolucompras/src/lib/queryClient.js`
- Modify: `mybolucompras/src/main.jsx`
- Modify: `mybolucompras/src/context/AuthContext.jsx`
- Test: `mybolucompras/src/lib/queryKeys.test.js`, `mybolucompras/src/lib/queryClient.test.js`

**Interfaces:**
- Produces:
  - `export const qk = { gastos(uid), config(uid), deudas(uid), viajes(uid), viaje(id), viajeGastos(id), viajePagos(id), viajeActividades(id), viajeNotas(id) }` → arrays de Global Constraints.
  - `export const queryClient: QueryClient`
  - `export const persister` (de `createSyncStoragePersister({ storage: window.localStorage, key: 'bb_rq_v1' })`)
  - `export const PERSIST_KEY = 'bb_rq_v1'`
  - `export function clearPersistedCache(): void` → `queryClient.clear()` + `localStorage.removeItem(PERSIST_KEY)` (try/catch).

- [ ] **Step 1:** `git checkout -b feat/desktop-tanstack-query` (desde `feat/desktop-redesign`). `cd mybolucompras && npm i @tanstack/react-query@^5 @tanstack/react-query-persist-client@^5 @tanstack/query-sync-storage-persister@^5 && npm i -D vitest@^2`. Agregar script `"test": "vitest run"`. Vitest corre con environment `node` por defecto; para `localStorage` en `queryClient.test.js` usar `// @vitest-environment jsdom` solo si hace falta (si no, stub manual de `globalThis.localStorage` en el test — preferido, evita instalar jsdom).
- [ ] **Step 2: Tests que fallan**

```js
// queryKeys.test.js
import { qk } from './queryKeys';
test('keys exactas', () => {
  expect(qk.gastos('u1')).toEqual(['gastos', 'u1']);
  expect(qk.config('u1')).toEqual(['config', 'u1']);
  expect(qk.deudas('u1')).toEqual(['deudas', 'u1']);
  expect(qk.viajes('u1')).toEqual(['viajes', 'u1']);
  expect(qk.viaje('v1')).toEqual(['viaje', 'v1']);
  expect(qk.viajeGastos('v1')).toEqual(['viaje-gastos', 'v1']);
  expect(qk.viajePagos('v1')).toEqual(['viaje-pagos', 'v1']);
  expect(qk.viajeActividades('v1')).toEqual(['viaje-actividades', 'v1']);
  expect(qk.viajeNotas('v1')).toEqual(['viaje-notas', 'v1']);
});
// queryClient.test.js
test('clearPersistedCache borra bb_rq_v1 y vacía el caché', () => {
  // stub localStorage con Map; setear 'bb_rq_v1'; queryClient.setQueryData(['gastos','u1'], [1])
  clearPersistedCache();
  expect(localStorage.getItem('bb_rq_v1')).toBeNull();
  expect(queryClient.getQueryData(['gastos', 'u1'])).toBeUndefined();
});
test('defaults', () => {
  const d = queryClient.getDefaultOptions().queries;
  expect(d.staleTime).toBe(300000);
  expect(d.gcTime).toBe(86400000);
  expect(d.retry).toBe(1);
});
```

- [ ] **Step 3:** `npx vitest run` → FAIL (módulos no existen).
- [ ] **Step 4:** Implementar `queryKeys.js`, `queryClient.js`. En `main.jsx` envolver `<App />` (dentro de `AuthProvider`) con `<PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 86400000, buster: pkg.version }}>` (importar `version` desde `../package.json`). En `AuthContext`: llamar `clearPersistedCache()` en `SIGNED_OUT` y en `signOut()`; memoizar `value` con `useMemo` (deps: `user, session, loading, demo`; las funciones son estables o se envuelven en `useCallback`).
- [ ] **Step 5:** `npx vitest run && npx vite build` → PASS.
- [ ] **Step 6:** Commit `feat(desktop): infraestructura TanStack Query con caché persistida`.

---

### Task 2: Realtime único que parcha o invalida

**Files:**
- Create: `mybolucompras/src/lib/realtimeCache.js`
- Create: `mybolucompras/src/hooks/useRealtimeSync.js`
- Modify: `mybolucompras/src/services/gastosService.js` (exportar `mapFromDB` como `mapGastoFromDB`)
- Test: `mybolucompras/src/lib/realtimeCache.test.js`

**Interfaces:**
- Consumes: `qk`, `queryClient` (Task 1).
- Produces:
  - `applyRowChange(list: any[] | undefined, payload: { eventType: 'INSERT'|'UPDATE'|'DELETE', new: object, old: object }, mapRow: (row) => any): any[] | undefined` — INSERT: antepone `mapRow(new)` salvo que ya exista ese `id` (entonces reemplaza); UPDATE: reemplaza por `id` (si no existe, antepone); DELETE: filtra `old.id`; si `list` es `undefined` devuelve `undefined` (no inventa caché).
  - `shouldInvalidateAllOnStatus(prevStatus: string|null, status: string): boolean` → `true` solo si `status === 'SUBSCRIBED'` y `prevStatus !== null` (re-suscripción, no la primera).
  - `useRealtimeSync(): void` — se monta una vez dentro de la zona protegida (Task 3 lo monta).

- [ ] **Step 1: Tests que fallan** (`realtimeCache.test.js`)

```js
const map = (r) => ({ id: r.id, objeto: r.objeto });
test('INSERT antepone', () => {
  expect(applyRowChange([{ id: 1, objeto: 'a' }], { eventType: 'INSERT', new: { id: 2, objeto: 'b' }, old: {} }, map))
    .toEqual([{ id: 2, objeto: 'b' }, { id: 1, objeto: 'a' }]);
});
test('INSERT eco de fila existente no duplica', () => {
  expect(applyRowChange([{ id: 2, objeto: 'b' }], { eventType: 'INSERT', new: { id: 2, objeto: 'b2' }, old: {} }, map))
    .toEqual([{ id: 2, objeto: 'b2' }]);
});
test('UPDATE reemplaza', () => { /* [{1,'a'}] + UPDATE {1,'z'} → [{1,'z'}] */ });
test('DELETE remoto quita por old.id', () => {
  expect(applyRowChange([{ id: 1 }, { id: 2 }], { eventType: 'DELETE', new: {}, old: { id: 1 } }, map)).toEqual([{ id: 2 }]);
});
test('DELETE de id ajeno no cambia nada', () => { /* old.id 99 → misma lista */ });
test('sin caché devuelve undefined', () => {
  expect(applyRowChange(undefined, { eventType: 'INSERT', new: { id: 1 }, old: {} }, map)).toBeUndefined();
});
test('invalidar todo solo en re-suscripción', () => {
  expect(shouldInvalidateAllOnStatus(null, 'SUBSCRIBED')).toBe(false);
  expect(shouldInvalidateAllOnStatus('CHANNEL_ERROR', 'SUBSCRIBED')).toBe(true);
  expect(shouldInvalidateAllOnStatus('SUBSCRIBED', 'CLOSED')).toBe(false);
});
```

- [ ] **Step 2:** `npx vitest run` → FAIL.
- [ ] **Step 3:** Implementar `realtimeCache.js`.
- [ ] **Step 4:** Implementar `useRealtimeSync()`: no-op si `!user` o demo. Un canal `bb-rt-${user.id}` con:
  - `gastos` INSERT/UPDATE con `filter: user_id=eq.${uid}` y `gastos` DELETE **sin filtro** → `queryClient.setQueryData(qk.gastos(uid), l => applyRowChange(l, p, mapGastoFromDB))`.
  - `configuracion_usuario` (filtro `user_id`) → `invalidateQueries({ queryKey: qk.config(uid) })`.
  - `deudores` `*` filtro `user_id` + DELETE sin filtro → invalidate `qk.deudas(uid)`.
  - `viajes`, `viaje_participantes` → invalidate `['viajes']` y `['viaje']` (prefijo).
  - `viaje_gastos` → invalidate `['viaje-gastos']`; `viaje_pagos` → `['viaje-pagos']`; `viaje_actividades` → `['viaje-actividades']`.
  - `.subscribe(status => …)`: guardar status previo en `useRef`; si `shouldInvalidateAllOnStatus` → `queryClient.invalidateQueries()`.
  - `window` `online` → `queryClient.invalidateQueries()`.
  - Cleanup: `supabase.removeChannel`, remover listener.
- [ ] **Step 5:** `npx vitest run && npx vite build` → PASS.
- [ ] **Step 6:** Commit `feat(desktop): realtime único que parcha gastos e invalida el resto`.

---

### Task 3: `DataContext` sobre TanStack + layout protegido único

**Files:**
- Modify: `mybolucompras/src/context/DataContext.jsx`
- Modify: `mybolucompras/src/App.jsx`

**Interfaces:**
- Consumes: `qk`, `useRealtimeSync` (Tasks 1-2).
- Produces: `useData()` con la MISMA forma actual: `{ gastos, mydata, loading, error, demo, cargarDatos, agregarGasto, editarGasto, eliminarGasto, actualizarEtiquetaGasto, actualizarConfig, actualizarCierre, actualizarFondos, agregarEtiqueta, eliminarEtiqueta, actualizarPresupuesto, toggleVisibilidadPresupuesto, setMydata }`. `setMydata` acepta objeto o función updater y escribe `qk.config(uid)`. `cargarDatos()` = `invalidateQueries` de gastos + config.

- [ ] **Step 1:** Reescribir `DataProvider`:
  - `useQuery({ queryKey: qk.gastos(uid), queryFn: gastosService.getAll, enabled: !!uid && !demo })`.
  - `useQuery({ queryKey: qk.config(uid), queryFn: fetchConfig, enabled: … })` donde `fetchConfig` conserva la lógica actual de `pendingConfig_${user.email}` (merge + `configuracionService.actualizar` + `removeItem`). Si `configData` es null, devolver el default de `mydata` actual (mismo objeto que hoy en `useState`).
  - Demo: `useState` inicial siembra `queryClient.setQueryData` con `DEMO_GASTOS` / `DEMO_MYDATA` una vez.
  - `gastos = data ?? []`, `mydata = data ?? DEFAULT_MYDATA`, `loading = !demo && (gastosQ.isPending || configQ.isPending)` (isPending es false si hay caché persistida), `error = (gastosQ.error || configQ.error)?.message ?? null`.
  - Mutaciones: misma lógica actual, pero `setGastos(fn)` → `queryClient.setQueryData(qk.gastos(uid), fn)`; `setMydata` idem con `qk.config(uid)`.
  - Eliminar: `readCache`/`bb_cache_v1` persistencia, el `useEffect` de realtime y el listener `focus` (los reemplazan Task 1-2).
  - `value` memoizado con deps `[gastos, mydata, loading, error, demo]` (funciones estables vía `useCallback` o refs).
- [ ] **Step 2:** `App.jsx`: crear `function ProtectedLayout()` que renderiza `<ProtectedRoute><DataProvider><RealtimeSync /><Outlet /></DataProvider></ProtectedRoute>` donde `RealtimeSync` es un componente que solo llama `useRealtimeSync()` y devuelve `null`. Las rutas protegidas cuelgan de un único `<Route element={<ProtectedLayout />}>`; quitar los `<Route element={<DeudoresProvider>…}>` y `<ViajesProvider>` (Tasks 4-5 eliminan los providers; en esta task dejarlos envolviendo el `<Outlet />` dentro de `ProtectedLayout` para que el build pase).
- [ ] **Step 3:** `npx vitest run && npx vite build` → PASS.
- [ ] **Step 4:** Commit `refactor(desktop): DataContext sobre TanStack Query y layout protegido único`.

---

### Task 4: `useDeudores` sobre TanStack (sin provider)

**Files:**
- Create: `mybolucompras/src/lib/optimistic.js`
- Modify: `mybolucompras/src/context/DeudoresContext.jsx`
- Modify: `mybolucompras/src/App.jsx` (quitar `DeudoresProvider`)
- Test: `mybolucompras/src/lib/optimistic.test.js`

**Interfaces:**
- Produces:
  - `optimisticUpdate(queryClient, key, updater): () => void` — guarda snapshot (`getQueryData`), aplica `setQueryData(key, updater)`, devuelve `rollback()` que restaura el snapshot exacto.
  - `useDeudores()` → `{ deudas, loading, error, agregarDeuda, editarDeuda, marcarPagada, eliminarDeuda, recargar }` (misma forma). `DeudoresProvider` se elimina; `useDeudores` ya no requiere provider.

- [ ] **Step 1: Test que falla**

```js
test('rollback restaura snapshot exacto', () => {
  const qc = new QueryClient();
  const prev = [{ id: 1 }, { id: 2 }];
  qc.setQueryData(['deudas', 'u'], prev);
  const rollback = optimisticUpdate(qc, ['deudas', 'u'], l => l.filter(d => d.id !== 1));
  expect(qc.getQueryData(['deudas', 'u'])).toEqual([{ id: 2 }]);
  rollback();
  expect(qc.getQueryData(['deudas', 'u'])).toBe(prev);
});
```

- [ ] **Step 2:** `npx vitest run` → FAIL. **Step 3:** implementar `optimistic.js`.
- [ ] **Step 4:** Reescribir `DeudoresContext.jsx`: `useQuery({ queryKey: qk.deudas(uid), queryFn: deudoresService.getAll, enabled: !!uid })`; mutaciones con `optimisticUpdate` + `rollback()` en catch (misma semántica optimista que hoy; `marcarPagada` mantiene la validación `deudaEntraEsteMes`). `recargar` = invalidate. Quitar `DeudoresProvider` de `App.jsx` (export puede quedar como passthrough `({children}) => children` solo si algo más lo importa; si no, borrarlo).
- [ ] **Step 5:** `npx vitest run && npx vite build` → PASS. **Step 6:** Commit `refactor(desktop): deudores con TanStack Query y caché entre pantallas`.

---

### Task 5: `useViajes` sobre TanStack + `ModoViajeChecker` sin queries duplicadas

**Files:**
- Modify: `mybolucompras/src/context/ViajesContext.jsx`
- Modify: `mybolucompras/src/components/ModoViajeChecker.jsx`
- Modify: `mybolucompras/src/App.jsx` (quitar `ViajesProvider`; mover `<ModoViajeChecker />` dentro de `ProtectedLayout`)
- Modify: `mybolucompras/src/pages/ViajesPage.jsx` (prefetch al hover)

**Interfaces:**
- Consumes: `qk`, `optimisticUpdate` (Task 4), `useData()` (Task 3).
- Produces: `useViajes()` → `{ viajes, loading, error, crear, editarViaje, cerrar, reabrir, eliminar, recargar }` (misma forma, sin provider). `prefetchViaje(queryClient, id): void` exportado desde `ViajesContext.jsx` — prefetch de `qk.viaje(id)`, `qk.viajeGastos(id)`, `qk.viajePagos(id)`.

- [ ] **Step 1:** `ViajesContext.jsx`: `useQuery({ queryKey: qk.viajes(uid), queryFn: viajesService.getAll, enabled: !!uid })`; mutaciones con `optimisticUpdate`/rollback como hoy; `cerrar`/`reabrir` además invalidan `qk.viaje(id)` y `qk.gastos(uid)` (cerrar genera gastos de resumen).
- [ ] **Step 2:** `ModoViajeChecker`: leer `mydata` de `useData()` y `viajes` de `useViajes()` en vez de llamar los services. Correr la lógica actual en un `useEffect` cuando ambos tienen datos (`!loading`), una sola vez por `user.id` (ref). Al desactivar modo viaje / confirmar: después de `configuracionService.actualizarModoViaje(...)` hacer `setMydata(prev => ({ ...prev, ...cambios }))`. `handleConfirmar` usa `mydata` del hook en vez de `configuracionService.get()`. Como ahora depende de `DataProvider`, se renderiza dentro de `ProtectedLayout`.
- [ ] **Step 3:** `ViajesPage`: en la tarjeta, `onMouseEnter={() => prefetchViaje(queryClient, v.id)}` (y `onFocus`).
- [ ] **Step 4:** `npx vitest run && npx vite build` → PASS. **Step 5:** Commit `refactor(desktop): viajes con TanStack Query, prefetch y modo viaje sin consultas duplicadas`.

---

### Task 6: `ViajeDetallePage` con queries por viaje

**Files:**
- Modify: `mybolucompras/src/pages/ViajeDetallePage.jsx`
- Modify: `mybolucompras/src/services/viajeNotasService.js` (si hace falta: `subscribeChecklist` sigue igual)

**Interfaces:**
- Consumes: `qk`, `prefetchViaje` keys (Task 5), `useRealtimeSync` invalida `['viaje-gastos']`, `['viaje-pagos']`, `['viaje-actividades']`, `['viaje']` (Task 2).

- [ ] **Step 1:** Página principal: reemplazar `cargar` + `useState` de `viaje/gastos/pagos` por 3 `useQuery` (`qk.viaje(id)` → `viajesService.getById`, `qk.viajeGastos(id)` → `viajeGastosService.getByViaje`, `qk.viajePagos(id)` → `viajePagosService.getByViaje`). Skeleton solo si `isPending` de `viaje` (sin caché). Error de query → toast `'Error al cargar el viaje'` una vez (useEffect sobre `error`).
- [ ] **Step 2:** Mutaciones: reemplazar cada `cargar()` por invalidar solo lo afectado — editar/imagen → `qk.viaje(id)` + `['viajes']`; agregar/eliminar gasto → `qk.viajeGastos(id)`; registrar pago (en `TabBalance` vía `onRefresh`) → `qk.viajePagos(id)`; cerrar/reabrir → `qk.viaje(id)`, `qk.viajeGastos(id)`, `qk.viajePagos(id)`, `['viajes']`, `['gastos']`.
- [ ] **Step 3:** `TabCalendario`: `useQuery(qk.viajeActividades(viaje.id), viajeActividadesService.getByViaje)`; mutaciones invalidan esa key. `TabNotas`: `useQuery(qk.viajeNotas(viaje.id), () => Promise.all([getChecklist, getNotas]).then(([checklist, notas]) => ({ checklist, notas })))`; la suscripción `subscribeChecklist` existente pasa a `invalidateQueries(qk.viajeNotas(viaje.id))` en vez de `cargar`; mutaciones invalidan esa key. Conservar los `useState` de UI (inputs, tabs, modales).
- [ ] **Step 4:** `npx vitest run && npx vite build` → PASS. **Step 5:** Commit `refactor(desktop): detalle de viaje con caché por viaje e invalidación puntual`.

---

### Task 7: Verificación final

- [ ] **Step 1:** `cd mybolucompras && npx vitest run && npx vite build` → PASS. `git grep -n "bb_cache_v1_" src` → solo en `AuthContext` (limpieza legacy).
- [ ] **Step 2:** `git grep -nE "DeudoresProvider|ViajesProvider" src` → sin usos.
- [ ] **Step 3:** Dejar al usuario el checklist manual (requiere login, `npm run dev`): (a) recargar app → datos al instante sin skeleton; (b) Gastos ↔ Deudores ↔ Viajes sin skeleton ni requests repetidos (DevTools Network); (c) cargar/borrar un gasto desde el celu → aparece/desaparece solo; (d) gasto de otro participante en un viaje → aparece en detalle; (e) cortar wifi, cambiar algo desde el celu, reconectar → se actualiza; (f) logout + login con otra cuenta → nada del usuario anterior; (g) modo demo sigue andando.
