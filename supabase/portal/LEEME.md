# Portal de clientes · cómo instalarlo (unos 10 minutos)

Esto suma a Base:
- **portal.html**: la página donde cada cliente entra con su mail y contraseña y ve su panel de publicidad (solo mirar, no puede cambiar nada).
- **Portal clientes** (menú de Base, solo Dirección): crear accesos, generar contraseñas nuevas, pausar, elegir qué ve cada cliente y escribirle un mensaje del equipo.

Requiere tener instalado antes el módulo Pauta (`supabase/pauta`).

## 1. Crear las tablas (2 min)
Supabase → **SQL Editor** → **New query** → pegar todo `03_portal.sql` → **Run**.

## 2. Crear la función del portal (4 min)
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nombre: `portal` (exactamente así).
3. Borrar el ejemplo, pegar todo `supabase/functions/portal/index.ts` y tocar **Deploy**.
4. En la configuración de la función, **apagar "Verify JWT"** (la función revisa sola quién la llama).

Opcional: en **Edge Functions → Secrets** agregar `PORTAL_SECRET` con una clave larga inventada. Si no se carga, usa la clave de servidor de Supabase (funciona igual).

## 3. Actualizar el robot de Meta (2 min)
Supabase → **Edge Functions** → `pauta-sync` → **Code**: reemplazar todo por el `supabase/functions/pauta-sync/index.ts` nuevo y **Deploy**. Ahora además trae las personas alcanzadas y los números de cada día (para el gráfico del cliente).

## 4. Probar
1. En Base → **Portal clientes** → elegir cliente, nombre y mail → **Crear acceso**.
2. Copiar el mensaje para WhatsApp (trae enlace, mail y contraseña).
3. Tocar **Ver como cliente** para ver exactamente lo que ve.

## 5. Collab IA, idiomas, modo claro y anuncios (actualización)
1. Correr `04_collab_ia.sql` en el SQL Editor (guarda las preguntas y limita a 40 por persona por día).
2. Volver a desplegar la función `portal` con el `index.ts` nuevo (Verify JWT sigue apagado).
3. Para que Collab IA responda: crear una clave en https://platform.claude.com (API keys), cargarle crédito, y agregarla en Supabase → Edge Functions → Secrets como `ANTHROPIC_API_KEY`.
   - Usa el modelo **Claude Haiku 5.5** (el más barato: alrededor de US$ 0,0005 por pregunta). Para cambiarlo, agregar el secreto `COLLAB_IA_MODELO` (por ejemplo `claude-opus-5-5`).
   - Para cambiar el máximo de preguntas por día, agregar `COLLAB_IA_LIMITE`.
4. Anuncios y períodos usan lo que trae el robot (`supabase/pauta/05_historial.sql`, del módulo Pauta).

## Seguridad
- Los clientes **no son usuarios de Base**: no entran en `members` ni en Supabase Auth, así que nunca pueden ver tareas, finanzas ni nada interno.
- La contraseña se guarda cifrada (bcrypt). Nadie la puede leer, ni Dirección: si se la olvidan se genera una nueva.
- Cada cliente recibe solo los números de su propio cliente. "Pausar" o "Nueva contraseña" cierra al instante las sesiones abiertas.
- Tras 5 contraseñas mal puestas, ese acceso se bloquea 15 minutos.
- Para apagar todo el portal: borrar la función `portal` en Supabase.

## 6. Ventas que carga el cliente y reportes

1. En Supabase > SQL Editor, corré `supabase/portal/05_ventas_cliente.sql` (crea la tabla `portal_ventas`).
2. Volvé a subir la función `portal` (misma forma que antes, con Verify JWT apagado).

Con eso el cliente ve el botón **Cargar ventas** en su portal: elige el día, cuántas ventas cerró y cuánto vendió. El portal le muestra el costo real por venta y el retorno. Si carga el mismo día dos veces, se reemplaza.

La sección **Tus reportes** (resumen semanal de Collab IA y PDF mensual) aparece sola cuando el módulo Pauta crea la tabla `pauta_reportes` y el depósito privado `reportes`. Hasta entonces no se muestra.

## 7. Métricas completas, Google y TikTok

No hay que hacer nada extra: el portal le pide a `pauta-sync` el informe completo del período (alcance, frecuencia, todos los resultados, plataformas, ubicaciones, edad y género) con la clave del robot `PAUTA_CRON_KEY`, que ya está cargada en el proyecto. Guarda una copia por 30 minutos en `portal_informe_cache` (la crea el SQL 05) para no consultar Windsor en cada visita. Cuando Google Ads o TikTok estén conectados en Windsor y en Base, aparecen solos en el mismo panel. Si el informe no responde, el portal muestra los números guardados de siempre.
