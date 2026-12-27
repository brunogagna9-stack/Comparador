/* KyraNoHard · encabezado, pie de página y botón «Volver arriba» comunes a TODAS las páginas.
   Así el encabezado es idéntico en cada sección (logo, menú, buscador y carrito siempre visibles). */
(function () {
  "use strict";
  const NAV = [
    ["productos.html", "Productos", "productos"],
    ["armado.html", "Armado de PC", "armado"],
    ["actualizar.html", "¿Qué actualizar?", "actualizar"],
    ["encontra.html", "Encontrá tu equipo", "encontra"],
    ["comparar.html", "Comparar hardware", "comparar"]
  ];
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const page = (document.body && document.body.dataset.page) || (file.replace(".html", "") || "index");
  const isProducts = file === "productos.html" || file === "productos";   // solo el listado filtra en vivo; producto.html se comporta como las demás secciones
  /* act. 55 (juez de rendimiento): config.json y meta.json se pedían 2 o 3 veces por página (encabezado, cuentas y la
     página). Ahora se piden una vez, apenas carga este archivo (el primero de cada página), y quien los necesite usa
     window.knData(dirección). Cada uno recibe su propia copia (se vuelve a leer el texto): nadie modifica la de otro.
     Si el pedido compartido falla, knData rechaza y cada página usa su valor de respaldo, como antes. */
  const SHARED = {};
  const knData = window.knData = u => {
    if (!/^data\/(config|meta)\.json$/.test(u)) return Promise.reject(new Error("solo config.json y meta.json"));
    const p = SHARED[u] || (SHARED[u] = fetch(u, { cache: "no-cache" }).then(r => r.ok ? r.text() : null).catch(() => null)
      .then(t => { if (t == null) delete SHARED[u]; return t; }));   // si falló, el próximo lo vuelve a pedir
    return p.then(t => { if (t == null) throw new Error("sin datos: " + u); return JSON.parse(t); });
  };
  knData("data/config.json").catch(() => null);
  /* mejoras 27/12 · 6: cada foto que termina de cargar (o falla) queda marcada con «ld» y el cuadro deja de mostrar el
     fondo de espera (css/layout.css). «load» no sube por la página, por eso se escucha en la fase de captura. */
  const imgLd = e => { const t = e.target; if (t && t.tagName === "IMG") t.classList.add("ld"); };
  document.addEventListener("load", imgLd, true); document.addEventListener("error", imgLd, true);
  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("img").forEach(i => { if (i.complete) i.classList.add("ld"); }));
  /* mejoras 27/12 · 8: enlaces internos a la página fija de cada producto (producto-<id>.html, la que Google indexa) en lugar
     de producto.html?id=… (que lleva noindex). Las páginas fijas se arman al publicar (scripts/fichas.py), una por cada
     producto de products.json con un id que sirve de nombre de archivo, y meta.json lo marca con «fichas». Sin esa marca
     (por ejemplo, probando el sitio sin publicar) o con un id raro, se sigue usando producto.html?id=…, que siempre anda. */
  knData("data/meta.json").then(m => { if (m && m.fichas) window.KN_FICHAS = true; }).catch(() => null);
  window.knFicha = id => (window.KN_FICHAS && /^[a-z0-9][a-z0-9._-]*$/.test(String(id)) ? "producto-" + id + ".html" : "producto.html?id=" + encodeURIComponent(id));

  const CART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.7l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h8.6a1.6 1.6 0 0 0 1.6-1.2L21 7H6"/></svg>';
  const LENS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

const USER_ICO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
const HIST_ICO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>';
  // act. 46 · celular: botones «Ver más» (.mmore-btn) que muestran el contenido plegado de su tarjeta (.mcol)
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-mmore]"); if (!b) return;
    const box = b.closest(".mcol"); if (!box) return;
    const open = box.classList.toggle("open");
    b.setAttribute("aria-expanded", open ? "true" : "false");
    b.textContent = open ? "Ver menos" : b.dataset.mmore;
  });
  // act. 45: botón de modo claro / oscuro (la elección queda en este navegador; sin elegir, sigue al teléfono o la PC)
  const THEME_ICO = '<svg class="moon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); };
  // en pantallas muy angostas el botón del encabezado no entra: el mismo cambio está en el pie de página (#thbtn2)
  function themeBtn() {
    const bs = ["thbtn", "thbtn2"].map(id => document.getElementById(id)).filter(Boolean); if (!bs.length) return;
    const paint = () => { const d = isDark(), l = d ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
      // auditoría 18/12 · K12 (WCAG 2.5.3): el nombre accesible empieza con la palabra que se ve («Oscuro» / «Claro»)
      bs.forEach(b => { if (b.id === "thbtn") { b.setAttribute("aria-label", (d ? "Claro: " : "Oscuro: ") + l.toLowerCase()); b.title = l; b.dataset.dark = d ? "1" : "0"; const w = b.querySelector(".hlb"); if (w) w.textContent = d ? "Claro" : "Oscuro"; } else b.textContent = l; }); };
    const flip = () => { const t = isDark() ? "light" : "dark"; document.documentElement.dataset.theme = t;
      try { localStorage.setItem("tema", t); } catch (e) { }
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = t === "dark" ? "#0a0f1e" : "#ffffff"; });
      paint(); document.dispatchEvent(new CustomEvent("kn-tema", { detail: t })); };
    bs.forEach(b => { b.onclick = flip; });
    if (window.matchMedia) { const mq = matchMedia("(prefers-color-scheme: dark)"); if (mq.addEventListener) mq.addEventListener("change", paint); }
    paint();
  }
  /* revisión 16/12, tanda 3: tamaño de letra en tres pasos (normal, grande y muy grande), como en SuperBarato. Queda en
     este navegador («letra») y cada página lo aplica antes de dibujarse (script del <head>); css/layout.css agranda el
     contenido y el pie con «zoom», así no se desarman el encabezado ni la barra de abajo del celular. */
  const FSN = ["normal", "grande", "muy grande"];
  const fsGet = () => { try { const v = +localStorage.getItem("letra"); return v === 1 || v === 2 ? v : 0; } catch (e) { return 0; } };
  const fsApply = i => { const h = document.documentElement; h.classList.toggle("fs1", i === 1); h.classList.toggle("fs2", i === 2); };
  fsApply(fsGet());
  function fszBtn() {
    const b = document.getElementById("fszbtn"); if (!b) return;
    // auditoría 18/12 · K12 (WCAG 2.5.3): el nombre accesible empieza con «Letra», la palabra que se ve debajo de «Aa»;
    // «Aa» se dibuja como ícono (::before de .hic con data-t), así no cuenta como texto visible del botón
    const paint = i => { b.querySelector(".hic").dataset.t = ["Aa", "Aa+", "Aa++"][i]; b.setAttribute("aria-label", `Letra: tamaño ${FSN[i]}. Tocá para cambiar`); b.classList.toggle("on", i > 0); };
    b.onclick = () => { const i = (fsGet() + 1) % 3; try { localStorage.setItem("letra", String(i)); } catch (e) { } fsApply(i); paint(i);
 };
    paint(fsGet());
  }
  // act. 55: ¿hay una sesión de Supabase guardada en este navegador? (clave «sb-<proyecto>-auth-token», también la de
  // un ingreso a medio hacer: «…-auth-token-code-verifier»)
  function hasSession() { try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && /^sb-[a-z0-9-]+-auth-token/.test(k)) return true; } } catch (e) { } return false; }
  function listCount() { try { const l = JSON.parse(localStorage.getItem("lista") || "[]"); return Array.isArray(l) ? l.length : 0; } catch { return 0; } }

  const header = `<header class="site"><div class="hin">
    <a class="logo" href="index.html" style="min-height:44px" aria-label="KyraNoHard, ir al inicio"><img src="img/logo.svg" width="30" height="30" alt=""><b>Kyra<i>No</i><span>Hard</span></b></a>
    <nav aria-label="Secciones">${NAV.map(([h, t, id]) => `<a href="${h}"${id === page ? ' class="on" aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
    <div class="hsearch">${LENS}<input id="qh" type="search" placeholder="Buscar productos: ryzen 5 5500, rtx 4060…" aria-label="Buscar productos" autocomplete="off"></div>
    <button class="bell" id="abtn" hidden aria-haspopup="dialog" aria-label="Avisos de bajas de precio" title="Avisos de bajas de precio"><i class="hic">🔔</i><span class="hlb" aria-hidden="true">Avisos</span></button>
    <button class="fsz" id="fszbtn" type="button" aria-label="Letra: tamaño normal. Tocá para cambiar" title="Tamaño de letra"><i class="hic" aria-hidden="true" data-t="Aa"></i><span class="hlb" aria-hidden="true">Letra</span></button>
    <button class="thm" id="thbtn" type="button" aria-label="Oscuro: cambiar a modo oscuro" title="Cambiar a modo oscuro"><i class="hic">${THEME_ICO}</i><span class="hlb" aria-hidden="true">Oscuro</span></button>
    <a class="hist" href="historial.html" aria-label="Historial: mis armados y comparaciones" title="Mi historial de armados y comparaciones"${page === "historial" ? ' aria-current="page"' : ""}><i class="hic">${HIST_ICO}</i><span class="hlb" aria-hidden="true">Historial</span></a>
    <a class="acct" id="accbtn" href="cuenta.html" hidden aria-label="Cuenta: ingresar o crear cuenta" title="Ingresar o crear cuenta"${page === "cuenta" ? ' aria-current="page"' : ""}><i class="hic">${USER_ICO}</i><span class="hlb" aria-hidden="true">Cuenta</span></a>
    <button class="cart" id="lbtn" aria-haspopup="dialog" aria-label="Lista: mi lista de compra" title="Mi lista de compra"><i class="hic">${CART}<span class="cn" id="lcount" data-n="0">0</span></i><span class="hlb" aria-hidden="true">Lista</span></button>
  </div></header>`;

  const footer = `<footer class="site"><div class="fin">
    <div><div class="flogo"><img src="img/logo.svg" width="26" height="26" alt=""><b>Kyra<i>No</i><span>Hard</span></b></div>
      <p>Comparador independiente de hardware en Argentina: precios y stock de varias tiendas en un solo lugar, con el historial de cada producto y datos técnicos con su fuente.</p>
      <p><b>No vendemos productos.</b> Cada botón «Ir a la tienda» te lleva al sitio del vendedor, donde se hace la compra.</p></div>
    <div><h4>Secciones</h4><ul>${[["index.html", "Inicio"]].concat(NAV.map(n => [n[0], n[1]])).map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join("")}</ul></div>
    <div><h4>Información</h4><ul>
      <li><button type="button" class="thm2" id="thbtn2">Cambiar a modo oscuro</button></li>
      <li><a href="index.html#como">Cómo funciona</a></li>
      <li><a href="tiendas.html">Tiendas</a></li>
      <li><a href="contacto.html#tiendas">Sumá tu tienda</a></li>
      <li><a href="#guia" data-guia="inicio">Guía rápida</a></li>
      <li><a href="preguntas.html#instalar" id="kn-inst">Instalar la app</a></li>
      <li><a href="preguntas.html">Preguntas frecuentes</a></li>
      <li><a href="como-calculamos.html">Cómo calculamos</a></li>
      <li><a href="index.html#confianza">Datos y confiabilidad</a></li>
      <li><a href="historial.html">Mi historial</a></li>
      <li id="facct" hidden><a href="cuenta.html">Mi cuenta</a></li>
      <li><a href="https://github.com/brunogagna9-stack/Comparador" target="_blank" rel="noopener">Proyecto en GitHub ↗</a></li>
      <li id="faporte" hidden><a class="kn-aporte-a" href="#" target="_blank" rel="noopener">☕ Invitanos un café</a></li></ul></div>
    <div><h4>Legal y contacto</h4><ul>
      <li><a href="privacidad.html">Política de privacidad</a></li>
      <li><a href="terminos.html">Términos y condiciones</a></li>
      <li><a href="contacto.html">Contacto</a></li>
      <li id="fcontact" hidden></li></ul>
      <p>Los precios y el stock se leen automáticamente de cada tienda y pueden cambiar: <b>verificá en la tienda antes de comprar</b>.</p>
      <p id="fupd" class="sub"></p></div>
  </div>
  <div class="ffam"><span>De la misma familia:</span> <a href="https://superbarato.com.ar/" target="_blank" rel="noopener"><b>SuperBarato ↗</b></a> <span>compará el súper antes de salir, con los descuentos de tu banco por día. Gratis.</span></div>
  <div class="fbot"><span>© ${new Date().getFullYear()} KyraNoHard · Proyecto independiente: no está afiliado, asociado ni respaldado por las tiendas ni por los fabricantes que se muestran. Marcas, logos y nombres comerciales: propiedad de sus dueños.</span>
    <button class="up" type="button" id="fup">↑ Volver arriba</button></div></footer>
  <button id="totop" type="button" aria-label="Volver arriba">↑ Volver arriba</button>`;

  /* act. 55: en celular y tablet el menú se desliza de costado. La sección actual queda a la vista y el desvanecido del
     borde derecho (css/layout.css) se saca cuando ya no queda nada más para ver. */
  function navHint() {
    const nav = document.querySelector("header.site nav"); if (!nav) return;
    const end = () => nav.classList.toggle("kn-fin", nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4);
    nav.addEventListener("scroll", end, { passive: true }); addEventListener("resize", end, { passive: true });
    requestAnimationFrame(() => {   // se mide en el próximo cuadro: no frena el primer dibujo de la página
      const on = nav.querySelector("a.on");
      if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2);
      end(); });
  }
  function mountHeader() {
    if (document.querySelector("header.site")) return;
    const old = document.querySelector("body > header"); if (old) old.remove();
    document.body.insertAdjacentHTML("afterbegin", header);
    /* auditoría 18/12 · K12 (KN-A8-06): «Saltar al contenido», primero en el orden del teclado y visible solo al
       recibir el foco. Lleva al <main> de la página (layout.js le pone id="main" y tabindex="-1" apenas existe). */
    document.body.insertAdjacentHTML("afterbegin", '<a class="kn-skip" href="#main">Saltar al contenido</a>');
    themeBtn(); fszBtn();
    CTL.count(listCount());
    navHint();
    // Fuera de «Productos», el buscador y el carrito llevan a Productos.
    if (!isProducts) {
      const q = document.getElementById("qh");
      q.addEventListener("keydown", e => { if (e.key === "Enter" && q.value.trim()) location.href = "productos.html?q=" + encodeURIComponent(q.value.trim()); });
      document.getElementById("lbtn").onclick = () => { location.href = "productos.html?lista=1"; };
      // actualización 36: sugerencias con foto mientras se escribe (también en el buscador grande de la portada)
      const sc = document.createElement("script"); sc.src = "js/search.js"; sc.async = true;
      sc.onload = () => { if (!window.SRCH) return; SRCH.mount(q, { host: q.parentNode, alignRight: true });
        const hq = document.getElementById("hq"); if (hq) SRCH.mount(hq, { host: hq.closest("form") || hq.parentNode }); };
      document.head.appendChild(sc);
    }
  }
  /* act. 51 (jueces, versión app): en el celular, barra de navegación fija abajo (como una app) en lugar de los botones
     flotantes que tapaban el contenido (asistente, guía y «volver arriba»). */
  const TABS = [["index.html", "Inicio", "index", '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>'],
    ["productos.html", "Productos", "productos", '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'],
    ["armado.html", "Armar PC", "armado", '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'],
    ["encontra.html", "Encontrá", "encontra", '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>']];
  function mountTabs() {
    if (document.getElementById("kn-tab")) return;
    const ico = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const cur = page === "armar" ? "armado" : page;
    document.body.insertAdjacentHTML("beforeend", `<nav id="kn-tab" aria-label="Navegación principal">${TABS.map(([h, t, id, d]) => `<a href="${h}"${id === cur ? ' aria-current="page"' : ""}>${ico(d)}<span>${t}</span></a>`).join("")}<button type="button" id="kn-tab-ai">${ico('<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>')}<span>Asistente</span></button></nav>`);
    document.body.classList.add("has-tab");
    const ai = document.getElementById("kn-tab-ai");
    addEventListener("load", () => { if (location.hash === "#asistente" && window.CT && CT.CTAssistant && CT.CTAssistant.open) CT.CTAssistant.open(); });
    ai.onclick = () => { const A = window.CT && CT.CTAssistant; if (A && A.open && document.getElementById("ctas-btn")) A.open(); else location.href = (document.querySelector("base") ? "/" : "") + "index.html#asistente"; };
  }

  /* act. 51: el botón «atrás» del teléfono cierra la ventana abierta (asistente, ficha rápida, filtros, lista) en lugar de
     irse de la página, como en una app. Cada ventana que se abre suma un paso al historial; si se cierra con la ✕, se
     quita ese paso. La dirección que la página haya actualizado mientras tanto (filtros) se conserva. */
  function backCloses() {
    const P = [["ctas", () => document.querySelector("#ctas-p.open"), () => { const x = document.getElementById("ctas-x"); if (x) x.click(); }],
      ["qv", () => document.querySelector("#qv-modal.on"), () => { if (window.QV && QV.close) QV.close(); else { const m = document.getElementById("qv-modal"); if (m) m.classList.remove("on"); } }],
      ["modal", () => document.querySelector(".modal.on:not(#qv-modal)"), () => document.querySelectorAll(".modal.on:not(#qv-modal)").forEach(m => m.classList.remove("on"))],
      ["side", () => matchMedia("(max-width:800px)").matches && document.querySelector("#side.show"), () => { const x = document.getElementById("fclose"); if (x) x.click(); }]];
    const stack = [], popped = new Set(), open = new Set();
    let href = location.href;
    const rs = history.replaceState.bind(history), ps = history.pushState.bind(history);
    history.replaceState = (st, t, u) => { rs(st == null ? history.state : st, t, u); href = location.href; };
    history.pushState = (st, t, u) => { ps(st, t, u); href = location.href; };
    const check = () => P.forEach(([id, is]) => {
      const on = !!is();
      if (on && !open.has(id)) { open.add(id); stack.push(id); ps({ kn: id }, "", href); }
      else if (!on && open.has(id)) { open.delete(id); const i = stack.lastIndexOf(id);
        if (i >= 0) { stack.splice(i, 1); if (popped.has(id)) popped.delete(id); else if (history.state && history.state.kn === id) { popped.add("_ui"); history.back(); } } }
    });
    new MutationObserver(check).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    addEventListener("popstate", () => {
      const keep = href;
      if (popped.has("_ui")) { popped.delete("_ui"); rs(history.state, "", keep); return; }   // vuelta por cerrar con la ✕
      const id = stack[stack.length - 1];
      if (!id) return;
      popped.add(id); const p = P.find(x => x[0] === id); if (p) p[2]();
      rs(history.state, "", keep);
    });
  }

  /* act. 51: aviso de «sin conexión» (la app instalada sigue mostrando lo último que guardó) y botón de instalar en Android */
  function netAndInstall() {
    const bar = () => { let b = document.getElementById("kn-off");
      if (navigator.onLine) { if (b) b.remove(); return; }
      if (!b) document.body.insertAdjacentHTML("afterbegin", '<div id="kn-off" role="status">Sin conexión: estás viendo los últimos precios guardados. Pueden haber cambiado.</div>'); };
    addEventListener("online", bar); addEventListener("offline", bar); bar();
    let ev = null;
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); ev = e; const a = document.getElementById("kn-inst"); if (a) a.textContent = "Instalar la app ⤓"; });
    document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("#kn-inst"); if (a && ev) { e.preventDefault(); ev.prompt(); ev = null; } });
  }

  function mountFooter() {
    if (document.querySelector("footer.site")) return;
    document.body.insertAdjacentHTML("beforeend", footer);
    themeBtn(); fszBtn();
    const top = () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
    document.getElementById("fup").onclick = top; document.getElementById("totop").onclick = top;
    // actualización 41: guía rápida (botón ❓ abajo a la izquierda; Driver.js se baja recién al abrirla)
    if (!document.querySelector('script[src$="js/guia.js"]')) { const g = document.createElement("script"); g.src = "js/guia.js"; g.async = true; document.head.appendChild(g); }
    // act. 55: «Volver arriba» aparece recién después de bajar bastante (antes, a los 700 px ya se sumaba a los otros flotantes)
    /* revisión 16/12, tanda 3: «baja» marca que se está bajando la página; el Asistente flotante se corre a un costado
       para no tapar «Ir a la tienda» y vuelve apenas se sube un poco o se llega arriba (css/layout.css) */
    const tt = document.getElementById("totop"), H = document.documentElement; let lastY = window.scrollY;
    const onScroll = () => { const y = window.scrollY; tt.classList.toggle("on", y > 1500);
      if (y < 120 || y < lastY - 8) H.classList.remove("baja"); else if (y > lastY + 8) H.classList.add("baja");
      if (Math.abs(y - lastY) > 8 || y < 120) lastY = y; };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    /* mejoras 27/12 · 12: encabezado fijo también entre 761 y 1400 px (css/layout.css). --hh es su alto de ahora (lo usan el
       panel de filtros y el resumen del armado, que quedan pegados debajo) y --hpad el alto completo, con las secciones. */
    const hdr = document.querySelector("header.site"), HM = window.matchMedia && matchMedia("(min-width:761px) and (max-width:1400px)");
    const fixH = () => { if (!hdr || !HM) return;
      if (!HM.matches) { H.classList.remove("hfix"); H.style.removeProperty("--hh"); H.style.removeProperty("--hpad"); return; }
      H.classList.add("hfix"); const h = hdr.offsetHeight; if (!h) return;
      H.style.setProperty("--hh", h + "px"); if (!H.classList.contains("baja")) H.style.setProperty("--hpad", h + "px"); };
    if (hdr && HM) { if (window.ResizeObserver) new ResizeObserver(fixH).observe(hdr); if (HM.addEventListener) HM.addEventListener("change", fixH); fixH(); }
    /* auditoría 18/12 · K10 (KY-A2-04): el Asistente flotante seguía tapando «Ir a la tienda», «¿Precio mal?» o
       «Empezar de nuevo» al cargar la página y al volver a subir. Ahora, cada vez que la página se queda quieta, se
       mira qué hay debajo de su lugar: si hay un enlace o un botón, el Asistente se corre a un costado («tapa», igual
       que al bajar) y vuelve cuando su lugar queda libre. Con el teclado sigue a la vista (:focus-visible). */
    const INT = "a[href]:not(.stretch),button,input,select,textarea,summary,[role=button]";
    const dodge = () => { const f = document.getElementById("ctas-btn");
      if (!f || getComputedStyle(f).display === "none" || f.getAttribute("aria-expanded") === "true") { H.classList.remove("tapa"); return; }
      const r = f.getBoundingClientRect(); let dx = 0;
      try { dx = new DOMMatrixReadOnly(getComputedStyle(f).transform).m41 || 0; } catch (e) { }
      const L = r.left - dx, T = r.top, W = r.width, Hh = r.height; let hit = false;
      for (const fx of [.15, .5, .85]) for (const fy of [.15, .5, .85]) { if (hit) break;
        const x = L + W * fx, y = T + Hh * fy; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        hit = document.elementsFromPoint(x, y).some(el => !f.contains(el) && !el.closest("#ctas-p") && el.closest(INT) && !f.contains(el.closest(INT))); }
      H.classList.toggle("tapa", hit); };
    let dt = 0; const later = () => { clearTimeout(dt); dt = setTimeout(dodge, 140); };
    addEventListener("scroll", later, { passive: true }); addEventListener("resize", later, { passive: true });
    if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
    [1500, 4000].forEach(ms => setTimeout(dodge, ms));   // el Asistente y las tablas se dibujan un poco después
    window.KN_DODGE = dodge;
    // Datos opcionales del sitio (aviso de actualización, mail de contacto, avisos de bajas).
    knData("data/config.json").catch(() => null).then(cfg => {
      cfg = cfg || {};
      const c = cfg.contact_email;
      if (typeof c === "string" && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(c)) { const li = document.getElementById("fcontact"); li.hidden = false; li.innerHTML = `<a href="mailto:${esc(c)}">${esc(c)}</a>`; }
      const A = cfg.alerts || {}, ok = u => typeof u === "string" && /^https:\/\//.test(u);
      /* revisión 16/12, punto 12: aporte voluntario (config.json → "aporte"); vacío = no se muestra en ningún lado */
      if (ok(cfg.aporte)) { window.KN_APORTE = cfg.aporte.trim(); document.getElementById("faporte").hidden = false; document.querySelectorAll(".kn-aporte").forEach(el => { el.hidden = false; }); document.querySelectorAll(".kn-aporte-a").forEach(a => { a.href = window.KN_APORTE; }); }
      setupAds(cfg.ads || {});
      setupStats(cfg.stats || {});
      // Cuentas (actualización 32): solo si config.json tiene los datos de Supabase; si no, no se carga nada.
      const ac = cfg.accounts || {};
      if (typeof ac.supabase_url === "string" && ac.supabase_url) document.getElementById("facct").hidden = false;
      if (typeof ac.supabase_url === "string" && ac.supabase_url && typeof ac.supabase_publishable_key === "string" && ac.supabase_publishable_key && !window.ACC && !document.querySelector('script[src$="js/account.js"]')) {
        // act. 55 (juez de rendimiento): el botón «Ingresar» (👤, lleva a Mi cuenta) se muestra enseguida, sin esperar la
        // librería. Antes lo mostraba js/account.js, que se cargaba en TODAS las páginas para cualquier visitante
        // (Supabase + cuentas: 58 KB comprimidos, 213 KB). Ahora, fuera de «Mi cuenta», solo se carga si este navegador
        // tiene una sesión guardada (la clave sb-…-auth-token que deja Supabase al ingresar) o si la dirección trae la
        // vuelta de un enlace de confirmación. Sin sesión no hay nada que sincronizar: seguir precios y la lista se
        // guardan igual en el navegador y se suben a la cuenta la próxima vez que se ingrese (account.js los junta).
        const okCfg = /^https:\/\/[a-z0-9-]{6,63}\.supabase\.co\/*$/.test(ac.supabase_url.trim()) && /^(sb_publishable_|eyJ)/.test(ac.supabase_publishable_key.trim());   // igual que ACC.validCfg, en corto
        const ab = document.getElementById("accbtn"); if (ab && okCfg) ab.hidden = false;
        const load = () => { if (window.ACC || document.querySelector('script[src$="js/account.js"]')) return;
          const sc = document.createElement("script"); sc.src = "js/account.js"; document.head.appendChild(sc); };
        if (/cuenta\.html$/.test(location.pathname)) load();
        else if (hasSession() || /(access_token|refresh_token|error_description)=|type=(recovery|signup|magiclink|invite)/.test(location.hash) || /[?&]code=/.test(location.search)) {
          // actualización 42: se carga cuando la página ya terminó de dibujarse y el teléfono está libre
          const idle = () => (window.requestIdleCallback || (f => setTimeout(f, 1500)))(load, { timeout: 4000 });
          if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true }); } }
      if (!isProducts && (ok(A.email_form_url) || ok(A.whatsapp_channel_url))) { const b = document.getElementById("abtn"); b.hidden = false; b.onclick = () => { location.href = "productos.html?avisos=1"; }; }
    });
    knData("data/meta.json").catch(() => null).then(m => {
      if (m && m.updated) { const d = new Date(m.updated); if (!isNaN(d)) document.getElementById("fupd").textContent = "Última lectura de precios: " + d.toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }); }
    });
  }

  /* actualización 42: medición de visitas SIN cookies con GoatCounter (https://www.goatcounter.com, código abierto).
     APAGADA mientras data/config.json no tenga "stats": {"goatcounter": "<código>"} (el nombre elegido al crear la cuenta).
     No usa cookies ni guarda la IP: cuenta visitas por página, de qué sitio vino la persona, navegador, pantalla y país. */
  function setupStats(st) {
    const code = typeof st.goatcounter === "string" && /^[a-z0-9][a-z0-9-]{1,48}$/.test(st.goatcounter) ? st.goatcounter : null;
    if (!code || navigator.webdriver || document.querySelector("script[data-goatcounter]")) return;
    const sc = document.createElement("script"); sc.async = true; sc.src = "https://gc.zgo.at/count.js";
    sc.dataset.goatcounter = "https://" + code + ".goatcounter.com/count"; document.head.appendChild(sc);
    /* act. 45 (idea de SuperBarato): cuántas veces se toca un enlace hacia cada tienda («salida-<sitio>»). Sirve para
       mostrarle a una tienda cuánta gente le mandamos. No guarda quién fue ni qué más hizo. */
    document.addEventListener("click", e => {
      const a = e.target.closest && e.target.closest("a[href^='http']"); if (!a) return;
      let h; try { h = new URL(a.href).hostname.replace(/^www\./, ""); } catch (x) { return; }
      if (!h || h === location.hostname || /goatcounter|github\.(io|com)|wa\.me|whatsapp/.test(h)) return;
      try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "salida-" + h, title: "Ir a " + h, event: true }); } catch (x) { }
    }, true);
  }

  /* Publicidad y medición: APAGADAS mientras data/config.json no tenga los identificadores (ads.client / ads.analytics_id).
     Los anuncios van solo en lugares fijos marcados con <div class="ad-slot" data-slot="…">; nunca cambian resultados ni orden. */
  function setupAds(ads) {
    const client = typeof ads.client === "string" && /^ca-pub-\d{10,20}$/.test(ads.client) ? ads.client : null;
    const ga = typeof ads.analytics_id === "string" && /^G-[A-Z0-9]{4,}$/.test(ads.analytics_id) ? ads.analytics_id : null;
    if (!client && !ga) return;
    const add = (src, attrs) => { const sc = document.createElement("script"); sc.async = true; sc.src = src; Object.assign(sc, attrs || {}); document.head.appendChild(sc); };
    if (ga) { add("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ga)); window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag("js", new Date()); window.gtag("config", ga, { anonymize_ip: true }); }
    if (client) {
      add("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client), { crossOrigin: "anonymous" });
      const slots = ads.slots || {};
      document.querySelectorAll(".ad-slot[data-slot]").forEach(el => { const id = slots[el.dataset.slot]; if (!/^\d{6,12}$/.test(String(id || ""))) return;
        el.hidden = false; el.innerHTML = `<span class="ad-lbl">Publicidad</span><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(client)}" data-ad-slot="${esc(id)}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { } });
    }
    // aviso de cookies (una sola vez por navegador)
    let seen = false; try { seen = localStorage.getItem("cookies-aviso") === "1"; } catch (e) { }
    if (seen) return;
    document.body.insertAdjacentHTML("beforeend", `<div id="ckbar" role="region" aria-label="Aviso de cookies"><p>Usamos cookies de Google para ${client ? "mostrar publicidad" : ""}${client && ga ? " y " : ""}${ga ? "medir las visitas" : ""}. Los anuncios no cambian los resultados. <a href="privacidad.html">Más información</a></p><button type="button" id="ckok">Entendido</button></div>`);
    document.getElementById("ckok").onclick = () => { try { localStorage.setItem("cookies-aviso", "1"); } catch (e) { } document.getElementById("ckbar").remove(); };
  }

  const CTL = window.CTL = {
    // Actualiza el numerito del carrito (se muestra solo si hay productos en la lista).
    count(n) { const el = document.getElementById("lcount"); if (!el) return; const prev = +el.dataset.n || 0;
      el.textContent = n > 99 ? "99+" : String(n); el.dataset.n = String(n);
      if (n > prev) { const b = document.getElementById("lbtn"); [el, b].forEach(x => { x.classList.remove("bump"); void x.offsetWidth; x.classList.add("bump"); }); } },
    listCount
  };
  /* Aparición suave al hacer scroll: tarjetas, paneles y secciones (también lo que se dibuja después con JS).
     Con "reducir movimiento" o en navegadores automatizados (pruebas) no se oculta nada. */
  const RV = ".panel,.col,.card,.tile,.cat,.dp,.how>div,.trust>div,.bc,.rc,.vc,.sec-h,.hero .stat,table.gt tr,.part,.opts>*";
  function setupReveal() {
    const off = matchMedia("(prefers-reduced-motion:reduce)").matches || navigator.webdriver && !/[?&]anim=1/.test(location.search);
    if (off || !("IntersectionObserver" in window)) { document.documentElement.classList.add("noanim"); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ct-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    /* late = lo que se dibuja después por una acción de la persona (elegir una opción, filtrar, cambiar de paso…):
       si ya está a la vista aparece directamente, sin desvanecerse (solo se anima lo que entra al desplazar). */
    const scan = (root, late) => { const els = [...(root.querySelectorAll ? root.querySelectorAll(RV) : [])]
        .filter(el => !el.classList.contains("ct-rv") && !el.closest(".modal,#ctas-p,header.site,footer.site,[data-norv]"));
      const vh = innerHeight, show = late ? els.map(el => el.getBoundingClientRect().top < vh) : [];   // primero se mide todo…
      els.forEach((el, i) => { if (show[i]) return;                                                     // …después se escribe
        const sib = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
        el.style.setProperty("--d", Math.min(sib, 8) * 45 + "ms"); el.classList.add("ct-rv"); io.observe(el); }); };
    // act. 55 (juez de rendimiento): al cargar tampoco se oculta lo que ya está a la vista (antes desaparecía todo hasta
    // 0,9 s y volvía a aparecer: la página parecía más lenta y la foto principal se pintaba tarde). Solo se anima lo de abajo.
    scan(document, true);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(nd => { if (nd.nodeType === 1) { if (nd.matches && nd.matches(RV)) { scan(nd.parentElement || document, true); } else scan(nd, true); } })))
      .observe(document.body, { childList: true, subtree: true });
    // red de seguridad: si algo quedó oculto (por ejemplo, al imprimir), se muestra
    addEventListener("beforeprint", () => document.querySelectorAll(".ct-rv").forEach(e => e.classList.add("ct-in")));
  }
  /* Mientras la página (o una ventana con desplazamiento propio) se desliza, se pausan los efectos de «pasar el mouse» de las
     tarjetas: si no, cada tarjeta que pasa bajo el puntero se vuelve a dibujar y el desplazamiento se traba. */
  (function () {
    let t = 0; const root = document.documentElement;
    const on = () => { if (!t) root.classList.add("ct-scrolling"); clearTimeout(t); t = setTimeout(() => { root.classList.remove("ct-scrolling"); t = 0; }, 160); };
    document.addEventListener("scroll", on, { passive: true, capture: true });
  })();
  // actualización 39: app instalable y apertura sin conexión (sw.js). Se registra después de cargar para no demorar nada.
  /* actualización 40: precarga la página a la que probablemente vas (al apoyar el mouse ~0,2 s o al tocar con el dedo),
     con las «Speculation Rules» del navegador (la técnica del proyecto quicklink de Google, sin librerías). Solo páginas de
     este sitio y solo el HTML (no ejecuta nada); los navegadores que no lo soportan lo ignoran. */
  try {
    if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
      const sr = document.createElement("script"); sr.type = "speculationrules";
      sr.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "*cuenta.html*" } },
        { not: { selector_matches: "a.stretch, [data-open], [target=_blank], [download]" } }] }, eagerness: "moderate" }] });
      document.head.appendChild(sr);
    }
  } catch (e) { /* sin precarga */ }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => null); });
  if (document.body) mountHeader(); else document.addEventListener("DOMContentLoaded", mountHeader);
  // auditoría 18/12 · K12: destino de «Saltar al contenido» (si el <main> ya tiene otro id, el enlace apunta a ese)
  function skipTarget() { const m = document.querySelector("main"), a = document.querySelector(".kn-skip"); if (!m || !a) return;
    if (!m.id) m.id = "main"; if (!m.hasAttribute("tabindex")) m.setAttribute("tabindex", "-1"); a.setAttribute("href", "#" + m.id); }
const after = () => { skipTarget(); mountFooter(); mountTabs(); setupReveal(); try { backCloses(); } catch (e) { } try { netAndInstall(); } catch (e) { } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", after); else after();
})();
