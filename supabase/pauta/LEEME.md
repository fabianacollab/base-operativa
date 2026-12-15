# Pauta · cómo conectar Meta Ads (instrucciones para Fabi)

Esto suma al proyecto de Supabase de Base lo necesario para que la pestaña **Pauta** muestre los números reales de Meta. No cambia nada de lo que ya existe (docs, members, files). Lleva unos 15 minutos.

Antes de empezar, Angie tiene que tener la **clave de Meta** (token de un "usuario del sistema" con permiso `ads_read`, de la app de Meta de Collab).

## 1. Crear las tablas (2 min)
1. Supabase → **SQL Editor** → **New query**.
2. Pegar todo el archivo `01_tablas.sql` y tocar **Run**.

Crea `pauta_cuentas`, `pauta_metricas` y `pauta_ventas`. Solo las ven Dirección y el rol Pauta.

## 2. Crear el robot (5 min)
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nombre: `pauta-sync` (exactamente así).
3. Borrar el ejemplo y pegar todo `supabase/functions/pauta-sync/index.ts`. **Deploy**.
4. En la configuración de la función, **apagar "Verify JWT"**. La función revisa sola quién la llama: el programador con su clave, o alguien de Dirección/Pauta logueado en Base.

## 3. Cargar los secretos (2 min)
Supabase → **Edge Functions** → **Secrets** → agregar:

| Nombre | Valor |
|---|---|
| `META_TOKEN` | la clave de Meta que pasa Angie |
| `PAUTA_CRON_KEY` | una clave larga inventada (por ejemplo 40 letras y números al azar) |

## 4. Programarlo cada hora (3 min)
1. Supabase → **Database** → **Extensions**: activar `pg_cron` y `pg_net`.
2. Abrir `02_programar.sql`, reemplazar `PEGAR_CLAVE_ROBOT` por la misma `PAUTA_CRON_KEY` y correrlo en el SQL Editor.

## 4b. Arreglo de permisos (una vez)
Correr `04_permisos.sql` en el SQL Editor. Hace que el rol **Pauta** de la ficha del equipo tenga acceso (antes solo Dirección).

## 4c. Historial, períodos y anuncios (una vez)
Pegar `05_historial.sql` en SQL Editor > Run. Crea `pauta_dia` (cada campaña día por día), la función `pauta_rango`, la tabla `pauta_anuncios` (estado de cada anuncio y motivo de rechazo) y la marca `historial` en cada cuenta.
Después re-desplegar `pauta-sync` con el código de `supabase/functions/pauta-sync/index.ts`. La primera actualización de cada cuenta trae el último año; las siguientes, el mes pasado y el actual.

## 4d. Resultado por campaña (una vez)
Pegar `06_tipo_resultado.sql` en SQL Editor > Run y re-desplegar `pauta-sync`. Cada campaña cuenta su propio resultado (registros, visitas, mensajes…), como en el Administrador de anuncios; la cuenta muestra el total de cada tipo.

## 4e. Informe completo por cliente (sin SQL)
Volver a desplegar `pauta-sync` desde main. En Base, tocar el nombre del cliente en la pestaña Pauta para ver el informe completo:
resultados según cada campaña, alcance, CPM, CPC, CTR, comparación con el período anterior, día por día, conjuntos, ranking de anuncios,
plataformas, ubicaciones y edad/género. El objetivo de la cuenta puede quedar en "Automático".

## 4f. Alertas por mail, informes automáticos, Collab IA, Google y TikTok
1. Correr `07_alertas_reportes.sql` (reemplazar PEGAR_CLAVE_ROBOT 2 veces por la clave del robot).
2. Secretos nuevos en Edge Functions > Secrets:
   - `RESEND_API_KEY` (cuenta gratis en resend.com > API Keys)
   - `ALERTAS_EMAIL` (a quién llegan las alertas; varios separados por coma)
   - `ALERTAS_FROM` (opcional; hasta verificar el dominio collabpy.com en Resend, solo llega al mail de la cuenta de Resend)
   - `ANTHROPIC_API_KEY` (la misma de Collab IA del portal)
3. Volver a desplegar `pauta-sync` desde main.
4. Google Ads / TikTok: conectar la cuenta en Windsor.ai y después en Base (Pauta > Cuentas, elegir la red).

Las alertas salen con cada actualización horaria (cada una se avisa una sola vez). El resumen semanal sale los lunes 8:00 y el informe mensual en PDF el día 1 a las 8:30.
Para probar a mano: llamar a pauta-sync con `{"tarea":"alertas"}`, `{"tarea":"semanal"}` o `{"tarea":"mensual"}`.

## 5. Probar
En Base → **Pauta** → "Cuentas de Meta conectadas": elegir un cliente, pegar su número de cuenta publicitaria (`act_…`), la meta y el presupuesto del mes, y tocar **Conectar**. Después, **Actualizar ahora**. Si algo falla, el motivo aparece en la columna Estado.

## Seguridad
- La clave de Meta vive solo en los secretos de Supabase: nunca llega a la página.
- El robot solo **lee** de Meta (no crea ni cambia anuncios).
- Para desconectar todo: borrar el secreto `META_TOKEN` o correr `select cron.unschedule('pauta-sync');`.

## Opción Windsor.ai (sin app propia de Meta)
Si la app de Meta está trabada, el robot puede leer los mismos números por Windsor.ai, que es socio oficial de Meta.
1. Crear la cuenta en windsor.ai y conectar **Facebook Ads** con el usuario de Facebook que ve las cuentas de los clientes. Tildar las cuentas publicitarias de los clientes.
2. Copiar la **API key** de Windsor.ai.
3. En Supabase > Edge Functions > Secrets, agregar `WINDSOR_API_KEY` con esa clave.
4. Desplegar `pauta-sync` con el código de este repositorio.

Mientras exista `WINDSOR_API_KEY`, el robot usa Windsor.ai. Para volver a la app propia, se borra ese secreto.
Plan Basic de Windsor (aprox. US$ 19–23/mes): hasta 75 cuentas, datos que se renuevan una vez por día. Plan Standard: se renuevan cada hora.

## Ficha de marca para Collab IA (08_ficha_marca.sql)
En Base > Pauta > (cliente) hay una sección **Ficha de marca para Collab IA**: qué vende, ticket promedio, costo máximo por venta, público, ofertas, cómo cierra la venta, tono, temporadas y cosas a evitar.
Collab IA la usa en el resumen semanal, el informe mensual y el chat del portal. El cliente no la ve.
Instalar: correr `08_ficha_marca.sql` (no borra nada) y volver a desplegar `pauta-sync` y `portal`.

## Estado en vivo de anuncios y campañas (09_estados_en_vivo.sql)

Windsor refresca una vez por día y no devuelve anuncios que todavía no gastaron. Por eso pauta-sync ahora lee el **estado** de cada anuncio y campaña directo de Meta con `META_TOKEN` (permiso ads_read): en cada vuelta del robot y cuando un cliente abre su portal (como máximo cada 10 minutos). Si Meta no responde, usa Windsor con los últimos 3 días. Solo toca estados, nombres y motivos de rechazo; los números siguen viniendo de Windsor.

1. Correr `supabase/pauta/09_estados_en_vivo.sql`.
2. Re-desplegar `pauta-sync` y `portal`.
3. Si `pauta_cuentas.estados_error` dice "API access blocked", la app de Meta todavía no tiene acceso a la API de Marketing: el portal sigue con el plan B de Windsor.

## Dos o más objetivos por cliente (10_varios_objetivos.sql)

Para clientes que trabajan, por ejemplo, formularios y marca a la vez con un presupuesto repartido (70 % / 30 %).
En Base > Pauta > Cuentas conectadas, en la fila del cliente: **+ Objetivo**, elegir el tipo (ej. alcance para marca), la meta y el presupuesto de cada uno, y **Guardar**.
El tablero muestra una fila por objetivo, con su avance, su ritmo de gasto y su costo por resultado; cada campaña cuenta en el objetivo que coincide con su tipo de resultado en Meta (las de reconocimiento de marca cuentan alcance).
Instalar: correr `10_varios_objetivos.sql` (no borra nada). No hace falta volver a desplegar funciones.
