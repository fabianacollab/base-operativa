-- =====================================================================
-- Portal de clientes · Collab IA (preguntas de los clientes)
-- Pegar entero en Supabase > SQL Editor > New query > Run.
-- Se puede correr más de una vez sin romper nada.
-- Guarda cada pregunta y respuesta: sirve para el límite diario por persona
-- y para que Collab vea qué preguntan sus clientes.
-- =====================================================================

create table if not exists public.portal_ia (
  id bigint generated always as identity primary key,
  acceso_id uuid references public.portal_accesos(id) on delete cascade,
  client_id text not null,
  pregunta text not null,
  respuesta text,
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  creado timestamptz not null default now()
);
create index if not exists portal_ia_acceso on public.portal_ia (acceso_id, creado);
create index if not exists portal_ia_cliente on public.portal_ia (client_id, creado);

alter table public.portal_ia enable row level security;
revoke all on public.portal_ia from anon;
-- Dirección y Pauta pueden leer las conversaciones desde Base. Escribe solo el servidor.
drop policy if exists portal_ia_leer on public.portal_ia;
create policy portal_ia_leer on public.portal_ia for select to authenticated using (public.pauta_puede());
grant select on public.portal_ia to authenticated;
