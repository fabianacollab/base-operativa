-- Aviso diario de tareas vencidas (función base-vencidas)
-- De lunes a viernes a las 8:00 de Paraguay (11:00 UTC).
-- Usa la misma clave del robot que los otros programas (pauta-sync): reemplazá CLAVE_DEL_ROBOT
-- por el valor de PAUTA_CRON_KEY (o copiá el x-pauta-key del job "pauta-sync" en cron.job).
select cron.unschedule('base-vencidas') where exists (select 1 from cron.job where jobname = 'base-vencidas');
select cron.schedule('base-vencidas', '0 11 * * 1-5', $$
  select net.http_post(
    url := 'https://jlxemaxfatfjzslqdiab.supabase.co/functions/v1/base-vencidas',
    headers := jsonb_build_object('Content-Type','application/json','x-pauta-key','CLAVE_DEL_ROBOT'),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
