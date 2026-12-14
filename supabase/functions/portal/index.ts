// Base · Portal de clientes · función de servidor.
// La usan dos páginas:
//   * portal.html (los clientes): entrar, ver sus números, cambiar su contraseña.
//   * Base (Dirección): crear accesos, pausar, generar contraseñas nuevas, permisos y mensaje al cliente.
// Los clientes nunca tocan la base de datos directo: esta función revisa su sesión y
// solo devuelve los números de SU cliente.
//
// Configuración en Supabase > Edge Functions > portal: apagar "Verify JWT" (la función revisa sola quién llama).
// Secreto opcional: PORTAL_SECRET (una clave larga inventada). Si no está, usa la clave de servidor de Supabase.

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-portal-token",
};
const DIAS_SESION = 30;
const MAX_INTENTOS = 5;
const MIN_BLOQUEO = 15;
const PERMISOS_DEF = { montos: true, campanas: true, ventas: true };

type Fila = Record<string, any>;

const enc = new TextEncoder();
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function firma(secreto: string, datos: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(datos))));
}
function igual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function crearSesion(secreto: string, a: Fila) {
  const cuerpo = b64u(enc.encode(JSON.stringify({ a: a.id, v: a.version, exp: Date.now() + DIAS_SESION * 864e5 })));
  return `${cuerpo}.${await firma(secreto, cuerpo)}`;
}
async function leerSesion(secreto: string, t: string): Promise<{ a: string; v: number } | null> {
  const [cuerpo, f] = (t || "").split(".");
  if (!cuerpo || !f || !igual(f, await firma(secreto, cuerpo))) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(deb64u(cuerpo)));
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}

function claveNueva() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(r, (x) => abc[x % abc.length]).join("");
}
const periodoDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
function anterior(p: string) {
  const [y, m] = p.split("-").map(Number);
  return periodoDe(new Date(y, m - 2, 1));
}
function siguiente(p: string) {
  const [y, m] = p.split("-").map(Number);
  return periodoDe(new Date(y, m, 1));
}
const limpio = (a: Fila) => {
  const { pass_hash: _h, version: _v, ...resto } = a;
  return resto;
};

async function cifrar(db: SupabaseClient, pass: string) {
  const { data, error } = await db.rpc("portal_cifrar", { p_pass: pass });
  if (error) throw new Error(error.message);
  return data as string;
}

// ---------- números del cliente ----------
async function datosCliente(db: SupabaseClient, a: Fila, periodoPedido?: string) {
  const per: Fila = { ...PERMISOS_DEF, ...(a.permisos || {}) };
  const { data: cuentas } = await db.from("pauta_cuentas").select("*").eq("client_id", a.client_id).eq("activo", true);
  const ids = (cuentas || []).map((c) => c.cuenta_id);
  const hoy = periodoDe(new Date());
  const periodo = /^\d{4}-\d{2}$/.test(periodoPedido || "") ? periodoPedido! : hoy;
  const [met, prev, dia, ven, nota, pers] = await Promise.all([
    ids.length ? db.from("pauta_metricas").select("*").in("cuenta_id", ids).eq("periodo", periodo) : { data: [] },
    ids.length ? db.from("pauta_metricas").select("*").in("cuenta_id", ids).eq("periodo", anterior(periodo)).eq("nivel", "cuenta") : { data: [] },
    ids.length ? db.from("pauta_diario").select("*").in("cuenta_id", ids).gte("fecha", `${periodo}-01`).lt("fecha", `${siguiente(periodo)}-01`).order("fecha") : { data: [] },
    (cuentas || []).length ? db.from("pauta_ventas").select("*").in("cuenta", (cuentas || []).map((c) => c.id)).eq("periodo", periodo) : { data: [] },
    db.from("portal_notas").select("*").eq("client_id", a.client_id).maybeSingle(),
    ids.length ? db.from("pauta_metricas").select("periodo").in("cuenta_id", ids).eq("nivel", "cuenta") : { data: [] },
  ]);
  const suma = (filas: Fila[]) => {
    const t = { gasto: 0, impresiones: 0, clics: 0, resultados: 0, alcance: 0 };
    for (const x of filas) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += Number(x[k]) || 0;
    return t;
  };
  const tot = suma((met.data || []).filter((x: Fila) => x.nivel === "cuenta"));
  const ant = suma(prev.data || []);
  const porDia: Record<string, Fila> = {};
  for (const d of (dia.data || []) as Fila[]) {
    const k = String(d.fecha);
    const x = (porDia[k] ||= { fecha: k, gasto: 0, resultados: 0, clics: 0 });
    x.gasto += Number(d.gasto) || 0; x.resultados += Number(d.resultados) || 0; x.clics += Number(d.clics) || 0;
  }
  const sinMontos = (o: Fila) => (per.montos ? o : { ...o, gasto: null });
  const c0 = (cuentas || [])[0] || {};
  const ventas = (ven.data || []).reduce((s: Fila, v: Fila) => ({ ventas: s.ventas + (Number(v.ventas) || 0), ingresos: s.ingresos + (Number(v.ingresos) || 0) }), { ventas: 0, ingresos: 0 });
  return {
    persona: a.nombre,
    cliente: a.cliente,
    permisos: per,
    periodo,
    periodos: [...new Set([hoy, ...((pers.data || []) as Fila[]).map((x) => x.periodo)])].sort().reverse().slice(0, 12),
    conectado: (cuentas || []).length > 0,
    actualizado: (cuentas || []).map((c) => c.ultimo_sync).filter(Boolean).sort().pop() || null,
    moneda: c0.moneda || "USD",
    objetivo: c0.objetivo || "mensajes",
    meta: (cuentas || []).reduce((s, c) => s + (Number(c.meta) || 0), 0) || null,
    presupuesto: per.montos ? (cuentas || []).reduce((s, c) => s + (Number(c.presupuesto) || 0), 0) || null : null,
    total: sinMontos(tot),
    anterior: sinMontos(ant),
    diario: Object.values(porDia).map(sinMontos),
    campanas: per.campanas
      ? ((met.data || []) as Fila[]).filter((x) => x.nivel === "campana" && (Number(x.gasto) > 0 || Number(x.impresiones) > 0))
        .sort((x, y) => (Number(y.resultados) || 0) - (Number(x.resultados) || 0))
        .map((x) => sinMontos({ nombre: x.nombre, gasto: Number(x.gasto) || 0, clics: Number(x.clics) || 0, impresiones: Number(x.impresiones) || 0, ctr: x.ctr != null ? Number(x.ctr) : null, frecuencia: x.frecuencia != null ? Number(x.frecuencia) : null, resultados: Number(x.resultados) || 0 }))
      : null,
    ventas: per.ventas ? ventas : null,
    nota: nota.data ? { texto: nota.data.texto, autor: nota.data.autor, fecha: nota.data.actualizado } : null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

  const url = Deno.env.get("SUPABASE_URL")!;
  let clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try { const ks = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); clave = ks.default || Object.values(ks)[0] as string || clave; } catch { /* usa la antigua */ }
  if (!clave) return json({ error: "Supabase no entregó la clave de servidor" }, 500);
  const secreto = Deno.env.get("PORTAL_SECRET") || clave;
  const db = createClient(url, clave, { auth: { persistSession: false } });

  let b: Fila = {};
  try { b = await req.json(); } catch { /* sin cuerpo */ }
  const accion = String(b.accion || "");

  try {
    // ================= Clientes (portal.html) =================
    if (accion === "entrar") {
      const email = String(b.email || "").trim().toLowerCase();
      const pass = String(b.pass || "");
      const malo = () => json({ error: "Mail o contraseña incorrectos." }, 401);
      if (!email || !pass) return malo();
      const { data: a } = await db.from("portal_accesos").select("*").eq("email", email).maybeSingle();
      if (!a) { await db.rpc("portal_coincide", { p_pass: pass, p_hash: "$2a$10$abcdefghijklmnopqrstuuJ5Wq0xS1Ct7RTd7rEk0YzO1cX3e9n1C" }); return malo(); }
      if (a.bloqueado_hasta && new Date(a.bloqueado_hasta) > new Date())
        return json({ error: `Demasiados intentos. Probá de nuevo en ${MIN_BLOQUEO} minutos.` }, 429);
      const { data: ok } = await db.rpc("portal_coincide", { p_pass: pass, p_hash: a.pass_hash });
      if (!ok) {
        const n = (a.intentos || 0) + 1;
        await db.from("portal_accesos").update({ intentos: n >= MAX_INTENTOS ? 0 : n, bloqueado_hasta: n >= MAX_INTENTOS ? new Date(Date.now() + MIN_BLOQUEO * 6e4).toISOString() : null }).eq("id", a.id);
        return malo();
      }
      if (!a.activo) return json({ error: "Tu acceso está en pausa. Escribile a tu agencia." }, 403);
      await db.from("portal_accesos").update({ intentos: 0, bloqueado_hasta: null, ultimo_ingreso: new Date().toISOString() }).eq("id", a.id);
      return json({ sesion: await crearSesion(secreto, a), nombre: a.nombre, cliente: a.cliente });
    }

    if (accion === "datos" || accion === "cambiar_clave") {
      const s = await leerSesion(secreto, req.headers.get("x-portal-token") || String(b.sesion || ""));
      if (!s) return json({ error: "Tu sesión venció. Entrá de nuevo." }, 401);
      const { data: a } = await db.from("portal_accesos").select("*").eq("id", s.a).maybeSingle();
      if (!a || !a.activo || a.version !== s.v) return json({ error: "Tu sesión venció. Entrá de nuevo." }, 401);
      if (accion === "datos") return json(await datosCliente(db, a, b.periodo));
      const nueva = String(b.nueva || "");
      if (nueva.length < 8) return json({ error: "La contraseña nueva tiene que tener al menos 8 caracteres." }, 400);
      const { data: ok } = await db.rpc("portal_coincide", { p_pass: String(b.actual || ""), p_hash: a.pass_hash });
      if (!ok) return json({ error: "La contraseña actual no es correcta." }, 400);
      const nuevo = { pass_hash: await cifrar(db, nueva), version: a.version + 1 };
      await db.from("portal_accesos").update(nuevo).eq("id", a.id);
      return json({ ok: true, sesion: await crearSesion(secreto, { ...a, ...nuevo }) });
    }

    // ================= Dirección (desde Base) =================
    if (accion.startsWith("admin_")) {
      const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = await db.auth.getUser(jwt);
      if (!u?.user) return json({ error: "No autorizado" }, 401);
      // Permiso: Dirección o rol Pauta (el rol Pauta vive en la ficha del equipo; ver supabase/pauta/04_permisos.sql).
      let rol: string | null = null;
      const r = await db.rpc("pauta_permiso", { p_uid: u.user.id });
      if (!r.error) rol = r.data || null;
      else {
        const { data: m } = await db.from("members").select("role,active").eq("uid", u.user.id).maybeSingle();
        rol = m && m.active !== false && ["direccion", "pauta"].includes(m.role) ? m.role : null;
      }
      if (!rol) return json({ error: "No autorizado" }, 403);
      const esDir = rol === "direccion";
      // Nombre de quien escribe (para "creado por" y el autor del mensaje al cliente).
      const { data: yo } = await db.from("members").select("name,email").eq("uid", u.user.id).maybeSingle();
      const quien = yo?.name || yo?.email || u.user.email || "Collab";
      const soloDir = () => json({ error: "Solo Dirección puede manejar los accesos de clientes." }, 403);

      if (accion === "admin_lista") {
        const [{ data: acc }, { data: notas }] = await Promise.all([
          esDir ? db.from("portal_accesos").select("*").order("cliente") : Promise.resolve({ data: [] as Fila[] }),
          db.from("portal_notas").select("*"),
        ]);
        return json({ accesos: (acc || []).map(limpio), notas: notas || [], dir: esDir });
      }
      if (accion === "admin_nota") {
        const cid = String(b.client_id || "");
        if (!cid) return json({ error: "Falta el cliente" }, 400);
        const { error } = await db.from("portal_notas").upsert({ client_id: cid, texto: String(b.texto || "").slice(0, 1500), autor: quien, actualizado: new Date().toISOString() });
        if (error) throw new Error(error.message);
        return json({ ok: true });
      }
      if (!esDir) return soloDir();

      if (accion === "admin_crear") {
        const email = String(b.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Revisá el mail." }, 400);
        if (!b.client_id || !b.cliente || !String(b.nombre || "").trim()) return json({ error: "Faltan el cliente o el nombre." }, 400);
        const pass = claveNueva();
        const { data, error } = await db.from("portal_accesos").insert({
          client_id: String(b.client_id), cliente: String(b.cliente), nombre: String(b.nombre).trim(), email,
          permisos: { ...PERMISOS_DEF, ...(b.permisos || {}) }, pass_hash: await cifrar(db, pass), creado_por: quien,
        }).select().single();
        if (error) return json({ error: /duplicate|unique/i.test(error.message) ? "Ese mail ya tiene acceso." : error.message }, 400);
        return json({ acceso: limpio(data), clave: pass });
      }
      const id = String(b.id || "");
      const { data: a } = await db.from("portal_accesos").select("*").eq("id", id).maybeSingle();
      if (!a) return json({ error: "No existe ese acceso" }, 404);
      if (accion === "admin_editar") {
        const cambio: Fila = {};
        if (b.nombre != null) cambio.nombre = String(b.nombre).trim() || a.nombre;
        if (b.permisos) cambio.permisos = { ...PERMISOS_DEF, ...a.permisos, ...b.permisos };
        if (b.activo != null) { cambio.activo = !!b.activo; if (!b.activo) cambio.version = a.version + 1; else { cambio.intentos = 0; cambio.bloqueado_hasta = null; } }
        const { data, error } = await db.from("portal_accesos").update(cambio).eq("id", id).select().single();
        if (error) throw new Error(error.message);
        return json({ acceso: limpio(data) });
      }
      if (accion === "admin_clave") {
        const pass = claveNueva();
        await db.from("portal_accesos").update({ pass_hash: await cifrar(db, pass), version: a.version + 1, intentos: 0, bloqueado_hasta: null }).eq("id", id);
        return json({ clave: pass });
      }
      if (accion === "admin_borrar") {
        await db.from("portal_accesos").delete().eq("id", id);
        return json({ ok: true });
      }
      if (accion === "admin_vista") return json(await datosCliente(db, a, b.periodo));
    }
    return json({ error: "Acción desconocida" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message.slice(0, 300) }, 500);
  }
});
