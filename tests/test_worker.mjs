// Pruebas del intérprete con IA (worker/asistente-ia.js) con una IA simulada. Se ejecutan con: node tests/test_worker.mjs
import assert from "assert";
import { handle, clean, buildMessages } from "../worker/asistente-ia.js";
const ORIG = "https://kyranohard.com.ar";
const ai = (resp, seen) => ({ run: async (model, input) => { if (seen) seen.push({ model, input }); if (resp instanceof Error) throw resp; return { response: resp }; } });
const ENV = o => ({ ALLOWED_ORIGIN: ORIG + ",https://www.kyranohard.com.ar", AI: ai("cuánto sale la rtx 5060 ti"), ...o });
const req = (body, o = {}) => new Request(ORIG + "/api/asistente", { method: o.method || "POST", headers: { Origin: o.origin ?? ORIG, "CF-Connecting-IP": o.ip || "1.1.1.1" }, body: o.method === "OPTIONS" || o.method === "GET" ? undefined : (typeof body === "string" ? body : JSON.stringify(body)) });
let n = 0; const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error("FALLÓ:", name, "\n ", e.message); process.exitCode = 1; } };

await t("reescribe la pregunta con el historial", async () => {
  const seen = []; const r = await handle(req({ q: "y la ti?", history: [{ r: "user", c: "cuanto sale la rtx 5060" }, { r: "assistant", c: "Desde $865.000" }] }), ENV({ AI: ai("cuánto sale la rtx 5060 ti", seen) }));
  assert.strictEqual(r.status, 200); assert.deepStrictEqual(await r.json(), { q: "cuánto sale la rtx 5060 ti" });
  const msgs = seen[0].input.messages; assert(msgs[0].content.includes("No respondas")); assert(msgs.at(-1).content.endsWith("U: y la ti?")); assert(msgs.at(-1).content.includes("A: Desde $865.000"));
  assert(seen[0].input.max_tokens <= 80 && seen[0].input.temperature === 0); assert(/^@cf\//.test(seen[0].model));
});
await t("si la IA mete un precio propio o algo raro, se usa la pregunta original", async () => {
  assert.strictEqual(clean("La rtx 5060 ti cuesta $900.000", "y la ti?"), null);
  assert.strictEqual(clean("Lo siento, no puedo ayudar", "x"), null);
  assert.strictEqual(clean("", "x"), null);
  assert.strictEqual(clean("«cuánto sale la rx 7600»\nexplicación extra", "y la rx 7600?"), "cuánto sale la rx 7600");
  assert.strictEqual(clean("pc para jugar con $1.200.000", "tengo $1.200.000 para jugar"), "pc para jugar con $1.200.000");
  // solo puede usar palabras de la charla (más palabras de enlace): sin modelos, marcas, categorías ni montos nuevos
  const H5060 = "cuanto sale la rtx 5060 Lo más barato en placas de video GeForce RTX 5060 y la de 16gb?";
  assert.strictEqual(clean("cuánto sale la memoria de 16gb", "y la de 16gb?", H5060), null);
  assert.strictEqual(clean("cuánto sale la rtx 5060 de 16gb", "y la de 16gb?", H5060), "cuánto sale la rtx 5060 de 16gb");
  assert.strictEqual(clean("con un ryzen 9 9600x", "y con un 9600x?", "ryzen 5 7600 precio y con un 9600x?"), null);
  assert.strictEqual(clean("pc para jugar con presupuesto de 1.200.000", "cuanto sale todo junto?", "pc con 800 lucas para jugar y si le sumo 100 lucas? cuanto sale todo junto?"), null);
  assert.strictEqual(clean("pc para jugar con presupuesto de 900.000", "y si le sumo 100 lucas?", "pc con 800 lucas para jugar y si le sumo 100 lucas?"), "pc para jugar con presupuesto de 900.000");
  assert.strictEqual(clean("precio de memorias ddr5 de 32gb", "y de 32?", "memorias ddr5 de 16gb y de 32?"), "precio de memorias ddr5 de 32gb");
  assert.strictEqual(clean("cuánto sale la ti", "y la ti?", "precio rtx 5070 y la ti?"), null);
  assert.strictEqual(clean("cuánto sale un mouse inalambrico en gaming city", "y auriculares?", "mouse inalambrico y en gaming city? y auriculares?"), null);
  // un número de modelo que no estaba en la conversación es un invento: se descarta
  assert.strictEqual(clean("cuánto sale la rx 7800 xt", "y la xt?", "cuanto sale la rx 7600 y la xt?"), null);
  assert.strictEqual(clean("cuánto sale la rx 7600 xt", "y la xt?", "cuanto sale la rx 7600 y la xt?"), "cuánto sale la rx 7600 xt");
  assert.strictEqual(clean("pc para jugar con presupuesto de 1.200.000", "le sumo 200 mil", "tengo 1 millon le sumo 200 mil"), "pc para jugar con presupuesto de 1.200.000");
  const r = await handle(req({ q: "y la ti?" }, { ip: "1.2.3.4" }), ENV({ AI: ai("Cuesta $1.000") })); assert.deepStrictEqual(await r.json(), { q: "y la ti?", unchanged: true });
});
await t("solo acepta el dominio del sitio y POST", async () => {
  assert.strictEqual((await handle(req({ q: "x" }, { origin: "https://malo.invalid" }), ENV())).status, 403);
  assert.strictEqual((await handle(req({ q: "x" }, { origin: "" }), ENV())).status, 403);
  const g = await handle(req(null, { method: "GET", origin: "" }), ENV()); assert.strictEqual(g.status, 200); assert.deepStrictEqual(await g.json(), { ok: true });
  assert.deepStrictEqual(await (await handle(req(null, { method: "GET" }), { ALLOWED_ORIGIN: ORIG })).json(), { ok: false });
  assert.strictEqual((await handle(req(null, { method: "OPTIONS" }), ENV())).status, 204);
  assert.strictEqual((await handle(req({ q: "x" }, { origin: "https://www.kyranohard.com.ar", ip: "5.5.5.5" }), ENV())).status, 200);
});
await t("sin IA 503; cuerpo largo 413; JSON inválido 400; sin pregunta 400", async () => {
  assert.strictEqual((await handle(req({ q: "x" }), { ALLOWED_ORIGIN: ORIG })).status, 503);
  assert.strictEqual((await handle(req("x".repeat(7000), { ip: "2.2.2.2" }), ENV())).status, 413);
  assert.strictEqual((await handle(req("{no", { ip: "3.3.3.3" }), ENV())).status, 400);
  assert.strictEqual((await handle(req({ q: " " }, { ip: "4.4.4.4" }), ENV())).status, 400);
});
await t("cupo agotado → 429; error de la IA → 502; límite por IP", async () => {
  assert.strictEqual((await handle(req({ q: "x" }, { ip: "8.8.8.8" }), ENV({ AI: ai(new Error("3036: daily free allocation of 10,000 neurons exceeded")) }))).status, 429);
  assert.strictEqual((await handle(req({ q: "x" }, { ip: "7.7.7.7" }), ENV({ AI: ai(new Error("internal")) }))).status, 502);
  let last; for (let i = 0; i < 41; i++) last = await handle(req({ q: "x" }, { ip: "9.9.9.9" }), ENV(), 1000 + i); assert.strictEqual(last.status, 429);
});
await t("el historial se recorta (6 mensajes, 200 caracteres)", async () => {
  const m = buildMessages("q", Array.from({ length: 6 }, (_, i) => ({ r: i % 2 ? "assistant" : "user", c: "m" + i })));
  assert(m.at(-1).content.startsWith("U: m0\nA: m1"));
  const seen = []; await handle(req({ q: "q", history: Array.from({ length: 10 }, () => ({ r: "user", c: "x".repeat(500) })) }, { ip: "6.6.6.6" }), ENV({ AI: ai("q", seen) }));
  const conv = seen[0].input.messages.at(-1).content.split("\n"); assert.strictEqual(conv.length, 7); assert(conv[0].length <= 203);
});
console.log(n + " pruebas del intérprete OK");
