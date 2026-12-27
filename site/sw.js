/* KyraNoHard · service worker (actualización 39): permite instalar el sitio como app y abrirlo sin conexión.
   Reglas, pensadas para que NUNCA se muestren precios ni código viejos cuando hay internet:
   - Páginas, JavaScript, CSS y datos (precios): primero la red; lo guardado solo se usa si no hay conexión.
   - Tipografía, logo e íconos (no cambian): se sirven desde lo guardado.
   - Nada de otros sitios (fotos de las tiendas, cuentas de Supabase) pasa por acá. */
"use strict";
const VER = "kyra-v10";   // mejoras 27/12 · 10: versión nueva por el tiempo límite de la red (antes «kyra-v9», act. 55)
const STATIC = ["fonts/inter-latin.woff2", "img/logo.svg", "img/icon-192.png", "favicon.ico"];
const OFFLINE_SHELL = ["./", "index.html", "productos.html", "css/layout.css", "css/shared.css", "js/layout.js", "js/icons.js", "manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(STATIC.concat(OFFLINE_SHELL)).catch(() => null)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const isStatic = p => /\/(fonts|img)\/|favicon\.ico$/.test(p);
// act. 50: los archivos de datos grandes (catálogo entero e historial, más de 30 MB descomprimidos) no se guardan en el
// teléfono: ocupaban mucho espacio y sin conexión tampoco sirven (los precios estarían viejos).
// act. 55 (juez de rendimiento): tampoco los otros JSON grandes (Armalo vos, Encontrá, el índice del buscador, las fichas
// técnicas, los archivos por categoría y el catálogo liviano, y las partes del catálogo): una visita típica dejaba 15 a
// 20 MB en el teléfono y los volvía a escribir en cada visita, sin acelerar nada (siempre se va primero a la red).
// Se siguen guardando los chicos que hacen falta para abrir sin conexión: home, meta, config, stores, alias, hardware,
// verified, dolar y la primera página de Productos (cat/_inicio.json).
const NO_CACHE = /\/data\/((products|history|armar|armar_per|encontra|buscar|specs)\.json|cat\/(?!_inicio\.json$)[^/]+\.json|(p|bi)\d*\/[^/]+\.json)$/;   // act. 56: también las fotos del buscador (bi256)

/* mejoras 27/12 · 10 (juez 04): con «señal de una rayita» (conecta pero no trae nada) la red no contestaba y el navegador
   esperaba decenas de segundos antes de usar lo guardado. Ahora, si la red tarda más de 3 s (páginas, código y estilos) o
   4 s (datos chicos), se muestra lo guardado en el teléfono y la respuesta de la red, si llega, igual se guarda para la
   próxima. Con internet normal no cambia nada: llega antes del límite y se usa la red, como siempre. Si no hay nada
   guardado, se sigue esperando a la red. */
const LIMITE = p => /\/data\//.test(p) ? 4000 : 3000;
async function networkFirst(req, ev) {
  const c = await caches.open(VER), path = new URL(req.url).pathname, keep = !NO_CACHE.test(path);
  const saved = () => c.match(req, { ignoreSearch: req.mode === "navigate" });
  let put = null;
  const net = fetch(req).then(r => { if (r.ok && r.type === "basic" && keep) put = c.put(req, r.clone()).catch(() => null); return r; });
  if (ev && ev.waitUntil) ev.waitUntil(net.then(() => put, () => null));   // si se mostró lo guardado, se termina de guardar lo nuevo
  let timer = null;
  const lento = new Promise(res => { timer = setTimeout(res, LIMITE(path), "lento"); });
  try {
    const first = keep ? await Promise.race([net, lento]) : await net;   // lo que no se guarda tampoco tiene copia: se espera
    if (first !== "lento") return first;
    const hit = await saved();
    if (hit) { net.catch(() => null); return hit; }
    return await net;
  } catch (err) {
    const hit = await saved();
    if (hit) return hit;
    if (req.mode === "navigate") { const home = await c.match("index.html"); if (home) return home; }
    throw err;
  } finally { clearTimeout(timer); }
}
async function cacheFirst(req) {
  const c = await caches.open(VER), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone()).catch(() => null);
  return r;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;          // fotos de tiendas, Supabase, etc.: directo, sin tocar
  e.respondWith(isStatic(u.pathname) ? cacheFirst(req) : networkFirst(req, e));
});
