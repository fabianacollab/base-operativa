# Base · aviso diario de tareas vencidas

Cada día hábil a las 8:00 (hora de Paraguay) llega un mail con las tareas vencidas de todo el equipo, agrupadas por persona.

## Instalar (una sola vez)

1. **Función**: en Supabase → Edge Functions, crear `base-vencidas` con el código de `supabase/functions/base-vencidas/index.ts`, con **Verify JWT apagado** (la protege la clave del robot).
2. **Programa**: en SQL Editor correr `01_vencidas_diario.sql`, cambiando `CLAVE_DEL_ROBOT` por la clave del robot (la misma de pauta-sync).

No hace falta cargar secretos nuevos: usa `RESEND_API_KEY`, `ALERTAS_EMAIL`, `ALERTAS_FROM` y `PAUTA_CRON_KEY`, que ya están.

## A quién le llega

- Hoy: un resumen a `ALERTAS_EMAIL` (dirección). Resend, sin dominio verificado, solo deja mandar a la dueña de la cuenta.
- Cuando el dominio esté verificado en Resend y `ALERTAS_FROM` use ese dominio, cargar el secreto `VENCIDAS_A_CADA_UNO` = `si`: además, cada persona recibe su propia lista en el mail de su ficha del Equipo.

## Probar sin mandar nada

Llamar a la función con el cuerpo `{"prueba": true}` y el encabezado `x-pauta-key`: devuelve cuántas vencidas tiene cada persona y a quién se mandaría.
