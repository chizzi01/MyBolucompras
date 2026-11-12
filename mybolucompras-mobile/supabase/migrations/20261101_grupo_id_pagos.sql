-- NO APLICADO. Vínculo por grupo_id (uuid) + pago atómico por RPC.
alter table gastos  add column if not exists grupo_id uuid;
alter table deudores add column if not exists grupo_id uuid;

-- Backfill: une espejos por (par de usuarios, monto, fecha) con el mismo uuid.
with pares as (
  select d.id, d.user_id, d.compartido_con_user_id,
         least(d.user_id::text, d.compartido_con_user_id::text) a,
         greatest(d.user_id::text, d.compartido_con_user_id::text) b,
         d.monto, d.fecha_deuda
  from deudores d where d.compartido_con_user_id is not null and d.grupo_id is null
), g as (
  select a, b, monto, fecha_deuda, gen_random_uuid() gid
  from pares group by a, b, monto, fecha_deuda
)
update deudores d set grupo_id = g.gid
from pares p join g on g.a=p.a and g.b=p.b and g.monto=p.monto and g.fecha_deuda=p.fecha_deuda
where d.id = p.id;

update gastos x set grupo_id = d.grupo_id
from deudores d
where x.grupo_id is null and d.grupo_id is not null
  and x.user_id::text = d.user_id::text
  and x.compartido_con_user_id::text = d.compartido_con_user_id::text
  and x.precio = d.monto and x.fecha = d.fecha_deuda;

create index if not exists deudores_grupo_idx on deudores(grupo_id);
create index if not exists gastos_grupo_idx  on gastos(grupo_id);

-- Marca pagada la deuda y todo su grupo (ambos lados) en una transacción.
create or replace function marcar_deuda_pagada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_grupo uuid; v_owner text; v_hoy date := current_date;
begin
  select grupo_id, user_id::text into v_grupo, v_owner
  from deudores where id = p_id;
  if v_owner is null or v_owner <> auth.uid()::text then raise exception 'deuda no encontrada'; end if;
  update deudores set pagado = true, fecha_pago = v_hoy
    where id = p_id or (v_grupo is not null and grupo_id = v_grupo);
  if v_grupo is not null then
    update gastos set pagado = true, fecha_pago = v_hoy where grupo_id = v_grupo;
  end if;
end $$;
revoke all on function marcar_deuda_pagada(uuid) from public;
grant execute on function marcar_deuda_pagada(uuid) to authenticated;
