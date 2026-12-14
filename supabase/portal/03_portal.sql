-- =====================================================================
-- Base · Portal de clientes · tablas y seguridad
-- Pegar entero en Supabase > SQL Editor > New query > Run.
-- Se puede correr más de una vez sin romper nada.
-- No toca docs, members ni files. Requiere haber corrido antes supabase/pauta/01_tablas.sql.
--
-- Cómo funciona la seguridad:
--   * Los clientes NO son usuarios de Base: no tienen cuenta en Supabase Auth ni entran en "members".
--     Así nunca pueden leer tareas, finanzas ni nada interno, aunque algo esté mal configurado.
--   * Entran a portal.html con mail + contraseña. La contraseña se guarda cifrada (bcrypt), nunca legible.
--   * Todo pasa por la función "portal" (servidor), que solo devuelve los números del cliente de ese acceso.
--   * Las tablas portal_* no tienen permisos para la página: solo el servidor las lee.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- Accesos de clientes (una fila por persona del cliente que puede entrar)
create table if not exists public.portal_accesos (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,                 -- id del cliente en Base (igual que pauta_cuentas.client_id)
  cliente text not null,                   -- nombre del cliente, para leer fácil
  nombre text not null,                    -- nombre de la persona
  email text not null unique,              -- siempre en minúsculas
  pass_hash text,                          -- contraseña cifrada (bcrypt)
  version integer not null default 1,     -- sube al cambiar contraseña o pausar: cierra las sesiones abiertas
  activo boolean not null default true,
  permisos jsonb not null default '{"montos":true,"campanas":true,"ventas":true}'::jsonb,
  intentos integer not null default 0,     -- intentos fallidos seguidos
  bloqueado_hasta timestamptz,             -- tras 5 intentos fallidos, 15 minutos bloqueado
  ultimo_ingreso timestamptz,
  creado timestamptz not null default now(),
  creado_por text
);
create index if not exists portal_accesos_cliente on public.portal_accesos (client_id);

-- Mensaje del equipo que ve el cliente arriba de su panel (uno por cliente)
create table if not exists public.portal_notas (
  client_id text primary key,
  texto text,
  autor text,
  actualizado timestamptz not null default now()
);

-- Números por día (para el gráfico "cómo viene día a día"). Los llena el robot pauta-sync.
create table if not exists public.pauta_diario (
  cuenta_id text not null,
  fecha date not null,
  gasto numeric default 0,
  impresiones bigint default 0,
  clics bigint default 0,
  resultados numeric default 0,
  actualizado timestamptz not null default now(),
  primary key (cuenta_id, fecha)
);

-- Personas alcanzadas en el mes (lo trae el robot)
alter table public.pauta_metricas add column if not exists alcance bigint;

alter table public.portal_accesos enable row level security;
alter table public.portal_notas   enable row level security;
alter table public.pauta_diario   enable row level security;

-- portal_accesos: sin ninguna política = nadie desde la página. Solo el servidor (función "portal").
revoke all on public.portal_accesos from anon, authenticated;

-- portal_notas y pauta_diario: Dirección y Pauta pueden verlos desde Base. Los clientes no (ellos usan la función).
drop policy if exists portal_notas_leer on public.portal_notas;
create policy portal_notas_leer on public.portal_notas for select to authenticated using (public.pauta_puede());
revoke all on public.portal_notas from anon;
grant select on public.portal_notas to authenticated;

drop policy if exists pauta_diario_leer on public.pauta_diario;
create policy pauta_diario_leer on public.pauta_diario for select to authenticated using (public.pauta_puede());
revoke all on public.pauta_diario from anon;
grant select on public.pauta_diario to authenticated;

-- Cifrar y revisar contraseñas (solo las usa el servidor)
create or replace function public.portal_cifrar(p_pass text)
returns text language sql volatile set search_path = public, extensions as $$
  select extensions.crypt(p_pass, extensions.gen_salt('bf', 10));
$$;
create or replace function public.portal_coincide(p_pass text, p_hash text)
returns boolean language sql stable set search_path = public, extensions as $$
  select p_hash is not null and extensions.crypt(p_pass, p_hash) = p_hash;
$$;
revoke all on function public.portal_cifrar(text) from public, anon, authenticated;
revoke all on function public.portal_coincide(text, text) from public, anon, authenticated;
grant execute on function public.portal_cifrar(text) to service_role;
grant execute on function public.portal_coincide(text, text) to service_role;
