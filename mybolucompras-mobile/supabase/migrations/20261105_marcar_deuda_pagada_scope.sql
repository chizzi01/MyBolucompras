-- Fix de seguridad sobre 20261101: grupo_id lo puede escribir el cliente, así que
-- no alcanza como llave de autorización. Solo se tocan filas del llamador o de su
-- contraparte en esa deuda (y que lo tengan a él como compartido_con_user_id).
create or replace function marcar_deuda_pagada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_grupo uuid; v_owner text; v_otro text; v_me text := auth.uid()::text; v_hoy date := current_date;
begin
  select grupo_id, user_id::text, compartido_con_user_id::text into v_grupo, v_owner, v_otro
  from deudores where id = p_id;
  if v_owner is null or v_owner <> v_me then raise exception 'deuda no encontrada'; end if;

  update deudores set pagado = true, fecha_pago = v_hoy
   where id = p_id
      or (v_grupo is not null and grupo_id = v_grupo
          and (user_id::text = v_me
               or (user_id::text = v_otro and compartido_con_user_id::text = v_me)));

  if v_grupo is not null then
    update gastos set pagado = true, fecha_pago = v_hoy
     where grupo_id = v_grupo
       and (user_id::text = v_me
            or (user_id::text = v_otro and compartido_con_user_id::text = v_me));
  end if;
end $$;
revoke all on function marcar_deuda_pagada(uuid) from public;
grant execute on function marcar_deuda_pagada(uuid) to authenticated;
