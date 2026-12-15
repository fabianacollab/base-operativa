// base-vencidas: aviso diario por mail con las tareas vencidas de cada persona.
//
// Lo llama el programador de Supabase (pg_cron) de lunes a viernes a las 8:00 de Paraguay.
// Ver supabase/base/LEEME.md para instalarlo.
//
// Secretos que usa (los mismos de las alertas de Pauta, no hace falta cargar nada nuevo):
//   PAUTA_CRON_KEY   la clave del robot: solo quien la tiene puede llamar a esta función
//   RESEND_API_KEY   para mandar los mails (resend.com)
//   ALERTAS_EMAIL    a quién mandar el resumen general (uno o varios mails separados por coma)
//   ALERTAS_FROM     remitente. Mientras el dominio no esté verificado en Resend, Resend solo deja
//                    mandar a la dueña de la cuenta: por eso se manda UN resumen con todo el equipo.
// Opcional:
//   VENCIDAS_A_CADA_UNO = "si"  → además, cada persona recibe su propia lista en el mail de su ficha
//                                 (activar recién cuando el dominio esté verificado en Resend).
//   BASE_URL                    → link de Base en el mail (por defecto la página de GitHub).
//
// Cuerpo opcional: {"prueba": true} devuelve lo que mandaría, sin mandar nada.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-pauta-key, x-client-info",
};
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const fecha = (s: string) => { const [, m, d] = s.split("-").map(Number); return `${d} ${MESES[m - 1]}`; };
// Hoy en Paraguay (UTC-3 todo el año)
const hoyPY = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

type Item = { titulo: string; cliente: string; vence: string; dias: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

  const cronKey = Deno.env.get("PAUTA_CRON_KEY");
  if (!cronKey || req.headers.get("x-pauta-key") !== cronKey) return json({ error: "No autorizado" }, 401);
  let body: { prueba?: boolean } = {};
  try { body = await req.json(); } catch { /* sin cuerpo */ }

  let clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try { const ks = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); clave = ks.default || Object.values(ks)[0] as string || clave; } catch { /* usa la antigua */ }
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, clave);

  const leer = async (coll: string) => {
    const out: Record<string, any>[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from("docs").select("id,data").eq("coll", coll).range(from, from + 999);
      if (error) throw new Error(error.message);
      (data || []).forEach((r) => out.push({ id: r.id, ...(r.data || {}) }));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  let tasks, team, clients;
  try { [tasks, team, clients] = await Promise.all([leer("tasks"), leer("team"), leer("clients")]); }
  catch (e) { return json({ error: String(e) }, 500); }

  const hoy = hoyPY();
  const cli = Object.fromEntries(clients.map((c) => [c.id, c.name || ""]));
  const por: Record<string, Item[]> = {};
  const sumar = (quien: string, it: Item) => { (por[quien || "_"] ||= []).push(it); };
  for (const t of tasks) {
    if (t.porConfirmar) continue;
    const items = Array.isArray(t.items) ? t.items : [];
    if (items.length) {
      // Plan mensual: cuenta cada pieza vencida de cada responsable
      for (const i of items) if (i.status !== "hecha" && i.due && i.due < hoy) sumar(i.assignee, { titulo: `${i.title || "Pieza"} (${t.title || "Plan"})`, cliente: cli[t.clientId] || "", vence: i.due, dias: dias(i.due, hoy) });
      continue;
    }
    if (t.status === "hecha" || !t.due || t.due >= hoy) continue;
    sumar(t.assignee, { titulo: t.title || "Tarea sin título", cliente: cli[t.clientId] || "Interna", vence: t.due, dias: dias(t.due, hoy) });
  }
  Object.values(por).forEach((l) => l.sort((a, b) => b.dias - a.dias));
  const total = Object.values(por).reduce((a, l) => a + l.length, 0);
  const base = Deno.env.get("BASE_URL") || "https://fabianacollab.github.io/base-operativa/";
  const nombre = (id: string) => id === "_" ? "Sin responsable" : (team.find((p) => p.id === id)?.name || id);

  const lista = (l: Item[], max = 15) => `<table style="border-collapse:collapse;width:100%;font-size:14px">${l.slice(0, max).map((x) =>
    `<tr><td style="padding:6px 0;border-top:1px solid #eee"><b>${esc(x.titulo)}</b><br><span style="color:#666">${esc(x.cliente)}</span></td><td style="padding:6px 0;border-top:1px solid #eee;text-align:right;color:#c22f2f;white-space:nowrap">venció ${fecha(x.vence)}<br>hace ${x.dias} día${x.dias === 1 ? "" : "s"}</td></tr>`).join("")}</table>${l.length > max ? `<p style="color:#666;font-size:13px">y ${l.length - max} más…</p>` : ""}`;
  const pie = `<p style="margin-top:20px"><a href="${base}#mis" style="background:#c4244d;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600">Abrir Base</a></p><p style="color:#999;font-size:12px">En Base podés reprogramarlas o cerrarlas todas juntas desde Tareas → Vencidas.</p>`;
  const marco = (h: string) => `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;color:#18181f">${h}${pie}</div>`;

  // 1) Resumen general para dirección
  const orden = Object.entries(por).sort((a, b) => b[1].length - a[1].length);
  const resumen = marco(`<h2 style="margin:0 0 4px">Tareas vencidas: ${total}</h2><p style="color:#666;margin:0 0 16px">${fecha(hoy)} · por persona</p>
    ${orden.map(([k, l]) => `<h3 style="margin:18px 0 4px">${esc(nombre(k))} · ${l.length}</h3>${lista(l, 8)}`).join("")}`);
  const envios: { para: string[]; asunto: string; html: string }[] = [];
  const dir = (Deno.env.get("ALERTAS_EMAIL") || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (total && dir.length) envios.push({ para: dir, asunto: `Base: ${total} tareas vencidas hoy`, html: resumen });

  // 2) A cada persona su propia lista (solo con dominio verificado)
  if ((Deno.env.get("VENCIDAS_A_CADA_UNO") || "").toLowerCase() === "si") {
    for (const [k, l] of orden) {
      const p = team.find((x) => x.id === k); const mail = String(p?.email || "").trim();
      if (!p || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) || dir.includes(mail)) continue;
      envios.push({ para: [mail], asunto: `Tenés ${l.length} tarea${l.length === 1 ? "" : "s"} vencida${l.length === 1 ? "" : "s"}`,
        html: marco(`<h2 style="margin:0 0 4px">Hola ${esc(String(p.name || "").split(" ")[0])}</h2><p style="color:#666;margin:0 0 16px">Estas tareas tuyas ya pasaron su fecha. Cerralas o pedí una fecha nueva.</p>${lista(l)}`) });
    }
  }

  if (body.prueba) return json({ hoy, total, porPersona: Object.fromEntries(orden.map(([k, l]) => [nombre(k), l.length])), envios: envios.map((e) => ({ para: e.para, asunto: e.asunto })) });

  const key = (Deno.env.get("RESEND_API_KEY") || "").trim();
  if (!key) return json({ error: "Falta RESEND_API_KEY" }, 500);
  const from = Deno.env.get("ALERTAS_FROM") || "Base <onboarding@resend.dev>";
  const res: { para: string[]; ok: boolean; error?: string }[] = [];
  for (const e of envios) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: e.para, subject: e.asunto, html: e.html }) });
    res.push({ para: e.para, ok: r.ok, error: r.ok ? undefined : (await r.text()).slice(0, 200) });
  }
  return json({ hoy, total, enviados: res });
});
