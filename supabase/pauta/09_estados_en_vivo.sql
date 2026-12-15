-- Base · Pauta · estado en vivo de anuncios y campañas
-- Correr una vez en Supabase > SQL Editor. Se puede volver a correr sin problema.
--
-- pauta-sync lee el estado de cada anuncio directo de Meta (con META_TOKEN) en cada vuelta del robot
-- y cuando el portal del cliente lo pide (como máximo cada 10 minutos). Así un anuncio que se activa,
-- se pausa o se rechaza se ve enseguida, sin esperar el refresco diario de Windsor.
alter table public.pauta_anuncios add column if not exists estado_meta timestamptz;   -- cuándo se leyó el estado en vivo
alter table public.pauta_cuentas  add column if not exists estados_sync timestamptz;  -- última lectura de estados
alter table public.pauta_cuentas  add column if not exists estados_error text;        -- si Meta no respondió, por qué
