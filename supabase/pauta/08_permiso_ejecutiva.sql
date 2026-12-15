-- Base · Pauta · 08: el rol Ejecutiva/o también puede ver Pauta (solo lectura de datos, igual que el rol Pauta).
-- Correr una vez en Supabase > SQL Editor. Reemplaza la función de 04_permisos.sql.
create or replace function public.pauta_permiso(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when bool_or(m.role = 'direccion') then 'direccion'
    when bool_or(m.role = 'pauta'
                 or coalesce(nullif(d.data->>'rol', ''),
                             case m.team_id::text when 'nadia' then 'pauta' when 'carlos' then 'ejecutiva' when 'mica' then 'ejecutiva' end)
                    in ('pauta', 'ejecutiva')) then 'pauta'
  end
  from public.members m
  left join public.docs d on d.coll = 'team' and d.id = m.team_id::text
  where m.uid::text = p_uid::text and coalesce(m.active, true);
$$;
revoke all on function public.pauta_permiso(uuid) from public, anon, authenticated;
grant execute on function public.pauta_permiso(uuid) to service_role;
