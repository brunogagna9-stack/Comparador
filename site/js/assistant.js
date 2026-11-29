/* KyraNoHard · asistente virtual.
   Motor local (reglas + datos de la página y del catálogo) con respaldo opcional de una IA a través de un proxy propio.
   Orden de confianza de cada respuesta:  1) estado de la página  2) catálogo verificado (productos, fichas, tiendas)
   3) explicación general (marcada como tal)  4) "no tengo ese dato".
   NO es una IA generativa por sí mismo: sin proxy configurado responde con reglas y lo dice. No lleva claves privadas. */
(function (root) {
  "use strict";
  const CT = root.CT || (typeof require !== "undefined" ? require("./lib.js") : null);

  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const has = (q, re) => re.test(q);
  const P = text => ({ t: "p", text });
  const UL = items => ({ t: "ul", items });
  const fmtN = (n, d = 0) => Number(n).toLocaleString("es-AR", { maximumFractionDigits: d });

  /* ---------------- glosario (explicación general, no datos de tiendas) ---------------- */
  const GLOSSARY = [
    { re: /nucleo|hilo|thread|core\b/, term: "Núcleos e hilos", text: "Los núcleos son las unidades que ejecutan tareas en el procesador; los hilos permiten que cada núcleo atienda dos tareas a la vez en muchos modelos. Más núcleos ayudan en edición de video, render y multitarea. Para jugar suele importar más la velocidad de cada núcleo que la cantidad." },
    { re: /vram|memoria de (la )?(placa|video)|memoria de video/, term: "VRAM", text: "Es la memoria propia de la placa de video: guarda texturas y datos del juego. 8 GB alcanza para 1080p, pero algunos juegos nuevos a 1440p o 4K con texturas altas piden más. Más VRAM no hace más rápida a una placa por sí sola." },
    { re: /ddr4|ddr5|\bddr\b/, term: "DDR4 y DDR5", text: "Son generaciones de memoria RAM y no son intercambiables: la placa madre define cuál usa. DDR5 es más nueva y rápida, pero suele costar más y exige plataformas más nuevas (por ejemplo AM5). En uso diario la diferencia se nota menos que la capacidad: 16 GB de cualquiera suele rendir mejor que 8 GB de la más nueva." },
    { re: /tdp|tgp|consumo|vatios|watts?\b/, term: "Consumo (TDP/TGP)", text: "Es la potencia en vatios que declara el fabricante. Sirve para dimensionar la fuente, pero no es el consumo exacto: depende del uso. Al elegir fuente conviene dejar margen (alrededor de un 25 %) y respetar la fuente recomendada por el fabricante de la placa de video." },
    { re: /socket|zocalo/, term: "Socket", text: "Es el conector donde se instala el procesador en la placa madre, y deben coincidir (por ejemplo AM4, AM5, LGA1700 o LGA1851). Un mismo socket no garantiza que todos los procesadores funcionen: a veces hace falta actualizar el BIOS de la placa." },
    { re: /nvme|sata|\bm\.?2\b|ssd|disco solido/, term: "SSD: SATA, NVMe y M.2", text: "M.2 es el formato físico (una plaquita) y NVMe el protocolo rápido; existen M.2 que son SATA. Un SSD SATA llega a unos 550 MB/s y un NVMe a varios miles. En el uso diario la diferencia se siente menos que pasar de un disco rígido a cualquier SSD." },
    { re: /\bhz\b|hertz|tasa de refresco|frecuencia de actualizacion/, term: "Hz (tasa de refresco)", text: "Son las imágenes por segundo que puede mostrar el monitor. 60 Hz es lo estándar; 144 Hz o más se nota en juegos competitivos, pero solo si tu PC logra esos FPS." },
    { re: /80 ?plus|certificacion de (la )?fuente/, term: "80 Plus", text: "Mide la eficiencia de la fuente (Bronze < Silver < Gold < Platinum < Titanium), no la calidad de sus componentes ni sus protecciones. Una Gold eficiente puede ser peor que una Bronze de mejor fabricación: conviene mirar reseñas independientes." },
    { re: /1080|1440|\b4k\b|resolucion|full ?hd|qhd/, term: "Resolución", text: "Es la cantidad de píxeles de la imagen: 1080p (Full HD) < 1440p (QHD) < 4K. A más resolución, más nitidez pero más exigencia para la placa de video; por eso los FPS bajan al subirla." },
    { re: /\bips\b|\bva\b|\btn\b|oled|panel/, term: "Tipos de panel", text: "IPS: buenos colores y ángulos de visión. VA: mejor contraste y negros. TN: muy rápido pero con peor imagen. OLED: contraste máximo, con más precio y cuidado por el riesgo de quemado en usos estáticos." },
    { re: /dual ?channel|doble canal/, term: "Dual channel", text: "Usar dos módulos de RAM iguales en vez de uno solo duplica el ancho de banda de la memoria. Mejora el rendimiento, sobre todo si usás gráficos integrados." },
    { re: /gr[aá]ficos integrados|igpu|integrada|apu/, term: "Gráficos integrados", text: "Son la unidad de video dentro del procesador. Alcanzan para oficina, estudio y videos, y para juegos livianos en algunos modelos. Los Intel con sufijo F no los traen y necesitan placa de video aparte." },
    { re: /cuello de botella|bottleneck/, term: "Cuello de botella", text: "Ocurre cuando un componente limita el rendimiento de otro, por ejemplo un procesador lento que no deja lucirse a una placa de video potente. No es una falla: se resuelve equilibrando las piezas." },
    { re: /\bfps\b|cuadros por segundo/, term: "FPS", text: "Son los cuadros por segundo del juego. Alrededor de 30 es jugable pero poco fluido, 60 es lo cómodo y 100 o más se aprecia en juegos competitivos con monitor de alta frecuencia." },
    { re: /dlss|fsr|frame ?gen|escalado/, term: "DLSS, FSR y generación de cuadros", text: "Son técnicas que renderizan a menor resolución y escalan la imagen, o inventan cuadros intermedios, para dar más FPS. Ayudan, pero dependen de cada juego y de la placa, y no reemplazan la potencia bruta." },
    { re: /\bwh\b|\bmah\b|autonomia|bateria/, term: "Batería y autonomía", text: "La capacidad se mide en Wh (vatios-hora); los mAh no son comparables sin conocer el voltaje. La autonomía que anuncia un fabricante se mide en pruebas livianas y casi nunca coincide con el uso real. KyraNoHard no la usa como si fuera un dato medido." },
    { re: /garantia oficial|garantia de la tienda|garantia/, term: "Garantía", text: "La garantía oficial la da el fabricante y se rige por sus plazos. Muchas tiendas suman una garantía propia más corta, o una prueba de pocos días. Conviene leer la política de la tienda antes de comprar." },
    { re: /cuota|precio de lista|contado|efectivo/, term: "Precio de contado y de lista", text: "El precio de contado (efectivo o transferencia) suele ser menor que el de lista, que es el que se usa para las cuotas. Mostramos el de contado como referencia y marcamos las cuotas que cada tienda informa." },
    { re: /pc armada|armar|por componentes/, term: "PC armada o por componentes", text: "Una PC armada llega lista y con garantía del conjunto; por componentes suele rendir más por el mismo dinero y se puede mejorar pieza por pieza, pero hay que cuidar la compatibilidad y armarla." },
  ];

  const STORE_ALIASES = {
    Compragamer: /compra ?gamer/, MEXX: /\bmexx\b/, Maximus: /maximus/, Gezatek: /gezatek/, Fullh4rd: /full ?h4rd|fullhard|full hard/,
    Logg: /\blogg\b/, GoldenTech: /golden ?tech/, Armytech: /army ?tech/,
    Katech: /\bkatech\b/, Venex: /\bvenex\b/, "Gaming City": /gaming ?city/, "NET Gaming": /net ?gaming/, Hardloots: /hard ?loots/, BitHard: /bit ?hard/, Try: /\btry\b(?!\w)/, "SCP Hardstore": /scp ?hard ?store/, "Click Gaming": /click ?gaming/, "The Gamer Shop": /the gamer ?shop/,
    "Backup Computación": /backup ?(computaci|store|tienda)/, "Max Tecno": /max ?tecno/, "HF Tecnología": /\bhf\b/, "Liontech Gaming": /lion ?tech/, Dinobyte: /dino ?byte/, HardCore: /hard ?core/,
    "37 Bytes": /37 ?bytes/, ShopGamer: /shop ?gamer/, "Integrados Argentinos": /integrados/, "Slot One": /slot ?one/, "Vertex Retail": /vertex|\bvrx\b/,
    "Rocket Hard": /rocket ?hard/, "Acuario Insumos": /acuario/, Megasoft: /mega ?soft/, "Hyper Gaming": /hyper ?gaming/, "Noxie Store": /noxie/,
    "WIZ TECH": /wiz ?tech/, "XT-PC": /xt-? ?pc/, "Compufan Store": /compufan/, Nickhard: /nick ?hard/,
  };

  const USO_WORDS = [
    [/oficina|office|excel|trabajo de oficina/, "oficina"], [/estudi|facultad|universidad|colegio|clases|tareas/, "estudio"],
    [/program|desarroll|codigo/, "programacion"], [/multitarea|muchas (cosas|aplicaciones|pesta)/, "multitarea"],
    [/dise[nñ]o|photoshop|ilustrator|ilustraci/, "diseno"], [/video|premiere|davinci|editar/, "video"],
    [/3d|render|blender|autocad|\bcad\b|arquitect/, "render3d"], [/stream|twitch|grabar|youtube/, "streaming"],
    [/valorant|cs ?2|counter|\blol\b|league|dota|free ?fire|rocket|competitiv/, "gaming_comp"],
    [/cyberpunk|alan wake|black myth|elden|hogwarts|exigente|ultra|aaa|gr[aá]ficos altos/, "gaming_pesado"],
    [/fortnite|minecraft|gta|roblox|fifa|ea fc|casual/, "gaming_casual"],
  ];

  function parseBudget(raw) {
    const q = norm(raw);
    if (!/presupuesto|\$|pesos|hasta|gastar|gasto|tengo|millon|\bmil\b|\d{2,3}[.,]\d{3}|\d+ ?k\b|\b\d{6,8}\b/.test(q)) return null;   // act. 51: «800000» sin puntos
    const m = q.match(/(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(millones|millon|mill|mil|k)?\b/);
    if (!m) return null;
    let s = m[1], n;
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) n = parseFloat(s.replace(/[.,]/g, ""));
    else n = parseFloat(s.replace(",", "."));
    const u = m[2];
    if (u && /^(millon|millones|mill)$/.test(u)) n *= 1e6; else if (u === "mil" || u === "k") n *= 1e3;   // act. 49: «300 mil» se tomaba como 300 millones
    return n >= 100000 ? Math.round(n) : null;
  }

  function parseRec(raw) {
    const q = norm(raw), r = {};
    const usos = USO_WORDS.filter(([re]) => re.test(q)).map(([, id]) => id);
    if (usos.length) r.usos = [...new Set(usos)];
    else if (/jug|gamer|gaming|juego/.test(q)) r.vagueGaming = true;
    if (/notebook|laptop|portatil/.test(q)) r.tipo = "notebook";
    else if (/pc armada|armada|ya armada/.test(q)) r.tipo = "armada";
    else if (/por componentes|armar(la)? yo|armarla/.test(q)) r.tipo = "componentes";
    else if (/\bpc\b|computadora|compu\b/.test(q)) r.tipo = "pc";
    const b = parseBudget(raw); if (b) r.budget = b;
    if (/4k/.test(q)) r.res = "4k"; else if (/1440|2k|qhd/.test(q)) r.res = "1440"; else if (/1080|full ?hd/.test(q)) r.res = "1080";
    if (/transport|llev|viaj|mochila|portatil/.test(q)) r.portable = "si";
    if (/no se|ni idea|cualquiera|me da igual|no importa/.test(q)) r.dunno = true;
    return r;
  }

  /* ---------------- motor ---------------- */
  CT.makeAssistant = function (data, opts) {
    opts = opts || {};
    const { HW, PR, META, SPECS } = data;
    // tiendas ocultas (config.json «ocultar» o marcadas en meta.json): el asistente no las menciona
    const hid = n => !!(((META || {}).stores || {})[n] || {}).hidden || !!(((data.CFG || {}).stores || {})[n] || {}).ocultar;
    const STORES = data.STORES && data.STORES.stores ? Object.assign({}, data.STORES, { stores: Object.fromEntries(Object.entries(data.STORES.stores).filter(([n]) => !hid(n))) }) : data.STORES;
    const C = CT.create(HW, PR, META || {}, SPECS || null);
    if (CT.makeFinder && !C.recommend) CT.makeFinder(C); else if (CT.makeCompare && !C.compare) CT.makeCompare(C);
    const A = { C, state: opts.state || {}, endpoint: (data.CFG && data.CFG.assistant && data.CFG.assistant.endpoint) || opts.endpoint || null };
    const byId = id => PR.find(g => g.id === id);

    /* ---- antigüedad de los datos ---- */
    A.freshness = () => {
      const u = META && META.updated; if (!u) return { text: "No tengo la fecha de la última actualización de precios.", old: true };
      const h = (Date.now() - new Date(u).getTime()) / 36e5, when = new Date(u).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" });
      const ago = h < 1 ? "hace menos de 1 hora" : h < 48 ? `hace ${Math.round(h)} h` : `hace ${Math.round(h / 24)} días`;
      return { text: `Los precios se actualizaron el ${when} (${ago}).`, old: h > 24, hours: h };
    };
    const stale = () => { const f = A.freshness(); return f.old ? "Ojo: pasó más de un día desde la última actualización, así que precios y stock pueden haber cambiado." : "Los precios y el stock pueden cambiar en cualquier momento: confirmalos en la tienda antes de comprar."; };

    /* ---- búsqueda de productos en el catálogo ---- */
    const STOP = new Set(["el", "la", "los", "las", "de", "del", "un", "una", "que", "es", "cuanto", "sale", "cuesta", "precio", "stock", "tiene", "tienen", "hay", "en", "para", "con", "y", "o", "me", "mi", "quiero", "busco", "donde", "comprar", "mas", "barato", "barata", "mejor", "por", "favor", "peso", "pesa", "bateria", "notebook", "este", "esta", "ese", "esa",
      "cuotas", "cuota", "sin", "interes", "bajo", "subio", "historial", "conviene", "ahora", "esperar", "vs", "contra", "versus", "se", "lo", "al"]);
    A.findProducts = (q, n = 3) => {
      const toks = norm(q).split(/[^a-z0-9.]+/).filter(t => t && !STOP.has(t) && t.length > 1);
      if (!toks.length) return [];
      const strong = toks.filter(t => /\d/.test(t));
      return PR.map(g => {
        const nm = norm(g.name); const hit = toks.filter(t => nm.includes(t)).length;
        const sh = strong.filter(t => nm.includes(t)).length;
        return { g, hit, sh, score: hit / toks.length + sh * 0.3 };
      }).filter(x => x.hit >= Math.min(2, toks.length) && (!strong.length || x.sh >= 1) && x.hit / toks.length >= 0.6)
        .sort((a, b) => b.score - a.score || (CT.price(C.bestOffer(a.g) || {}) || 9e12) - (CT.price(C.bestOffer(b.g) || {}) || 9e12)).slice(0, n).map(x => x.g);
    };
    const offerLine = g => {
      const all = g.offers.filter(o => CT.price(o)).sort((a, b) => CT.price(a) - CT.price(b));
      return all.slice(0, 4).map(o => `${o.store}: ${CT.ARS(CT.price(o))} (${o.stock === true ? "con stock" : o.stock === false ? "sin stock" : "stock sin confirmar"})`);
    };

    /* ---- contexto de la página ---- */
    A.ctxGroups = ctx => (ctx.ids || []).map(byId).filter(Boolean);
    A.contextLines = ctx => {   // resumen mínimo que se enviaría a una IA externa (nunca datos personales)
      const L = [`Sección: ${ctx.section || "desconocida"}`];
      A.ctxGroups(ctx).slice(0, 4).forEach(g => { const o = C.bestOffer(g); L.push(`Producto: ${g.name}` + (o ? ` — ${o.store} ${CT.ARS(CT.price(o))}` : " — sin stock")); });
      if (ctx.cat) L.push(`Categoría: ${ctx.cat}`);
      if (ctx.res != null) L.push(`Resolución elegida: ${CT.RES[ctx.res] || ctx.res}`);
      if (ctx.answers) L.push("Respuestas del cuestionario: " + JSON.stringify({ usos: ctx.answers.usos, tipo: ctx.answers.tipo, budget: ctx.answers.budget, res: ctx.answers.res }));
      L.push(A.freshness().text);
      return L;
    };

    const reply = (blocks, o = {}) => Object.assign({ blocks, links: [], follow: [], src: "local", basis: "general" }, o);
    const BASIS = { app: "Basado en lo que ves en la página", cat: "Basado en el catálogo de KyraNoHard", gen: "Explicación general (no es un dato de una tienda)", none: "Sin datos suficientes" };

    /* ---- respuestas por tema ---- */
    function aboutTags() {
      const T = CT.TAGS || {};
      return reply([P("Cada dato lleva una etiqueta que indica qué tan confiable es:"), UL(Object.keys(T).map(k => `${T[k][0]}: ${T[k][1]}`)),
        P("Por ejemplo, «Estimado» significa que lo calculamos nosotros a partir de otros datos, así que conviene tomarlo como orientación.")], { basis: "app" });
    }

    function aboutStores(q, wanted) {
      const S = (STORES && STORES.stores) || {}, names = wanted.length ? wanted : null;
      if (!names) {
        const live = Object.keys(S).filter(k => S[k].integration !== "no disponible"), down = Object.keys(S).filter(k => S[k].integration === "no disponible");
        return reply([P("Tiendas con precios en KyraNoHard: " + (live.join(", ") || "ninguna") + "."), down.length ? P("Por ahora sin datos: " + down.map(k => `${k} (${S[k].how})`).join("; ") + ".") : P(""),
          P("Preguntame por una tienda en particular (por ejemplo «¿es confiable GoldenTech?») y te cuento su reputación verificada, contacto y garantía.")], { basis: "cat" });
      }
      const blocks = [];
      names.forEach(n => {
        const s = S[n]; if (!s) { blocks.push(P(`No tengo información cargada sobre ${n}.`)); return; }
        const wantRep = has(q, /confi|reputa|opini|resena|puntaj|calific|estrell|bueno|segur|recomend/), wantW = has(q, /garant|devol|cambio/), wantShip = has(q, /envio|despach|entrega/), wantContact = has(q, /contact|telefon|whatsapp|direccion|donde|ubic|local|sucursal|mail/);
        const any = wantRep || wantW || wantShip || wantContact;
        const lines = [];
        if (wantRep || !any) {
          if (s.reputation && s.reputation.length) s.reputation.forEach(r => lines.push(`Reputación en ${r.source}: ${Number(r.score).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} sobre 5 con ${fmtN(r.count)} opiniones (ficha «${r.listing}», consultada el ${r.date}).` + (r.count < 100 ? " Son pocas opiniones (menos de 100): el puntaje es poco representativo." : "")));
          else lines.push("No tenemos una puntuación pública verificada de esta tienda, y no la inventamos.");
        }
        if (wantW || !any) lines.push(s.warranty ? s.warranty : "Garantía: no tenemos la política verificada; consultala en el sitio de la tienda.");
        if (wantShip || !any) lines.push(s.shipping ? s.shipping : "Envíos: el costo y los plazos no están en nuestros datos; se calculan en el carrito de la tienda y no están incluidos en los precios que mostramos.");
        if (wantContact || !any) { const c = s.contact || {}; const bits = [c.address, c.phone, c.email].filter(Boolean); lines.push(bits.length ? "Contacto: " + bits.join(" · ") : "Contacto: no lo tenemos verificado."); }
        if (!any) lines.push(`Integración: ${s.integration}. ${s.how}`);
        blocks.push(P(n + ":"), UL(lines));
        (s.notes || []).filter(x => /trustpilot|no pudimos/i.test(x) || wantRep).slice(0, 2).forEach(x => blocks.push(P(x)));
      });
      blocks.push(P("La reputación es un dato de una sola plataforma, tomado en la fecha indicada, y puede cambiar. No promediamos plataformas distintas."));
      return reply(blocks, { basis: "cat" });
    }

    function notebookFacts(g) {
      const sp = CT.parse(g.name, "notebooks"), lines = [], o = C.bestOffer(g);
      const sf = f => C.sf(g, f);
      const src = r => [r.src, r.sku ? "SKU " + r.sku : "", r.date].filter(Boolean).join(", ");
      const peso = sf("peso");
      lines.push(peso ? `Peso: ${fmtN(peso.v, 2)} kg (${src(peso)}${peso.tag === "pend" ? "; a confirmar" : ""}).` : `Peso: no pude obtenerlo — ${C.specMissing(g, "peso") === "sin ficha" ? "la tienda no publicó una ficha técnica de este modelo" : "la ficha de la tienda no lo informa"}.`);
      const a = sf("ancho"), b = sf("prof"), c = sf("alto");
      if (a && b) lines.push(`Medidas: ${a.v} × ${b.v}${c ? " × " + c.v : ""} mm (${src(a)}).`);
      const bat = sf("bateria_wh"), cel = sf("bateria_celdas");
      lines.push(bat ? `Batería: ${fmtN(bat.v, 1)} Wh${cel ? ", " + cel.v + " celdas" : ""} (${src(bat)}; dato de la descripción de la tienda, a confirmar en la hoja técnica del fabricante). La autonomía depende del uso: no la estimamos.`
        : "Batería: no tengo la capacidad (Wh) de este modelo: ninguna tienda conectada la informa. Buscala en la hoja técnica del fabricante; no usamos la autonomía de marketing como dato real.");
      const am = sf("ram_ampliable"); if (am) lines.push(`RAM ampliable: ${am.v ? "sí" : "no"} (${am.note}).`);
      const pn = sf("panel"); if (pn) lines.push(`Panel: ${pn.v}.`);
      const gr = sf("garantia"); if (gr) lines.push(`Garantía informada por la tienda: ${gr.v} meses.`);
      const cpu = sf("cpu"); if (cpu && cpu.tag === "pend" && cpu.note) lines.push("Atención: " + cpu.note);
      if (sp.cpu || sp.ram || sp.ssd) lines.push(`Del título de la tienda: ${[sp.cpu, sp.ram && sp.ram + " GB de RAM", sp.ssd && (sp.ssd >= 1000 ? sp.ssd / 1000 + " TB" : sp.ssd + " GB") + " SSD", sp.gpu].filter(Boolean).join(", ")}.`);
      return { title: g.name, lines, o };
    }

    function aboutNotebook(q, ctx) {
      let gs = A.findProducts(q).filter(g => g.category === "notebooks");
      if (!gs.length) gs = A.ctxGroups(ctx).filter(g => g.category === "notebooks");
      if (!gs.length) return reply([P("¿De qué notebook hablás? Elegí una en la página o escribí el modelo (por ejemplo «Lenovo Yoga 7 14AHP9») y te cuento el peso, las medidas y lo que figure de la batería.")], { basis: "none", follow: ["Notebooks con ficha de peso"] });
      const blocks = []; gs.slice(0, 2).forEach(g => { const f = notebookFacts(g); blocks.push(P(f.title), UL(f.lines)); });
      blocks.push(P("Los datos técnicos salen de la ficha pública de la tienda para ese SKU exacto (otra variante del modelo puede ser distinta). " + stale()));
      return reply(blocks, { basis: "cat", links: [{ label: "Comparar hardware", href: "comparar.html" }] });
    }

    function aboutPrice(q, ctx) {
      let gs = A.findProducts(q);
      if (!gs.length && has(q, /\b(este|esta|ese|esa|estos|estas|seleccionad\w*|elegid\w*|vemos|veo)\b/)) gs = A.ctxGroups(ctx);
      if (!gs.length) return null;
      const blocks = []; gs.forEach(g => { const l = offerLine(g); blocks.push(P(g.name), l.length ? UL(l) : P("Sin ofertas con precio en este momento.")); });
      blocks.push(P(A.freshness().text + " " + stale()));
      if (gs.some(g => g.offers.length > 1)) blocks.push(P("El precio no incluye el envío: se calcula en cada tienda."));
      return reply(blocks, { basis: "cat", links: gs.slice(0, 1).map(g => ({ label: "Ver en la tienda más barata", href: (C.bestOffer(g) || g.offers[0] || {}).url })).filter(l => l.href) });
    }

    function comparison(ctx) {
      const gs = A.ctxGroups(ctx);
      if (gs.length < 2) return reply([P("Elegí al menos dos productos de la misma categoría en el comparador y te resumo las diferencias, qué conviene según el uso y qué datos faltan.")], { basis: "app", links: [{ label: "Ir al comparador", href: "comparar.html" }] });
      const cmp = C.compare(gs.map(C.item), { res: ctx.res ?? 1 });
      const blocks = [];
      if (cmp.mixed) return reply([P("Son productos de categorías distintas: solo se pueden comparar precio, tienda y disponibilidad.")], { basis: "app" });
      const diffs = cmp.rows.filter(r => r.differs && !["name", "price", "store", "stock"].includes(r.id)).slice(0, 6);
      if (diffs.length) blocks.push(P("Diferencias principales:"), UL(diffs.map(r => `${r.label}: ` + r.cells.map((c, i) => `${gs[i].name.slice(0, 28)}… ${c.disp}`).join(" · "))));
      const dec = cmp.uses.filter(u => u.winner != null);
      if (dec.length) blocks.push(P("Qué conviene según lo que busques:"), UL(dec.map(u => `${u.use.label}: ${gs[u.winner].name.slice(0, 40)}… (${u.why[0] || "mejor puntaje relativo"})`)));
      const ties = cmp.uses.filter(u => u.winner == null);
      if (ties.length) blocks.push(P("Sin ganador claro: " + ties.map(u => `${u.use.label} (${u.reason})`).join("; ") + "."));
      const missing = cmp.rows.filter(r => r.cells.some(c => c.tag === "nd") && !["store", "stock"].includes(r.id)).map(r => r.label);
      if (missing.length) blocks.push(P("Datos que faltan para alguno: " + missing.slice(0, 6).join(", ") + ". No los inferimos."));
      C.notes(cmp).slice(0, 2).forEach(n => blocks.push(P(n)));
      return reply(blocks, { basis: "app" });
    }

    function armadoCtx(ctx) {
      const gpu = (HW.gpus || []).find(g => g.id === ctx.gpuId);
      if (!gpu) return reply([P("Elegí una placa de video en la página y te explico qué procesador, fuente y memoria conviene para ella y cuánto cuesta cada configuración.")], { basis: "app" });
      const ar = C.armado(gpu, ctx.res || 0), part = (parts, slot) => ((parts.find(p => p.slot === slot) || {}).title || "").replace(/^[^:]{3,22}:\s*/, "") || null;
      const lines = [`Placa elegida: ${gpu.name}.`, `Mínima sin cuello de botella: procesador ${part(ar.min, "cpu") || "sin dato"}, fuente ${part(ar.min, "psu") || "sin dato"}. Total estimado ${CT.ARS(ar.totalMin.total)}.`,
        `Sugerida: procesador ${part(ar.sug, "cpu") || "sin dato"}, fuente ${part(ar.sug, "psu") || "sin dato"}. Total estimado ${CT.ARS(ar.totalSug.total)}.`];
      return reply([UL(lines), P("Los totales suman los componentes más baratos con stock en el catálogo; no incluyen envío. " + stale())], { basis: "app" });
    }

    /* ---- recomendación guiada con preguntas de seguimiento ---- */
    function recommend(q, ctx) {
      const st = A.state.rec = Object.assign({}, A.state.rec);
      const p = parseRec(q);
      if (p.usos) st.usos = p.usos; if (p.tipo) st.tipo = p.tipo; if (p.budget) st.budget = p.budget; if (p.res) st.res = p.res; if (p.portable) st.portable = p.portable;
      if (p.vagueGaming && !st.usos) {
        return reply([P("Para recomendarte bien necesito saber qué juegos querés correr, porque cambia mucho lo que necesitás:"), UL(["Livianos (Fortnite, Minecraft, GTA V): gaming casual.", "Competitivos (Valorant, CS2, LoL): muchos FPS.", "Exigentes (Cyberpunk, Hogwarts Legacy, juegos nuevos a gráficos altos): requieren más placa de video."]), P("¿Cuál se parece más a lo tuyo? Podés nombrar un juego.")], { basis: "app", follow: ["Valorant y Fortnite", "Cyberpunk en 1440p", "No sé"] });
      }
      if (!st.usos) return reply([P("¿Para qué lo vas a usar principalmente? (por ejemplo: estudiar, programar, editar video, jugar a Valorant, diseñar…)")], { basis: "app", follow: ["Estudiar y oficina", "Editar video", "Jugar a Cyberpunk"] });
      if (!st.budget && !p.dunno) return reply([P("Tengo claro el uso. ¿Qué presupuesto aproximado tenés, en pesos? Si no lo sabés, decime «no sé» y te muestro opciones de distintos precios.")], { basis: "app", follow: ["1.500.000", "3 millones", "No sé"] });
      const a = { usos: st.usos, tipo: st.tipo || null, budget: st.budget || null, res: st.res || (st.usos.some(u => /gaming/.test(u)) ? "1080" : null), portable: st.portable || null, enfoque: null };
      if (!C.recommend) return reply([P("Abrí «Encontrá tu equipo» para ver las opciones.")], { links: [{ label: "Encontrá tu equipo", href: "encontra.html" }] });
      const R = C.recommend(a); A.state.rec = null;
      const out = [];
      R.sections.forEach(s => (s.picks || []).slice(0, 2).forEach(pk => out.push(`${pk.label}: ${pk.c.g ? pk.c.g.name : "PC por componentes"} — ${CT.ARS(pk.c.total)}${pk.c.o ? " en " + pk.c.o.store : ""}`)));
      if (!out.length) {   // act. 51: sin la frase repetida y con un camino para seguir
        A.state.rec = Object.assign({}, st); delete A.state.rec.budget;   // sigue el mismo pedido si responde con otro presupuesto
        const min = R.insufficient && R.insufficient.minTotal, why = R.insufficient && R.insufficient.reason || "";
        const head = min && a.budget ? `Con ${CT.ARS(a.budget)} no encontré un equipo con stock que cumpla lo que necesitás. La opción más económica que lo cumple cuesta unos ${CT.ARS(min)}.`
          : R.insufficient ? `No encontré opciones que cumplan lo que necesitás${/presupuesto/.test(why) ? " con ese presupuesto" : ": " + why}.` + (min ? ` La más económica que cumple cuesta unos ${CT.ARS(min)}.` : "") : "No encontré opciones con stock que cumplan eso en el catálogo.";
        return reply([P(head), P("Podés subir el presupuesto, bajar la exigencia (por ejemplo jugar en 1080p) o ver todas las opciones en el cuestionario.")], { basis: "cat", links: [{ label: "Encontrá tu equipo", href: "encontra.html" }],
          follow: min ? [`Mi presupuesto es ${CT.ARS(Math.ceil(min / 50000) * 50000)}`, "Quiero una notebook para estudiar"] : undefined });
      }
      return reply([P("Según el catálogo actual, estas serían buenas opciones para lo que me contaste:"), UL(out.slice(0, 4)), P("Para ver el detalle (qué hace bien, limitaciones, datos pendientes) y ajustar prioridades, usá el cuestionario completo. " + stale())], { basis: "cat", links: [{ label: "Ver recomendaciones completas", href: "encontra.html" }] });
    }

    function glossary(q) {
      const hits = GLOSSARY.filter(e => e.re.test(q));
      if (!hits.length) return null;
      return reply(hits.slice(0, 2).flatMap(e => [P(e.term + ":"), P(e.text)]), { basis: "gen" });
    }

    function compat() {
      return reply([P("Para que dos piezas sean compatibles hay que revisar:"), UL(["Procesador y placa madre: mismo socket (AM4, AM5, LGA1700, LGA1851…) y a veces versión de BIOS.", "Memoria: la placa define si usa DDR4 o DDR5.", "Placa de video: espacio en el gabinete y fuente con vatios y conectores suficientes.", "Gabinete y placa: formato (ATX, Micro-ATX, Mini-ITX)."]), P("En «Armado de PC» elegís una placa de video y te mostramos una configuración sin cuello de botella con los componentes del catálogo."), P("Esto es una guía general: confirmá la compatibilidad exacta de tus modelos en la ficha del fabricante.")], { basis: "gen", links: [{ label: "Armado de PC", href: "armado.html" }] });
    }

    /* ---- actualización 49: más preguntas resueltas con datos reales (sin IA generativa) ---- */
    const CAT_WORDS = [["placas-de-video", /placas? de video|grafica|\bgpu\b|\brtx\b|\bgtx\b|\brx ?\d{3,4}/], ["procesadores", /procesador|\bcpu\b|\bmicro\b|ryzen|core i\d|core ultra/],
      ["motherboards", /mother|placa madre|motherboard/], ["memorias-ram", /memorias?( ram)?\b|\bram\b/], ["almacenamiento", /\bssd\b|disco|nvme|almacenamiento|pendrive/],
      ["fuentes", /\bfuentes?\b/], ["gabinetes", /gabinete/], ["monitores", /monitor/], ["notebooks", /notebook|laptop/], ["mouses", /\bmouse/], ["teclados", /teclado/],
      ["auriculares", /auricular/], ["refrigeracion", /cooler|refrigeracion|disipador|water ?cooling/], ["pcs-armadas", /pc armada|pcs armadas|computadora armada/]];
    A.catOf = q => { const m = CAT_WORDS.find(([, re]) => re.test(q)); return m ? m[0] : null; };
    const priceOf = g => { const o = C.bestOffer(g); return o ? CT.price(o) : null; };
    const cmpLink = gs => gs.length > 1 && gs.every(g => g.category === gs[0].category) ? { label: "Compararlos en detalle", href: "comparar.html#cat=" + encodeURIComponent(gs[0].category) + "&ids=" + gs.map(g => encodeURIComponent(g.id)).join(",") } : null;
    const prodLink = g => ({ label: "Ver " + g.name.slice(0, 32) + (g.name.length > 32 ? "…" : ""), href: "producto.html?id=" + encodeURIComponent(g.id) });

    function cheapest(q, raw) {
      const cat = A.catOf(q); if (!cat) return null;
      const mm = q.match(/\b(?:hasta|menos de|maximo|max|no mas de|tope( de)?)\s*\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(millones|millon|mill|mil|k)?\b/);
      let max = null;
      if (mm) { const t = mm[2]; max = /^\d{1,3}([.,]\d{3})+$/.test(t) ? parseFloat(t.replace(/[.,]/g, "")) : parseFloat(t.replace(",", "."));
        max *= /^(millon|millones|mill)$/.test(mm[3] || "") ? 1e6 : /^(mil|k)$/.test(mm[3] || "") ? 1e3 : 1; max = Math.round(max) || null; }
      const used = has(q, /outlet|usad|reacondicion/);
      const extra = norm(raw).split(/[^a-z0-9.]+/).filter(t => /\d/.test(t) && /[a-z]/.test(t) && !/^\d+(mil|k)$/.test(t));   // «165hz», «16gb», «b650»
      // act. 51 (jueces): «RTX 5060 más barata» devolvía una GT 210 porque «5060» (solo números) no filtraba. Si la pregunta
      // nombra un modelo de placa o procesador que conocemos, se filtra por ese modelo exacto; si no, por los números sueltos.
      const hwOf = cat === "placas-de-video" ? n => C.hwGpu(n) : cat === "procesadores" ? n => C.hwCpu(n) : null;
      const hwq = hwOf ? hwOf(raw) : null;
      const nums = hwq ? [] : norm(raw).replace(mm ? mm[0] : "\u0000", " ").split(/[^a-z0-9]+/).filter(t => /^\d{3,5}$/.test(t));
      const ssd = cat === "almacenamiento" && has(q, /\bssd\b|solido|nvme|m\.?2\b/) && !has(q, /extern/);   // «ssd 1tb»: sin discos externos ni rígidos
      const typeOk = g => !ssd || (/\bssd\b|solido|nvme|\bm\.?2\b/.test(norm(g.name)) && !/extern|portatil|\bhdd\b|rigido/.test(norm(g.name)));
      const modelOk = g => typeOk(g) && (hwq ? ((hwOf(g.name) || {}).id === hwq.id) : nums.every(t => new RegExp("(^|[^0-9])" + t + "([^0-9]|$)").test(norm(g.name))));
      const ACC = /grasa|pasta termica|contact frame|soporte|maletin|mochila|funda|protector|\bcable|adaptador|cargador|bolso|base (refrigerante|para)|limpieza|bracket|sticker|repuesto|bateria para|teclado para|pantalla para/;
      const list = PR.filter(g => g.category === cat && (used || !CT.isUsed(g)) && !ACC.test(norm(g.name)) && (cat !== "notebooks" || (() => { const sp = CT.parse(g.name, "notebooks"); return sp.cpu && sp.ram; })()) && extra.every(t => norm(g.name).includes(t)) && modelOk(g))
        .map(g => ({ g, o: C.bestOffer(g) })).filter(x => x.o && CT.price(x.o) && x.o.stock !== false && (!max || CT.price(x.o) <= max))
        .sort((a, b) => CT.price(a.o) - CT.price(b.o)).slice(0, 5);
      const what = (hwq ? CT.catName(cat).toLowerCase() + " " + hwq.name : CT.catName(cat).toLowerCase() + (nums.length ? " " + nums.join(" ") : "")) + (extra.length ? " con " + extra.join(", ") : "") + (max ? " hasta " + CT.ARS(max) : "");
      if (!list.length) return reply([P(`No encontré ${what} con stock en el catálogo.`), P(max ? "Probá subir el tope o sacar algún filtro." : "Probá con menos filtros.")], { basis: "cat", links: [{ label: "Ver " + CT.catName(cat), href: "productos.html?cat=" + cat }] });
      return reply([P(`Lo más barato en ${what}, con stock y nuevo${used ? " o usado (lo pediste)" : ""}:`),
        UL(list.map(x => `${x.g.name} — ${CT.ARS(CT.price(x.o))} en ${x.o.store}${x.o.stock === true ? "" : " (stock sin confirmar)"}`)),
        P("«Más barato» no es lo mismo que «mejor»: si me contás para qué lo querés, te digo cuál conviene. " + stale())],
        { basis: "cat", links: [prodLink(list[0].g), { label: "Ver todo en " + CT.catName(cat), href: "productos.html?cat=" + cat }] });
    }

    function pickProducts(q, raw, ctx, n) {
      let gs = A.findProducts(raw, n);
      if (!gs.length) gs = A.ctxGroups(ctx).slice(0, n);
      return gs;
    }

    function installments(q, raw, ctx) {
      const gs = pickProducts(q, raw, ctx, 2);
      if (!gs.length) return reply([P("¿De qué producto? Abrí uno o escribí el modelo y te digo qué tiendas lo ofrecen en cuotas.")], { basis: "none" });
      const blocks = [];
      gs.forEach(g => {
        const os = g.offers.filter(o => o.cuotas && CT.price(o) && o.stock !== false).sort((a, b) => (o => o.stock === true ? 0 : 1)(a) - (o => o.stock === true ? 0 : 1)(b) || (/sin inter/.test(b.cuotas) - /sin inter/.test(a.cuotas)) || CT.price(a) - CT.price(b));   // act. 50: sin las que no tienen stock
        blocks.push(P(g.name), os.length ? UL(os.slice(0, 5).map(o => `${o.store}: ${o.cuotas} (contado ${CT.ARS(CT.price(o))})${o.stock === true ? "" : " · stock sin confirmar"}`)) : P("Ninguna tienda informa cuotas para este producto en nuestros datos (puede que igual las tenga: confirmalo en la tienda)."));
      });
      blocks.push(P("Las cuotas son las que publica cada tienda; el banco o la tarjeta pueden cambiar las condiciones. " + stale()));
      return reply(blocks, { basis: "cat", links: gs.slice(0, 1).map(prodLink) });
    }

    A.priceHistory = (g, H) => {
      /* act. 50 (juez 1): el historial guarda SOLO los días en que cambió el precio de cada tienda. Antes se tomaba el
         mínimo entre las tiendas que cambiaron ese día y daba resultados falsos («subió 11%» cuando había bajado). Ahora
         cada día usa el último precio conocido de CADA tienda (que sigue vendiendo el producto) y el de hoy es el mismo
         que muestra la ficha. Se descartan puntos absurdos (5 veces arriba o abajo de la mediana de esa tienda). */
      const offs = g.offers.filter(o => o.k && o.stock !== false && !o.anom && CT.price(o) && !C.staleStore(o.store));
      const series = offs.map(o => {
        const pts = ((H || {})[o.k] || []).filter(p => Array.isArray(p) && typeof p[0] === "string" && p[1] > 0);
        const med = pts.map(p => p[1]).sort((a, b) => a - b)[Math.floor(pts.length / 2)];
        return pts.filter(p => p[1] <= med * 5 && p[1] >= med / 5).sort((a, b) => a[0] < b[0] ? -1 : 1);
      }).filter(x => x.length);
      if (!series.length) return null;
      const dates = [...new Set(series.flat().map(p => p[0]))].sort();
      const pts = dates.map(d => {
        let best = null;
        series.forEach(sr => { let v = null; for (const p of sr) { if (p[0] <= d) v = p[1]; else break; } if (v != null && (best == null || v < best)) best = v; });
        return [d, best];
      }).filter(p => p[1] != null);
      const now = priceOf(g), today = (C.updated || "").slice(0, 10) || dates[dates.length - 1];
      if (now) { if (pts.length && pts[pts.length - 1][0] === today) pts[pts.length - 1][1] = now; else pts.push([today, now]); }
      const comp = pts.filter((p, k) => k === 0 || p[1] !== pts[k - 1][1]);        // solo los días con cambio
      if (comp.length < 2) return null;
      const fd = d => d.split("-").reverse().join("/");
      const vals = comp.map(p => p[1]), lo = Math.min(...vals), hi = Math.max(...vals), first = comp[0], last = comp[comp.length - 1];
      const atLo = fd(comp.slice().reverse().find(p => p[1] === lo)[0]), d = (last[1] - first[1]) / first[1];
      return { first: [fd(first[0]), first[1]], last: [fd(last[0]), last[1]], lo, hi, atLo, d, n: comp.length };
    };
    function history(q, raw, ctx) {
      const gs = pickProducts(q, raw, ctx, 1);
      if (!gs.length) return reply([P("¿De qué producto querés ver el historial de precio? Abrí uno o escribí el modelo.")], { basis: "none" });
      const g = gs[0], h = A.priceHistory(g, A.HIST);
      if (!A.HIST) return reply([P("No pude cargar el historial de precios en este momento.")], { basis: "none", links: [prodLink(g)] });
      if (!h) return reply([P(`${g.name}: todavía no tengo suficientes registros de precio para mostrar una evolución.`)], { basis: "cat", links: [prodLink(g)] });
      const pct = Math.round(Math.abs(h.d) * 100), trend = Math.abs(h.d) < 0.02 ? "se mantuvo casi igual" : h.d < 0 ? `bajó un ${pct}%` : `subió un ${pct}%`;
      const up = (h.last[1] / h.lo - 1) * 100;
      const nowVsLo = up <= 0.05 ? "Hoy está en el precio más bajo que registramos." : up < 1 ? `Hoy está prácticamente en el mínimo que registramos (${CT.ARS(h.lo)}, el ${h.atLo}; ${up.toFixed(1).replace(".", ",")}% arriba).`
        : `Hoy está un ${Math.round(up)}% arriba del mínimo que registramos (${CT.ARS(h.lo)}, el ${h.atLo}).`;
      return reply([P(g.name), UL([`Desde el ${h.first[0]} (${CT.ARS(h.first[1])}) hasta hoy (${CT.ARS(h.last[1])}) ${trend}.`, `Mínimo registrado: ${CT.ARS(h.lo)} · máximo: ${CT.ARS(h.hi)}.`, nowVsLo]),
        P("Es el mejor precio de contado entre las tiendas conectadas, día por día. No predecimos si va a bajar: si querés esperar, activá un aviso de «precio objetivo» en la ficha del producto.")],
        { basis: "cat", links: [prodLink(g)] });
    }

    function versus(raw) {
      const parts = norm(raw).replace(/^(compar\w*|diferencias? entre|que conviene( mas)?|cual es mejor)\s*/, "").split(/\s+(?:vs\.?|versus|contra|o el|o la|con el|con la|y el|y la)\s+/);
      if (parts.length !== 2) return null;
      // act. 50: «rtx 4060 vs rx 7600» comparaba una PC armada con una placa. Se prefiere la categoría que nombra el texto
      // (o la de pieza suelta) y, si se puede, la misma para los dos.
      const VAR = ["ti", "super", "xt", "xtx", "gre", "x3d"];   // «rtx 4060» no es «rtx 4060 ti»
      const pick = (t, cat) => { const nt = norm(t); let r = A.findProducts(t, 12).filter(g => !CT.isUsed(g));
        const vre = v => new RegExp("(?:\\b|\\d)" + v + "\\b");     // «4060 ti» y «4060ti»
        const r2 = r.filter(g => VAR.every(v => vre(v).test(nt) || !vre(v).test(norm(g.name)))); if (r2.length) r = r2;
        r = r.slice().sort((a, b) => !!C.bestOffer(b) - !!C.bestOffer(a));   // primero las que tienen stock
        const want = cat || A.catOf(nt);
        const sueltas = r.filter(g => !["pcs-armadas", "notebooks"].includes(g.category) || /\b(pc|notebook|laptop|computadora)\b/.test(norm(t)));
        return (want && sueltas.find(g => g.category === want)) || sueltas[0] || r[0]; };
      // si el texto nombra un chip conocido (RTX 4060, Ryzen 5 7600…), se busca la placa/procesador suelto de ese chip,
      // el más barato con stock: es lo que la persona quiere comparar
      const byChip = t => { if (/\b(pc|notebook|laptop|computadora)\b/.test(norm(t))) return null;
        const hg = C.hwGpu(t) || (/\d\s*gb/.test(norm(t)) ? null : C.hwGpu(t + " 8gb") || C.hwGpu(t + " 16gb")), hc = hg ? null : C.hwCpu(t);
        const cat = hg ? "placas-de-video" : hc ? "procesadores" : null; if (!cat) return null;
        const id = (hg || hc).id, f = hg ? x => C.hwGpu(x.name) : x => C.hwCpu(x.name);
        const all = C.inCat(cat).filter(g => (f(g) || {}).id === id), px = g => { const o = C.bestOffer(g); return o ? CT.price(o) : 9e15; };
        const pref = [all.filter(g => okPiece(g) && C.bestOffer(g)), all.filter(okPiece), all].find(l => l.length) || [];   // con stock, sin stock, usado
        return pref.sort((x, y) => px(x) - px(y))[0] || null; };
      let a = byChip(parts[0]) || pick(parts[0]), b = a ? (byChip(parts[1]) || pick(parts[1], a.category)) : null;
      if (a && b && a.category !== b.category) { const a2 = pick(parts[0], b.category); if (a2 && a2.category === b.category) a = a2; }
      if (!a || !b || a.id === b.id) return null;
      const lines = [a, b].map(g => { const o = C.bestOffer(g); return `${g.name}: ${o ? CT.ARS(CT.price(o)) + " en " + o.store : "sin stock nuevo en las tiendas conectadas"}`; });
      const pa = priceOf(a), pb = priceOf(b);
      if (pa && pb) { const pc = Math.abs(pa - pb) / Math.min(pa, pb) * 100;
        lines.push(pc < 1 ? "Cuestan prácticamente lo mismo." : `Diferencia de precio: ${CT.ARS(Math.abs(pa - pb))} (el ${pa > pb ? "primero" : "segundo"} cuesta ${Math.round(pc)}% más).`); }
      const link = cmpLink([a, b]);
      return reply([P("Esto es lo que encontré de cada uno:"), UL(lines), P(link ? "En el comparador ves la tabla técnica completa y cuál conviene según el uso." : "Son de categorías distintas, así que solo puedo comparar precio y tienda.")],
        { basis: "cat", links: [link, prodLink(a), prodLink(b)].filter(Boolean) });
    }

    /* ---- actualización 50 (jueces): preguntas que se respondían mal ---- */
    const PIECE = ["placas-de-video", "procesadores", "motherboards", "memorias-ram", "almacenamiento", "fuentes", "gabinetes", "monitores", "refrigeracion"];
    const wholePc = q => has(q, /\b(pc|computadora|equipo|armad[oa]|armar|gabinete completo)\b/) && !has(q, /placa de video|procesador|fuente|monitor/);
    const resOf = q => has(q, /4k|2160/) ? 2 : has(q, /1440|2k|qhd/) ? 1 : 0;
    const okPiece = g => !CT.isUsed(g) && !/grasa|pasta termica|contact frame|soporte|bracket|cable|adaptador|kit|combo|\bpc\b|notebook/.test(norm(g.name));

    // «qué placa de video me conviene para 1080p con 800 mil»: la pieza, no una PC entera
    function pieceAdvice(q, raw) {
      const cat = A.catOf(q); if (!PIECE.includes(cat) || wholePc(q)) return null;
      const budget = parseBudget(raw); if (!budget) return null;
      const res = resOf(q), RN = ["1080p", "1440p", "4K"][res];
      let list = C.inCat(cat).filter(okPiece).map(g => ({ g, o: C.bestOffer(g) })).filter(x => x.o && CT.price(x.o) <= budget);
      if (!list.length) return reply([P(`No encontré ${CT.catName(cat).toLowerCase()} con stock por ${CT.ARS(budget)} o menos.`)], { basis: "cat", links: [{ label: "Ver " + CT.catName(cat), href: "productos.html?cat=" + cat }] });
      let lines, intro, foot;
      if (cat === "placas-de-video") {
        list = list.map(x => Object.assign(x, { hw: C.hwGpu(x.g.name) })).filter(x => x.hw && x.hw.p);
        const best = new Map();   // la más barata de cada modelo de GPU
        list.forEach(x => { const b = best.get(x.hw.id); if (!b || CT.price(x.o) < CT.price(b.o)) best.set(x.hw.id, x); });
        const top = [...best.values()].sort((a, b) => b.hw.p[res] - a.hw.p[res] || CT.price(a.o) - CT.price(b.o)).slice(0, 5);
        if (!top.length) return null;
        const ref = top[0].hw.p[res];
        intro = `Las placas de video más rápidas en ${RN} que entran en ${CT.ARS(budget)}, con stock (la más barata de cada modelo):`;
        lines = top.map(x => `${x.hw.name} (${x.hw.vram} GB) — ${CT.ARS(CT.price(x.o))} en ${x.o.store}${x.hw === top[0].hw ? " · la más rápida de la lista" : ` · ~${Math.round(x.hw.p[res] / ref * 100)}% del rendimiento de la primera`} · fuente recomendada ${x.hw.psu} W`);
        foot = "El rendimiento relativo sale de pruebas publicadas (no de las tiendas) y es un promedio de juegos: confirmá el modelo exacto en la tienda.";
        return reply([P(intro), UL(lines), P(foot + " " + stale())], { basis: "cat", links: [prodLink(top[0].g), cmpLink(top.slice(0, 4).map(x => x.g))].filter(Boolean) });
      }
      if (cat === "procesadores") {
        list = list.map(x => Object.assign(x, { hw: C.hwCpu(x.g.name) })).filter(x => x.hw && x.hw.s);
        const best = new Map(); list.forEach(x => { const b = best.get(x.hw.id); if (!b || CT.price(x.o) < CT.price(b.o)) best.set(x.hw.id, x); });
        const top = [...best.values()].sort((a, b) => b.hw.s - a.hw.s || CT.price(a.o) - CT.price(b.o)).slice(0, 5);
        if (!top.length) return null;
        lines = top.map(x => `${x.hw.name} (${x.hw.socket}, ${x.hw.mem}${x.hw.spec && x.hw.spec.igpu === false ? ", sin video integrado" : ""}) — ${CT.ARS(CT.price(x.o))} en ${x.o.store}`);
        return reply([P(`Los procesadores con mejor rendimiento para juegos que entran en ${CT.ARS(budget)}, con stock:`), UL(lines), P("Acordate de sumar placa madre del mismo socket y memoria del tipo indicado. " + stale())], { basis: "cat", links: [prodLink(top[0].g), cmpLink(top.slice(0, 4).map(x => x.g))].filter(Boolean) });
      }
      return null;   // otras piezas: «más barato» o el recomendador
    }

    // «¿qué fuente necesito para una RTX 5070?»
    function psuForGpu(q, raw) {
      if (!has(q, /\bfuente/) || has(q, /que es|para que sirve/)) return null;
      const hw = C.hwGpu(raw) || C.hwGpuX(raw); if (!hw || !hw.psu) return null;
      const list = C.inCat("fuentes").filter(okPiece).map(g => ({ g, o: C.bestOffer(g), sp: CT.parse(g.name, "fuentes") }))
        .filter(x => x.o && x.sp.w && x.sp.w >= hw.psu && x.sp.w <= hw.psu + 300 && /80 ?\+|80 ?plus/i.test(x.g.name)).sort((a, b) => CT.price(a.o) - CT.price(b.o)).slice(0, 4);
      return reply([P(`${hw.vendor === "NVIDIA" ? "NVIDIA" : hw.vendor} recomienda una fuente de al menos ${hw.psu} W para la ${hw.name} (consumo de la placa: ${hw.tgp} W). Si el procesador es de alto consumo, sumá margen.`),
        list.length ? UL(list.map(x => `${x.g.name} — ${CT.ARS(CT.price(x.o))} en ${x.o.store}`)) : P("No encontré fuentes certificadas 80 Plus de esa potencia con stock."),
        P("Las de la lista son las más baratas con certificación 80 Plus y esa potencia; para placas nuevas conviene que traiga el conector 12V-2x6 (12VHPWR) o los cables que pida la placa. " + stale())],
        { basis: "cat", links: list.length ? [prodLink(list[0].g), { label: "Ver fuentes", href: "productos.html?cat=fuentes" }] : [{ label: "Ver fuentes", href: "productos.html?cat=fuentes" }] });
    }

    // preguntas sobre el producto abierto o nombrado: «¿trae cooler?», «¿es compatible con DDR4?»
    function productFacts(q, raw, ctx) {
      const askCooler = has(q, /(trae|tiene|viene con|incluye|incluido|con) (el )?(cooler|disipador)|cooler (incluido|de fabrica)/);
      const ddr = (q.match(/\bddr ?([345])\b/) || [])[1];
      const askDdr = ddr && has(q, /compatib|sirve|usa|soporta|acepta|funciona|va con|anda con/);
      if (!askCooler && !askDdr) return null;
      const cg = A.ctxGroups(ctx); let gs = cg.length === 1 ? cg : A.findProducts(raw, 1); if (!gs.length) gs = cg.slice(0, 1);   // en una ficha, manda el producto abierto
      const g = gs[0]; if (!g) return null;
      const n = norm(g.name), links = [prodLink(g)];
      if (askCooler && g.category === "procesadores") {
        const no = /sin cooler|s\/ ?cooler|\btray\b|\boem\b|no incluye cooler/.test(n), si = !no && /\bcooler\b|wraith|c\/ ?cooler|con cooler|\bbox\b/.test(n);
        return reply([P(g.name), P(no ? "No: según el título de la tienda viene SIN cooler (versión sin disipador/OEM). Tenés que comprar uno aparte." : si ? "Sí: según el título de la tienda incluye el cooler de fábrica." : "El título de la tienda no lo aclara. Consultalo en la tienda antes de comprar."),
          P("Es lo que dice la publicación de la tienda, no una verificación nuestra.")], { basis: "cat", links });
      }
      if (askDdr) {
        const want = "DDR" + ddr; let have = null, why = "";
        if (g.category === "procesadores") { const c = C.hwCpu(g.name); if (c && c.mem) { have = c.mem; why = `según el fabricante, el ${c.name} (${c.socket}) usa ${c.mem}`; } }
        else if (["motherboards", "memorias-ram"].includes(g.category)) { const sp = CT.parse(g.name, g.category); if (sp.ddr) { have = sp.ddr; why = `según el título, es ${sp.ddr}`; } }
        if (!have) return reply([P(g.name), P(`No tengo un dato confiable para responder si es compatible con ${want}. Revisalo en la ficha del fabricante.`)], { basis: "cat", links });
        const ok = have.split("/").includes(want) || have.includes(want);
        return reply([P(g.name), P(ok ? `Sí, ${why}.` : `No: ${why}, no ${want}.`), P(g.category === "procesadores" ? "Lo que define la memoria en la práctica es la placa madre: elegí una del mismo socket y del tipo de memoria que vas a usar." : "Confirmalo en la ficha del fabricante antes de comprar.")], { basis: "cat", links });
      }
      return null;
    }

    // act. 51 (jueces): «tengo Ryzen 5 3600 y GTX 1660, ¿qué mejoro?» va a «¿Qué actualizar?» con lo que escribió
    const UPG = /que (le )?(mejoro|actualizo|cambio primero|conviene (mejorar|cambiar|actualizar))|que (pieza|componente) (cambio|mejoro|actualizo)|(mejorar|actualizar) (mi|la) (pc|compu|computadora|equipo|maquina)|\bupgrade\b|cuello de botella (de|en) mi/;
    function upgradeHint(raw) {
      const cpu = C.hwCpu(raw), gpu = C.hwGpu(raw), seen = [cpu && cpu.name, gpu && gpu.name].filter(Boolean);
      return reply([P(seen.length ? `Entendí que tenés ${seen.join(" y ")}.` : "Para decirte qué conviene mejorar necesito saber qué tenés (al menos el procesador o la placa de video)."),
        P("En «¿Qué actualizar?» comparamos tu equipo con lo que hay en el catálogo y te decimos qué pieza limita, cuánto mejorarías y cuánto cuesta. Te dejo tu equipo ya cargado.")],
        { basis: "app", links: [{ label: "Ver qué actualizar", href: "actualizar.html#t=" + encodeURIComponent(raw.slice(0, 300)) }] });
    }
    const OTHER = /\bvs\.?\b|versus|cuotas?|tiendas?\b|mas barat|(^|[^a-z])que (es|son|significa)\b|para que sirve|historial|bajo de precio|compatib|guia|que (le )?mejoro|actualiz/;

    /* ---- punto de entrada local ---- */
    A.local = (question, ctx) => {
      ctx = ctx || {};
      const q = norm(question).trim();
      if (!q) return reply([P("Escribí tu pregunta y te ayudo.")], { basis: "none" });
      if (has(q, /^(hola|buenas|buen dia|buenas tardes|buenas noches|hey|que tal)\b/) && q.length < 25) return reply([P("¡Hola! Soy el asistente de KyraNoHard. Puedo explicarte términos técnicos, comparar productos, contarte qué datos tenemos de las tiendas y recomendarte un equipo. ¿Qué necesitás?")], { basis: "gen", follow: A.suggestions(ctx) });
      // actualización 41: «¿cómo se usa la web?» → guía rápida (js/guia.js abre cualquier enlace a «#guia»)
      if (has(q, /guia( rapida)?|tutorial|recorrido|primera vez|como (se )?(usa|uso|utiliza|funciona) (la|esta) (web|pagina|sitio)|como (se )?usa (kyranohard|esto)|no se (como )?usar/)) return reply([P("Tenemos una guía rápida que te muestra, sección por sección, para qué sirve cada parte de la web: Productos, Armado de PC, ¿Qué actualizar?, Encontrá tu equipo y Comparar hardware."), P("También la abrís cuando quieras con el botón «? Guía» de abajo a la izquierda.")], { basis: "app", links: [{ label: "Ver la guía rápida", href: "#guia" }] });
      const stores = Object.keys(STORE_ALIASES).filter(k => STORE_ALIASES[k].test(q));
      if (has(q, UPG)) { A.state.rec = null; return upgradeHint(question); }
      if (A.state.rec && !has(q.replace(/^[^a-z0-9]+/, ""), /^(que es|que son|cuanto|precio)/)) {   // act. 51: si pregunta otra cosa, se responde eso (el recomendador queda en pausa)
        const pr = parseRec(question);
        if (pr.usos || pr.budget || pr.tipo || pr.dunno || pr.res || pr.vagueGaming || !has(q, OTHER)) return recommend(question, ctx);
      }
      if (has(q, /etiqueta|verificado|estimado|pendiente de verif|sin datos|que significa (el|la) (cartel|marca)/)) return aboutTags();
      if (stores.length || has(q, /(que )?tiendas|donde (compro|conviene)|confiable|reputacion|opiniones de la tienda/)) {
        if (stores.length || has(q, /tiendas|confiable|reputacion/)) return aboutStores(q, stores);
      }
      if (has(q, /actualiz|desactualiz|cuando se actualiz|que tan viejo|datos viejos|frescos/)) return reply([P(A.freshness().text), P(stale())], { basis: "app" });
      if (has(q, /peso|pesa|bateria|autonomia|medidas|liviana|ampliable|garantia/) && (has(q, /notebook|laptop/) || A.ctxGroups(ctx).some(g => g.category === "notebooks") || A.findProducts(question).some(g => g.category === "notebooks"))) return aboutNotebook(question, ctx);
      if (has(q, /^(que|qu[eé]) (es|son|significa)|para que sirve|explic|diferencia (entre|de)|vale la pena|no entiendo/) && !has(q, /diferencias? (entre|de) (estos|los dos|ambos)/)) { const g = glossary(q); if (g) return g; }
      if (ctx.section === "comparar" && has(q, /diferenc|resum|compar|cual (conviene|es mejor|gana|elijo)|conclusi|quien gana|cual me|que me conviene|que dato|falta/)) return comparison(ctx);
      if (ctx.section === "armado" && has(q, /fuente|procesador|que necesito|cuanto cuesta|total|minim|sugerid|recomendad|esta placa|compatib/)) return armadoCtx(ctx);
      if (ctx.section === "encontra" && has(q, /por que|como funciona|que respond|mis respuestas|que me falta/)) {
        const an = ctx.answers || {}; return reply([P("Las recomendaciones salen de lo que respondiste:"), UL([`Usos: ${(an.usos || []).join(", ") || "sin elegir"}`, `Tipo: ${an.tipo || "sin definir"}`, `Presupuesto: ${an.budget ? CT.ARS(an.budget) : "sin definir"}`]), P("Cuanto más completes, más ajustadas son las opciones. Cada una indica qué datos faltan.")], { basis: "app" });
      }
      { const pf = productFacts(q, question, ctx); if (pf) return pf; }
      { const ps = psuForGpu(q, question); if (ps) return ps; }
      if (!A.state.rec) { const pa = pieceAdvice(q, question); if (pa) return pa; }
      if (has(q, /\bcuotas?\b|sin interes|financ/)) return installments(q, question, ctx);
      if (has(q, /bajo (de )?precio|subio|historial|evolucion|minimo historico|conviene (comprar|esperar)|esperar (a|que)|va a bajar|precio (anterior|historico)/)) return history(q, question, ctx);
      if (has(q, /\bvs\.?\b|versus|\bcontra\b/) || has(q, /^(compar\w*|diferencias? entre|cual es mejor|que conviene)\b.+\b(con|y|o)\b/)) { const v = versus(question); if (v) return v; }
      if (has(q, /mas barat|mas economic|menor precio|lo barato|economic[oa]s?\b/) && !has(q, /tienda/)) { const ch = cheapest(q, question); if (ch) return ch; }
      if (has(q, /compatib|va con|funciona con|entra en|sirve con/)) return compat();
      if (has(q, /recomend|que (compro|me conviene|notebook|pc|placa|procesador)|quiero (una|un|jugar|armar|comprar) |quiero jugar|busco jugar|\bjugar\b|busco (una|un) |necesito (una|un) |armame|presupuesto|para (jugar|estudiar|trabajar|programar|editar)/)) return recommend(question, ctx);
      const pr = aboutPrice(question, ctx); if (pr) return pr;
      const g = glossary(q); if (g) return g;
      if (has(q, /compar|diferenc/)) return ctx.section === "comparar" ? comparison(ctx) : reply([P("Podés comparar hasta 4 productos de la misma categoría, con tabla, gráficos y una conclusión según el uso.")], { basis: "gen", links: [{ label: "Comparar hardware", href: "comparar.html" }] });
      return null;
    };

    A.suggestions = ctx => {
      const s = ctx && ctx.section, nb = A.ctxGroups(ctx || {}).some(g => g.category === "notebooks");
      const base = { precios: ["¿Es confiable GoldenTech?", "¿Qué tiendas están conectadas?", "¿Cuándo se actualizaron los precios?"], armado: ["¿Qué es la VRAM?", "¿DDR4 o DDR5?", "¿Qué fuente necesito para esta placa?"],
        encontra: ["Quiero una notebook para estudiar", "¿Qué conviene para jugar en 1440p?", "¿Qué significa «Pendiente de verificar»?"], comparar: ["Resumime las diferencias", "¿Cuál conviene y por qué?", "¿Qué datos faltan?"],
        tiendas: ["¿Es confiable GoldenTech?", "¿Qué tiendas están conectadas?", "¿Cuándo se actualizaron los precios?"],
        inicio: ["Placa de video más barata", "Ryzen 5 7600 vs Core i5 14400F", "Quiero una notebook para estudiar"],
        info: ["¿Cómo se usa la web?", "¿Qué tiendas están conectadas?", "Quiero una notebook para estudiar"] }[s] || ["Placa de video más barata", "¿Qué tiendas están conectadas?", "Quiero una notebook para estudiar"];
      if (s === "precios" && A.ctxGroups(ctx || {}).length === 1) return (nb ? ["¿Cuánto pesa y qué batería tiene?"] : []).concat(["¿Bajó de precio?", "¿Tiene cuotas sin interés?", "¿Dónde está más barato?"]).slice(0, 4);
      return nb ? ["¿Cuánto pesa y qué batería tiene?"].concat(base).slice(0, 4) : base;
    };

    /* ---- respaldo con IA (opcional, vía proxy propio) ---- */
    A.remote = async (question, ctx, history) => {
      if (!A.endpoint) return null;
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null, to = ctrl && setTimeout(() => ctrl.abort(), 20000);
      try {
        const r = await (opts.fetch || root.fetch)(A.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal,
          body: JSON.stringify({ q: String(question).slice(0, 500), context: A.contextLines(ctx).slice(0, 12), history: (history || []).slice(-4) }) });
        if (r.status === 429) return reply([P("Se alcanzó el límite de consultas a la IA por ahora. Probá de nuevo en unos minutos; mientras tanto puedo ayudarte con los datos del catálogo.")], { src: "ai", basis: "none" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const j = await r.json(); if (!j || typeof j.answer !== "string" || !j.answer.trim()) throw new Error("respuesta vacía");
        return reply(j.answer.split(/\n{2,}/).slice(0, 6).map(t => P(t.trim())), { src: "ai", basis: "ai" });
      } catch (e) {
        return reply([P("No pude conectar con el servicio de IA (" + (e.name === "AbortError" ? "tardó demasiado" : e.message) + "). Puedo seguir respondiendo con los datos del catálogo.")], { src: "error", basis: "none" });
      } finally { if (to) clearTimeout(to); }
    };

    A.HIST = data.HIST || null;
    A.ask = async (question, ctx, history) => {
      if (!A.HIST && opts.loadHistory && /bajo (de )?precio|subio|historial|evolucion|minimo historico|conviene (comprar|esperar)|esperar (a|que)|va a bajar|precio (anterior|historico)/.test(norm(question))) {
        try { A.HIST = await opts.loadHistory(); } catch { A.HIST = null; }
      }
      const l = A.local(question, ctx);
      if (l) return l;
      const r = await A.remote(question, ctx, history);
      if (r) return r;
      const near = A.findProducts(question, 2);
      return reply([P("No tengo ese dato y prefiero no inventarlo."), P("Puedo ayudarte con: precios y stock del catálogo, fichas de notebooks (peso, medidas, garantía), reputación verificada de las tiendas, explicaciones de términos técnicos y recomendaciones según tu uso y presupuesto."),
        near.length ? P("¿Quizás buscabas: " + near.map(g => g.name.slice(0, 50)).join(" · ") + "?") : P("")], { basis: "none", follow: A.suggestions(ctx) });
    };
    A.BASIS = BASIS;
    return A;
  };

  /* ---------------- widget (solo navegador) ---------------- */
  const CSS = `
#ctas-btn{position:fixed;right:16px;bottom:16px;z-index:9998;display:flex;align-items:center;gap:8px;padding:12px 16px;border:0;border-radius:999px;background:#2a56d8;color:#fff;font:600 14px var(--font);cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}
#ctas-btn:focus-visible,#ctas-p button:focus-visible,#ctas-p input:focus-visible,#ctas-p a:focus-visible{outline:3px solid #ffb703;outline-offset:2px}
#ctas-p{position:fixed;right:16px;bottom:16px;z-index:9999;width:min(380px,calc(100vw - 32px));height:min(560px,calc(100dvh - 32px));display:none;flex-direction:column;background:var(--card,#fff);color:var(--tx,#16191f);border:1px solid var(--line,#e3e6ea);border-radius:14px;box-shadow:0 10px 36px rgba(0,0,0,.3);font:14px/1.45 var(--font);overflow:hidden}
#ctas-p.open{display:flex}#ctas-p.min{height:auto}#ctas-p.min #ctas-body,#ctas-p.min #ctas-form,#ctas-p.min #ctas-chips{display:none}
#ctas-h{display:flex;align-items:center;gap:8px;padding:10px 12px;background:var(--acc,#1f6feb);color:var(--card,#fff)}#ctas-h b{flex:1}
#ctas-h button{background:rgba(255,255,255,.18);border:0;color:#fff;border-radius:6px;width:30px;height:30px;font-size:16px;cursor:pointer}
#ctas-mode{font-size:12px;padding:6px 12px;background:var(--soft,#eef0f3);color:var(--mut,#6a7280);border-bottom:1px solid var(--line,#e3e6ea)}
#ctas-body{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
.ctas-m{max-width:92%;padding:8px 11px;border-radius:12px;word-wrap:break-word}.ctas-m p{margin:0 0 6px}.ctas-m p:last-child{margin:0}.ctas-m ul{margin:4px 0 6px;padding-left:18px}
.ctas-u{align-self:flex-end;background:var(--acc,#1f6feb);color:var(--card,#fff)}.ctas-b{align-self:flex-start;background:var(--soft,#eef0f3)}
.ctas-src{display:block;margin-top:6px;font-size:12px;color:var(--mut,#6a7280)}.ctas-ai{border-left:3px solid var(--warn,#b7791f)}
#ctas-chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 8px}
#ctas-chips button{border:1px solid var(--line,#e3e6ea);background:var(--card,#fff);color:var(--tx,#16191f);border-radius:999px;padding:5px 10px;font:inherit;font-size:12.5px;cursor:pointer}
#ctas-form{display:flex;gap:6px;padding:10px;border-top:1px solid var(--line,#e3e6ea)}
#ctas-form input{flex:1;min-width:0;padding:10px;border:1px solid var(--line,#e3e6ea);border-radius:8px;background:var(--card,#fff);color:var(--tx,#16191f);font:inherit}
#ctas-form button{padding:0 14px;border:0;border-radius:8px;background:var(--acc,#1f6feb);color:var(--card,#fff);font-weight:600;cursor:pointer}
.ctas-a a{display:inline-block;margin:4px 8px 0 0;font-weight:600}
@media(max-width:560px){#ctas-p{right:0;bottom:0;width:100vw;height:min(78dvh,640px);border-radius:14px 14px 0 0;padding-bottom:env(safe-area-inset-bottom,0px)}#ctas-btn{right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:48px;height:48px;padding:0;justify-content:center}#ctas-btn .lb{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}#ctas-btn svg{width:22px;height:22px}}
#ctas-btn:active{transform:scale(.96)}#ctas-body{overscroll-behavior:contain}
@media(prefers-reduced-motion:no-preference){#ctas-p.open{animation:ctasin .18s ease-out}@keyframes ctasin{from{opacity:0;transform:translateY(8px)}}}`;

  CT.CTAssistant = {
    mount(cfg) {
      if (typeof document === "undefined" || document.getElementById("ctas-btn")) return;
      cfg = cfg || {};
      const esc = CT.esc, section = cfg.section || "precios";
      let eng = null, loading = null, history = [];
      const j = async (u, d) => { try { const r = await fetch(u); if (!r.ok) throw 0; return await r.json(); } catch { return d; } };
      const ensureScripts = async () => {
        for (const f of ["compare.js", "finder.js"]) if (!(f === "compare.js" ? CT.makeCompare : CT.makeFinder)) await new Promise(res => { const s = document.createElement("script"); s.src = "js/" + f; s.onload = s.onerror = res; document.head.appendChild(s); });
      };
      const load = () => loading || (loading = (async () => {
        await ensureScripts();
        const [HW, PR, META, SPECS, STORES, CFG] = cfg.data ? [cfg.data.HW, cfg.data.PR, cfg.data.META, cfg.data.SPECS, cfg.data.STORES, cfg.data.CFG]
          : await Promise.all([j("data/hardware.json", null), j("data/products.json", []), j("data/meta.json", {}), j("data/specs.json", null), j("data/stores.json", null), j("data/config.json", {})]);
        if (!HW) throw new Error("no se pudo cargar la base de hardware");
        let st = {}; try { st = JSON.parse(sessionStorage.getItem("ctas-state") || "{}"); } catch { }
        eng = CT.makeAssistant({ HW, PR, META, SPECS, STORES, CFG }, { state: st, loadHistory: () => j("data/history.json", null) });   // act. 49: historial solo si se pregunta
        return eng;
      })());
      const ctx = () => { try { return Object.assign({ section }, cfg.context ? cfg.context() : {}); } catch { return { section }; } };

      const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
      const btn = document.createElement("button"); btn.id = "ctas-btn"; btn.type = "button"; btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span class="lb">Asistente</span>'; btn.setAttribute("aria-label", "Asistente");
      const p = document.createElement("section"); p.id = "ctas-p"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Asistente virtual de KyraNoHard");
      p.innerHTML = '<div id="ctas-h"><b>Asistente KyraNoHard</b><button type="button" id="ctas-min" aria-label="Minimizar">–</button><button type="button" id="ctas-x" aria-label="Cerrar asistente">×</button></div><div id="ctas-mode"></div><div id="ctas-body" role="log" aria-live="polite"></div><div id="ctas-chips"></div><form id="ctas-form"><input id="ctas-in" type="text" maxlength="500" autocomplete="off" placeholder="Preguntame lo que quieras…" aria-label="Tu pregunta"><button type="submit">Enviar</button></form>';
      document.body.append(btn, p);
      const body = p.querySelector("#ctas-body"), chips = p.querySelector("#ctas-chips"), input = p.querySelector("#ctas-in"), mode = p.querySelector("#ctas-mode");

      const render = (m, who, at) => {
        const d = document.createElement("div"); d.className = "ctas-m " + (who === "u" ? "ctas-u" : "ctas-b" + (m.src === "ai" ? " ctas-ai" : ""));
        if (who === "u") d.textContent = m; else {
          d.innerHTML = m.blocks.map(b => b.t === "ul" ? "<ul>" + b.items.map(i => "<li>" + esc(i) + "</li>").join("") + "</ul>" : b.text ? "<p>" + esc(b.text) + "</p>" : "").join("") +
            (m.links.length ? '<div class="ctas-a">' + m.links.filter(l => l.href && l.href !== "#").map(l => `<a href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener nofollow"' : ""}>${esc(l.label)}</a>`).join("") + "</div>" : "") +
            `<span class="ctas-src">${m.basis === "ai" ? "Respuesta generada por IA: puede equivocarse. Verificá los datos en el catálogo." : esc(eng ? eng.BASIS[m.basis] || "" : "")}</span>`;
        }
        if (at && at.parentNode) at.replaceWith(d); else body.appendChild(d);
        body.scrollTop = body.scrollHeight;
      };
      const setChips = list => { chips.innerHTML = ""; (list || []).slice(0, 4).forEach(t => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = () => send(t); chips.appendChild(b); }); };
      const send = async text => {
        text = (text || "").trim(); if (!text) return; input.value = ""; render(text, "u"); history.push({ r: "user", c: text.slice(0, 300) });
        const wait = document.createElement("div"); wait.className = "ctas-m ctas-b"; wait.textContent = "Pensando…"; body.appendChild(wait);
        try {
          const e = await load(), c = ctx();
          const a = await e.ask(text, c, history); wait.remove(); render(a, "b"); setChips(a.follow && a.follow.length ? a.follow : e.suggestions(c));
          history.push({ r: "assistant", c: a.blocks.map(b => b.text || (b.items || []).join("; ")).join(" ").slice(0, 300) });
          try { sessionStorage.setItem("ctas-state", JSON.stringify(e.state)); } catch { }
        } catch (err) { wait.remove(); render({ blocks: [P("No pude cargar los datos del catálogo (" + err.message + "). Probá recargar la página.")], links: [], basis: "none", src: "error" }, "b"); }
      };
      const open = async () => {
        p.classList.add("open"); p.classList.remove("min"); btn.style.display = "none"; btn.setAttribute("aria-expanded", "true");
        if (!body.children.length) {
          mode.textContent = "Cargando…";
          const slot = document.createElement("div"); slot.className = "ctas-m ctas-b"; slot.textContent = "Cargando…"; body.appendChild(slot);   // act. 51: el saludo queda primero
          try { const e = await load(); mode.textContent = e.endpoint ? "Asistente con reglas del catálogo + IA opcional (puede equivocarse). Se envía solo tu pregunta y un resumen de la página." : "Asistente local con reglas y datos del catálogo. No usa IA generativa y no envía tus datos a ningún servicio."; render(e.local("hola", ctx()), "b", slot); if (body.children.length === 1) setChips(e.suggestions(ctx())); }
          catch (err) { slot.remove(); mode.textContent = "Sin conexión al catálogo"; }
        }
        input.focus();
      };
      const close = () => { p.classList.remove("open"); btn.style.display = ""; btn.setAttribute("aria-expanded", "false"); btn.focus(); };
      btn.onclick = open; p.querySelector("#ctas-x").onclick = close;
      p.querySelector("#ctas-min").onclick = () => p.classList.toggle("min");
      p.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
      p.querySelector("#ctas-form").onsubmit = e => { e.preventDefault(); send(input.value); };
      CT.CTAssistant.open = open; CT.CTAssistant.ask = send;
    },
  };

  if (!root.CT) root.CT = CT;
  if (typeof module !== "undefined" && module.exports) module.exports = CT;
})(typeof self !== "undefined" ? self : this);
