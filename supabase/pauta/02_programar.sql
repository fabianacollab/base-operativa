-- =====================================================================
-- Base · módulo Pauta · paso 2 de 2: que el robot corra solo cada hora
-- Antes: Database > Extensions, activar "pg_cron" y "pg_net".
-- Reemplazar PEGAR_CLAVE_ROBOT por la misma clave que se cargó en el
-- secreto PAUTA_CRON_KEY de la función. Después: SQL Editor > Run.
-- =====================================================================

select cron.unschedule('pauta-sync') where exists (select 1 from cron.job where jobname = 'pauta-sync');

select cron.schedule(
  'pauta-sync',
  '5 * * * *',   -- a los 5 minutos de cada hora
  $$
  select net.http_post(
    url := 'https://jlxemaxfatfjzslqdiab.supabase.co/functions/v1/pauta-sync',
    headers := jsonb_build_object('Content-Type','application/json','x-pauta-key','PEGAR_CLAVE_ROBOT'),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- Para ver si corrió: select * from cron.job_run_details order by start_time desc limit 5;
