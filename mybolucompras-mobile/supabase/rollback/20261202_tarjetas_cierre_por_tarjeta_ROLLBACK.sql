-- supabase/rollback/20261202_tarjetas_cierre_por_tarjeta_ROLLBACK.sql
-- ESTADO: BORRADOR PARA REVISION. NO APLICADO.
-- Revierte 20261202_tarjetas_cierre_por_tarjeta.sql a la logica de 20261001 / 20261104.
--
-- ANTES DE CORRER:
--   1. Correr la seccion PRE de verify/20261202_tarjetas_cierre_por_tarjeta_VERIFY.sql (si no se corrio).
--   2. Este script guarda respaldo de public.tarjetas en migracion_verif.tarjetas_backup
--      y luego borra la tabla. La asignacion gastos.tarjeta_id tambien se pierde (la columna se borra).
--      primera_cuota NO cambia: queda con el valor ya calculado.
--
-- Efecto: primera_cuota vuelve a calcularse solo con el cierre GLOBAL de configuracion_usuario.
-- Los cuerpos de funciones de abajo son copia de 20261001 (calcular_primera_cuota,
-- set_primera_cuota_gasto) y 20261104 (recalcular_primera_cuota_usuario).

BEGIN;

-- 1. Respaldo de tarjetas (schema de verificacion, se borra al final).
CREATE SCHEMA IF NOT EXISTS migracion_verif;
DROP TABLE IF EXISTS migracion_verif.tarjetas_backup;
CREATE TABLE migracion_verif.tarjetas_backup AS SELECT * FROM public.tarjetas;

-- 2. Triggers y funciones nuevas fuera.
DROP TRIGGER IF EXISTS trg_recalcular_primera_cuota_tarjeta ON public.tarjetas;
DROP FUNCTION IF EXISTS public.recalcular_primera_cuota_tarjeta();

-- 3. Restaurar funciones previas (ANTES de borrar la columna tarjeta_id).
CREATE OR REPLACE FUNCTION public.set_primera_cuota_gasto()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(NEW.es_fijo, false) OR NEW.tipo IS DISTINCT FROM 'credito' THEN
    NEW.primera_cuota := NULL;
  ELSIF TG_OP = 'INSERT' OR NEW.primera_cuota IS NULL
     OR NEW.fecha IS DISTINCT FROM OLD.fecha OR OLD.tipo IS DISTINCT FROM 'credito' THEN
    NEW.primera_cuota := calcular_primera_cuota(nullif(NEW.fecha::text, '')::date, coalesce(auth.uid(), NEW.user_id::uuid));
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.recalcular_primera_cuota_usuario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(OLD.cierre::text, '') = '' AND coalesce(NEW.cierre::text, '') <> '' THEN
    UPDATE public.gastos g
       SET primera_cuota = calcular_primera_cuota(nullif(g.fecha::text, '')::date, NEW.user_id::uuid)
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

CREATE OR REPLACE FUNCTION public.calcular_primera_cuota(p_fecha date, p_owner uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  c0 date; v0 date; c1 date; v1 date; k int;
BEGIN
  IF p_fecha IS NULL THEN RETURN NULL; END IF;

  SELECT nullif(cierre::text, '')::date, nullif(vencimiento::text, '')::date,
         nullif(cierre_anterior::text, '')::date, nullif(vencimiento_anterior::text, '')::date
    INTO c1, v1, c0, v0
    FROM configuracion_usuario WHERE user_id::text = p_owner::text;

  IF c1 IS NULL OR v1 IS NULL OR (v1 - c1) NOT BETWEEN 1 AND 25 THEN
    RETURN to_char(p_fecha, 'YYYY-MM');
  END IF;

  IF c0 IS NULL OR v0 IS NULL OR (v0 - c0) NOT BETWEEN 1 AND 25 OR (c1 - c0) NOT BETWEEN 20 AND 45 THEN
    c0 := (c1 - interval '1 month')::date;
    v0 := (v1 - interval '1 month')::date;
  END IF;

  IF p_fecha > c1 THEN
    k := 1;
    WHILE p_fecha > (c1 + make_interval(months => k))::date AND k < 600 LOOP k := k + 1; END LOOP;
    RETURN to_char(v1 + make_interval(months => k), 'YYYY-MM');
  END IF;

  IF p_fecha > c0 THEN RETURN to_char(v1, 'YYYY-MM'); END IF;

  k := 0;
  WHILE p_fecha <= (c0 - make_interval(months => k + 1))::date AND k < 600 LOOP k := k + 1; END LOOP;
  RETURN to_char(v0 - make_interval(months => k), 'YYYY-MM');
END $$;

-- 4. Quitar la firma nueva y la columna.
DROP FUNCTION IF EXISTS public.calcular_primera_cuota_tarjeta(date, uuid, uuid);
DROP FUNCTION IF EXISTS public.fecha_dia_ancla(date, int, int);
DROP INDEX IF EXISTS public.idx_gastos_tarjeta_id;
ALTER TABLE public.gastos DROP COLUMN IF EXISTS tarjeta_id;

-- 5. Quitar la tabla tarjetas (politicas e indices incluidos).
DROP TABLE IF EXISTS public.tarjetas CASCADE;

COMMIT;

-- 6. Borrar respaldo SOLO despues de verificar el rollback (ver VERIFY, seccion POST-ROLLBACK).
-- DROP SCHEMA migracion_verif CASCADE;

NOTIFY pgrst, 'reload schema';
