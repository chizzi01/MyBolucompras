-- supabase/migrations/20261201_fijos_cuotas_indefinido.sql
-- NOTE: correr a mano en el SQL Editor de Supabase.
--
-- La app desktop guardaba los gastos fijos con cuotas = 1 queriendo decir "indefinido".
-- Mobile (y ahora desktop) usan cuotas = 0 = indefinido y cuotas = N = N meses, así que
-- esos fijos solo aparecían en su mes de inicio. Revisar antes con:
--   SELECT id, objeto, fecha, cuotas FROM public.gastos WHERE es_fijo AND cuotas = 1;
-- Ojo: un fijo creado en mobile con período de 1 mes también queda indefinido.

UPDATE public.gastos SET cuotas = 0 WHERE es_fijo = true AND cuotas = 1;
