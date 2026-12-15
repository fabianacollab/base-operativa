// base-ia: Collab IA para el equipo dentro de Base (copies, resumen de reuniones, propuestas).
// APAGADO hasta que Dirección lo prenda. Para instalar: desplegar esta función con "Verify JWT" prendido
// (solo gente con usuario de Base) y usar el secreto ANTHROPIC_API_KEY que ya existe.
// Opcionales: BASE_IA_MODELO (por defecto claude-haiku-5-5) y BASE_IA_LIMITE (pedidos por persona por día, por defecto 60).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};
type Fila = Record<string, any>;
const usos = new Map<string, { dia: string; n: number }>();

const TAREAS: Record<string, (d: Fila) => { sistema: string; pedido: string }> = {
  copy: (d) => ({
    sistema: "Escribís copies para redes sociales de marcas de Paraguay. Español neutro con voseo cuando corresponda al tono de la marca. Sin inventar precios, promociones ni datos que no te pasen.",
    pedido: `Escribí 3 opciones de copy para un ${d.pieza || "post"} de ${d.cliente || "la marca"}.\nTema: ${d.tema || ""}\n${d.extra ? "Indicaciones: " + d.extra + "\n" : ""}Cada opción con un gancho corto, el texto y 3 a 5 hashtags. Numeralas 1, 2 y 3.`,
  }),
  reunion: (d) => ({
    sistema: "Sos asistente de una agencia de marketing. Resumís reuniones en español claro, sin inventar nada que no esté en las notas.",
    pedido: `Notas de la reunión "${d.titulo || ""}" con ${d.cliente || "el cliente"}:\n\n${d.notas || ""}\n\nDevolvé: 1) un resumen en 4 a 6 viñetas, 2) decisiones tomadas, 3) tareas con responsable sugerido y fecha si se menciona, una por línea empezando con "- [ ]".`,
  }),
  propuesta: (d) => ({
    sistema: "Sos ejecutiva comercial de Collab, agencia de marketing de Paraguay. Escribís propuestas claras, cálidas y concretas. No inventes precios: si no te los pasan, dejá [precio] para completar.",
    pedido: `Armá una propuesta para ${d.cliente || "el prospecto"}.\nQué le interesa: ${d.servicios || ""}\nNotas: ${d.notas || ""}\n${d.valor ? "Valor mensual estimado: " + d.valor + "\n" : ""}Estructura: saludo, entendimiento de su necesidad, propuesta de trabajo por etapas, qué incluye cada mes, próximos pasos.`,
  }),
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    let clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    try { const ks = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); clave = ks.default || Object.values(ks)[0] as string || clave; } catch { /* usa la antigua */ }
    const db = createClient(url, clave, { auth: { persistSession: false } });
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await db.auth.getUser(jwt);
    if (!u?.user) return json({ error: "No autorizado" }, 401);
    const { data: m } = await db.from("members").select("active").eq("uid", u.user.id).maybeSingle();
    if (!m || m.active === false) return json({ error: "Tu usuario no tiene acceso a Base." }, 403);
    const key = (Deno.env.get("ANTHROPIC_API_KEY") || "").trim();
    if (!key) return json({ error: "Falta el secreto ANTHROPIC_API_KEY en Supabase." }, 500);

    let b: Fila = {};
    try { b = await req.json(); } catch { /* sin cuerpo */ }
    const t = TAREAS[String(b.tarea || "")];
    if (!t) return json({ error: "Pedido no válido." }, 400);
    const dia = new Date().toISOString().slice(0, 10), lim = Number(Deno.env.get("BASE_IA_LIMITE") || 60);
    const us = usos.get(u.user.id);
    if (us && us.dia === dia && us.n >= lim) return json({ error: "Llegaste al límite de pedidos de hoy." }, 429);
    usos.set(u.user.id, { dia, n: us && us.dia === dia ? us.n + 1 : 1 });

    const d: Fila = {};
    for (const [k, v] of Object.entries((b.datos || {}) as Fila)) d[k] = String(v ?? "").slice(0, 6000);
    // Ficha de marca del cliente, si existe (la misma que usa Pauta y el portal).
    let ficha = "";
    if (b.client_id) {
      const { data: f } = await db.from("pauta_fichas").select("datos").eq("client_id", String(b.client_id)).maybeSingle();
      if (f?.datos && Object.keys(f.datos).length) ficha = "\n\nFicha de marca (usala para el tono y lo que vende):\n" + JSON.stringify(f.datos).slice(0, 4000);
    }
    const p = t(d);
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: Deno.env.get("BASE_IA_MODELO") || "claude-haiku-5-5", max_tokens: 1500, system: p.sistema, messages: [{ role: "user", content: p.pedido + ficha }] }),
    });
    if (!r.ok) { console.log("IA", r.status, (await r.text()).slice(0, 200)); return json({ error: "Collab IA no respondió. Probá de nuevo en un rato." }, 502); }
    const j = await r.json();
    const texto = ((j.content || []) as Fila[]).filter((x) => x.type === "text").map((x) => x.text).join("\n").trim();
    return json({ texto });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
