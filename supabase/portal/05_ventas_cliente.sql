-- Base · Portal · ventas reales que carga el cliente
-- Correr una vez en Supabase > SQL Editor. Se puede volver a correr sin problema.
--
-- El cliente carga, desde su portal, cuántas ventas cerró y cuánto vendió en un día.
-- Con eso el portal calcula el costo real por venta (inversión ÷ ventas) y el retorno.
-- Base las suma a las ventas del período. El equipo (Dirección y Pauta) las puede ver y corregir.

create table if not exists public.portal_ventas (
  id bigint generated always as identity primary key,
  client_id text not null,                 -- id del cliente en Base (igual que portal_accesos.client_id)
  fecha date not null,
  ventas integer not null default 0 check (ventas >= 0),
  ingresos numeric not null default 0 check (ingresos >= 0),
  nota text,
  autor text,                              -- quién la cargó
  acceso_id uuid references public.portal_accesos(id) on delete set null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  unique (client_id, fecha)
);
create index if not exists portal_ventas_cliente_fecha on public.portal_ventas (client_id, fecha);

alter table public.portal_ventas enable row level security;
drop policy if exists portal_ventas_equipo on public.portal_ventas;
create policy portal_ventas_equipo on public.portal_ventas
  for all to authenticated using (public.pauta_puede()) with check (public.pauta_puede());
revoke all on public.portal_ventas from anon;
grant select, insert, update, delete on public.portal_ventas to authenticated;

-- Copia por 30 minutos del informe completo de cada cliente, para no pedirle lo mismo a Windsor en cada visita.
-- Solo la usa la función "portal" (con su clave de servidor). Nadie más la puede leer.
create table if not exists public.portal_informe_cache (
  client_id text not null,
  desde date not null,
  hasta date not null,
  datos jsonb not null,
  creado timestamptz not null default now(),
  primary key (client_id, desde, hasta)
);
alter table public.portal_informe_cache enable row level security;
revoke all on public.portal_informe_cache from anon, authenticated;
