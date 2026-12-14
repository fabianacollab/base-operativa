-- =====================================================================
-- Base · módulo Pauta · arreglo de permisos (correr una vez)
-- Pegar entero en Supabase > SQL Editor > Run. Se puede correr más de una vez.
--
-- Problema que arregla: en "members" las personas del equipo quedan con rol
-- 'direccion' o 'equipo'; el rol de Pauta vive en la ficha del equipo (docs,
-- coll 'team', campo "rol"). Antes solo se miraba "members", así que el rol
-- Pauta nunca tenía acceso. Ahora se miran los dos lugares.
-- No modifica datos: solo reemplaza dos funciones de permisos.
-- =====================================================================

-- Devuelve 'direccion', 'pauta' o null para un usuario.
create or replace function public.pauta_permiso(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when bool_or(m.role = 'direccion') then 'direccion'
    when bool_or(m.role = 'pauta'
                 or coalesce(nullif(d.data->>'rol', ''),
                             case m.team_id::text when 'nadia' then 'pauta' end) = 'pauta') then 'pauta'
  end
  from public.members m
  left join public.docs d on d.coll = 'team' and d.id = m.team_id::text
  where m.uid::text = p_uid::text and coalesce(m.active, true);
$$;

-- La que usan los permisos de las tablas pauta_* y portal_*.
create or replace function public.pauta_puede()
returns boolean language sql stable security definer set search_path = public as $$
  select public.pauta_permiso(auth.uid()) is not null;
$$;

revoke all on function public.pauta_permiso(uuid) from public, anon, authenticated;
grant execute on function public.pauta_permiso(uuid) to service_role;
grant execute on function public.pauta_puede() to authenticated;
