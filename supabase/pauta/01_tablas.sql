-- =====================================================================
-- Base · módulo Pauta · paso 1 de 2: tablas y permisos
-- Pegar entero en Supabase > SQL Editor > New query > Run.
-- Se puede correr más de una vez sin romper nada.
-- No modifica ninguna tabla existente de Base (docs, members, files).
-- =====================================================================

-- ¿Quién puede ver y editar Pauta? Dirección y el rol Pauta.
create or replace function public.pauta_puede()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members m
    where m.uid = auth.uid() and m.role in ('direccion','pauta') and coalesce(m.active, true)
  );
$$;

-- Cuentas publicitarias conectadas (una fila por cuenta de Meta de cada cliente)
create table if not exists public.pauta_cuentas (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,            -- id del cliente en Base
  cliente text not null,              -- nombre del cliente (para leer fácil)
  red text not null default 'meta',
  cuenta_id text not null,            -- id de la cuenta publicitaria, ej. act_123456789
  objetivo text not null default 'mensajes',  -- mensajes | leads | ventas | turnos | llamadas
  accion text,                        -- tipo de acción de Meta que cuenta como "resultado"
  meta numeric,                       -- meta del mes (cantidad de resultados)
  presupuesto numeric,                -- presupuesto del mes, en la moneda de la cuenta
  moneda text default 'USD',
  activo boolean not null default true,
  ultimo_sync timestamptz,            -- última vez que el robot trajo datos
  ultimo_error text,                  -- si falló, el motivo
  creado timestamptz not null default now(),
  unique (red, cuenta_id)
);

-- Números que trae el robot desde Meta (solo lectura para la app)
create table if not exists public.pauta_metricas (
  cuenta_id text not null,
  periodo text not null,              -- 'AAAA-MM'
  nivel text not null,                -- 'cuenta' o 'campana'
  item_id text not null,              -- id de la campaña (o el de la cuenta)
  nombre text,
  gasto numeric default 0,
  impresiones bigint default 0,
  clics bigint default 0,
  ctr numeric,
  frecuencia numeric,
  resultados numeric default 0,
  actualizado timestamptz not null default now(),
  primary key (cuenta_id, periodo, nivel, item_id)
);

-- Ventas reales que informa el cliente (se cargan a mano en Base)
create table if not exists public.pauta_ventas (
  cuenta uuid not null references public.pauta_cuentas(id) on delete cascade,
  periodo text not null,              -- 'AAAA-MM'
  ventas integer,
  ingresos numeric,
  actualizado timestamptz not null default now(),
  primary key (cuenta, periodo)
);

alter table public.pauta_cuentas  enable row level security;
alter table public.pauta_metricas enable row level security;
alter table public.pauta_ventas   enable row level security;

drop policy if exists pauta_cuentas_todo on public.pauta_cuentas;
create policy pauta_cuentas_todo on public.pauta_cuentas
  for all to authenticated using (public.pauta_puede()) with check (public.pauta_puede());

-- Las métricas solo se leen desde la app; las escribe el robot (con su clave de servidor).
drop policy if exists pauta_metricas_leer on public.pauta_metricas;
create policy pauta_metricas_leer on public.pauta_metricas
  for select to authenticated using (public.pauta_puede());

drop policy if exists pauta_ventas_todo on public.pauta_ventas;
create policy pauta_ventas_todo on public.pauta_ventas
  for all to authenticated using (public.pauta_puede()) with check (public.pauta_puede());

grant select, insert, update, delete on public.pauta_cuentas, public.pauta_ventas to authenticated;
grant select on public.pauta_metricas to authenticated;
grant execute on function public.pauta_puede() to authenticated;
