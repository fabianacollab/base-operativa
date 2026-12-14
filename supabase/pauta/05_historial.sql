-- =====================================================================
-- Base · Pauta · historial por día y por campaña (para elegir período)
-- Pegar entero en Supabase > SQL Editor > New query > Run.
-- Se puede correr más de una vez sin romper nada. No borra datos.
--
-- Qué agrega:
--   * pauta_dia: números de cada campaña, día por día. Con esto Base y el portal
--     pueden mostrar cualquier período: hoy, semana, mes, trimestre o fechas a elección.
--   * pauta_rango(desde, hasta): suma esos números por campaña para el período pedido.
--   * pauta_anuncios: cada anuncio con su estado (activo, pausado, rechazado) y el motivo del rechazo.
--   * pauta_cuentas.historial: marca si ya se trajo el último año de esa cuenta.
--     El robot lo trae solo la primera vez (y otra vez si cambia el objetivo).
-- =====================================================================

create table if not exists public.pauta_dia (
  cuenta_id text not null,
  fecha date not null,
  item_id text not null,              -- id de la campaña
  nombre text,
  gasto numeric default 0,
  impresiones bigint default 0,
  clics bigint default 0,
  resultados numeric default 0,
  actualizado timestamptz not null default now(),
  primary key (cuenta_id, fecha, item_id)
);
create index if not exists pauta_dia_fecha on public.pauta_dia (fecha);

alter table public.pauta_cuentas add column if not exists historial boolean not null default false;
alter table public.pauta_metricas add column if not exists alcance bigint;

alter table public.pauta_dia enable row level security;
drop policy if exists pauta_dia_leer on public.pauta_dia;
create policy pauta_dia_leer on public.pauta_dia for select to authenticated using (public.pauta_puede());
revoke all on public.pauta_dia from anon;
grant select on public.pauta_dia to authenticated;

-- Suma por campaña entre dos fechas (incluidas). Respeta los permisos de quien la llama.
create or replace function public.pauta_rango(p_desde date, p_hasta date, p_cuentas text[] default null)
returns table (cuenta_id text, item_id text, nombre text, gasto numeric, impresiones bigint, clics bigint, resultados numeric)
language sql stable security invoker set search_path = public as $$
  select d.cuenta_id, d.item_id, max(d.nombre), sum(d.gasto), sum(d.impresiones)::bigint, sum(d.clics)::bigint, sum(d.resultados)
  from public.pauta_dia d
  where d.fecha between p_desde and p_hasta
    and (p_cuentas is null or d.cuenta_id = any (p_cuentas))
  group by d.cuenta_id, d.item_id;
$$;
revoke all on function public.pauta_rango(date, date, text[]) from public, anon;
grant execute on function public.pauta_rango(date, date, text[]) to authenticated, service_role;

-- Anuncios: estado (activo, pausado, rechazado…), motivo del rechazo y números del mes en curso.
-- Lista los anuncios con movimiento en los últimos 90 días. Lo llena el robot pauta-sync.
create table if not exists public.pauta_anuncios (
  cuenta_id text not null,
  ad_id text not null,
  nombre text,
  campana_id text,
  campana text,
  conjunto_id text,
  conjunto text,
  estado text,                        -- effective_status de Meta: ACTIVE, PAUSED, DISAPPROVED, WITH_ISSUES, PENDING_REVIEW…
  estado_conjunto text,
  estado_campana text,
  motivo text,                        -- por qué Meta lo rechazó (null si no fue rechazado)
  creado timestamptz,
  miniatura text,                     -- imagen del anuncio (link de Meta, puede vencer)
  gasto numeric default 0,            -- del mes en curso
  impresiones bigint default 0,
  clics bigint default 0,
  resultados numeric default 0,
  actualizado timestamptz not null default now(),
  primary key (cuenta_id, ad_id)
);
alter table public.pauta_anuncios enable row level security;
drop policy if exists pauta_anuncios_leer on public.pauta_anuncios;
create policy pauta_anuncios_leer on public.pauta_anuncios for select to authenticated using (public.pauta_puede());
revoke all on public.pauta_anuncios from anon;
grant select on public.pauta_anuncios to authenticated;

-- Que el robot vuelva a traer el último año de todas las cuentas en la próxima actualización.
update public.pauta_cuentas set historial = false;
