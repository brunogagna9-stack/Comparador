/* KyraNoHard · ficha de producto (etapa 12: antes estaba dentro de producto.html; ahora la comparten las
   páginas fijas producto-<id>.html, que solo traen el contenido inicial para buscadores). */
const $=s=>document.querySelector(s),{ARS,esc}=CT;
const CATS={procesadores:"Procesadores",motherboards:"Motherboards (placas madre)","placas-de-video":"Placas de video","memorias-ram":"Memorias RAM",almacenamiento:"Almacenamiento",refrigeracion:"Refrigeración",fuentes:"Fuentes",gabinetes:"Gabinetes",monitores:"Monitores",notebooks:"Notebooks","pcs-armadas":"PCs armadas",mouses:"Mouse",teclados:"Teclados",auriculares:"Auriculares",perifericos:"Otros periféricos",redes:"Redes",accesorios:"Cables y accesorios",otros:"Otros"};
const price=o=>o.price_cash??o.price_list;
let FOLLOW={};try{FOLLOW=JSON.parse(localStorage.getItem("seg")||"{}")}catch{}
let LIST=[];try{LIST=JSON.parse(localStorage.getItem("lista")||"[]")}catch{}
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const tagH=(t,n)=>{const [l,h]=CT.TAGS[t]||CT.TAGS.nd;return `<span class="tag t-${t}" title="${esc(h+(n?" — "+n:""))}">${l}</span>`};
/* actualización 39: para buscadores. Dirección canónica, descripción y datos estructurados (schema.org Product con
   AggregateOffer: rango de precios, cantidad de tiendas y disponibilidad). Solo datos reales de las ofertas. */
function seo(g){
  try{
    // etapa 12: cada producto con precio tiene su página fija (producto-<id>.html), que es la dirección para buscadores
    const fixed=(window.KN_PID===g.id||window.KN_FICHAS)&&/^[a-z0-9][a-z0-9._-]*$/.test(g.id)&&(g.offers||[]).some(o=>(o.price_cash??o.price_list)>0);   // KN_FICHAS: la última actualización generó las páginas fijas
    const url=new URL(fixed?"producto-"+g.id+".html":"producto.html?id="+encodeURIComponent(g.id),location.href).href;
    if(fixed&&/\/producto\.html$/.test(location.pathname))try{history.replaceState(history.state,"",url+location.hash)}catch{}   // se comparte y se guarda la dirección fija, sin recargar
    const set=(sel,mk)=>{let el=document.head.querySelector(sel);if(!el){el=mk();document.head.appendChild(el)}return el};
    set('link[rel="canonical"]',()=>Object.assign(document.createElement("link"),{rel:"canonical"})).href=url;
    const live=(g.offers||[]).filter(o=>!o.anom&&(o.price_cash??o.price_list)>0),inStock=live.filter(o=>o.stock!==false);
    const pool=inStock.length?inStock:live,ps=pool.map(o=>o.price_cash??o.price_list).sort((a,b)=>a-b);
    const n=new Set(live.map(o=>o.store)).size,money=v=>"$"+Math.round(v).toLocaleString("es-AR");
    const d=ps.length?`${g.name}: desde ${money(ps[0])} en ${n} tienda${n===1?"":"s"} de Argentina. Compará precios y stock en KyraNoHard.`:`${g.name}: precios y stock en tiendas de Argentina, en KyraNoHard.`;
    set('meta[name="description"]',()=>Object.assign(document.createElement("meta"),{name:"description"})).content=d;
    if(!ps.length)return;
    const ld={"@context":"https://schema.org","@type":"Product",name:g.name,url,
      ...(g.image&&/^https:\/\//.test(g.image)?{image:[g.image]}:{}),...(g.brand?{brand:{"@type":"Brand",name:g.brand}}:{}),
      offers:{"@type":"AggregateOffer",priceCurrency:"ARS",lowPrice:ps[0],highPrice:ps[ps.length-1],offerCount:pool.length,
        availability:inStock.length?"https://schema.org/InStock":"https://schema.org/OutOfStock"}};
    let sc=document.getElementById("ld-product");if(!sc){sc=document.createElement("script");sc.type="application/ld+json";sc.id="ld-product";document.head.appendChild(sc)}
    sc.textContent=JSON.stringify(ld).replace(/</g,"\\u003c");
  }catch(e){}
}
/* actualización 43: «Reportar un error». Abre un mail ya armado (producto, dirección y tiendas) al contacto del sitio;
   sin mail de contacto configurado, lleva a la página de contacto. No se envía nada automáticamente. */
function reportLink(g,CFG){
  const em=CFG&&CFG.contact_email,ok=typeof em==="string"&&/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(em);
  const body=["Hola, encontré un error en esta ficha de KyraNoHard.","","Producto: "+g.name,"Dirección: "+location.href.split("#")[0],"Tiendas: "+g.offers.map(o=>o.store).join(", "),"",
    "¿Qué está mal? (borrá lo que no corresponda)","- El precio no coincide con el de la tienda","- Se juntaron productos distintos","- La foto o el nombre no son de este producto","- Una especificación es incorrecta","- Otro:","","Detalle:",""].join("\n");
  const href=ok?`mailto:${encodeURIComponent(em).replace(/%40/g,"@")}?subject=${encodeURIComponent("Error en una ficha: "+g.name.slice(0,80))}&body=${encodeURIComponent(body)}`:"contacto.html";
  return `<p class="sub" style="margin-top:22px">¿Un precio está mal? Tocá «¿Precio mal?» al lado de esa tienda. ¿Otro error en la ficha (productos distintos juntos, la foto)? <a href="${esc(href)}" id="rep">Reportar un error</a>${ok?" — se abre un mail ya armado; lo revisamos a mano.":"."}</p>`;
}
/* actualización 42: precio aproximado en dólares (cotización de DolarApi.com que se guarda en cada actualización).
   Solo se muestra si la cotización tiene menos de 7 días; siempre con la fuente y la fecha. */
function usdLine(ars,D){
  try{
    if(!ars||!D||!D.casas||!D.casas.oficial)return "";
    const t=Date.parse(D.leido);if(!(t>0)||Date.now()-t>7*864e5)return "";
    const u=n=>"US$ "+Math.round(ars/n).toLocaleString("es-AR"),C=D.casas;
    const parts=[["oficial","oficial"],["blue","blue"],["tarjeta","tarjeta"]].filter(([k])=>C[k]&&C[k].venta>0).map(([k,l])=>`${u(C[k].venta)} <span class="sub">${l}</span>`);
    const f=new Date(t).toLocaleDateString("es-AR",{day:"numeric",month:"numeric"});
    return `<div class="usd" title="Precio en pesos dividido por la cotización de venta de cada dólar">≈ ${parts.join(" · ")} <span class="sub">· cotización <a href="https://dolarapi.com" target="_blank" rel="noopener">DolarApi.com</a> del ${esc(f)}</span></div>`;
  }catch{return ""}
}
// act. 55: la cuenta de la parte del catálogo (misma que build_data.py → shard_of) está en js/detail.js: DET.shardUrl(id)
// act. 55: config.json y meta.json salen del pedido compartido de js/layout.js (window.knData); si falla, se piden acá como antes
async function j(u,d){try{if(window.knData&&/^data\/(config|meta)\.json$/.test(u))return await knData(u)}catch{}try{const r=await fetch(u,{cache:"no-cache"});if(!r.ok)throw 0;return await r.json()}catch{return d}}
function imgFail(el){const fb=el.dataset.fb;if(fb&&el.src!==fb){el.src=fb;return}const sp=document.createElement("span");sp.className="ph";sp.innerHTML=`${ICONS.svg(el.dataset.cat||"otros",44)}Sin foto`;el.replaceWith(sp)}
window.imgFail=imgFail;
function specs(g,HW,PR,META,SP){
  try{
    const C=CT.makeCompare(CT.create(HW,PR,META,SP)),cmp=C.compare([C.item(g)],{res:1});
    const rows=cmp.rows.filter(r=>!["name","price","store","stock"].includes(r.id)&&r.cells[0].tag!=="nd");
    if(!rows.length)return `<p class="sub">Todavía no tenemos especificaciones para este producto. No las inferimos: preferimos mostrar solo lo que podemos respaldar.</p>`;
    return `<div class="tw2" tabindex="0" role="region" aria-label="Especificaciones técnicas"><table class="spec">${rows.map(r=>{const c=r.cells[0];return `<tr><td>${esc(r.label)}</td><td>${r.id==="official"&&c.url?`<a href="${esc(c.url)}" target="_blank" rel="noopener nofollow">${esc(c.disp)}</a>`:esc(c.disp)} ${c.tag?tagH(c.tag,c.note):""}</td></tr>`}).join("")}</table></div><p class="sub" style="margin-top:6px">Las etiquetas indican qué tan confiable es cada dato (verificado contra la ficha oficial, estimado, pendiente de verificar).</p>`;
  }catch{return `<p class="sub">No se pudieron calcular las especificaciones de este producto.</p>`}
}
(async()=>{
  const id=window.KN_PID||new URLSearchParams(location.search).get("id");   // etapa 12: la página fija trae el id
  // actualización 38: se baja solo la parte del catálogo de este producto (data/p512/NN.json, ~15 KB); si todavía no
  // existe (sitio sin regenerar) o no lo tiene, se usa el catálogo completo como antes.
  // act. 55: la base de hardware y las fichas técnicas solo sirven para «Especificaciones», que va al final: se piden en
  // paralelo pero la página se dibuja sin esperarlas. specs.json (1,6 MB, 128 KB comprimido) solo si el producto tiene
  // ficha (g.spec): sin eso CT.create no la usa (lib.js → C.spec).
  // mejoras 27/12 · 10: la parte del catálogo ya trae la ficha técnica (SH.s); specs.json queda de respaldo.
  const HWP=j("data/hardware.json",null);
  const [SH,META,CFG,STORES,DOL]=await Promise.all([id?j(DET.shardUrl(id),null):null,j("data/meta.json",{}),j("data/config.json",{stores:{}}),j("data/stores.json",{stores:{}}),j("data/dolar.json",null)]);
  window.KN_FICHAS=!!(META&&META.fichas);
  let g=SH&&SH.g&&SH.g[id],HIST=(SH&&SH.h)||{};
  if(!g&&id){const AL=await j("data/alias.json",{});if(AL&&typeof AL[id]==="string"&&AL[id]!==id){location.replace("producto.html?id="+encodeURIComponent(AL[id])+location.hash);return}}   // act. 50: ficha unida a otra
  // act. 50: si la parte del catálogo existe y el producto no está, NO se baja el catálogo entero (6 MB) para confirmarlo
  if(!g&&!(SH&&SH.g)){const [PR,H]=await Promise.all([j("data/products.json",[]),j("data/history.json",{})]);g=(Array.isArray(PR)?PR:[]).find(x=>x.id===id);HIST=H}
  const PR=g?[g]:[];
  REP.set(STORES);
  if(!g||!g.offers||!g.offers.length){try{const m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.appendChild(m)}catch{}   // act. 50: no es una página para buscadores
    $("#pd").innerHTML=`<div class="empty"><h2>No encontramos este producto</h2><p>Puede que la tienda ya no lo publique o que el enlace esté incompleto.</p><p><a class="btn pri" href="productos.html" style="display:inline-block">Ver todos los productos</a></p></div>`;document.title="Producto no encontrado · KyraNoHard";return}
  window.CURID=g.id;document.title=g.name+" · KyraNoHard";seo(g);
  $("#bc").innerHTML=` · <a href="productos.html?cat=${encodeURIComponent(g.category)}">${esc(CATS[g.category]||g.category)}</a>`;
  const stale=s=>DET.staleTxt(META,s),ctx={HIST,META,CFG,REP,stale};
  const best=price(g.offers[0]),c=(g.chg&&!(g.offers[0]&&g.offers[0].anom))?g.chg:null;
  const img=g.image?`<img data-cat="${esc(g.category)}" data-fb="${esc(g.image_fb||"")}" src="${esc(g.image)}" alt="${esc(g.name)}" fetchpriority="high" onerror="imgFail(this)">`:`<span class="ph">${ICONS.svg(g.category||"otros",44)}Sin foto</span>`;
  const inList=()=>LIST.includes(g.id),fol=()=>!!FOLLOW[g.id];
  const cmpLink=CT.CATS&&CT.CATS[g.category]?`comparar.html#${new URLSearchParams({cat:g.category,ids:g.id})}`:null;
  // actualización 43: precio objetivo («avisarme cuando baje de $X»), solo para productos seguidos
  const tgt=()=>{const t=FOLLOW[g.id]&&+FOLLOW[g.id].target;return isFinite(t)&&t>0?Math.round(t):null};
  let TGMSG="",SHMSG="",SHMB=false;
  // revisión 16/12, tanda 3: «Mandar por WhatsApp» con el texto ya armado (nombre, precio, tienda y la página fija de la ficha)
  const shareUrl=()=>{const c=document.head.querySelector('link[rel="canonical"]');return (c&&c.href)||location.href.split("#")[0]};
  const waHref=()=>{const o=g.offers[0],n=g.offers.length;return "https://wa.me/?text="+encodeURIComponent(`Mirá: ${g.name} hoy está a ${ARS(best)} en ${o.store}${n>1?`, la más barata de ${n} tiendas`:""}. Lo vi en KyraNoHard: ${shareUrl()}`)};
  // el mail solo se promete si hay sesión iniciada y la cuenta ya guarda precios objetivo (lo informa js/account.js)
  const ACCON=()=>{try{return !!(window.ACC&&ACC.user&&ACC.user()&&ACC.targets===true)}catch{return false}};
  const targetBox=()=>{
    if(!fol())return "";
    const t=tgt(),hit=t&&best<=t;
    return `<form class="tg" id="tg" novalidate><label for="tgv">🎯 Avisarme cuando baje de</label><span class="tgi">$<input id="tgv" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="${esc(Math.round(best*0.9).toLocaleString("es-AR"))}" value="${t?esc(t.toLocaleString("es-AR")):""}" aria-describedby="tgh"></span><button class="btn" type="submit">${t?"Cambiar":"Guardar"}</button>${t?'<button class="btn" type="button" id="tgx">Quitar</button>':""}
      <div class="sub" id="tgh" role="status">${TGMSG?`<b>${esc(TGMSG)}</b> `:""}${hit?`<span class="dn">Ya está en tu precio objetivo (${ARS(t)}) o por debajo.</span>`:t?`Te falta que baje ${ARS(best-t)} (${Math.round((best-t)/best*100)}%). Lo vas a ver marcado en Productos → Seguidos${ACCON()?"; con tu cuenta, también te llega un mail":""}.`:`Elegí un precio: cuando el mejor precio llegue a ese valor, lo vas a ver marcado en Productos → Seguidos${ACCON()?" y, con tu cuenta, te llega un mail":""}.`}</div></form>`;
  };
  /* act. 55: un solo renglón sobre el precio (antes eran tres que decían casi lo mismo con números distintos):
     el veredicto contra el precio habitual si lo hay; si no, la baja o suba reciente; y «el más bajo registrado» al final. */
  const pctTxt=v=>Math.abs(v).toLocaleString("es-AR",{maximumFractionDigits:1});
  const dropLine=()=>{
    const vd=DET.verdict(g,ctx),lowTxt="es el precio más bajo que registramos";
    if(vd)return g.low&&/class="vd dn"/.test(vd)?vd.replace(/<\/div>$/,` Hoy ${lowTxt}.</div>`):vd;
    // act. 56: sin dos semanas de historial no se puede saber si la baja es una oferta real: se dice, en vez de festejarla
    if(c)return `<div class="vd ${c.pct<0?"dn":"up"}">${c.pct<0?"▼ Bajó":"▲ Subió"} ${pctTxt(c.pct)}% (antes ${ARS(c.prev)})${c.pct<0&&g.low?`: hoy ${lowTxt}`:""}.${c.pct<0?' <span class="sub">Todavía no tenemos dos semanas de historial para saber si es una oferta real.</span>':""}</div>`;
    return g.low?`<div class="vd dn">Hoy ${lowTxt}.</div>`:"";
  };
  /* mejoras 27/12 · 4: en el celular los 6 botones ocupaban 4 renglones y tapaban el aviso de precio y la tabla de
     tiendas. Ahora «Ir a la tienda» sigue grande y los demás van en un solo renglón de 4 botones cortos (ícono arriba y
     una palabra); «Compartir» abre un menú con «Compartir o copiar el enlace» y «WhatsApp» (no se quitó ninguno). En la
     PC se ven los mismos textos de siempre (.al); en el celular, los cortos (.as). */
  const btn2=(id,al,ic,as)=>`<button class="btn" id="${id}"><span class="al">${al}</span><span class="as"><i aria-hidden="true">${ic}</i>${as}</span></button>`;
  const head=()=>`<div class="ph1"><div class="im">${img}</div><div class="pd"><div><span class="tag2">${esc(CATS[g.category]||g.category)}</span>${g.brand?`<span class="tag2">${esc(g.brand)}</span>`:""}${g.img_src?`<span class="tag2" title="Ninguna tienda publica foto de este producto">Foto: ${esc(g.img_src)}</span>`:""}</div>
    <h1>${esc(g.name)}</h1>
    <div class="big">${ARS(best)} <span class="sub">en ${esc(g.offers[0].store)}${g.offers.length>1?` · comparado en ${g.offers.length} tiendas`:" · 1 tienda"}</span></div>
    ${usdLine(best,DOL)}
    ${dropLine()}${DET.raro(g)}
    <div class="acts"><a class="btn pri" href="${esc(g.offers[0].url)}" target="_blank" rel="noopener nofollow">Ir a la tienda más barata ↗</a><div class="acts2">${btn2("fl",inList()?"✓ En mi lista (quitar)":"+ Agregar a mi lista",inList()?"✓":"+",inList()?"En lista":"Lista")}${btn2("fb",fol()?"★ Siguiendo":"☆ Seguir precio",fol()?"★":"☆",fol()?"Siguiendo":"Seguir")}${btn2("fcmp",CT.cmp.has(g.id,g.category)?"✓ En la comparación (quitar)":"⚖ Comparar",CT.cmp.has(g.id,g.category)?"✓":"⚖",CT.cmp.has(g.id,g.category)?'Comparar<span class="vh"> (ya está en la comparación)</span>':"Comparar")}<details class="shm" id="shm"><summary class="btn"><span class="al">${esc(SHMSG||"↗ Compartir")}</span><span class="as"><i aria-hidden="true">↗</i>${esc(SHMSG?SHMSG.replace(/^✓ /,""):"Compartir")}</span></summary><div class="shmo"><button class="btn" id="fs">↗ Compartir o copiar el enlace</button><a class="btn" id="fwa" href="${esc(waHref())}" target="_blank" rel="noopener">💬 WhatsApp</a></div></details></div></div>
    ${targetBox()}
    ${CT.cmp.list(g.category).length?`<div class="sub cmpst" style="margin-top:8px" role="status">${CMPMSG?`<b>${esc(CMPMSG)}</b><br>`:""}Comparación de ${esc((CT.CATS[g.category]||g.category).toLowerCase())}: <b>${CT.cmp.list(g.category).length} de ${CT.CMP_MAX}</b> · <a href="comparar.html#cat=${encodeURIComponent(g.category)}">Ver comparación →</a></div>`:CMPMSG?`<div class="sub cmpst" style="margin-top:8px" role="status"><b>${esc(CMPMSG)}</b></div>`:""}
    ${g.offers.some(o=>o.anom&&o.raro)?'<div class="alert">Alguna tienda lo tiene mucho más barato que las demás. Puede ser un error de la tienda: confirmalo antes de comprar.</div>':g.offers.some(o=>o.anom)?'<div class="alert">Alguna oferta cambió de precio de forma muy brusca. Puede ser un error de la tienda: confirmalo antes de comprar.</div>':""}</div></div>`;
  $("#pd").innerHTML=`<div id="hd">${head()}</div>
   <h2>Dónde comprarlo</h2>${DET.offersTable(g,ctx)}<p class="sub" style="margin:8px 0 0">${g.offers.some(o=>REP.get(o.store))?"La reputación es el puntaje público de cada tienda en Google Maps (con su fecha); no se promedian fuentes. ":""}Los precios no incluyen envío: se calcula en cada tienda.</p>
   <h2>Historial de precio</h2>${DET.chart(g,ctx)||'<p class="sub">Todavía no hay historial: se va armando con cada actualización.</p>'}
   <h2>Especificaciones</h2><div id="specs" aria-busy="true"><p class="sub">Cargando especificaciones…</p></div>
   ${reportLink(g,CFG)}`;
  DET.repInit(()=>g,()=>CFG);   // act. 56: botón «¿Precio mal?» de cada tienda
  Promise.all([HWP,g.spec?(SH&&SH.s&&SH.s[g.spec]?{items:{[g.spec]:SH.s[g.spec]}}:j("data/specs.json",null)):null]).then(([HW,SP])=>{const el=$("#specs");if(!el)return;el.innerHTML=specs(g,HW,PR,META,SP);el.removeAttribute("aria-busy")});
  /* act. 55: con muchas tiendas se ven las 5 más baratas y «Ver las N tiendas restantes» (antes 20+ filas antes de las especificaciones) */
  {const tw=$("#pd .offt"),rows=tw?[...tw.querySelectorAll("tr")].slice(1):[];
    if(rows.length>6){rows.slice(5).forEach(r=>r.classList.add("xtra"));tw.classList.add("cut");
      const n=rows.length-5,b=document.createElement("button");b.type="button";b.className="btn moreoff";b.setAttribute("aria-expanded","false");b.textContent=`Ver las ${n} tiendas restantes`;
      b.onclick=()=>{const on=tw.classList.toggle("cut");b.setAttribute("aria-expanded",on?"false":"true");b.textContent=on?`Ver las ${n} tiendas restantes`:"Ver menos tiendas";if(on)tw.scrollIntoView({block:"nearest"})};
      tw.after(b)}}
  const bind=()=>{
    $("#fcmp").onclick=()=>{const r=CT.cmp.toggle(g.id,g.category),l=(CT.CATS[g.category]||g.category).toLowerCase();CMPMSG=r.full?`Ya tenés ${CT.CMP_MAX} ${l} para comparar: quitá uno en Comparar para sumar otro.`:r.on?`Agregado a la comparación de ${l}.`:"Quitado de la comparación.";$("#hd").innerHTML=head();CMPMSG="";bind()};
    $("#fl").onclick=()=>{const i=LIST.indexOf(g.id);i>=0?LIST.splice(i,1):LIST.push(g.id);save("lista",LIST);CTL.count(LIST.length);$("#hd").innerHTML=head();bind()};
    $("#fb").onclick=()=>{if(FOLLOW[g.id])delete FOLLOW[g.id];else FOLLOW[g.id]={price:best,name:g.name};save("seg",FOLLOW);$("#hd").innerHTML=head();bind()};
    // actualización 43: compartir la ficha (menú del teléfono si existe; si no, copia el texto con el enlace)
    $("#fs").onclick=async()=>{
      const url=shareUrl(),text=`${g.name}: ${ARS(best)} en ${g.offers[0].store}${g.offers.length>1?` (comparado en ${g.offers.length} tiendas)`:""} · KyraNoHard`;
      try{if(navigator.share){await navigator.share({title:g.name,text,url});return}}catch(e){if(e&&e.name==="AbortError")return}
      let ok=false;try{await navigator.clipboard.writeText(text+"\n"+url);ok=true}catch(e){}
      SHMSG=ok?"✓ Enlace copiado":"No se pudo copiar";$("#hd").innerHTML=head();SHMSG="";bind();
    };
    // mejoras 27/12 · 4: el menú «Compartir» se cierra con Esc o tocando afuera
    {const m=$("#shm");if(m)m.addEventListener("keydown",e=>{if(e.key==="Escape"&&m.open){m.open=false;m.querySelector("summary").focus()}});
     if(!SHMB){SHMB=true;document.addEventListener("click",e=>{const x=$("#shm");if(x&&x.open&&!x.contains(e.target))x.open=false})}}
    {const w=$("#fwa");if(w)w.onclick=()=>{w.href=waHref();try{if(window.goatcounter&&goatcounter.count)goatcounter.count({path:"ficha-whatsapp",title:"Ficha por WhatsApp",event:true})}catch(e){}}}
    const tg=$("#tg");
    if(tg){
      const redo=(m,focus)=>{TGMSG=m;$("#hd").innerHTML=head();TGMSG="";bind();if(focus){const i=$("#tgv");if(i)i.focus()}};
      tg.onsubmit=e=>{e.preventDefault();const v=parseInt(String($("#tgv").value).replace(/[^\d]/g,""),10);
        if(!(v>0)||v>=1e12)return redo("Escribí un precio en pesos, solo números.",true);
        FOLLOW[g.id]=Object.assign({},FOLLOW[g.id],{target:v});save("seg",FOLLOW);redo("Guardado.")};
      const x=$("#tgx");if(x)x.onclick=()=>{const f=Object.assign({},FOLLOW[g.id]);delete f.target;FOLLOW[g.id]=f;save("seg",FOLLOW);redo("Precio objetivo quitado.")};
    }
  };bind();
  addEventListener("acc:synced",e=>{if(!e.detail)return;if(document.activeElement&&document.activeElement.id==="tgv")return;try{FOLLOW=JSON.parse(localStorage.getItem("seg")||"{}")}catch{}$("#hd").innerHTML=head();bind()});
})();
