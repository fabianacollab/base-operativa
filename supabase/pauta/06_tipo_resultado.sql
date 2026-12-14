-- =====================================================================
-- Base · Pauta · tipo de resultado por campaña
-- Pegar entero en Supabase > SQL Editor > New query > Run. Requiere haber corrido 05_historial.sql.
-- Se puede correr más de una vez sin romper nada. No borra datos.
--
-- Cada campaña cuenta su propio resultado, como la columna "Resultados" del Administrador de anuncios:
-- una de registro cuenta registros, una de tráfico cuenta visitas, una de mensajes cuenta mensajes…
--   * tipo:     qué resultado cuenta esa fila (mensajes, leads, registros, ventas, turnos, llamadas, visitas)
--   * desglose: en la fila total de la cuenta, cuántos resultados de cada tipo, ej. {"registros": 451, "visitas": 719}
--     ("resultados" de la cuenta sigue siendo el del objetivo principal elegido en Base)
-- =====================================================================

alter table public.pauta_metricas add column if not exists tipo text;
alter table public.pauta_metricas add column if not exists desglose jsonb;
alter table public.pauta_dia      add column if not exists tipo text;
alter table public.pauta_anuncios add column if not exists tipo text;

-- pauta_rango ahora también devuelve el tipo de cada campaña
drop function if exists public.pauta_rango(date, date, text[]);
create function public.pauta_rango(p_desde date, p_hasta date, p_cuentas text[] default null)
returns table (cuenta_id text, item_id text, nombre text, tipo text, gasto numeric, impresiones bigint, clics bigint, resultados numeric)
language sql stable security invoker set search_path = public as $$
  select d.cuenta_id, d.item_id, max(d.nombre), max(d.tipo), sum(d.gasto), sum(d.impresiones)::bigint, sum(d.clics)::bigint, sum(d.resultados)
  from public.pauta_dia d
  where d.fecha between p_desde and p_hasta
    and (p_cuentas is null or d.cuenta_id = any (p_cuentas))
  group by d.cuenta_id, d.item_id;
$$;
revoke all on function public.pauta_rango(date, date, text[]) from public, anon;
grant execute on function public.pauta_rango(date, date, text[]) to authenticated, service_role;

-- Que el robot vuelva a contar el último año con el tipo de cada campaña
update public.pauta_cuentas set historial = false;
