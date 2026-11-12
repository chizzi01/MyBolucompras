-- supabase/migrations/20261104_recalcular_primera_cuota.sql
-- NOTE: NO aplicado. Copiar y ejecutar manualmente en el SQL Editor de Supabase.
--
-- C-08: si la tarjeta se configura DESPUÉS de cargar compras en crédito, esas filas
-- quedaron con primera_cuota = mes de compra (fallback "sin tarjeta"). Al pasar
-- configuracion_usuario.cierre de vacío a cargado, se recalculan las del propio usuario
-- que siguen en ese fallback (las que ya tenían otro valor se respetan).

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

DROP TRIGGER IF EXISTS trg_recalcular_primera_cuota ON public.configuracion_usuario;
CREATE TRIGGER trg_recalcular_primera_cuota
  AFTER UPDATE ON public.configuracion_usuario
  FOR EACH ROW EXECUTE FUNCTION public.recalcular_primera_cuota_usuario();
