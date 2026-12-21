// Pruebas del asistente virtual (motor local + respaldo con IA simulada). Se ejecutan con: node tests/test_assistant.js
const assert = require("assert");
const CT = require("../site/js/lib.js");
require("../site/js/compare.js"); require("../site/js/finder.js"); require("../site/js/assistant.js");
const HW = require("../site/data/hardware.json"), PR0 = require("./fixtures/catalog.json"), STORES = require("../site/data/stores.json");
const SPECS = require("./fixtures/specs_out.json");
const PR = JSON.parse(JSON.stringify(PR0));
PR.find(g => g.id === "ec0ca5a4de").spec = "83dk006har"; PR.find(g => g.id === "f9e6c2c5dc").spec = "anv1541r6nm";
const META = { updated: new Date(Date.now() - 3 * 36e5).toISOString() };
const mk = (extra = {}, o = {}) => CT.makeAssistant({ HW, PR, META, SPECS, STORES, CFG: extra }, o);
const txt = r => r.blocks.map(b => b.text || (b.items || []).join(" | ")).join(" ");
let n = 0;
const t = async (name, fn) => { try { await fn(); n++; } catch (e) { console.error("FALLÓ:", name, "\n ", e.message); process.exitCode = 1; } };

(async () => {
  const A = mk();
  await t("glosario: explica VRAM y lo marca como explicación general", async () => {
    const r = await A.ask("¿Qué es la VRAM?", { section: "armado" }); assert(/VRAM/.test(txt(r))); assert.strictEqual(r.basis, "gen");
    assert(/DDR5/.test(txt(await A.ask("diferencia entre DDR4 y DDR5", {}))));
    assert(/núcleo/i.test(txt(await A.ask("qué son los núcleos e hilos", {}))));
  });
  await t("precio: usa solo el catálogo, con tienda, stock y fecha; avisa que el envío no está incluido", async () => {
    const r = await A.ask("¿cuánto sale la RTX 5060 Ti 16GB?", {}); const s = txt(r);
    assert(/RTX 5060 Ti/.test(s) && /\$1\.010\.000/.test(s) && /Compragamer/.test(s) && /actualizaron/.test(s) && r.basis === "cat");
    const sin = txt(await A.ask("precio RTX 5090 ASTRAL", {})); assert(/sin stock/.test(sin), "no inventa disponibilidad: " + sin);
  });
  await t("producto inexistente: no inventa y dice qué sí puede hacer", async () => {
    // act. 54: un modelo de placa que no existe se avisa como tal (antes: «No tengo ese dato»)
    const r = await A.ask("cuánto sale la RTX 9999 Quantum", {}); assert(/no es un modelo que exista/.test(txt(r)) && !/\$\d/.test(txt(r)), txt(r));
    const r2 = await A.ask("cuánto sale el teletransportador cuántico", {}); assert(/No tengo ese dato/.test(txt(r2)) && r2.basis === "none", txt(r2));
  });
  await t("tiendas: reputación con fuente, fecha y sin promediar; sin datos si no hay", async () => {
    const g = txt(await A.ask("¿Es confiable GoldenTech?", {})); const R = n => STORES.stores[n].reputation[0], sc = n => R(n).score.toLocaleString("es-AR", { minimumFractionDigits: 1 }) + " sobre 5",
      cn = n => Number(R(n).count).toLocaleString("es-AR");   // act. 42: los números salen de stores.json (se actualizan)
    assert(g.includes(sc("GoldenTech")) && g.includes(cn("GoldenTech")) && /Google Maps/.test(g) && g.includes(R("GoldenTech").date));
    const m = txt(await A.ask("¿Y la reputación de Gaming City?", {})); assert(/No tenemos una puntuación pública verificada/.test(m) && !/\d,\d sobre 5/.test(m));
    const mx = txt(await A.ask("¿Y la reputación de Maximus?", {})); assert(mx.includes(sc("Maximus")) && mx.includes(cn("Maximus")));
    const bh = txt(await A.ask("¿Es confiable BitHard?", {})); assert(/5,0 sobre 5/.test(bh) && /pocas opiniones/i.test(bh));
    const a = txt(await A.ask("army tech es confiable?", {})); assert(a.includes(sc("Armytech")) && a.includes(cn("Armytech")));
    const all = txt(await A.ask("qué tiendas están conectadas", {})); assert(/GoldenTech/.test(all) && /Armytech/.test(all) && /Fullh4rd/.test(all) && /403/.test(all));
    assert(!/promedi(o|amos) de/.test(g));
  });
  await t("notebook con ficha: peso con fuente y SKU; batería declarada como no publicada", async () => {
    const s = txt(await A.ask("¿cuánto pesa y qué batería tiene la notebook Lenovo Yoga 7?", {}));
    assert(/1,61 kg/.test(s) && /Compragamer, SKU 83DK006HAR/.test(s) && /ninguna tienda conectada la informa/.test(s) && /317 × 222 × 17 mm/.test(s));
    assert(!/\bWh\b.*\d+ ?Wh/.test(s), "no inventa una capacidad");
  });
  await t("notebook con contradicción de CPU: lo avisa; sin ficha: explica por qué falta", async () => {
    assert(/7535HS/.test(txt(await A.ask("peso y batería de la notebook Acer Nitro V 15", {}))));
    const s = txt(await A.ask("peso de la notebook Lenovo LOQ 15IAX9E", {})); assert(/no publicó una ficha técnica/.test(s) && !/\d kg/.test(s));
  });
  await t("contexto: usa el producto seleccionado en la página", async () => {
    const s = txt(await A.ask("¿cuánto pesa?", { section: "comparar", ids: ["ec0ca5a4de"] })); assert(/1,61 kg/.test(s));
    assert(/De qué notebook/.test(txt(await A.ask("¿cuánto pesa la notebook?", { section: "precios" }))));
  });
  await t("comparador: resume diferencias, conclusión por uso y datos faltantes con los productos elegidos", async () => {
    const ids = [PR.find(g => /RTX 5070 TI Ventus/i.test(g.name)).id, PR.find(g => /RX 9070 XT/i.test(g.name)).id];
    const r = await A.ask("resumime las diferencias y cuál conviene", { section: "comparar", ids, res: 1 }); const s = txt(r);
    assert(/Diferencias principales/.test(s) && /conviene según/.test(s) && r.basis === "app");
    assert(/al menos dos productos/.test(txt(await A.ask("resumime las diferencias", { section: "comparar", ids: [ids[0]] }))));
  });
  await t("el contexto de cada sección cambia la respuesta", async () => {
    const arm = txt(await A.ask("¿qué fuente necesito?", { section: "armado", gpuId: "rtx-5070ti", res: 1 })); assert(/Placa elegida/.test(arm) && /Total estimado/.test(arm));
    assert(/Elegí una placa/.test(txt(await A.ask("¿qué fuente necesito?", { section: "armado" }))));
    assert(/Respuestas|Usos/.test(txt(await A.ask("por qué me recomendó eso", { section: "encontra", answers: { usos: ["oficina"], budget: 900000 } }))));
    assert.notDeepStrictEqual(A.suggestions({ section: "comparar" }), A.suggestions({ section: "armado" }));
    assert(A.suggestions({ section: "precios", ids: ["ec0ca5a4de"] })[0].includes("pesa"));
  });
  await t("pedido vago: pregunta antes de recomendar; luego recomienda solo productos del catálogo", async () => {
    const B = mk(); const urls = new Set(PR.flatMap(g => g.offers.map(o => o.url)));
    let r = await B.ask("quiero jugar", { section: "encontra" }); assert(/qué juegos/.test(txt(r)) && r.follow.length);
    r = await B.ask("Valorant y Fortnite", {}); assert(/presupuesto/.test(txt(r)));
    // act. 54: el mínimo sube de $2.030.000 a $2.070.000 porque el armado prefiere una placa B (no la de entrada) si cuesta hasta 40 % más
    // act. 55 (juez 2): «competitivo» ya no pide 100 FPS en juegos AAA: con RX 6600 + Ryzen 5 5600 alcanza ($1.235.000 en el catálogo de prueba).
    // Con menos presupuesto se muestra esa opción diciendo cuánto se pasa, más una alternativa que sí entra, cada una con su enlace.
    r = await B.ask("tengo 1.000.000 pesos", {}); const low = txt(r);
    assert(/no encontré un equipo/.test(low) && /\$1\.235\.000 \(te pasás \$235\.000\)/.test(low) && /Dentro de tu presupuesto/.test(low), "presupuesto insuficiente: da la opción más barata y cuánto se pasa: " + low);
    assert(r.links.length >= 2 && /^encontra\.html\?uso=gaming_comp/.test(r.links[0].href), JSON.stringify(r.links));
    const r6 = txt(await B.ask("y con 600.000?", {})); assert(/Con \$600\.000/.test(r6) && /te pasás \$635\.000/.test(r6), "el presupuesto nuevo reemplaza al anterior: " + r6);
    const B2 = mk(); await B2.ask("quiero jugar", {}); await B2.ask("Valorant y Fortnite", {}); r = await B2.ask("presupuesto 3 millones", {}); const s = txt(r); assert(/opciones/.test(s) && /\$/.test(s), s);
    const prices = [...s.matchAll(/\$([\d.]+)/g)].map(m => +m[1].replace(/\./g, "")); assert(prices.length && prices.every(p => p <= 3000000), "respeta el presupuesto: " + prices);
    assert(/^encontra\.html\?uso=gaming_comp,gaming_casual&res=1080&b=3000000&ver=1$/.test(r.links[0].href), r.links[0].href);   // act. 55: abre el recomendador ya respondido
    const C2 = mk(); await C2.ask("quiero una notebook para estudiar", {}); r = await C2.ask("no sé", {}); assert(/opciones|encontré/.test(txt(r)));
  });
  await t("compatibilidad: con el socket del fabricante responde sí o no; sin modelo, guía general", async () => {
    // act. 52: antes daba solo la guía general; ahora usa el socket del fabricante (hardware.json) y el del chipset
    let r = await A.ask("¿un Ryzen 5 5600 va con una B650?", {}); assert(/^No/.test(txt(r)) && /AM4/.test(txt(r)) && /AM5/.test(txt(r)), txt(r));
    r = await A.ask("¿es compatible una placa con este gabinete?", {}); assert(r.basis === "gen" && /socket/i.test(txt(r)) && /confirmá/.test(txt(r)), txt(r));
  });
  await t("etapa 11: la IA solo reinterpreta la pregunta; los datos siguen saliendo de las reglas", async () => {
    assert.strictEqual(A.endpoint, null);
    const calls = [];
    const fake = (out, status = 200) => async (u, o) => { calls.push(JSON.parse(o.body)); if (out instanceof Error) throw out; return { ok: status === 200, status, json: async () => ({ q: out }) }; };
    const H = [{ r: "user", c: "cuanto sale la rtx 5060" }, { r: "assistant", c: "La RTX 5060 está desde …" }];
    // seguimiento en una conversación: se pide la interpretación y se responde con el catálogo
    let B = mk({ assistant: { endpoint: "https://proxy.invalid/ask" } }, { fetch: fake("cuánto sale la rtx 5060 ti") });
    let r = await B.ask("y la ti?", {}, H.concat({ r: "user", c: "y la ti?" }));
    assert.strictEqual(calls.length, 1); assert.deepStrictEqual(Object.keys(calls[0]).sort(), ["history", "q"]); assert.strictEqual(calls[0].q, "y la ti?"); assert.strictEqual(calls[0].history.length, 2, "no reenvía la pregunta actual");
    assert.strictEqual(r.src, "local"); assert.strictEqual(r.understood, "cuánto sale la rtx 5060 ti"); assert(/5060 Ti/i.test(txt(r)) && /\$/.test(txt(r)), txt(r));
    assert(!JSON.stringify(calls[0]).match(/localStorage|cookie|email|@/i));
    // primera pregunta que las reglas entienden: no se usa la IA
    calls.length = 0; B = mk({ assistant: { endpoint: "https://proxy.invalid/ask" } }, { fetch: fake("otra cosa") });
    r = await B.ask("¿cuánto sale la RTX 5060 Ti 16GB?", {}, [{ r: "user", c: "¿cuánto sale la RTX 5060 Ti 16GB?" }]); assert.strictEqual(calls.length, 0); assert(!r.understood);
    // pregunta suelta que las reglas no entienden: se reinterpreta una vez
    calls.length = 0; B = mk({ assistant: { endpoint: "https://proxy.invalid/ask" } }, { fetch: fake("que es la vram") });
    r = await B.ask("mmm y lo de la memoria de la placa q onda", {}, []); assert(calls.length <= 1); if (calls.length) assert(/VRAM/i.test(txt(r)), txt(r));
    // no desplegada (404): se deja de intentar; caída de red: sigue igual sin avisos
    calls.length = 0; B = mk({ assistant: { endpoint: "https://proxy.invalid/ask" } }, { fetch: fake(null, 404) });
    await B.ask("y la ti?", {}, H); await B.ask("y la super?", {}, H); assert.strictEqual(calls.length, 1); assert.strictEqual(B.aiDown, true);
    B = mk({ assistant: { endpoint: "https://proxy.invalid/ask" } }, { fetch: fake(new Error("red caída")) });
    r = await B.ask("¿cuánto sale la RTX 5060 Ti 16GB?", {}, H); assert.strictEqual(r.src, "local"); assert(!/No pude conectar/.test(txt(r)));
    // si la IA devuelve lo mismo, no se marca como interpretada
    B = mk({ assistant: { endpoint: "https://proxy.invalid/ask" } }, { fetch: fake("¿cuánto sale la RTX 5060 Ti 16GB?") });
    r = await B.ask("¿cuánto sale la RTX 5060 Ti 16GB?", {}, H); assert(!r.understood);
  });
  await t("sin specs.json el asistente igual responde", async () => {
    const X = CT.makeAssistant({ HW, PR: PR0, META, SPECS: null, STORES: null, CFG: {} }, {});
    assert(/no publicó una ficha/.test(txt(await X.ask("peso de la notebook Lenovo Yoga 7", {}))));
    assert(/No tengo información/.test(txt(await X.ask("¿Es confiable GoldenTech?", {}))) || /no tiene|no tengo/i.test(txt(await X.ask("¿Es confiable GoldenTech?", {}))));
  });
  await t("antigüedad: avisa si los datos están viejos", async () => {
    const old = CT.makeAssistant({ HW, PR, META: { updated: new Date(Date.now() - 80 * 36e5).toISOString() }, SPECS, STORES, CFG: {} }, {});
    assert(/más de un día/.test(txt(await old.ask("¿están actualizados los precios?", {}))));
    assert(/hace 3 h/.test(txt(await A.ask("¿cuándo se actualizaron los precios?", {}))));
  });
  /* ---- actualización 49: más preguntas con datos reales ---- */
  await t("act. 49: lo más barato por categoría, con tope, sin usados ni accesorios", async () => {
    const P2 = JSON.parse(JSON.stringify(PR));
    const cpu = P2.find(g => g.category === "procesadores");
    P2.push({ id: "acc1", name: "Grasa Siliconada Pastermax Para CPU", category: "procesadores", offers: [{ store: "Nickhard", price_cash: 1000, stock: true, url: "u", k: "acc1" }] });
    P2.push({ id: "out1", name: "Procesador AMD Ryzen 5 5500 AM4 (OUTLET)", category: "procesadores", offers: [{ store: "Quantum Hardstore", price_cash: 2000, stock: true, url: "u", k: "out1" }] });
    const X = CT.makeAssistant({ HW, PR: P2, META, SPECS, STORES, CFG: {} }, {});
    const r = await X.ask("procesador más barato", {}), s = txt(r);
    assert(/Lo más barato en procesadores/.test(s) && !/Grasa/.test(s) && !/OUTLET/.test(s) && r.basis === "cat", s);
    const precios = P2.filter(g => g.category === "procesadores" && !/grasa|outlet/i.test(g.name)).map(g => X.C.bestOffer(g)).filter(o => o && CT.price(o) && o.stock !== false).map(CT.price).sort((a, b) => a - b);
    assert(s.includes(CT.ARS(precios[0])), "el primero es el más barato real");
    const tope = txt(await X.ask("procesador más barato hasta 50 mil", {}));
    assert(/hasta \$50\.000/.test(tope), "«50 mil» son 50.000, no 50 millones: " + tope);
    assert(/OUTLET/.test(txt(await X.ask("procesador outlet más barato", {}))), "si pide usados, se incluyen");
    assert(/No encontré/.test(txt(await X.ask("monitor más barato hasta 1000 pesos", {}))));
  });
  await t("act. 49: «A vs B» busca los dos, da la diferencia y enlaza al comparador", async () => {
    const r = await A.ask("Ryzen 5 7600 vs Core i5 14400F", {}), s = txt(r);
    assert(/Ryzen 5 7600/.test(s) && /14400F/.test(s) && /comparar\.html#cat=procesadores&ids=/.test(r.links[0].href), s);
    assert(!(await A.ask("Ryzen 5 7600 vs RTX 9999 Quantum", {})).links.some(l => /comparar/.test(l.href || "")), "si no encuentra uno, no inventa la comparación");
  });
  await t("act. 49: cuotas por producto, primero las sin interés", async () => {
    const P2 = JSON.parse(JSON.stringify(PR)), g = P2.find(x => /RTX 5060 Ti 16GB/i.test(x.name));
    g.offers[0].cuotas = "6 cuotas de $ 200.000"; if (g.offers[1]) g.offers[1].cuotas = "12 cuotas sin interés de $ 90.000"; else g.offers.push(Object.assign({}, g.offers[0], { store: "Otra", cuotas: "12 cuotas sin interés de $ 90.000" }));
    const X = CT.makeAssistant({ HW, PR: P2, META, SPECS, STORES, CFG: {} }, {});
    const s = txt(await X.ask("¿tiene cuotas sin interés la RTX 5060 Ti 16GB?", {}));
    assert(s.indexOf("12 cuotas sin interés") >= 0 && s.indexOf("12 cuotas sin interés") < s.indexOf("6 cuotas"), s);
    assert(/no informa cuotas|Ninguna tienda/.test(txt(await A.ask("cuotas del Ryzen 5 7600", {}))));
  });
  await t("act. 49: historial de precio (mejor precio por día), sin predicciones; se carga solo si se pregunta", async () => {
    const g = PR.find(x => /Ryzen 5 7600/.test(x.name)), k = g.offers[0].k, k2 = (g.offers[1] || {}).k;
    const H = { [k]: [["2026-11-01", 300000], ["2026-11-10", 280000], ["2026-11-20", 290000]] };
    if (k2) H[k2] = [["2026-11-10", 999999]];
    let cargado = 0;
    const X = CT.makeAssistant({ HW, PR, META, SPECS, STORES, CFG: {} }, { loadHistory: async () => { cargado++; return H; } });
    await X.ask("placa de video más barata", {}); assert.strictEqual(cargado, 0, "no baja el historial si no hace falta");
    const s = txt(await X.ask("¿bajó de precio?", { section: "precios", ids: [g.id] }));
    assert.strictEqual(cargado, 1);
    // act. 50: el precio de hoy es el de la ficha (mejor oferta actual), no el último cambio registrado
    assert(/01\/11\/2026/.test(s) && /hasta hoy/.test(s) && /Mínimo registrado/.test(s) && /No predecimos/.test(s), s);
    assert(/no tengo suficientes registros/.test(txt(await X.ask("historial de precio del Ryzen 5 5500", {}))));
  });
  await t("act. 49: sugerencias según la página", async () => {
    const g = PR.find(x => x.category === "procesadores");
    assert(A.suggestions({ section: "precios", ids: [g.id] }).includes("¿Bajó de precio?"));
    assert(A.suggestions({ section: "inicio" }).some(x => /más barata/.test(x)));
  });
  /* ---- actualización 50: correcciones de los jueces ---- */
  await t("act. 50: historial con el último precio conocido de cada tienda (antes daba «subió» cuando había bajado)", async () => {
    const P2 = JSON.parse(JSON.stringify(PR)), g = P2.find(x => /Ryzen 5 7600/.test(x.name));
    g.offers = [{ store: "Compragamer", price_cash: 310000, stock: true, url: "u1", k: "k1" }, { store: "Gezatek", price_cash: 280000, stock: true, url: "u2", k: "k2" }];
    const H = { k1: [["2026-11-01", 300000], ["2026-11-20", 310000]], k2: [["2026-11-05", 280000]] };
    const X = CT.makeAssistant({ HW, PR: P2, META: { updated: "2026-11-27T19:00+00:00" }, SPECS, STORES, CFG: {} }, { loadHistory: async () => H });
    const s = txt(await X.ask("¿bajó de precio?", { section: "precios", ids: [g.id] }));
    assert(/hasta hoy \(\$280\.000\) bajó un 7%/.test(s) && /Hoy está en el precio más bajo/.test(s) && !/subió/.test(s), s);
  });
  await t("act. 50: mejor oferta = stock confirmado antes que «sin confirmar», aunque sea más cara", async () => {
    const C2 = CT.create(HW, PR, META);
    const g = { offers: [{ store: "XT-PC", price_cash: 100, stock: null }, { store: "Compragamer", price_cash: 120, stock: true }, { store: "Otra", price_cash: 90, stock: false }] };
    assert.strictEqual(C2.bestOffer(g).store, "Compragamer");
    assert.strictEqual(C2.bestOffer({ offers: [{ store: "XT-PC", price_cash: 100, stock: null }] }).store, "XT-PC", "si no hay otra, se usa la sin confirmar");
    const C3 = CT.create(HW, PR, { stores: { Fullh4rd: { ok: false } } });
    assert.strictEqual(C3.bestOffer({ offers: [{ store: "Fullh4rd", price_cash: 90, stock: true }, { store: "Gezatek", price_cash: 95, stock: true }] }).store, "Gezatek", "tienda que no responde va después");
  });
  await t("act. 50: placa de video según presupuesto responde con placas (no con una PC entera)", async () => {
    const s = txt(await A.ask("qué placa de video me conviene para jugar en 1080p con 5 millones", {}));
    assert(/placas de video más rápidas en 1080p que entran en \$5\.000\.000/.test(s) && !/PC armada/i.test(s), s);
  });
  await t("act. 50: «¿es compatible con DDR4?» y «¿trae cooler?» sobre el producto abierto", async () => {
    const g = PR.find(x => /Ryzen 5 7600/.test(x.name) && x.category === "procesadores");
    const s = txt(await A.ask("¿es compatible con DDR4?", { section: "precios", ids: [g.id] }));
    assert(/No: según el fabricante/.test(s) && /DDR5/.test(s), s);
    const c = txt(await A.ask("¿tiene cooler?", { section: "precios", ids: [g.id] }));
    assert(/título de la tienda/.test(c) && !/Cable/.test(c), c);
  });
  await t("act. 51: «más barato» respeta el modelo; «qué mejoro» va a Actualizar; presupuesto sin puntos; salir del bucle", async () => {
    const C1 = mk();
    const r = txt(await C1.ask("RTX 5060 Ti más barata", {})); assert(/5060 Ti/i.test(r) && !/GT 210|GT 710|GTX 1650/i.test(r), r);
    const u = await C1.ask("tengo Ryzen 5 3600 y GTX 1660, ¿qué mejoro?", {}); assert(u.links.some(l => /^actualizar\.html#t=/.test(l.href)) && /Ryzen 5 3600/.test(txt(u)), txt(u));
    assert(/presupuesto/.test(txt(await C1.ask("quiero una pc para jugar a cyberpunk", {}))));
    const v = txt(await C1.ask("¿qué es la VRAM?", {})); assert(/VRAM/.test(v) && !/presupuesto aproximado/.test(v), "no insiste con el presupuesto: " + v);
    const b = txt(await C1.ask("800000", {})); assert(/\$800\.000/.test(b), "toma 800000 como presupuesto: " + b);
  });
  await t("act. 50: «A vs B» con chips conocidos compara piezas de la misma categoría", async () => {
    const r = await A.ask("Ryzen 5 7600 vs Ryzen 7 7800X3D", {});
    assert(/comparar\.html#cat=procesadores/.test((r.links[0] || {}).href || ""), txt(r));
  });
  /* ---- act. 55 (jueces 1 y 2): recomendador y asistente para alguien sin conocimientos técnicos ---- */
  await t("act. 55: el presupuesto no sale de «cs2», «240 fps», «1440p» ni «16 gb»; uno nuevo reemplaza al anterior", async () => {
    const r1 = txt(await mk().ask("pc para cs2 con 1.200.000", {})); assert(/Con \$1\.200\.000/.test(r1) && !/No tengo ese dato/.test(r1), r1);
    const r2 = txt(await mk().ask("pc para valorant y cs2 a 240 fps con 1200000", {})); assert(/Con \$1\.200\.000/.test(r2) && !/FPS \(cuadros/.test(r2), r2);
    const r3 = txt(await mk().ask("pc con 16 gb de ram para jugar fortnite, 650 w, tengo 900 mil", {})); assert(/Con \$900\.000/.test(r3), r3);
    const X = mk(); await X.ask("pc para cs2 con 2 palos", {}); const r4 = txt(await X.ask("pc para cs2 con 1.200.000", {})); assert(/Con \$1\.200\.000/.test(r4) && !/\$2\.000\.000/.test(r4), r4);
  });
  await t("act. 55: «fortnite y warzone, tengo 1 palo»: avisa cuánto se pasa la opción que cumple y que Warzone necesita placa de video", async () => {
    const r = await mk().ask("fortnite y warzone, tengo 1 palo", {}), s = txt(r);
    assert(/Con \$1\.000\.000/.test(s) && /te pasás \$\d/.test(s) && /Warzone[^.]*NO andan bien sin placa de video/.test(s), s);
    assert(!/3400g/i.test(s), "ya no propone el Ryzen 5 3400G con 8 GB: " + s);
    assert(r.links.every(l => l.href) && r.links.length >= 3, "cada equipo sugerido tiene su enlace: " + JSON.stringify(r.links));
  });
  await t("act. 55: «¿qué le cambio / qué le pongo / qué le agrego?» va a «¿Qué actualizar?» con el equipo y sin la pregunta", async () => {
    const u = await mk().ask("tengo un ryzen 5 3600 y una 1660 super, que le cambio?", {});
    assert(/Ryzen 5 3600 y GeForce GTX 1660 SUPER/.test(txt(u)) && u.links[0].href === "actualizar.html#t=" + encodeURIComponent("ryzen 5 3600 y una 1660 super"), txt(u) + u.links[0].href);
    const g = await mk().ask("tengo un i5 de hace unos años y 8 de ram, que le agrego?", {});
    assert(/i5 sin el modelo exacto/.test(txt(g)) && /8 GB de RAM/.test(txt(g)) && /^actualizar\.html#t=/.test(g.links[0].href), txt(g));
    assert(/actualizar/.test(mk().local("que le pongo a mi pc?", {}).links[0].href));
  });
  await t("act. 55: preguntas de consejo se contestan con texto, no con un producto", async () => {
    const a = await mk().ask("me conviene armarla o comprar una ya armada?", {}), s = txt(a);
    assert(/PC ya armada/.test(s) && /Por piezas/.test(s) && !/\$\d/.test(s) && a.basis === "gen", s);
    assert(/escritorio/.test(txt(await mk().ask("notebook o pc de escritorio, que me conviene?", {}))));
    const nv = txt(await mk().ask("que es mejor nvidia o amd?", {})); assert(/DLSS/.test(nv) && !/\$\d/.test(nv), nv);
  });
  await t("act. 55: «placa para 1440p» es placa de video y las de 8 GB pierden puesto; «de 16» elige la de 16 GB", async () => {
    const r = txt(await mk().ask("placa para 1440p con 1 millon", {}));
    assert(/placas de video más rápidas en 1440p/.test(r) && /8 GB: puede quedar corta/.test(r) && /más de 8 GB que entra es la GeForce RTX 3060 12GB/.test(r), r);
    const v = txt(await mk().ask("cuanto sale la 5060 ti de 16?", {})); assert(/RTX 5060 Ti 16GB/.test(v) && /\$1\.010\.000/.test(v), v);
  });
  await t("act. 56: modelo sin stock nuevo («rtx 4060»): lo dice primero, ofrece la de outlet y una nueva que rinde igual, y el botón coincide", async () => {
    const P2 = JSON.parse(JSON.stringify(PR)).filter(g => !(g.category === "placas-de-video" && /rtx ?4060(?! ?ti)/i.test(g.name)));
    const off = (store, p, stock) => ({ store, url: "https://ejemplo.invalid/" + store + "/" + p, price_cash: p, price_list: p, stock });
    P2.push({ id: "z4060a", name: "Placa de Video Gigabyte GeForce RTX 4060 8GB Eagle OC", category: "placas-de-video", offers: [off("Dinobyte", 620000, false)] },
      { id: "z4060b", name: "Placa de Video MSI GeForce RTX 4060 8GB Ventus 2X", category: "placas-de-video", offers: [off("Dinobyte", 700000, false)] },
      { id: "z4060o", name: "Placa de Video Zotac RTX 4060 8GB - Outlet", category: "placas-de-video", offers: [off("NET Gaming", 764100, null)] });
    const r = await CT.makeAssistant({ HW, PR: P2, META, SPECS, STORES, CFG: {} }, {}).ask("cuanto sale la rtx 4060", {}), s = txt(r);
    assert(/ninguno figura con stock/.test(s) && /Encontré 2 productos/.test(s), s);
    assert(/outlet o usada que figura disponible: .*Zotac.*\$764\.100 en NET Gaming/.test(s) && /menos garantía/.test(s), s);
    assert(/más barata que hoy rinde igual o más/.test(s), s);
    assert(!r.links.some(l => /Ver en la tienda más barata/.test(l.label)) && r.links.some(l => l.href === "producto.html?id=z4060o"), JSON.stringify(r.links));
    const ok = await mk().ask("cuanto sale la rtx 5060 ti 16gb", {});   // con stock: el botón lleva a la primera de la lista
    const first = (ok.blocks.find(b => b.items) || { items: [""] }).items[0], lk = ok.links.find(l => /tienda más barata/.test(l.label));
    if (lk) assert(first.includes(lk.href.split("/")[3]) || /Compragamer/.test(first), first + " / " + lk.href);
  });
  await t("revisión 16/12 (jueces): «600 mil placa para jugar» rankea placas por rendimiento, no arma una PC; el equipo coincide con Encontrá", async () => {
    const r = await mk().ask("600 mil placa para jugar", {}), s = txt(r);
    assert(/placas de video más rápidas en 1080p que entran en \$600\.000/.test(s) && !/no encontré un equipo/i.test(s), s);
    const precios = (r.blocks.find(b => b.items) || { items: [] }).items.map(i => Number((i.match(/\$([\d.]+)/) || [0, "0"])[1].replace(/\./g, "")));
    assert(precios.length && precios.every(v => v > 0 && v <= 600000), JSON.stringify(precios));
    assert(!/usad|outlet/i.test(s), "no recomienda usadas: " + s);
    const pm = txt(await mk().ask("placa madre para jugar con 200 mil", {})); assert(!/placas de video más rápidas/.test(pm), pm);
    const B = mk(); const q1 = txt(await B.ask("quiero una pc para jugar con 1.500.000", {})); assert(/qué juegos/.test(q1), q1);
    const r2 = await B.ask("exigentes", {}), s2 = txt(r2);
    const C = CT.create(HW, PR, META, SPECS); CT.makeFinder(C);
    const R = C.recommend({ usos: ["gaming_pesado"], tipo: null, budget: 1500000, res: "1080", portable: null, enfoque: null });
    const top = [].concat(...R.sections.map(x => x.picks || []))[0];
    if (top && top.c) { const nm = (top.c.g && top.c.g.name) || (top.c.parts && top.c.parts.gpu && top.c.parts.gpu.name) || ""; if (nm) assert(s2.includes(nm.slice(0, 25)) || r2.links.some(l => l.href.includes("b=1500000")), "asistente y Encontrá no coinciden: " + nm + " / " + s2); }
    assert(r2.links.some(l => /encontra\.html\?.*b=1500000/.test(l.href)), JSON.stringify(r2.links));
  });
  // auditoría 18/12 · K7: el widget usa el catálogo liviano (data/cat/_lista.json) y no products.json; mismas respuestas
  await t("catálogo liviano: mismas respuestas, enlaces desde la parte del producto e historial a pedido", async () => {
    const AL = CT.assistLight;
    // armar el liviano como build_data.lista_file: sin enlaces, sin claves de historial, sin campos vacíos
    const lite = { v: 1, g: JSON.parse(JSON.stringify(PR)).map(g => { const e = {}; for (const k of ["id", "name", "category", "brand", "image", "image_fb", "chg", "low", "dif", "spec"]) if (g[k] != null && g[k] !== false && g[k] !== "") e[k] = g[k];
      e.offers = g.offers.map(o => { const x = { store: o.store, price_cash: o.price_cash, price_list: o.price_list }; if (o.stock != null) x.stock = o.stock; for (const k of ["cuotas", "chg", "anom", "low"]) if (o[k]) x[k] = o[k]; return x; }); return e; }) };
    const L = AL.mark(lite); assert(L && AL.isLight(L) && !AL.isLight(PR), "marca de enlace en cada oferta");
    assert.strictEqual(AL.mark({ g: [] }), null); assert.strictEqual(AL.mark(null), null);
    const DET = require("../site/js/detail.js"); ["a1", "rtx-4060", "x"].forEach(id => assert.strictEqual(AL.shardUrl(id), DET.shardUrl(id)));
    const full = mk(), lig = CT.makeAssistant({ HW, PR: L, META, SPECS, STORES, CFG: {} }, { loadHistory: async () => { AL.fill(L, PR); return {}; } });
    const parts = id => ({ v: 1, g: { [id]: PR.find(g => g.id === id) } });
    for (const q of ["¿cuánto sale la RTX 5060 Ti 16GB?", "precio RTX 5090 ASTRAL", "qué es la VRAM", "mother para ryzen 5 7600", "fuente para una rtx 4070", "PC para jugar con 1.500.000"]) {
      const a = await full.ask(q, {}), b = await lig.ask(q, {});
      await AL.fixLinks(b, L, async id => parts(id));
      assert.strictEqual(txt(b), txt(a), "mismo texto: " + q);
      assert.deepStrictEqual((b.links || []).map(l => [l.label, l.href]), (a.links || []).map(l => [l.label, l.href]), "mismos botones: " + q);
    }
    // sin la parte del producto, el botón va a su ficha (nunca a la marca interna)
    const r = { links: [{ label: "Ver en la tienda más barata", href: L[0].offers[0].url }] };
    await AL.fixLinks(r, L, async () => null); assert.strictEqual(r.links[0].href, "producto.html?id=" + encodeURIComponent(L[0].id));
    // historial: al pedirlo se completan las claves de las ofertas
    await lig.ask("el ryzen 5 7600 bajó de precio?", {});
    const g0 = L.find(g => g.offers.length), f0 = PR.find(g => g.id === g0.id);
    assert.strictEqual(g0.offers[0].k, f0.offers[0].k, "clave de historial completada");
    assert(/^https?:/.test(g0.offers[0].url), "enlace real completado");
  });
  console.log(n + " pruebas del asistente OK");
})();
