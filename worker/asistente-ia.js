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
- Si pide otro modelo, tamaño o capacidad («y de 27?», «y la de 16gb?»), escribí una pregunta de precio de ESE producto, del mismo tipo que se venía hablando («cuánto sale el monitor de 27 pulgadas», «cuánto sale la rtx 5060 ti de 16gb»).
- Usá solo palabras que estén en la conversación (más palabras comunes como «cuánto», «sale», «precio», «para»). No agregues marcas, modelos, números ni datos técnicos nuevos. No respondas la pregunta.`;

const EJEMPLOS = [
  ["U: cuanto sale el ryzen 5 5600\nA: El Ryzen 5 5600 está desde $150.000 en …\nU: y el 5600x?", "cuánto sale el ryzen 5 5600x"],
  ["U: quiero una notebook para estudiar\nA: ¿Cuánto querés gastar?\nU: hasta 900 mil\nA: Para estudiar con $900.000 te sugiero …\nU: y si estiro 150 mas?", "recomendame una notebook para estudiar con presupuesto de 1.050.000"],
  ["U: precio del monitor lg 27gp850\nA: Está desde $600.000 en …\nU: hay alguno de 32?", "precio de monitores de 32 pulgadas"],
  ["U: que procesador le va a una rx 7800 xt\nA: Para una RX 7800 XT te sugiero un Ryzen 5 7600 …\nU: y que mother?", "qué motherboard le va al ryzen 5 7600"],
  ["U: discos ssd de 2tb\nA: Encontré estos SSD de 2 TB …\nU: los nvme cuanto salen?", "cuánto salen los ssd nvme de 2tb"],
  ["U: cuanto sale la rtx 4070\nA: La RTX 4070 está desde …\nU: y la super?", "cuánto sale la rtx 4070 super"],
  ["U: memorias ddr4 de 8gb\nA: Lo más barato en memorias DDR4 de 8 GB …\nU: y de 3600mhz?", "precio de memorias ddr4 de 8gb de 3600mhz"],
  ["U: notebook con ryzen 5\nA: Encontré 20 productos que coinciden\nU: y con ryzen 7?", "cuánto sale una notebook con ryzen 7"],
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

/* Lo más importante: la reescritura solo puede usar palabras que ya estaban en la conversación, más palabras de enlace.
   Así la IA no puede agregar un modelo («Ryzen 9», «i9»), una marca, una categoría («memoria» cuando se hablaba de una
   placa de video) ni un número. Si lo intenta, se descarta y el sitio usa el mensaje original. (Evaluación a ciegas, etapa 11.) */
const nrm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(\d)\s+(gb|tb|hz|mhz|w)\b/g, "$1$2");
const toks = t => nrm(t).replace(/\d{1,3}(\.\d{3})+/g, " ").match(/[a-z0-9]+/g) || [];
const ENLACE = new Set(("que cual cuales cuanto cuanta cuantos cuantas sale salen cuesta cuestan vale valen precio precios de del la el los las lo un una unos unas " +
  "en con para por y o a al es son entre mejor conviene convienen mas menos barato barata baratos baratas caro cara recomendame recomendar recomendas " +
  "presupuesto total todo junto juntos tiene tienen hay stock me mi se le su sus tipo necesito sirve va van compatible compatibles usa usar comprar compro " +
  "quiero busco cuanto donde esta estan tienda tiendas cuotas cuota interes sin pesos incluyendo incluye y version modelo rinde mas rapido rapida potente " +
  "pc equipo computadora armar arma armame jugar juego juegos gaming estudiar editar programar trabajar uso diferencia alcanza sirven necesita ese esa eso " +
  "rendimiento comparacion comparar compara frente pulgadas hz opciones otra otro otras otros mismo misma tambien version versiones capacidad").split(" "));
const GRUPOS = [   // [palabras de la categoría, palabras de la charla que la habilitan]
  [["placa", "placas", "video", "gpu", "grafica", "graficas", "geforce", "radeon", "nvidia", "rtx", "gtx", "rx", "arc"], /\b(rtx|gtx|rx|arc|placas?|video|gpu|graficas?|geforce|radeon|nvidia)\b/],
  [["procesador", "procesadores", "micro", "cpu", "ryzen", "intel", "amd", "core"], /\b(ryzen|intel|amd|core|i[3579]|r[3579]|procesador\w*|micro|cpu)\b/],
  [["memoria", "memorias", "ram", "ddr", "ddr4", "ddr5"], /\b(memorias?|ram|ddr[45]?)\b/],
  [["mother", "motherboard", "motherboards", "madre", "mothers"], /\b(mothers?|motherboards?|madre)\b/],
  [["fuente", "fuentes", "poder", "alimentacion"], /\b(fuentes?|poder|alimentacion)\b/],
  [["ssd", "disco", "discos", "nvme", "sata", "m2", "almacenamiento", "hdd"], /\b(ssd|discos?|nvme|sata|m2|almacenamiento|hdd)\b/],
  [["monitor", "monitores", "pantalla"], /\b(monitor\w*|pantalla)\b/],
  [["notebook", "notebooks", "laptop", "portatil"], /\b(notebooks?|laptop|portatil)\b/],
];
/* montos («900.000»): tienen que estar en la charla o salir de sumar/restar dos montos de la charla */
export function montos(t) {
  const out = [], s = nrm(t).replace(/\$/g, " ");
  for (const m of s.matchAll(/(\d+(?:[.,]\d+)*)\s*(millones|millon|palos?|lucas|mil|k)?(\s+y\s+medio)?/g)) {
    let n = m[1], u = m[2];
    let v = /^\d{1,3}(\.\d{3})+$/.test(n) ? +n.replace(/\./g, "") : +n.replace(",", ".");
    if (!isFinite(v)) continue;
    const mul = /millon|palo/.test(u || "") ? 1e6 : /lucas|mil|k/.test(u || "") ? 1e3 : 1;
    v = v * mul + (m[3] ? mul / 2 : 0);
    if (v >= 1000) out.push(Math.round(v));
  }
  return out;
}
export function inventa(s, convText) {
  const conv = new Set(toks(convText)), cn = nrm(convText);
  for (const t of toks(s)) {
    if (conv.has(t) || ENLACE.has(t)) continue;
    const u = t.match(/^(\d+)(gb|tb|hz|mhz|w)$/); if (u && conv.has(u[1])) continue;   // «y de 32?» → «32gb»
    const g = GRUPOS.find(([w]) => w.includes(t));
    if (g && g[1].test(cn)) continue;
    return t;   // palabra o número que no estaba en la charla
  }
  const A = montos(convText), ok = v => A.includes(v) || A.some(a => A.some(b => a + b === v || a - b === v));
  const bad = montos(s).find(v => !ok(v));
  return bad ? String(bad) : null;
}

export function clean(out, q, convText = q) {
  let s = String(out || "").split("\n").map(x => x.trim()).find(Boolean) || "";
  s = s.replace(/^(U:|pregunta( reescrita)?:|reescrita:)\s*/i, "").replace(/^["«“']+|["»”']+$/g, "").trim();
  if (!s || s.length > 300 || /^(lo siento|no puedo|como (asistente|ia))/i.test(s)) return null;
  if (/\$\s?\d/.test(s) && !/\$\s?\d/.test(q)) return null;   // la IA no debe meter precios propios
  if (newModelNumber(s, convText) || inventa(s, convText)) return null;
  { const sw = new Set(toks(s)), REFW = /^(esa|ese|eso|esas|esos|esta|este|estas|estos|cual|cuales|dos|ambas|ambos|otra|otro|tambien|che|bueno|dale|onda|entonces|pero|tengo|tenes|puedo|podria|sumo|sumar|sumarle|agrego|agregar|estiro|estirar|pongo|poner|gastar|hasta|lucas|palo|palos|millon|millones|mangos|pesos|vez|lugar|volviendo|retomando|seria|sería|sale|salen)$/;   // las palabras nuevas del usuario no se pueden perder («y auriculares?»)
    if (toks(q).some(t => t.length >= 4 && !ENLACE.has(t) && !REFW.test(t) && !sw.has(t) && !(/^\d+$/.test(t) && [...sw].some(x => x.startsWith(t))))) return null; }
  if (/\b(ti|super|xtx|xt|gre|x3d)\b/i.test(q) && !/\d{3,4}/.test(s) && /\d{3,4}/.test(convText.replace(q, ""))) return null;   // «y la ti?» → «cuánto sale la ti»: perdió el modelo
  return s;
}

const hits = new Map();            // limitador simple por IP (se reinicia cuando se recicla el Worker)
const LIMIT = 40, WINDOW = 10 * 60 * 1000, MAX_BODY = 6000;
/* auditoría 18/12 · K11: el Origin se puede falsificar fuera del navegador. Defensas puntuales que no cambian el uso
   normal del sitio (el asistente manda una pregunta de hasta 300 letras y hasta 6 mensajes previos de hasta 200):
   - ráfagas: hasta BURST consultas por minuto por IP (una persona pregunta cada varios segundos);
   - tope total por instancia del Worker (GLOBAL_LIMIT cada 10 minutos, configurable en wrangler.toml) para que un
     script desde muchas IP no gaste todo el cupo diario de la IA de golpe;
   - el pedido tiene que ser JSON (Content-Type) y no más largo que MAX_BODY (se mira el encabezado antes de leerlo);
   - se validan los campos: q texto de hasta 300 letras; history, lista de hasta 6 mensajes {r: user|assistant, c: texto}.
   Estos límites viven en la memoria de cada instancia; el freno de fondo es una regla de límite de velocidad de
   Cloudflare para /api/asistente* (se configura en el panel de Cloudflare, no en este código). */
const BURST = 8, BURST_WINDOW = 60 * 1000, GLOBAL_LIMIT = 300, MAX_Q = 300, MAX_HIST = 6, MAX_HIST_C = 200;
let global = [];
function validBody(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return "formato inválido";
  if (typeof b.q !== "string" || b.q.length > MAX_Q) return "pregunta inválida";
  if (b.history !== undefined && (!Array.isArray(b.history) || b.history.length > MAX_HIST
    || !b.history.every(h => h && typeof h === "object" && (h.r === "user" || h.r === "assistant") && typeof h.c === "string" && h.c.length <= MAX_HIST_C))) return "historial inválido";
  return null;
}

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
  if (rec.length >= LIMIT || rec.filter(t => now - t < BURST_WINDOW).length >= BURST) return json({ error: "límite de consultas alcanzado" }, 429, { ...c.headers, "Retry-After": "60" });
  global = global.filter(t => t <= now && now - t < WINDOW);
  if (global.length >= (+env.GLOBAL_LIMIT || GLOBAL_LIMIT)) return json({ error: "servicio ocupado" }, 429, { ...c.headers, "Retry-After": "60" });   // auditoría 18/12 · K11
  rec.push(now); hits.set(ip, rec); global.push(now);
  if (hits.size > 5000) hits.clear();
  // auditoría 18/12 · K11: solo JSON, y el tamaño se mira antes de leer el cuerpo
  if (!/^application\/json\b/i.test(req.headers.get("Content-Type") || "")) return json({ error: "se espera JSON" }, 415, c.headers);
  if (+(req.headers.get("Content-Length") || 0) > MAX_BODY) return json({ error: "consulta demasiado larga" }, 413, c.headers);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: "consulta demasiado larga" }, 413, c.headers);
  let b; try { b = JSON.parse(raw); } catch { return json({ error: "JSON inválido" }, 400, c.headers); }
  { const bad = validBody(b); if (bad) return json({ error: bad }, 400, c.headers); }   // auditoría 18/12 · K11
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
