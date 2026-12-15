-- Base · Pauta · varios objetivos por cliente (ej. 70 % formularios + 30 % marca)
-- Correr una vez en Supabase > SQL Editor. Se puede volver a correr sin problema. No borra nada.
--
-- objetivos = lista [{tipo, meta, presupuesto}, ...] cuando el cliente trabaja 2 o más objetivos a la vez.
-- Cada campaña cuenta en el objetivo que coincide con su tipo de resultado (alcance, leads, registros...).
-- Las columnas de siempre se siguen llenando para que el robot, las alertas y el portal no cambien:
--   objetivo = el del primer objetivo · meta = la del primer objetivo · presupuesto = la suma de todos.
-- Si objetivos está vacío, la cuenta funciona como antes (un solo objetivo).
alter table public.pauta_cuentas add column if not exists objetivos jsonb;
