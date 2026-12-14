// Base · módulo Pauta · robot que trae los números de Meta Ads (API oficial, solo lectura).
// Corre cada hora (ver supabase/pauta/02_programar.sql) o con el botón "Actualizar ahora" de Base.
//
// De dónde salen los datos:
//   * Si existe el secreto WINDSOR_API_KEY, se leen por Windsor.ai (socio oficial de Meta; no hace falta app propia).
//   * Si no, directo de la API de Meta con META_TOKEN.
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

// Traduce los errores de Meta a algo que se entienda y diga qué hacer.
function explicar(e: { message?: string; code?: number; error_subcode?: number; error_user_msg?: string } | undefined, status: number): string {
  const m = e?.message || `Meta respondió ${status}`;
  const c = e?.code, sc = e?.error_subcode;
  if (/api access blocked/i.test(m) || c === 200 && /blocked/i.test(m))
    return "Meta bloquea la app (API access blocked). En developers.facebook.com > app Collab Pauta: revisar que no esté restringida, que tenga el caso de uso de Marketing API con ads_read y que esta cuenta publicitaria esté en Configuración > Avanzada > Cuentas publicitarias.";
  if (c === 190 || /malformed|session has expired|invalid oauth/i.test(m))
    return "La clave de Meta no sirve (vencida o mal copiada). Generar una nueva en Usuarios del sistema y reemplazar META_TOKEN en Supabase.";
  if (c === 100 && (sc === 33 || /does not exist|missing permissions|unsupported get request/i.test(m)))
    return "El usuario del sistema no ve esta cuenta. En Configuración del negocio > Usuarios del sistema > Asignar activos, darle esta cuenta publicitaria. Revisar también el número act_.";
  if (c === 10 || c === 200 || /permission/i.test(m))
    return `Falta un permiso en Meta (${m}). La clave tiene que tener ads_read y la cuenta tiene que estar asignada al usuario del sistema.`;
  if (c === 4 || c === 17 || c === 613 || c === 80004)
    return "Meta pidió esperar (demasiadas consultas). Se reintenta solo en la próxima hora.";
  return `${m}${c ? ` (código ${c}${sc ? "/" + sc : ""})` : ""}`;
}

// ---------- Windsor.ai ----------
// Devuelve filas con la misma forma que la API de Meta (spend, impressions, actions…) para no cambiar el resto.
const WINDSOR_ACC = Array.from(new Set(Object.values(ACCIONES).flat()));
const wField = (t: string) => "actions_" + t.replace(/\./g, "_");
async function windsor(key: string, cuenta: string, dims: string[]): Promise<Fila[]> {
  const fields = ["account_id", "account_currency", ...dims, "spend", "impressions", "clicks", "frequency", "reach", ...WINDSOR_ACC.map(wField)];
  const q = new URLSearchParams({ api_key: key, date_preset: "this_monthT", fields: fields.join(","), select_accounts: cuenta.replace(/^act_/, "") });
  const r = await fetch(`https://connectors.windsor.ai/facebook?${q}`);
  const txt = await r.text();
  let j: { data?: Fila[]; error?: unknown; message?: string } = {};
  try { j = JSON.parse(txt); } catch { /* no es JSON */ }
  if (!r.ok || !Array.isArray(j.data)) {
    const m = String((j as Fila).error || j.message || txt || r.status).slice(0, 200);
    if (r.status === 401 || r.status === 403 || /api.?key/i.test(m)) throw new Error("Windsor.ai rechazó la clave. Revisar WINDSOR_API_KEY en Supabase (Edge Functions > Secrets).");
    throw new Error(`Windsor.ai: ${m}`);
  }
  return j.data.map((x) => {
    const imp = Number(x.impressions) || 0, cl = Number(x.clicks) || 0;
    return {
      ...x,
      currency: x.account_currency,
      campaign_name: x.campaign,
      date_start: x.date,
      ctr: imp ? (cl / imp) * 100 : null,
      actions: WINDSOR_ACC.filter((t) => Number(x[wField(t)]) > 0).map((t) => ({ action_type: t, value: String(x[wField(t)]) })),
    };
  });
}

async function graph(path: string, params: Record<string, string>, token: string): Promise<Fila[]> {
  const out: Fila[] = [];
  let url: string | null = `${GRAPH}/${path}?` + new URLSearchParams({ ...params, access_token: token });
  while (url) {
    const r = await fetch(url);
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(explicar(j.error, r.status));
    if (Array.isArray(j.data)) out.push(...j.data);
    else out.push(j);
    url = j.paging?.next || null;
  }
  return out;
}

// 'direccion' | 'pauta' | null. Usa la función de 04_permisos.sql; si todavía no está, mira solo "members".
// deno-lint-ignore no-explicit-any
async function permiso(admin: any, uid: string): Promise<string | null> {
  const r = await admin.rpc("pauta_permiso", { p_uid: uid });
  if (!r.error) return r.data || null;
  const { data: m } = await admin.from("members").select("role,active").eq("uid", uid).maybeSingle();
  return m && m.active !== false && ["direccion", "pauta"].includes(m.role) ? m.role : null;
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
  const wkey = (Deno.env.get("WINDSOR_API_KEY") || "").replace(/["'`\s]/g, "");
  if (!token && !wkey) return json({ error: "Falta cargar el secreto WINDSOR_API_KEY (o META_TOKEN)" }, 500);

  // Quién llama: el programador (con la clave del robot) o alguien de Dirección/Pauta desde Base.
  const cronKey = Deno.env.get("PAUTA_CRON_KEY");
  const esCron = !!cronKey && req.headers.get("x-pauta-key") === cronKey;
  if (!esCron) {
    const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "No autorizado" }, 401);
    if (!(await permiso(admin, u.user.id))) return json({ error: "Tu usuario no tiene permiso de Pauta (Dirección o rol Pauta)." }, 403);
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
      let info: { currency?: string } | undefined, tot: Fila | undefined, camps: Fila[], diasF: () => Promise<Fila[]>;
      if (wkey) {
        // Windsor.ai: totales del mes, por campaña y por día.
        const t = await windsor(wkey, act, []);
        if (!t.length && !(await windsor(wkey, act, ["account_name"])).length)
          throw new Error("Windsor.ai no trae datos de esta cuenta este mes. Si tuvo gasto, revisar en Windsor.ai que la cuenta " + act.replace(/^act_/, "") + " esté conectada y tildada.");
        tot = t[0];
        info = { currency: tot?.currency as string | undefined };
        camps = (await windsor(wkey, act, ["campaign_id", "campaign"])).filter((k) => k.campaign_id);
        diasF = () => windsor(wkey, act, ["date"]);
      } else {
        info = (await graph(act, { fields: "currency" }, token))[0] as { currency?: string };
        const base = { date_preset: "this_month", fields: "spend,impressions,clicks,ctr,frequency,reach,actions" };
        tot = (await graph(`${act}/insights`, { ...base, level: "account" }, token))[0] as Fila | undefined;
        camps = await graph(
          `${act}/insights`,
          { ...base, level: "campaign", fields: base.fields + ",campaign_id,campaign_name", limit: "200" },
          token,
        );
        diasF = () => graph(`${act}/insights`, { date_preset: "this_month", level: "account", time_increment: "1", fields: "spend,impressions,clicks,actions", limit: "100" }, token);
      }
      const per = typeof tot?.date_start === "string" && !wkey ? tot.date_start.slice(0, 7) : periodo;
      const fila = (nivel: string, id: string, nombre: string, x: Fila | undefined) => ({
        cuenta_id: c.cuenta_id, periodo: per, nivel, item_id: id, nombre,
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
        const dias = (await diasF()).filter((d) => d.date_start);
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
