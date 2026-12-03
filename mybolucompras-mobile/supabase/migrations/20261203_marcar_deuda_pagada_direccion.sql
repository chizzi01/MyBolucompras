-- Bug: al marcar pagada una deuda mía también se marcaba la deuda del otro hacia mí
-- (mismo par de usuarios, monto y fecha => mismo grupo_id). Ahora solo se propaga al
-- espejo de la MISMA deuda: fila del otro con dirección (es_acreedor) opuesta, y los
-- gastos del lado deudor. NO tocar otras filas mías del grupo.
create or replace function marcar_deuda_pagada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_grupo uuid; v_owner text; v_otro text; v_ac boolean;
  v_me text := auth.uid()::text; v_hoy date := current_date;
begin
  select grupo_id, user_id::text, compartido_con_user_id::text, coalesce(es_acreedor, true)
    into v_grupo, v_owner, v_otro, v_ac
  from deudores where id = p_id;
  if v_owner is null or v_owner <> v_me then raise exception 'deuda no encontrada'; end if;

  update deudores set pagado = true, fecha_pago = v_hoy
   where id = p_id
      or (v_grupo is not null and grupo_id = v_grupo
          and user_id::text = v_otro and compartido_con_user_id::text = v_me
          and coalesce(es_acreedor, true) <> v_ac);

  if v_grupo is not null then
    -- Gastos: viven en el lado deudor. Si yo soy acreedor, son los del otro; si no, los míos.
    update gastos set pagado = true, fecha_pago = v_hoy
     where grupo_id = v_grupo
       and ((v_ac and user_id::text = v_otro and compartido_con_user_id::text = v_me)
         or (not v_ac and user_id::text = v_me and compartido_con_user_id::text = v_otro));
  end if;
end $$;
revoke all on function marcar_deuda_pagada(uuid) from public;
grant execute on function marcar_deuda_pagada(uuid) to authenticated;
