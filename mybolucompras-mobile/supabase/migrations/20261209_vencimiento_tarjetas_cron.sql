-- supabase/migrations/20261209_vencimiento_tarjetas_cron.sql
-- ESTADO: NO APLICADA. Correr a mano en el SQL Editor de Supabase.
--
-- QUÉ HACE: todos los días a las 9:00 de Argentina llama a la Edge Function
-- `send-vencimiento-tarjetas`, que manda el push "Hoy vence tu tarjeta" a cada tarjeta cuyo resumen
-- vence hoy, salvo que para ese vencimiento el usuario haya elegido "Ya pagué" o "No volver a recordar".
--
-- PREREQUISITOS, en este orden:
--   1. 20261209_tarjetas_aviso_vencimiento.sql aplicada (columnas venc_aviso_estado / venc_aviso_fecha).
--   2. Edge Function desplegada:  supabase functions deploy send-vencimiento-tarjetas --no-verify-jwt
--      (usa los mismos secrets que send-daily-viaje-summary: CRON_SECRET y GOOGLE_SERVICE_ACCOUNT;
--      SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY los pone Supabase).
--
-- Antes de correr, reemplazar los dos placeholders (los mismos valores que en 20260722_viaje_calendario_cron.sql):
--   <PROJECT_REF>   — ref del proyecto de Supabase
--   <CRON_SECRET>   — el mismo valor de `supabase secrets set CRON_SECRET=...`
--
-- PROBAR A MANO (sin esperar al cron), desde una terminal:
--   curl -X POST https://<PROJECT_REF>.supabase.co/functions/v1/send-vencimiento-tarjetas \
--     -H "Authorization: Bearer <CRON_SECRET>" -H "Content-Type: application/json" -d '{}'
--   Responde { fecha, vencenHoy, notificacionesEnviadas }.
--
-- ROLLBACK:  SELECT cron.unschedule('vencimiento-tarjetas');

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Idempotente: si ya existe, se reemplaza.
SELECT cron.unschedule('vencimiento-tarjetas')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vencimiento-tarjetas');

SELECT cron.schedule(
  'vencimiento-tarjetas',
  '0 12 * * *', -- 12:00 UTC = 09:00 America/Argentina/Buenos_Aires (UTC-3 fijo, sin horario de verano)
  $$
  SELECT net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-vencimiento-tarjetas',
    headers := jsonb_build_object(
      'Authorization', 'Bearer <CRON_SECRET>',
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  );
  $$
);
