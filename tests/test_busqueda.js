/* Auditoría 18/12: búsqueda y listado de «Productos» (site/productos.html).
   - K5: sin importar tildes, modelos escritos juntos o separados, coincidencias exactas primero.
   - Los números del filtro «Tienda» cuentan el resultado actual, no todo el catálogo.
   - Atrás: pasar de página o de pestaña agrega una entrada al historial; escribir no.
   No hay navegador en las pruebas: se sacan del HTML las funciones y se corren con datos de mentira. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const html = fs.readFileSync(path.join(__dirname, "..", "site/productos.html"), "utf8");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, "no encontré " + from); return html.slice(a, b); };
const CODE = [
  cut("function visible(g", "/* actualización 40"),
  cut("function filtered(", "function card("),
  cut("function renderStores(", "/* act. 55: explicación corta"),
  cut("function syncUrl(", "const byIdF"),
].join("\n");

const of = (store, p, stock) => ({ store, price_cash: p, price_list: p, stock });
const G = (id, name, category, offers) => ({ id, name, category, offers });
const DATA = [
  G("a", "Placa de Video MSI RTX 4060 Ti 8GB (OUTLET)", "placas-de-video", [of("T1", 500, true)]),
  G("b", "Video Geforce Asus Dual RTX 4060 8GB", "placas-de-video", [of("T1", 450, true), of("T2", 460, true)]),
  G("c", "Notebook Lenovo Legion 5 I7 16 GB Rtx4060 W11", "notebooks", [of("T2", 1500, true)]),
  G("d", "Video Geforce Gigabyte Eagle RTX 4060 8GB OC", "placas-de-video", [of("T3", 440, false)]),
  G("e", "Mouse Logitech M280 Inalámbrico Negro", "mouses", [of("T1", 10, true), of("T3", 11, true)]),
  G("f", "Mouse Logitech M185 Inalambrico Rojo", "mouses", [of("T2", 9, true)]),
  G("g", "Micro AMD Ryzen 5 3400G - 4 Núcleos", "procesadores", [of("T1", 100, true)]),
];

function page() {
  const pushed = [];
  let state = null;
  const inputs = {};
  const box = { querySelectorAll: () => Object.values(inputs) };
  const mkInput = s => { const c = { textContent: "" }, l = { cls: new Set(), querySelector: () => c, classList: { toggle: (k, on) => on ? l.cls.add(k) : l.cls.delete(k) } };
    return inputs[s] = { dataset: { s }, checked: false, parentNode: l, c }; };
  ["T1", "T2", "T3"].forEach(mkInput);
  const ctx = {
    console, Map, Set, WeakMap, Object, Array, String, RegExp, Math, Number, JSON, URLSearchParams,
    DATA, FOLLOW: {}, QF: null, INI: null, FULL: true, TOT: null, META: {}, CFG: {},
    S: { tab: "todos", cat: "", brands: new Set(), stores: new Set(), pmin: null, pmax: null, stock: false, multi: false, lowonly: false, csi: false, zone: "", sort: "rel", q: "", page: 1, fx: {} },
    REP: { zone: () => "" }, window: {},
    $: sel => sel === "#stores" ? box : null,
    nf: x => String(x),
    location: { pathname: "/productos.html" },
    history: { get state() { return state; },
      pushState: (s, t, u) => { state = s; pushed.push(["push", u]); },
      replaceState: (s, t, u) => { state = s; pushed.push(["replace", u]); } },
    pushed, inputs,
  };
  vm.createContext(ctx);
  vm.runInContext(`const price=o=>o.price_cash??o.price_list,best=g=>price(g.offers[0]);
    const chgOk=()=>false,hasCsi=()=>false;let RENDERS=0;const render=()=>{RENDERS++;syncUrl()};
    ${CODE}
    this.T={filtered,sorter,renderStores,syncUrl,goPage:n=>{NAV=true;S.page=n;render()},setNav:()=>{NAV=true},nkey,tokHit,qToks};`, ctx);
  return ctx;
}

const c = page(), T = c.T, S = c.S;
const ids = () => T.filtered().map(g => g.id).sort().join(",");
const order = () => T.filtered().sort(T.sorter()).map(g => g.id).join(",");

// K5: tildes
S.q = "inalambrico"; ok(ids() === "e,f", "«inalambrico» encuentra también «Inalámbrico»: " + ids());
S.q = "Inalámbrico"; ok(ids() === "e,f", "«Inalámbrico» encuentra también «Inalambrico»: " + ids());
S.q = "nucleos"; ok(ids() === "g", "«nucleos» encuentra «Núcleos»");
// K5: modelos juntos o separados
S.q = "RTX4060"; ok(ids() === "a,b,c,d", "«RTX4060» encuentra «RTX 4060»: " + ids());
S.q = "rtx 4060"; ok(ids() === "a,b,c,d", "«rtx 4060» encuentra «Rtx4060»: " + ids());
S.q = "rtx 4060 ti"; ok(ids() === "a", "«rtx 4060 ti» no trae las 4060 comunes: " + ids());
S.q = "mouse rojo"; ok(ids() === "f", "varias palabras siguen funcionando");
// K5: orden «Más relevante»: exacto y con stock primero; la Ti (variante) y el outlet después; sin stock al final
S.q = "rtx 4060"; const o = order();
ok(o.indexOf("b") < o.indexOf("a") && o.indexOf("c") < o.indexOf("a"), "las RTX 4060 exactas antes que la 4060 Ti outlet: " + o);
ok(o.endsWith("d"), "la que no tiene stock va al final: " + o);
S.q = "RTX4060"; ok(order() === o, "junto o separado, mismo orden");
S.q = "rtx 4060"; S.sort = "price"; ok(order().split(",")[0] === "b", "con «Menor precio» manda el precio (con stock primero)");
S.sort = "rel"; S.q = "";
// mejoras 27/12 · 9: con el mismo puntaje desempata la cantidad de tiendas, no el precio (antes salían primero las GT 710)
{
  const ofs = (n, p) => Array.from({ length: n }, (_, i) => of("T" + (i + 1), p + i, true));
  const extra = [G("x1", "Placa GT 710 2GB", "gabinetes", ofs(4, 100)), G("x2", "Placa RTX 5060 8GB", "gabinetes", ofs(9, 900)),
                 G("x3", "Placa RTX 3050 6GB", "gabinetes", ofs(6, 500)), G("x4", "Placa GT 1030 2GB", "gabinetes", ofs(4, 150))];
  c.DATA.push(...extra); S.cat = "gabinetes";
  ok(order() === "x2,x3,x1,x4", "más tiendas primero y, con las mismas tiendas, la más barata: " + order());
  S.sort = "price"; ok(order() === "x1,x4,x3,x2", "«Menor precio» sigue ordenando solo por precio: " + order());
  S.sort = "rel"; S.cat = ""; c.DATA.splice(c.DATA.length - extra.length, extra.length);
}

// filtro de tiendas: cuenta productos del resultado actual
S.cat = "placas-de-video"; T.renderStores();
ok(c.inputs.T1.c.textContent === "2" && c.inputs.T2.c.textContent === "1" && c.inputs.T3.c.textContent === "1", "números de tienda dentro de la categoría: " + ["T1", "T2", "T3"].map(s => c.inputs[s].c.textContent));
S.stores.add("T1"); T.renderStores();
ok(c.inputs.T2.c.textContent === "1", "con una tienda marcada, las otras siguen contando su propio resultado");
ok(T.filtered().length === 2, "marcar T1 deja exactamente lo que decía su número (2)");
S.stores.clear(); S.cat = ""; S.q = "mouse"; T.renderStores();
ok(c.inputs.T1.c.textContent === "1" && c.inputs.T2.c.textContent === "1" && c.inputs.T3.c.textContent === "1", "con una búsqueda, solo los productos encontrados");
ok(!c.inputs.T1.parentNode.cls.has("zero"), "con productos, sin la marca de vacío");
S.q = "inalambrico rojo"; T.renderStores(); ok(c.inputs.T1.parentNode.cls.has("zero"), "tienda sin productos en el resultado: marcada como vacía");
S.q = "";

// Atrás: pushState solo al pasar de página o de pestaña
c.pushed.length = 0;
T.syncUrl(); ok(c.pushed.length === 1 && c.pushed[0][0] === "replace", "la primera vez reemplaza");
S.q = "r"; T.syncUrl(); S.q = "ry"; T.syncUrl(); S.q = "ryz"; T.syncUrl();
ok(c.pushed.every(x => x[0] === "replace"), "escribir no agrega entradas al historial");
T.goPage(2); ok(c.pushed.at(-1)[0] === "push" && /p=2/.test(c.pushed.at(-1)[1]), "pasar de página agrega una entrada");
T.syncUrl(); ok(c.pushed.at(-1)[0] === "replace", "después de pasar de página, lo demás vuelve a reemplazar");
T.goPage(2); ok(c.pushed.at(-1)[0] === "replace", "volver a la misma página no duplica la entrada");
S.page = 1; S.tab = "bajaron"; T.setNav(); T.syncUrl(); ok(c.pushed.at(-1)[0] === "push" && /tab=bajaron/.test(c.pushed.at(-1)[1]), "cambiar de pestaña agrega una entrada");

// la búsqueda larga no desborda: se corta lo que se muestra y la palabra puede partirse
ok(/\.qact b\{[^}]*overflow-wrap:anywhere/.test(html), ".qact b corta palabras largas");
ok(/S\.q\.trim\(\)\.length>60\?/.test(html), "la búsqueda mostrada se corta a 60 caracteres");
// Atrás/Adelante vuelve a leer la dirección
ok(/addEventListener\("popstate"/.test(html) && /function readUrl\(u,reset\)/.test(html), "escucha popstate y relee la dirección");

// auditoría 18/12 (Encontrá pesado): el catálogo de Encontrá se pide recién con la primera interacción o al pedir resultados
{
  const enc = fs.readFileSync(path.join(__dirname, "..", "site", "encontra.html"), "utf8");
  ok(!/const READY=Promise\.all/.test(enc), "Encontrá ya no baja el catálogo apenas se abre");
  ok(/const ready=\(\)=>READY\|\|\(READY=Promise\.all\(\[HWP,[^\n]*data\/encontra\.json/.test(enc), "el catálogo se baja una sola vez, a pedido");
  ok(/const HWP=j\("data\/hardware\.json"/.test(enc), "la base de hardware (pregunta «¿Qué tenés ahora?») sí se pide al abrir");
  ok(/\["pointerdown","keydown","touchstart","wheel","scroll"\]/.test(enc) && /if\(!await ready\(\)\)/.test(enc), "se dispara con la primera interacción y al mostrar resultados (incluido ?ver=1)");
}

console.log(`búsqueda y listado de Productos: ${n} pruebas OK`);
