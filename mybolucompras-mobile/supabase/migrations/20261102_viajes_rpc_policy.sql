-- NO APLICADO. A2: todo participante ve a todos los participantes de sus viajes.
-- (is_viaje_participant es security definer => sin recursión de RLS)
DROP POLICY IF EXISTS "vp_select" ON public.viaje_participantes;
CREATE POLICY "vp_select" ON public.viaje_participantes FOR SELECT
  USING (user_id = auth.uid() OR public.is_viaje_participant(viaje_id));

-- A5: cierre/reapertura atómicos (inserta gastos resumen de todos los participantes).
CREATE OR REPLACE FUNCTION public.cerrar_viaje(p_id uuid, p_rows jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM viajes WHERE id = p_id AND created_by = auth.uid()) THEN
    RAISE EXCEPTION 'solo el creador puede cerrar el viaje';
  END IF;
  DELETE FROM gastos WHERE viaje_id = p_id;
  INSERT INTO gastos (es_fijo, objeto, fecha, medio, cuotas, tipo, moneda, banco, cantidad, precio,
                      etiqueta, compartido_con_nombre, compartido_con_user_id, pagado,
                      viaje_id, viaje_nombre, user_id)
  SELECT false, r->>'objeto', (r->>'fecha')::date, r->>'medio', 1, NULL, coalesce(r->>'moneda','ARS'),
         NULL, 1, (r->>'precio')::numeric, NULL, NULL, NULL, false,
         p_id, r->>'viaje_nombre', (r->>'user_id')::uuid
  FROM jsonb_array_elements(p_rows) r
  WHERE EXISTS (SELECT 1 FROM viaje_participantes WHERE viaje_id = p_id AND user_id = (r->>'user_id')::uuid);
  UPDATE viajes SET estado = 'cerrado', fecha_cierre = now() WHERE id = p_id;
END $$;

CREATE OR REPLACE FUNCTION public.reabrir_viaje(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM viajes WHERE id = p_id AND created_by = auth.uid()) THEN
    RAISE EXCEPTION 'solo el creador puede reabrir el viaje';
  END IF;
  DELETE FROM gastos WHERE viaje_id = p_id;
  UPDATE viajes SET estado = 'activo', fecha_cierre = NULL WHERE id = p_id;
END $$;

REVOKE ALL ON FUNCTION public.cerrar_viaje(uuid, jsonb), public.reabrir_viaje(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.cerrar_viaje(uuid, jsonb), public.reabrir_viaje(uuid) TO authenticated;
