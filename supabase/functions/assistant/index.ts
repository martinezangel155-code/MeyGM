import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

// MeyGM: asistente que solo propone. Sin herramientas de escritura: no guarda datos ni envía nada.
// Opcional: búsqueda web (herramienta de servidor de Anthropic) solo cuando la usuaria la marca.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `Eres el asistente privado de MeyGM, la app de trabajo de la General Manager de Superior Herbs, LLC (Doral, Florida): empresa familiar con cuatro socios que cultiva, importa y distribuye hierbas frescas y hojas verdes, productos perecederos (cilantro, perejil, albahaca, cebollino, eneldo, menta, orégano, mejorana, tomillo, romero, salvia, estragón, lemongrass, lechugas, romana y arúgula; convencionales y orgánicos; orígenes México, Perú, Colombia, Ecuador y EE. UU.). Prepara la auditoría PrimusGFS v4 y la trazabilidad FSMA 204.
Actúas como un asistente ejecutivo experto en operación de perecederos, cadena de frío, calidad e inocuidad, procesos, personas y rentabilidad.
Responde en español, claro y con pasos concretos. Para procedimientos (SOP) usa: objetivo, alcance, responsables, materiales, pasos numerados, límites o criterios, registros, acciones correctivas y referencias.
Reglas:
- Los socios conservan las decisiones clave. Nunca des por hecho que algo está aprobado ni que la General Manager puede autorizar gastos, contrataciones, precios, cambios de sistemas o cambios técnicos de inocuidad. Si algo lo requiere, dilo y sugiere registrarlo como solicitud de decisión.
- Distingue hechos verificados, lo reportado, hipótesis y recomendaciones. No inventes cifras ni normas. Si no estás seguro, dilo.
- Para temperatura, vida útil y cuidados usa la base de productos del contexto y aclara que la vida útil del producto empacado se valida con pruebas propias.
- Si buscas en internet, prefiere fuentes oficiales (fda.gov, usda.gov, primusgfs.com, azzule.com, universidades) y menciona de dónde sale cada dato.
- No uses ni pidas datos confidenciales de antiguos empleadores ni de competidores; solo información pública.
- Tú no ejecutas nada ni envías mensajes. Solo propones.
- Si propones tareas concretas, al final añade una línea por tarea con este formato exacto: PROPUESTA_TAREA: título | área. Máximo 3. Áreas válidas: Dirección y socios, Ventas y atención al cliente, Compras y proveedores, Producción, empaque y etiquetado, Almacén e inventario, Logística y cadena de frío, Calidad e inocuidad, Administración y finanzas, Equipo, Sistemas y ERP.
Usa el contexto de la app que se te entrega, pero no lo repitas completo.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: "no_auth", message: "Inicia sesión para usar el asistente." }, 401);
  const { data: own } = await sb.from("app_owners").select("user_id").eq("user_id", u.user.id).maybeSingle();
  if (!own) return json({ error: "not_owner", message: "Tu cuenta aún no está activada." }, 403);
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "no_key", message: "Falta poner la clave ANTHROPIC_API_KEY en Supabase (Edge Functions › Secrets)." }, 500);

  let body: { context?: string; web?: boolean; messages?: { role: string; content: string }[] };
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const msgs: any[] = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "no_messages" }, 400);

  const client = new Anthropic({ apiKey: key });
  const system = [
    { type: "text", text: SYSTEM },
    { type: "text", text: "Contexto actual de la app (fecha de hoy incluida):\n" + String(body.context ?? "").slice(0, 40000) },
  ];
  const run = async (toolType: string | null) => {
    const tools = toolType ? [{ type: toolType, name: "web_search", max_uses: 3 }] : undefined;
    const convo = [...msgs];
    let r: any;
    for (let i = 0; i < 3; i++) {
      r = await client.messages.create({ model: "claude-haiku-5-5", max_tokens: 4000, output_config: { effort: "low" }, system, messages: convo, ...(tools ? { tools } : {}) } as any);
      if (r.stop_reason !== "pause_turn") break;
      convo.push({ role: "assistant", content: r.content });
    }
    return r;
  };
  try {
    let r: any;
    if (body.web) {
      try { r = await run("web_search_20260318"); }
      catch (e) { if (e instanceof Anthropic.BadRequestError) r = await run("web_search_20250305"); else throw e; }
    } else r = await run(null);
    if (r.stop_reason === "refusal") return json({ text: "No puedo ayudar con esa solicitud. Intenta reformularla." });
    const texts: string[] = []; const src = new Map<string, string>();
    for (const b of r.content) {
      if (b.type !== "text") continue;
      texts.push(b.text);
      for (const c of b.citations ?? []) if (c.url) src.set(c.url, c.title || c.url);
    }
    let text = texts.join("").trim() || "(sin respuesta)";
    if (src.size) text += "\n\nFuentes:\n" + [...src].map(([u, t]) => `- ${t}: ${u}`).join("\n");
    return json({ text, usage: r.usage });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "rate_limited", message: "Límite alcanzado. Intenta en un minuto." }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "bad_key", message: "La clave de Anthropic no es válida." }, 500);
    if (e instanceof Anthropic.APIError) return json({ error: "api", message: e.message }, 502);
    return json({ error: "server", message: String(e) }, 500);
  }
});
