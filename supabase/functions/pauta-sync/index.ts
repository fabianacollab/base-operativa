// Base · módulo Pauta · robot que trae los números de Meta Ads (API oficial, solo lectura).
// Corre cada hora (ver supabase/pauta/02_programar.sql) o con el botón "Actualizar ahora" de Base.
//
// Secretos que hay que cargar en Supabase > Edge Functions > Secrets:
//   META_TOKEN      clave del "usuario del sistema" de Meta con permiso ads_read
//   PAUTA_CRON_KEY  una clave larga inventada, la misma que va en 02_programar.sql
// SUPABASE_URL y la clave de servidor (SUPABASE_SECRET_KEYS o SUPABASE_SERVICE_ROLE_KEY) ya los pone Supabase solo.

import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v26.0";

// Qué acción de Meta cuenta como "resultado" según el objetivo del cliente.
// Se toma la primera que aparezca. Se puede forzar otra en la columna "accion".
const ACCIONES: Record<string, string[]> = {
  mensajes: ["onsite_conversion.messaging_conversation_started_7d", "onsite_conversion.total_messaging_connection"],
  leads: ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"],
  ventas: ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"],
  turnos: ["lead", "onsite_conversion.lead_grouped", "onsite_conversion.messaging_conversation_started_7d"],
  llamadas: ["click_to_call_call_confirm", "click_to_call_native_call_placed"],
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-pauta-key, x-client-info",
};

type Fila = Record<string, unknown>;

function resultados(actions: { action_type: string; value: string }[] | undefined, tipos: string[]): number {
  if (!actions) return 0;
  for (const t of tipos) {
    const a = actions.find((x) => x.action_type === t);
    if (a) return Number(a.value) || 0;
  }
  return 0;
}

async function graph(path: string, params: Record<string, string>, token: string): Promise<Fila[]> {
  const out: Fila[] = [];
  let url: string | null = `${GRAPH}/${path}?` + new URLSearchParams({ ...params, access_token: token });
  while (url) {
    const r = await fetch(url);
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error?.message || `Meta respondió ${r.status}`);
    if (Array.isArray(j.data)) out.push(...j.data);
    else out.push(j);
    url = j.paging?.next || null;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

  const url = Deno.env.get("SUPABASE_URL")!;
  // Clave de servidor: la nueva (SUPABASE_SECRET_KEYS) o, si no está, la antigua (service_role).
  let clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try { const ks = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); clave = ks.default || Object.values(ks)[0] as string || clave; } catch { /* usa la antigua */ }
  if (!clave) return json({ error: "Supabase no entregó la clave de servidor" }, 500);
  const admin = createClient(url, clave);
  // Limpia lo que se suele colar al copiar la clave: espacios, saltos de línea, comillas, "Bearer " o "access_token=".
  const token = (Deno.env.get("META_TOKEN") || "")
    .replace(/["'`]/g, "")
    .trim()
    .replace(/^(bearer\s+|access_token=)/i, "")
    .replace(/\s/g, "");
  if (!token) return json({ error: "Falta cargar el secreto META_TOKEN" }, 500);

  // Quién llama: el programador (con la clave del robot) o alguien de Dirección/Pauta desde Base.
  const cronKey = Deno.env.get("PAUTA_CRON_KEY");
  const esCron = !!cronKey && req.headers.get("x-pauta-key") === cronKey;
  if (!esCron) {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "No autorizado" }, 401);
    const { data: m } = await admin.from("members").select("role,active").eq("uid", u.user.id).maybeSingle();
    if (!m || !["direccion", "pauta"].includes(m.role) || m.active === false) return json({ error: "No autorizado" }, 403);
  }

  const { data: cuentas, error } = await admin.from("pauta_cuentas").select("*").eq("activo", true).eq("red", "meta");
  if (error) return json({ error: error.message }, 500);

  const hoy = new Date();
  const periodo = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const informe: Fila[] = [];

  for (const c of cuentas || []) {
    const act = String(c.cuenta_id).startsWith("act_") ? c.cuenta_id : `act_${c.cuenta_id}`;
    const tipos = c.accion ? [c.accion] : ACCIONES[c.objetivo] || ACCIONES.mensajes;
    try {
      const info = (await graph(act, { fields: "currency" }, token))[0] as { currency?: string };
      const base = { date_preset: "this_month", fields: "spend,impressions,clicks,ctr,frequency,reach,actions" };
      const tot = (await graph(`${act}/insights`, { ...base, level: "account" }, token))[0] as Fila | undefined;
      const camps = await graph(
        `${act}/insights`,
        { ...base, level: "campaign", fields: base.fields + ",campaign_id,campaign_name", limit: "200" },
        token,
      );
      const fila = (nivel: string, id: string, nombre: string, x: Fila | undefined) => ({
        cuenta_id: c.cuenta_id, periodo, nivel, item_id: id, nombre,
        gasto: Number(x?.spend) || 0,
        impresiones: Number(x?.impressions) || 0,
        clics: Number(x?.clicks) || 0,
        ctr: x?.ctr != null ? Number(x.ctr) : null,
        frecuencia: x?.frequency != null ? Number(x.frequency) : null,
        resultados: resultados(x?.actions as never, tipos),
        alcance: x?.reach != null ? Number(x.reach) : null,
        actualizado: new Date().toISOString(),
      });
      const filas = [fila("cuenta", act, c.cliente, tot), ...camps.map((k) => fila("campana", String(k.campaign_id), String(k.campaign_name), k))];
      let { error: e1 } = await admin.from("pauta_metricas").upsert(filas);
      // Si todavía no se corrió supabase/portal/03_portal.sql no existe la columna "alcance": se guarda sin ella.
      if (e1 && /alcance/i.test(e1.message)) ({ error: e1 } = await admin.from("pauta_metricas").upsert(filas.map(({ alcance: _a, ...f }) => f)));
      if (e1) throw new Error(e1.message);
      // Números por día para el gráfico del portal de clientes (si la tabla existe).
      try {
        const dias = await graph(`${act}/insights`, { date_preset: "this_month", level: "account", time_increment: "1", fields: "spend,impressions,clicks,actions", limit: "100" }, token);
        if (dias.length) await admin.from("pauta_diario").upsert(dias.map((d) => ({
          cuenta_id: c.cuenta_id, fecha: String(d.date_start),
          gasto: Number(d.spend) || 0, impresiones: Number(d.impressions) || 0, clics: Number(d.clicks) || 0,
          resultados: resultados(d.actions as never, tipos), actualizado: new Date().toISOString(),
        })));
      } catch { /* el gráfico diario es opcional */ }
      await admin.from("pauta_cuentas").update({ ultimo_sync: new Date().toISOString(), ultimo_error: null, moneda: info?.currency || c.moneda }).eq("id", c.id);
      informe.push({ cliente: c.cliente, ok: true, campanas: camps.length });
    } catch (e) {
      const msg = (e as Error).message.slice(0, 300);
      await admin.from("pauta_cuentas").update({ ultimo_error: msg }).eq("id", c.id);
      informe.push({ cliente: c.cliente, ok: false, error: msg });
    }
  }
  return json({ periodo, cuentas: informe });
});
