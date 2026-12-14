-- Base · Pauta · 07: alertas por mail, informes mensuales en PDF y resumen semanal con IA.
-- Correr UNA vez en Supabase > SQL Editor. No borra nada.
-- Antes de correrlo: reemplazar PEGAR_CLAVE_ROBOT (2 veces) por la misma clave del robot de 02_programar.sql.

-- Informes que se generan solos (los lee también el portal del cliente)
create table if not exists public.pauta_reportes (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,            -- id del cliente en Base
  cuenta_id text,
  tipo text not null check (tipo in ('mensual','semanal')),
  periodo text not null,              -- 'AAAA-MM' (mensual) o 'AAAA-MM-DD' del lunes (semanal)
  desde date not null,
  hasta date not null,
  titulo text,
  texto text,                         -- resumen en Markdown escrito por Collab IA
  archivo text,                       -- ruta del PDF en el bucket "reportes"
  creado timestamptz not null default now(),
  unique (client_id, tipo, periodo)
);
alter table public.pauta_reportes enable row level security;
drop policy if exists pauta_reportes_leer on public.pauta_reportes;
create policy pauta_reportes_leer on public.pauta_reportes for select to authenticated using (public.pauta_puede());

-- Alertas ya avisadas (para no mandar el mismo mail dos veces)
create table if not exists public.pauta_alertas (
  clave text primary key,
  cuenta_id text,
  tipo text,                          -- rechazo | costo | presupuesto | fatiga
  mensaje text,
  creado timestamptz not null default now()
);
alter table public.pauta_alertas enable row level security;
drop policy if exists pauta_alertas_leer on public.pauta_alertas;
create policy pauta_alertas_leer on public.pauta_alertas for select to authenticated using (public.pauta_puede());

-- Carpeta privada para los PDF
insert into storage.buckets (id, name, public) values ('reportes', 'reportes', false) on conflict (id) do nothing;
drop policy if exists reportes_leer on storage.objects;
create policy reportes_leer on storage.objects for select to authenticated using (bucket_id = 'reportes' and public.pauta_puede());

-- Resumen semanal: lunes 8:00 de Paraguay (11:00 UTC). Informe mensual: día 1 a las 8:30.
select cron.unschedule('pauta-semanal') where exists (select 1 from cron.job where jobname = 'pauta-semanal');
select cron.schedule('pauta-semanal', '0 11 * * 1', $$
  select net.http_post(
    url := 'https://jlxemaxfatfjzslqdiab.supabase.co/functions/v1/pauta-sync',
    headers := jsonb_build_object('Content-Type','application/json','x-pauta-key','PEGAR_CLAVE_ROBOT'),
    body := '{"tarea":"semanal"}'::jsonb, timeout_milliseconds := 300000);
$$);
select cron.unschedule('pauta-mensual') where exists (select 1 from cron.job where jobname = 'pauta-mensual');
select cron.schedule('pauta-mensual', '30 11 1 * *', $$
  select net.http_post(
    url := 'https://jlxemaxfatfjzslqdiab.supabase.co/functions/v1/pauta-sync',
    headers := jsonb_build_object('Content-Type','application/json','x-pauta-key','PEGAR_CLAVE_ROBOT'),
    body := '{"tarea":"mensual"}'::jsonb, timeout_milliseconds := 300000);
$$);
