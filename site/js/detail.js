/* KyraNoHard · piezas de detalle de producto compartidas (ventana de detalle de «Productos» y página producto.html). */
(function (root) {
  "use strict";
  const DET = {};
  const CT = root.CT || (typeof require !== "undefined" ? require("./lib.js") : null);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ARS = n => n == null ? "—" : "$" + Math.round(n).toLocaleString("es-AR");
  const price = o => o.price_cash ?? o.price_list;
  const COLORS = ["#1f6feb", "#e0763a", "#12a37a", "#b04ad6", "#d6a31f", "#d64a6a", "#4a9ed6"];
  /* ctx = { HIST, META, CFG, REP, stale(store) } — stale devuelve el texto de antigüedad (o "") */
  DET.chart = function (g, ctx) {
    const { HIST, META } = ctx, best = x => price(x.offers[0]);

  const allL=g.offers.map((o,i)=>({o,c:COLORS[i%COLORS.length],s:(HIST[o.k]||[]).map(x=>[x[0],x[1]])})).filter(l=>l.s.length);
  // act. 51 (jueces): con 20+ tiendas el gráfico era una maraña. Se dibuja el mejor precio de cada día (todas las tiendas)
  // y las 4 tiendas más baratas de hoy; el resto queda en la tabla de ofertas.
  const MAXL=4,lines=allL.slice(0,MAXL),more=allL.length-lines.length;
  if(allL.length>1){const ds=[...new Set(allL.flatMap(l=>l.s.map(x=>x[0]).filter(Boolean)))].sort(),bs=[];
    ds.forEach(d=>{const v=allL.map(l=>{let p=null;for(const x of l.s){if(!x[0]||x[0]<=d)p=x[1];else break}return p}).filter(x=>x!=null);
      if(v.length){const m=Math.min(...v);if(!bs.length||bs[bs.length-1][1]!==m)bs.push([d,m])}});
    if(bs.length)lines.unshift({o:{store:"Mejor precio (todas las tiendas)"},c:"currentColor",w:3.4,best:1,s:bs})}
  const today=(META.updated||new Date().toISOString()).slice(0,10),D=d=>new Date(d).getTime();
  const all=lines.flatMap(l=>l.s.filter(x=>x[0]).map(x=>D(x[0])));
  const pts=lines.flatMap(l=>l.s.map(x=>x[1]));
  if(!pts.length)return "";
  const t0=Math.min(...all,D(today)-86400000*7),t1=Math.max(D(today),...all);
  const mn=Math.min(...pts),mx=Math.max(...pts),pad=(mx-mn)*.15||mx*.05,lo=mn-pad,hi=mx+pad;
  // act. 55: en el celular el dibujo es más angosto y la letra más grande (antes, 11 px escalados quedaban en ~5 px)
  const nar=typeof innerWidth==="number"&&innerWidth<640,FS=nar?16:12;
  const W=nar?420:760,H=nar?260:230,L=nar?96:70,R=10,T=10,B=nar?30:26,X=t=>L+(t-t0)/(t1-t0||1)*(W-L-R),Y=p=>T+(1-(p-lo)/(hi-lo))*(H-T-B);
  let svg=`<svg viewBox="0 0 ${W} ${H}">`;
  for(let i=0;i<=3;i++){const p=lo+(hi-lo)*i/3,y=Y(p);svg+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="currentColor" opacity=".12"/><text x="${L-6}" y="${y+4}" text-anchor="end" font-size="${FS}" fill="currentColor" opacity=".75">${ARS(p)}</text>`}
  for(let i=0;i<=4;i+=nar?2:1){const t=t0+(t1-t0)*i/4;svg+=`<text x="${X(t)}" y="${H-6}" text-anchor="${i==0?"start":i==4?"end":"middle"}" font-size="${FS}" fill="currentColor" opacity=".75">${new Date(t).toLocaleDateString("es-AR",{day:"numeric",month:"short"})}</text>`}
  lines.forEach(l=>{let d="",prev=null;
    const s=l.s.map(x=>[x[0]?D(x[0]):t0,x[1]]);s.push([D(today),s[s.length-1][1]]);
    s.forEach(([t,p],i)=>{d+=i==0?`M${X(t)},${Y(p)}`:`H${X(t)}V${Y(p)}`});
    svg+=`<path d="${d}" fill="none" stroke="${l.c}" stroke-width="${l.w||2}" stroke-linejoin="round"${l.best?' opacity=".85"':' stroke-dasharray="5 3"'}/>`;
    const e=s[s.length-1];svg+=`<circle cx="${X(e[0])}" cy="${Y(e[1])}" r="3.5" fill="${l.c}"/>`});
  svg+=`</svg><div class="leg">${lines.map(l=>`<span><i style="background:${l.c}"></i>${l.best?"<b>"+esc(l.o.store)+"</b>":esc(l.o.store)}</span>`).join("")}${more>0?`<span class="sub">y ${more} tienda${more>1?"s":""} más (en la tabla)</span>`:""}</div>`;
  const n=Math.max(...lines.map(l=>l.s.length));
  const top=g.offers[0],ts=HIST[top.k]||[],tv=ts.map(x=>x[1]);
  const msg=tv.length>=3&&price(top)<=Math.min(...tv)?"Es el precio más bajo registrado de esta tienda.":tv.length?`Precio más bajo registrado en ${esc(top.store)}: ${ARS(Math.min(...tv))}.`:"";
  return `<div class="chart"><b>Historial de precio</b> <span class="sub">${msg} ${n<3?"El historial se va armando con cada actualización.":""}</span>${svg}</div>`;
  };
  /* actualización 43: ¿la baja es real? Precio habitual = mediana del mejor precio de cada día en los últimos 30 días
     (sin contar hoy), con el historial de las ofertas actuales. Hacen falta al menos 14 días con datos; si no, no se opina.
     → { med, days, cur, diff (fracción respecto de lo habitual) } o null. */
  DET.usual = function (g, HIST, today) {
    const DAY = 864e5, t1 = Date.parse(String(today || "").slice(0, 10));
    if (!(t1 > 0) || !g || !g.offers || !g.offers.length) return null;
    const series = g.offers.filter(o => !o.anom && o.stock !== false).map(o => (HIST[o.k] || []).filter(x => x[0] && x[1] > 0).map(x => [Date.parse(x[0]), x[1]]).sort((a, b) => a[0] - b[0])).filter(s => s.length);
    const vals = [];
    for (let d = 1; d <= 30; d++) {
      const t = t1 - d * DAY; let best = null;
      for (const s of series) { let v = null; for (const x of s) { if (x[0] <= t) v = x[1]; else break; } if (v != null && (best == null || v < best)) best = v; }
      if (best != null) vals.push(best);
    }
    const top = g.offers.find(o => !o.anom && o.stock !== false), cur = top && price(top);
    if (vals.length < 14 || !(cur > 0)) return null;
    vals.sort((a, b) => a - b);
    const med = vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2;
    return { med, days: vals.length, cur, diff: (cur - med) / med };
  };
  DET.verdict = function (g, ctx) {
    const u = DET.usual(g, ctx.HIST || {}, (ctx.META && ctx.META.updated) || new Date().toISOString());
    if (!u) return "";
    const pct = Math.round(Math.abs(u.diff) * 100), drop = !!(g.chg && g.chg.pct < 0 && !(g.offers[0] && g.offers[0].anom));
    // mejoras 27/12 · 11 (juez 06): «Más caro que lo habitual: … por encima de su precio habitual…» repetía «habitual»
    // dos veces en una línea; en «Buen precio» y «Más caro» ahora dice «su precio de los últimos N días».
    const base = `su precio habitual de los últimos ${u.days} días (${ARS(u.med)})`, base2 = `su precio de los últimos ${u.days} días (${ARS(u.med)})`;
    let cls = "", txt = "";
    /* act. 56 (ideas de otros comparadores): el cartel siempre dice en una palabra si conviene, para cualquier producto
       con historial: «Buen precio», «Precio normal», «Más caro que lo habitual» u «Oferta inflada» (subió antes de bajar).
       act. 55: si antes de bajar estaba más caro que cualquier otra tienda (o que todos los productos parecidos), la baja
       no es una oferta: no se dice «Baja real» aunque esté por debajo de su propio historial */
    if (drop && g.chg.hi) { cls = "sub"; txt = "⚠ Oferta dudosa: bajó, pero antes estaba más caro que en las demás tiendas o que casi todos los productos parecidos: no es una oferta especial."; }
    else if (u.diff <= -0.05) { cls = "dn"; txt = `✓ ${drop ? "Baja real" : "Buen precio"}: está ${pct}% por debajo de ${base2}.`; }
    else if (u.diff >= 0.05) { cls = "up"; txt = `▲ Más caro que lo habitual: hoy está ${pct}% por encima de ${base2}.${drop ? " Bajó hace poco, pero antes había subido más." : ""}`; }
    else if (drop && g.chg.pct <= -5) { cls = "sub"; /* solo si la «baja» fue grande: una de 1 o 2% no merece el aviso */ txt = `⚠ Oferta inflada: antes había subido, y la baja solo lo dejó en ${base.replace(/ \(.*\)$/, "")}: no es una oferta especial.`; }
    else { cls = "sub"; txt = `= Precio normal: está en ${base}.`; }
    const k = txt.indexOf(":") + 1;   // la palabra clave («Buen precio:», «Precio normal:»…) en negrita
    return `<div class="vd ${cls}" title="Se compara el mejor precio de hoy con el precio del medio de su historial: la mitad de los días costó menos y la otra mitad, más."><b>${esc(txt.slice(0, k))}</b>${esc(txt.slice(k))}</div>`;
  };
  /* revisión 16/12/2026 (juez 4: monitor 52% más barato en una tienda y el cartel solo decía «Buen precio»): si la más
     barata está más de 40% por debajo de la siguiente tienda, se avisa (puede ser un error de la tienda o una oferta) */
  DET.raro = function (g) {
    const o = g.offers || [], a = o[0], sig = a && o.filter(x => x.store !== a.store && !x.anom && price(x) != null).map(price).sort((x, y) => x - y)[0];
    return a && !a.anom && sig && price(a) < sig * 0.6 ? `<div class="vd sub raro"><b>⚠ Mucho más barato que en las demás tiendas:</b> la siguiente lo tiene a ${ARS(sig)}. Puede ser una oferta o un error de la tienda: confirmalo antes de comprar.</div>` : "";
  };
  /* act. 45: cuánto hace que la tienda no responde («precio de hace 3 días»); "" si está al día */
  DET.staleTxt = function (META, s, now) {
    const m = ((META && META.stores) || {})[s];
    if (!m || m.ok) return "";
    const d = m.last_ok ? ((now || Date.now()) - Date.parse(m.last_ok)) / 864e5 : NaN;
    if (!(d >= 1)) return "dato viejo";
    const n = Math.floor(d);
    return `precio de hace ${n} ${n === 1 ? "día" : "días"}`;
  };
  /* act. 56: cuándo se leyó por última vez el precio de cada tienda (meta.json → stores[s].last_ok):
     { t: "hace 3 h" | "hace 2 días", h: horas } o null si no se sabe */
  DET.age = function (META, s, now) {
    const m = ((META && META.stores) || {})[s], t = m && Date.parse(m.last_ok || "");
    if (!(t > 0)) return null;
    const h = Math.max(0, ((now || Date.now()) - t) / 36e5);
    if (h < 1) return { t: "hace menos de 1 h", h };
    if (h < 48) { const n = Math.floor(h); return { t: `hace ${n} h`, h }; }
    const d = Math.floor(h / 24);
    return { t: `hace ${d} días`, h };
  };
  /* act. 56: botón «¿Precio mal?» de cada tienda. Abre un formulario corto y manda el aviso a la planilla de Google de
     Bruno (Apps Script propio de KyraNoHard: config.json → reportes_url; código en apps-script/Codigo.gs). Llega como
     sugerencia sin aprobar, así que nunca se publica. Sin dirección configurada, lleva a la página de contacto. */
  DET.REP_MOT = ["En la tienda el precio es otro", "La tienda no lo tiene en stock", "Es otro producto (no es el de la ficha)", "Otro problema"];
  DET.repText = function (g, store, price, mot, com, url) {
    return ["[Precio mal · KyraNoHard]", "Producto: " + g.name, "Tienda: " + store, "Precio que mostramos: " + (price ? ARS(+price) : "—"),
      "Motivo: " + mot, com ? "Comentario: " + com : "", "Ficha: " + url].filter(Boolean).join(" | ").replace(/[\u0000-\u001f]/g, " ").slice(0, 1000);
  };
  /* mejoras 27/12 · 12: antes el aviso se mandaba «a ciegas» (no-cors) y siempre decía «¡Gracias!», aunque la planilla no lo
     guardara. Ahora se lee lo que contesta el Apps Script ({ok}), igual que en SuperBarato (auditoría 18/12 · S9):
     true = guardado; false = no se guardó (se puede reintentar); null = salió pero no se pudo confirmar (no se reintenta
     solo, para no mandarlo dos veces). Sin conexión o si se repite enseguida, no se manda: devuelve {aviso}. */
  DET._repT = {};
  DET.repSend = async function (url, data, fx, now) {
    const t = now || Date.now(), k = data.texto || "", F = fx || (typeof fetch === "function" ? fetch : null);
    if (t - (DET._repT[k] || 0) < 30000) return { aviso: "Ya mandaste este aviso recién. Esperá un momento antes de mandar otro." };
    if (typeof navigator !== "undefined" && navigator.onLine === false) return { aviso: "No hay conexión a internet. Revisá tu señal y probá de nuevo." };
    let res;
    try { res = await F(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) }); }
    catch (e) { DET._repT[k] = t; return null; }
    const j = res && res.ok ? await res.json().catch(() => null) : { ok: false };
    if (!j || j.ok !== false) DET._repT[k] = t;
    if (j && j.ok === false && j.limite) return { aviso: "Llegaron muchos avisos juntos. Probá de nuevo en un rato." };
    return j && typeof j.ok === "boolean" ? j.ok : null;
  };
  DET.repMsg = r => r === true ? "¡Gracias! Recibimos el aviso. Lo revisamos a mano."
    : r === false ? "No pudimos guardarlo. Probá de nuevo en un rato."
    : r === null ? "Lo mandamos, pero no pudimos confirmar que haya llegado (puede ser la conexión). Si no lo ves corregido en unos días, probá de nuevo."
    : (r && r.aviso) || "No pudimos guardarlo. Probá de nuevo en un rato.";
  DET.repInit = function (getG, getCfg) {
    if (typeof document === "undefined" || DET._repOn) return;
    DET._repOn = true;
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("[data-rep-s]"); if (!b) return;
      const g = getG(), cfg = getCfg() || {}, url0 = cfg.reportes_url;
      if (!g) return;
      if (!(typeof url0 === "string" && /^https:\/\/script\.google\.com\//.test(url0))) { location.href = "contacto.html"; return; }
      const store = b.dataset.repS, price = b.dataset.repP;
      let d = document.getElementById("repd");
      if (!d) { d = document.createElement("dialog"); d.id = "repd"; d.className = "repd"; document.body.appendChild(d); }
      d.innerHTML = `<form method="dialog" id="repf"><h3>¿El precio de ${esc(store)} está mal?</h3>
        <p class="sub">Contanos qué viste. Lo revisamos a mano y lo corregimos. No hace falta dejar tus datos.</p>
        <fieldset><legend>¿Qué pasa?</legend>${DET.REP_MOT.map((m, i) => `<label><input type="radio" name="mot" value="${i}"${i ? "" : " checked"}> ${esc(m)}</label>`).join("")}</fieldset>
        <label for="repc">Comentario (opcional): por ejemplo, el precio que viste en la tienda</label>
        <textarea id="repc" maxlength="300" rows="3"></textarea>
        <p class="sub" id="repm" role="status"></p>
        <div class="repa"><button type="button" class="btn" id="repx">Cancelar</button><button type="submit" class="btn pri" id="repok">Enviar aviso</button></div></form>`;
      d.querySelector("#repx").onclick = () => d.close();
      d.querySelector("#repf").onsubmit = async ev => {
        ev.preventDefault();
        const ok = d.querySelector("#repok"), msg = d.querySelector("#repm"), mot = DET.REP_MOT[+(d.querySelector("input[name=mot]:checked") || {}).value || 0];
        ok.disabled = true; msg.textContent = "Enviando…";
        // mejoras 27/12 · 12: se lee la respuesta de la planilla y solo se dice «¡Gracias!» si de verdad se guardó
        const r = await DET.repSend(url0, { tipo: "sugerencia", nombre: "Aviso de precio", texto: DET.repText(g, store, price, mot, d.querySelector("#repc").value.trim(), location.href.split("#")[0]) });
        msg.textContent = DET.repMsg(r);
        if (r === true || r === null) {
          b.disabled = true; b.textContent = r ? "✓ Aviso enviado" : "Aviso enviado (sin confirmar)";
          setTimeout(() => d.open && d.close(), r ? 1600 : 6000);
        } else ok.disabled = false;
      };
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
      const r = d.querySelector("input[name=mot]"); if (r) r.focus();
    });
  };
  DET.offerRows = function (g, ctx) {
    const { CFG, REP, stale } = ctx;
  const list = g.offers.concat((g.old_offers || []).map(o => Object.assign({}, o, { _old: true })));
  // revisión 16/12/2026: «Más barata con stock» va en la más barata que tiene stock confirmado (antes, la primera fila,
  // aunque debajo hubiera precios menores sin stock o a confirmar); las filas sin stock confirmado se ven en gris
  // si ninguna tienda confirma stock, la más barata de las que no dicen «sin stock», con la etiqueta de siempre
  const menor = l => l.length ? l.reduce((a, b) => price(b) < price(a) ? b : a) : null, vivas = list.filter(o => !o._old && price(o) != null);
  const conStock = menor(vivas.filter(o => o.stock === true)), mb = conStock || menor(vivas.filter(o => o.stock !== false));
  const conCu = DET.hayCuotas(g, CFG);   // mejoras 27/12 · 5: si ninguna tienda publica cuotas, la columna no se muestra
  return list.map(o=>{
    const st=o.stock===true?'<span class="in">● Con stock</span>':o.stock===false?'<span class="out">● Sin stock</span>':'<span class="sub">a confirmar</span>';
    const rt=o.rating?` ⭐${o.rating.score}${o.rating.count?` (${o.rating.count})`:""}`:"";
    const ch=o.chg?` <span class="${o.chg.pct<0?"dn":"up"}">${o.chg.pct<0?"▼":"▲"} ${Math.abs(o.chg.pct).toLocaleString("es-AR")}%</span>`:"";
    // mejoras 27/12 · 5: sin dato de cuotas ya no dice «consultar» (3 de cada 4 precios no lo tienen): «no las publica»
    const cq=CT.cuotas(o,CFG.stores[o.store]),cu=cq?`${esc(cq.txt)}${cq.extra?`<div class="sub cuotot${cq.rec>0?" rec":""}">${esc(cq.extra)}</div>`:""}`:'<span class="sub" title="Esta tienda no publica sus cuotas en la página del producto">no las publica</span>';
    const sv=stale(o.store),stx=typeof sv==="string"&&sv?sv:sv?"dato viejo":"",ag=o._old?null:DET.age(ctx.META,o.store);
    return `<tr class="${o===mb?"best":""}${o.stock!==true&&o!==mb?" nost":""}${o._old?" old":""}${ag&&ag.h>48?" aged":""}"><td><b>${esc(o.store)}</b>${o===mb?`<span class="bestpill">Más barata${conStock?" con stock":""}</span>`:""}${rt}${REP.badge(o.store)}${stx?`<span class="warnpill" title="La tienda no responde a nuestras lecturas: el precio puede haber cambiado">${esc(stx)}</span> <a class="nl-a" href="tiendas.html#no-leidas">Sin actualizar: ¿por qué?</a>`:""}${o._old?'<span class="sub old-n">No cuenta como mejor precio: la tienda no se pudo leer en los últimos días</span>':""}${o.anom?'<span class="warnpill">precio inusual</span>':""}${REP.placeLine?REP.placeLine(o.store):""}${ag?`<span class="sub age" title="Cuándo leímos este precio en la tienda por última vez">Precio leído ${esc(ag.t)}</span>`:""}</td><td class="n" data-l="Efectivo / transf.">${ARS(o.price_cash)}${ch}</td><td class="n" data-l="Con tarjeta">${ARS(o.price_list)}</td>${conCu?`<td data-l="Cuotas">${cu}</td>`:""}<td data-l="Stock">${st}</td><td class="go"><a target="_blank" rel="noopener nofollow" href="${esc(o.url)}">Ir a la tienda ↗</a><button type="button" class="repb" data-rep-s="${esc(o.store)}" data-rep-p="${esc(o.price_cash??o.price_list??"")}">¿Precio mal?</button></td></tr>`}).join("");
  };
  DET.offersTable = (g, ctx) => `${DET.chip(g)}<div class="tw2 offt" tabindex="0" role="region" aria-label="Precios por tienda"><table><tr><th>Tienda</th><th class="n">Efectivo / transf.</th><th class="n">Con tarjeta</th>${DET.cuotasTh(g, ctx)}<th>Stock</th><th></th></tr>${DET.offerRows(g, ctx)}</table></div>`;
  /* mejoras 27/12 · 5: ¿alguna tienda de este producto publica cuotas (en su página o con la regla de la tienda)? */
  DET.hayCuotas = (g, CFG) => (g.offers || []).concat(g.old_offers || []).some(o => CT.cuotas(o, ((CFG && CFG.stores) || {})[o.store]));
  DET.cuotasTh = (g, ctx) => DET.hayCuotas(g, ctx && ctx.CFG) ? "<th>Cuotas</th>" : "";
  /* mejoras 27/12 · 9 (juez 09): el mismo chip y la misma memoria, más barato en otra marca o modelo (build_data →
     mark_cheaper_chip). No es la misma placa: se dice, con el stock de cada una. */
  DET.chip = function (g) {
    const c = g && g.chip;
    if (!c || !Array.isArray(c.o) || !c.o.length) return "";
    const li = c.o.map(x => `<li><a href="${esc(DET.url(x.id))}">${esc(x.name)}</a>: <b>${ARS(x.p)}</b> en ${esc(x.s)}${x.c ? "" : ' <span class="sub">(stock a confirmar)</span>'}</li>`).join("");
    const mas = c.n > c.o.length ? `<span class="sub">Hay ${c.n - c.o.length} más con este chip.</span> ` : "";
    return `<div class="vd sub chipx" role="note"><b>${esc(c.t)}: hay ${c.n === 1 ? "otra placa más barata" : "otras placas más baratas"} con el mismo chip</b><ul style="margin:4px 0;padding-left:20px">${li}</ul>${mas}<span class="sub">No son la misma placa: pueden cambiar la marca, el tamaño (por ejemplo, Low Profile) o la refrigeración. Comparalas antes de comprar.</span></div>`;
  };
  // mejoras 27/12 · 8: la página fija producto-<id>.html cuando está publicada (window.knFicha, en layout.js)
  DET.url = id => (typeof window !== "undefined" && window.knFicha) ? window.knFicha(id) : "producto.html?id=" + encodeURIComponent(id);
  /* act. 55: parte del catálogo de un producto (data/p512/NN.json: el producto completo, con los enlaces a las tiendas, y
     el historial de sus ofertas). Misma cuenta que build_data.py → shard_of; la carpeta lleva la cantidad de partes
     (SHARD_DIR). La usan la ficha (producto.js) y la vista rápida de «Productos». */
  DET.SHARDS = 512;
  DET.shardOf = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h % DET.SHARDS; };
  DET.shardUrl = id => "data/p" + DET.SHARDS + "/" + String(DET.shardOf(id)).padStart(2, "0") + ".json";
  if (typeof module !== "undefined" && module.exports) module.exports = DET; else root.DET = DET;
})(typeof self !== "undefined" ? self : this);
