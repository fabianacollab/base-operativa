-- Base · Pauta · 08: ficha de marca de cada cliente para Collab IA.
-- Correr UNA vez en Supabase > SQL Editor. Se puede volver a correr. No borra nada.
--
-- Qué vende el cliente, ticket promedio, público, ofertas, cómo cierra la venta, tono, etc.
-- La completan Dirección y Pauta desde Base (Pauta > cliente). Collab IA la usa en el
-- resumen semanal, el informe mensual y el chat del portal. El cliente no la ve.

create table if not exists public.pauta_fichas (
  client_id text primary key,          -- id del cliente en Base
  cliente text,                        -- nombre (para leer fácil)
  datos jsonb not null default '{}'::jsonb,  -- {vende, ticket, costo_max, publico, zona, diferencial, competidores, ofertas, proceso, temporada, tono, prioridad, evitar}
  autor text,
  actualizado timestamptz not null default now()
);

alter table public.pauta_fichas enable row level security;
revoke all on public.pauta_fichas from anon;
grant select, insert, update, delete on public.pauta_fichas to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'pauta_fichas' and policyname = 'pauta_fichas_todo') then
    create policy pauta_fichas_todo on public.pauta_fichas
      for all to authenticated using (public.pauta_puede()) with check (public.pauta_puede());
  end if;
end $$;
