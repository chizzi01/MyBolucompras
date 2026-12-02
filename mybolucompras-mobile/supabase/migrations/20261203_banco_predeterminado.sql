-- NOTE: correr a mano en el SQL Editor de Supabase.
-- Banco que se preselecciona al agregar un gasto (config en mobile y desktop).
ALTER TABLE public.configuracion_usuario ADD COLUMN IF NOT EXISTS banco_predeterminado text;
