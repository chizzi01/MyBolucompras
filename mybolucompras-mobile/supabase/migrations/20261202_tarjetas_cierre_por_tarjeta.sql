-- supabase/migrations/20261202_tarjetas_cierre_por_tarjeta.sql
-- ESTADO: BORRADOR PARA REVISION. NO APLICADO EN PROD.
-- Correr a mano en el SQL Editor de Supabase, PRIMERO en staging/copia.
--
-- PREREQUISITOS (ya aplicados): 20261001_primera_cuota.sql (calcular_primera_cuota,
-- trg_primera_cuota_gasto) y 20261104_recalcular_primera_cuota.sql (trigger en configuracion_usuario).
--
-- QUE HACE:
--   1. Crea public.tarjetas (cierre/vto POR TARJETA, RLS por user_id).
--   2. gastos.tarjeta_id (FK nullable, ON DELETE SET NULL) + indice.
--   3. Backfill idempotente (excluye copias recibidas de gastos compartidos: no son tarjeta del usuario): una tarjeta por cada banco+red de compras en credito del usuario,
--      copiando cierre/vto GLOBAL. Compras en credito sin red reconocible -> tarjeta por defecto
--      ('Sin tarjeta'). Luego asigna gastos.tarjeta_id. NO cambia primera_cuota existente
--      (trigger de gastos deshabilitado durante el backfill; las fechas son las mismas).
--   4. calcular_primera_cuota_tarjeta(fecha, owner, tarjeta): usa cierre de la tarjeta;
--      si la tarjeta no existe / no es del dueño / no tiene cierre -> FALLBACK al global.
--      Tarjeta con cierre pero vto invalido -> mes de compra (como JS, NO cae al global).
--      Dia de cierre 29-31 anclado (fecha_dia_ancla), sin deriva a dia 28.
--      calcular_primera_cuota(fecha, owner) queda como wrapper (tarjeta NULL = comportamiento previo).
--   5. Triggers de gastos y de recalculo (configuracion_usuario y tarjetas) usan la tarjeta del gasto.
--
-- NO SE TOCA: configuracion_usuario.cierre* (queda como fallback), deudores (siguen con global),
-- 20261102 (no lee cierre; sus funciones cerrar_viaje/reabrir_viaje/vp_select no dependen de esto).
--
-- ROLLBACK: supabase/rollback/20261202_tarjetas_cierre_por_tarjeta_ROLLBACK.sql
-- VERIFICACION (antes y despues): supabase/verify/20261202_tarjetas_cierre_por_tarjeta_VERIFY.sql
--
-- REQUIERE PostgreSQL 15+ (UNIQUE NULLS NOT DISTINCT). Verificar con: SHOW server_version;
-- Si es menor, quitar "NULLS NOT DISTINCT" y dejar la unicidad a cargo del NOT EXISTS del backfill.

BEGIN;

-- ============================================================
-- 1. Tabla tarjetas
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tarjetas (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  banco                text NOT NULL,
  red                  text CHECK (red IS NULL OR red IN ('visa', 'mastercard', 'amex')),
  ultimos4             text CHECK (ultimos4 IS NULL OR ultimos4 ~ '^[0-9]{4}$'),
  alias                text,
  color                text,
  cierre               date,
  vencimiento          date,
  cierre_anterior      date,
  vencimiento_anterior date,
  orden                integer NOT NULL DEFAULT 0,
  activa               boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

-- Identidad de tarjeta: banco + red + ultimos4 + alias (NULL cuenta como igual).
CREATE UNIQUE INDEX IF NOT EXISTS tarjetas_identidad_uniq
  ON public.tarjetas (user_id, banco, red, ultimos4, alias) NULLS NOT DISTINCT;

CREATE INDEX IF NOT EXISTS idx_tarjetas_user_id ON public.tarjetas (user_id);

ALTER TABLE public.tarjetas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tarjetas_select" ON public.tarjetas;
DROP POLICY IF EXISTS "tarjetas_insert" ON public.tarjetas;
DROP POLICY IF EXISTS "tarjetas_update" ON public.tarjetas;
DROP POLICY IF EXISTS "tarjetas_delete" ON public.tarjetas;
CREATE POLICY "tarjetas_select" ON public.tarjetas FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "tarjetas_insert" ON public.tarjetas FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tarjetas_update" ON public.tarjetas FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tarjetas_delete" ON public.tarjetas FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- 2. gastos.tarjeta_id
-- ============================================================
ALTER TABLE public.gastos
  ADD COLUMN IF NOT EXISTS tarjeta_id uuid REFERENCES public.tarjetas(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_gastos_tarjeta_id ON public.gastos (tarjeta_id);

-- ============================================================
-- 3. Calculo de primera cuota con la tarjeta del gasto
-- ============================================================
-- Mapeo medio -> red (valores de MEDIOS_DE_PAGO en src/constants/catalogos.js).
-- Helper temporal: se borra al final del backfill.
CREATE OR REPLACE FUNCTION public.tmp_tarjeta_red_desde_medio(p_medio text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE lower(trim(coalesce(p_medio, '')))
    WHEN 'visa' THEN 'visa'
    WHEN 'mastercard' THEN 'mastercard'
    WHEN 'american express' THEN 'amex'
    WHEN 'amex' THEN 'amex'
  END
$$;

-- Copia recibida de un gasto compartido (la compra la hizo el otro con SU tarjeta).
-- Misma regla que el backfill de 20261001.
CREATE OR REPLACE FUNCTION public.tmp_es_copia_compartida(p_user text, p_con text, p_objeto text, p_fecha text)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT nullif(p_con, '') IS NOT NULL AND (
    p_objeto LIKE '%(Compartido por %)'
    OR EXISTS (SELECT 1 FROM public.deudores d
                WHERE d.user_id::text = p_user
                  AND d.compartido_con_user_id::text = p_con
                  AND d.fecha_deuda::text = p_fecha
                  AND d.es_acreedor = false))
$$;

-- Fecha del dia p_dia (ancla) en el mes de p_base + p_meses, recortada al ultimo dia del mes.
-- Anclar el DIA evita la deriva de restar/sumar meses sobre una fecha ya recortada
-- (31-mar - 1 mes = 28-feb; 28-feb - 1 mes = 28-ene, y no 31-ene).
CREATE OR REPLACE FUNCTION public.fecha_dia_ancla(p_base date, p_dia int, p_meses int)
RETURNS date LANGUAGE sql IMMUTABLE AS $$
  SELECT (m + (least(p_dia, extract(day FROM (m + interval '1 month' - interval '1 day'))::int) - 1))::date
    FROM (SELECT (date_trunc('month', p_base) + make_interval(months => p_meses))::date AS m) s
$$;

CREATE OR REPLACE FUNCTION public.calcular_primera_cuota_tarjeta(p_fecha date, p_owner uuid, p_tarjeta uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  c0 date; v0 date; c1 date; v1 date; k int;
  d1 int; d0 int; usa_tarjeta boolean := false;
BEGIN
  IF p_fecha IS NULL THEN RETURN NULL; END IF;

  -- 1) Cierre de la tarjeta del gasto: solo si es del mismo dueño y trae cierre
  --    (igual que fechasTarjeta() en src/utils/cuotas.js).
  IF p_tarjeta IS NOT NULL THEN
    SELECT t.cierre, t.vencimiento, t.cierre_anterior, t.vencimiento_anterior, true
      INTO c1, v1, c0, v0, usa_tarjeta
      FROM public.tarjetas t
     WHERE t.id = p_tarjeta AND t.user_id = p_owner AND t.cierre IS NOT NULL;
  END IF;

  -- 2) Sin tarjeta (o sin cierre): cierre global de configuracion_usuario (comportamiento previo).
  --    Si la tarjeta trae cierre pero es inconsistente NO se cae al global: igual que JS,
  --    queda "mes de compra".
  IF NOT coalesce(usa_tarjeta, false) THEN
    SELECT nullif(cierre::text, '')::date, nullif(vencimiento::text, '')::date,
           nullif(cierre_anterior::text, '')::date, nullif(vencimiento_anterior::text, '')::date
      INTO c1, v1, c0, v0
      FROM configuracion_usuario WHERE user_id::text = p_owner::text;
  END IF;

  -- Sin tarjeta configurada (o inconsistente): primera cuota = mes de compra.
  IF c1 IS NULL OR v1 IS NULL OR (v1 - c1) NOT BETWEEN 1 AND 25 THEN
    RETURN to_char(p_fecha, 'YYYY-MM');
  END IF;

  d1 := extract(day FROM c1)::int;
  IF c0 IS NULL OR v0 IS NULL OR (v0 - c0) NOT BETWEEN 1 AND 25 OR (c1 - c0) NOT BETWEEN 20 AND 45 THEN
    c0 := public.fecha_dia_ancla(c1, d1, -1);
    v0 := public.fecha_dia_ancla(v1, extract(day FROM v1)::int, -1);
    d0 := d1;  -- derivado: mantiene el ancla del cierre actual (no el dia ya recortado)
  ELSE
    d0 := extract(day FROM c0)::int;
  END IF;

  IF p_fecha > c1 THEN
    k := 1;
    WHILE p_fecha > public.fecha_dia_ancla(c1, d1, k) AND k < 600 LOOP k := k + 1; END LOOP;
    RETURN to_char(v1 + make_interval(months => k), 'YYYY-MM');
  END IF;

  IF p_fecha > c0 THEN RETURN to_char(v1, 'YYYY-MM'); END IF;

  k := 0;
  WHILE p_fecha <= public.fecha_dia_ancla(c0, d0, -(k + 1)) AND k < 600 LOOP k := k + 1; END LOOP;
  RETURN to_char(v0 - make_interval(months => k), 'YYYY-MM');
END $$;

-- Firma previa, sin tarjeta: se mantiene como wrapper para deudores y llamadas existentes.
CREATE OR REPLACE FUNCTION public.calcular_primera_cuota(p_fecha date, p_owner uuid)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT public.calcular_primera_cuota_tarjeta(p_fecha, p_owner, NULL::uuid)
$$;

-- Trigger de gastos: ademas recalcula si cambia la tarjeta del gasto.
CREATE OR REPLACE FUNCTION public.set_primera_cuota_gasto()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(NEW.es_fijo, false) OR NEW.tipo IS DISTINCT FROM 'credito' THEN
    NEW.primera_cuota := NULL;
  ELSIF TG_OP = 'INSERT' OR NEW.primera_cuota IS NULL
     OR NEW.fecha IS DISTINCT FROM OLD.fecha OR OLD.tipo IS DISTINCT FROM 'credito'
     OR NEW.tarjeta_id IS DISTINCT FROM OLD.tarjeta_id THEN
    NEW.primera_cuota := calcular_primera_cuota_tarjeta(
      nullif(NEW.fecha::text, '')::date,
      coalesce(auth.uid(), NEW.user_id::uuid),
      NEW.tarjeta_id);
  END IF;
  -- La tarjeta guardada tiene que ser del dueño de la fila. En la copia de un gasto compartido
  -- (insertada por otro usuario) la tarjeta del creador se uso arriba para calcular y no se guarda.
  IF NEW.tarjeta_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.tarjetas t
        WHERE t.id = NEW.tarjeta_id AND t.user_id::text = NEW.user_id::text) THEN
    NEW.tarjeta_id := NULL;
  END IF;
  RETURN NEW;
END $$;

-- Trigger de configuracion_usuario (antes 20261104): al cargar el cierre GLOBAL por primera vez,
-- recalcula las compras del usuario que siguen en el fallback "mes de compra".
CREATE OR REPLACE FUNCTION public.recalcular_primera_cuota_usuario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(OLD.cierre::text, '') = '' AND coalesce(NEW.cierre::text, '') <> '' THEN
    UPDATE public.gastos g
       SET primera_cuota = calcular_primera_cuota_tarjeta(nullif(g.fecha::text, '')::date, NEW.user_id::uuid, g.tarjeta_id)
     WHERE g.user_id::text = NEW.user_id::text
       AND g.tipo = 'credito' AND NOT coalesce(g.es_fijo, false)
       AND g.primera_cuota = to_char(nullif(g.fecha::text, '')::date, 'YYYY-MM');

    UPDATE public.deudores d
       SET primera_cuota = calcular_primera_cuota(nullif(d.fecha_deuda::text, '')::date, NEW.user_id::uuid)
     WHERE d.user_id::text = NEW.user_id::text
       AND d.tipo = 'credito' AND NOT coalesce(d.es_fijo, false)
       AND d.primera_cuota = to_char(nullif(d.fecha_deuda::text, '')::date, 'YYYY-MM');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_recalcular_primera_cuota ON public.configuracion_usuario;
CREATE TRIGGER trg_recalcular_primera_cuota
  AFTER UPDATE ON public.configuracion_usuario
  FOR EACH ROW EXECUTE FUNCTION public.recalcular_primera_cuota_usuario();

-- Trigger de tarjetas: al cargar el cierre de UNA tarjeta por primera vez, recalcula sus compras
-- que siguen en el fallback "mes de compra". Mismo criterio que el trigger de configuracion_usuario.
CREATE OR REPLACE FUNCTION public.recalcular_primera_cuota_tarjeta()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.cierre IS NULL AND NEW.cierre IS NOT NULL THEN
    UPDATE public.gastos g
       SET primera_cuota = calcular_primera_cuota_tarjeta(nullif(g.fecha::text, '')::date, NEW.user_id, NEW.id)
     WHERE g.tarjeta_id = NEW.id
       AND g.tipo = 'credito' AND NOT coalesce(g.es_fijo, false)
       AND g.primera_cuota = to_char(nullif(g.fecha::text, '')::date, 'YYYY-MM');
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_recalcular_primera_cuota_tarjeta ON public.tarjetas;
CREATE TRIGGER trg_recalcular_primera_cuota_tarjeta
  AFTER UPDATE OF cierre ON public.tarjetas
  FOR EACH ROW EXECUTE FUNCTION public.recalcular_primera_cuota_tarjeta();

-- ============================================================
-- 4. Backfill idempotente
-- ============================================================
-- El trigger de gastos no debe mover primera_cuota existente durante el backfill:
-- la tarjeta nueva copia el cierre global, asi que el resultado es el mismo.
ALTER TABLE public.gastos DISABLE TRIGGER trg_primera_cuota_gasto;

-- 4a. Una tarjeta por cada banco+red usada en compras en credito del usuario.
INSERT INTO public.tarjetas (user_id, banco, red, cierre, vencimiento, cierre_anterior, vencimiento_anterior)
SELECT x.user_id, x.banco, x.red,
       nullif(c.cierre::text, '')::date,
       nullif(c.vencimiento::text, '')::date,
       nullif(c.cierre_anterior::text, '')::date,
       nullif(c.vencimiento_anterior::text, '')::date
FROM (
  SELECT DISTINCT g.user_id::uuid AS user_id,
         coalesce(nullif(trim(g.banco), ''), 'Sin banco') AS banco,
         public.tmp_tarjeta_red_desde_medio(g.medio) AS red
  FROM public.gastos g
  WHERE g.tipo = 'credito'
    AND public.tmp_tarjeta_red_desde_medio(g.medio) IS NOT NULL
    AND NOT public.tmp_es_copia_compartida(g.user_id::text, g.compartido_con_user_id::text, g.objeto, g.fecha::text)
) x
LEFT JOIN public.configuracion_usuario c ON c.user_id::text = x.user_id::text
WHERE NOT EXISTS (
  SELECT 1 FROM public.tarjetas t
  WHERE t.user_id = x.user_id AND t.banco = x.banco
    AND t.red IS NOT DISTINCT FROM x.red
    AND t.ultimos4 IS NULL AND t.alias IS NULL
);

-- 4b. Tarjeta por defecto, solo para usuarios con compras en credito sin red reconocible.
INSERT INTO public.tarjetas (user_id, banco, red, cierre, vencimiento, cierre_anterior, vencimiento_anterior)
SELECT u.user_id, 'Sin tarjeta', NULL,
       nullif(c.cierre::text, '')::date,
       nullif(c.vencimiento::text, '')::date,
       nullif(c.cierre_anterior::text, '')::date,
       nullif(c.vencimiento_anterior::text, '')::date
FROM (
  SELECT DISTINCT g.user_id::uuid AS user_id
  FROM public.gastos g
  WHERE g.tipo = 'credito'
    AND public.tmp_tarjeta_red_desde_medio(g.medio) IS NULL
    AND NOT public.tmp_es_copia_compartida(g.user_id::text, g.compartido_con_user_id::text, g.objeto, g.fecha::text)
) u
LEFT JOIN public.configuracion_usuario c ON c.user_id::text = u.user_id::text
WHERE NOT EXISTS (
  SELECT 1 FROM public.tarjetas t
  WHERE t.user_id = u.user_id AND t.banco = 'Sin tarjeta'
    AND t.red IS NULL AND t.ultimos4 IS NULL AND t.alias IS NULL
);

-- 4c. Asignar tarjeta_id a compras en credito que aun no lo tienen.
UPDATE public.gastos g
   SET tarjeta_id = t.id
  FROM public.tarjetas t
 WHERE g.tarjeta_id IS NULL
   AND g.tipo = 'credito'
   AND NOT public.tmp_es_copia_compartida(g.user_id::text, g.compartido_con_user_id::text, g.objeto, g.fecha::text)
   AND t.user_id::text = g.user_id::text
   AND t.ultimos4 IS NULL AND t.alias IS NULL
   AND t.banco = coalesce(nullif(trim(g.banco), ''), 'Sin banco')
   AND t.red IS NOT DISTINCT FROM public.tmp_tarjeta_red_desde_medio(g.medio);

UPDATE public.gastos g
   SET tarjeta_id = t.id
  FROM public.tarjetas t
 WHERE g.tarjeta_id IS NULL
   AND g.tipo = 'credito'
   AND NOT public.tmp_es_copia_compartida(g.user_id::text, g.compartido_con_user_id::text, g.objeto, g.fecha::text)
   AND t.user_id::text = g.user_id::text
   AND t.banco = 'Sin tarjeta' AND t.red IS NULL
   AND t.ultimos4 IS NULL AND t.alias IS NULL;

ALTER TABLE public.gastos ENABLE TRIGGER trg_primera_cuota_gasto;

DROP FUNCTION public.tmp_tarjeta_red_desde_medio(text);
DROP FUNCTION public.tmp_es_copia_compartida(text, text, text, text);

COMMIT;

NOTIFY pgrst, 'reload schema';
