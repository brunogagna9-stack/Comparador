/* Banco de evaluación del asistente («entrenamiento» con respuestas verificables).
   El asistente es por reglas (no IA generativa): para que dé información precisa se lo prueba con cientos de preguntas
   reales y se compara cada respuesta con la verdad calculada aparte, directamente de los datos del catálogo.
   Uso:  node tests/eval_asistente.js [carpeta-de-datos] [--fallas]
   Por defecto usa site/data. Sale con código 1 si la precisión queda por debajo del mínimo. */
const path = require("path"), fs = require("fs");
const DIR = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : path.join(__dirname, "../site/data");
const SHOW = process.argv.includes("--fallas"), MIN = +(process.env.EVAL_MIN || 0);
const CT = require("../site/js/lib.js");
require("../site/js/compare.js"); require("../site/js/finder.js"); require("../site/js/assistant.js");
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); } catch (e) { return d; } };
const HW = rd("hardware.json"), STORES = rd("stores.json", {}), META = rd("meta.json", {});
let PR = rd("products.json", []); PR = PR.products || PR;
const HIST = rd("history.json", null);
const A = CT.makeAssistant({ HW, PR, META, SPECS: rd("specs.json", null), STORES, CFG: {} }, { loadHistory: async () => HIST });
const C = A.C || CT.create(HW, PR, META);
const norm = s => (s || "").replace(/[™®]/g, " ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const ARS = CT.ARS;
const txt = r => r ? r.blocks.map(b => b.text || (b.items || []).join("\n")).join("\n") : "";

/* ---------- verdad independiente (sin usar las funciones del asistente) ---------- */
const USED = /outlet|usad[oa]|reacondicionad|open ?box|refurb/;
const NOTPIECE = /grasa|pasta termica|soporte|bracket|cable|adaptador|\bkit\b|combo|\bpc\b|notebook|\+ ?(mother|placa|ram|memoria|\d+ ?gb|ssd|monitor|gabinete|fuente)/;
const price = o => o.price_cash || o.price_list || null;
const best = g => g.offers.filter(o => o.stock !== false && price(o) && !o.anom && !C.staleStore(o.store)).sort((a, b) => price(a) - price(b))[0] || null;
// modelo exacto por el nombre: «rtx 4060» sin «ti/super»; «rx 7600» sin «xt»
function nameHas(name, m) {
  const n = norm(name), base = m.base;
  if (!new RegExp(base).test(n)) return false;
  return m.not.every(v => !new RegExp(v).test(n));
}
const gpuModels = HW.gpus.map(g => {
  const n = norm(g.name).replace(/^(geforce|radeon|intel)\s+/, "");
  const mm = n.match(/^(rtx|gtx|rx|arc)\s+([a-z]?\d{3,4})\s*(ti super|ti|super|xtx|xt|gre)?(?:\s+(\d+)gb)?/);
  if (!mm) return null;
  const [, fam, num, suf, gb] = mm;
  const sufRe = suf ? "\\s*" + suf.replace(" ", "\\s*") : "";
  const not = ["ti", "super", "xtx", "xt", "gre"].filter(v => !(suf || "").split(" ").includes(v)).map(v => num + "\\s?" + (suf ? suf.replace(" ", "\\s?") + "\\s?" : "") + v + "\\b");
  if (gb && gb != 8) not.push("\\b0?8\\b(?! ?(pin|x))");
  if (gb) not.push(...[8, 12, 16, 6, 4, 10, 20, 24].filter(x => x != gb).map(x => "\\b" + x + "\\s?gb?\\b"));
  return { id: g.id, name: g.name, ask: `${fam.toUpperCase()} ${num.toUpperCase()}${suf ? " " + suf.replace(/\b\w/g, c => c.toUpperCase()) : ""}${gb ? " " + gb + "GB" : ""}`,
    base: "\\b" + fam + "\\s*-?" + num + sufRe + "\\b", not, p: g.p, vram: g.vram, psu: g.psu };
}).filter(Boolean);
const cpuModels = HW.cpus.map(c => {
  const n = norm(c.name), mm = n.match(/(ryzen [3579]|core i[3579]|core ultra [579]|core [357])\s+([a-z]?\d{3,5}[a-z0-9]*)/);
  if (!mm) return null;
  const num = mm[2];
  return { id: c.id, name: c.name, ask: c.name, base: "\\b" + num + "\\b", not: [num + "\\s?(x3d|xt|x|f|k|kf|g|ge|t)\\b"].filter(v => !/(x3d|xt|x|f|k|kf|g|ge|t)$/.test(num)), s: c.s, socket: c.socket, tdp: c.tdp };
}).filter(Boolean);
const noSimil = n => n.replace(/\b(simil|similar a|tipo)\s+\S+/gi, " ");   // «B580 SIMIL 4060» es una B580
const cheapestOf = (cat, m) => PR.filter(g => g.category === cat && !USED.test(norm(g.name)) && !NOTPIECE.test(norm(g.name)) && nameHas(noSimil(g.name), m))
  .map(g => ({ g, o: best(g) })).filter(x => x.o).sort((a, b) => price(a.o) - price(b.o))[0] || null;

/* ---------- banco de preguntas ---------- */
const cases = [];
const add = (grupo, q, check, ctx) => cases.push({ grupo, q, check, ctx: ctx || {} });
const firstItem = t => (t.split("\n").find(l => / — \$/.test(l)) || "");

// 1. «más barato» de un modelo de placa o procesador (con distintas formas de preguntarlo)
const FORMS = [m => `¿Cuál es la ${m} más barata?`, m => `${m.toLowerCase()} mas barata`, m => `donde consigo la ${m} al mejor precio`, m => `precio mas bajo ${m.replace(" ", "")}`];
gpuModels.forEach((m, i) => { const t = cheapestOf("placas-de-video", m); if (!t) return;
  add("más barato · placa de video", FORMS[i % FORMS.length](m.ask), r => { const f = firstItem(txt(r)); return f.includes(ARS(price(t.o))) && nameHas(f.split(" — ")[0], m) || `esperaba ${t.g.name} a ${ARS(price(t.o))}; dijo «${f || txt(r).slice(0, 120)}»`; }); });
const CFORMS = [m => `¿Cuál es el ${m} más barato?`, m => `procesador ${m.toLowerCase()} mas barato`, m => `el ${m} mas economico`];
cpuModels.forEach((m, i) => { const t = cheapestOf("procesadores", m); if (!t) return;
  add("más barato · procesador", CFORMS[i % CFORMS.length](m.ask), r => { const f = firstItem(txt(r)); return f.includes(ARS(price(t.o))) && nameHas(f.split(" — ")[0], m) || `esperaba ${t.g.name} a ${ARS(price(t.o))}; dijo «${f || txt(r).slice(0, 120)}»`; }); });

// 2. comparar dos placas / dos procesadores: los dos modelos correctos, sus precios y cuál rinde más (dato del fabricante / pruebas)
const inStock = (cat, list) => list.filter(m => cheapestOf(cat, m));
const gs = inStock("placas-de-video", gpuModels).filter(m => m.p && m.p[0]);
for (let i = 0; i + 1 < gs.length; i += 2) { const a = gs[i], b = gs[i + 1];
  const fa = a.p[0] > b.p[0] ? a : b, d = Math.round(Math.abs(a.p[0] / b.p[0] - 1) * 100);
  add("comparar · placas", `${a.ask} vs ${b.ask}`, r => { const t = txt(r), n = norm(t);
    if (!nameHas(t.split("\n").find(l => nameHas(l, a)) || "", a) || !nameHas(t.split("\n").find(l => nameHas(l, b)) || "", b)) return "no nombró bien los dos modelos: " + t.slice(0, 160);
    if (!t.includes(ARS(price(cheapestOf("placas-de-video", a).o))) || !t.includes(ARS(price(cheapestOf("placas-de-video", b).o)))) return "precios distintos a los del catálogo";
    if (/no tenemos un dato de rendimiento comparable/.test(n) && [a, b].some(m => { const c = cheapestOf("placas-de-video", m); return c && /\b6 ?gb\b/.test(norm(c.g.name)) && m.vram !== 6; })) return true;   // eligió la variante sin dato y lo dijo
    if (d >= 3 && !(n.includes("rinde") || n.includes("rendimiento"))) return `no dice cuál rinde más (${fa.name}, ~${d} % en 1080p)`;
    if (d >= 3 && !norm(t.split("\n").find(l => /rinde|rendimiento/.test(norm(l))) || "").includes(norm(fa.name).replace(/^(geforce|radeon|intel) /, ""))) return `dijo que rinde más el otro (correcto: ${fa.name})`;
    return true; }); }
const cs = inStock("procesadores", cpuModels).filter(m => m.s);
for (let i = 0; i + 1 < cs.length; i += 3) { const a = cs[i], b = cs[i + 1];
  const fa = a.s > b.s ? a : b, d = Math.round(Math.abs(a.s / b.s - 1) * 100);
  add("comparar · procesadores", `${a.ask} o ${b.ask}, cual es mejor`, r => { const t = txt(r), n = norm(t);
    if (!t.includes(ARS(price(cheapestOf("procesadores", a).o))) || !t.includes(ARS(price(cheapestOf("procesadores", b).o)))) return "precios distintos a los del catálogo: " + t.slice(0, 200);
    if (d >= 3 && !norm(t.split("\n").find(l => /rinde|rendimiento/.test(norm(l))) || "").includes(norm(fa.name))) return `no dice bien cuál rinde más (correcto: ${fa.name}, ~${d} %)`;
    return true; }); }

// 3. compatibilidad procesador + placa madre (socket)
const CHIP = { AM4: ["A520", "B450", "B550", "X570"], AM5: ["A620", "B650", "B850", "X670", "X870"], LGA1700: ["H610", "B660", "B760", "Z790"], LGA1851: ["B860", "Z890"] };
cpuModels.filter((m, i) => i % 6 === 0 && CHIP[m.socket]).forEach((m, i) => {
  const sockets = Object.keys(CHIP), other = sockets[(sockets.indexOf(m.socket) + 1 + i % 3) % sockets.length];
  const ok = CHIP[m.socket][i % CHIP[m.socket].length], bad = CHIP[other][i % CHIP[other].length];
  add("compatibilidad", `¿El ${m.ask} es compatible con una placa ${ok}?`, r => /\bs[ií]\b|compatible/.test(norm(txt(r))) && !/no es compatible|\bno\b,/.test(norm(txt(r)).slice(0, 60)) && norm(txt(r)).includes(norm(m.socket)) || "esperaba «sí» (socket " + m.socket + "): " + txt(r).slice(0, 140));
  add("compatibilidad", `sirve el ${m.ask.toLowerCase()} en una mother ${bad.toLowerCase()}?`, r => /\bno\b/.test(norm(txt(r)).slice(0, 80)) && norm(txt(r)).includes(norm(m.socket)) || `esperaba «no» (${m.socket} vs ${other}): ` + txt(r).slice(0, 140));
});

// 4. fuente para una placa de video (vatios recomendados por el fabricante)
gpuModels.filter((m, i) => m.psu && i % 3 === 0).forEach(m => add("fuente para placa", `que fuente necesito para una ${m.ask}`, r => {
  const ws = (txt(r).match(/(\d{3,4}) ?w\b/gi) || []).map(x => parseInt(x));
  return ws.includes(m.psu) || `esperaba ${m.psu} W (fabricante); dijo ${ws.join(", ") || txt(r).slice(0, 120)}`; }));

// 5. datos técnicos puntuales
gpuModels.filter((m, i) => m.vram && i % 4 === 1).forEach(m => add("dato técnico", `cuanta vram tiene la ${m.ask}`, r => new RegExp("\\b" + m.vram + " ?gb", "i").test(txt(r)) || `esperaba ${m.vram} GB: ` + txt(r).slice(0, 140)));
cpuModels.filter((m, i) => i % 9 === 2).forEach(m => add("dato técnico", `que socket usa el ${m.ask}`, r => norm(txt(r)).includes(norm(m.socket)) || `esperaba ${m.socket}: ` + txt(r).slice(0, 140)));

// 6. glosario (respuestas fijas que deben existir)
[["que es la vram", /memoria/], ["qué significa TDP", /consumo|calor|vatios|w\b/], ["que es nvme", /ssd|pcie|velocidad/], ["que es el cuello de botella", /limita|frena|cuello/],
 ["que es 80 plus", /eficiencia/], ["que es x3d", /cache|cach[eé]/], ["diferencia entre ddr4 y ddr5", /ddr5/], ["que es la latencia cl de la ram", /latencia|cl/],
 ["que significa ips en un monitor", /panel|color|angulo/], ["que son los hz de un monitor", /actualiza|imagenes|por segundo|fluid/]].forEach(([q, re]) =>
  add("glosario", q, r => re.test(norm(txt(r))) || "respuesta: " + txt(r).slice(0, 120)));

// 7. cuotas: solo las que publica la tienda, nunca de una oferta sin stock
PR.filter(g => g.offers.some(o => o.cuotas && o.stock === true)).filter((g, i) => i % 400 === 0).slice(0, 12).forEach(g => {
  const short = g.name.split(/\s+/).slice(0, 10).join(" ");   // el nombre como lo copiaría alguien de la tienda
  add("cuotas", `en cuantas cuotas puedo comprar ${short}`, r => { const t = txt(r);
    const okC = g.offers.filter(o => o.cuotas && o.stock !== false).map(o => o.cuotas);
    const bad = g.offers.filter(o => o.cuotas && o.stock === false).map(o => o.store).filter(s => t.includes(s + ":"));
    if (bad.length) return "mostró cuotas de una oferta sin stock: " + bad.join(", ");
    return okC.some(c => t.includes(c)) || `no mostró las cuotas publicadas (${okC.slice(0, 2).join(" | ")}): ` + t.slice(0, 140); });
});

// 8. formas de hablar reales (rioplatense, sin tildes, abreviado, con errores): debe entender la intención y dar el dato correcto
const G = id => gpuModels.find(m => m.id === id), Cc = id => cpuModels.find(m => m.id === id);
const cheapTxt = (cat, m) => { const t = m && cheapestOf(cat, m); return t ? ARS(price(t.o)) : null; };
const has = (re, why) => r => re.test(norm(txt(r))) || (why || "respuesta") + ": " + txt(r).slice(0, 160);
const hasPrice = (cat, id, mk) => r => { const p = cheapTxt(cat, (mk || G)(id)); return !p || txt(r).includes(p) || `esperaba ${p}: ` + txt(r).slice(0, 160); };
[["che cuanto sale la 4060", hasPrice("placas-de-video", "rtx-4060")],
 ["a cuanto esta la rtx 4060 mas barata", hasPrice("placas-de-video", "rtx-4060")],
 ["la 5070 mas barata que haya", hasPrice("placas-de-video", "rtx-5070")],
 ["busco la rx 9060 xt de 16 gb mas barata", hasPrice("placas-de-video", "rx-9060xt-16")],
 ["rtx 4060 ti 8gb barata", hasPrice("placas-de-video", "rtx-4060ti")],
 ["el ryzen 7 9800x3d mas barato", hasPrice("procesadores", "r7-9800x3d", Cc)],
 ["ryzen 5 7600 mas barato", hasPrice("procesadores", "r5-7600", Cc)],
 ["i5 14400f mas barato", hasPrice("procesadores", "i5-14400f", Cc)],
 ["4060 o 7600, cual me conviene", has(/rtx 4060[\s\S]*rx 7600[\s\S]*(rinde mas|rinde [0-9]+ % mas|rinden practicamente lo mismo)/, "esperaba RTX 4060 y RX 7600 con su rendimiento")],
 ["que conviene mas, rtx 5060 o rx 9060 xt 8gb?", has(/rinde mas|rinden practicamente lo mismo/, "esperaba quién rinde más")],
 ["ryzen 5 7600 vs i5 14400f", has(/rinde mas|rinden practicamente lo mismo/, "esperaba quién rinde más")],
 ["me sirve una fuente de 550w para una rtx 4060?", has(/\b(300|550|650) ?w\b/, "esperaba la fuente recomendada")],
 ["que fuente le pongo a una 5070 ti", has(/750 ?w/, "esperaba 750 W")],
 ["cuantos nucleos tiene el ryzen 7 7800x3d", has(/\b8 nucleos/, "esperaba 8 núcleos")],
 ["el ryzen 5 5600 trae video integrado?", has(/^no\b/, "esperaba «no» (sin gráficos)")],
 ["el ryzen 5 8600g tiene graficos integrados", has(/^si\b/, "esperaba «sí»")],
 ["el 7600 va en una b550?", has(/^no\b.*am5/, "esperaba «no», AM5")],
 ["puedo usar un i5 14400f con una mother b760", has(/^si\b.*lga1700/, "esperaba «sí», LGA1700")],
 ["el ryzen 7 5700x anda en una a520", has(/^si\b.*am4/, "esperaba «sí», AM4")],
 ["cuanto consume la rtx 4070 super", has(/220 ?w/, "esperaba 220 W")],
 ["que socket es el core ultra 7 265k", has(/lga1851/, "esperaba LGA1851")],
 ["la rx 7600 cuanta memoria tiene", has(/\b8 gb/, "esperaba 8 GB")],
 ["que significa que un procesador sea kf", has(/overclock|graficos integrados/, "glosario K/F")],
 ["para que sirve el dlss", has(/dlss|fsr/)],
 ["que es mejor ssd nvme o sata", has(/nvme|sata/)],
 ["cuando actualizaron los precios", has(/actualizaron|hace/)],
 ["que tiendas tienen", has(/tiendas/)],
 ["quiero una pc para jugar con 1 palo", has(/presupuesto|\$1\.000\.000|para que|uso|juego/, "esperaba que entienda 1 millón")],
 ["armame una pc gamer con 800 lucas", has(/800\.000/, "esperaba que entienda 800 mil")],
 ["notebook para la facu", has(/presupuesto|cuanto/, "esperaba que pregunte el presupuesto")]].forEach(([q, f]) => add("forma de hablar", q, f));

// 9. «más barato» con características (RAM, SSD, monitores, fuentes): el primero tiene que cumplirlas y ser el más barato que las cumple
const specCheap = (cat, re, notRe) => PR.filter(g => g.category === cat && re.test(norm(g.name)) && !(notRe && notRe.test(norm(g.name))) && !USED.test(norm(g.name)))
  .map(g => ({ g, o: best(g) })).filter(x => x.o).sort((a, b) => price(a.o) - price(b.o))[0] || null;
[["memoria ram 16gb ddr5 mas barata", "memorias-ram", /\b16 ?gb\b.*ddr5|ddr5.*\b16 ?gb\b/, /2 ?x ?8|kit|notebook|sodimm|so-dimm/],
 ["ram ddr4 8gb mas barata", "memorias-ram", /\b8 ?gb\b.*ddr4|ddr4.*\b8 ?gb\b/, /notebook|sodimm|so-dimm|2 ?x/],
 ["ssd 1tb nvme mas barato", "almacenamiento", /(\b1 ?tb\b|1000 ?gb).*(nvme|m\.?2)|(nvme|m\.?2).*(\b1 ?tb\b|1000 ?gb)/, /extern|portatil|hdd|rigido/],
 ["monitor 27 pulgadas 165hz mas barato", "monitores", /\b27\b.*165 ?hz|165 ?hz.*\b27\b/, null],
 ["fuente 650w mas barata", "fuentes", /\b650 ?w\b/, null]].forEach(([q, cat, re, notRe]) => {
  const t = specCheap(cat, re, notRe); if (!t) return;
  add("más barato · con características", q, r => { const f = firstItem(txt(r)), nm = norm(f.split(" — ")[0]);
    if (!re.test(nm)) return "el primero no cumple lo pedido: " + f;
    const pf = +((f.match(/\$([\d.]+)/) || [, "0"])[1].replace(/\./g, ""));
    return pf <= price(t.o) || `hay uno más barato que cumple: ${t.g.name} a ${ARS(price(t.o))}; dijo «${f}»`; });
});

/* ---------- correr ---------- */
(async () => {
  const res = {};
  const fails = [];
  for (const c of cases) {
    let r = null, ok;
    try { A.state && (A.state.rec = null); r = await A.ask(c.q, c.ctx); ok = c.check(r); } catch (e) { ok = "error: " + e.message; }
    const g = res[c.grupo] = res[c.grupo] || [0, 0]; g[1]++;
    if (ok === true) g[0]++; else fails.push([c.grupo, c.q, ok]);
  }
  const tot = Object.values(res).reduce((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]);
  Object.entries(res).forEach(([k, [o, n]]) => console.log(`${k.padEnd(28)} ${String(o).padStart(4)}/${String(n).padEnd(4)} ${Math.round(o / n * 100)} %`));
  console.log(`${"TOTAL".padEnd(28)} ${String(tot[0]).padStart(4)}/${tot[1]}  ${(tot[0] / tot[1] * 100).toFixed(1)} %`);
  if (SHOW) fails.forEach(([g, q, w]) => console.log(`\n✖ [${g}] ${q}\n   ${w}`));
  if (tot[0] / tot[1] * 100 < MIN) process.exit(1);
})();
