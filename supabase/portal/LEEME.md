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

## Seguridad
- Los clientes **no son usuarios de Base**: no entran en `members` ni en Supabase Auth, así que nunca pueden ver tareas, finanzas ni nada interno.
- La contraseña se guarda cifrada (bcrypt). Nadie la puede leer, ni Dirección: si se la olvidan se genera una nueva.
- Cada cliente recibe solo los números de su propio cliente. "Pausar" o "Nueva contraseña" cierra al instante las sesiones abiertas.
- Tras 5 contraseñas mal puestas, ese acceso se bloquea 15 minutos.
- Para apagar todo el portal: borrar la función `portal` en Supabase.
