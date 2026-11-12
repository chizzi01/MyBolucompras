-- NO APLICADA. M17 / M20 / V-08.

-- M20: moneda por gasto de viaje (la liquidación no debe mezclar monedas).
ALTER TABLE public.viaje_gastos ADD COLUMN IF NOT EXISTS moneda text NOT NULL DEFAULT 'ARS';

-- M17: políticas separadas (antes "vg_all"/"vpagos_all" permitían a cualquier participante todo).
DROP POLICY IF EXISTS "vg_all" ON public.viaje_gastos;
CREATE POLICY "vg_select" ON public.viaje_gastos FOR SELECT
  USING (viaje_id IN (SELECT viaje_id FROM public.viaje_participantes WHERE user_id = auth.uid()));
CREATE POLICY "vg_insert" ON public.viaje_gastos FOR INSERT
  WITH CHECK (pagado_por = auth.uid()
    AND viaje_id IN (SELECT viaje_id FROM public.viaje_participantes WHERE user_id = auth.uid()));
CREATE POLICY "vg_update" ON public.viaje_gastos FOR UPDATE
  USING (pagado_por = auth.uid()
    AND viaje_id IN (SELECT viaje_id FROM public.viaje_participantes WHERE user_id = auth.uid()))
  WITH CHECK (pagado_por = auth.uid()
    AND viaje_id IN (SELECT viaje_id FROM public.viaje_participantes WHERE user_id = auth.uid()));
CREATE POLICY "vg_delete" ON public.viaje_gastos FOR DELETE
  USING (pagado_por = auth.uid()
    OR viaje_id IN (SELECT id FROM public.viajes WHERE created_by = auth.uid()));

DROP POLICY IF EXISTS "vpagos_all" ON public.viaje_pagos;
CREATE POLICY "vpagos_select" ON public.viaje_pagos FOR SELECT
  USING (viaje_id IN (SELECT viaje_id FROM public.viaje_participantes WHERE user_id = auth.uid()));
CREATE POLICY "vpagos_insert" ON public.viaje_pagos FOR INSERT
  WITH CHECK (pagador_id = auth.uid()
    AND viaje_id IN (SELECT viaje_id FROM public.viaje_participantes WHERE user_id = auth.uid()));
CREATE POLICY "vpagos_delete" ON public.viaje_pagos FOR DELETE
  USING (pagador_id = auth.uid()
    OR viaje_id IN (SELECT id FROM public.viajes WHERE created_by = auth.uid()));

-- V-08: filas fijas/multi-cuota pagadas antes de existir pago por período: fecha_pago = fecha de la deuda
-- (quedan impagas en el mes actual en vez de pagadas para siempre).
UPDATE public.deudores SET fecha_pago = fecha_deuda
  WHERE pagado AND fecha_pago IS NULL AND (es_fijo OR cuotas > 1);
UPDATE public.gastos SET fecha_pago = fecha
  WHERE pagado AND fecha_pago IS NULL AND (es_fijo OR cuotas > 1);
