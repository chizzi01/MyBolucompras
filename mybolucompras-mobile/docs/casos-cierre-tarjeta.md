# Casos de validación: primera cuota por tarjeta (20261202)

Regla: la compra entra en el primer cierre >= fecha de compra (día de cierre inclusive). `primera_cuota` = mes (YYYY-MM) del vencimiento de ese resumen.
Valores esperados calculados a mano; SQL (`calcular_primera_cuota_tarjeta`) y JS (`indicePrimeraCuota`) deben dar lo mismo.

## Tabla de 13 casos (cierre/vto como se indica; año 2026 salvo nota)

| # | Tarjeta | Compra | Esperado | Qué valida |
|---|---|---|---|---|
| 1 | cierre día 15, vto día 25 | 10-ene | 2026-01 | antes del cierre |
| 2 | idem | 15-ene | 2026-01 | día de cierre inclusive |
| 3 | idem | 16-ene | 2026-02 | primer día post-cierre |
| 4 | idem | 31-dic-2025 | 2026-01 | cruce de año |
| 5 | idem | 16-dic | 2027-01 | cruce de año hacia adelante |
| 6 | cierre 28, vto día 7 del mes siguiente | 28-ene | 2026-02 | vto en mes siguiente |
| 7 | idem | 29-ene | 2026-03 | cierre 28-feb, vto 7-mar |
| 8 | tarjeta sin cierre y sin global | 10-ene | 2026-01 | fallback = mes de compra |
| 9 | tarjeta con vto-cierre > 25 días, global válido | 10-ene | resultado del global | fallback al global (SQL); JS hoy da ciclo null → divergencia |
| 10 | tarjeta válida, cuotas 1 vs 12 | 10-ene | igual en ambas | primera_cuota no depende de cuotas |
| 11 | gasto es_fijo o tipo != crédito | cualquiera | NULL | no calcula |
| 12 | UPDATE fecha o tarjeta_id de un gasto | nueva fecha/tarjeta | recalcula | trigger BEFORE UPDATE |
| 13 | tarjeta sin cierre → se carga cierre | compras con primera_cuota = mes de compra | recalcula solo esas | trg_recalcular_primera_cuota_tarjeta; las ya fijadas no cambian |

## Casos 29/30/31 (bug de anclaje del día)

Cierre guardado como fecha ya recortada (p. ej. 2026-02-28 para "día 31"). Sumar meses desde esa fecha deriva al día 28. Esperado = anclando el día y recortando al fin de cada mes. vto = día 10 del mes siguiente al cierre.

| # | Cierre (día) | Compra | Esperado | Resultado con bug |
|---|---|---|---|---|
| 14 | 31 | 30-ene | 2026-02 | ok |
| 15 | 31 | 31-ene | 2026-02 | ok |
| 16 | 31 | 1-feb | 2026-03 (cierre 28-feb) | ok |
| 17 | 31 | 29-mar | 2026-04 (cierre 31-mar) | 2026-04 si c1=31-ene; 2026-05 si c1=28-feb recortado y compra 30-mar |
| 18 | 31 | 30-mar | 2026-04 | 2026-05 con c1=28-feb (28-mar < 30-mar → salta un ciclo) |
| 19 | 31 | 31-mar | 2026-04 | 2026-05 con c1=28-feb |
| 20 | 30 | 30-ene | 2026-02 | ok |
| 21 | 30 | 31-ene | 2026-03 (cierre 28-feb) | ok |
| 22 | 30 | 30-mar / 31-mar | 2026-04 / 2026-05 (cierre 30-abr) | 31-mar: bug si c1 recortado a 28 |
| 23 | 29 | 29-ene | 2026-02 | ok |
| 24 | 29 | 30-ene | 2026-03 (cierre 28-feb, año no bisiesto) | ok |
| 25 | 29, año 2028 (bisiesto) | 29-feb | 2028-03 (cierre 29-feb) | ok |
| 26 | 29 | 29-mar-2026 | 2026-04 | 2026-05 si c1=28-feb |

Criterio de aceptación: SQL y JS idénticos en los 26 casos, con el cierre guardado como día (1-31) o como fecha recortada. Casos sensibles: 17-19, 22, 26.

## Reparos abiertos
1. Anclaje del día (casos 14-26): `cuotas.js:26` `addMonths`, `:106` `indicePrimeraCuota`, y `make_interval` en la función SQL.
2. Divergencia SQL/JS en caso 9 (DBA).
3. Falta check `tarjeta.user_id = gasto.user_id` (DBA).
