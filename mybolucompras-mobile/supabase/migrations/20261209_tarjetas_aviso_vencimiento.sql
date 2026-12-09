-- supabase/migrations/20261209_tarjetas_aviso_vencimiento.sql
-- ESTADO: NO APLICADA. Correr a mano en el SQL Editor de Supabase ANTES de publicar las versiones
-- de desktop/mobile que traen el recordatorio de vencimiento (sin estas columnas, "Ya pagué" y
-- "No volver a recordar" fallan al guardar).
--
-- PREREQUISITO: 20261202_tarjetas_cierre_por_tarjeta.sql (tabla public.tarjetas).
--
-- QUÉ HACE: guarda en cada tarjeta qué eligió el usuario en el recordatorio del día de vencimiento.
--   venc_aviso_estado: 'pagado' ("Ya pagué") | 'omitido' ("No volver a recordar") | NULL
--   venc_aviso_fecha:  fecha de vencimiento a la que aplica ese estado.
-- Las apps solo lo respetan si venc_aviso_fecha coincide con el vencimiento en curso, así que con
-- el próximo resumen vuelve a avisar sin tener que limpiar nada.
-- "Recordar más tarde" no se guarda (vuelve a aparecer la próxima vez que se entra a la app).
--
-- No toca triggers: trg_recalcular_primera_cuota_tarjeta es AFTER UPDATE OF cierre.
-- Las políticas RLS existentes de tarjetas (por user_id) ya cubren estas columnas.
--
-- ROLLBACK:
--   ALTER TABLE public.tarjetas DROP CONSTRAINT IF EXISTS tarjetas_venc_aviso_chk;
--   ALTER TABLE public.tarjetas DROP COLUMN IF EXISTS venc_aviso_estado, DROP COLUMN IF EXISTS venc_aviso_fecha;

BEGIN;

ALTER TABLE public.tarjetas
  ADD COLUMN IF NOT EXISTS venc_aviso_estado text,
  ADD COLUMN IF NOT EXISTS venc_aviso_fecha  date;

ALTER TABLE public.tarjetas DROP CONSTRAINT IF EXISTS tarjetas_venc_aviso_chk;
ALTER TABLE public.tarjetas ADD CONSTRAINT tarjetas_venc_aviso_chk CHECK (
  (venc_aviso_estado IS NULL AND venc_aviso_fecha IS NULL)
  OR (venc_aviso_estado IN ('pagado', 'omitido') AND venc_aviso_fecha IS NOT NULL)
);

COMMIT;

-- VERIFICACIÓN:
--   SELECT column_name, data_type FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'tarjetas' AND column_name LIKE 'venc_aviso_%';
