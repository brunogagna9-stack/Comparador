// Guías fijas para buscadores que salen del MISMO motor que «Encontrá tu equipo» y el asistente (revisión 16/12, punto 11):
//  - pc-gamer-<presupuesto>.html: «PC gamer con $1.500.000 hoy», con las mismas opciones que da Encontrá con ese presupuesto.
//  - Una página de temporada solo mientras dura la temporada: Reyes (10/12 al 6/1), Vuelta al cole (1/2 al 20/3) y
//    Hot Sale (1/5 al 20/5). Fuera de fecha no se genera y no queda en el mapa del sitio.
// Todo sale de site/data (products.json, hardware.json, specs.json, meta.json): no se inventa nada. Se corre después de
// scripts/guias.py (que escribe sitemap-guias.xml) y le suma estas páginas. Si algo falla, no frena la publicación.
// Uso: node scripts/guias_pc.js [carpeta del sitio]
"use strict";
const fs = require("fs"), path = require("path");
const SITE = path.resolve(process.argv[2] || path.join(__dirname, "..", "site"));
const URL = "https://kyranohard.com.ar/";
const PRESUPUESTOS = [1000000, 1500000, 2000000, 3000000];
const e = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ars = n => "$" + Math.round(n).toLocaleString("es-AR").replace(/,/g, ".");
const corto = n => n >= 1e6 ? (n / 1e6).toLocaleString("es-AR").replace(".", ",") + (n === 1e6 ? " millón" : " millones") : ars(n);
const MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");

// fecha en Buenos Aires (UTC-3) de la última actualización
function diaBA(iso) { const d = new Date(new Date(iso || Date.now()).getTime() - 3 * 36e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
const fechaTxt = f => `${f.d} de ${MESES[f.m - 1]} de ${f.y}`;

function head(title, desc, canon, ld) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<title>${e(title)} · KyraNoHard</title>
<meta name="description" content="${e(desc)}">
<!-- head:kyranohard -->
<link rel="canonical" href="${canon}">
<link rel="icon" href="favicon.ico" sizes="48x48">
<link rel="icon" href="img/logo.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="img/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0f1e" media="(prefers-color-scheme: dark)">
<script>try{var t=localStorage.getItem("tema");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;var l=localStorage.getItem("letra");if(l==="1"||l==="2")document.documentElement.classList.add("fs"+l)}catch(e){}</script>
<link rel="preload" href="fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<meta property="og:site_name" content="KyraNoHard">
<meta property="og:locale" content="es_AR">
<meta property="og:type" content="website">
<meta property="og:url" content="${canon}">
<meta property="og:title" content="${e(title)} · KyraNoHard">
<meta property="og:description" content="${e(desc)}">
<meta property="og:image" content="${URL}img/og.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<!-- /head:kyranohard -->
<link rel="stylesheet" href="css/shared.css">
<link rel="stylesheet" href="css/layout.css">
<style>
.doc{max-width:980px}.doc h2{margin:30px 0 6px;font-size:20px}.doc p{line-height:1.6}.doc .upd{color:var(--mut);font-size:13px}
.crumb{font-size:13px;color:var(--mut);margin-bottom:6px}.crumb a,.doc p a:not(.btn),.doc li a{text-decoration:underline}
.opc{list-style:none;padding:0;margin:10px 0;display:grid;gap:10px}.opc li{border:1px solid var(--line);border-radius:12px;background:var(--card);padding:12px 14px;line-height:1.5}
.opc .lb{font-size:12px;text-transform:uppercase;letter-spacing:.4px;color:var(--mut)}.opc .pr{font-weight:800;font-size:18px}.btn.pri{display:inline-block;text-decoration:none}
</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/<\//g, "<\\/")}</script>
</head>
<body data-page="guia">
<script src="js/layout.js"></script>
`;
}

function main() {
  global.window = global.window || undefined;
  const CT = require(path.join(SITE, "js", "lib.js")); require(path.join(SITE, "js", "compare.js")); require(path.join(SITE, "js", "finder.js"));
  const rd = f => JSON.parse(fs.readFileSync(path.join(SITE, "data", f), "utf8"));
  const HW = rd("hardware.json"), PR = rd("products.json"), META = rd("meta.json");
  let SPECS = null; try { SPECS = rd("specs.json"); } catch (x) { /* sin fichas técnicas: el motor anda igual */ }
  const C = CT.create(HW, PR, META, SPECS); CT.makeFinder(C);
  const hoy = diaBA(META.updated), F = fechaTxt(hoy);
  const ids = new Set(PR.map(g => g.id));
  const prodHref = g => "producto-" + encodeURIComponent(g.id) + ".html";
  const nombre = c => c.kind === "build" ? `PC por piezas: ${c.c ? c.c.name : "procesador"}${c.g ? " + " + c.g.name : " (gráficos integrados)"}` : c.g ? c.g.name : "PC por componentes";
  const enc = a => "encontra.html?" + ["uso=" + a.usos.join(","), a.res ? "res=" + a.res : "", a.budget ? "b=" + a.budget : "", a.tipo ? "tipo=" + a.tipo : "", "ver=1"].filter(Boolean).join("&");
  const escritas = [];
  const escribir = (archivo, html) => { fs.writeFileSync(path.join(SITE, archivo), html, "utf8"); escritas.push(archivo); };
  for (const viejo of fs.readdirSync(SITE)) if (/^(pc-gamer-\d+|regalos-reyes|vuelta-al-cole|hot-sale)\.html$/.test(viejo)) fs.unlinkSync(path.join(SITE, viejo));

  // opciones del recomendador para un pedido: lo mismo que muestra Encontrá con esos datos
  function opciones(a, max = 3) {
    const R = C.recommend(a), out = [];
    R.sections.forEach(s => (s.picks || []).slice(0, max).forEach(pk => out.push({ sec: s.title, label: pk.label, c: pk.c, pros: (pk.pros || []).slice(0, 2) })));
    return out;
  }
  const li = o => {
    const prod = o.c.kind !== "build" && o.c.g && ids.has(o.c.g.id);
    const ver = prod ? `<a href="${prodHref(o.c.g)}">Ver precios en todas las tiendas</a>` : "";
    return `<li><div class="lb">${e(o.sec)} · ${e(o.label)}</div><div><b>${e(nombre(o.c))}</b></div><div><span class="pr">${ars(o.c.total)}</span>${o.c.o ? " en " + e(o.c.o.store) : " sumando la pieza más barata con stock de cada tienda"}</div>${o.pros.length ? `<div class="upd">${e(o.pros.join(" · "))}</div>` : ""}${ver ? `<div>${ver}</div>` : ""}</li>`;
  };
  const pie = `<h2>Cómo elegimos</h2><p>Las opciones salen del mismo cálculo que usan <a href="encontra.html">Encontrá tu equipo</a>, el <a href="armado.html">Armado de PC</a> y el asistente: rendimiento en juegos según pruebas publicadas (no según las tiendas), compatibilidad entre piezas y el precio de contado con stock de cada tienda. Más detalle en <a href="como-calculamos.html">Cómo calculamos</a>.</p><p>El precio que vale es el de la tienda al momento de comprar: confirmá precio, stock y cuotas antes de pagar. No incluye envío.</p>`;

  // 1) PC gamer por presupuesto
  const hechos = [];
  for (const b of PRESUPUESTOS) {
    const a = { usos: ["gaming_pesado"], tipo: null, budget: b, res: "1080", portable: null, enfoque: null };
    const ops = opciones(a);
    if (!ops.length) continue;
    hechos.push([b, ops]);
  }
  hechos.forEach(([b, ops]) => {
    const t = `PC gamer con ${ars(b)} hoy`, archivo = `pc-gamer-${b}.html`, canon = URL + archivo;
    const desc = `Qué PC gamer conviene con ${ars(b)} en Argentina hoy: ${ops.length} opciones con stock para jugar en 1080p, desde ${ars(Math.min(...ops.map(o => o.c.total)))}. Precios del ${F}.`;
    const otros = hechos.filter(([x]) => x !== b).map(([x]) => `<a href="pc-gamer-${x}.html">con ${corto(x)}</a>`).join(" · ");
    const ld = { "@context": "https://schema.org", "@type": "ItemList", name: t, numberOfItems: ops.length,
      itemListElement: ops.map((o, i) => ({ "@type": "ListItem", position: i + 1, name: nombre(o.c), url: o.c.kind !== "build" && o.c.g && ids.has(o.c.g.id) ? URL + prodHref(o.c.g) : URL + enc(a0(b)) })) };
    escribir(archivo, head(t + ": qué conviene comprar", desc, canon, ld) + `<main class="doc">
<nav class="crumb" aria-label="Ruta"><a href="./">Inicio</a> › <a href="encontra.html">Encontrá tu equipo</a> › PC gamer con ${ars(b)}</nav>
<h1>${e(t)}: qué conviene comprar</h1>
<p class="lead">Con <b>${ars(b)}</b> para jugar en 1080p, hoy (${F}) estas son las mejores opciones con stock en las tiendas argentinas que comparamos. Se actualiza con cada lectura de precios.</p>
<ul class="opc">${ops.map(li).join("")}</ul>
<p><a class="btn pri" href="${enc(a0(b))}">Ver el detalle y ajustarlo en Encontrá tu equipo →</a></p>
${pie}
${otros ? `<h2>Otros presupuestos</h2><p>${otros}</p>` : ""}
<p class="upd">Precios leídos el ${F}.</p>
</main>
</body>
</html>
`);
  });
  function a0(b) { return { usos: ["gaming_pesado"], tipo: null, budget: b, res: "1080" }; }

  // 2) temporada (solo durante sus fechas)
  const md = hoy.m * 100 + hoy.d;
  const conStock = g => { const o = C.bestOffer(g); return o && o.stock !== false && !CT.isUsed(g) ? o : null; };
  if (md >= 1210 || md <= 106) {
    const cats = ["mouses", "teclados", "auriculares", "almacenamiento", "monitores"];
    const bandas = [[0, 50000], [50000, 100000], [100000, 250000]];
    const piezas = [].concat(...cats.map(c => C.inCat(c))).map(g => ({ g, o: conStock(g) })).filter(x => x.o)
      .map(x => Object.assign(x, { p: CT.price(x.o), n: new Set(x.g.offers.map(o => o.store)).size, baja: ((x.g.chg || {}).pct || 0) }));
    const secs = bandas.map(([lo, hi]) => [lo, hi, piezas.filter(x => x.p > lo && x.p <= hi && x.n >= 2).sort((a, b) => a.baja - b.baja || b.n - a.n).slice(0, 8)]).filter(s => s[2].length >= 3);
    if (secs.length) {
      const anio = hoy.m === 12 ? hoy.y + 1 : hoy.y, t = `Regalos de Reyes ${anio} para gamers`, archivo = "regalos-reyes.html";
      const desc = `Ideas de regalo de Reyes ${anio} en hardware y periféricos, por precio: mouse, teclados, auriculares y más, con stock y el mejor precio entre tiendas argentinas. Precios del ${F}.`;
      const ld = { "@context": "https://schema.org", "@type": "ItemList", name: t, itemListElement: [].concat(...secs.map(s => s[2])).slice(0, 20).map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.g.name, url: URL + prodHref(x.g) })) };
      escribir(archivo, head(t, desc, URL + archivo, ld) + `<main class="doc">
<nav class="crumb" aria-label="Ruta"><a href="./">Inicio</a> › Regalos de Reyes</nav>
<h1>${e(t)}</h1>
<p class="lead">Ideas para regalar el 6 de enero, ordenadas por cuánto querés gastar. Primero los que bajaron de precio; todos tienen stock y se comparan en dos tiendas o más. Precios del ${F}.</p>
${secs.map(([lo, hi, xs]) => `<h2>${lo ? `De ${ars(lo)} a ${ars(hi)}` : `Hasta ${ars(hi)}`}</h2><ul class="opc">${xs.map(x => `<li><b><a href="${prodHref(x.g)}">${e(x.g.name)}</a></b><div><span class="pr">${ars(x.p)}</span> en ${e(x.o.store)}${x.baja <= -3 ? ` · bajó ${Math.abs(Math.round(x.baja))}%` : ""}</div></li>`).join("")}</ul>`).join("\n")}
<p>Para alguien que quiere mejorar su PC, mirá <a href="actualizar.html">¿Qué actualizar?</a>.</p>
<p class="upd">El precio que vale es el de la tienda al comprar; no incluye envío. Pedí factura y ticket de cambio.</p>
</main>
</body>
</html>
`);
    }
  }
  if (md >= 201 && md <= 320) {
    const ops = [800000, 1200000, 1800000].map(b => [b, opciones({ usos: ["estudio"], tipo: "notebook", budget: b, res: null, portable: true, enfoque: null }, 2)]).filter(x => x[1].length);
    if (ops.length) {
      const t = `Notebooks para la vuelta al cole ${hoy.y}`, archivo = "vuelta-al-cole.html";
      const desc = `Qué notebook conviene para estudiar este ${hoy.y}, por presupuesto, con stock y el mejor precio entre tiendas argentinas. Precios del ${F}.`;
      escribir(archivo, head(t, desc, URL + archivo, { "@context": "https://schema.org", "@type": "WebPage", name: t }) + `<main class="doc">
<nav class="crumb" aria-label="Ruta"><a href="./">Inicio</a> › Vuelta al cole</nav>
<h1>${e(t)}</h1>
<p class="lead">Notebooks para estudiar y hacer trabajos, elegidas con el mismo cálculo que <a href="encontra.html">Encontrá tu equipo</a>. Precios del ${F}.</p>
${ops.map(([b, xs]) => `<h2>Hasta ${ars(b)}</h2><ul class="opc">${xs.map(li).join("")}</ul>`).join("\n")}
${pie}
</main>
</body>
</html>
`);
    }
  }
  if (md >= 501 && md <= 520) {
    const xs = PR.map(g => ({ g, o: conStock(g) })).filter(x => x.o && ((x.g.chg || {}).pct || 0) <= -10 && new Set(x.g.offers.map(o => o.store)).size >= 2)
      .sort((a, b) => a.g.chg.pct - b.g.chg.pct).slice(0, 30);
    if (xs.length >= 5) {
      const t = `Hot Sale ${hoy.y}: hardware que bajó de precio`, archivo = "hot-sale.html";
      const desc = `Las bajas de precio reales de hardware en el Hot Sale ${hoy.y}, comparadas con el historial de cada producto. Precios del ${F}.`;
      escribir(archivo, head(t, desc, URL + archivo, { "@context": "https://schema.org", "@type": "WebPage", name: t }) + `<main class="doc">
<nav class="crumb" aria-label="Ruta"><a href="./">Inicio</a> › Hot Sale</nav>
<h1>${e(t)}</h1>
<p class="lead">Productos con stock que bajaron 10% o más según nuestro historial (no según el cartel de la tienda). En cada ficha se ve si la baja es real o solo volvió a su precio habitual. Precios del ${F}.</p>
<ul class="opc">${xs.map(x => `<li><b><a href="${prodHref(x.g)}">${e(x.g.name)}</a></b><div><span class="pr">${ars(CT.price(x.o))}</span> en ${e(x.o.store)} · bajó ${Math.abs(Math.round(x.g.chg.pct))}%</div></li>`).join("")}</ul>
<p><a class="btn pri" href="productos.html?tab=bajaron">Ver todas las bajas →</a></p>
</main>
</body>
</html>
`);
    }
  }

  // 3) se suman al mapa del sitio de las guías
  const sm = path.join(SITE, "sitemap-guias.xml");
  let xml = fs.existsSync(sm) ? fs.readFileSync(sm, "utf8") : '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n';
  const dia = `${hoy.y}-${String(hoy.m).padStart(2, "0")}-${String(hoy.d).padStart(2, "0")}`;
  xml = xml.replace(/<url><loc>[^<]*(pc-gamer-\d+|regalos-reyes|vuelta-al-cole|hot-sale)\.html<\/loc>.*?<\/url>\n?/g, "");
  xml = xml.replace("</urlset>", escritas.map(f => `<url><loc>${URL}${f}</loc><lastmod>${dia}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>\n`).join("") + "</urlset>");
  fs.writeFileSync(sm, xml, "utf8");
  console.log(`Guías de PC y temporada: ${escritas.length} páginas (${escritas.join(", ") || "ninguna"})`);
}

try { main(); } catch (x) { console.log("Guías de PC y temporada: no se pudieron generar (" + String(x && x.message || x).slice(0, 160) + ")."); }
