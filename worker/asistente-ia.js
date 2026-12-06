/* Intérprete con IA para el asistente de KyraNoHard (Cloudflare Workers + Workers AI, nivel gratuito).

   Qué hace: recibe la pregunta y las últimas líneas de la conversación, y devuelve la pregunta reescrita para que se
   entienda sola («y la ti?» → «cuánto sale la rtx 5060 ti»). NO responde precios ni datos: eso lo sigue haciendo el
   motor de reglas del sitio con el catálogo. Así la IA no puede inventar un precio.

   No usa claves de terceros: la IA es la de la propia cuenta de Cloudflare (binding «AI» en wrangler.toml).
   Costo: Workers AI incluye un cupo diario gratuito. En el plan gratuito de Workers, al agotarse el cupo las llamadas fallan
   (no se cobra) y el sitio sigue respondiendo solo con reglas. */

export const SYSTEM = `Reescribís mensajes de una conversación con el asistente de una web argentina que compara precios de hardware de PC.
Tu tarea: devolver el ÚLTIMO mensaje del usuario reescrito como una pregunta completa que se entienda sin leer la conversación.
Reglas:
- Respondé SOLO con la pregunta reescrita, en una línea, sin comillas ni explicaciones.
- Si el mensaje ya se entiende solo, devolvelo igual.
- Reemplazá referencias («esa», «la ti», «de las dos», «y de 6000mhz», «y ram?») por los productos o el tipo de producto de la conversación, con el modelo completo.
- Mantené el tipo de producto que se venía hablando (si hablaban de memorias, sigue siendo memoria).
- Si el usuario suma o resta plata al presupuesto, hacé la cuenta y escribí el total en números (1.200.000).
- Si ya dijo para qué es (jugar, estudiar, editar), incluilo.
- No agregues precios, datos técnicos ni opiniones. No respondas la pregunta.`;

const EJEMPLOS = [
  ["U: cuanto sale el ryzen 5 5600\nA: El Ryzen 5 5600 está desde $150.000 en …\nU: y el 5600x?", "cuánto sale el ryzen 5 5600x"],
  ["U: quiero una notebook para estudiar\nA: ¿Cuánto querés gastar?\nU: hasta 900 mil\nA: Para estudiar con $900.000 te sugiero …\nU: y si estiro 150 mas?", "recomendame una notebook para estudiar con presupuesto de 1.050.000"],
  ["U: precio del monitor lg 27gp850\nA: Está desde $600.000 en …\nU: hay alguno de 32?", "precio de monitores de 32 pulgadas"],
  ["U: que procesador le va a una rx 7800 xt\nA: Para una RX 7800 XT te sugiero un Ryzen 5 7600 …\nU: y que mother?", "qué motherboard le va al ryzen 5 7600"],
  ["U: discos ssd de 2tb\nA: Encontré estos SSD de 2 TB …\nU: los nvme cuanto salen?", "cuánto salen los ssd nvme de 2tb"],
  ["U: cuanto sale la rtx 4070\nA: La RTX 4070 está desde …\nU: y la super?", "cuánto sale la rtx 4070 super"],
  ["U: memorias ddr4 de 8gb\nA: Lo más barato en memorias DDR4 de 8 GB …\nU: y de 3600mhz?", "precio de memorias ddr4 de 8gb de 3600mhz"],
  ["U: hola", "hola"],
];

export function buildMessages(q, history) {
  const conv = history.map(h => (h.r === "assistant" ? "A: " : "U: ") + h.c).concat("U: " + q).join("\n");
  const shots = EJEMPLOS.flatMap(([c, out]) => [{ role: "user", content: c }, { role: "assistant", content: out }]);
  return [{ role: "system", content: SYSTEM }, ...shots, { role: "user", content: conv }];
}

/* Limpia la salida del modelo: una línea, sin comillas ni prefijos. Si sale algo raro, devuelve null (el sitio usa la pregunta original). */
/* Los números de modelo (3 o 4 cifras: 7600, 5060, 6400) tienen que estar en la conversación: si la IA trae uno nuevo
   («y la xt?» → «rx 7800 xt» cuando se hablaba de la 7600), se descarta la reescritura. Los montos (1.200.000) sí pueden ser nuevos. */
export function newModelNumber(s, convText) {
  const seen = new Set((String(convText).toLowerCase().match(/\d+/g) || []));
  return (s.toLowerCase().replace(/\d{1,3}(\.\d{3})+/g, " ").match(/\d+/g) || []).some(n => n.length >= 3 && n.length <= 4 && !seen.has(n));
}

export function clean(out, q, convText = q) {
  let s = String(out || "").split("\n").map(x => x.trim()).find(Boolean) || "";
  s = s.replace(/^(U:|pregunta( reescrita)?:|reescrita:)\s*/i, "").replace(/^["«“']+|["»”']+$/g, "").trim();
  if (!s || s.length > 300 || /^(lo siento|no puedo|como (asistente|ia))/i.test(s)) return null;
  if (/\$\s?\d/.test(s) && !/\$\s?\d/.test(q)) return null;   // la IA no debe meter precios propios
  if (newModelNumber(s, convText)) return null;
  return s;
}

const hits = new Map();            // limitador simple por IP (se reinicia cuando se recicla el Worker)
const LIMIT = 40, WINDOW = 10 * 60 * 1000, MAX_BODY = 6000;

export function cors(env, req) {
  const o = req.headers.get("Origin");
  const allowed = String(env.ALLOWED_ORIGIN || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = !!o && allowed.includes(o);
  return { ok, headers: { "Access-Control-Allow-Origin": ok ? o : "null", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" } };
}
const json = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...h } });

export async function handle(req, env, now = Date.now()) {
  if (req.method === "GET") return json({ ok: !!(env.AI && typeof env.AI.run === "function") }, 200, {});   // el sitio pregunta si el servicio está activo
  const c = cors(env, req);
  if (req.method === "OPTIONS") return new Response(null, { status: c.ok ? 204 : 403, headers: c.headers });
  if (!c.ok) return json({ error: "origen no permitido" }, 403, c.headers);
  if (req.method !== "POST") return json({ error: "método no permitido" }, 405, c.headers);
  if (!env.AI || typeof env.AI.run !== "function") return json({ error: "IA no configurada" }, 503, c.headers);
  const ip = req.headers.get("CF-Connecting-IP") || "anon";
  const rec = (hits.get(ip) || []).filter(t => now - t < WINDOW);
  if (rec.length >= LIMIT) return json({ error: "límite de consultas alcanzado" }, 429, c.headers);
  rec.push(now); hits.set(ip, rec);
  if (hits.size > 5000) hits.clear();
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: "consulta demasiado larga" }, 413, c.headers);
  let b; try { b = JSON.parse(raw); } catch { return json({ error: "JSON inválido" }, 400, c.headers); }
  const q = String((b && b.q) || "").replace(/\s+/g, " ").slice(0, 300).trim();
  if (!q) return json({ error: "falta la pregunta" }, 400, c.headers);
  const history = (Array.isArray(b.history) ? b.history : []).slice(-6)
    .map(h => ({ r: h && h.r === "assistant" ? "assistant" : "user", c: String((h && h.c) || "").replace(/\s+/g, " ").slice(0, 200) }));
  let out;
  try {
    out = await env.AI.run(env.MODEL || "@cf/meta/llama-3.1-8b-instruct-fp8-fast", { messages: buildMessages(q, history), max_tokens: 80, temperature: 0 });
  } catch (e) {
    const m = String((e && e.message) || e);
    return json({ error: /limit|quota|neuron|429/i.test(m) ? "cupo de IA agotado" : "error de la IA" }, /limit|quota|neuron|429/i.test(m) ? 429 : 502, c.headers);
  }
  const r = clean(out && out.response, q, history.map(h => h.c).concat(q).join(" "));
  return json(r ? { q: r } : { q, unchanged: true }, 200, c.headers);
}

export default { fetch: (req, env) => handle(req, env) };
