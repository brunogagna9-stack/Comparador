/* Mejoras del 27/12/2026 (ayudante k2): pruebas sin navegador.
   - 12: «¿Precio mal?» solo dice «¡Gracias!» cuando la planilla confirma que lo guardó (como SuperBarato).
   - 10: el service worker usa lo guardado si la red no contesta en 3 s, y si contesta a tiempo usa la red.
   - 10: buscar desde el encabezado baja solo las categorías donde hay coincidencias (o el catálogo entero si no conviene).
   - 8: enlaces a la página fija producto-<id>.html cuando está publicada. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const site = f => fs.readFileSync(path.join(__dirname, "..", "site", f), "utf8");

(async () => {
  // ---- 12: respuesta del Apps Script ----
  const DET = require("../site/js/detail.js");
  const res = (okHttp, body) => ({ ok: okHttp, json: async () => { if (body === undefined) throw new Error("sin JSON"); return body; } });
  const data = t => ({ tipo: "sugerencia", nombre: "Aviso de precio", texto: t });
  let seen = null;
  const r1 = await DET.repSend("https://script.google.com/x", data("aviso uno"), async (u, o) => { seen = o; return res(true, { ok: true }); }, 1e9);
  ok(r1 === true && /¡Gracias!/.test(DET.repMsg(r1)), "guardado: dice ¡Gracias!");
  ok(seen && seen.method === "POST" && !("mode" in seen), "ya no se manda «a ciegas» (sin no-cors): se puede leer la respuesta");
  const r2 = await DET.repSend("u", data("aviso dos"), async () => res(true, { ok: false }), 1e9);
  ok(r2 === false && !/Gracias/.test(DET.repMsg(r2)) && /No pudimos guardarlo/.test(DET.repMsg(r2)), "la planilla dice que no: no agradece");
  const r3 = await DET.repSend("u", data("aviso tres"), async () => { throw new TypeError("Failed to fetch"); }, 1e9);
  ok(r3 === null && /no pudimos confirmar/.test(DET.repMsg(r3)), "sin respuesta legible: «lo mandamos, pero no pudimos confirmar»");
  const r4 = await DET.repSend("u", data("aviso cuatro"), async () => res(true), 1e9);
  ok(r4 === null, "respuesta que no es JSON: sin confirmar");
  const r5 = await DET.repSend("u", data("aviso cinco"), async () => res(false, { ok: true }), 1e9);
  ok(r5 === false, "error HTTP: no se guardó");
  const r6 = await DET.repSend("u", data("aviso seis"), async () => res(true, { ok: false, limite: true }), 1e9);
  ok(r6 && /muchos avisos/.test(DET.repMsg(r6)), "límite de envíos del Apps Script: lo dice");
  const r7 = await DET.repSend("u", data("aviso uno"), async () => res(true, { ok: true }), 1e9 + 5000);
  ok(r7 && /Esperá un momento/.test(DET.repMsg(r7)), "el mismo aviso otra vez enseguida no se manda dos veces");
  const r8 = await DET.repSend("u", data("aviso dos"), async () => res(true, { ok: true }), 1e9 + 5000);
  ok(r8 === true, "si no se había guardado, se puede reintentar enseguida");
  const det = site("js/detail.js");
  ok(!/mode: "no-cors"/.test(det) && det.includes("msg.textContent = DET.repMsg(r);"), "el formulario usa la respuesta");

  // ---- 10: service worker con tiempo límite ----
  const swSrc = site("sw.js");
  ok(/const VER = "kyra-v10"/.test(swSrc), "versión nueva del service worker");
  function swRun(netDelay, netFail, cached) {
    const store = new Map(cached ? [["https://k.test/index.html", "guardado"]] : []);
    const cache = { match: async (r) => { const k = typeof r === "string" ? "https://k.test/" + r : r.url.split("?")[0]; return store.has(k) ? store.get(k) : undefined; },
      put: async (r, v) => { store.set(r.url, v); }, addAll: async () => null };
    const timers = [];
    const ctx = { self: { addEventListener: (t, f) => { ctx["on" + t] = f; }, location: { origin: "https://k.test" }, skipWaiting() {}, clients: { claim() {} } },
      caches: { open: async () => cache, keys: async () => [], delete: async () => true }, URL, Promise, console,
      setTimeout: (f, ms, ...a) => { timers.push(ms); return setTimeout(f, ms === 3000 || ms === 4000 ? 30 : ms, ...a); }, clearTimeout,
      fetch: () => new Promise((ok2, ko) => setTimeout(() => netFail ? ko(new TypeError("offline")) : ok2({ ok: true, type: "basic", clone() { return "nuevo"; }, body: "red" }), netDelay)) };
    vm.createContext(ctx); vm.runInContext(swSrc, ctx);
    return new Promise(done => {
      const waits = [];
      const ev = { request: { method: "GET", url: "https://k.test/index.html", mode: "navigate" }, respondWith: p => p.then(r => done({ r, timers, store, waits })), waitUntil: p => waits.push(p) };
      ctx.onfetch(ev);
    });
  }
  let s = await swRun(5, false, true);
  ok(s.r.body === "red", "red rápida: se usa la red, como siempre");
  s = await swRun(200, false, true);
  ok(s.r === "guardado" && s.timers.includes(3000), "red que no contesta en 3 s: se muestra lo guardado");
  await Promise.all(s.waits); ok(s.store.get("https://k.test/index.html") === "nuevo", "y cuando llega la red, se guarda para la próxima");
  s = await swRun(200, false, false);
  ok(s.r.body === "red", "sin nada guardado se sigue esperando a la red");
  s = await swRun(5, true, true);
  ok(s.r === "guardado", "sin conexión: lo guardado, al instante");

  // ---- 10: búsqueda por categorías (productos.html) ----
  const html = site("productos.html");
  const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, "no encontré " + from); return html.slice(a, b); };
  const code = cut("const nrm=s=>", "/* K5: con un modelo") + cut("let QSUB=null;", "let BOUND=false;");
  const mk = (rows, cats) => {
    const asked = [];
    const c = { CATS: { "placas-de-video": 1, notebooks: 1, mouses: 1, procesadores: 1 }, DATA: [], HIST: null, TOT: null, setupData() { c.setup = true; }, console,
      j: async u => { asked.push(u); if (u === "data/buscar.json") return { v: 3, rows }; const k = u.match(/^data\/cat\/(.+)\.json$/); return k && cats[k[1]] ? cats[k[1]] : null; } };
    vm.createContext(c); vm.runInContext(code + ";this.qSubset=qSubset;this.getS=()=>({DATA,QSUB,TOT,HIST});", c); return { c, asked };
  };
  const rows = [["", "Placa de Video ASUS RTX 4060 8GB", "placas-de-video", 1, 500, 2], ["", "Notebook Lenovo RTX4060 16GB", "notebooks", 1, 1500, 1],
    ["", "Mouse Logitech M280 Inalámbrico", "mouses", 1, 10, 2], ["", "Mouse Genius", "mouses", 1, 9, 1], ["", "Ryzen 5 5600", "procesadores", 1, 100, 3],
    ...Array.from({ length: 20 }, (_, i) => ["", "Mouse relleno " + i, "mouses", 0, 5, 1])];
  const cats = { "placas-de-video": { g: [{ id: "p1", name: "Placa de Video ASUS RTX 4060 8GB" }], t: { todos: 25, bajaron: 1, subieron: 2 } },
    notebooks: { g: [{ id: "n1", name: "Notebook Lenovo RTX4060 16GB" }], t: { todos: 25 } }, mouses: { g: [{ id: "m1" }] }, procesadores: { g: [{ id: "c1" }] } };
  let T = mk(rows, cats);
  ok(await T.c.qSubset("rtx 4060") === true, "«rtx 4060» cae en 2 categorías chicas: se usan sus archivos");
  let st = T.c.getS();
  ok(T.asked.includes("data/cat/placas-de-video.json") && T.asked.includes("data/cat/notebooks.json") && !T.asked.some(u => /_lista|mouses|procesadores/.test(u)), "baja solo esas categorías");
  ok(st.DATA.length === 2 && st.QSUB.q === "rtx 4060" && st.QSUB.cats.has("notebooks") && st.TOT.todos === 25 && T.c.setup, "datos y totales listos");
  T = mk(rows, cats);
  ok(await T.c.qSubset("inalambrico") === false, "«inalambrico» cae en mouses, que es más del 30 % de los productos: catálogo entero");
  T = mk(rows, cats);
  ok(await T.c.qSubset("rtx4060 tipeo mal zzz") === false && !T.asked.some(u => /cat\//.test(u)), "sin coincidencias: catálogo entero (para los parecidos)");
  T = mk(rows, { notebooks: cats.notebooks });
  ok(await T.c.qSubset("rtx 4060") === false, "si falla un archivo de categoría: catálogo entero");
  T = mk([["", "Algo RTX 4060", "../../x", 0, 1, 1]], cats);
  ok(await T.c.qSubset("rtx 4060") === false, "categoría desconocida o rara: no se arma una dirección con ella");
  ok(html.includes('if(QSUB&&!FULL&&(S.q.trim()!==QSUB.q||(S.cat&&!QSUB.cats.has(S.cat))))'), "otra búsqueda u otra categoría bajan el catálogo entero");
  ok(html.includes('test(location.search)&&document.referrer.indexOf(location.origin+"/")===0?["data/buscar.json","data/stores.json"]'), "con solo ?q= y viniendo del sitio, el índice se pide apenas abre la página");
  ok(html.includes('document.referrer.startsWith(location.origin+"/")&&await qSubset('), "con un enlace de afuera, el catálogo entero como antes");

  // ---- 8: enlaces a la página fija ----
  const lay = site("js/layout.js");
  const fx = lay.match(/window\.knFicha = id => .*;/)[0];
  const w = { KN_FICHAS: false }; vm.createContext({ window: w, encodeURIComponent }); vm.runInContext(fx, vm.createContext({ window: w, encodeURIComponent }));
  ok(w.knFicha("rtx-4060-asus") === "producto.html?id=rtx-4060-asus", "sin la marca «fichas» en meta.json: producto.html?id=");
  w.KN_FICHAS = true;
  ok(w.knFicha("rtx-4060-asus") === "producto-rtx-4060-asus.html", "con páginas fijas publicadas: producto-<id>.html");
  ok(w.knFicha("Raro/../x") === "producto.html?id=Raro%2F..%2Fx", "id que no sirve de nombre de archivo: producto.html?id=");
  ok(DET.url("a b&c") === "producto.html?id=a%20b%26c", "en las pruebas (sin layout.js) DET.url queda como antes");
  for (const f of ["js/quickview.js", "js/search.js", "js/assistant.js"]) ok(/root\.knFicha \? root\.knFicha\(id\)/.test(site(f)), f + " usa la página fija");
  ok((site("index.html").match(/window\.knFicha\?knFicha\(g\.id\)/g) || []).length === 2, "portada: bajas y destacados");

  console.log(`mejoras 27/12 (k2): ${n} pruebas OK`);
})().catch(e => { console.error(e); process.exit(1); });
