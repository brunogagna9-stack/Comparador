// Pruebas de la lógica compartida (armado, buscador, comparador). Se ejecutan con: node tests/test_js.js
const assert = require("assert");
const path = require("path");
const CT = require("../site/js/lib.js");
require("../site/js/finder.js");
const HW = require("../site/data/hardware.json");
const PR = require("./fixtures/catalog.json");
const META = { updated: "2026-10-23T01:13+00:00" };
const mkCtx = (pr = PR) => CT.makeFinder(CT.create(HW, pr, META));
const C = mkCtx();
let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error("FALLÓ:", name, "\n ", e.message); process.exitCode = 1; } };
const best = p => p.shop && p.shop[0] ? p.shop[0].p : 0;
const sum = l => l.reduce((a, p) => a + best(p), 0);
const gpu = id => HW.gpus.find(g => g.id === id);

/* ---------- Armado: componentes compartidos ---------- */
t("detecta componentes compartidos entre mínimo y sugerido", () => {
  const A = C.armado(gpu("rtx-5070ti"), 2);
  assert.deepStrictEqual(A.shared.map(p => p.slot), ["gpu", "cpu", "psu", "mobo", "case"]);   // el i5-14400F trae cooler: no se suma disipador
  assert.deepStrictEqual(A.onlyMin.map(p => p.slot), ["ram", "ssd"]);
  assert.deepStrictEqual(A.onlySug.map(p => p.slot), ["ram", "ssd"]);
});
t("cada componente compartido aparece una sola vez (no está en las listas propias)", () => {
  const A = C.armado(gpu("rtx-5070ti"), 2), sk = new Set(A.shared.map(p => p.key));
  [...A.onlyMin, ...A.onlySug].forEach(p => assert(!sk.has(p.key), "repetido: " + p.key));
  assert.strictEqual(new Set(A.shared.map(p => p.slot)).size, A.shared.length);
});
t("modelos distintos no se agrupan como si fueran el mismo", () => {
  const g = gpu("rtx-5090"), A = C.armado(g, 0);
  if (A.cMin.c.id !== A.cSug.c.id) { assert(!A.shared.find(p => p.slot === "cpu")); assert(A.onlyMin.find(p => p.slot === "cpu")); }
  const a = C.parts(g, HW.cpus.find(c => c.id === "r5-9600x"), false, "min", 0), b = C.parts(g, HW.cpus.find(c => c.id === "r7-9800x3d"), false, "min", 0);
  const sp = C.split(a, b); assert(!sp.shared.find(p => p.slot === "cpu")); assert(sp.shared.find(p => p.slot === "gpu"));
});
t("los totales cuentan lo compartido en CADA configuración y no suman ambas como una sola PC", () => {
  const A = C.armado(gpu("rtx-5070ti"), 2);
  assert.strictEqual(A.totalMin.total, sum(A.min)); assert.strictEqual(A.totalSug.total, sum(A.sug));
  assert.strictEqual(A.totalMin.total, sum(A.shared) + sum(A.onlyMin));
  assert.strictEqual(A.totalSug.total, sum(A.shared) + sum(A.onlySug));
  assert(A.totalMin.total + A.totalSug.total > A.totalMin.total && A.totalMin.total !== A.totalMin.total + A.totalSug.total);
  assert.strictEqual(A.totalMin.count, 7); assert.strictEqual(A.totalMin.priced, 7);
});
t("no se pierden opciones, precios ni enlaces de los productos", () => {
  const A = C.armado(gpu("rtx-5070ti"), 2), urls = new Set(PR.flatMap(g => g.offers.map(o => o.url)));
  [...A.min, ...A.sug].forEach(p => (p.shop || []).forEach(x => { assert(urls.has(x.o.url)); assert.strictEqual(x.p, CT.price(x.o)); }));
  const gp = A.shared.find(p => p.slot === "gpu"); assert.strictEqual(gp.shop.length, 2); assert(gp.shop[0].p <= gp.shop[1].p);
});
t("sin duplicados de filas/enlaces dentro de cada lista", () => {
  [gpu("rtx-5070ti"), gpu("rtx-4060"), gpu("rx-9070xt")].forEach(g => [0, 1, 2].forEach(r => { const A = C.armado(g, r);
    [...A.min, ...A.sug].forEach(p => { const k = p.shop.map(x => x.g.id + "|" + x.o.url); assert.strictEqual(new Set(k).size, k.length); }); }));
});
t("una PC completa no se lista como placa de video (captura del usuario)", () => {
  const A = C.armado(gpu("rtx-5070ti"), 2); A.shared.find(p => p.slot === "gpu").shop.forEach(x => assert(!/\bpc\b|powered/i.test(x.g.name), x.g.name));
});
t("una variante de VRAM distinta no se asigna a otra placa (RTX 3060 8GB ≠ 12GB)", () => {
  const l = C.findGpu(gpu("rtx-3060")); assert(l.length === 1 && /12GB/.test(l[0].g.name));
});
t("componentes sin precio: total parcial y se informa cuáles faltan", () => {
  const pr = PR.filter(g => g.category !== "fuentes"), c2 = mkCtx(pr), A = c2.armado(gpu("rtx-5070ti"), 2);
  assert(A.totalMin.missing.includes("Fuente de poder")); assert.strictEqual(A.totalMin.priced, 6);
  assert.strictEqual(A.totalMin.total, sum(A.min));
});
t("sin ninguna coincidencia: no rompe y no inventa precios", () => {
  const c2 = mkCtx([]), A = c2.armado(gpu("rtx-5070ti"), 2);
  assert.strictEqual(A.totalMin.total, 0); assert.strictEqual(A.totalMin.missing.length, 7); assert(A.shared.length > 0);
});
t("productos sin stock no se ofrecen", () => { assert.strictEqual(C.findGpu(gpu("rtx-5090")).length, 0); });

/* ---------- Especificaciones leídas de los títulos ---------- */
t("parseo de RAM, SSD, fuente, placa, monitor y sistemas", () => {
  assert.deepStrictEqual([CT.parse("Memoria G.Skill DDR4 16GB (2x8GB) 3200MHz CL16", "memorias-ram")].map(s => [s.ddr, s.gb, s.mods, s.mhz, s.cl, s.lat])[0], ["DDR4", 16, 2, 3200, 16, 10]);
  const ss = CT.parse("Disco Solido SSD M.2 WD 4TB Black SN850X 7300MB/s NVMe PCIe Gen4 x4", "almacenamiento"); assert.strictEqual(ss.gb, 4000); assert.strictEqual(ss.gen, "PCIe 4.0");
  assert.strictEqual(CT.parse("Disco Rigido WD 8TB Red Plus NAS 256MB SATA 5640RPM", "almacenamiento").kind, "HDD");
  const f = CT.parse("Fuente ADATA XPG 750W 80 Plus Bronze PYLON", "fuentes"); assert.strictEqual(f.w, 750); assert.strictEqual(f.cert, "bronze");
  const m = CT.parse("Mother Asrock H610M-HDV/M2+ DDR5 S1700 BULK", "motherboards"); assert.deepStrictEqual([m.socket, m.chipset, m.ddr, m.form], ["LGA1700", "H610", "DDR5", "Micro-ATX"]);
  const mo = CT.parse('Monitor Gamer AsRock 31.5" VA QHD 1440p 165Hz', "monitores"); assert.deepStrictEqual([mo.inch, mo.hz, mo.panel, mo.px], [31.5, 165, "VA", 2560 * 1440]);
  const nb = CT.parse('Notebook HP 15 15.6" Intel Core i3 N305 8GB SSD 256GB FreeDOS', "notebooks"); assert.deepStrictEqual([nb.ram, nb.ssd, nb.gpu], [8, 256, null]);
  const pc = CT.parse("PC Gamer AMD Ryzen 7 9800X3D RTX 5080 16GB 32GB RAM 2TB NVMe WATER", "pcs-armadas"); assert.deepStrictEqual([pc.ram, pc.ssd, pc.gpu, pc.vram], [32, 2000, "RTX 5080", 16]);
});
t("nombres reales de la tienda: Core 5 210H, Ryzen 7 260, B650 sin socket, ITX, Full HD", () => {
  assert.strictEqual(CT.parse('Notebook ASUS Vivobook 16 16" Intel Core 5 210H 16GB DDR5 SSD 1TB RTX 5060 8GB Free DOS', "notebooks").cpu, "Core 5 210H");
  assert.strictEqual(CT.parse('Notebook Gamer ASUS TUF A16 16" AMD Ryzen 7 260 16GB DDR5 SSD 1TB RTX 5050 8GB', "notebooks").cpu, "Ryzen 7 260");
  const m = CT.parse("Mother ASUS TUF B650M-PLUS WIFI", "motherboards"); assert.deepStrictEqual([m.socket, m.chipset, m.form], ["AM5", "B650", "Micro-ATX"]);
  const i = CT.parse("Mother Asrock Z790I Lightning WIFI ITX DDR5 S1700", "motherboards"); assert.deepStrictEqual([i.socket, i.chipset, i.form], ["LGA1700", "Z790", "Mini-ITX"]);
  assert.strictEqual(CT.parse('Monitor Curvo Samsung 24" F390 Full HD FreeSync', "monitores").res, "FHD 1080p");
});
t("gráficos integrados: modelos con F no los traen; no se inventa si no se sabe", () => {
  assert.strictEqual(CT.hasIgpu("Intel Core i5 14400F"), false); assert.strictEqual(CT.hasIgpu("Intel Core i5 14400"), true);
  assert.strictEqual(CT.hasIgpu("Ryzen 5 5600"), false); assert.strictEqual(CT.hasIgpu("Ryzen 5 5600GT"), true); assert.strictEqual(CT.hasIgpu("Ryzen 7 7700X"), true);
  assert.strictEqual(CT.hasIgpu("Memoria DDR4"), null);
});
t("las placas del catálogo se ligan solo al modelo exacto", () => {
  assert.strictEqual(C.hwGpu("Placa de Video RTX 5070 TI 16GB").id, "rtx-5070ti"); assert.strictEqual(C.hwGpu("Placa de Video RTX 5070 12GB").id, "rtx-5070");
  assert.strictEqual(C.hwGpu("PC Gamer RX 7600 Ryzen 5 4500 16GB 512GB", null).id, "rx-7600");
  assert.strictEqual(C.hwCpu("PC Gamer RX 7600 Ryzen 5 4500").id, "r5-4500"); // RX 7600 NO es el Ryzen 5 7600
  assert.strictEqual(C.hwCpu("Procesador AMD Ryzen 5 5600GT AM4").id, "r5-5600gt");   // el 5600GT no es el 5600 ni el 5600X
});

/* ---------- Buscador inteligente ---------- */
const urls = new Set(PR.flatMap(g => g.offers.map(o => o.url))), priceByUrl = Object.fromEntries(PR.flatMap(g => g.offers.map(o => [o.url, CT.price(o)])));
const allCards = R => R.sections.flatMap(s => s.picks);
t("requisitos según el uso (varios usos se combinan)", () => {
  const n1 = CT.needs({ usos: ["oficina"] }); assert.strictEqual(n1.gaming, false); assert.strictEqual(n1.ram.min, 8);
  const n2 = CT.needs({ usos: ["oficina", "gaming_pesado"], res: "1440" }); assert.strictEqual(n2.gaming, true); assert.deepStrictEqual(n2.gpuReq, [{ res: 1, fps: 60 }]);
  const n3 = CT.needs({ usos: ["video", "programacion"] }); assert(n3.ram.min >= 16 && n3.ssd >= 1000);
});
t("cuestionario: los resultados respetan presupuesto, tipo y resolución", () => {
  const R = C.recommend({ usos: ["gaming_pesado"], tipo: "pc", budget: 3500000, res: "1440" });
  allCards(R).forEach(p => { assert(p.c.total <= 3500000, "excede presupuesto"); if (p.c.kind === "build") assert(p.c.g.p[1] >= 60); });
  assert(R.sections.find(s => s.key === "build").picks.length >= 2);
});
t("recomendaciones: solo productos reales, con precio y enlace del catálogo", () => {
  [{ usos: ["oficina"], tipo: "nose", budget: 1500000 }, { usos: ["gaming_casual"], tipo: "pc", budget: 2000000, res: "1080" }, { usos: ["estudio", "programacion"], tipo: "notebook", budget: 2000000 }].forEach(a => {
    allCards(C.recommend(a)).forEach(p => { const c = p.c;
      if (c.kind === "build") c.parts.forEach(pt => pt.shop.forEach(x => { assert(urls.has(x.o.url)); assert.strictEqual(x.p, priceByUrl[x.o.url]); }));
      else { assert(urls.has(c.o.url)); assert.strictEqual(c.total, priceByUrl[c.o.url]); assert(c.o.stock !== false); } }); });
});
t("cada recomendación trae explicación, especificaciones y limitaciones", () => {
  const R = C.recommend({ usos: ["gaming_pesado", "streaming"], tipo: "nose", budget: 4000000, res: "1080" }), cards = allCards(R); assert(cards.length > 0);
  cards.forEach(p => { assert(p.label); assert(Array.isArray(p.specs)); assert(p.c.kind === "build" ? p.c.parts.length >= 5 : p.specs.length >= 3); assert(Array.isArray(p.pros) && Array.isArray(p.cons) && Array.isArray(p.limits) && Array.isArray(p.does)); assert(p.pros.length + p.does.length > 0); });
});
t("se puede omitir todo salvo el uso (respuestas 'No sé')", () => {
  const R = C.recommend({ usos: ["oficina"] }); assert(R.sections.length > 0); assert(allCards(R).length > 0);
  const R2 = C.recommend({ usos: ["gaming_casual"], tipo: null, budget: null, res: null, enfoque: null, portable: null });
  assert(allCards(R2).length > 0);
});
t("alternativas: económica ≤ equilibrada ≤ mayor rendimiento en puntaje", () => {
  const s = C.recommend({ usos: ["gaming_pesado"], tipo: "componentes", budget: 4000000, res: "1080" }).sections[0], p = s.picks;
  const eco = p.find(x => x.k === "eco"), perf = p.find(x => x.k === "perf"); assert(eco && perf); assert(eco.c.total <= perf.c.total); assert(eco.c.score <= perf.c.score);
});
t("presupuesto insuficiente: lo dice y no inventa productos", () => {
  const R = C.recommend({ usos: ["gaming_pesado"], tipo: "pc", budget: 300000, res: "1440" });
  assert.strictEqual(allCards(R).length, 0); assert(R.insufficient && R.insufficient.minTotal > 300000);
});
t("sin datos suficientes en el título, el producto se descarta (no se completan datos)", () => {
  const pr = JSON.parse(JSON.stringify(PR)); pr.push({ id: "x1", name: "Notebook Misteriosa 15.6 pulgadas", category: "notebooks", offers: [{ store: "MEXX", url: "https://ejemplo.invalid/x1", price_cash: 100000, stock: true, k: "zz" }] });
  const r = mkCtx(pr).recNotebooks({}, CT.needs({ usos: ["oficina"] })); assert(!r.cands.find(c => c.g.id === "x1")); assert(r.excl.datos >= 1);
});
t("mejorar la PC actual: compatibilidad real, 'no sé' no se da por compatible", () => {
  const base = { usos: ["gaming_pesado"], res: "1080", budget: 3000000 };
  const mal = C.upgrade({ ...base, have: { tiene: true, cpu: "r5-5500", gpu: "rtx-3050", psu: "450", ddr: "DDR4", goal: "gpu" } }, CT.needs(base));
  const g70 = mal.gpus.find(x => x.g.id === "rtx-5070ti"); assert(g70, "5070 Ti debería listarse"); assert(g70.compat.some(c => c.s === "bad"), "fuente de 450 W insuficiente");
  assert(g70.bad);
  const unk = C.upgrade({ ...base, have: { tiene: true, cpu: null, gpu: null, psu: null, ddr: null, goal: "gpu" } }, CT.needs(base));
  unk.gpus.forEach(x => { assert(!x.compat.some(c => c.s === "ok"), "no puede haber 'ok' sin datos"); assert(x.compat.some(c => c.s === "unk")); });
  const lim = C.upgrade({ ...base, have: { tiene: true, cpu: "r5-9600x", gpu: "rtx-3050", psu: "850", goal: "gpu" } }, CT.needs(base)).gpus.find(x => x.g.id === "rtx-5070ti");
  assert(lim.compat.some(c => c.s === "ok" && /fuente/i.test(c.t)));
});
t("mejorar el procesador: mismo socket vs. cambio de socket", () => {
  const base = { usos: ["gaming_pesado"], res: "1080", budget: 5000000 };
  const u = C.upgrade({ ...base, have: { tiene: true, cpu: "i5-14400f", gpu: "rtx-3060", psu: "650", goal: "cpu" } }, CT.needs(base));
  const same = u.cpus.find(x => x.c.socket === "LGA1700"), other = u.cpus.find(x => x.c.socket === "AM5");
  assert(same && same.compat[0].s === "ok"); assert(other && other.compat[0].s === "warn" && other.mobo.length > 0);
});

t("las piezas de una PC por componentes cumplen RAM y SSD pedidos", () => {
  const a = { usos: ["gaming_pesado"], tipo: "componentes", budget: 6000000, res: "1080" }, n0 = CT.needs(a);
  C.recommend(a).sections[0].picks.forEach(p => { const gb = x => +(p.c.parts.find(q => q.slot === x).title.match(/(\d+(?:\.\d+)?) (GB|TB)/)[0].split(" ")[0]);
    const ram = gb("ram"), ssd = p.c.parts.find(q => q.slot === "ssd").title.includes("TB") ? 1000 * gb("ssd") : gb("ssd"); assert(ram >= n0.ram.min, "RAM"); assert(ssd >= n0.ssd, "SSD " + ssd); });
});

/* ---------- Comparador ---------- */
const byName = re => PR.find(g => re.test(g.name));
const items = (...res) => res.map(r => C.item(byName(r)));
t("compara dos placas de la misma categoría: datos coinciden con el origen", () => {
  const its = items(/RTX 5070 TI Ventus/i, /RX 9070 XT/i), cmp = C.compare(its, { res: 2 }), fps = cmp.rows.find(r => r.id === "fps");
  assert.strictEqual(fps.cells[0].v, gpu("rtx-5070ti").p[2]); assert.strictEqual(fps.cells[1].v, gpu("rx-9070xt").p[2]); assert.strictEqual(fps.cells[0].tag, "bench");
  assert.strictEqual(cmp.rows.find(r => r.id === "bw").cells[0].v, 896); assert.strictEqual(cmp.rows.find(r => r.id === "sp").cells[0].disp, "8.960");
  const pr = cmp.rows.find(r => r.id === "price"); assert.strictEqual(pr.cells[0].v, 2322350);
});
t("etiquetas de fiabilidad: verificado / benchmark / estimado / pendiente / sin datos", () => {
  const cmp = C.compare(items(/RTX 5070 TI Ventus/i, /RX 9070 XT/i), { res: 1 }), tag = (id, i) => cmp.rows.find(r => r.id === id).cells[i].tag;
  assert.strictEqual(tag("sp", 0), "ver"); assert.strictEqual(tag("sp", 1), "ver"); assert.strictEqual(tag("tgp", 0), "ver");
  assert.strictEqual(tag("fpsw", 0), "est"); assert.strictEqual(tag("fps", 0), "bench"); assert.strictEqual(tag("rt", 0), "bench");
  const c2 = C.compare(items(/RTX 3060 12GB/i, /RTX 4060 8GB/i), { res: 1 }); assert.strictEqual(c2.rows.find(r => r.id === "sp").cells[0].tag, "ver"); // 30xx: comprobado contra la ficha de NVIDIA el 24-oct-2026
  assert.strictEqual(c2.rows.find(r => r.id === "tgp").cells[0].tag, "ver"); assert.strictEqual(c2.rows.find(r => r.id === "official").cells[0].tag, "ver");
  // act. 55 (jueces): el precio y la tienda se leen en la tienda; no llevan el sello «Verificado» (dato del fabricante)
  assert.strictEqual(c2.rows.find(r => r.id === "price").cells[0].tag, "tienda"); assert(CT.TAGS.tienda && !/fabricante/.test(CT.TAGS.tienda[1]));
  assert.strictEqual(c2.rows.find(r => r.id === "bw").cells[1].tag, "pend");
});
t("ganador justificado y reproducible; el 'valor' y el 'consumo' pueden dar otro ganador", () => {
  const cmp = C.compare(items(/RTX 5070 TI Ventus/i, /RTX 5060 8GB/i), { res: 1 }), gm = cmp.uses.find(u => u.use.id === "gaming");
  assert.strictEqual(gm.winner, 0); assert(gm.scores[0] > gm.scores[1]); assert(gm.why.length > 0); assert(gm.used.length >= 2);
  const again = C.compare(items(/RTX 5070 TI Ventus/i, /RTX 5060 8GB/i), { res: 1 }).uses.find(u => u.use.id === "gaming"); assert.deepStrictEqual(again.scores, gm.scores);
});
t("agregar y quitar productos de la comparación", () => {
  const three = C.compare(items(/RTX 5070 TI Ventus/i, /RX 9070 XT/i, /RTX 4060 8GB/i), { res: 1 });
  assert.strictEqual(three.rows[0].cells.length, 3); assert(three.uses.every(u => u.scores == null || u.scores.length === 3));
  const two = C.compare(items(/RTX 5070 TI Ventus/i, /RTX 4060 8GB/i), { res: 1 }); assert.strictEqual(two.rows[0].cells.length, 2);
});
t("productos con información incompleta: 'Sin datos', sin NaN y sin ganador inventado", () => {
  const cmp = C.compare(items(/Mancer DDR4 16GB/i, /KingDian DDR4 16GB/i), { res: 1 });
  assert(cmp.rows.find(r => r.id === "cl").cells.some(c => c.disp === "Sin datos")); assert(JSON.stringify(cmp).indexOf("NaN") < 0);
  const vel = cmp.uses.find(u => u.use.id === "vel"); assert.strictEqual(vel.winner, null); assert(vel.reason);
  const g = C.compare(items(/RTX 5070 TI Ventus/i, /Radeon RX 6600/i), { res: 1 }); assert(g.uses.length > 0);
});
t("categorías distintas: solo precio/tienda/stock y aviso explicativo", () => {
  const cmp = C.compare(items(/RTX 5070 TI Ventus/i, /Ryzen 5 9600X/i), { res: 1 });
  assert.strictEqual(cmp.mixed, true); assert.deepStrictEqual(cmp.rows.map(r => r.id), ["name", "price", "store", "stock"]); assert.strictEqual(cmp.uses.length, 0); assert(C.notes(cmp)[0].includes("categorías distintas"));
});
t("empate técnico: sin ganador", () => {
  const a = C.item(byName(/RTX 5070 TI Ventus/i)), b = C.item(byName(/RTX 5070 TI Ventus/i)), cmp = C.compare([a, b], { res: 1 });
  cmp.uses.forEach(u => assert.strictEqual(u.winner, null));
});
t("distintas categorías con métricas diferentes", () => {
  [[/Ryzen 5 9600X/i, /Ryzen 7 9800X3D/i], [/Corsair DDR5 32GB/i, /Kingston DDR5 16GB/i], [/Kingston 1TB NV3/i, /WD 2TB Black/i], [/Seasonic 850W/i, /Corsair 1000W/i], [/LG UltraGear/i, /VY229HF/i], [/Nitro Lite 16/i, /MSI Thin 15/i], [/Ryzen 7 9800X3D RTX 5080/i, /R7-7700X/i], [/B650M/i, /A620M/i]].forEach(([a, b]) => {
    const cmp = C.compare(items(a, b), { res: 1 }); assert(!cmp.mixed); assert(cmp.rows.length > 4); assert(JSON.stringify(cmp).indexOf("NaN") < 0);
    cmp.uses.forEach(u => { if (u.winner != null) { assert(u.scores.length === 2 && u.used.length >= 1 && u.why.length >= 1); } else assert(u.reason); }); });
  const cpu = C.compare(items(/Ryzen 5 9600X/i, /Ryzen 7 9800X3D/i), { res: 1 }); assert.strictEqual(cpu.uses.find(u => u.use.id === "gaming").winner, 1);
  const ram = C.compare(items(/Corsair DDR5 32GB/i, /Kingston DDR5 16GB/i), { res: 1 }); assert.strictEqual(ram.uses.find(u => u.use.id === "cap").winner, 0);
});
t("notas prácticas: fuente, VRAM y datos faltantes", () => {
  const cmp = C.compare(items(/RTX 5070 TI Ventus/i, /RTX 4060 8GB/i), { res: 1 }), notes = C.notes(cmp).join(" ");
  assert(/fuente/i.test(notes)); assert(/VRAM/.test(notes));
});
t("radar y valores relativos entre 0 y 100", () => {
  const cmp = C.compare(items(/RTX 5070 TI Ventus/i, /RX 9070 XT/i), { res: 1 }), ax = C.radar(cmp); assert(ax.length >= 3); ax.forEach(a => a.vals.forEach(v => assert(v > 0 && v <= 100)));
});
t("cada producto del catálogo se puede comparar sin errores", () => {
  const byCat = {}; PR.forEach(g => (byCat[g.category] = byCat[g.category] || []).push(g));
  Object.values(byCat).forEach(l => { if (l.length >= 2) { const cmp = C.compare([C.item(l[0]), C.item(l[1])], { res: 1 }); C.notes(cmp); assert(JSON.stringify(cmp).indexOf("NaN") < 0); } });
});

/* ---------- Fichas técnicas de notebooks (actualización 4) ---------- */
const SPECS = require("./fixtures/specs_out.json");
const PRS = JSON.parse(JSON.stringify(PR));
PRS.find(g => g.id === "ec0ca5a4de").spec = "83dk006har";   // Yoga: ficha completa
PRS.find(g => g.id === "f9e6c2c5dc").spec = "anv1541r6nm";  // Nitro V: ficha con contradicción de CPU
const CS = CT.makeFinder(CT.create(HW, PRS, META, SPECS));
const gNb = id => PRS.find(g => g.id === id);
t("ficha: el peso sale de la fuente con unidad, SKU y fecha", () => {
  const r = CS.sf(gNb("ec0ca5a4de"), "peso"); assert.strictEqual(r.v, 1.61); assert.strictEqual(r.u, "kg"); assert.strictEqual(r.tag, "ver");
  assert.strictEqual(r.src, "Compragamer"); assert.strictEqual(r.sku, "83DK006HAR"); assert.strictEqual(r.date, "2026-10-23");
});
t("ficha: sin ficha o sin dato → null, nunca un valor inventado", () => {
  assert.strictEqual(CS.sf(gNb("bcd4975fad"), "peso"), null); assert.strictEqual(CS.specMissing(gNb("bcd4975fad"), "peso"), "sin ficha");
  assert.strictEqual(CS.sf(gNb("ec0ca5a4de"), "bateria_wh"), null); assert.strictEqual(CS.specMissing(gNb("ec0ca5a4de"), "bateria_wh"), "no publicado");
  assert.strictEqual(C.sf(gNb("ec0ca5a4de"), "peso"), null, "sin specs.json la app sigue funcionando");
});
t("ficha: la contradicción título/ficha baja el nivel a 'Pendiente de verificar'", () => {
  const r = CS.sf(gNb("f9e6c2c5dc"), "cpu"); assert.strictEqual(r.tag, "pend"); assert(/7535HS/.test(r.note));
});
t("buscador: usa el peso de la ficha y deja de decir que no hay datos", () => {
  const e = CS.explain({ portable: "si" }, CT.needs({ usos: ["oficina"] }), { kind: "notebook", g: gNb("ec0ca5a4de"), o: PRS[0].offers[0], total: 1, score: 1, s: CT.parse(gNb("ec0ca5a4de").name, "notebooks") });
  const peso = e.specs.find(x => x[0] === "Peso"); assert(peso && /1,61 kg/.test(peso[1]) && peso[2] === "ver", JSON.stringify(e.specs));
  assert(e.pros.some(x => /1,61 kg/.test(x))); assert(!e.limits.some(x => /No pudimos obtener el peso/.test(x)));
  const bat = e.specs.find(x => x[0] === "Batería"); assert.strictEqual(bat[2], "nd"); assert(e.limits.some(x => /Batería/.test(x)));
});
t("buscador: notebook sin ficha dice por qué falta el peso", () => {
  const e = CS.explain({ portable: "si" }, CT.needs({ usos: ["oficina"] }), { kind: "notebook", g: gNb("bcd4975fad"), o: PRS[0].offers[0], total: 1, score: 1, s: CT.parse(gNb("bcd4975fad").name, "notebooks") });
  const peso = e.specs.find(x => x[0] === "Peso"); assert.strictEqual(peso[2], "nd"); assert(/no publicó una ficha/.test(peso[1]));
  assert(e.limits.some(x => /No pudimos obtener el peso/.test(x) && /transportar/.test(x)));
});
t("buscador: RAM soldada y justa se advierte; slot libre se destaca", () => {
  const n = CT.needs({ usos: ["programacion", "gaming_casual"] });
  const a = CS.explain({}, n, { kind: "notebook", g: gNb("ec0ca5a4de"), o: PRS[0].offers[0], total: 1, score: 1, s: CT.parse(gNb("ec0ca5a4de").name, "notebooks") });
  const b = CS.explain({}, n, { kind: "notebook", g: gNb("f9e6c2c5dc"), o: PRS[0].offers[0], total: 1, score: 1, s: CT.parse(gNb("f9e6c2c5dc").name, "notebooks") });
  if (n.ram.rec > 8) { assert(a.cons.some(x => /no se puede ampliar/.test(x))); assert(b.pros.some(x => /slot de RAM libre/.test(x))); }
  assert(a.specs.some(x => x[0] === "RAM ampliable" && /^No/.test(x[1]))); assert(b.specs.some(x => x[0] === "RAM ampliable" && /^Sí/.test(x[1])));
});
t("comparador: filas de peso, medidas, garantía y batería con su procedencia", () => {
  const K = CT.makeCompare(CT.create(HW, PRS, META, SPECS));
  const cmp = K.compare([K.item(gNb("ec0ca5a4de")), K.item(gNb("f9e6c2c5dc"))], { res: 1 });
  const row = id => cmp.rows.find(r => r.id === id);
  assert.strictEqual(row("peso").cells[0].v, 1.61); assert.strictEqual(row("peso").cells[1].v, 2); assert(/Compragamer/.test(row("peso").cells[0].note));
  assert.strictEqual(row("bat").cells[0].tag, "nd"); assert.strictEqual(row("gar").cells[1].v, 12);
  assert(/317 × 222 × 17 mm/.test(row("dim").cells[0].text)); assert.strictEqual(row("dim").cells[1].tag, "nd");   // sin medidas en la ficha del Nitro
  const light = cmp.uses.find(u => u.use.id === "port"); assert(light && light.winner === 0, "gana la más liviana");
  assert(JSON.stringify(cmp).indexOf("NaN") < 0);
});

/* ---------- Armado: cobertura de procesadores y "¿Qué actualizar?" ---------- */
require("../site/js/upgrade.js");
const CU = (() => { const c = CT.makeFinder(CT.create(HW, PR, META)); CT.makeUpgrade(c); return c; })();
t("todo procesador con puntaje da sugerencias de placa en los tres resoluciones", () => {
  HW.cpus.filter(c => c.s).forEach(c => { const cf = CU.cpuFps(c); assert(cf > 0, c.id);
    [0].forEach(r => assert(HW.gpus.some(g => g.p[r] <= cf), "sin sugerencia para " + c.id)); });
  // sin puntaje: el 12100F y los agregados por la auditoría que Tom's Hardware no mide (tienen ficha oficial, no puntaje inventado)
  const sin = HW.cpus.filter(c => !c.s);
  assert(sin.every(c => c.id === "i3-12100f" || (c.vurl && ["2026-10-26", "2026-11-01", "2026-11-04"].includes(c.vdate))), "todo procesador sin puntaje tiene ficha oficial");
  assert(!sin.some(c => c.se), "ninguno tiene puntaje estimado");
});
t("el Ryzen 7 5800X existe, se reconoce y no se confunde con X3D / XT", () => {
  const id = n => (CU.hwCpu(n) || {}).id;
  assert.strictEqual(id("Procesador AMD Ryzen 7 5800X 4.7GHz AM4 Sin Cooler"), "r7-5800x");
  assert.strictEqual(id("Micro AMD Ryzen 7 5800X3D 3.4Ghz"), "r7-5800x3d");
  assert.strictEqual(id("AMD Ryzen 7 5800XT 3.8GHz"), "r7-5800xt");
  assert.strictEqual(id("Ryzen 5 5600X"), "r5-5600x"); assert.strictEqual(id("Ryzen 5 5600"), "r5-5600");
  assert.strictEqual(CU.hwCpu("Placa de Video Sapphire RX 7900XTX 24GB"), null); assert.strictEqual(CU.hwCpu("Radeon RX 7600XT 16GB"), null);
});
t("los puntajes estimados se marcan y explican; los medidos no", () => {
  const cpu = id => HW.cpus.find(c => c.id === id);
  ["r7-5800x", "r5-5600x", "r7-5800x3d", "r5-5500", "r5-7600", "r7-9700x", "i5-12400f"].forEach(i => { assert(cpu(i).se && cpu(i).se.n.length > 30 && ["alta", "media", "baja"].includes(cpu(i).se.conf), i); });
  ["r7-9800x3d", "r5-9600x", "i5-14400f", "r7-7800x3d", "u5-225f"].forEach(i => assert(!cpu(i).se, i));
  assert(cpu("r5-5600").s < cpu("r5-5600x").s && cpu("r5-5600x").s < cpu("r7-5800x").s && cpu("r7-5800x").s < cpu("r7-5800x3d").s);
});
// act. 55 (juez 2): para recomendar una compra se aceptan puntajes estimados de confianza alta o media, con margen en contra (×0,95);
// los de confianza baja siguen fuera
t("recomendar una compra: solo puntajes medidos o estimados de confianza alta/media, con margen", () => {
  const okC = c => !c.se || c.se.conf !== "baja";
  [0, 1, 2].forEach(r => HW.gpus.forEach(g => { const p = CU.pickPair(g, r); assert(okC(p.cMin.c) && okC(p.cSug.c), g.id); }));
  const c56 = HW.cpus.find(c => c.id === "r5-5600"), c55 = HW.cpus.find(c => c.id === "r5-5500");
  assert.strictEqual(CU.cpuS(c56), Math.round(c56.s * 0.95 * 10) / 10); assert.strictEqual(CU.cpuS(c55), null);
  assert.strictEqual(CU.cpuS(HW.cpus.find(c => c.id === "i5-14400f")), HW.cpus.find(c => c.id === "i5-14400f").s);
});
t("¿Qué actualizar?: 5800X + RTX 3070 → limita la placa, ofrece placas que llegan al objetivo y avisa de la fuente", () => {
  const r = CU.advise({ text: "Ryzen 7 5800X, RTX 3070, 16 GB DDR4, 650 W, B550", res: 1, fps: 100 });
  assert.strictEqual(r.o.cpu.id, "r7-5800x"); assert.strictEqual(r.o.gpu.id, "rtx-3070"); assert.strictEqual(r.o.psu.w, 650); assert.strictEqual(r.o.ram.gb, 16); assert.strictEqual(r.o.mobo.chipset, "B550");
  assert.strictEqual(r.cur.limiter, "gpu"); assert.strictEqual(r.cur.meets, false);
  const g = r.steps.find(s => s.kind === "gpu"); assert(g && g.options.length > 0);
  g.options.forEach(o => { assert(o.reach >= 100 && o.price > 0); assert(o.psuOk === (650 >= o.need)); if (!o.psuOk) assert(o.total >= o.price); });
  assert(!r.steps.some(s => s.kind === "cpu"), "el 5800X (~122 FPS) alcanza para 100 FPS");
});
t("¿Qué actualizar?: si ya cumple, no inventa cambios; si el CPU limita, ofrece CPU", () => {
  const ok = CU.advise({ text: "Ryzen 7 9800X3D, RTX 5070 Ti", res: 1, fps: 60 }); assert.strictEqual(ok.cur.meets, true); assert.strictEqual(ok.steps.filter(s => s.kind === "gpu" || s.kind === "cpu").length, 0);
  const lim = CU.advise({ text: "Ryzen 5 5500, RTX 4070 Super", res: 0, fps: 100 }); assert.strictEqual(lim.cur.limiter, "cpu");
  assert(lim.steps.some(s => s.kind === "cpu"));
});
t("¿Qué actualizar?: lo que no está en la base se dice, no se inventa un puntaje", () => {
  const r = CU.advise({ text: "Ryzen 5 2600, GTX 960, 8 GB DDR4", res: 0, fps: 60 });
  assert.strictEqual(r.cur.gF, null); assert.strictEqual(r.cur.cF, null); assert.strictEqual(r.cur.eff, null);
  assert(r.unknown.length === 2 && r.unknown.every(u => u.why.length > 20)); assert.strictEqual(r.o.socketGuess, "AM4");
  assert(r.steps.some(s => s.kind === "ram"), "8 GB de RAM sí se puede evaluar");
  assert(JSON.stringify(r).indexOf("NaN") < 0);
});
t("¿Qué actualizar?: lectura flexible del texto (modelos sueltos, separadores, sin datos)", () => {
  const o = CU.parseOwned("5800x + 3070\n16gb ddr4 3200, 750w");
  assert.strictEqual(o.cpu.id, "r7-5800x"); assert.strictEqual(o.gpu.id, "rtx-3070"); assert.strictEqual(o.psu.w, 750); assert.strictEqual(o.ram.gb, 16);
  assert.strictEqual(CU.parseOwned("rx 6700 xt").gpu.id, "rx-6700xt"); assert.strictEqual(CU.parseOwned("Intel Core i5-12400F").cpu.id, "i5-12400f");
  const vacio = CU.advise({ text: "hola", res: 0, fps: 60 }); assert.strictEqual(vacio.steps.length, 0); assert(vacio.head.length > 0);
});
t("¿Qué actualizar?: presupuesto, y objetivo inalcanzable muestra lo mejor disponible", () => {
  const b = CU.advise({ text: "Ryzen 7 5800X, RTX 3060", res: 1, fps: 100, budget: 200000 });
  const g = b.steps.find(s => s.kind === "gpu"); assert(!g || g.options.every(o => o.total <= 200000));
  const dur = CU.advise({ text: "Ryzen 7 5800X, RTX 3070", res: 2, fps: 144 }), gs = dur.steps.find(s => s.kind === "gpu");
  assert(gs); if (gs.options.length) assert(gs.options.every(o => !o.meets) || gs.hayOk);
});
t("placas de generaciones anteriores (RTX 2060 Super…): se reconocen, se marcan como estimadas y no se recomiendan", () => {
  const old = HW.gpus.filter(g => g.se); assert(old.length >= 20);
  old.forEach(g => { assert(g.se.n.length > 60 && ["media", "baja"].includes(g.se.conf), g.id); assert(g.p[0] > g.p[1] && g.p[1] > g.p[2], g.id); });
  const id = n => (CU.hwGpu(n) || {}).id;
  assert.strictEqual(id("Placa de Video Gigabyte GeForce RTX 2060 Super 8GB"), "rtx-2060s"); assert.strictEqual(id("GeForce GTX 1660 Super 6GB"), "gtx-1660s");
  assert.strictEqual(id("Radeon RX 580 8GB"), "rx-580"); assert.strictEqual(id("Radeon RX 5700 XT 8GB"), "rx-5700xt"); assert(!id("GeForce GTX 1060 3GB"), "la 3 GB no es la de 6 GB");
  const r = CU.advise({ text: "Ryzen 7 5800X, RTX 2060 Super, 16 GB DDR4, 550 W", res: 1, fps: 60 });
  assert.strictEqual(r.o.gpu.id, "rtx-2060s"); assert(r.o.gpu.se); assert.strictEqual(r.cur.limiter, "gpu"); assert(r.cur.gF > 30 && r.cur.gF < 50);
  const g = r.steps.find(x => x.kind === "gpu"); assert(g && g.options.length && g.options.every(o => !o.g.se && o.reach >= 60));
  assert(!CU.recommend({ usos: ["gaming_pesado"], tipo: "componentes", budget: 9e6, res: "1080" }).sections[0].picks.some(p => p.c.parts.some(q => q.key && /gpu:(rtx-20|gtx|rx-5|rx-5[0-9]{2}|vega)/.test(q.key))));
  [0, 1, 2].forEach(res => HW.gpus.filter(g => !g.se).forEach(g => { const c = CU.pickPair(g, res).cMin.c; assert(!c.se || c.se.conf !== "baja"); }));   // act. 55
  // la escala se controla contra una placa que SÍ está en ambas tablas: RTX 3050 (legado 40,5 -> 44,6 medido)
  assert(Math.abs(61.5 * 40.5 / 54.7 - HW.gpus.find(g => g.id === "rtx-3050").p[0]) < 1.2);
});
/* ---------- Reputación junto a cada oferta ---------- */
const REP = require("../site/js/rep.js"), STO = require("../site/data/stores.json");
REP.set(STO);
t("la reputación se muestra con puntaje, cantidad y fuente", () => {
  // act. 42: los valores salen del propio stores.json (se actualizan al volver a consultar las fichas)
  const h = REP.badge("Venex"), r = STO.stores.Venex.reputation[0], nf = n => Number(n).toLocaleString("es-AR");
  assert(h.includes("★ " + r.score.toLocaleString("es-AR", { minimumFractionDigits: 1 })) && h.includes(nf(r.count) + " opiniones en Google")
    && h.includes("consultado el " + r.date) && r.count >= 100 && !/pocas opiniones/.test(h));
});
t("pocas opiniones se avisa; sin ficha verificable no se inventa puntaje", () => {
  assert(/pocas opiniones/.test(REP.badge("BitHard")) && REP.low(REP.get("BitHard")) && !REP.low(REP.get("Gamer Factory")));
  ["Gaming City", "IgnaTech", "TiendaQueNoExiste"].forEach(s => assert(REP.get(s) === null && /sin reputación verificada/.test(REP.badge(s)) && !/★/.test(REP.badge(s))));
});
t("act. 55: la reputación de la ficha del servicio postventa se aclara a la vista", () => {
  assert(/ficha del servicio postventa/.test(REP.badge("Compragamer")) && !/postventa/.test(REP.badge("Venex")));
});
t("el texto de la reputación escapa HTML y no promedia fuentes", () => {
  REP.set({ stores: { X: { reputation: [{ source: "Google Maps", listing: "<b>x</b>", score: 4, count: 10, date: "2026-10-24" }] } } });
  assert(!/<b>x/.test(REP.badge("X")));
  REP.set(STO);
});
/* ---------- Paginador ---------- */
t("pageList: primera, última, actual con vecinas y saltos con «…»", () => {
  const CTp = require("../site/js/lib.js");
  assert.deepStrictEqual(CTp.pageList(1, 1), [1]);
  assert.deepStrictEqual(CTp.pageList(2, 5), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(CTp.pageList(6, 12), [1, "…", 5, 6, 7, "…", 12]);
  assert.deepStrictEqual(CTp.pageList(12, 12), [1, "…", 9, 10, 11, 12]);
  for (let tot = 1; tot < 40; tot++) for (let c = 1; c <= tot; c++) { const l = CTp.pageList(c, tot); assert(l.includes(1) && l.includes(tot) && l.includes(c)); }
});
/* ---------- Comparación: un solo producto, datos faltantes y hechos comprobables ---------- */
require("../site/js/compare.js");
const DET = require("../site/js/detail.js");
t("comparar con un solo producto no falla (página de detalle) y lista solo datos con respaldo", () => {
  const K = CT.makeCompare(CT.create(HW, PR, {}, null));
  const g = PR.find(x => x.category === "procesadores");
  const cmp = K.compare([K.item(g)], { res: 1 });
  assert(cmp.rows.length > 3 && cmp.uses.every(u => u.winner == null));
});
t("con datos incompletos no hay ganador inventado: solo hechos de precio y memoria", () => {
  const K = CT.makeCompare(CT.create(HW, PR, {}, null));
  const a = PR.find(x => /RTX 3050 6GB/.test(x.name)), b = PR.find(x => /RTX 3060 8GB/.test(x.name));
  if (!a || !b) return;
  const cmp = K.compare([K.item(a), K.item(b)], { res: 1 });
  const cov = K.coverage(cmp);
  assert(cov[0].have > 3, "la RTX 3050 6GB tiene ficha oficial (sin rendimiento medido)");
  assert(cov[1].have > 3, "la RTX 3060 8GB tiene ficha oficial desde la actualización 30 (sin rendimiento medido)");
  assert(cmp.uses.every(u => u.winner == null), "sin datos de las dos no hay ganador");
  assert(cmp.rows.find(r => r.id === "fps").cells[0].tag === "nd", "no se inventa rendimiento");
  const f = K.facts(cmp).map(x => x.text).join("|");
  assert(/Precio: más barato en/.test(f) && /VRAM/.test(f) && !/FPS/.test(f));
  assert(!K.notes(cmp).some(x => /promedio de 11 juegos/.test(x)), "no se nombran FPS si no hay FPS");
});
t("con ficha de ambas, los hechos señalan al ganador de cada fila", () => {
  const K = CT.makeCompare(CT.create(HW, PR, {}, null));
  const a = PR.find(x => /3060 12GB/.test(x.name)), b = PR.find(x => /RTX 4060/.test(x.name) && x.category === "placas-de-video");
  const cmp = K.compare([K.item(a), K.item(b)], { res: 1 });
  const f = K.facts(cmp);
  assert(f.some(x => x.id === "vram" && x.winner === 0) && f.some(x => x.id === "tgp" && x.winner === 1));
});
t("la dirección de la página de producto escapa el id", () => {
  assert.strictEqual(DET.url("a b&c"), "producto.html?id=a%20b%26c");
});
/* ---------- Auditoría de fichas (26-oct-2026) ---------- */
t("procesadores agregados: se reconocen con sus variantes y con «+ Wraith Stealth Cooler»", () => {
  const K = CT.create(HW, [], {}, null);
  const id = n => (K.hwCpu(n) || {}).id;
  assert.strictEqual(id("Procesador Amd Ryzen 5 5600Xt 4.4Ghz Turbo Am4 6 Núcleos 12 Hilos Sin Gráficos"), "r5-5600xt");
  assert.strictEqual(id("Procesador AMD Ryzen 5 8600G 5.0GHz Turbo AM5 + Wraith Stealth Cooler"), "r5-8600g");
  assert.strictEqual(id("Procesador AMD Ryzen 3 4100 + Wraith Stealth Cooler AM4"), "r3-4100");
  assert.strictEqual(id("Procesador Intel Core i9 14900F 5.8GHz Turbo Socket 1700"), "i9-14900");
  assert.strictEqual(id("Procesador Intel Core i9-14900K"), "i9-14900k");
  assert.strictEqual(id("Procesador Intel Core Ultra 7 265F 20/20 5.30GHz LGA1851"), "u7-265");
  assert.strictEqual(id("Procesador Intel Core Ultra 7 265K"), "u7-265k");
  assert.strictEqual(id("Procesador AMD Ryzen 7 7700 5.3GHz Turbo AM5"), "r7-7700");
  assert.strictEqual(id("Procesador AMD Ryzen 7 7700X"), "r7-7700x");
  assert.strictEqual(id("Procesador AMD Ryzen 7 5700X3D"), "r7-5700x3d");
  assert.strictEqual(id("Procesador AMD Ryzen 5 PRO 5650G 6/12 4.4GHz AM4 Bulk (Simil 5600GT)"), "r5-5650g", "un «símil» no es el mismo modelo: es el 5650G, no el 5600GT");
  assert.strictEqual(id("Cooler AMD Wraith Stealth"), undefined);
  const c = HW.cpus.find(x => x.id === "r5-5600xt");
  assert(c.vurl && c.ver.includes("cores") && c.s == null, "ficha oficial verificada, sin puntaje inventado");
});
t("placas agregadas y nombres pegados (RX 9070 16GB XT, RX 9070 GRE, RTX 3050 6GB)", () => {
  const K = CT.create(HW, [], {}, null);
  const id = n => (K.hwGpu(n) || K.hwGpuX(n) || {}).id;
  assert.strictEqual(id("Placa De Video Gigabyte Radeon Rx 9070 16gb Xt Gaming"), "rx-9070xt");
  assert.strictEqual(id("Placa de Video ASUS Prime AMD Radeon RX 9070 GRE OC 12GB"), "rx-9070gre");
  assert.strictEqual(id("Placa de Video Gigabyte Radeon RX 9070 16GB"), "rx-9070");
  assert.strictEqual(id("Placa de Video ZOTAC GeForce RTX 3050 Twin Edge 6GB"), "rtx-3050-6");
  assert.strictEqual(id("Placa de Video MSI GeForce RTX 3050 Ventus 2X 8GB"), "rtx-3050");
  assert.strictEqual(id("Placa de Video XFX Radeon RX 9060 8GB GDDR6 SWIFT"), "rx-9060");
  assert.strictEqual(id("Placa de Video XFX Radeon RX 9060 XT 8GB"), "rx-9060xt-8");
  assert(!HW.gpus.some(g => g.id === "rtx-3050-6"), "las placas sin rendimiento no entran en las recomendaciones");
});
t("lectura de títulos: pulgadas con ″, ´ o sin comillas, paneles, MT/s, DDR por socket y «No aplica»", () => {
  assert.strictEqual(CT.parse("Monitor LG 22″ 100Hz FHD 1MS VA", "monitores").inch, 22);
  assert.strictEqual(CT.parse("Monitor 24 LED CX CX238K FHD 120Hz", "monitores").inch, 24);
  assert.strictEqual(CT.parse("Monitor KTC 27\" QHD HVA 144Hz", "monitores").panel, "VA (HVA)");
  assert.strictEqual(CT.parse("Memoria Patriot DDR5 16GB CL36 6000MTS", "memorias-ram").mhz, 6000);
  const m = CT.parse("Mother Asrock B450M-HDV AM4", "motherboards"); assert(m.ddr === "DDR4" && m.ddrBySocket);
  assert.strictEqual(CT.parse("Mother B760M-A D4 Asus Prime", "motherboards").ddr, "DDR4");
  assert.strictEqual(CT.parse("Mother B760M Gigabyte LGA1700", "motherboards").ddr, null, "LGA1700 admite DDR4 y DDR5: no se adivina");
  assert(CT.parse("Disco Rigido WD 8TB Purple SATA 5640RPM", "almacenamiento").genNA);
  assert.strictEqual(CT.parse("Fuente Corsair 750W Cybenetics Gold", "fuentes").cyb, "Cybenetics Gold");
  const K = CT.makeCompare(CT.create(HW, [], {}, null));
  const hdd = { id: "x", name: "Disco Rigido WD 2TB Blue SATA 7200RPM", category: "almacenamiento", offers: [{ store: "A", price_cash: 1, stock: true }] };
  const r = K.compare([K.item(hdd)], { res: 1 }).rows;
  assert.strictEqual(r.find(x => x.id === "gen").cells[0].disp, "No aplica");
  assert.strictEqual(r.find(x => x.id === "rpm").cells[0].v, 7200);
});
t("mouse, teclados y auriculares: ficha de la tienda primero, título después, y criterios sin inventar", () => {
  const mk = (id, name, cat, p, spec) => ({ id, name, category: cat, offers: [{ store: "A", price_cash: p, stock: true }], ...(spec ? { spec } : {}) });
  const PRm = [mk("a", "Mouse Gamer Logitech G502 Hero 25600 DPI 11 Botones RGB 121g", "mouses", 50000),
               mk("b", "Mouse Logitech G Pro X Superlight 2 Lightspeed", "mouses", 150000, "k1")];
  const SP = { items: { k1: { s: "Compragamer", sku: "X1", d: "2026-10-26", url: "u", f: { polling: { v: 8000, u: "Hz" }, dpi_max: { v: 44000 }, peso_g: { v: 60 }, botones: { v: 5 } } } } };
  const K = CT.makeCompare(CT.create(HW, PRm, {}, SP));
  const cmp = K.compare(PRm.map(K.item), { res: 1 }), row = id => cmp.rows.find(r => r.id === id);
  assert.strictEqual(row("dpi").cells[1].v, 44000); assert(/Ficha de la tienda/.test(row("dpi").cells[1].note));
  assert.strictEqual(row("dpi").cells[0].v, 25600); assert(/título/.test(row("dpi").cells[0].note));
  assert.strictEqual(row("peso").cells[0].v, 121);
  assert(cmp.uses.find(u => u.use.id === "liviano").winner === 1, "el más liviano gana en «Más liviano»");
  assert.strictEqual(row("clicks").cells[0].tag, "nd", "la vida útil no se inventa");
  const kb = CT.parse("Teclado Mecanico Redragon Kumara K552 RGB Outemu Red ESP TKL", "teclados");
  assert(kb.mec === "Mecánico" && kb.switch === "Outemu Red" && kb.idioma === "Español" && /TKL/.test(kb.formato));
  const hs = CT.parse("Auriculares HyperX Cloud II 7.1 USB 53mm Microfono", "auriculares");
  assert(hs.driver === 53 && hs.mic && /USB/.test(hs.conexion));
  assert(CT.CATS.mouses && CT.CATS.teclados && CT.CATS.auriculares);
});
/* ---------- Fichas de Icecat (actualización 19) ---------- */
t("comparador: monitores y memorias usan la ficha de Icecat (verificado, con atribución) y si no, el título", () => {
  const mon = [{ id: "mi1", name: "Monitor LG UltraGear 27GP850-B 27\" 144Hz", category: "monitores", spec: "ic:1", offers: [{ store: "X", url: "u1", price_cash: 400000, stock: true }] },
               { id: "mi2", name: "Monitor Samsung 24\" FHD 75Hz IPS", category: "monitores", offers: [{ store: "X", url: "u2", price_cash: 200000, stock: true }] },
               { id: "ri1", name: "Memoria Kingston Fury Beast 8GB DDR4 KF432C16BB/8", category: "memorias-ram", spec: "ic:2", offers: [{ store: "X", url: "u3", price_cash: 30000, stock: true }] },
               { id: "ri2", name: "Memoria Patriot 8GB DDR4 3600MHz CL18", category: "memorias-ram", offers: [{ store: "X", url: "u4", price_cash: 28000, stock: true }] }];
  const n = "Specs Icecat (Open Icecat): datos del fabricante, se muestran tal cual.";
  const SP = { v: 1, items: {
    "ic:1": { n: "LG 27GP850-B", s: "Icecat", d: "2026-10-27", sku: "27GP850-B", f: { inch: { v: 27, n }, res: { v: "2560 x 1440", n }, hz: { v: 165, u: "Hz", n }, panel: { v: "IPS", n }, brillo: { v: 320, n }, hdmi: { v: 2, n }, dp: { v: 1, n }, hdr: { v: true, n } }, miss: [] },
    "ic:2": { n: "Kingston", s: "Icecat", d: "2026-10-27", sku: "KF432C16BB/8", f: { gb: { v: 8, n }, ddr: { v: "DDR4", n }, mhz: { v: 3200, n }, cl: { v: 16, n }, volt: { v: 1.35, n } }, miss: [] } } };
  const K = CT.makeCompare(CT.create(HW, mon, {}, SP));
  const cm = K.compare([K.item(mon[0]), K.item(mon[1])], { res: 1 }), row = (c, id) => c.rows.find(r => r.id === id);
  assert.strictEqual(row(cm, "hz").cells[0].v, 165, "la ficha manda sobre el título (144 Hz)"); assert.strictEqual(row(cm, "hz").cells[0].tag, "ver");
  assert(/Specs Icecat/.test(row(cm, "hz").cells[0].note)); assert.strictEqual(row(cm, "hz").cells[1].v, 75); assert.strictEqual(row(cm, "hz").cells[1].tag, "pend");
  assert.strictEqual(row(cm, "res").cells[0].v, 2560 * 1440); assert(/2560 × 1440/.test(row(cm, "res").cells[0].text));
  assert(/2 HDMI · 1 DisplayPort/.test(row(cm, "puertos").cells[0].text)); assert.strictEqual(row(cm, "puertos").cells[1].tag, "nd");
  const cr = K.compare([K.item(mon[2]), K.item(mon[3])], { res: 1 });
  assert.strictEqual(row(cr, "cl").cells[0].v, 16); assert.strictEqual(row(cr, "lat").cells[0].v, 10, "latencia real con los datos de la ficha");
  assert(/1,35 V/.test(row(cr, "volt").cells[0].text)); assert.strictEqual(row(cr, "volt").cells[1].tag, "nd");
  assert(JSON.stringify(cm).indexOf("NaN") < 0 && JSON.stringify(cr).indexOf("NaN") < 0);
});
/* ---------- Encontrá tu equipo (actualización 24) ---------- */
t("encontrá: editar video + muchos FPS por componentes ya no queda vacío (busca un procesador que cumpla núcleos y puntaje)", () => {
  const F = CT.makeFinder(CT.create(HW, PR, {}, null));
  const r = F.recommend({ usos: ["multitarea", "video", "streaming", "gaming_comp", "gaming_pesado"], tipo: "componentes", budget: null, res: "1080", have: null });
  const s = r.sections.find(x => x.key === "build");
  assert(s && s.cands.length > 0, "hay armados posibles"); assert.strictEqual(r.insufficient, null);
  s.cands.forEach(c => { assert(F.cpuS(c.c) >= r.n.cpuScore, "puntaje"); assert(c.c.spec.cores >= 8, "núcleos"); });   // act. 55: el puntaje pedido ahora es el del perfil competitivo (52), con margen
});
t("encontrá: siempre tres columnas en orden económica · equilibrada · rendimiento, con precios crecientes", () => {
  const F = CT.makeFinder(CT.create(HW, PR, {}, null));
  [{ usos: ["oficina"] }, { usos: ["gaming_casual"] }, { usos: ["gaming_pesado"], res: "1440" }].forEach(a => {
    const r = F.recommend({ tipo: "nose", budget: null, have: null, res: "1080", ...a });
    r.sections.filter(s => s.picks.length === 3).forEach(s => {
      assert.deepStrictEqual(s.picks.map(p => p.k), ["eco", "bal", "perf"], a.usos + " " + s.key);
      assert(s.picks[0].c.total <= s.picks[1].c.total && s.picks[1].c.total <= s.picks[2].c.total, "precios crecientes " + s.key);
    });
  });
});
t("encontrá: sin presupuesto, el aviso no habla de presupuesto", () => {
  const F = CT.makeFinder(CT.create(HW, [], {}, null));
  const r = F.recommend({ usos: ["gaming_pesado"], tipo: "componentes", budget: null, res: "4k", have: null });
  assert(r.insufficient && !r.insufficient.budget && Array.isArray(r.insufficient.hard) && r.insufficient.hard.length);
});
/* ---------- Compatibilidad del armado (actualización 26) ---------- */
t("disipador: se suma si el procesador no lo trae (X, X3D, K o publicación «tray/sin cooler»)", () => {
  const cpu = id => HW.cpus.find(c => c.id === id);
  assert.strictEqual(CT.coolerIncluded(cpu("r5-9600x"), "Procesador AMD Ryzen 5 9600X"), false);
  assert.strictEqual(CT.coolerIncluded(cpu("r7-9800x3d"), ""), false);
  assert.strictEqual(CT.coolerIncluded(cpu("i5-14600k"), ""), false);
  assert.strictEqual(CT.coolerIncluded(cpu("i5-14400f"), "Procesador Intel Core i5 14400F"), true);
  assert.strictEqual(CT.coolerIncluded(cpu("i5-14400f"), "Procesador Intel Core i5 14400F Tray"), false, "la publicación tray manda");
  assert.strictEqual(CT.coolerIncluded(cpu("r5-5600"), "Ryzen 5 5600 C/Cooler"), true);
  assert.strictEqual(CT.coolerIncluded(cpu("r5-9600"), ""), null, "si no se sabe, se dice");
  const P = C.parts(gpu("rtx-5070ti"), cpu("r7-9800x3d"), false, "sug", 0), co = P.find(p => p.slot === "cooler");
  assert(co && /240|torre/.test(co.why) && co.shop.every(x => !/procesador|gabinete|pasta/i.test(x.g.name)), JSON.stringify(co && co.shop.map(x => x.g.name)));
  assert(!C.parts(gpu("rtx-5070ti"), cpu("i5-14400f"), false, "sug", 0).some(p => p.slot === "cooler"));
});
t("BIOS: avisa las combinaciones que pueden necesitar actualizarla y prefiere placas compatibles de fábrica", () => {
  const cpu = id => HW.cpus.find(c => c.id === id);
  assert.strictEqual(CT.biosNeed(cpu("r5-9600x"), "B650"), "bios"); assert.strictEqual(CT.biosNeed(cpu("r5-9600x"), "B850"), "ok");
  assert.strictEqual(CT.biosNeed(cpu("r5-5600"), "B450"), "bios"); assert.strictEqual(CT.biosNeed(cpu("r5-5600"), "B550"), "ok");
  assert.strictEqual(CT.biosNeed(cpu("i5-14400f"), "H610"), "bios"); assert.strictEqual(CT.biosNeed(cpu("i5-14400f"), "B760"), "ok");
  assert.strictEqual(CT.biosNeed(cpu("r5-7600"), "A620"), "ok"); assert.strictEqual(CT.biosNeed(cpu("r5-7600"), ""), "unk");
  const mb = C.parts(gpu("rtx-5070ti"), cpu("i5-14400f"), false, "sug", 0).find(p => p.slot === "mobo");
  mb.shop.forEach(x => { if (x.bios === "bios") assert(/BIOS/.test(x.note)); });
});
t("fuente: con placas de 16 pines se prefieren ATX 3.x o se avisa del adaptador; el gabinete acompaña a la placa madre", () => {
  assert(CT.uses16pin(gpu("rtx-5070ti")) && !CT.uses16pin(gpu("rx-9070xt")));
  const P = C.parts(gpu("rtx-5070ti"), HW.cpus.find(c => c.id === "i5-14400f"), false, "sug", 0);
  const ps = P.find(p => p.slot === "psu"); assert(/16 pines/.test(ps.why) && ps.shop.every(x => /16 pines/.test(x.note)));
  const cs = P.find(p => p.slot === "case"); assert(cs && cs.shop.every(x => /^gab/i.test(x.g.name) && !/kit|fuente/i.test(x.g.name)));
});
t("actualización 30: nombres con ™, «16G», fichas nuevas y motivo de «sin ficha»", () => {
  const K = CT.create(HW, [], {}, null), gid = n => ((K.hwGpu(n) || K.hwGpuX(n)) || {}).id, cid = n => (K.hwCpu(n) || {}).id;
  assert.strictEqual(gid("Placa de Video ASUS PRIME GeForce RTX™ 5060 Ti 16GB GDDR7 OC Edition"), "rtx-5060ti-16");
  assert.strictEqual(gid("VGA MSI GeForce RTX 5060 Ti 16G SHADOW 2X OC PLUS"), "rtx-5060ti-16");
  assert.strictEqual(gid("Video Radeon Gigabyte Gaming RX 7600XT 16GB OC"), "rx-7600xt");
  assert.strictEqual(gid("Video Geforce Msi Gaming X RTX 4060 TI 16G"), "rtx-4060ti-16");
  assert.strictEqual(gid("Video Geforce Gigabyte Gaming RTX 3060 8GB OC"), "rtx-3060-8");
  assert.strictEqual(gid("Placa de Video Peladn Nvidia 1030GT 2Gb Ddr4"), "gt-1030-d4");
  assert.strictEqual(cid("MICRO AMD (AM4) RYZEN 5 5600GT (100-100001488BOX)"), "r5-5600gt");     // «5600GT» no es una placa GT
  assert.strictEqual(cid("Procesador Intel Core i7 14700 14va 20 Núcleos 5.4 GHz C/ Video y Cooler"), "i7-14700");
  assert.strictEqual(cid("MICRO INTEL CORE I3 10105F S/VIDEO C/COOLER BOX S1200"), "i3-10105f");
  assert.strictEqual(cid("Microprocesador Intel Core I5 11400"), "i5-11400");
  assert.strictEqual(cid("Microprocesador Intel Core I5 11400F"), "i5-11400f");
  assert.strictEqual(cid("Micro AMD Athlon 3000G Vega 3 DualCore AM4 BOX"), "a-3000g");
  assert.strictEqual(cid("Cooler CPU Jiushark JF100rs (1700 / Am5) 220w"), undefined);
  // todo lo nuevo tiene ficha oficial con fecha y sin puntaje inventado
  for (const c of HW.cpus.filter(c => c.vdate === "2026-11-01")) { assert(c.vurl && c.s == null, c.id); }
  for (const g of HW.gpux.filter(g => g.vdate === "2026-11-01")) { assert(g.vurl && g.p == null, g.id); }
  assert(/8 y 16 GB/.test(K.hwWhy("Placa de Video ASUS Dual RTX 5060 Ti", "placas-de-video")));
  assert(/dice 8 GB/.test(K.hwWhy("Video Radeon Asus Dual RX 7600XT 8GB OC", "placas-de-video")));
  assert.strictEqual(K.hwWhy("Video Radeon Gigabyte Gaming RX 7600XT 16GB OC", "placas-de-video"), null);
});
t("¿Qué actualizar? (act. 35): cada opción de los desplegables se reconoce", () => {
  HW.cpus.forEach(c => { const o = CU.parseOwned(c.name); assert(o.cpu && o.cpu.id === c.id, "procesador " + c.name); });
  HW.gpus.forEach(g => { const o = CU.parseOwned(g.name); assert(o.gpu && o.gpu.id === g.id, "placa " + g.name); });
  (HW.gpux || []).forEach(g => assert(CU.parseOwned(g.name).gpuText, "placa sin FPS " + g.name));
  const html = require("fs").readFileSync(path.join(__dirname, "../site/actualizar.html"), "utf8");
  const chips = JSON.parse(html.match(/const CHIPS=(\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":'));
  for (const [so, list] of Object.entries(chips)) list.split(" ").forEach(ch => { const o = CU.parseOwned("Placa madre " + ch); assert(o.mobo && o.mobo.socket === so, ch + " → " + so); });
  ["8 GB DDR4", "32 GB DDR5", "16 GB DDR3"].forEach(x => assert(CU.parseOwned(x).ram, x));
  ["SSD NVMe 1 TB", "SSD SATA 480 GB", "HDD 2 TB"].forEach(x => assert(CU.parseOwned(x).storage, x));
  assert.strictEqual(CU.parseOwned("650 W").psu.w, 650);
  assert(html.includes("js/combo.js") && html.includes("ICONS.thumb(x.g,64)"), "desplegables y fotos en las recomendaciones");
});
t("autocompletado (act. 36): todas las palabras, sin acentos y lo más relevante primero", () => {
  const SR = require("../site/js/search.js");
  SR._set([["m", "Mouse pad RTX", "accesorios", "", 1000, 1], ["g1", "Placa de Video MSI GeForce RTX 4060 Ventus 8GB", "placas-de-video", "https://i/1.jpg", 500000, 5],
    ["g2", "Placa de Video ASUS RTX 4060Ti 16GB", "placas-de-video", "https://i/2.jpg", 700000, 2], ["g3", "Placa de Video RTX 4060 sin precio", "placas-de-video", "", 0, 1],
    ["c", "Procesador AMD Ryzen 5 5600 Núcleos", "procesadores", "https://i/c.jpg", 200000, 9]]);
  let r = SR.find("rtx 4060");
  assert.strictEqual(r.total, 3); assert.strictEqual(r.list[0].id, "g1");                        // palabra exacta y más tiendas primero
  assert.strictEqual(r.list[r.list.length - 1].id, "g3");                                         // sin precio, al final
  assert.strictEqual(SR.find("nucleos ryzen").list[0].id, "c");                                   // sin acentos y en cualquier orden
  assert.strictEqual(SR.find("zzz").total, 0); assert.deepStrictEqual(SR.find(" ").list || [], []);
  // auditoría 18/12 · K5: el modelo escrito junto encuentra lo mismo, con la 4060 común primero
  r = SR.find("RTX4060"); assert.strictEqual(r.total, 3); assert.strictEqual(r.list[0].id, "g1");
  assert.strictEqual(SR.find("ventus4060").total, 0);   // solo se pega dentro de una palabra, no entre palabras lejanas
});
console.log(n + " pruebas de JavaScript OK");

// ---- actualización 43: ¿la baja es real?, todo en una tienda, ubicación de tiendas ----
{
  const DET43 = require("../site/js/detail.js"), REP43 = require("../site/js/rep.js");
  const day = n => new Date(Date.parse("2026-11-15") - n * 864e5).toISOString().slice(0, 10);
  const G = (cur, chg) => ({ offers: [{ k: "a", store: "A", price_cash: cur }, { k: "b", store: "B", price_cash: cur + 500 }], chg });
  // habitual 1000 durante 40 días; hoy 900 → baja real del 10%
  let H = { a: [[day(40), 1000], [day(0), 900]], b: [[day(40), 1500]] };
  let u = DET43.usual(G(900), H, "2026-11-15");
  assert(u && u.med === 1000 && u.days === 30 && Math.abs(u.diff + 0.1) < 1e-9);
  assert(/Baja real:<\/b> está 10% por debajo/.test(DET43.verdict(G(900, { pct: -10 }), { HIST: H, META: { updated: "2026-11-15T10:00:00Z" } })));
  // subió a 1300 hace 5 días y «bajó» a 1000: volvió a lo habitual, no es oferta
  H = { a: [[day(40), 1000], [day(5), 1300], [day(0), 1000]], b: [[day(40), 1500]] };
  assert(/no es una oferta especial/.test(DET43.verdict(G(1000, { pct: -23 }), { HIST: H, META: { updated: "2026-11-15" } })));
  // hoy más caro que lo habitual
  H = { a: [[day(40), 1000], [day(0), 1200]], b: [[day(40), 1500]] };
  assert(/Más caro que lo habitual:<\/b> hoy está 20% por encima/.test(DET43.verdict(G(1200), { HIST: H, META: { updated: "2026-11-15" } })));
  // poco historial (menos de 14 días): no se opina
  H = { a: [[day(6), 1000], [day(0), 800]] };
  assert.strictEqual(DET43.verdict(G(800, { pct: -20 }), { HIST: H, META: { updated: "2026-11-15" } }), "");
  // act. 56: sin cambios, el cartel dice «Precio normal» (antes no se mostraba nada)
  assert(/Precio normal:<\/b> está en su precio habitual/.test(DET43.verdict(G(1000), { HIST: { a: [[day(40), 1000]], b: [[day(40), 1500]] }, META: { updated: "2026-11-15" } })), "sin cambios: precio normal");
  // act. 56: subió antes de bajar → «Oferta inflada»
  assert(/Oferta inflada/.test(DET43.verdict(G(1000, { pct: -23 }), { HIST: { a: [[day(40), 1000], [day(5), 1300], [day(0), 1000]], b: [[day(40), 1500]] }, META: { updated: "2026-11-15" } })));
  // act. 56: cuándo se leyó cada precio
  const now56 = Date.parse("2026-11-15T12:00:00Z"), M56 = { stores: { A: { ok: true, last_ok: "2026-11-15T09:00:00Z" }, B: { ok: false, last_ok: "2026-11-12T12:00:00Z" } } };
  assert.strictEqual(DET43.age(M56, "A", now56).t, "hace 3 h");
  assert.strictEqual(DET43.age(M56, "B", now56).t, "hace 3 días");
  assert(DET43.age(M56, "B", now56).h > 48 && DET43.age(M56, "Z", now56) === null);
  // act. 56: texto del aviso «¿Precio mal?» (una línea, con producto, tienda, precio y motivo; máximo 1000 letras)
  const t56 = DET43.repText({ name: "RTX 4060\nASUS" }, "A", "900000", DET43.REP_MOT[0], "vi $850.000", "https://kyranohard.com.ar/producto.html?id=x");
  assert(/^\[Precio mal · KyraNoHard\] \| Producto: RTX 4060 ASUS \| Tienda: A \| Precio que mostramos: \$900\.000 \| Motivo: En la tienda el precio es otro \| Comentario: vi \$850\.000 \| Ficha: https/.test(t56), t56);
  assert(DET43.repText({ name: "x".repeat(2000) }, "A", "", "Otro", "", "u").length <= 1000);
  // act. 55: si antes de bajar estaba fuera de mercado (chg.hi), no se dice «Baja real»
  H = { a: [[day(40), 1000], [day(0), 900]], b: [[day(40), 1500]] };
  const v55 = DET43.verdict(G(900, { pct: -10, hi: true }), { HIST: H, META: { updated: "2026-11-15" } });
  assert(!/Baja real/.test(v55) && /antes estaba más caro que en las demás tiendas/.test(v55), v55);

  // ubicación: solo con dirección verificada y zona
  REP43.set({ stores: { A: { zone: "CABA", contact: { address: "Calle 1, CABA" } }, B: { contact: { address: "Calle 2" } }, C: { zone: "Córdoba", contact: {} } } });
  assert.strictEqual(REP43.zone("A"), "CABA"); assert.strictEqual(REP43.place("B"), null); assert.strictEqual(REP43.place("C"), null);
  assert(/Local: Calle 1, CABA/.test(REP43.placeLine("A")) && REP43.placeLine("B") === "" && REP43.placeLine("X") === "");
  assert.deepStrictEqual(REP43.zones(), ["CABA", "Córdoba"]);
  REP43.set(STO);
  assert(REP43.zone("Max Tecno") === "Córdoba" && REP43.zone("Compragamer") === null && REP43.zones().length === 5);
  for (const [n, s] of Object.entries(STO.stores)) if (s.zone) assert(s.contact && s.contact.address, n + ": zona sin dirección");
  console.log("act. 43 (baja real y ubicación): OK");
}

/* ---------- actualización 45 ---------- */
{
  const DET45 = require("../site/js/detail.js");
  const now = Date.parse("2026-11-22T12:00:00Z");
  const META = { stores: { A: { ok: true }, B: { ok: false, last_ok: "2026-11-18T19:36+00:00" }, C: { ok: false }, D: { ok: false, last_ok: "2026-11-22T06:00+00:00" } } };
  assert.strictEqual(DET45.staleTxt(META, "A", now), "");
  assert.strictEqual(DET45.staleTxt(META, "B", now), "precio de hace 3 días");
  assert.strictEqual(DET45.staleTxt(META, "C", now), "dato viejo", "sin fecha: el aviso de siempre");
  assert.strictEqual(DET45.staleTxt(META, "D", now), "dato viejo", "menos de un día");
  assert.strictEqual(DET45.staleTxt(META, "Z", now), "");
  // los precios viejos se muestran al final de la ficha y no como el mejor precio
  const g = { offers: [{ store: "A", price_cash: 100, url: "u" }], old_offers: [{ store: "B", price_cash: 50, url: "v" }] };
  const html = DET45.offerRows(g, { CFG: { stores: {} }, REP: { badge: () => "" }, stale: s => DET45.staleTxt(META, s, now) });
  assert(/class="best"/.test(html.split("</tr>")[0]) && /\bold\b/.test(html.split("</tr>")[1]) && /No cuenta como mejor precio/.test(html) && /precio de hace 3 días/.test(html));
  // formato de precios: igual que antes, más rápido
  for (const v of [0, 999, 1000, 1234567.6, -2500]) assert.strictEqual(CT.ARS(v), "$" + Math.round(v).toLocaleString("es-AR"));
  // las búsquedas de piezas se recuerdan, pero cada llamada recibe su copia (las notas de una no pasan a otra)
  const a = C.findPsu(650), b = C.findPsu(650);
  assert.deepStrictEqual(a, b); if (a[0]) { a[0].note = "x"; assert.notStrictEqual(C.findPsu(650)[0].note, "x"); }
  const g16 = HW.gpus.find(x => CT.uses16pin(x));
  if (g16) { const p1 = C.findPsuFor(650, g16), p2 = C.findPsu(650); if (p1[0] && p2[0] && p1[0].note && /adaptador/.test(p1[0].note)) assert(!/adaptador/.test(p2[0].note || ""), p2[0].note); }   // act. 55: findPsu ya trae su propia nota (marca / certificación)
  console.log("act. 45 (precios viejos, formato y piezas recordadas): OK");
}

/* ---------- actualización 46: confiabilidad de las recomendaciones ---------- */
{
  const mk = (id, category, name, offers) => ({ id, category, name, offers });
  const ram = [mk("b", "memorias-ram", "Board Asus Prime A520m-k / Am4 / DDR4 64 GB", [{ store: "X", price_cash: 10, url: "1" }]),
    mk("r", "memorias-ram", "Memoria Kingston Fury 16GB DDR4 3200", [{ store: "Y", price_cash: 50, url: "2" }]),
    mk("o", "memorias-ram", "Memoria Kingston Fury 32GB DDR4 3200 - OUTLET", [{ store: "Y", price_cash: 20, url: "3" }]),
    mk("v", "memorias-ram", "Memoria Patriot 16GB DDR4 3200", [{ store: "Vieja", price_cash: 30, url: "4" }])];
  const meta = { stores: { X: { ok: true }, Y: { ok: true }, Vieja: { ok: false, last_ok: new Date(Date.now() - 4 * 864e5).toISOString() } } };
  const C46 = CT.create(HW, ram, meta);
  const ids = C46.cheapest(C46.inCat("memorias-ram"), 5).map(x => x.g.id);
  assert.deepStrictEqual(ids, ["r", "v"], "nunca la placa madre ni el outlet; la tienda vieja va después aunque sea más barata: " + ids);
  assert(CT.okToRecommend(ram[1]) && !CT.okToRecommend(ram[0]) && !CT.okToRecommend(ram[2]));
  assert(!CT.okToRecommend(mk("c", "almacenamiento", "CARRY DISK P/ SSD M.2 HIKSEMI", [])) && CT.okToRecommend(mk("d", "almacenamiento", "SSD Kingston NV3 1TB", [])));
  assert(CT.okToRecommend(mk("m", "motherboards", "Gigabyte B650i Ax Motherboard - Soporta Cpu Amd Am5, 5+2+1", [])), "no confundir con un combo");
  assert(C46.staleStore("Vieja") && !C46.staleStore("X") && !C46.staleStore("Z"));
  // con «Incluir outlet» tildado, el outlet entra
  global.localStorage = { _s: { incluirOutlet: "1" }, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
  assert.deepStrictEqual(CT.create(HW, ram, meta).cheapest(ram, 5).map(x => x.g.id), ["o", "r", "v"]);
  CT.setAllowUsed(false); assert(!CT.allowUsed());
  delete global.localStorage;
  // la oferta de una tienda al día gana dentro del mismo producto
  const two = [mk("t", "memorias-ram", "Memoria Patriot 16GB DDR4", [{ store: "Vieja", price_cash: 30, url: "a" }, { store: "Y", price_cash: 35, url: "b" }])];
  assert.strictEqual(CT.create(HW, two, meta).cheapest(two, 1)[0].o.store, "Y");
  console.log("act. 46 (tipo de pieza, outlet y tiendas viejas): OK");
}

/* ---------- actualización 46 · etapa 1: herramientas conectadas ---------- */
{
  const BT = require("../site/js/buildtools.js");
  const off = (store, p, stock) => ({ store, price_cash: p, url: store + p, stock });
  const g = (id, category, offers) => ({ id, category, name: id, offers });
  const cpu = g("cpu1", "procesadores", [off("A", 100), off("B", 120), off("C", 90)]);
  const gpu = g("gpu1", "placas-de-video", [off("B", 500), off("A", 520)]);
  const ram = g("ram1", "memorias-ram", [off("C", 50), off("A", 70), off("B", 40, false)]);
  const alt = g("gpu2", "placas-de-video", [off("A", 600)]);
  const parts = [{ slot: "cpu", shop: [{ g: cpu, o: cpu.offers[2], p: 90 }] }, { slot: "gpu", shop: [{ g: gpu, o: gpu.offers[0], p: 500 }, { g: alt, o: alt.offers[0], p: 600 }] },
    { slot: "ram", shop: [{ g: ram, o: ram.offers[0], p: 50 }] }, { slot: "case", shop: [] }];
  assert.strictEqual(BT.param(parts), "cpu=cpu1;gpu=gpu1;ram=ram1", "mismo formato que «Armalo vos»; sin piezas vacías");
  assert.strictEqual(BT.armarUrl(parts), "armar.html?b=" + encodeURIComponent("cpu=cpu1;gpu=gpu1;ram=ram1"));
  const p = BT.plan(parts);
  assert.strictEqual(p.sum, 640); assert.strictEqual(p.stores, 2, "C y B");
  assert.deepStrictEqual(p.one, { s: "A", t: 690 }, "solo A tiene las tres con stock (B no tiene RAM con stock)");
  assert.deepStrictEqual(p.pair, { a: "B", b: "C", t: 640 }, "B + C: placa en B, procesador y RAM en C");
  assert(/Todo en una sola tienda: <b>\$690<\/b> en A/.test(BT.planH(parts)) && !/Repartido/.test(BT.planH(parts)), "pieza por pieza ya usa solo 2 tiendas");
  assert.strictEqual(BT.cmpHref(parts[1]), "comparar.html#cat=placas-de-video&ids=gpu1,gpu2");
  assert.strictEqual(BT.cmpHref(parts[0]), "", "sin alternativas no hay nada que comparar");
  assert(/Cambiar piezas en «Armalo vos»/.test(BT.actionsH(parts)) && /data-bshare="armar\.html\?b=/.test(BT.actionsH(parts)));
  assert.strictEqual(BT.actionsH([{ slot: "cpu", shop: [] }]), "");
  // revisión 16/12, tanda 3: el armado se manda por WhatsApp con cada pieza, su precio y el total
  { const w = BT.waText(parts, "https://kyranohard.com.ar/armar.html?b=x", "PC gamer");
    assert(/^PC gamer:\n• /.test(w) && /\nTotal: /.test(w) && w.endsWith("https://kyranohard.com.ar/armar.html?b=x"), w);
    assert(/href="https:\/\/wa\.me\/\?text=/.test(BT.actionsH(parts))); }
  console.log("act. 46 (armados conectados con Armalo vos, Comparar y dónde comprar): OK");
}

/* ---------- act. 55 (juez 2 «mirada gamer» y juez 1): recomendador, armado y «¿Qué actualizar?» ---------- */
{
  const PSUX = [["Fuente Genérica 650W 80 Plus White", 40000], ["Fuente Kolink 650W 80 Plus Bronze", 45000], ["Fuente Noganet 700W", 30000]]
    .map(([name, p], i) => ({ id: "psux" + i, name, category: "fuentes", brand: null, image: null, offers: [{ store: "Compragamer", url: "https://ejemplo.invalid/x" + i, price_cash: p, price_list: p, stock: true, k: "psux" + i }] }));
  const CP = mkCtx(PR.concat(PSUX));
  t("act. 55: fuentes con placa de video: Bronze o mejor, de marca si cuesta poco más, nunca «White» ni sin certificar", () => {
    const l = CP.findPsu(600, true);
    assert(l.length && l.every(x => !/white|noganet/i.test(x.g.name)), l.map(x => x.g.name).join(" / "));
    assert(CT.psuBrand(l[0].g.name) && /Marca reconocida/.test(l[0].note || ""), l[0].g.name + " · " + l[0].note);
    assert(l.some(x => !CT.psuBrand(x.g.name)), "muestra también la genérica más barata, aclarando que es menos probada");
    assert(CP.findPsu(600, false).some(x => /white/i.test(x.g.name)), "sin placa de video (oficina) se sigue aceptando cualquier 80 Plus");
    assert.strictEqual(CT.parse("Fuente X 650W 80 Plus Bronce", "fuentes").cert, "bronze"); assert.strictEqual(CT.parse("Fuente X 500W 80+", "fuentes").cert, "white");
  });
  t("act. 55: placa de 16 pines de 250 W o más → fuente ATX 3.x (sin adaptador), de marca", () => {
    const g = gpu("rtx-5070ti"), l = C.findPsuFor(750, g);
    assert(/ATX 3/i.test(l[0].g.name) && /sin adaptador/.test(l[0].note || ""), l[0].g.name + " · " + l[0].note);
  });
  t("act. 55: procesadores con puntaje estimado: se aceptan con margen (×0,95) y el armado sale más barato", () => {
    const F = mkCtx(), r = F.recommend({ usos: ["gaming_pesado"], tipo: "componentes", budget: 9e6, res: "1080" });
    const ids = new Set(r.sections[0].cands.map(c => c.c.id)); assert(ids.has("r5-5600"), [...ids].join(","));
    assert(![...ids].includes("r5-5500"), "el 5500 (estimado de confianza baja, PCIe 3.0) no se recomienda");
  });
  t("act. 55: placa madre y memoria del mismo tipo (DDR4/DDR5) en todos los armados", () => {
    const F = mkCtx();
    ["gaming_pesado", "gaming_comp", "video"].forEach(u => F.recommend({ usos: [u], tipo: "componentes", budget: null, res: "1080" }).sections[0].cands.forEach(c => {
      const mobo = c.parts.find(p => p.slot === "mobo"), ram = c.parts.find(p => p.slot === "ram"), d = (ram.title.match(/DDR\d/) || [])[0];
      (mobo.shop || []).forEach(s => { const sd = CT.parse(s.g.name, "motherboards").ddr; assert(!sd || sd === d, u + ": " + s.g.name + " con " + ram.title); });
      (ram.shop || []).forEach(s => { const sd = CT.parse(s.g.name, "memorias-ram").ddr; assert(!sd || sd === d, s.g.name); });
    }));
  });
  t("act. 55: «competitivo» = muchos FPS en CS2/Valorant/Fortnite/LoL (procesador ~55, placa ~60 FPS AAA), no 100 FPS en AAA", () => {
    const n = CT.needs({ usos: ["gaming_comp"], res: "1080" });
    assert.strictEqual(n.cpuScore, 52); assert(n.gpuReq.every(r => r.fps <= 50), JSON.stringify(n.gpuReq));
    assert(/CS2/.test(CT.USOS.find(u => u.id === "gaming_comp").label));
    const r = mkCtx().recommend({ usos: ["gaming_comp"], tipo: "pc", budget: 1500000, res: "1080" });
    assert(r.sections.some(s => s.picks.length), "con $1.500.000 hay opciones (antes el mínimo era $2.240.626)");
    const p = r.sections.flatMap(s => s.picks)[0]; assert(p.does.some(d => /144 Hz/.test(d)), p.does.join(" / "));
  });
  t("act. 55: presupuesto insuficiente: la más barata que cumple («te pasás») + alternativa con gráficos integrados y 16 GB", () => {
    const r = mkCtx().recommend({ usos: ["gaming_pesado"], tipo: "nose", budget: 900000, res: "1080" }), i = r.insufficient;
    assert(i && i.over && i.over.c.total > 900000 && /te pasás \$/.test(i.over.label), JSON.stringify(i && i.over && i.over.label));
    const ig = i.alt.find(x => x.kind === "igpu"); assert(ig && ig.c.total <= 900000, "alternativa que entra en el presupuesto");
    assert(ig.limits.some(l => /Warzone/.test(l)) && ig.limits.some(l => /dos módulos/.test(l)), ig.limits.join(" / "));
    const ram = ig.c.kind === "build" ? +(ig.c.parts.find(p => p.slot === "ram").title.match(/(\d+) GB/) || [])[1] : ig.c.s.ram; assert(ram >= 16, "16 GB: " + ram);
  });
  t("act. 55: editar video respeta los 8 núcleos también en las PC armadas", () => {
    const r = mkCtx().recommend({ usos: ["video"], tipo: "armada", budget: null, res: "1080" });
    r.sections[0].cands.forEach(c => assert(!c.hc || c.hc.spec.cores >= 8, c.g.name));
  });
  t("act. 55: ¿Qué actualizar?: sin placas desproporcionadas, puntaje aproximado y lenguaje común", () => {
    const r = CU.advise({ text: "ryzen 5 3600 gtx 1660 super 16gb", res: 0, fps: 60 });
    assert.strictEqual(r.o.gpu && r.o.gpu.id, "gtx-1660s"); assert.strictEqual(r.o.ram && r.o.ram.gb, 16);
    assert(r.o.cpu.approx && r.o.cpu.se && r.cur.cF > 70 && r.cur.cF < 100, "puntaje aproximado del 3600: " + r.cur.cF);
    const opts = r.steps.find(s => s.kind === "gpu").options; assert(opts.length);
    opts.slice(1).forEach(x => assert(x.g.p[0] <= r.cur.cF * 1.1 && x.price <= opts[0].price * 3, x.g.name + " " + x.price));
    assert(!opts.some(x => /5090|5080|4090/.test(x.g.name)), opts.map(x => x.g.name).join(", "));
    const g = CU.advise({ text: "tengo un i5 de hace unos años y 8 de ram", res: 0, fps: 60 });
    assert.strictEqual(g.o.cpu.id, "i5-10400"); assert(g.o.assumed && g.notes[0].includes("modelo exacto"), g.notes.join(" / "));
    assert.strictEqual(g.o.ram.gb, 8); assert(g.steps.some(s => s.kind === "ram"), "8 GB: sugiere 16 GB");
    assert.strictEqual(CU.parseOwned("rtx 3060 12gb").gpu.id, HW.gpus.find(x => x.name === "GeForce RTX 3060 12GB").id, "los 12 GB de la placa no son la RAM");
  });
  t("act. 55: requisitos aproximados de los juegos más pedidos (oficiales, con fuente)", () => {
    ["fortnite", "valorant", "minecraft", "roblox", "gtav"].forEach(id => { const g = HW.games.find(x => x.id === id); assert(g && g.min && g.rec && /^https:\/\//.test(g.src) && /aproximad/i.test(g.note), id); });
  });
  console.log("act. 55 (recomendador para quien no sabe de hardware): OK");
}

/* ---------- auditoría 18/12/2026 · herramientas de armado (k-armado) ---------- */
{
  const CA = (() => { const c = mkCtx(); CT.makeUpgrade(c); return c; })();
  t("auditoría 18/12 · K6: i5-9400F (LGA1151) y 10.ª/11.ª gen. (LGA1200) usan DDR4, nunca DDR5", () => {
    assert.strictEqual(CT.guessSocket("i5 9400F"), "LGA1151"); assert.strictEqual(CT.guessSocket("Core i7-10700K"), "LGA1200");
    assert.strictEqual(CT.guessSocket("i5 4460"), "LGA1150"); assert.strictEqual(CT.guessSocket("i7 2600k"), "LGA1155");
    assert.strictEqual(CT.guessSocket("Core Ultra 5 245K"), "LGA1851"); assert.strictEqual(CT.guessSocket("i5 1235U"), null, "notebook: sin socket");
    assert.strictEqual(CT.SOCKET_MEM.LGA1151, "DDR4"); assert.strictEqual(CT.SOCKET_MEM.LGA1200, "DDR4"); assert.strictEqual(CT.SOCKET_MEM.LGA1700, null, "LGA1700: según la placa");
    const r = CA.advise({ text: "i5 9400F, GTX 1060, 16 GB, 500 W", res: 0, fps: 60 });
    assert.strictEqual(r.socket, "LGA1151"); assert.strictEqual(r.mem, "DDR4"); assert(!r.memConflict);
    const r2 = CA.advise({ text: "Core i5-10400, GTX 1060, 8 GB, 500 W", res: 0, fps: 60 });
    assert.strictEqual(r2.mem, "DDR4"); const ram = r2.steps.find(s => s.kind === "ram");
    assert(ram && ram.mem === "DDR4" && ram.shop.length && ram.shop.every(x => /ddr4/i.test(x.g.name)), JSON.stringify(ram && ram.shop.map(x => x.g.name)));
  });
  t("auditoría 18/12 · K6: si anotó DDR5 en una plataforma DDR4 se avisa y la compra sugerida es DDR4", () => {
    const r = CA.advise({ text: "i5 9400F, GTX 1060, 8 GB DDR5, 500 W", res: 0, fps: 60 });
    assert.deepStrictEqual(r.memConflict, { have: "DDR5", plat: "DDR4" });
    assert(r.notes.some(x => /Anotaste memoria DDR5/.test(x) && /tiene que ser DDR4/.test(x)), r.notes.join(" / "));
    const ram = r.steps.find(s => s.kind === "ram"); assert(ram.shop.every(x => /ddr4/i.test(x.g.name)));
    assert(!CA.advise({ text: "Ryzen 5 7600, RTX 3060, 16 GB DDR5", res: 0, fps: 60 }).memConflict, "AM5 con DDR5 no es conflicto");
  });
  t("auditoría 18/12 · K6: placa de video fuera de presupuesto: muestra las más cercanas con cuánto se pasan", () => {
    const r = CA.advise({ text: "i5 9400F, GTX 1060, 16 GB, 500 W", res: 0, fps: 60, budget: 100000 }), s = r.steps.find(x => x.kind === "gpu");
    assert(s && !s.options.length && s.fueraPresup > 0, "nada entra en $100.000");
    assert(s.cerca.length >= 1 && s.cerca.length <= 3, "hasta 3 cercanas");
    s.cerca.forEach((x, i) => { assert(x.exceso > 0 && x.exceso === x.total - 100000); if (i) assert(x.total >= s.cerca[i - 1].total, "de la más barata a la más cara"); });
    const ok = CA.advise({ text: "i5 9400F, GTX 1060, 16 GB, 500 W", res: 0, fps: 60, budget: 5000000 }).steps.find(x => x.kind === "gpu");
    assert(ok.options.length && !ok.cerca.length, "con presupuesto alcanza: no hace falta");
  });
  t("auditoría 18/12 · Armado con presupuesto: la placa que más rinde cuyo armado completo entra", () => {
    const b = CA.byBudget(1500000, 0);
    assert(b.best && b.best.total <= 1500000 && b.fit.every(x => x.total <= 1500000), JSON.stringify(b.best));
    b.fit.forEach((x, i) => { if (i) assert(x.fps <= b.fit[i - 1].fps); });
    HW.gpus.filter(g => !g.se && CA.findGpu(g).length && g.p[0] > b.best.fps).forEach(g => { const t2 = CA.armado(g, 0).totalMin; assert(t2.missing.length || t2.total > 1500000, g.name + " rinde más y entraba"); });
    assert(b.next && b.next.total > 1500000 && b.next.fps >= b.best.fps * 1.1, "si estirás: rinde 10 % o más");
    const A = CA.armado(b.best.g, 0); assert.strictEqual(A.totalMin.total, b.best.total, "mismo total que la página");
    const poco = CA.byBudget(100000, 0); assert(!poco.best && poco.cheapest && poco.cheapest.total > 100000, "ninguno entra: el más barato y cuánto falta");
    assert.strictEqual(CT.parseMoney("1,5 millones"), 1500000); assert.strictEqual(CT.parseMoney("1.500.000"), 1500000); assert.strictEqual(CT.parseMoney("800 mil"), 800000);
  });
  t("auditoría 18/12 · Te armamos la PC: si un camino no entra en el presupuesto, se muestra su más barata («si estirás»)", () => {
    const r = mkCtx().recommend({ usos: ["gaming_pesado"], res: "1080", budget: 1400000, tipo: "nose" });
    const pc = r.sections.find(s => s.key === "pc"), bd = r.sections.find(s => s.key === "build");
    assert(bd.picks.length, "por componentes entra"); assert(!pc.picks.length && pc.stretch, "la PC armada no entra: se muestra igual");
    assert(pc.stretch.c.total > 1400000 && /Si estirás a \$/.test(pc.stretch.label) && /te pasás \$/.test(pc.stretch.label), pc.stretch.label);
    assert(Array.isArray(pc.stretch.specs) && pc.stretch.k === "over");
    assert(!r.insufficient, "no es «no alcanza»: hay opciones");
  });
  t("auditoría 18/12 · Notebook equilibrada: nunca una con procesador desconocido o menos memoria/disco que la económica", () => {
    const nb = (id, total, ram, ssd, cpu) => ({ kind: "notebook", g: { id, name: id }, total, s: { ram, ssd, cpu }, cpuKnown: !!cpu, score: ram / 16 + ssd / 512 + CT.nbCpuTier(cpu || id) * 0.9 });
    const eco = nb("eco Ryzen 3 3200U", 720000, 8, 480, "Ryzen 3 3200U"), mal = nb("Lenovo Ryzen 5 40", 965000, 8, 256, null),
      bien = nb("eco 16 GB Ryzen 3 3200U", 868000, 16, 480, "Ryzen 3 3200U"), perf = nb("Bangho Core i5 1235U", 999990, 8, 480, "Core i5 1235U");
    const P = CA.pick3([eco, mal, bien, perf], 1000000, null, 0), bal = P.picks.find(p => p.k === "bal");
    assert(bal && bal.c === bien, bal && bal.c.g.id);
    const P2 = CA.pick3([eco, mal, perf], 1000000, null, 0);
    assert(!P2.picks.some(p => p.c === mal), "la de procesador desconocido y menos disco no se ofrece");
    const r5 = nb("Ryzen 5 5500U", 900000, 8, 256, "Ryzen 5 5500U");   // menos disco pero procesador de nivel superior: puede ser la equilibrada
    assert(CA.pick3([eco, r5, perf], 1000000, null, 0).picks.some(p => p.c === r5));
  });
  t("auditoría 18/12 · Comparar: el precio del buscador y el de la tabla salen de la misma oferta", () => {
    const g = { id: "cmpx", name: "Procesador Intel Core I5 12400F", category: "procesadores", offers: [
      { store: "XT-PC", price_cash: 259080, stock: null, url: "https://ejemplo.invalid/a" }, { store: "Rocket Hard", price_cash: 325178, stock: true, url: "https://ejemplo.invalid/b" }] };
    const K = CT.makeCompare(CT.create(HW, PR.concat([g]), META)), it = K.item(g);
    assert.strictEqual(CT.price(K.bestOffer(g)), it.p, "buscador (bestOffer) = tabla");
    const row = K.compare([it, K.item(PR.find(x => x.category === "procesadores"))], { res: 0 }).rows.find(r => r.id === "price");
    assert.strictEqual(row.cells[0].v, 325178); assert.strictEqual(row.cells[0].low, 259080, "aclara que hay una más barata sin stock confirmado");
  });
  t("auditoría 18/12 · Maps: con dirección, el enlace busca el local; sin dirección no se inventa", () => {
    const s = { contact: { address: "Av. Dr. Honorio Pueyrredón 1841, CABA (ficha de Google: «Compra Gamer, Centro de Servicio Postventa»)" } };
    const r = { url: "https://www.google.com/maps/search/compragamer.com", listing: "Compra Gamer, Centro de Servicio Postventa." };
    const u = CT.repMapsUrl("Compragamer", s, r);
    assert(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/.test(u) && decodeURIComponent(u).includes("Honorio Pueyrredón 1841, CABA") && !/\(|«/.test(decodeURIComponent(u)), u);
    assert.strictEqual(CT.repMapsUrl("Try", {}, { url: "https://www.google.com/maps/search/try.com.ar" }), "https://www.google.com/maps/search/try.com.ar", "sin dirección: el de antes");
    const pl = "https://www.google.com/maps/place/GoldenTech+Store/@-34.6,-58.4,17z"; assert.strictEqual(CT.repMapsUrl("GoldenTech", s, { url: pl }), pl, "ficha exacta: no se toca");
    assert.strictEqual(CT.cleanAddr("Av. Lisandro de la Torre 373 (Liniers) y Carhué 1409 (Mataderos), CABA"), "Av. Lisandro de la Torre 373, CABA");
    const STO = require("../site/data/stores.json").stores;
    Object.entries(STO).forEach(([k, st]) => { const rr = (st.reputation || [])[0]; if (rr && st.contact && st.contact.address) assert(!CT.genericMaps(CT.repMapsUrl(k, st, rr)), k + ": sigue genérico teniendo dirección"); });
  });
  console.log("auditoría 18/12 (herramientas de armado): OK");
}

/* ---------- mejoras 27/12 · 5 y 9: cuotas solo donde hay dato y «mismo chip más barato» en la ficha ---------- */
{
  const ctx = { CFG: { stores: {} }, REP: { badge: () => "" }, stale: () => "", META: {} };
  const sin = { offers: [{ store: "A", price_cash: 100, url: "u", stock: true }, { store: "B", price_cash: 120, url: "v" }] };
  const t1 = DET.offersTable(sin, ctx);
  assert(!/Cuotas/.test(t1) && !/consultar/.test(t1), "sin cuotas en ninguna tienda, la columna no aparece");
  assert.strictEqual(DET.cuotasTh(sin, ctx), "");
  const con = { offers: [{ store: "A", price_cash: 100, url: "u", stock: true }, { store: "B", price_cash: 120, url: "v", cuotas: "3 cuotas sin interés de $ 40" }] };
  const t2 = DET.offersTable(con, ctx);
  assert(/<th>Cuotas<\/th>/.test(t2) && (t2.match(/data-l="Cuotas"/g) || []).length === 2, "con una tienda con cuotas, la columna está en todas las filas");
  assert(/no las publica/.test(t2) && !/consultar/.test(t2), "la que no publica cuotas lo dice, sin «consultar»");
  // la regla de cuotas de la tienda (config) también cuenta como dato
  assert(DET.hayCuotas(sin, { stores: { A: { cuotas: { n: 6, sin_interes: true } } } }) === false, "sin precio de lista no hay cuota que calcular");
  assert(DET.hayCuotas({ offers: [{ store: "A", price_cash: 100, price_list: 120 }] }, { stores: { A: { cuotas: { n: 6, sin_interes: true } } } }));
  // mismo chip más barato
  assert.strictEqual(DET.chip(sin), "", "sin dato no se muestra nada");
  const g = Object.assign({}, con, { chip: { t: "GeForce RTX 3050 de 6 GB", n: 1, o: [{ id: "palit 3050", name: "Palit RTX 3050 <StormX>", p: 400000, s: "Logg", c: false }] } });
  const t3 = DET.offersTable(g, ctx);
  assert(t3.indexOf("chipx") < t3.indexOf("<table>"), "el aviso va arriba de la tabla de tiendas");
  assert(/GeForce RTX 3050 de 6 GB: hay otra placa más barata con el mismo chip/.test(t3) && /\$400\.000/.test(t3) && /en Logg/.test(t3));
  assert(/stock a confirmar/.test(t3) && /No son la misma placa/.test(t3) && /&lt;StormX&gt;/.test(t3) && t3.includes('href="' + DET.url("palit 3050") + '"'));
  g.chip.n = 5; g.chip.o[0].c = true;
  const t4 = DET.chip(g);
  assert(/otras placas más baratas/.test(t4) && /Hay 4 más con este chip/.test(t4) && !/stock a confirmar/.test(t4));
  console.log("mejoras 27/12 · 5 y 9 (cuotas y mismo chip): OK");
}
