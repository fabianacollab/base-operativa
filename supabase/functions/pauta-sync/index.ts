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

// Tipos de resultado y qué acción de Meta cuenta cada uno (como la columna "Resultados" del Administrador de anuncios).
// Se toma la primera acción de la lista que tenga datos. Se puede forzar otra en la columna "accion" de la cuenta.
// "_reach" y "video_thruplay" no son acciones de Meta: se arman con el alcance y con ThruPlay.
const ACCIONES: Record<string, string[]> = {
  mensajes: ["onsite_conversion.messaging_conversation_started_7d", "onsite_conversion.total_messaging_connection"],
  leads: ["leadgen_grouped", "onsite_conversion.lead_grouped", "lead", "offsite_conversion.fb_pixel_lead"],
  registros: ["omni_complete_registration", "complete_registration", "offsite_conversion.fb_pixel_complete_registration"],
  ventas: ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"],
  turnos: ["lead", "onsite_conversion.lead_grouped", "onsite_conversion.messaging_conversation_started_7d"],
  llamadas: ["click_to_call_call_confirm", "click_to_call_native_call_placed"],
  visitas: ["landing_page_view"],
  clics: ["link_click"],
  interacciones: ["post_engagement"],
  thruplay: ["video_thruplay"],
  reproducciones: ["video_view"],
  seguidores: ["like"],
  alcance: ["_reach"],
  carrito: ["omni_add_to_cart", "add_to_cart"],
  pago: ["omni_initiated_checkout", "initiate_checkout"],
  contenido: ["omni_view_content", "view_content"],
};
// Evento del píxel que optimiza el conjunto (promoted_object.custom_event_type) -> tipo de resultado.
const POR_EVENTO: Record<string, string> = {
  COMPLETE_REGISTRATION: "registros", PURCHASE: "ventas", LEAD: "leads", ADD_TO_CART: "carrito", INITIATED_CHECKOUT: "pago", CONTENT_VIEW: "contenido",
};
// Si no hay evento: según el objetivo de la campaña, el primero de la lista que tenga datos.
const POR_OBJETIVO: Record<string, string[]> = {
  OUTCOME_TRAFFIC: ["visitas", "clics"], LINK_CLICKS: ["visitas", "clics"],
  OUTCOME_LEADS: ["leads", "registros", "mensajes", "llamadas"], LEAD_GENERATION: ["leads", "registros", "mensajes", "llamadas"],
  OUTCOME_SALES: ["ventas", "registros", "leads", "carrito", "pago", "contenido", "mensajes"], CONVERSIONS: ["ventas", "registros", "leads", "carrito", "pago", "contenido", "mensajes"],
  OUTCOME_ENGAGEMENT: ["mensajes", "thruplay", "interacciones", "seguidores", "llamadas"], MESSAGES: ["mensajes"], POST_ENGAGEMENT: ["interacciones"], PAGE_LIKES: ["seguidores"],
  VIDEO_VIEWS: ["thruplay", "reproducciones"],
  OUTCOME_AWARENESS: ["alcance"], REACH: ["alcance"], BRAND_AWARENESS: ["alcance"],
  OUTCOME_APP_PROMOTION: ["clics"], APP_INSTALLS: ["clics"],
};
type Accion = { action_type: string; value: string };
// principal = objetivo elegido en Base ("auto" = ninguno): va primero si corresponde al objetivo de la campaña.
function elegirTipo(objMeta: unknown, acciones: Accion[] | undefined, principal: string, evento?: unknown): string {
  const ev = POR_EVENTO[String(evento || "").toUpperCase()];
  if (ev) return ev;
  const lista = POR_OBJETIVO[String(objMeta || "").toUpperCase()];
  const cand = lista
    ? (lista.includes(principal) ? [principal, ...lista.filter((t) => t !== principal)] : lista)
    : [...(ACCIONES[principal] ? [principal] : []), "mensajes", "leads", "registros", "ventas", "llamadas", "visitas", "clics"].filter((t, i, a) => a.indexOf(t) === i);
  for (const t of cand) if (ACCIONES[t] && resultados(acciones, ACCIONES[t]) > 0) return t;
  return lista ? lista[0] : ACCIONES[principal] ? principal : "clics";
}
// custom_event_type del promoted_object del conjunto (viene como texto JSON en Windsor u objeto en Meta).
function eventoDe(po: unknown): string | undefined {
  let o = po;
  if (typeof o === "string") { try { o = JSON.parse(o); } catch { return undefined; } }
  return o && typeof o === "object" ? ((o as Fila).custom_event_type as string | undefined) : undefined;
}
// Suma las acciones de varias filas (para decidir el tipo de una campaña con todo su historial).
function sumarAcciones(filas: Fila[]): Accion[] {
  const t: Record<string, number> = {};
  for (const f of filas) for (const a of (f.actions as Accion[] | undefined) || []) t[a.action_type] = (t[a.action_type] || 0) + (Number(a.value) || 0);
  return Object.entries(t).map(([action_type, v]) => ({ action_type, value: String(v) }));
}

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
const WINDSOR_ACC = Array.from(new Set(Object.values(ACCIONES).flat())).filter((t) => !["_reach", "video_thruplay"].includes(t));
const wField = (t: string) => "actions_" + t.replace(/\./g, "_");
// Los desgloses (plataforma, ubicación, edad, género) no aceptan los campos "omni": ahí se piden los equivalentes sin omni.
const DESGLOSES = ["publisher_platform", "platform_position", "age", "gender", "impression_device", "region", "country"];
async function windsor(key: string, cuenta: string, dims: string[], desde: string, hasta: string): Promise<Fila[]> {
  const sinOmni = dims.some((d) => DESGLOSES.includes(d));
  const acc = sinOmni ? WINDSOR_ACC.filter((t) => !t.startsWith("omni_")) : WINDSOR_ACC;
  const fields = ["account_id", "account_currency", ...dims, "spend", "impressions", "clicks", "frequency", "reach", "video_thruplay_watched_actions_video_view", sinOmni ? "action_values_purchase" : "action_values_omni_purchase", ...acc.map(wField)];
  const q = new URLSearchParams({ api_key: key, date_from: desde, date_to: hasta, fields: fields.join(","), select_accounts: cuenta.replace(/^act_/, "") });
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
      // "date" = un día; "year_month" = "2026|10" (un mes entero)
      date_start: x.date ? String(x.date).slice(0, 10) : x.year_month ? String(x.year_month).replace(/^(\d{4})\|(\d{1,2})$/, (_m, y, mm) => `${y}-${mm.padStart(2, "0")}-01`) : undefined,
      ctr: imp ? (cl / imp) * 100 : null,
      valor: Number(x.action_values_omni_purchase ?? x.action_values_purchase) || 0,
      actions: [
        ...acc.filter((t) => Number(x[wField(t)]) > 0).map((t) => ({ action_type: t, value: String(x[wField(t)]) })),
        ...(Number(x.reach) > 0 ? [{ action_type: "_reach", value: String(x.reach) }] : []),
        ...(Number(x.video_thruplay_watched_actions_video_view) > 0 ? [{ action_type: "video_thruplay", value: String(x.video_thruplay_watched_actions_video_view) }] : []),
      ],
    };
  });
}

// Motivo de rechazo de Meta ({"global": {"Política": "texto"}, "placement_specific": {...}}) en texto legible.
function motivo(fb: unknown): string | null {
  let o = fb;
  if (typeof o === "string") { try { o = JSON.parse(o); } catch { return o.trim() || null; } }
  if (!o || typeof o !== "object") return null;
  const partes: string[] = [];
  for (const grupo of Object.values(o as Record<string, unknown>)) {
    if (grupo && typeof grupo === "object") for (const [pol, txt] of Object.entries(grupo as Record<string, unknown>)) partes.push(`${pol}: ${String(txt ?? "").trim()}`.replace(/:\s*$/, ""));
  }
  return [...new Set(partes)].join(" · ") || null;
}

// Anuncios con movimiento en los últimos 90 días: estado, motivo de rechazo y números del mes en curso.
async function anuncios(c: Fila, act: string, tipoDe: (campana: string, objetivo: unknown, acc: Accion[] | undefined) => string, wkey: string, token: string, d90: string, mes: string, hoy: string): Promise<Fila[]> {
  const ahora = new Date().toISOString();
  type Ad = { id: string; nombre?: unknown; campana_id?: unknown; campana?: unknown; objetivo?: unknown; conjunto_id?: unknown; conjunto?: unknown; estado?: unknown; estado_conjunto?: unknown; estado_campana?: unknown; fb?: unknown; creado?: unknown; miniatura?: unknown };
  let lista: Ad[], numeros: Fila[];
  if (wkey) {
    const [l, n] = await Promise.all([
      windsor(wkey, act, ["ad_id", "ad_name", "adset_id", "adset_name", "campaign_id", "campaign", "campaign_objective", "effective_status", "adset_effective_status", "campaign_effective_status", "ad_review_feedback", "ad_created_time", "thumbnail_url"], d90, hoy),
      windsor(wkey, act, ["ad_id"], mes, hoy),
    ]);
    lista = l.filter((x) => x.ad_id).map((x) => ({ id: String(x.ad_id), nombre: x.ad_name, campana_id: x.campaign_id, campana: x.campaign, objetivo: x.campaign_objective, conjunto_id: x.adset_id, conjunto: x.adset_name, estado: x.effective_status, estado_conjunto: x.adset_effective_status, estado_campana: x.campaign_effective_status, fb: x.ad_review_feedback, creado: x.ad_created_time, miniatura: x.thumbnail_url }));
    numeros = n;
  } else {
    const [l, n] = await Promise.all([
      graph(`${act}/ads`, { fields: "id,name,effective_status,ad_review_feedback,created_time,updated_time,adset{id,name,effective_status},campaign{id,name,effective_status,objective},creative{thumbnail_url}", limit: "200" }, token),
      graph(`${act}/insights`, { level: "ad", time_range: JSON.stringify({ since: mes, until: hoy }), fields: "ad_id,spend,impressions,clicks,actions", limit: "500" }, token),
    ]);
    // deno-lint-ignore no-explicit-any
    lista = (l as any[]).filter((x) => String(x.updated_time || x.created_time || "").slice(0, 10) >= d90).map((x) => ({ id: String(x.id), nombre: x.name, campana_id: x.campaign?.id, campana: x.campaign?.name, objetivo: x.campaign?.objective, conjunto_id: x.adset?.id, conjunto: x.adset?.name, estado: x.effective_status, estado_conjunto: x.adset?.effective_status, estado_campana: x.campaign?.effective_status, fb: x.ad_review_feedback, creado: x.created_time, miniatura: x.creative?.thumbnail_url }));
    numeros = n;
  }
  const porAd: Record<string, Fila> = {};
  for (const x of numeros) if (x.ad_id) porAd[String(x.ad_id)] = x;
  const vistos = new Set<string>();
  return lista.filter((a) => !vistos.has(a.id) && vistos.add(a.id)).map((a) => {
    const x = porAd[a.id];
    const t = (v: unknown) => (v == null || v === "" ? null : String(v));
    const tipo = tipoDe(String(a.campana_id || ""), a.objetivo, x?.actions as Accion[] | undefined);
    return {
      cuenta_id: c.cuenta_id, ad_id: a.id, nombre: t(a.nombre), campana_id: t(a.campana_id), campana: t(a.campana), conjunto_id: t(a.conjunto_id), conjunto: t(a.conjunto),
      estado: t(a.estado), estado_conjunto: t(a.estado_conjunto), estado_campana: t(a.estado_campana), motivo: motivo(a.fb),
      creado: a.creado ? new Date(String(a.creado).replace(/([+-]\d{2})(\d{2})$/, "$1:$2")).toISOString() : null, miniatura: t(a.miniatura),
      gasto: Number(x?.spend) || 0, impresiones: Number(x?.impressions) || 0, clics: Number(x?.clicks) || 0,
      tipo, resultados: resultados(x?.actions as never, ACCIONES[tipo] || []), actualizado: ahora,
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

// ---------- Informe completo en vivo (igual que el Administrador de anuncios) ----------
// Para un período cualquiera: totales, período anterior, campañas, conjuntos, anuncios, plataformas, ubicaciones,
// edad y género, y día por día. Cada campaña/conjunto cuenta su propio tipo de resultado.
type Met = Record<string, unknown>;
function metricas(filas: Fila[], tipoDe: (f: Fila) => string, fijo: string, alcance?: number | null): Met {
  let gasto = 0, imp = 0, clics = 0, valor = 0;
  const res: Record<string, number> = {}, gt: Record<string, number> = {};
  for (const f of filas) {
    const g = Number(f.spend) || 0; gasto += g; imp += Number(f.impressions) || 0; clics += Number(f.clicks) || 0; valor += Number(f.valor) || 0;
    const t = tipoDe(f);
    res[t] = (res[t] || 0) + resultados(f.actions as Accion[], ACCIONES[t] || []);
    gt[t] = (gt[t] || 0) + g;
  }
  const todas = sumarAcciones(filas);
  const acciones: Record<string, number> = {};
  for (const t of Object.keys(ACCIONES)) { if (t === "alcance" || t === "turnos") continue; const n = resultados(todas, ACCIONES[t]); if (n) acciones[t] = n; }
  const enlace = acciones.clics || 0;
  const alc = alcance ?? (filas.length === 1 && filas[0].reach != null ? Number(filas[0].reach) : null);
  const tipo = fijo || Object.entries(gt).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const n = res[tipo] || 0;
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return {
    gasto, impresiones: imp, alcance: alc, frecuencia: alc ? r2(imp / alc) : null,
    clics, clics_enlace: enlace, ctr: imp ? r2(clics / imp * 100) : null, ctr_enlace: imp ? r2(enlace / imp * 100) : null,
    cpm: imp ? gasto / imp * 1000 : null, cpc: clics ? gasto / clics : null, cpc_enlace: enlace ? gasto / enlace : null,
    valor_compras: valor, roas: gasto && valor ? r2(valor / gasto) : null,
    resultados: Object.fromEntries(Object.entries(res).filter(([, v]) => v > 0)),
    costo_tipo: Object.fromEntries(Object.entries(res).filter(([, v]) => v > 0).map(([t, v]) => [t, (gt[t] || 0) / v])),
    principal: tipo ? { tipo, n, costo: n ? (gt[tipo] || 0) / n : null } : null,
    acciones,
  };
}
async function informeCompleto(c: Fila, wkey: string, desde: string, hasta: string, hoy: string) {
  const ok = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (!ok(desde) || !ok(hasta)) throw new Error("Fechas inválidas");
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  if (hasta > hoy) hasta = hoy;
  const dias = Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5) + 1;
  const dIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const pHasta = dIso(Date.parse(desde) - 864e5), pDesde = dIso(Date.parse(desde) - dias * 864e5);
  const act = String(c.cuenta_id).startsWith("act_") ? String(c.cuenta_id) : `act_${c.cuenta_id}`;
  const fijo = ACCIONES[c.objetivo as string] ? (c.objetivo as string) : "";
  const W = (dims: string[], a = desde, b = hasta) => windsor(wkey, act, dims, a, b);
  const [tot, camp, conj, ads, plat, ubic, eg, dia, pTot, pCamp] = await Promise.all([
    W([]), W(["campaign_id", "campaign", "campaign_objective"]),
    W(["campaign_id", "adset_id", "adset_name", "adset_promoted_object", "campaign_objective"]),
    W(["campaign_id", "adset_id", "ad_id", "ad_name"]),
    W(["campaign_id", "publisher_platform"]), W(["campaign_id", "publisher_platform", "platform_position"]),
    W(["campaign_id", "age", "gender"]), W(["campaign_id", "date"]),
    W([], pDesde, pHasta), W(["campaign_id", "campaign_objective"], pDesde, pHasta),
  ]);
  // Tipo de resultado: por conjunto (evento del píxel u objetivo) y por campaña (el del conjunto con más gasto).
  const objC: Record<string, unknown> = {};
  for (const k of [...camp, ...conj, ...pCamp]) if (k.campaign_id && k.campaign_objective) objC[String(k.campaign_id)] = k.campaign_objective;
  const tipoConj: Record<string, string> = {}, gConj: Record<string, [string, number]> = {};
  for (const k of conj) {
    const t = c.accion ? fijo || "mensajes" : elegirTipo(k.campaign_objective, k.actions as Accion[], fijo, eventoDe(k.adset_promoted_object));
    tipoConj[String(k.adset_id)] = t;
    const cid = String(k.campaign_id), g = Number(k.spend) || 0;
    if (!gConj[cid] || g > gConj[cid][1]) gConj[cid] = [t, g];
  }
  const tipoCamp = (cid: string, acc?: Accion[]) => gConj[cid]?.[0] || (c.accion ? fijo || "mensajes" : elegirTipo(objC[cid], acc, fijo));
  const porCamp = (f: Fila) => tipoCamp(String(f.campaign_id || ""), f.actions as Accion[]);
  const tTot = metricas(camp, porCamp, fijo, tot[0]?.reach != null ? Number(tot[0].reach) : null);
  const tAnt = metricas(pCamp, porCamp, (tTot.principal as Fila | null)?.tipo as string || fijo, pTot[0]?.reach != null ? Number(pTot[0].reach) : null);
  const agrupar = (filas: Fila[], clave: (f: Fila) => string) => {
    const g: Record<string, Fila[]> = {};
    for (const f of filas) (g[clave(f)] ||= []).push(f);
    return g;
  };
  const principalT = ((tTot.principal as Fila | null)?.tipo as string) || "";
  const desglose = (filas: Fila[], clave: (f: Fila) => string) =>
    Object.entries(agrupar(filas, clave)).map(([k, fs]) => ({ clave: k, ...metricas(fs, porCamp, principalT) }))
      .sort((a, b) => (b.gasto as number) - (a.gasto as number));
  const { data: estados } = await (globalThis as unknown as { __admin: ReturnType<typeof createClient> }).__admin
    .from("pauta_anuncios").select("ad_id,estado,motivo,miniatura,conjunto,campana").eq("cuenta_id", c.cuenta_id);
  const est: Record<string, Fila> = {};
  for (const e of (estados || []) as Fila[]) est[String(e.ad_id)] = e;
  const nombreC: Record<string, string> = {};
  for (const k of camp) nombreC[String(k.campaign_id)] = String(k.campaign || "");
  const nombreS: Record<string, string> = {};
  for (const k of conj) nombreS[String(k.adset_id)] = String(k.adset_name || "");
  return {
    red: "meta", cuenta_id: c.cuenta_id, cliente: c.cliente, moneda: tot[0]?.currency || c.moneda, desde, hasta, dias,
    anterior_periodo: { desde: pDesde, hasta: pHasta },
    total: tTot, anterior: tAnt,
    campanas: camp.filter((k) => k.campaign_id).map((k) => {
      const id = String(k.campaign_id);
      const t = tipoCamp(id, k.actions as Accion[]), pk = pCamp.find((x) => String(x.campaign_id) === id);
      const pm = pk ? metricas([pk], () => t, t) : null;
      return { id, nombre: k.campaign, objetivo: k.campaign_objective, tipo: t, ...metricas([k], porCamp, t),
        anterior: pm ? { gasto: pm.gasto, ctr: pm.ctr, ctr_enlace: pm.ctr_enlace, frecuencia: pm.frecuencia, principal: pm.principal } : null };
    }).sort((a, b) => (b.gasto as number) - (a.gasto as number)),
    conjuntos: conj.filter((k) => k.adset_id).map((k) => {
      const t = tipoConj[String(k.adset_id)];
      return { id: String(k.adset_id), nombre: k.adset_name, campana_id: String(k.campaign_id), campana: nombreC[String(k.campaign_id)] || "", evento: eventoDe(k.adset_promoted_object) || null, tipo: t, ...metricas([k], () => t, t) };
    }).sort((a, b) => (b.gasto as number) - (a.gasto as number)),
    anuncios: ads.filter((k) => k.ad_id).map((k) => {
      const t = tipoConj[String(k.adset_id)] || porCamp(k), e = est[String(k.ad_id)] || {};
      return { id: String(k.ad_id), nombre: k.ad_name, campana_id: String(k.campaign_id), campana: nombreC[String(k.campaign_id)] || e.campana || "", conjunto: nombreS[String(k.adset_id)] || e.conjunto || "",
        estado: e.estado || null, motivo: e.motivo || null, miniatura: e.miniatura || null, tipo: t, ...metricas([k], () => t, t) };
    }).sort((a, b) => (b.gasto as number) - (a.gasto as number)),
    plataformas: desglose(plat, (f) => String(f.publisher_platform || "otro")),
    ubicaciones: desglose(ubic, (f) => `${f.publisher_platform || "otro"}|${f.platform_position || "otro"}`),
    edad_genero: desglose(eg, (f) => `${f.age || "?"}|${f.gender || "unknown"}`),
    diario: desglose(dia, (f) => String(f.date_start || f.date || "")).sort((a, b) => String(a.clave).localeCompare(String(b.clave))),
  };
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
  (globalThis as unknown as { __admin: unknown }).__admin = admin;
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

  // Fechas en hora de Paraguay (UTC-3, sin horario de verano).
  const py = new Date(Date.now() - 3 * 3600e3);
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const hoyS = ymd(py);
  const periodo = hoyS.slice(0, 7);
  const inicioMes = (atras: number) => ymd(new Date(Date.UTC(py.getUTCFullYear(), py.getUTCMonth() - atras, 1)));
  const informe: Fila[] = [];

  // Consulta en vivo (no guarda nada): alcance, frecuencia y CTR exactos de Meta para un período cualquiera.
  // Alcance y frecuencia no se pueden sumar día por día, por eso Base los pide así para "7 días", "trimestre", etc.
  let body: Fila = {};
  try { body = await req.json(); } catch { /* sin cuerpo */ }
  if (body.informe) {
    const inf = body.informe as { cuenta_id?: string; desde?: string; hasta?: string };
    const c = (cuentas || []).find((x) => x.cuenta_id === inf.cuenta_id || x.id === inf.cuenta_id);
    if (!c) return json({ error: "Cuenta no encontrada o pausada" }, 404);
    if (!wkey) return json({ error: "El informe completo necesita Windsor.ai (secreto WINDSOR_API_KEY)." }, 400);
    try { return json(await informeCompleto(c, wkey, String(inf.desde || ""), String(inf.hasta || ""), hoyS)); }
    catch (e) { return json({ error: (e as Error).message }, 502); }
  }
  const rg = body.rango as { desde?: string; hasta?: string } | undefined;
  if (rg && /^\d{4}-\d{2}-\d{2}$/.test(rg.desde || "") && /^\d{4}-\d{2}-\d{2}$/.test(rg.hasta || "")) {
    const desde = rg.desde! <= rg.hasta! ? rg.desde! : rg.hasta!, hasta = rg.desde! <= rg.hasta! ? rg.hasta! : rg.desde!;
    const out: Fila[] = [];
    await Promise.all((cuentas || []).map(async (c) => {
      const act = String(c.cuenta_id).startsWith("act_") ? c.cuenta_id : `act_${c.cuenta_id}`;
      try {
        let tot: Fila[], camps: Fila[];
        if (wkey) [tot, camps] = await Promise.all([windsor(wkey, act, [], desde, hasta), windsor(wkey, act, ["campaign_id"], desde, hasta)]);
        else {
          const q = { time_range: JSON.stringify({ since: desde, until: hasta }), fields: "impressions,clicks,ctr,frequency,reach,campaign_id", limit: "500" };
          [tot, camps] = await Promise.all([graph(`${act}/insights`, { ...q, level: "account" }, token), graph(`${act}/insights`, { ...q, level: "campaign" }, token)]);
        }
        const f = (nivel: string, id: string, x: Fila) => ({
          cuenta_id: c.cuenta_id, nivel, item_id: id,
          alcance: x.reach != null ? Number(x.reach) : null, frecuencia: x.frequency != null ? Number(x.frequency) : null,
          ctr: x.ctr != null ? Number(x.ctr) : null,
        });
        if (tot[0]) out.push(f("cuenta", act, tot[0]));
        for (const k of camps) if (k.campaign_id) out.push(f("campana", String(k.campaign_id), k));
      } catch (e) { out.push({ cuenta_id: c.cuenta_id, error: (e as Error).message.slice(0, 200) }); }
    }));
    return json({ rango: { desde, hasta }, filas: out });
  }

  const lotes = async (tabla: string, filas: Fila[]) => {
    for (let i = 0; i < filas.length; i += 500) {
      let { error: e } = await admin.from(tabla).upsert(filas.slice(i, i + 500));
      // Si todavía no se corrió 06_tipo_resultado.sql no existen "tipo" ni "desglose": se guarda sin ellas.
      if (e && /tipo|desglose/i.test(e.message)) ({ error: e } = await admin.from(tabla).upsert(filas.slice(i, i + 500).map(({ tipo: _t, desglose: _d, ...f }) => f)));
      if (e) throw new Error(`${tabla}: ${e.message}`);
    }
  };

  for (const c of cuentas || []) {
    const act = String(c.cuenta_id).startsWith("act_") ? c.cuenta_id : `act_${c.cuenta_id}`;
    // Objetivo elegido en Base; "auto" (o vacío) = el tipo de resultado donde más se invirtió.
    const fijo = ACCIONES[c.objetivo] ? c.objetivo : "";
    const principal = fijo || "auto";
    // Si la cuenta tiene una acción forzada (columna "accion"), todas las campañas cuentan esa.
    const accionesDe = (tipo: string) => (c.accion ? [c.accion] : ACCIONES[tipo] || []);
    // La primera vez (o si cambió el objetivo) trae el último año; después, el mes pasado y el actual.
    const completo = c.historial !== true;
    const desde = completo ? inicioMes(12) : inicioMes(1);
    try {
      let moneda: string | undefined, mesCta: Fila[], mesCamp: Fila[], diaCamp: Fila[];
      if (wkey) {
        [mesCta, mesCamp, diaCamp] = await Promise.all([
          windsor(wkey, act, ["year_month"], desde, hoyS),
          windsor(wkey, act, ["year_month", "campaign_id", "campaign", "campaign_objective"], desde, hoyS),
          windsor(wkey, act, ["date", "campaign_id", "campaign", "campaign_objective"], desde, hoyS),
        ]);
        if (!mesCta.length && !diaCamp.length && !(await windsor(wkey, act, ["account_name"], inicioMes(0), hoyS)).length)
          throw new Error("Windsor.ai no trae datos de esta cuenta. Si tuvo gasto, revisar en Windsor.ai que la cuenta " + act.replace(/^act_/, "") + " esté conectada y tildada.");
        moneda = (mesCta[0]?.currency || diaCamp[0]?.currency) as string | undefined;
      } else {
        moneda = ((await graph(act, { fields: "currency" }, token))[0] as { currency?: string })?.currency;
        const rango = { time_range: JSON.stringify({ since: desde, until: hoyS }), fields: "spend,impressions,clicks,ctr,frequency,reach,actions", limit: "500" };
        [mesCta, mesCamp, diaCamp] = await Promise.all([
          graph(`${act}/insights`, { ...rango, level: "account", time_increment: "monthly" }, token),
          graph(`${act}/insights`, { ...rango, level: "campaign", time_increment: "monthly", fields: rango.fields + ",campaign_id,campaign_name,objective" }, token),
          graph(`${act}/insights`, { ...rango, level: "campaign", time_increment: "1", fields: "spend,impressions,clicks,actions,campaign_id,campaign_name,objective" }, token),
        ]);
      }
      const ahora = new Date().toISOString();
      // Tipo de resultado de cada campaña (registros, visitas, mensajes…), decidido con todo lo traído.
      const tipoCamp: Record<string, string> = {};
      const objCamp: Record<string, unknown> = {};
      for (const k of [...mesCamp, ...diaCamp]) if (k.campaign_id && (k.campaign_objective || k.objective)) objCamp[String(k.campaign_id)] = k.campaign_objective || k.objective;
      for (const id of new Set(mesCamp.map((k) => String(k.campaign_id || "")).filter(Boolean)))
        tipoCamp[id] = c.accion ? fijo || "mensajes" : elegirTipo(objCamp[id], sumarAcciones(mesCamp.filter((k) => String(k.campaign_id) === id)), principal);
      const tipoDe = (id: string, obj: unknown, acc: Accion[] | undefined) =>
        tipoCamp[id] || (tipoCamp[id] = c.accion ? fijo || "mensajes" : elegirTipo(obj ?? objCamp[id], acc, principal));
      // Tipo con más inversión (para el objetivo "auto")
      const masGasto = (filas: Fila[]) => {
        const g: Record<string, number> = {};
        for (const k of filas) g[k.tipo as string] = (g[k.tipo as string] || 0) + (Number(k.gasto) || 0);
        return Object.entries(g).sort((a, b) => b[1] - a[1])[0]?.[0] || "mensajes";
      };
      const fila = (nivel: string, id: string, nombre: string, x: Fila | undefined, per: string, tipo = fijo || "mensajes") => ({
        cuenta_id: c.cuenta_id, periodo: per, nivel, item_id: id, nombre,
        gasto: Number(x?.spend) || 0,
        impresiones: Number(x?.impressions) || 0,
        clics: Number(x?.clicks) || 0,
        ctr: x?.ctr != null ? Number(x.ctr) : null,
        frecuencia: x?.frequency != null ? Number(x.frequency) : null,
        resultados: resultados(x?.actions as never, accionesDe(tipo)),
        tipo,
        alcance: x?.reach != null ? Number(x.reach) : null,
        actualizado: ahora,
      } as Fila);
      const perDe = (x: Fila) => String(x.date_start || "").slice(0, 7);
      // Totales por mes (cuenta y campañas). El mes actual siempre tiene su fila, aunque esté en cero.
      const camps = mesCamp.filter((k) => k.campaign_id && perDe(k)).map((k) => {
        const id = String(k.campaign_id);
        return fila("campana", id, String(k.campaign_name), k, perDe(k), tipoDe(id, k.campaign_objective || k.objective, k.actions as Accion[]));
      });
      // Fila de la cuenta: "resultados" = los del objetivo principal; "desglose" = cada tipo por separado.
      const cuentaFila = (x: Fila | undefined, per: string) => {
        const f = fila("cuenta", act, c.cliente, x, per);
        const cs = camps.filter((k) => k.periodo === per);
        if (cs.length) {
          const d: Record<string, number> = {};
          for (const k of cs) if (Number(k.resultados)) d[k.tipo as string] = (d[k.tipo as string] || 0) + Number(k.resultados);
          f.desglose = d;
          f.tipo = fijo || masGasto(cs);
          f.resultados = d[f.tipo as string] || 0;
        }
        return f;
      };
      const filas = mesCta.filter((x) => perDe(x)).map((x) => cuentaFila(x, perDe(x)));
      if (!filas.some((f) => f.periodo === periodo)) filas.push(cuentaFila(undefined, periodo));
      filas.push(...camps);
      try { await lotes("pauta_metricas", filas); }
      catch (e1) {
        // Si todavía no se corrió supabase/portal/03_portal.sql no existe la columna "alcance": se guarda sin ella.
        if (!/alcance/i.test((e1 as Error).message)) throw e1;
        await lotes("pauta_metricas", filas.map(({ alcance: _a, ...f }) => f));
      }
      // Día por día: por campaña (para elegir cualquier período) y total de la cuenta (gráfico del portal).
      const dias = diaCamp.filter((d) => d.date_start && d.campaign_id).map((d) => {
        const tipo = tipoDe(String(d.campaign_id), d.campaign_objective || d.objective, d.actions as Accion[]);
        return {
          cuenta_id: c.cuenta_id, fecha: String(d.date_start).slice(0, 10), item_id: String(d.campaign_id), nombre: String(d.campaign_name || ""),
          gasto: Number(d.spend) || 0, impresiones: Number(d.impressions) || 0, clics: Number(d.clicks) || 0,
          resultados: resultados(d.actions as never, accionesDe(tipo)), tipo, actualizado: ahora,
        };
      });
      const principalDia = fijo || masGasto(dias);
      const porDia: Record<string, Fila> = {};
      for (const d of dias) {
        const x = (porDia[d.fecha] ||= { cuenta_id: c.cuenta_id, fecha: d.fecha, gasto: 0, impresiones: 0, clics: 0, resultados: 0, actualizado: ahora }) as Record<string, number | string>;
        x.gasto = (x.gasto as number) + d.gasto; x.impresiones = (x.impresiones as number) + d.impresiones;
        x.clics = (x.clics as number) + d.clics;
        if (d.tipo === principalDia) x.resultados = (x.resultados as number) + d.resultados; // el gráfico muestra el objetivo principal
      }
      let sinDia = false;
      try { await lotes("pauta_dia", dias); } catch { sinDia = true; /* falta correr 05_historial.sql */ }
      try { await lotes("pauta_diario", Object.values(porDia)); } catch { /* el gráfico diario es opcional */ }
      // Anuncios: si falla (o falta la tabla) no frena el resto.
      let ads = 0;
      try {
        const lista = await anuncios(c, act, tipoDe, wkey, token, ymd(new Date(py.getTime() - 89 * 864e5)), inicioMes(0), hoyS);
        await lotes("pauta_anuncios", lista);
        ads = lista.length;
      } catch (e3) { console.log("anuncios", c.cliente, (e3 as Error).message); }
      const upd: Fila = { ultimo_sync: ahora, ultimo_error: null, moneda: moneda || c.moneda };
      if (completo && !sinDia) upd.historial = true;
      const { error: e2 } = await admin.from("pauta_cuentas").update(upd).eq("id", c.id);
      if (e2 && /historial/i.test(e2.message)) { delete upd.historial; await admin.from("pauta_cuentas").update(upd).eq("id", c.id); }
      informe.push({ cliente: c.cliente, ok: true, campanas: new Set(mesCamp.map((k) => k.campaign_id)).size, anuncios: ads, desde, historial: completo });
    } catch (e) {
      const msg = (e as Error).message.slice(0, 300);
      await admin.from("pauta_cuentas").update({ ultimo_error: msg }).eq("id", c.id);
      informe.push({ cliente: c.cliente, ok: false, error: msg });
    }
  }
  return json({ periodo, cuentas: informe });
});
