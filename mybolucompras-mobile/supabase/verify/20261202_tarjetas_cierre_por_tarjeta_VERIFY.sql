-- supabase/verify/20261202_tarjetas_cierre_por_tarjeta_VERIFY.sql
-- Solo lectura salvo la seccion PRE (crea schema migracion_verif con snapshot).
-- Correr cada seccion en el SQL Editor y comparar con lo esperado en los comentarios.

-- ============================================================
-- PRE (correr ANTES de la migracion)
-- ============================================================
CREATE SCHEMA IF NOT EXISTS migracion_verif;

DROP TABLE IF EXISTS migracion_verif.pre_conteos;
CREATE TABLE migracion_verif.pre_conteos AS
SELECT 'gastos_total'::text AS metrica, count(*)::bigint AS n FROM public.gastos
UNION ALL SELECT 'gastos_credito', count(*) FROM public.gastos WHERE tipo = 'credito'
UNION ALL SELECT 'gastos_credito_con_primera_cuota', count(*) FROM public.gastos WHERE tipo = 'credito' AND primera_cuota IS NOT NULL
UNION ALL SELECT 'deudores_total', count(*) FROM public.deudores
UNION ALL SELECT 'config_con_cierre', count(*) FROM public.configuracion_usuario WHERE cierre IS NOT NULL
UNION ALL SELECT 'usuarios_con_credito', count(DISTINCT user_id) FROM public.gastos WHERE tipo = 'credito';

DROP TABLE IF EXISTS migracion_verif.pre_primera_cuota;
CREATE TABLE migracion_verif.pre_primera_cuota AS
SELECT id, primera_cuota FROM public.gastos;

-- Revisar PRE: lista de combinaciones banco+medio que el backfill va a crear
SELECT g.user_id, coalesce(nullif(trim(g.banco), ''), 'Sin banco') AS banco, g.medio, count(*) AS compras
FROM public.gastos g
WHERE g.tipo = 'credito'
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3;

-- ============================================================
-- POST (correr DESPUES de la migracion)
-- ============================================================

-- P1. Conteos de gastos/deudores/config: deben ser IGUALES a PRE.
SELECT p.metrica, p.n AS pre, post.n AS post, (p.n = post.n) AS ok
FROM migracion_verif.pre_conteos p
JOIN (
  SELECT 'gastos_total'::text AS metrica, count(*)::bigint AS n FROM public.gastos
  UNION ALL SELECT 'gastos_credito', count(*) FROM public.gastos WHERE tipo = 'credito'
  UNION ALL SELECT 'gastos_credito_con_primera_cuota', count(*) FROM public.gastos WHERE tipo = 'credito' AND primera_cuota IS NOT NULL
  UNION ALL SELECT 'deudores_total', count(*) FROM public.deudores
  UNION ALL SELECT 'config_con_cierre', count(*) FROM public.configuracion_usuario WHERE cierre IS NOT NULL
  UNION ALL SELECT 'usuarios_con_credito', count(DISTINCT user_id) FROM public.gastos WHERE tipo = 'credito'
) post USING (metrica);
-- Esperado: ok = true en todas las filas.

-- P2. Ninguna compra en credito sin tarjeta_id. Esperado: 0.
SELECT count(*) AS credito_sin_tarjeta FROM public.gastos WHERE tipo = 'credito' AND tarjeta_id IS NULL;

-- P3. Ningun gasto apunta a tarjeta de OTRO usuario. Esperado: 0.
SELECT count(*) AS tarjeta_de_otro_usuario
FROM public.gastos g JOIN public.tarjetas t ON t.id = g.tarjeta_id
WHERE t.user_id::text <> g.user_id::text;

-- P4. Gastos que NO son credito no tienen tarjeta_id. Esperado: 0.
SELECT count(*) AS no_credito_con_tarjeta FROM public.gastos WHERE tipo IS DISTINCT FROM 'credito' AND tarjeta_id IS NOT NULL;

-- P5. primera_cuota no cambio en filas existentes. Esperado: 0 (si no, listar y revisar).
SELECT count(*) AS primera_cuota_cambiada
FROM migracion_verif.pre_primera_cuota p
JOIN public.gastos g ON g.id = p.id
WHERE p.primera_cuota IS DISTINCT FROM g.primera_cuota;

-- P6. Tarjetas creadas: duplicados por identidad. Esperado: 0 filas.
SELECT user_id, banco, red, ultimos4, alias, count(*)
FROM public.tarjetas
GROUP BY user_id, banco, red, ultimos4, alias
HAVING count(*) > 1;

-- P7. Tarjetas copiadas del global: cierre/vto distinto al de configuracion_usuario. Esperado: 0 (salvo cambios posteriores).
SELECT t.id, t.user_id, t.banco, t.red
FROM public.tarjetas t
JOIN public.configuracion_usuario c ON c.user_id::text = t.user_id::text
WHERE t.cierre IS DISTINCT FROM nullif(c.cierre::text, '')::date
   OR t.vencimiento IS DISTINCT FROM nullif(c.vencimiento::text, '')::date;

-- P8. Conteo de tarjetas por usuario (revisar contra P-compras del PRE).
SELECT user_id, count(*) AS tarjetas, sum(CASE WHEN banco = 'Sin tarjeta' THEN 1 ELSE 0 END) AS por_defecto
FROM public.tarjetas GROUP BY user_id ORDER BY user_id;

-- P9. Idempotencia: correr la migracion DOS veces (en staging). Guardar P8 antes y despues: deben ser iguales.

-- P10. Politicas RLS de tarjetas presentes (4 esperadas).
SELECT policyname, cmd FROM pg_policies WHERE schemaname = 'public' AND tablename = 'tarjetas' ORDER BY policyname;

-- P11. Trigger y funciones nuevas existen.
SELECT tgname FROM pg_trigger
WHERE tgname IN ('trg_recalcular_primera_cuota_tarjeta', 'trg_primera_cuota_gasto', 'trg_recalcular_primera_cuota')
  AND NOT tgisinternal;
-- Esperado: las 3 filas. trg_primera_cuota_gasto debe estar HABILITADO (tgenabled = 'O').
SELECT tgname, tgenabled FROM pg_trigger WHERE tgname = 'trg_primera_cuota_gasto';

-- P12. Version de PostgreSQL (requiere 15+ por NULLS NOT DISTINCT).
SHOW server_version;

-- ============================================================
-- POST-ROLLBACK (correr despues de rollback/..._ROLLBACK.sql)
-- ============================================================
-- R1. Tabla tarjetas ya no existe. Esperado: NULL.
SELECT to_regclass('public.tarjetas') AS tarjetas_existe;
-- R2. Columna tarjeta_id ya no existe. Esperado: 0 filas.
SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'gastos' AND column_name = 'tarjeta_id';
-- R3. primera_cuota sin cambios vs PRE. Esperado: 0.
SELECT count(*) AS primera_cuota_cambiada
FROM migracion_verif.pre_primera_cuota p JOIN public.gastos g ON g.id = p.id
WHERE p.primera_cuota IS DISTINCT FROM g.primera_cuota;
-- R4. Cuando todo esta OK, borrar el schema de verificacion:
-- DROP SCHEMA migracion_verif CASCADE;

-- P13. Ancla de dia 29-31 (sin deriva a 28). Todas las filas deben dar ok = true.
SELECT caso, got, esperado, (got = esperado) AS ok FROM (VALUES
  ('ancla 31-mar -1m',        public.fecha_dia_ancla(DATE '2026-03-31', 31, -1)::text, '2026-02-28'),
  ('ancla 28-feb  -1m dia31', public.fecha_dia_ancla(DATE '2026-02-28', 31, -1)::text, '2026-01-31'),
  ('ancla 31-ene  +1m',       public.fecha_dia_ancla(DATE '2026-01-31', 31,  1)::text, '2026-02-28'),
  ('ancla 31-ene  +2m',       public.fecha_dia_ancla(DATE '2026-01-31', 31,  2)::text, '2026-03-31')
) v(caso, got, esperado);
