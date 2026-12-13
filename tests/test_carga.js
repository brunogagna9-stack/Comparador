/* Act. 55 (juez de rendimiento): qué baja cada camino de «Productos» y el cargador del asistente.
   No hay navegador en las pruebas: se sacan del HTML las funciones que deciden qué se pide (part, oldFull, detail,
   loadFull, loadFollowed) y se corren con un fetch de mentira que anota cada dirección pedida. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "site/productos.html"), "utf8");
const detJs = fs.readFileSync(path.join(ROOT, "site/js/detail.js"), "utf8");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, "no encontré " + from); return html.slice(a, b); };
const CODE = [
  "const DET={};" + detJs.match(/DET\.SHARDS = .*\n.*\n.*\n/)[0],
  cut("const PART={}", "function openModal("),
  cut("function loadFull(){", "/* act. 55: con productos seguidos"),
  cut("function loadFollowed(){", "/* act. 44: con la primera página"),
].join("\n");

function page(files, extra) {
  const asked = [];
  const ctx = {
    console, Promise, Object, Array, JSON, String,
    j: async (u, d) => { asked.push(u); await null; return Object.prototype.hasOwnProperty.call(files, u) ? JSON.parse(JSON.stringify(files[u])) : d; },
    asked,
  };
  vm.createContext(ctx);
  vm.runInContext(`let DATA=[],HIST={},FOLLOW={},BOUND=true,FULL=false,FULLP=null,INI={},TOT=null,ALERTS=0,RENDERS=0;
    const setupData=()=>{},render=()=>{RENDERS++},alertBox=()=>{ALERTS++};
    ${CODE}
    this.T={get DATA(){return DATA},set DATA(v){DATA=v},get HIST(){return HIST},get FULL(){return FULL},set FOLLOW(v){FOLLOW=v},
      get FOLG(){return FOLG},get ALERTS(){return ALERTS},detail,loadFull,loadFollowed,shardUrl:DET.shardUrl};`, ctx);
  Object.assign(ctx.T, extra || {});
  return ctx;
}
const prod = (id, k, url) => ({ id, name: "P " + id, category: "mouses", offers: [{ store: "A", url, k, price_cash: 100 }] });

(async () => {
  // armar un sitio de mentira: tres productos, cada uno en su parte
  const ids = ["a1", "b2", "c3"];
  const ctx0 = page({});
  const url = id => ctx0.T.shardUrl(id);
  const files = {};
  for (const id of ids) { const u = url(id); files[u] = files[u] || { v: 1, g: {}, h: {} }; files[u].g[id] = prod(id, "k" + id, "https://tienda/" + id); files[u].h["k" + id] = [["2026-12-01", 100]]; }
  files["data/cat/_lista.json"] = { v: 1, g: ids.map(id => ({ id, name: "P " + id, category: "mouses", offers: [{ store: "A", price_cash: 100, price_list: null }] })) };
  files["data/products.json"] = ids.map(id => prod(id, "k" + id, "https://tienda/" + id));
  files["data/history.json"] = Object.fromEntries(ids.map(id => ["k" + id, [["2026-12-01", 90]]]));
  ok(/^data\/p512\/\d{2,3}\.json$/.test(url("a1")), "la parte vive en data/p512/");

  // 1) vista rápida con la parte: trae el producto completo (con enlaces) y SOLO su historial; nunca history.json
  let c = page(files);
  let g = await c.T.detail("a1");
  ok(g && g.offers[0].url === "https://tienda/a1", "producto completo desde la parte");
  ok(JSON.stringify(Object.keys(c.T.HIST)) === '["ka1"]', "solo el historial de ese producto: " + JSON.stringify(c.T.HIST));
  ok(c.asked.length === 1 && c.asked[0] === url("a1"), "un solo pedido: " + c.asked);
  await c.T.detail("a1");
  ok(c.asked.length === 1, "la segunda vez no se vuelve a pedir");
  ok(!c.asked.some(u => /history|products/.test(u)), "ni history.json ni products.json");

  // 2) la parte existe pero ya no trae el producto: null, sin bajar el catálogo entero
  let otro = null;
  for (let i = 0; !otro; i++) if (url("x" + i) === url("a1")) otro = "x" + i;   // otro id que cae en la misma parte que a1
  c = page(files);
  ok(await c.T.detail(otro) === null, "producto que no está en su parte");
  ok(JSON.stringify(c.asked) === JSON.stringify([url("a1")]), "no baja el catálogo por un producto que no está: " + c.asked);

  // 3) sitio sin regenerar (no hay partes): respaldo con products.json + history.json, como antes
  const old = { "data/products.json": files["data/products.json"], "data/history.json": files["data/history.json"] };
  c = page(old);
  g = await c.T.detail("b2");
  ok(g && g.id === "b2" && c.T.HIST.kb2 && c.T.HIST.kb2[0][1] === 90, "respaldo: producto e historial del catálogo completo");
  ok(c.asked.includes("data/products.json") && c.asked.includes("data/history.json"), "respaldo pide los dos archivos");
  await c.T.detail("c3");
  ok(c.asked.filter(u => u === "data/history.json").length === 1, "el respaldo se baja una sola vez");
  ok(c.asked[0] === url("b2"), "pidió la parte primero");

  // 4) buscar / filtrar: catálogo liviano, nunca history.json
  c = page(files);
  await c.T.loadFull();
  ok(c.T.FULL && c.T.DATA.length === 3 && !c.T.DATA[0].offers[0].url, "catálogo liviano cargado");
  ok(c.asked.length === 1 && c.asked[0] === "data/cat/_lista.json", "solo _lista.json: " + c.asked);
  await c.T.loadFull();
  ok(c.asked.length === 1, "una sola vez");
  // sin _lista.json (sitio sin regenerar): products.json, y tampoco history.json
  c = page(old);
  await c.T.loadFull();
  ok(c.T.FULL && c.T.DATA[0].offers[0].url, "respaldo: products.json");
  ok(JSON.stringify(c.asked) === '["data/cat/_lista.json","data/products.json"]', "sin history.json: " + c.asked);

  // 5) seguidos en la primera página: solo las partes de esos productos, y el aviso se actualiza
  c = page(files);
  c.T.FOLLOW = { a1: { price: 120 }, c3: { price: 50 } };
  c.T.DATA = [];
  c.T.loadFollowed();
  await new Promise(r => setTimeout(r, 20));
  ok(c.T.FOLG.a1 && c.T.FOLG.c3 && c.T.ALERTS === 1, "seguidos traídos de sus partes");
  ok(c.asked.every(u => u.startsWith("data/p512/")) && c.asked.length <= 2, "solo partes: " + c.asked);
  // muchos seguidos: el catálogo liviano de una vez
  c = page(files);
  c.T.FOLLOW = Object.fromEntries(Array.from({ length: 30 }, (_, i) => ["x" + i, { price: 1 }]));
  c.T.loadFollowed();
  await new Promise(r => setTimeout(r, 20));
  ok(JSON.stringify(c.asked) === '["data/cat/_lista.json"]', "más de 24 seguidos: _lista.json: " + c.asked);

  // 6) cargador del asistente: el botón está desde el principio y el asistente se baja recién al tocarlo
  await asistente();

  // 7) act. 56: el buscador baja las fotos por partes, con la misma cuenta que build_data.py (search_img_part)
  {
    const asked = [], parts = { "097": { a: "https://x/a.jpg" } };
    const sx = { fetch: u => { asked.push(u); const k = (u.match(/bi256\/(\d{3})\.json$/) || [])[1]; return Promise.resolve({ ok: !!parts[k], json: async () => parts[k] }); }, console };
    sx.globalThis = sx; vm.createContext(sx); vm.runInContext(fs.readFileSync(path.join(ROOT, "site/js/search.js"), "utf8"), sx);
    const S = sx.SRCH;
    ok(S.part("a") === 97 && S.part("placa-de-video-geforce-rtx-5060-8gb-msi-ventus-2x-oc-gddr7") === 49 && S.part("ean4711377340281") === 218 && S.part("ñandú-ü") === 227, "misma cuenta que Python");
    S._set([["a", "Placa RTX", "placas-de-video", 1, 10, 1], ["b", "Viejo", "otros", "https://x/b.jpg", 5, 1]]);
    ok(S.imgUrl({ id: "b", img: "https://x/b.jpg" }) === "https://x/b.jpg", "buscar.json viejo (con la foto adentro) sigue andando");
    ok(S.imgUrl({ id: "a", img: 1 }) === "" && asked.length === 0, "la foto no se pide hasta que se muestra el resultado");
    // act. 57: id vacío = nombre en minúsculas y guiones, igual que search_slug en build_data.py
    ok(S.slug("  Placa RTX 5060 8GB / MSI Ventus 2X OC  ") === "placa-rtx-5060-8gb-msi-ventus-2x-oc" && S.slug("x".repeat(70)) === "x".repeat(60), "slug como Python");
    S._set([["", "Mother ASUS B850-A", "motherboards", 1, 10, 1]]);
    ok(S.find("b850").list[0].id === "mother-asus-b850-a", "el id vacío se rearma con el nombre");
  }
  console.log(`carga diferida: ${n} pruebas OK`);
})().catch(e => { console.error(e); process.exit(1); });

async function asistente() {
  const src = fs.readFileSync(path.join(ROOT, "site/js/asistente-carga.js"), "utf8");
  const mk = tag => { const el = { tag, attrs: {}, children: [], hidden: false, textContent: "", innerHTML: "", parent: null,
    setAttribute(k, v) { this.attrs[k] = String(v); }, removeAttribute(k) { delete this.attrs[k]; }, getAttribute(k) { return this.attrs[k]; },
    addEventListener(t, f) { (this["on_" + t] = this["on_" + t] || []).push(f); },
    appendChild(c) { c.parent = this; this.children.push(c); return c; },
    remove() { if (this.parent) { this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; } } };
    return el; };
  const head = mk("head"), body = mk("body");
  const all = () => [...head.children, ...body.children];
  const document = { head, body, createElement: mk, getElementById: id => all().find(e => e.id === id) || null };
  const ctx = { document, setTimeout, clearTimeout, console, CT: {} };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const A = ctx.CT.CTAssistant;
  ok(A && typeof A.mount === "function" && typeof A.open === "function", "el cargador define mount y open");
  const cfg = { section: "precios" };
  A.mount(cfg);
  const btn = document.getElementById("ctas-btn");
  ok(btn && btn.tag === "button" && /Asistente/.test(btn.innerHTML), "el botón está desde el principio");
  ok(!head.children.some(e => e.tag === "script"), "no se bajó el asistente todavía");
  // primer intento: falla la red → el botón queda y avisa
  const p1 = btn.onclick();
  let sc = head.children.find(e => e.tag === "script");
  ok(sc && sc.src === "js/assistant.js", "al tocar se pide js/assistant.js");
  ok(btn.attrs["aria-busy"] === "true" && /Cargando/.test(document.getElementById("ctas-ld").textContent), "se ve que está cargando");
  sc.onerror(); await p1;
  ok(document.getElementById("ctas-btn") === btn && !btn.attrs["aria-busy"], "si falla, el botón sigue");
  ok(/No se pudo cargar/.test(document.getElementById("ctas-ld").textContent), "y avisa");
  // segundo intento: llega el asistente de verdad, se arma con la misma configuración y se abre
  const real = { got: null, opened: 0, mount(c) { ok(!document.getElementById("ctas-btn"), "el botón del cargador se quita antes de armar el real"); this.got = c; }, open() { this.opened++; } };
  const p2 = A.open();
  sc = head.children.filter(e => e.tag === "script").pop();
  ok(sc && sc.src === "js/assistant.js" && head.children.filter(e => e.tag === "script").length === 1, "reintenta con un pedido nuevo");
  ctx.CT.CTAssistant = real; sc.onload(); await p2;
  ok(real.got === cfg && real.opened === 1, "asistente real armado con la misma configuración y abierto");
  ok(document.getElementById("ctas-ld").hidden, "se fue el aviso de carga");
  // si assistant.js ya estaba, el cargador no hace nada
  const ctx2 = { document: { head: mk("head"), body: mk("body"), createElement: mk, getElementById: () => null }, CT: { CTAssistant: real }, console };
  ctx2.self = ctx2; vm.createContext(ctx2); vm.runInContext(src, ctx2);
  ok(ctx2.CT.CTAssistant === real, "no pisa al asistente de verdad");
}
