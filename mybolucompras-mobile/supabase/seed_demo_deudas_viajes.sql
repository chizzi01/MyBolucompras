-- Seed DEMO para ver el rediseño de Deudas y Viajes. NO es migración: correr a mano
-- en el SQL Editor de Supabase. Todo lo creado lleva el marcador [demo] para borrarlo.
-- 1) Cambiá el email. 2) Run. 3) Para limpiar, correr el bloque CLEANUP del final.

DO $$
DECLARE
  v_email text := 'aguschizzini@gmail.com';  -- <- tu email
  me uuid;
  otros uuid[];
  v1 uuid; v2 uuid; v3 uuid;
  hoy date := current_date;
BEGIN
  SELECT id INTO me FROM auth.users WHERE email = v_email;
  IF me IS NULL THEN RAISE EXCEPTION 'No existe el usuario %', v_email; END IF;

  -- ───────── DEUDAS ─────────
  -- (nombre, descripcion, monto, moneda, medio, tipo, es_fijo, cuotas, cantidad, pagado, fecha_deuda, fecha_pago, compartido_con_nombre, es_acreedor)
  INSERT INTO public.deudores
    (user_id, nombre, descripcion, monto, moneda, medio, tipo, es_fijo, cuotas, cantidad, pagado, fecha_deuda, fecha_pago, compartido_con_nombre, es_acreedor)
  VALUES
  -- Marcos: me debe (3 deudas, distintos tipos) y yo le debo 1 -> chip de neto
  (me,'Marcos Ruiz','[demo] Cena viernes',180000,'ARS','Visa','credito',false,6,1,false,hoy-40,null,null,true),
  (me,'Marcos Ruiz','[demo] Netflix',4500,'ARS',null,'transferencia',true,1,1,false,hoy-90,null,'Marcos Ruiz',true),
  (me,'Marcos Ruiz','[demo] Notebook en 12 cuotas',666000,'ARS','Master','credito',false,12,1,false,hoy,null,null,true),
  (me,'Marcos Ruiz','[demo] Le debo nafta',25000,'ARS',null,'debito',false,1,1,false,hoy-5,null,null,false),
  -- Lucía: una sola deuda simple
  (me,'Lucía Paz','[demo] Entradas recital',12000,'ARS',null,'transferencia',false,1,1,false,hoy-3,null,null,true),
  -- Nombre larguísimo + sin descripción
  (me,'Maximiliano Alejandro Fernández de la Vega Ortiz','[demo]',3500,'ARS',null,'debito',false,1,1,false,hoy-1,null,null,true),
  -- En dólares
  (me,'Sofía Gómez','[demo] Vuelo compartido',120,'USD','Visa','credito',false,3,1,false,hoy-20,null,null,true),
  -- Yo debo (tab Debo)
  (me,'Tomás Díaz','[demo] Alquiler depto',350000,'ARS',null,'transferencia',true,1,1,false,hoy-60,null,null,false),
  (me,'Valentina Suárez','[demo] Heladera',240000,'ARS','Naranja','credito',false,6,1,false,hoy-30,null,null,false),
  (me,'Valentina Suárez','[demo] Regalo mamá',18000,'ARS',null,'debito',false,1,1,false,hoy-10,null,null,false),
  -- Pagadas (tab Pagadas): cobrada y pagada
  (me,'Lucía Paz','[demo] Taxi aeropuerto',9000,'ARS',null,'transferencia',false,1,1,true,hoy-25,hoy-12,null,true),
  (me,'Tomás Díaz','[demo] Expensas',42000,'ARS',null,'transferencia',false,1,1,true,hoy-50,hoy-35,null,false),
  -- Monto enorme
  (me,'Inmobiliaria Centro','[demo] Seña',12500000,'ARS',null,'transferencia',false,1,1,false,hoy-2,null,null,false);

  -- ───────── VIAJES ─────────
  -- otros = hasta 3 perfiles reales distintos de vos (si hay), para ver balance entre varios.
  SELECT coalesce(array_agg(id), '{}') INTO otros
  FROM (SELECT id FROM public.profiles WHERE id <> me ORDER BY id LIMIT 3) p;

  -- Activo con fechas
  INSERT INTO public.viajes (titulo, emoji, created_by, estado, fecha_desde, fecha_hasta)
  VALUES ('[demo] Bariloche', '🏔️', me, 'activo', hoy-2, hoy+5) RETURNING id INTO v1;
  -- Activo con título largo, sin fechas
  INSERT INTO public.viajes (titulo, emoji, created_by, estado)
  VALUES ('[demo] Escapada de egresados con todo el grupo del secundario', '🎓', me, 'activo') RETURNING id INTO v2;
  -- Archivado
  INSERT INTO public.viajes (titulo, emoji, created_by, estado, fecha_desde, fecha_hasta, fecha_cierre)
  VALUES ('[demo] Mar del Plata', '🏖️', me, 'cerrado', hoy-300, hoy-295, now()-interval '290 days') RETURNING id INTO v3;

  INSERT INTO public.viaje_participantes (viaje_id, user_id)
  SELECT v, u FROM unnest(ARRAY[v1,v2,v3]) v, unnest(array_prepend(me, otros)) u
  ON CONFLICT DO NOTHING;

  -- Gastos: paga cada uno, splits distintos, ARS y USD
  INSERT INTO public.viaje_gastos (viaje_id, gasto_id, objeto, precio, fecha, pagado_por, modo_split, participantes, moneda)
  SELECT v1, null, g.objeto, g.precio, hoy - g.dias, g.pagador, g.modo,
         CASE WHEN g.modo = 'todos' THEN array_prepend(me, otros) WHEN g.modo = 'solo' THEN ARRAY[g.pagador] ELSE ARRAY[me, coalesce(otros[1], me)] END,
         g.moneda
  FROM (VALUES
    ('Cena en el centro', 62000::numeric, 1, me, 'todos', 'ARS'),
    ('Nafta', 23000, 1, coalesce(otros[1], me), 'todos', 'ARS'),
    ('Alquiler cabaña', 480000, 2, me, 'todos', 'ARS'),
    ('Forfait', 135000, 0, coalesce(otros[2], me), 'algunos', 'ARS'),
    ('Souvenirs (solo yo)', 15000, 0, me, 'solo', 'ARS'),
    ('Excursión', 80, 0, me, 'todos', 'USD')
  ) AS g(objeto, precio, dias, pagador, modo, moneda);

  INSERT INTO public.viaje_gastos (viaje_id, gasto_id, objeto, precio, fecha, pagado_por, modo_split, participantes, moneda)
  VALUES (v3, null, 'Hotel', 310000, hoy-298, me, 'solo', ARRAY[me], 'ARS');

  -- Un pago registrado, si hay otro participante
  IF array_length(otros,1) >= 1 THEN
    INSERT INTO public.viaje_pagos (viaje_id, pagador_id, receptor_id, monto) VALUES (v1, otros[1], me, 20000);
  END IF;

  RAISE NOTICE 'Seed OK. Otros participantes: %', coalesce(array_length(otros,1),0);
END $$;

-- ───────── CLEANUP ─────────
-- DELETE FROM public.viajes WHERE titulo LIKE '[demo]%';           -- cascada a participantes/gastos/pagos
-- DELETE FROM public.deudores WHERE descripcion LIKE '[demo]%';
