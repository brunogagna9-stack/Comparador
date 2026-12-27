/* KyraNoHard · asistente virtual.
   Motor local (reglas + datos de la página y del catálogo) con respaldo opcional de una IA a través de un proxy propio.
   Orden de confianza de cada respuesta:  1) estado de la página  2) catálogo verificado (productos, fichas, tiendas)
   3) explicación general (marcada como tal)  4) "no tengo ese dato".
   NO es una IA generativa por sí mismo: sin proxy configurado responde con reglas y lo dice. No lleva claves privadas. */
(function (root) {
  "use strict";
  const CT = root.CT || (typeof require !== "undefined" ? require("./lib.js") : null);

  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const fURL = id => root.knFicha ? root.knFicha(id) : "producto.html?id=" + encodeURIComponent(id);   // mejoras 27/12 · 8: página fija si está publicada
  const has = (q, re) => re.test(q);
  const P = text => ({ t: "p", text });
  const UL = items => ({ t: "ul", items });
  const fmtN = (n, d = 0) => Number(n).toLocaleString("es-AR", { maximumFractionDigits: d });

  /* ---------------- glosario (explicación general, no datos de tiendas) ---------------- */
  const GLOSSARY = [
    // act. 54 (prueba a ciegas)
    { re: /\bitx\b|micro ?atx|m-?atx|formato de (la )?placa|\batx\b/, term: "ATX, micro ATX e ITX", text: "Son tamaños de placa madre. ATX es la grande (más ranuras y conexiones), micro ATX la mediana (la más común en PCs de precio medio) e ITX la chica (17×17 cm, para gabinetes compactos, con solo dos ranuras de memoria y una para placa de video). El gabinete tiene que aceptar ese tamaño: un gabinete ATX acepta las tres; uno ITX, solo ITX." },
    { re: /\bxmp\b|\bexpo\b/, term: "XMP / EXPO", text: "Son perfiles guardados en la memoria RAM con su velocidad real (por ejemplo DDR5-6000). Si no los activás en la BIOS, la memoria anda más lenta (DDR5-4800 o DDR4-2133). XMP es el nombre de Intel y EXPO el de AMD; casi todas las placas actuales aceptan los dos." },
    { re: /\bcache\b|\bl3\b/, term: "Caché del procesador", text: "Es una memoria muy rápida dentro del procesador. La L3 es la más grande: en juegos, más caché suele dar más FPS (por eso los Ryzen X3D, con 96 MB, rinden tanto). No se agrega ni se cambia: viene con cada modelo." },
    { re: /pasta termica|pasta disipadora|pad termico/, term: "Pasta térmica", text: "Es una capa fina que llena las microimperfecciones entre el procesador y el disipador para que el calor pase bien. Los disipadores nuevos suelen traerla aplicada. Se cambia si desarmás el disipador o cada pocos años; no hace falta una cara para uso normal." },
    { re: /cooler.*am4.*am5|am4.*(cooler|disipador).*am5|disipador.*am4.*am5/, term: "Coolers de AM4 en AM5", text: "En general sí: AM5 mantiene los mismos anclajes que AM4, así que la mayoría de los disipadores que usan la placa trasera original de la mother sirven. Los que traen su propia placa trasera pueden no entrar: revisá la lista de compatibilidad del fabricante del cooler." },
    // act. 52 (evaluación): términos que se preguntan seguido y no tenían respuesta
    { re: /\bx3d\b|3d v-?cache/, term: "X3D (3D V-Cache)", text: "Los Ryzen terminados en X3D tienen una memoria caché extra apilada (3D V-Cache, 64 MB más de caché L3). En juegos suelen rendir bastante más que el mismo modelo sin X3D; en programas de trabajo la diferencia es chica y a veces tienen menos frecuencia. Si es para jugar, son los procesadores más rápidos de AMD." },
    { re: /latencia|\bcl ?\d*\b(?! ?(de|del) )|timings?/, term: "Latencia (CL) de la RAM", text: "El CL es la cantidad de ciclos que tarda la memoria en responder. Hay que mirarlo junto con la velocidad: DDR5-6000 CL30 es más rápida que DDR5-6000 CL40, y DDR4-3200 CL16 es un punto de referencia común. Menor CL a igual velocidad es mejor, pero la diferencia en juegos suele ser de pocos puntos." },
    { re: /\bpcie\b|pci express|pci-e/, term: "PCIe (PCI Express)", text: "Es la conexión de la placa de video y de los SSD NVMe a la placa madre. Cada versión (3.0, 4.0, 5.0) duplica la velocidad de la anterior y son compatibles entre sí: una placa PCIe 5.0 anda en una ranura 4.0, rindiendo casi igual en juegos. En los SSD sí se nota la versión al copiar archivos grandes." },
    { re: /\b(ti|super|xtx|xt|gre)\b.*(significa|quiere decir|que es)|que (es|significa) (el |la )?(ti|super|xtx|xt|gre)\b|diferencia .*\b(ti|super)\b/, term: "Ti, Super, XT y XTX", text: "Son variantes del mismo modelo: en NVIDIA, «Ti» y «Super» rinden más que el modelo base (una RTX 4060 Ti rinde más que una RTX 4060); en AMD, «XT» y «XTX» rinden más que el modelo sin sufijo y «GRE» queda en el medio. Por eso no es lo mismo una RTX 5060 que una RTX 5060 Ti: compará siempre el nombre completo." },
    { re: /\b(kf|ks)\b|sufijo (k|f)|\bf\b.*intel|que (es|significa) (la )?(k|f)\b|terminad[oa] en (k|f)/, term: "Sufijos de Intel (K, F, KF)", text: "En Intel, la «K» indica que se puede hacer overclock y viene con más frecuencia; la «F» que no tiene gráficos integrados (necesitás placa de video). «KF» combina las dos. Un Core Ultra 5 245KF rinde igual que el 245K pero sin video integrado, y suele ser más barato." },
    { re: /ray ?tracing|trazado de rayos|\brt\b/, term: "Ray tracing", text: "Es una técnica de iluminación que simula cómo rebota la luz y mejora reflejos y sombras, pero baja mucho los FPS. Las RTX de NVIDIA y las Radeon RX 9000 lo manejan mejor que las generaciones anteriores. Para usarlo con buenos FPS suele hacer falta DLSS o FSR." },
    { re: /\bbios\b/, term: "BIOS", text: "Es el programa interno de la placa madre que arranca la PC. A veces una placa vieja necesita una actualización de BIOS para reconocer un procesador más nuevo del mismo socket (pasa seguido en AM4 con las series 400). Consultá en la tienda si la placa ya viene actualizada." },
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
    "37 Bytes": /37 ?bytes/, ShopGamer: /shop ?gamer/, "Integrados Argentinos": /integrados argentinos|\bintegrados\b(?! ?(argentina)?)(?=.*\b(tienda|confiable|envio|local|sucursal)\b)/, "Slot One": /slot ?one/, "Vertex Retail": /vertex|\bvrx\b/,
    "Rocket Hard": /rocket ?hard/, "Acuario Insumos": /acuario/, Megasoft: /mega ?soft/, "Hyper Gaming": /hyper ?gaming/, "Noxie Store": /noxie/,
    "WIZ TECH": /wiz ?tech/, "XT-PC": /xt-? ?pc/, "Compufan Store": /compufan/, Nickhard: /nick ?hard/,
  };

  const USO_WORDS = [
    [/oficina|office|excel|trabajo de oficina/, "oficina"], [/estudi|\bfacu\b|facultad|universidad|colegio|escuela|secundario|clases|tareas/, "estudio"],
    [/program|desarroll|codigo/, "programacion"], [/multitarea|muchas (cosas|aplicaciones|pesta)/, "multitarea"],
    [/dise[nñ]o|photoshop|ilustrator|ilustraci/, "diseno"], [/video|premiere|davinci|editar/, "video"],
    [/3d|render|blender|autocad|\bcad\b|arquitect/, "render3d"], [/stream|twitch|grabar|youtube/, "streaming"],
    [/valorant|cs ?2|counter|\blol\b|league|dota|free ?fire|rocket|competitiv/, "gaming_comp"],
    [/cyberpunk|alan wake|black myth|elden|hogwarts|warzone|call of duty|\bcod\b|battlefield|apex|starfield|indiana jones|monster hunter|exigente|ultra|aaa|gr[aá]ficos altos/, "gaming_pesado"],
    [/fortnite|minecraft|gta|roblox|fifa|ea fc|casual/, "gaming_casual"],
  ];

  /* act. 55 (juez gamer): el presupuesto ya no sale del primer número que aparece. Se descartan los números pegados a letras
     («cs2», «rtx4060», «i5 12400f») y los que son otra medida (240 fps, 144 hz, 1440p, 16 gb, 650 w, 330 mm…); de los que
     quedan se toma el primero que, con su unidad (mil, millones, lucas, palos, k), llega a $100.000. */
  function parseBudget(raw) {
    const q = norm(raw);
    if (!/presupuesto|\$|pesos|hasta|gastar|gasto|tengo|millon|\bmil\b|\blucas?\b|\bpalos?\b|\bluca\b|\d{2,3}[.,]\d{3}|\d+ ?k\b|\b\d{6,8}\b/.test(q)) return null;   // act. 51: «800000» sin puntos
    const re = /(^|[^a-z0-9.,])(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(millones|millon|mill|mil|k|lucas?|palos?|m|fps|hz|gb|tb|mb|ghz|mhz|w|watts?|mm|p|pulgadas|pulg|nucleos|hilos|"|'')?(?![a-z0-9])/g;
    let m;
    while ((m = re.exec(q))) {
      const s = m[2], u = m[3] || "";
      if (u && !/^(millones|millon|mill|mil|k|lucas?|palos?|m)$/.test(u)) continue;   // otra medida
      if (/(ultra|core|\bi[3579]|ryzen|ryzen [3579]|\br[3579]|rtx|gtx|rx|arc|radeon|geforce|intel|amd|athlon|pentium|celeron|xeon|threadripper|[a-z]\d{3,4})\s*-?\s*([3579]\s*)?$/.test(q.slice(Math.max(0, m.index - 16), m.index + m[1].length))) continue;   // un modelo: «Core Ultra 9 285K», «i7-14700K»
      let n = /^\d{1,3}([.,]\d{3})+$/.test(s) ? parseFloat(s.replace(/[.,]/g, "")) : parseFloat(s.replace(",", "."));
      if (u === "m" && n >= 1000) continue;
      if (/\by medio\b/.test(q) && n < 1000 && u) n += 0.5;   // act. 54: «1 palo y medio», «un millón y medio»
      if (/^(millon|millones|mill|palos?|m)$/.test(u)) n *= 1e6; else if (u === "mil" || u === "k" || /^lucas?$/.test(u)) n *= 1e3;   // act. 49: «300 mil» se tomaba como 300 millones
      if (n >= 100000) return Math.round(n);
    }
    if (/\b(un|1) (palo|millon)\b/.test(q)) return /\by medio\b/.test(q) ? 1500000 : 1000000;   // act. 52: «un palo»
    return null;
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
    const A = { C, state: opts.state || {}, endpoint: (data.CFG && data.CFG.assistant && data.CFG.assistant.endpoint) || opts.endpoint || null };   // etapa 11: el widget usa /api/asistente en kyranohard.com.ar si el Worker responde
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
      "cuotas", "cuota", "sin", "interes", "bajo", "subio", "historial", "conviene", "ahora", "esperar", "vs", "contra", "versus", "se", "lo", "al", "salen", "cuestan", "valen", "vale", "cuantos", "cuantas", "cuanta", "precios", "baratos", "baratas", "estan", "a"]);
    A.findProducts = (q, n = 3) => {
      const toks = norm(q).split(/[^a-z0-9.]+/).filter(t => t && !STOP.has(t) && t.length > 1);
      if (!toks.length) return [];
      const strong = toks.filter(t => /\d/.test(t));
      return PR.map(g => {
        // act. 54 (prueba a ciegas 2): las palabras con números coinciden enteras («m2» no es «mm200», «ps5» no es «ps502w»)
        const nm = norm(g.name), inN = t => /\d/.test(t) ? new RegExp("(^|[^a-z0-9])" + t.replace(/\./g, "\\.") + "(?![a-z0-9])").test(nm) : nm.includes(t);
        const hit = toks.filter(inN).length;
        const sh = strong.filter(inN).length;
        // act. 52: entre «Kraken V4» y «Kraken V4 X», gana el que no agrega palabras que no pediste
        const words = nm.split(/[^a-z0-9.]+/).filter(t => t.length > 1 && !STOP.has(t)), ext = words.filter(w => !toks.some(t => w.includes(t) || t.includes(w))).length;
        const qa = norm(q).split(/[^a-z0-9.]+/), mods = nm.split(/[^a-z0-9.]+/).filter(w => /^(x|s|pro|plus|max|mini|ultra|lite|se|ti|super|xt|xtx|xl|v\d|ii|iii)$/.test(w) && !qa.includes(w)).length;
        return { g, hit, sh, ext: ext + mods * 50, score: hit / toks.length + sh * 0.3 };
      }).filter(x => x.hit >= Math.min(2, toks.length) && (!strong.length || x.sh >= 1) && x.hit / toks.length >= 0.6)
        .sort((a, b) => b.score - a.score || a.ext - b.ext || (CT.price(C.bestOffer(a.g) || {}) || 9e12) - (CT.price(C.bestOffer(b.g) || {}) || 9e12)).slice(0, n).map(x => x.g);
    };
    const offerLine = g => {
      const all = g.offers.filter(o => CT.price(o)).sort((a, b) => (a.stock === false) - (b.stock === false) || CT.price(a) - CT.price(b));   // act. 52: las sin stock, al final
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
        // act. 54 (prueba a ciegas): la lista sale de lo que realmente hay hoy en el catálogo (meta.json), no de la ficha de cada tienda
        const MS = (META && META.stores) || {}, inCat = new Set(PR.flatMap(g => g.offers.map(o => o.store)));
        const live = [...inCat].filter(k => !hid(k)).sort(), down = Object.keys(S).filter(k => !inCat.has(k) && !hid(k)).concat(Object.keys(MS).filter(k => MS[k].hidden));
        const why = k => S[k] && S[k].how ? ` (${S[k].how})` : MS[k] && MS[k].hidden ? " (no responde a nuestra lectura hace días: la ocultamos para no mostrar precios viejos)" : "";
        return reply([P(`Hoy comparamos ${live.length} tiendas: ` + (live.join(", ") || "ninguna") + "."), down.length ? P("Por ahora sin datos: " + [...new Set(down)].map(k => k + why(k)).join("; ") + ".") : P(""),
          P("Preguntame por una tienda en particular (por ejemplo «¿es confiable GoldenTech?») y te cuento su reputación verificada, contacto y garantía.")], { basis: "cat" });
      }
      const blocks = [], MS2 = (META && META.stores) || {}, inCat2 = new Set(PR.flatMap(g => g.offers.map(o => o.store)));
      names.forEach(n => {
        // act. 54: «¿por qué no aparece Venex?»
        if (hid(n) || has(q, /no aparece|no esta|no figura|no la veo|desaparec/)) {
          const m = MS2[n] || {}, last = m.last_ok ? new Date(m.last_ok).toLocaleDateString("es-AR") : null;
          if (!inCat2.has(n) || hid(n)) { blocks.push(P(`${n} no aparece porque ${m.ok === false || m.hidden ? "no responde a nuestra lectura" + (last ? " desde el " + last : "") + " y, para no mostrar precios viejos, la ocultamos" : "hoy no tenemos productos suyos en el catálogo"}. Cuando vuelva a responder, vuelve sola.`)); return; }
        }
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

    // etapa 11: todas las fichas del catálogo de un modelo de placa de video o procesador nombrado («rx 7600 xt», «7800x3d»)
    function exactModel(q) {
      if (has(norm(q), /notebook|laptop|portatil|\bpc\b|combo|kit|computadora|equipo/)) return null;   // «notebook con rtx 4060» no es la placa suelta
      const hg = hwGuess(q); if (!hg || !hg.h) return null;
      const cut = n => n.replace(/\b(rinde|supera|similar|simil|equivalente|igual a|tipo|vs\.?|mejor que|como (un|el))\b.*$/i, "");   // «Core i3 14100 RINDE +Q I5 12400»
      const hwN = g => hg.k === "gpu" ? C.hwGpu(cut(g.name)) || C.hwGpuX(cut(g.name)) : C.hwCpu(cut(g.name)), base = h => h.name.replace(/ \d+GB$/, "");
      const gb = /\d ?gb/.test(norm(q)), same = g => { const h = hwN(g); return !!h && (h.id === hg.h.id || (!gb && base(h) === base(hg.h))); };
      const cat = hg.k === "gpu" ? "placas-de-video" : "procesadores";
      return { hg, hwN, same, cat, label: gb ? hg.h.name : base(hg.h), gs: PR.filter(g => g.category === cat && same(g)) };
    }
    const CATW = [["notebooks", /notebooks?|laptops?|portatil/], ["placas-de-video", /placas? de video|gpu|graficas?/], ["procesadores", /procesador\w*|micros?\b|cpu/], ["memorias-ram", /memorias?|\bram\b/], ["motherboards", /mothers?|motherboards?|placas? madre/], ["fuentes", /fuentes?/], ["almacenamiento", /\bssd\b|discos?/], ["monitores", /monitor\w*/], ["gabinetes", /gabinetes?/]];
    const stockRank = o => o.stock === true ? 0 : o.stock === false ? 2 : 1;
    const stockTxt = o => o.stock === true ? "con stock" : o.stock === false ? "sin stock" : "stock sin confirmar";

    // etapa 11 (revisión): «rtx 5070 precio en compragamer», «compragamer tiene la rx 7600 en stock?»
    function productAtStore(q, store) {
      const qq = q.replace(STORE_ALIASES[store], " ").replace(/\b(en|de|la tienda)\s*$/, "").replace(/\s+/g, " ").trim();
      const em = exactModel(qq);
      // «que tiene mexx de placas de video»: una categoría entera en esa tienda
      const cw = !em && !/\d/.test(qq) ? CATW.find(([, re]) => re.test(qq)) : null;
      if (cw) {
        const rows = PR.filter(g => g.category === cw[0] && !CT.isUsed(g)).flatMap(g => g.offers.filter(o => o.store === store && CT.price(o) && !o.anom && o.stock !== false).map(o => ({ g, o }))).sort((a, b) => CT.price(a.o) - CT.price(b.o));
        if (!rows.length) return reply([P(`No encontré ${CT.catName(cw[0]).toLowerCase()} con stock en ${store}.`)], { basis: "cat" });
        return reply([P(`${store} tiene ${rows.length} ofertas de ${CT.catName(cw[0]).toLowerCase()} (sin contar las que figuran sin stock). Las más baratas:`), UL(rows.slice(0, 6).map(r => `${r.g.name} — ${CT.ARS(CT.price(r.o))} (${stockTxt(r.o)})`)), P(A.freshness().text + " " + stale())],
          { basis: "cat", links: [{ label: "Ver " + CT.catName(cw[0]), href: "productos.html?cat=" + cw[0] }] });
      }
      // etapa 11 (ronda 2): «mouse inalámbrico en Gaming City»: se buscan en TODO lo que publica esa tienda las palabras pedidas
      if (!em) {
        const ws = norm(qq).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !/^(precio|precios|cuanto|cuanta|sale|salen|cuesta|cuestan|vale|valen|barat\w*|mas|menos|mejor|tiene|tienen|hay|stock|que|esta|estan|venden|para|con|sin|los|las|del|una|uno|unos|unas|algo|algun\w*|tienda)$/.test(w));
        if (ws.length) {
          const stem = w => w.length > 5 ? w.slice(0, w.length - 2) : w;
          const rows = PR.filter(g => !CT.isUsed(g) && ws.every(w => norm(g.name).includes(stem(w)))).flatMap(g => g.offers.filter(o => o.store === store && CT.price(o) && !o.anom && o.stock !== false).map(o => ({ g, o }))).sort((a, b) => CT.price(a.o) - CT.price(b.o));
          if (rows.length) return reply([P(`En ${store} encontré ${rows.length} oferta${rows.length > 1 ? "s" : ""} de «${ws.join(" ")}» (sin contar las que figuran sin stock). Las más baratas:`), UL(rows.slice(0, 6).map(r => `${r.g.name} — ${CT.ARS(CT.price(r.o))} (${stockTxt(r.o)})`)), P(A.freshness().text + " " + stale())], { basis: "cat", links: rows[0].o.url ? [{ label: "Ver en " + store, href: rows[0].o.url }] : [] });
        }
      }
      const gs = em ? em.gs : A.findProducts(qq, 8);
      if (!gs.length) return null;
      const what = em ? em.label : gs.length === 1 ? gs[0].name : "eso";
      const rows = gs.filter(g => !CT.isUsed(g)).flatMap(g => g.offers.filter(o => o.store === store && CT.price(o) && !o.anom).map(o => ({ g, o })))
        .sort((a, b) => stockRank(a.o) - stockRank(b.o) || CT.price(a.o) - CT.price(b.o));
      const elsewhere = gs.filter(g => !CT.isUsed(g)).flatMap(g => g.offers.filter(o => o.store !== store && CT.price(o) && !o.anom && o.stock !== false).map(o => ({ g, o }))).sort((a, b) => CT.price(a.o) - CT.price(b.o));
      const line = r => `${r.g.name} — ${CT.ARS(CT.price(r.o))} en ${r.o.store} (${stockTxt(r.o)})`;
      const blocks = rows.length
        ? [P(rows.some(r => r.o.stock === true) ? `Sí, ${store} tiene ${what} con stock:` : rows.every(r => r.o.stock === false) ? `${store} publica ${what}, pero figura sin stock:` : `${store} publica ${what} (sin confirmar el stock):`), UL(rows.slice(0, 5).map(line))]
        : [P(`No encontré ${what === "eso" ? "ese producto" : what} entre lo que publica ${store} en nuestros datos.`)];
      const cheaper = rows.length ? elsewhere.filter(r => CT.price(r.o) < CT.price(rows[0].o)) : elsewhere;
      if (cheaper.length) blocks.push(P(rows.length ? "Más barato en otra tienda:" : "Sí lo encontré en:"), UL(cheaper.slice(0, 2).map(line)));
      blocks.push(P(A.freshness().text + " " + stale()));
      return reply(blocks, { basis: "cat", links: rows.length && rows[0].o.url ? [{ label: "Ver en " + store, href: rows[0].o.url }] : [] });
    }

    function aboutPrice(q, ctx) {
      let gs = A.findProducts(q, 30);   // etapa 11 (revisión): con 8 fichas a veces quedaba afuera la oferta más barata
      { const cw = CATW.find(([, re]) => re.test(norm(q))); if (cw) { const f = gs.filter(g => g.category === cw[0]); if (f.length) gs = f; } }   // «notebook con rtx 4060»: solo notebooks
      // etapa 11 (revisión): «ram ddr4 16gb 3200»: se buscan TODAS las fichas de esa categoría con esos atributos, no solo las 30 más parecidas
      if (gs.length && !exactModel(q)) {
        const cnt = {}; gs.forEach(g => { cnt[g.category] = (cnt[g.category] || 0) + 1; });
        const cat = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0], nn = t => norm(t).replace(/(\d) (gb|tb|hz|mhz|w)\b/g, "$1$2");
        const at = (nn(q).match(/\b(\d+(gb|tb|mhz|hz|w)|ddr[45]|nvme|sata|\d{4})\b/g) || []);
        const inch = cat === "monitores" ? (nn(q).match(/\b(1[5-9]|2\d|3\d|4\d)\s?(pulgadas|pulg|"|''|″)/) || nn(q).match(/\bmonitor(?:es)?\s+(?:de\s+)?(1[5-9]|2\d|3\d|4\d)\b/) || [])[1] : null;
        if (inch) at.push("@" + inch);
        // etapa 11 (ronda 2): también la marca, el modelo y los atributos con palabras («kingston nv3», «80 plus gold», «wifi»)
        const GEN = /^(precio|precios|cuanto|cuanta|sale|salen|cuesta|cuestan|vale|valen|barat\w*|mas|menos|mejor|busco|quiero|necesito|hay|tienen?|stock|nuevo|nueva|algun\w*|un|una|unos|unas|el|la|los|las|de|del|para|con|sin|en|y|o|a|que|q|me|mi|placas?|video|memorias?|ram|discos?|solidos?|ssd|fuentes?|monitor\w*|mothers?|motherboards?|procesador\w*|micros?|notebooks?|gabinetes?|pulgadas|pulg|plus)$/;
        const words = nn(q).split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !GEN.test(w) && !at.includes(w) && !/^\d+(gb|tb|mhz|hz|w)?$/.test(w));
        if ((at.length || words.length) && cnt[cat] >= gs.length / 2) {   // «@27» = pulgadas
          const kind = has(q, /\bssd\b/) ? /ssd|solido|nvme|m\.?2\b/ : has(q, /externo/) ? /extern/ : null;
          const all = PR.filter(g => g.category === cat && (!kind || kind.test(nn(g.name))) && words.every(w => new RegExp("(^|[^a-z0-9])" + w + (/^[abhxz]\d{3}$/.test(w) ? "(m|e|i)?" : "") + "(?![a-z0-9])").test(nn(g.name))) && (!has(q, /\bssd\b/) || !/extern|rigido/.test(nn(g.name)))
            && at.every(t => t[0] === "@" ? new RegExp("(^|[^0-9.])" + t.slice(1) + "(\\s?(\"|''|″|”|pulgadas|pulg|p\\b|f\\d)|(?![0-9.]))").test(nn(g.name)) : new RegExp((/^\d/.test(t) ? "(^|[^0-9])" : "(^|[^a-z0-9])") + t + (/^\d{4}$/.test(t) ? "(mhz)?" : "") + "(?![a-z0-9])").test(nn(g.name))));   // «RTX4060» pegado también cuenta
          if (all.length) gs = all.slice(0, 400);
        }
      }
      if (!has(q, /notebook|laptop|sodimm|portatil/)) { const d = gs.filter(g => !(g.category === "memorias-ram" && /so-?\s?dimm|notebook|laptop|portatil/.test(norm(g.name)))); if (d.length) gs = d; }
      if (!gs.length && has(q, /\b(este|esta|ese|esa|estos|estas|seleccionad\w*|elegid\w*|vemos|veo)\b/)) gs = A.ctxGroups(ctx);
      if (!gs.length) return null;
      // etapa 11: si nombra un modelo concreto (RX 7600 XT), no se mezclan otros modelos parecidos (RX 7600)
      { const em = exactModel(q);
        if (em) {
          const other = gs.filter(g => em.hwN(g) && !em.same(g));
          if (em.gs.length) gs = em.gs;
          else if (other.length === gs.length) return reply([P(`No encontré la ${em.label} en las tiendas conectadas (ni con stock ni sin stock).`), P("Puede que ninguna tienda la tenga publicada hoy. Probá con un modelo parecido o mirá la categoría completa.")], { basis: "cat", links: [{ label: "Ver " + CT.catName(em.cat), href: "productos.html?cat=" + em.cat }] });
          else gs = gs.filter(g => !other.includes(g));
        } }
      // act. 54 (prueba a ciegas): antes mostraba tres fichas sin ordenar, a veces encabezadas por ofertas sin stock.
      // Ahora: todas las ofertas de las fichas que coinciden, de la más barata a la más cara, primero las que no figuran sin stock.
      const wantUsed = has(q, /usad|outlet|reacondicion|open ?box/);
      const shown = gs.filter(g => wantUsed || !CT.isUsed(g) || gs.every(x => CT.isUsed(x)));
      const rows = shown.flatMap(g => g.offers.filter(o => CT.price(o) && !o.anom).map(o => ({ g, o })))
        .sort((a, b) => (a.o.stock === false) - (b.o.stock === false) || CT.price(a.o) - CT.price(b.o));
      const seen = new Set(), top = rows.filter(r => { const k = r.g.id + "|" + r.o.store; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
      const lineOf = r => (shown.length > 1 ? r.g.name + " — " : "") + `${CT.ARS(CT.price(r.o))} en ${r.o.store} (${r.o.stock === true ? "con stock" : r.o.stock === false ? "sin stock" : "stock sin confirmar"})`;
      const pk = top.find(r => r.o.stock !== false);
      // act. 56 (revisión en vivo): «cuánto sale la rtx 4060» listaba solo ofertas sin stock como si nada y el botón
      // «tienda más barata» llevaba a una placa de outlet que no estaba en la lista. Ahora, si ninguna nueva figura con stock,
      // se dice primero, se muestra la de outlet/usada disponible (si hay) y la más barata que rinde igual o más hoy.
      if (!pk) {
        const head = shown.length > 1 ? `Encontré ${shown.length} productos que coinciden, pero hoy ninguno figura con stock en las tiendas conectadas.` : `${shown[0].name}: hoy no figura con stock en las tiendas conectadas.`;
        const blocks = [P(head + (top.length ? (top.length > 1 ? " Los últimos precios publicados (los más bajos):" : " Último precio publicado:") : ""))];
        if (top.length) blocks.push(UL(top.slice(0, 3).map(lineOf)));   // sin stock: con tres alcanza, el resto está en Productos
        const usedAlt = wantUsed ? null : gs.filter(g => CT.isUsed(g)).map(g => ({ g, o: cheapOffer(g) })).filter(x => x.o).sort((a, b) => CT.price(a.o) - CT.price(b.o))[0] || null;
        if (usedAlt) blocks.push(P(`Hay una de outlet o usada que figura disponible: ${usedAlt.g.name} — ${offTxt(usedAlt.o)}. Puede tener menos garantía.`));
        const em = exactModel(q), h = em && em.hg.k === "gpu" ? em.hg.h : null;
        const similar = h && h.p && C.inCat ? C.inCat("placas-de-video").filter(okPiece).map(g => ({ g, hw: C.hwGpu(g.name), o: cheapOffer(g) }))
          .filter(x => x.o && x.hw && x.hw.id !== h.id && x.hw.p && x.hw.p[0] >= h.p[0]).sort((a, b) => CT.price(a.o) - CT.price(b.o))[0] : null;
        if (similar) blocks.push(P(`Si la querés nueva, la más barata que hoy rinde igual o más es una ${similar.hw.name}: ${similar.g.name} — ${offTxt(similar.o)}.`));
        blocks.push(P(A.freshness().text + " " + stale()));
        const links = [similar && { label: "Ver la alternativa nueva", href: prodLink(similar.g).href }, usedAlt && { label: "Ver la de outlet", href: prodLink(usedAlt.g).href }].filter(Boolean);
        return reply(blocks, { basis: "cat", pick: similar && { cat: "placas-de-video", g: similar.g, p: CT.price(similar.o), store: similar.o.store }, links });
      }
      const blocks = [P(shown.length > 1 ? `Encontré ${shown.length} productos que coinciden. Las ofertas, de la más barata a la más cara:` : shown[0].name + ":"), UL(top.map(lineOf))];
      blocks.push(P(A.freshness().text + " " + stale()));
      if (shown.some(g => g.offers.length > 1)) blocks.push(P("El precio no incluye el envío: se calcula en cada tienda."));
      // act. 56: el botón lleva a la misma oferta que encabeza la lista (antes usaba la primera ficha, aunque no fuera la más barata)
      return reply(blocks, { basis: "cat", pick: { cat: pk.g.category, g: pk.g, p: CT.price(pk.o), store: pk.o.store }, links: pk.o.url ? [{ label: "Ver en la tienda más barata", href: pk.o.url }] : [prodLink(pk.g)] });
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
        return reply([P((st.budget ? `Anoto el presupuesto: ${CT.ARS(st.budget)}. ` : "") + "Para recomendarte bien necesito saber qué juegos querés correr, porque cambia mucho lo que necesitás:"), UL(["Livianos (Fortnite, Minecraft, GTA V): gaming casual.", "Competitivos (Valorant, CS2, LoL): muchos FPS.", "Exigentes (Cyberpunk, Hogwarts Legacy, juegos nuevos a gráficos altos): requieren más placa de video."]), P("¿Cuál se parece más a lo tuyo? Podés nombrar un juego.")], { basis: "app", follow: ["Valorant y Fortnite", "Cyberpunk en 1440p", "No sé"] });
      }
      if (!st.usos) return reply([P((st.budget ? `Anoto el presupuesto: ${CT.ARS(st.budget)}. ` : "") + "¿Para qué lo vas a usar principalmente? (por ejemplo: estudiar, programar, editar video, jugar a Valorant, diseñar…)")], { basis: "app", follow: ["Estudiar y oficina", "Editar video", "Jugar a Cyberpunk"] });
      if (!st.budget && !p.dunno) return reply([P("Tengo claro el uso. ¿Qué presupuesto aproximado tenés, en pesos? Si no lo sabés, decime «no sé» y te muestro opciones de distintos precios.")], { basis: "app", follow: ["1.500.000", "3 millones", "No sé"] });
      const a = { usos: st.usos, tipo: st.tipo || null, budget: st.budget || null, res: st.res || (st.usos.some(u => /gaming/.test(u)) ? "1080" : null), portable: st.portable || null, enfoque: null };
      if (!C.recommend) return reply([P("Abrí «Encontrá tu equipo» para ver las opciones.")], { links: [{ label: "Encontrá tu equipo", href: "encontra.html" }] });
      const R = C.recommend(a); A.state.rec = null;
      // act. 55 (jueces 1 y 2): cada equipo sugerido lleva su enlace (la PC armada a su ficha; el armado por piezas al
      // recomendador con las mismas respuestas), y el enlace general abre el recomendador ya respondido
      const USO_ES = { oficina: "oficina", estudio: "estudiar", programacion: "programar", multitarea: "multitarea", diseno: "diseño", video: "editar video", render3d: "3D", streaming: "streaming", gaming_comp: "juegos competitivos", gaming_pesado: "juegos exigentes", gaming_casual: "juegos livianos" };
      const enc = (x = a) => "encontra.html?" + ["uso=" + x.usos.join(","), x.res ? "res=" + x.res : "", x.budget ? "b=" + x.budget : "", x.tipo && ["pc", "armada", "componentes", "notebook"].includes(x.tipo) ? "tipo=" + x.tipo : "", "ver=1"].filter(Boolean).join("&");
      const isProd = c => c && c.g && c.kind !== "build" && PR.some(g => g.id === c.g.id);
      const desc = c => c.kind === "build" ? `PC por piezas: ${c.c ? c.c.name : "procesador"}${c.g ? " + " + c.g.name : " (gráficos integrados)"}` : c.g ? c.g.name : "PC por componentes";
      const linkOf = (c, x) => isProd(c) ? prodLink(c.g) : { label: "Ver el armado por piezas", href: enc(x) };
      const out = [], links = [];
      R.sections.forEach(s => (s.picks || []).slice(0, 2).forEach(pk => { out.push(`${pk.label}: ${desc(pk.c)} — ${CT.ARS(pk.c.total)}${pk.c.o ? " en " + pk.c.o.store : ""}`); if (isProd(pk.c)) links.push(prodLink(pk.c.g)); }));
      if (!out.length) {   // act. 51: sin la frase repetida y con un camino para seguir
        A.state.rec = Object.assign({}, st); delete A.state.rec.budget;   // sigue el mismo pedido si responde con otro presupuesto
        A.state.lastRec = { ids: [], budget: a.budget || null, tipo: a.tipo || null, usos: a.usos, res: st.res || null };   // act. 55: «¿y con 1.500.000?»
        const I = R.insufficient || {}, min = I.minTotal, why = I.reason || "";
        const head = min && a.budget ? `Con ${CT.ARS(a.budget)} no encontré un equipo con stock que cumpla lo que necesitás.` + (I.over ? "" : ` La opción más económica que lo cumple cuesta unos ${CT.ARS(min)}.`)
          : R.insufficient ? `No encontré opciones que cumplan lo que necesitás${/presupuesto/.test(why) ? " con ese presupuesto" : ": " + why}.` + (min ? ` La más económica que cumple cuesta unos ${CT.ARS(min)}.` : "") : "No encontré opciones con stock que cumplan eso en el catálogo.";
        /* act. 55 (jueces 1 y 2): la misma salida que el recomendador. Primero la opción más barata que cumple, diciendo cuánto
           se pasa del presupuesto; después una alternativa que SÍ entra (juegos casuales o gráficos integrados con 16 GB),
           cada una con su enlace. Antes se sugería un Ryzen 5 3400G con 8 GB, sin enlace, incluso para Warzone. */
        const bl = [P(head)], ls = [];
        if (I.over && a.budget) { bl.push(P(`La más barata que cumple: ${desc(I.over.c)} — ${CT.ARS(I.over.c.total)}${I.over.c.o ? " en " + I.over.c.o.store : ""} (te pasás ${CT.ARS(I.over.c.total - a.budget)}).`)); ls.push(linkOf(I.over.c, Object.assign({}, a, { budget: null }))); }
        (I.alt || []).slice(0, 1).forEach(x => {
          const pesado = (a.usos || []).includes("gaming_pesado");
          bl.push(P(`Dentro de tu presupuesto: ${desc(x.c)} — ${CT.ARS(x.c.total)}${x.c.o ? " en " + x.c.o.store : ""}. ` + (x.kind === "igpu"
            ? "Tiene gráficos integrados: alcanza para juegos livianos (Fortnite, Valorant, LoL, Minecraft, Roblox) en calidad baja o media, y la placa de video se puede sumar más adelante." + (pesado ? " Ojo: Warzone, Cyberpunk y otros juegos exigentes NO andan bien sin placa de video." : "")
            : "Rinde menos de lo que pediste: es para jugar en calidad media o baja.")));
          ls.push(linkOf(x.c, x.a));
        });
        const res = a.res && a.res !== "1080" ? " o bajar la resolución a 1080p" : "";
        bl.push(P(`Podés subir el presupuesto${res}, o ver todas las opciones en el recomendador.`));
        return reply(bl, { basis: "cat", links: [{ label: "Encontrá tu equipo", href: enc() }].concat(ls),
          follow: min ? [`Mi presupuesto es ${CT.ARS(Math.ceil(min / 50000) * 50000)}`, "Quiero una notebook para estudiar"] : undefined });
      }
      A.state.lastRec = { ids: [].concat(...R.sections.map(s => (s.picks || []).slice(0, 2).map(pk => pk.c.g && pk.c.g.id))).filter(Boolean).slice(0, 4), budget: a.budget || null, tipo: a.tipo || null, usos: a.usos, res: st.res || null };   // act. 54: «y en cuotas?», «de esas dos…»
      return reply([P((a.budget ? `Con ${CT.ARS(a.budget)}` + (a.usos && a.usos.length ? ` para ${a.usos.map(u => USO_ES[u] || u).join(" y ")}` : "") + ", según el catálogo actual estas serían buenas opciones:" : "Según el catálogo actual, estas serían buenas opciones para lo que me contaste:")), UL(out.slice(0, 4)), P("Para ver el detalle (qué hace bien, limitaciones, datos pendientes) y ajustar prioridades, usá el cuestionario completo. " + stale())], { basis: "cat", links: [{ label: "Ver recomendaciones completas", href: enc() }].concat(links.slice(0, 3)) });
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
    const CAT_WORDS = [["placas-de-video", /placas? de video|grafica|\bgpu\b|\brtx\b|\bgtx\b|\brtx ?\d{3,4}|\bgtx ?\d{3,4}|\brx ?\d{3,4}|\barc ?[ab]\d{3}/], ["procesadores", /procesador|\bcpu\b|\bmicro\b|ryzen|core i\d|core ultra/],
      ["motherboards", /mother|placa madre|motherboard/], ["memorias-ram", /memorias?( ram)?\b|\bram\b/], ["almacenamiento", /\bssd\b|disco|nvme|almacenamiento|pendrive/],
      ["fuentes", /\bfuentes?\b/], ["gabinetes", /gabinete/], ["monitores", /monitor/], ["notebooks", /notebook|laptop/], ["mouses", /\bmouse/], ["teclados", /teclado/],
      ["auriculares", /auricular/], ["refrigeracion", /cooler|refrigeracion|disipador|water ?cooling/], ["pcs-armadas", /pc armada|pcs armadas|computadora armada/]];
    A.catOf = q => { const m = CAT_WORDS.find(([, re]) => re.test(q)); return m ? m[0] : null; };
    const priceOf = g => { const o = C.bestOffer(g); return o ? CT.price(o) : null; };
    // act. 52 (evaluación): para «más barato» y «comparar» se usa la oferta MÁS BARATA que no figure sin stock (ni anómala
    // ni de una tienda con datos viejos), aunque el stock no esté confirmado; se avisa cuando no lo está.
    const cheapOffer = g => g.offers.filter(o => CT.price(o) && o.stock !== false && !o.anom && !C.staleStore(o.store)).sort((a, b) => CT.price(a) - CT.price(b))[0] || null;
    const cheapConfirmed = g => g.offers.filter(o => CT.price(o) && o.stock === true && !o.anom && !C.staleStore(o.store)).sort((a, b) => CT.price(a) - CT.price(b))[0] || null;
    const offTxt = o => `${CT.ARS(CT.price(o))} en ${o.store}${o.stock === true ? "" : " (stock sin confirmar)"}`;
    const cmpLink = gs => gs.length > 1 && gs.every(g => g.category === gs[0].category) ? { label: "Compararlos en detalle", href: "comparar.html#cat=" + encodeURIComponent(gs[0].category) + "&ids=" + gs.map(g => encodeURIComponent(g.id)).join(",") } : null;
    const prodLink = g => ({ label: "Ver " + g.name.slice(0, 32) + (g.name.length > 32 ? "…" : ""), href: fURL(g.id) });   // mejoras 27/12 · 8: página fija

    // act. 54 (juez 1): «la placa más barata» es una GT 210: se agrega la más barata que sirve para jugar (al nivel de una GTX 1650 o más)
    function gameNote(cat, hwq, list, used, max) {
      if (cat !== "placas-de-video" || hwq) return [];
      const ref = (HW.gpus || []).find(g => g.id === "gtx-1650"), min = ref && ref.p && ref.p[0];
      if (!min || list.some(x => ((C.hwGpu(x.g.name) || {}).p || [0])[0] >= min)) return [];
      const ok = C.inCat(cat).filter(g => okPiece(g) && (used || !CT.isUsed(g))).map(g => ({ g, h: C.hwGpu(g.name), o: cheapOffer(g) }))
        .filter(x => x.h && x.h.p && x.h.p[0] >= min && x.o && (!max || CT.price(x.o) <= max)).sort((a, b) => CT.price(a.o) - CT.price(b.o))[0];
      return ok ? [P(`Ojo: esas sirven para dar imagen, no para jugar. Para jugar, la más barata que rinde al menos como una GTX 1650 es la ${ok.g.name} — ${offTxt(ok.o)}.`)] : [];
    }

    function cheapest(q, raw, soft) {
      const guess = hwGuess(raw);
      const cat = has(q, /\bnotebooks?\b|\blaptops?\b/) ? "notebooks" : A.catOf(q) || (guess ? (guess.k === "gpu" ? "placas-de-video" : "procesadores") : null); if (!cat) return null;
      // act. 54: marca pedida («nvidia», «radeon», «intel», «amd»)
      const brand = cat === "placas-de-video" ? (has(q, /nvidia|geforce/) ? /geforce|\brtx\b|\bgtx\b|nvidia|quadro|\bgt \d/ : has(q, /radeon|\bamd\b/) ? /radeon|\brx ?\d/ : has(q, /\bintel\b|\barc\b/) ? /\barc\b|intel/ : null)
        : cat === "procesadores" ? (has(q, /\bintel\b/) ? /intel|\bcore\b|\bi[3579]\b|celeron|pentium/ : has(q, /\bamd\b/) ? /\bamd\b|ryzen|athlon/ : null) : null;
      const mm = q.match(/\b(?:hasta|menos de|maximo|max|no mas de|tope( de)?)\s*\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(millones|millon|mill|mil|k)?\b/);
      let max = null;
      if (mm) { const t = mm[2]; max = /^\d{1,3}([.,]\d{3})+$/.test(t) ? parseFloat(t.replace(/[.,]/g, "")) : parseFloat(t.replace(",", "."));
        max *= /^(millon|millones|mill)$/.test(mm[3] || "") ? 1e6 : /^(mil|k)$/.test(mm[3] || "") ? 1e3 : 1; max = Math.round(max) || null; }
      const used = has(q, /outlet|usad|reacondicion/);
      const extra = norm(raw).split(/[^a-z0-9.]+/).filter(t => /\d/.test(t) && /[a-z]/.test(t) && !/^\d+(mil|k)$/.test(t));   // «165hz», «16gb», «b650»
      // act. 51 (jueces): «RTX 5060 más barata» devolvía una GT 210 porque «5060» (solo números) no filtraba. Si la pregunta
      // nombra un modelo de placa o procesador que conocemos, se filtra por ese modelo exacto; si no, por los números sueltos.
      // act. 52: «RTX 3050» sin decir los GB incluye la de 6 GB y la de 8 GB (mismo modelo base)
      const fam = h => h && h.name ? h.name.replace(/\s+\d+\s?GB$/i, "") : null, saysGb = /\d+\s?gb\b/.test(norm(raw));
      const hwOf = cat === "placas-de-video" ? n => (saysGb ? C.hwGpuX(n) || C.hwGpu(n) : C.hwGpu(n) || C.hwGpuX(n)) : cat === "procesadores" ? n => C.hwCpu(n) : null;
      const hwq = hwOf ? (hwOf(raw) || (guess && (guess.k === "gpu") === (cat === "placas-de-video") ? guess.h : null)) : null;
      if (hwq) for (let i = extra.length - 1; i >= 0; i--) if (!/(hz|tb|w)$/.test(extra[i])) extra.splice(i, 1);   // «rx6600» y «8gb» ya los cubre el modelo («OC 8G» también es 8 GB)
      const nums = hwq ? [] : norm(raw).replace(mm ? mm[0] : "\u0000", " ").split(/[^a-z0-9]+/).filter(t => /^\d{3,5}$/.test(t));
      const ssd = cat === "almacenamiento" && has(q, /\bssd\b|solido|nvme|m\.?2\b/) && !has(q, /extern/);   // «ssd 1tb»: sin discos externos ni rígidos
      const nvme = ssd && has(q, /nvme|m\.?2\b/);   // act. 52: «nvme» excluye los SATA de 2,5"
      const inch = cat === "monitores" ? (q.match(/\b(1[5-9]|[2-4]\d)(?:[.,]\d)?\s*(?:pulgadas|pulg|"|''|in\b)?/) || [])[1] : null;
      const typeOk = g => { const n = norm(g.name);
        if (ssd && !(/\bssd\b|solido|nvme|\bm\.?2\b/.test(n) && !/extern|portatil|\bhdd\b|rigido/.test(n))) return false;
        if (nvme && (!/nvme|\bm\.?2\b|pcie/.test(n) || /\bsata\b|2[.,]5/.test(n))) return false;
        if (cat === "memorias-ram" && !has(q, /notebook|laptop|sodimm|so-dimm/) && /sodimm|so-dimm|notebook|laptop/.test(n)) return false;
        if (cat === "gabinetes" && !/^(gabinete|gab)\b/.test(n)) return false;   // act. 54: «gabinete con vidrio» traía ventiladores
        if (cat === "gabinetes" && has(q, /vidrio/) && !/vidrio|templado|tempered|\btg\b|glass/.test(n)) return false;
        if (cat === "refrigeracion" && /\bpad|pasta|termic|thermal|grasa/.test(n) && !has(q, /pad|pasta|termic/)) return false;
        if (cat === "refrigeracion" && has(q, /torre|tower|por aire/) && (/water|liquid|aio|\bfan\b|ventilador|box|original|wraith|stealth|laminar|\bstock\b|performance/.test(n) || !/cooler|disipador/.test(n))) return false;
        if (cat === "refrigeracion" && has(q, /\bam5\b|\bam4\b/) && /\b(lga ?1700|1700)\b/.test(n) && !/am[45]/.test(n)) return false;   // de PC, salvo que pida de notebook
        if (inch && !new RegExp("(^|[^0-9.,])" + inch + "([.,]\\d)?\\s*(\"|''|pulgadas|pulg|\\b)").test(n)) return false;
        return true; };
      const cpuTok = cat === "procesadores" ? (norm(raw).match(/\b(\d{3,5}(?:x3d|xt|kf|ks|k|f|g|gt|ge|x|t|e|h)?)\b/g) || []).pop() : null;
      const cpuSuf = g => !cpuTok || new RegExp("\\b" + cpuTok + "(?![a-z0-9])").test(norm(g.name).replace(/\b(simil|similar a|equivalente a) \S+/g, ""));
      const modelOk = g => typeOk(g) && cpuSuf(g) && (!brand || brand.test(norm(g.name))) && (hwq && cat !== "notebooks" ? (h => !!h && (h.id === hwq.id || (!saysGb && fam(h) === fam(hwq))))(hwOf(g.name)) : nums.every(t => new RegExp("(^|[^0-9])" + t + "([^0-9]|$)").test(norm(g.name))));
      const ACC = /grasa|pasta termica|contact frame|soporte|maletin|mochila|funda|protector|^cable|\bcable (de|para|usb|hdmi|sata|alargue|extensor|adaptador)|adaptador|cargador|bolso|base (refrigerante|para)|limpieza|bracket|sticker|repuesto|bateria para|teclado para|pantalla para/;
      let list = PR.filter(g => g.category === cat && (used || !CT.isUsed(g)) && !ACC.test(norm(g.name)) && (cat !== "notebooks" || (() => { const sp = CT.parse(g.name, "notebooks"); return sp.cpu && sp.ram; })()) && extra.every(t => new RegExp("(^|[^a-z0-9])" + (/^ddr4$/.test(t) ? "(ddr4|d4)" : /^ddr5$/.test(t) ? "(ddr5|d5)" : t.replace(/\./g, "\\.")) + (/^[abhxz]\d{3}$/.test(t) ? "(m|e|i)?(?![a-z0-9])" : "(?![a-z0-9])")).test(norm(g.name).replace(/(\d) (gb|tb|hz|w)\b/g, "$1$2"))) && modelOk(g))
        // etapa 11 (revisión): por producto, la oferta más barata y también la más barata CON stock confirmado, para no esconderla
        .flatMap(g => { const a = cheapOffer(g), b = cheapConfirmed(g); return [a, b && b !== a ? b : null].filter(Boolean).map(o => ({ g, o })); })
        .filter(x => !max || CT.price(x.o) <= max)
        .sort((a, b) => CT.price(a.o) - CT.price(b.o));
      { const fc = list.find(x => x.o.stock === true); list.splice(5); if (fc && !list.includes(fc)) list[list.length - 1] = fc; }
      const what = (hwq ? CT.catName(cat).toLowerCase() + " " + (saysGb ? hwq.name : fam(hwq)) : CT.catName(cat).toLowerCase() + (nums.length ? " " + nums.join(" ") : "")) + (inch ? ` de ${inch}"` : "") + (nvme ? " NVMe" : "") + (extra.length ? " con " + extra.join(", ") : "") + (cat === "memorias-ram" && !has(q, /notebook|laptop|sodimm/) ? " (de PC)" : "") + (max ? " hasta " + CT.ARS(max) : "");
      if (!list.length && soft) return null;   // «precio de la RTX 5090 Astral»: si no hay con stock, se muestra la ficha con su estado
      if (!list.length) return reply([P(`No encontré ${what} con stock en el catálogo.`), P(max ? "Probá subir el tope o sacar algún filtro." : "Probá con menos filtros.")], { basis: "cat", links: [{ label: "Ver " + CT.catName(cat), href: "productos.html?cat=" + cat }] });
      return reply([P(`Lo más barato en ${what}${used ? ", nuevo o usado (lo pediste)" : ", nuevo"}, sin contar las ofertas que figuran sin stock:`),
        UL(list.map(x => `${x.g.name} — ${offTxt(x.o)}`))].concat(gameNote(cat, hwq, list, used, max)).concat([
        P("«Más barato» no es lo mismo que «mejor»: si me contás para qué lo querés, te digo cuál conviene. " + A.freshness().text + " " + stale())]),
        { basis: "cat", pick: { cat, g: list[0].g, p: CT.price(list[0].o), store: list[0].o.store }, links: [prodLink(list[0].g), { label: "Ver todo en " + CT.catName(cat), href: "productos.html?cat=" + cat }] });
    }

    function pickProducts(q, raw, ctx, n) {
      let gs = A.findProducts(raw, n);
      if (!gs.length) gs = A.ctxGroups(ctx).slice(0, n);
      return gs;
    }

    function installments(q, raw, ctx, given) {
      const gu = q.split(" ").length <= 14 && !has(q, /\+|\bcombo\b|\bkit\b|\bpc\b|notebook|\bmother\b/) ? hwGuess(raw) : null;   // act. 54: «¿en cuántas cuotas puedo pagar un Ryzen 7 9800X3D?» → las dos fichas más baratas de ese modelo
      const byModel = gu ? C.inCat(gu.k === "gpu" ? "placas-de-video" : "procesadores").filter(g => okPiece(g) && ((gu.k === "gpu" ? C.hwGpu(g.name) || C.hwGpuX(g.name) : C.hwCpu(g.name)) || {}).id === gu.h.id && g.offers.some(o => o.cuotas && o.stock !== false))
        .sort((a, b) => (CT.price(cheapOffer(a) || {}) || 9e15) - (CT.price(cheapOffer(b) || {}) || 9e15)).slice(0, 2) : [];
      const anyModel = gu && !byModel.length ? C.inCat(gu.k === "gpu" ? "placas-de-video" : "procesadores").filter(g => okPiece(g) && ((gu.k === "gpu" ? C.hwGpu(g.name) || C.hwGpuX(g.name) : C.hwCpu(g.name)) || {}).id === gu.h.id && cheapOffer(g))
        .sort((a, b) => CT.price(cheapOffer(a)) - CT.price(cheapOffer(b))).slice(0, 2) : [];
      const gs = given && given.length ? given.slice(0, 3) : byModel.length ? byModel : anyModel.length ? anyModel : pickProducts(q, raw, ctx, 2);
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

    // act. 52 (evaluación): «la 5070», «4060 o 7600», «el 7600 va en una B550»: modelos sin la marca delante
    const CPU_PRE = ["ryzen 5 ", "ryzen 7 ", "ryzen 9 ", "ryzen 3 ", "core i5 ", "core i7 ", "core i3 ", "core i9 ", "core ultra 5 ", "core ultra 7 ", "core ultra 9 "];
    function hwGuess(t, prefer) {
      const n = norm(t), g0 = C.hwGpu(t) || C.hwGpuX(t) || (/\d\s?gb/.test(n) ? null : C.hwGpu(t + " 8gb") || C.hwGpu(t + " 16gb")), c0 = C.hwCpu(t);
      if (g0 || c0) return g0 && !(c0 && prefer === "cpu") ? { k: "gpu", h: g0 } : { k: "cpu", h: c0 };
      const m = n.match(/\b(\d{4,5})\s?(ti super|ti|super|xtx|xt|gre|x3d|kf|ks|k|f|gt|g|x)?\b(?:\s?(\d{1,2}) ?gb)?/);
      if (!m) return null;
      const s = m[1] + (m[2] ? " " + m[2] : "") + (m[3] ? " " + m[3] + "gb" : "");
      const gs = ["rtx ", "rx ", "gtx ", "arc "].map(p => C.hwGpu(p + s) || C.hwGpuX(p + s) || (m[3] ? null : C.hwGpu(p + s + " 8gb") || C.hwGpu(p + s + " 16gb"))).find(Boolean);
      const cs = CPU_PRE.map(p => C.hwCpu(p + m[1] + (m[2] || ""))).find(Boolean);
      if (cs && (/ryzen|\bcore\b|\bi[3579]\b|procesador|\bmicro\b|\bcpu\b/.test(n) || CHIPSET.some(([re]) => re.test(n)) || prefer === "cpu" || !gs)) return { k: "cpu", h: cs };
      return gs ? { k: "gpu", h: gs, amb: cs || null } : null;
    }

    // act. 52: cuál rinde más, con el dato del fabricante o de pruebas publicadas (hardware.json), nunca inventado
    function perfLine(a, b) {
      const ga = C.hwGpu(a.name) || C.hwGpuX(a.name), gb = C.hwGpu(b.name) || C.hwGpuX(b.name);
      if (a.category === "placas-de-video" && ga && gb && ga.id !== gb.id && !(ga.p && gb.p))
        return [`Rendimiento: no tenemos un dato de rendimiento comparable de la ${(ga.p ? gb : ga).name}, así que no te digo cuál rinde más.`, `Memoria de video: ${ga.name} ${ga.vram} GB · ${gb.name} ${gb.vram} GB.`];
      if (a.category === "placas-de-video" && ga && gb && ga.id !== gb.id && ga.p && gb.p) {
        const R = ["1080p", "1440p", "4K"], out = [];
        const k = [0, 1, 2].filter(i => ga.p[i] && gb.p[i]);
        if (!k.length) return null;
        const d = i => ga.p[i] >= gb.p[i] ? ga.p[i] / gb.p[i] - 1 : -(gb.p[i] / ga.p[i] - 1), top = d(k[0]) >= 0 ? ga : gb, low = top === ga ? gb : ga;
        // etapa 11 (revisión): cada resolución con su ganador; antes el % de 4K se atribuía al ganador de 1080p aunque ganara la otra
        const win = i => d(i) >= 0 ? ga : gb, same = k.every(i => Math.abs(d(i)) < 0.03 || win(i) === top);
        const pct = k.map(i => Math.abs(d(i)) < 0.03 ? `parejas en ${R[i]}` : same ? `${Math.round(Math.abs(d(i)) * 100)} % en ${R[i]}` : `la ${win(i).name} rinde ${Math.round(Math.abs(d(i)) * 100)} % más en ${R[i]}`);
        out.push(k.every(i => Math.abs(d(i)) < 0.03) ? `Rendimiento: la ${ga.name} y la ${gb.name} rinden prácticamente lo mismo (diferencia menor al 3 %).`
          : same ? `Rendimiento: la ${top.name} rinde más que la ${low.name}: ${pct.join(", ")} (promedio de FPS en juegos, según la tabla de rendimiento de Tom's Hardware).`
          : `Rendimiento: depende de la resolución: ${pct.join("; ")} (promedio de FPS en juegos, según la tabla de rendimiento de Tom's Hardware).`);
        out.push(`Memoria de video: ${ga.name.replace(/ \d+GB$/, "")} ${ga.vram} GB · ${gb.name.replace(/ \d+GB$/, "")} ${gb.vram} GB. Consumo: ${ga.tgp} W y ${gb.tgp} W (fuente recomendada: ${ga.psu} W y ${gb.psu} W).`);
        return out;
      }
      const ca = C.hwCpu(a.name), cb = C.hwCpu(b.name);
      if (a.category === "procesadores" && ca && cb && ca.id !== cb.id && ca.s && cb.s) {
        const d = ca.s / cb.s - 1, top = d >= 0 ? ca : cb, low = top === ca ? cb : ca, sp = c => c.spec || {};
        return [Math.abs(d) < 0.03 ? `Rendimiento: el ${ca.name} y el ${cb.name} rinden prácticamente lo mismo (diferencia menor al 3 %).`
          : `Rendimiento: el ${top.name} rinde más que el ${low.name}: ~${Math.round(Math.abs(d) * 100)} % en juegos, según la tabla de rendimiento de Tom's Hardware (en algunos modelos el valor es una estimación nuestra).`,
          `${ca.name}: ${sp(ca).cores || "?"} núcleos / ${sp(ca).threads || "?"} hilos, ${ca.socket}, ${ca.mem}, ${ca.tdp} W · ${cb.name}: ${sp(cb).cores || "?"} núcleos / ${sp(cb).threads || "?"} hilos, ${cb.socket}, ${cb.mem}, ${cb.tdp} W.` + (ca.socket !== cb.socket ? " Ojo: usan placas madre distintas." : "")];
      }
      return null;
    }

    function versus(raw) {
      let parts = norm(raw).replace(/[¿?¡!]/g, " ").replace(/([a-z0-9])\s*,?\s+(cual|que)\s+(es|seria)?\s*(mejor|conviene|me conviene|rinde mas|elijo)\b.*$/, "$1").replace(/^(compar\w*|diferencias? entre|que (me )?conviene( mas)?|cual es mejor|que es mejor)[,:\s]*(el |la |entre )?/, "").trim().split(/\s+(?:vs\.?|versus|contra|o el|o la|o|con el|con la|y el|y la|y)\s+/);
      parts = parts.map(t => t.replace(/^[,.;:\s]+|[,.;:\s]+$/g, "").replace(/^(el|la|un|una)\s+/, "").trim()).filter(Boolean);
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
        let hg = C.hwGpu(t) || (/\d\s*gb/.test(norm(t)) ? null : C.hwGpu(t + " 8gb") || C.hwGpu(t + " 16gb")), hc = hg ? null : C.hwCpu(t);
        if (!hg && !hc) { const gu = hwGuess(t, prefer); if (gu) { if (gu.k === "gpu") hg = gu.h; else hc = gu.h; } }
        const cat = hg ? "placas-de-video" : hc ? "procesadores" : null; if (!cat) return null;
        const id = (hg || hc).id, f = hg ? x => C.hwGpu(x.name) || C.hwGpuX(x.name) : x => C.hwCpu(x.name);
        const famN = h => h && h.name ? h.name.replace(/\s+\d+\s?GB$/i, "") : null, anyGb = hg && !/\d\s*gb/.test(norm(t));
        const tok = hc ? (norm(t).match(/\b(\d{3,5}(?:x3d|xt|kf|ks|k|f|g|gt|ge|x|t|e|h)?)\b/g) || []).pop() : null;   // act. 53: 265K ≠ 265KF
        const all = C.inCat(cat).filter(g => { const h = f(g); return h && (h.id === id || (anyGb && famN(h) === famN(hg))) && (!tok || new RegExp("\\b" + tok + "(?![a-z0-9])").test(norm(g.name))); }), px = g => { const o = cheapOffer(g); return o ? CT.price(o) : 9e15; };
        const pref = [all.filter(g => okPiece(g) && cheapOffer(g)), all.filter(okPiece), all].find(l => l.length) || [];   // con stock, sin stock, usado
        return pref.sort((x, y) => px(x) - px(y))[0] || null; };
      const k0 = hwGuess(parts[0]), k1 = hwGuess(parts[1]);   // «4060 o 7600»: si uno es seguro placa de video, el otro también
      let prefer = k0 && !k0.amb ? k0.k : k1 && !k1.amb ? k1.k : null;
      let a = byChip(parts[0]) || pick(parts[0]), b = a ? (byChip(parts[1]) || pick(parts[1], a.category)) : null;
      if (a && b && a.category !== b.category) { const a2 = pick(parts[0], b.category); if (a2 && a2.category === b.category) a = a2; }
      if (!a || !b || a.id === b.id) return null;
      const lines = [a, b].map(g => { const o = cheapOffer(g); return `${g.name}: ${o ? offTxt(o) : "sin stock nuevo en las tiendas conectadas"}`; });
      const oa = cheapOffer(a), ob = cheapOffer(b), pa = oa && CT.price(oa), pb = ob && CT.price(ob);
      const perf = perfLine(a, b); if (perf) lines.push(...perf);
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
      // revisión 16/12 (juez): «600 mil placa para jugar» = placa de video, aunque no diga «de video»
      const bareGpu = /\bplacas?\b(?! (madre|de red|de sonido|base|wi-?fi|de captura))/.test(q) && /\b(jug\w*|gam\w*|juegos?|fps|1080p?|1440p?|4k)\b/.test(q);
      const cat = A.catOf(q) || (bareGpu ? "placas-de-video" : null); if (!PIECE.includes(cat) || wholePc(q)) return null;
      const budget = parseBudget(raw); if (!budget) return null;
      const res = resOf(q), RN = ["1080p", "1440p", "4K"][res];
      let list = C.inCat(cat).filter(okPiece).map(g => ({ g, o: C.bestOffer(g) })).filter(x => x.o && CT.price(x.o) <= budget);
      if (!list.length) return reply([P(`No encontré ${CT.catName(cat).toLowerCase()} con stock por ${CT.ARS(budget)} o menos.`)], { basis: "cat", links: [{ label: "Ver " + CT.catName(cat), href: "productos.html?cat=" + cat }] });
      let lines, intro, foot;
      if (cat === "placas-de-video") {
        list = list.map(x => Object.assign(x, { hw: C.hwGpu(x.g.name) })).filter(x => x.hw && x.hw.p);
        const best = new Map();   // la más barata de cada modelo de GPU
        list.forEach(x => { const b = best.get(x.hw.id); if (!b || CT.price(x.o) < CT.price(b.o)) best.set(x.hw.id, x); });
        // act. 55 (juez 2): en 1440p o 4K, las de 8 GB de VRAM pierden puesto (en juegos nuevos se quedan cortas de memoria)
        const eff = x => x.hw.p[res] * (res >= 1 && x.hw.vram && x.hw.vram <= 8 ? 0.85 : 1);
        const top = [...best.values()].sort((a, b) => eff(b) - eff(a) || CT.price(a.o) - CT.price(b.o)).slice(0, 5);
        if (!top.length) return null;
        const ref = top[0].hw.p[res];
        intro = `Las placas de video más rápidas en ${RN} que entran en ${CT.ARS(budget)}, con stock (la más barata de cada modelo)${res >= 1 ? "; a esta resolución, las de 8 GB de memoria de video pierden puesto" : ""}:`;
        lines = top.map(x => `${x.hw.name} (${x.hw.vram} GB) — ${CT.ARS(CT.price(x.o))} en ${x.o.store}${x.hw === top[0].hw ? " · la primera opción" : ` · ~${Math.round(x.hw.p[res] / ref * 100)}% del rendimiento de la primera`}${res >= 1 && x.hw.vram <= 8 ? " · 8 GB: puede quedar corta en juegos nuevos" : ""} · fuente recomendada ${x.hw.psu} W`);
        foot = "El rendimiento relativo sale de pruebas publicadas (no de las tiendas) y es un promedio de juegos: confirmá el modelo exacto en la tienda.";
        const big = res >= 1 && top[0].hw.vram <= 8 && [...best.values()].filter(x => x.hw.vram > 8).sort((a, b) => b.hw.p[res] - a.hw.p[res])[0];
        if (big) foot = `Si preferís más memoria de video (rinde menos en promedio, pero aguanta mejor los juegos nuevos en ${RN}), la mejor con más de 8 GB que entra es la ${big.hw.name} (${big.hw.vram} GB) a ${CT.ARS(CT.price(big.o))}. ` + foot;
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
    // etapa 11 (revisión): «¿cuánto me sale todo junto?» suma lo más barato que se mostró de cada tipo de pieza en la charla
    function totalCost(q) {
      if (!has(q, /todo junto|en total|\btotal\b|cuanto (me )?(sale|cuesta|queda|saldria|costaria) (todo|el equipo|la pc|el combo)|sumame|sumado/)) return null;
      const P0 = A.state.picks || {}, ks = ["procesadores", "motherboards", "memorias-ram", "placas-de-video", "almacenamiento", "fuentes", "gabinetes", "refrigeracion", "monitores"].filter(k => P0[k]);
      if (!ks.length) return reply([P("Todavía no elegimos piezas en esta charla. Pedime precios de cada una (por ejemplo «precio del Ryzen 5 7600», «qué mother le va») y después te sumo el total."), P("Si querés una PC completa con todo sumado, contame el uso y el presupuesto, o usá «Armado de PC».")], { basis: "app", links: [{ label: "Armado de PC", href: "armado.html" }] });
      const tot = ks.reduce((a, k) => a + P0[k].p, 0);
      const miss = ["procesadores", "motherboards", "memorias-ram"].filter(k => !P0[k]).map(k => CT.catName(k).toLowerCase());
      return reply([P(`Sumando lo más barato que vimos de cada pieza: ${CT.ARS(tot)}.`), UL(ks.map(k => `${CT.catName(k)}: ${P0[k].g.name} — ${CT.ARS(P0[k].p)} en ${P0[k].store}`)),
        P((miss.length ? `Falta sumar: ${miss.join(", ")}${P0["placas-de-video"] ? "" : ", y placa de video si vas a jugar juegos exigentes"}, además de fuente, gabinete y almacenamiento. ` : "No incluye fuente, gabinete ni almacenamiento si no los vimos. ") + "Son tiendas distintas: el envío se paga en cada una. " + stale())], { basis: "cat", links: [{ label: "Armar la PC completa", href: "armado.html" }] });
    }

    // etapa 11 (revisión): «¿y la fuente cuál?» sin placa de video definida. Antes listaba la fuente más barata (o una de 1600 W).
    function psuGeneric(q) {
      const L = A.state.lastRec, gid = L && L.ids && L.ids.map(id => PR.find(g => g.id === id)).find(g => g && g.category === "placas-de-video");
      const hw = gid && (C.hwGpu(gid.name) || C.hwGpuX(gid.name));
      if (hw && hw.psu) return psuForGpu("que fuente para " + norm(hw.name), hw.name);
      return reply([P("La fuente depende sobre todo de la placa de video. Como guía:"), UL(["Sin placa de video o con una de entrada (RTX 3050, RX 6600, Arc B580): 500–550 W.", "Gama media (RTX 4060/5060, RX 7600, RTX 4070/5070, RX 9070): 600–700 W.", "Gama alta (RTX 4080/5080, RX 9070 XT, RX 7900): 750–850 W. RTX 4090/5090: 1000 W."]),
        P("Elegí una con certificación 80 Plus (Bronze o mejor) de una marca conocida, y no la más barata de la lista: es la pieza que protege al resto."), P("Decime qué placa de video vas a usar y te muestro las fuentes que le sirven, con precio.")], { basis: "gen", links: [{ label: "Ver fuentes", href: "productos.html?cat=fuentes" }] });
    }

    function psuForGpu(q, raw) {
      if (!has(q, /\bfuente/) || has(q, /que es|para que sirve/)) return null;
      const noCpu = raw.replace(/\b(ryzen|r)\s?[3579]\s?\d{4}\w*|\b(core\s+)?i[3579][\s-]?\d{4,5}\w*|\bcore ultra [579] \d{3}\w*/g, " ");   // act. 54: «una 5060 y un r5 7600»
      const gu = hwGuess(noCpu, "gpu"), hw = gu && gu.k === "gpu" ? gu.h : null; if (!hw || !hw.psu) return null;   // act. 53: «una 5070 ti»
      const list = C.inCat("fuentes").filter(okPiece).map(g => ({ g, o: C.bestOffer(g), sp: CT.parse(g.name, "fuentes") }))
        .filter(x => x.o && x.sp.w && x.sp.w >= hw.psu && x.sp.w <= hw.psu + 300 && /80 ?\+|80 ?plus/i.test(x.g.name)).sort((a, b) => CT.price(a.o) - CT.price(b.o)).slice(0, 4);
      const have = +((q.match(/\b(\d{3,4}) ?(w|watts?|vatios)\b/) || [])[1] || 0), asks = have && has(q, /alcanza|sirve|basta|suficiente|aguanta|banca|puedo usar|va con|me da|anda|funciona/);
      const verdict = asks ? (have >= hw.psu ? `Sí: una fuente de ${have} W alcanza (la recomendación es ${hw.psu} W), siempre que sea de buena calidad y tenga los conectores que pide la placa. ` : `No: una fuente de ${have} W queda corta. `) : "";
      return reply([P(verdict + `${hw.vendor === "NVIDIA" ? "NVIDIA" : hw.vendor} recomienda una fuente de al menos ${hw.psu} W para la ${hw.name} (consumo de la placa: ${hw.tgp} W). Si el procesador es de alto consumo, sumá margen.`),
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

    /* act. 52 (evaluación): datos técnicos puntuales y compatibilidad procesador + placa, del fabricante (hardware.json).
       «¿Cuánta VRAM tiene la RTX 4060?», «¿qué socket usa el Ryzen 5 7600?», «¿el 7600 va con una B550?» */
    const CHIPSET = [[/\b(a320|b350|x370|b450|x470|a520|b550|x570)\b/, "AM4"], [/\b(a620|b650e?|x670e?|b850|x870e?)\b/, "AM5"],
      [/\b(h610|b660|h670|z690|b760|h770|z790)\b/, "LGA1700"], [/\b(h810|b860|z890)\b/, "LGA1851"], [/\b(h410|b460|h470|z490|h510|b560|h570|z590)\b/, "LGA1200"],
      [/\bam5\b/, "AM5"], [/\bam4\b/, "AM4"], [/\blga ?1851\b/, "LGA1851"], [/\blga ?1700\b/, "LGA1700"]];
    function specFacts(q, raw) {
      const raw2 = raw.replace(/\b\d{1,2} o \d{1,2} ?gb\b/, " ");   // «¿la RTX 5060 tiene 8 o 16 GB?»: los números no eligen el modelo
      const gu = hwGuess(raw2, CHIPSET.some(([re]) => re.test(q)) || has(q, /nucleos|hilos|socket|graficos integrados|video integrado/) ? "cpu" : null);
      const cpu = gu && gu.k === "cpu" ? gu.h : null, gpu = gu && gu.k === "gpu" ? gu.h : null, src = x => x && x.src && HW.sources && HW.sources[x.src] ? " (dato del fabricante)" : "";
      const chip = CHIPSET.find(([re]) => re.test(q));
      if (cpu && has(q, /\bbios\b/)) return reply([P(`Puede hacer falta. Si la placa${chip ? " " + q.match(chip[0])[0].toUpperCase() : ""} salió de fábrica antes que el ${cpu.name}, necesita una BIOS más nueva para reconocerlo.`),
        P("Muchas placas se pueden actualizar sin procesador (botón «BIOS Flashback» o «Q-Flash Plus»); si la tuya no lo tiene, pedile a la tienda que te la entregue actualizada. Antes de comprar, revisá en la web del fabricante de la placa la lista de procesadores compatibles y desde qué versión de BIOS.")], { basis: "gen" });
      if (cpu && chip && has(q, /compatib|va con|va en|sirve|anda|funciona|entra|sopor|acepta|puedo usar|monto|pongo|con una|en una/)) {
        const ok = cpu.socket === chip[1], cs = q.match(chip[0])[0].toUpperCase();
        return reply([P(ok ? `Sí: el ${cpu.name} usa socket ${cpu.socket} y una placa ${cs} también es ${chip[1]}${src(cpu)}.` : `No: el ${cpu.name} usa socket ${cpu.socket} y una placa ${cs} es ${chip[1]}. No entra.`),
          P(ok ? (cpu.socket === "AM4" && /\b(a320|b350|x370|b450|x470)\b/.test(q) ? "En placas AM4 viejas puede hacer falta actualizar la BIOS para procesadores nuevos: consultalo en la tienda." : "Revisá igual que la placa use la memoria que vas a comprar (" + cpu.mem + ").") : `Para el ${cpu.name} necesitás una placa ${cpu.socket}.`)],
          { basis: "cat", links: [{ label: "Ver placas madre", href: "productos.html?cat=motherboards" }] });
      }
      if (chip && has(q, /\bddr ?[45]\b/) && !cpu && has(q, /puedo|acepta|va |van |sirve|usa |soporta|compatible|entra|anda|se puede|lleva/)) {   // act. 54: «¿puedo usar DDR4 en una B650?»
        const d = (q.match(/\bddr ?([45])\b/) || [])[1], cs = q.match(chip[0])[0].toUpperCase();
        const mem = chip[1] === "AM5" || chip[1] === "LGA1851" ? ["5"] : chip[1] === "AM4" || chip[1] === "LGA1200" ? ["4"] : ["4", "5"];
        return reply([P(mem.length === 2 ? `Depende del modelo: las placas ${cs} existen en versión DDR4 y en versión DDR5, y no se mezclan. Fijate que el nombre diga «D4» o «DDR4» si querés usar DDR${d}.`
          : mem.includes(d) ? `Sí: las placas ${cs} (${chip[1]}) usan DDR${d}.` : `No: las placas ${cs} (${chip[1]}) usan solo DDR${mem[0]}. Una memoria DDR${d} no entra en la ranura.`)], { basis: "gen" });
      }
      const g = gpu, c = cpu, sp = (c && c.spec) || {};
      // act. 54 (prueba a ciegas 2): las variantes también están en gpux (RTX 3050 6 GB, RX 6500 XT 8 GB…); nunca afirmar que no existe una que sí
      const famName = n => n.replace(/\s*\((\d+ ?GB|GDDR\d|DDR\d)\)$/i, "").replace(/\s+\d+\s?GB$/i, "");
      const famG = g ? (HW.gpus || []).concat(HW.gpux || []).filter(x => x.vram && famName(x.name) === famName(g.name)) : [];
      if (g && has(q, /gddr\s?\d|tipo de memoria/)) { const mt = g.spec && g.spec.mt, ask = (q.match(/gddr\s?(\d)/) || [])[1];
        if (mt) return reply([P((ask ? (mt.replace(/\s/g, "").toLowerCase() === "gddr" + ask ? "Sí: " : "No: ") : "") + `la ${g.name.replace(/\s+\d+\s?GB$/i, "")} usa memoria ${mt}${g.spec.bus ? " con bus de " + g.spec.bus + " bits" : ""}${src(g)}.`)], { basis: "cat" }); }
      // etapa 11 (revisión): bus, ancho de banda, núcleos y arquitectura salen de la ficha del fabricante (hardware.json)
      if (g && g.spec && has(q, /\bbus\b|ancho de banda|bandwidth|\bcuda\b|nucleos|shaders?|stream processors|unidades de computo|arquitectura|generacion/)) {
        const x = g.spec, nm = g.name.replace(/\s+\d+\s?GB$/i, ""), L = [];
        if (x.bus && has(q, /\bbus\b|ancho/)) L.push(`Bus de memoria: ${x.bus} bits${x.bw ? ` (ancho de banda de ${x.bw} GB/s` + (x.gbps ? ` con ${x.mt || "memoria"} a ${x.gbps} Gbps)` : ")") : ""}.`);
        if (x.sp && has(q, /cuda|nucleos|shaders?|stream|unidades/)) L.push(`${g.vendor === "NVIDIA" ? "Núcleos CUDA" : "Procesadores de shaders"}: ${x.sp.toLocaleString("es-AR")}.`);
        if (x.arq && has(q, /arquitectura|generacion/)) L.push(`Arquitectura: ${x.arq}.`);
        if (L.length) return reply([P(`${nm}:`), UL(L), P("Dato de la ficha del fabricante" + (g.vdate ? `, revisada el ${g.vdate}` : "") + ".")], { basis: "cat", links: g.vurl ? [{ label: "Ficha del fabricante", href: g.vurl }] : [] });
      }
      if (g && famG.length > 1 && has(q, /\bvram\b|memoria de video|cuant[oa]s? (gb|memoria)|de cuantos gb|\b\d+ o \d+ ?gb\b|cuanta memoria|gb tiene/) && !/\b(\d+) ?gb\b/.test(raw2))
        return reply([P(`La ${g.name.replace(/\s+\d+\s?GB$/i, "")} viene en ${famG.map(x => x.vram + " GB").join(" y en ")}${g.spec && g.spec.mt ? " " + g.spec.mt : ""}, según la versión: fijate cuál es en el título de la tienda.`)], { basis: "cat" });
      if (g && famG.length > 1 && (has(q, /igual|diferencia|misma|cambia|rinde (igual|distinto|mas|menos)/) || (raw.match(/\b\d{1,2} ?gb\b/g) || []).length >= 2)) {
        const line = x => `${x.name}: ${x.vram} GB${x.spec && x.spec.mt ? " " + x.spec.mt : ""}${x.spec && x.spec.bus ? ", bus de " + x.spec.bus + " bits" : ""}${x.spec && x.spec.sp ? ", " + x.spec.sp.toLocaleString("es-AR") + " núcleos" : ""}${x.tgp ? ", " + x.tgp + " W" : ""}${x.p && x.p[0] ? ", " + x.p[0] + " FPS promedio en 1080p (Tom's Hardware)" : ""}`;
        return reply([P(`No son iguales: la ${famName(g.name)} viene en ${famG.length} versiones y cambian en más que la memoria:`), UL(famG.map(line)),
          P("Si no hay dato de FPS de alguna versión, es porque no lo publicó la fuente que usamos. Fijate siempre en el título de la tienda cuál es.")], { basis: "cat" });
      }
      { const said = +((raw.match(/\b(\d{1,2}) ?gb\b/) || [])[1] || 0);   // premisa falsa: «la GTX 1650 Super de 8 GB»
        if (g && said && famG.length && !famG.some(x => x.vram === said) && !has(q, /\b\d+ o \d+ ?gb\b/)) {
          const vs = [...new Set(famG.map(x => x.vram))];
          return reply([P(`Ojo: la ${g.name.replace(/\s+\d+\s?GB$/i, "")} viene solo con ${vs.join(" o ")} GB, no con ${said} GB. Si una publicación dice ${said} GB, puede ser otro modelo o un error de la tienda.`)], { basis: "cat", follow: [`${g.name.replace(/\s+\d+\s?GB$/i, "")} más barata`] });
        } }
      if (g && has(q, /\bvram\b|memoria de video|cuant[oa]s? (gb|memoria)|de cuantos gb|\b\d+ o \d+ ?gb\b|cuanta memoria|gb tiene/)) return reply([P(`La ${g.name} tiene ${g.vram} GB de memoria de video${g.spec && g.spec.mt ? " " + g.spec.mt : ""}${g.spec && g.spec.bus ? " (bus de " + g.spec.bus + " bits)" : ""}${src(g)}.`)], { basis: "cat" });
      if (g && has(q, /consum|cuantos (w|watts|vatios)|tgp|tdp/) && !has(q, /fuente/)) return reply([P(`La ${g.name} consume hasta ${g.tgp} W y el fabricante recomienda una fuente de ${g.psu} W${src(g)}.`)], { basis: "cat" });
      if (c && has(q, /socket|zocalo/)) return reply([P(`El ${c.name} usa socket ${c.socket} y memoria ${c.mem}${src(c)}.`)], { basis: "cat" });
      if (c && has(q, /nucleos|hilos|cores|threads/)) return reply([P(`El ${c.name} tiene ${sp.cores} núcleos y ${sp.threads} hilos${sp.boost ? ", hasta " + String(sp.boost).replace(".", ",") + " GHz" : ""}${src(c)}.`)], { basis: "cat" });
      if (c && has(q, /consum|tdp|cuantos (w|watts|vatios)/)) return reply([P(`El ${c.name} tiene un TDP de ${c.tdp} W${c.maxp ? " (hasta " + c.maxp + " W en carga máxima)" : ""}${src(c)}.`)], { basis: "cat" });
      if (c && has(q, /(trae|tiene|con) (video|grafic|igpu)|graficos integrados|video integrado/)) return reply([P(sp.igpu === false ? `No: el ${c.name} no tiene gráficos integrados, necesitás una placa de video.` : sp.igpu ? `Sí: el ${c.name} tiene gráficos integrados${src(c)}.` : `No tengo ese dato del ${c.name}.`)], { basis: "cat" });
      return null;
    }

    /* act. 54 (jueces): «X o Y» entre dos modelos conocidos es una comparación, aunque no diga «vs» ni «cuál conviene» */
    // etapa 11 (revisión): «la rx 7600 es mejor que la rtx 4080, no?» → se confirma o se desmiente con la tabla de rendimiento
    function premise(q) {
      const m = q.match(/^(?:es verdad que |es cierto que )?(?:el |la )?(.+?) (?:es|rinde|anda) (mejor|mas rapid[ao]|mas potente|superior|peor|mas lent[ao]|inferior) (?:que|a) (?:el |la )?(.+?)(?:,? (?:no|verdad|cierto|che))?$/);
      if (!m) return null;
      const a = hwGuess(m[1]), b = hwGuess(m[3], a && !a.amb ? a.k : null);
      if (!a || !b || a.k !== b.k || a.h.id === b.h.id) return null;
      const v = versus(m[1] + " vs " + m[3]);
      const sa = a.k === "gpu" ? a.h.p && a.h.p[0] : a.h.s, sb = b.k === "gpu" ? b.h.p && b.h.p[0] : b.h.s;
      if (!sa || !sb) return v;
      const better = /mejor|rapid|potente|superior/.test(m[2]), aWins = sa > sb, close = Math.abs(sa / sb - 1) < 0.03;
      const verdict = close ? `Rinden prácticamente lo mismo: la diferencia es menor al 3 %.`
        : (better === aWins ? "Sí: " : "No: ") + `la ${(aWins ? a : b).h.name} rinde más que la ${(aWins ? b : a).h.name} (${Math.round(Math.abs(sa / sb - 1) * 100)} % ${a.k === "gpu" ? "en 1080p, promedio de FPS según la tabla de rendimiento de Tom's Hardware" : "según nuestra tabla de rendimiento"}).`;
      return v ? Object.assign(v, { blocks: [P(verdict)].concat(v.blocks) }) : reply([P(verdict)], { basis: "cat" });
    }

    function twoModels(q) {
      const body = q.replace(/^(que|cual)\s+(me\s+)?(conviene|es mejor|es mas rapido|rinde mas|elijo)( mas)?[,:\s]*/, "").replace(/^(me conviene|conviene|comparame|compara(r)?)\s+/, "");
      const parts = body.split(/\s+(?:o|vs\.?|versus|contra|y)\s+(?:el |la |un |una )?/);
      if (parts.length !== 2) return false;
      const a = hwGuess(parts[0]), b = hwGuess(parts[1], a && !a.amb ? a.k : null);
      return !!(a && b && a.h.id !== b.h.id && a.k === b.k);   // etapa 11: «una 5060 y un r5 7600» no es una comparación
    }

    /* act. 54: modelos que no existen («RTX 5090 Ti», «RX 7900 XTX Super»): se avisa en lugar de listar otra cosa */
    function noSuchCpu(q) {   // act. 54: «i9 15900K», «Ryzen 7 9900X»
      const m = q.match(/\b(?:core\s+)?(i[3579])[\s-]?(\d{4,5})([a-z]{0,2})\b|\bryzen\s+([3579])\s+(\d{4})(x3d|xt|x|g|gt|f)?\b/);
      if (!m) return null;
      const num = m[2] || m[5], suf = (m[3] || m[6] || "").toLowerCase(), label = m[1] ? `Core ${m[1]}-${num}${suf.toUpperCase()}` : `Ryzen ${m[4]} ${num}${suf.toUpperCase()}`;
      if (C.hwCpu(q)) return null;
      const re = new RegExp("\\b" + num + suf + "\\b");
      if (PR.some(g => g.category === "procesadores" && re.test(norm(g.name)))) return null;
      return reply([P(`No encontré el ${label}: no es un modelo que exista o ninguna tienda conectada lo vende.`)], { basis: "cat" });
    }

    function noSuchModel(q) {
      const m = q.match(/\b(rtx|gtx|rx)\s?(\d{3,4})\s?(ti super|ti|super|xtx|xt|gre)?\b/);
      if (!m) return null;
      const want = (m[1] + " " + m[2] + (m[3] ? " " + m[3] : "")).trim(), hw = C.hwGpu(want) || C.hwGpuX(want);
      const sufOk = h => !m[3] || norm(h.name).replace(/\s+/g, " ").includes(m[2] + " " + m[3]);
      if (hw && sufOk(hw)) return null;
      const re = new RegExp("\\b" + m[1] + "\\s?-?" + m[2] + (m[3] ? "\\s?" + m[3].replace(" ", "\\s?") : "") + "\\b");
      if (PR.some(g => g.category === "placas-de-video" && re.test(norm(g.name)))) return null;
      const base = C.hwGpu(m[1] + " " + m[2]);
      return reply([P(`No encontré la ${want.toUpperCase().replace("RTX", "RTX").replace(/ TI\b/, " Ti").replace(/ SUPER\b/, " Super")}: no es un modelo que exista o ninguna tienda conectada la vende.`)].concat(base ? [P(`¿Quisiste decir la ${base.name}?`)] : []),
        { basis: "cat", follow: base ? [`${base.name} más barata`] : undefined });
    }

    /* act. 54: «¿qué tiendas tienen cuotas sin interés?» (sin producto): cuántas ofertas publica cada tienda en cuotas */
    function storesWithInstallments() {
      const cnt = {};
      PR.forEach(g => g.offers.forEach(o => { if (o.cuotas && /sin inter/i.test(o.cuotas) && o.stock !== false) cnt[o.store] = (cnt[o.store] || 0) + 1; }));
      const top = Object.entries(cnt).filter(([n]) => !hid(n)).sort((a, b) => b[1] - a[1]);
      if (!top.length) return reply([P("Ninguna tienda conectada publica cuotas «sin interés» en nuestros datos ahora.")], { basis: "cat" });
      return reply([P("Tiendas que publican cuotas «sin interés» (cantidad de productos con stock):"), UL(top.slice(0, 10).map(([n, c]) => `${n}: ${c.toLocaleString("es-AR")}`)),
        P("Ojo: en casi todos los casos la suma de las cuotas es mayor que el precio de contado (el «sin interés» se calcula sobre el precio de lista). Compará siempre el total en cuotas con el contado.")], { basis: "cat" });
    }

    /* act. 54: la placa de video más potente del catálogo, según el rendimiento relativo (tabla de Tom's Hardware) */
    function strongestGpu() {
      const list = C.inCat("placas-de-video").filter(okPiece).map(g => ({ g, h: C.hwGpu(g.name), o: cheapOffer(g) })).filter(x => x.h && x.h.p && x.h.p[0] && x.o);
      if (!list.length) return null;
      const top = list.reduce((m, x) => x.h.p[0] > m.h.p[0] ? x : m, list[0]), same = list.filter(x => x.h.id === top.h.id).sort((a, b) => CT.price(a.o) - CT.price(b.o));
      return reply([P(`La más potente que hay en las tiendas conectadas es la ${top.h.name} (${top.h.vram} GB, consume hasta ${top.h.tgp} W y pide una fuente de ${top.h.psu} W).`), UL(same.slice(0, 3).map(x => `${x.g.name} — ${offTxt(x.o)}`)),
        P("Para la mayoría de los juegos en 1080p o 1440p alcanza con bastante menos: contame en qué resolución jugás y te digo cuál conviene.")], { basis: "cat", links: [prodLink(same[0].g)] });
    }

    // act. 54: cuánta RAM hace falta según el uso (criterio general, no del catálogo)
    function ramAdvice(q) {
      if (!has(q, /cuant[ao]s? (de )?(ram|memoria)|cuantos gb de (ram|memoria)|cuanta memoria|que cantidad de (ram|memoria)|(8|16|32|64) ?gb (de ram )?(alcanza|es suficiente|me alcanza|sobra)/)) return null;
      const u = USO_WORDS.filter(([re]) => re.test(q)).map(([, id]) => id), rows = {
        oficina: "Oficina y navegación: 8 GB alcanzan; 16 GB si abrís muchas pestañas.", estudio: "Estudio: 16 GB para que no se trabe con varias cosas abiertas.",
        programacion: "Programación: 16 GB; 32 GB si usás máquinas virtuales o Docker.", video: "Edición de video: 32 GB recomendados (64 GB para 4K profesional).",
        diseno: "Diseño gráfico: 16–32 GB según el tamaño de los archivos.", render3d: "3D y render: 32–64 GB.", streaming: "Jugar y transmitir: 32 GB.",
        gaming_comp: "Juegos competitivos: 16 GB.", gaming_casual: "Juegos livianos: 16 GB.", gaming_pesado: "Juegos exigentes y nuevos: 32 GB (16 GB es el mínimo)." };
      const lines = u.length ? u.map(x => rows[x]).filter(Boolean) : Object.values(rows).filter((v, i) => [0, 1, 3, 9].includes(i));
      return reply([P("Depende del uso:"), UL(lines), P("Siempre conviene en dos módulos iguales (por ejemplo 2×16 GB) para que trabaje en doble canal.")], { basis: "gen" });
    }

    // act. 54 (prueba a ciegas): «¿qué mother le pongo al Ryzen 5 7600?», «¿qué RAM para ese micro?»
    // el procesador del que se habla, al precio más barato con stock (para sumar el total aunque no se haya pedido su precio)
    function cpuPick(cpu) {
      const r = C.inCat("procesadores").filter(g => !CT.isUsed(g) && (C.hwCpu(g.name) || {}).id === cpu.id).map(g => ({ g, o: cheapOffer(g) })).filter(x => x.o).sort((a, b) => CT.price(a.o) - CT.price(b.o))[0];
      return r ? { cat: "procesadores", g: r.g, p: CT.price(r.o), store: r.o.store, soft: true } : null;
    }
    function forCpu(q, raw) {
      const cpu = C.hwCpu(raw) || ((hwGuess(raw, "cpu") || {}).k === "cpu" ? hwGuess(raw, "cpu").h : null);
      if (!cpu) return null;
      const L = (list, n) => list.slice(0, n).map(x => `${x.g.name} — ${CT.ARS(x.p)} en ${x.o.store}${x.o.stock === true ? "" : " (stock sin confirmar)"}`);
      if (has(q, /sin placa|integrad|sin (tarjeta|grafica)|con (el )?video (del|integrado)/) && has(q, /jugar|juego|fortnite|valorant|minecraft|lol|cs/)) {
        const apu = /\d{4}g(t|e)?$/.test(cpu.id) || /8[0-9]00g/.test(cpu.id);
        return reply([P(apu ? `Para juegos livianos sí: el ${cpu.name} trae gráficos integrados que alcanzan para Fortnite, Valorant, LoL o Minecraft en 1080p o 720p con calidad baja, si la RAM está en doble canal (dos módulos). Para juegos exigentes hace falta una placa de video.`
          : cpu.spec && cpu.spec.igpu === false ? `No: el ${cpu.name} no tiene gráficos integrados. Necesitás una placa de video.` : `El ${cpu.name} trae gráficos integrados básicos, pensados para dar imagen, no para jugar. Para jugar conviene un Ryzen «G» (como el 8600G) o una placa de video.`)], { basis: "gen" });
      }
      if (has(q, /\bmother|placa madre|motherboard|\bplaca\b(?! de video)/) && !has(q, /sin placa/) && has(q, /que|cual|le pongo|recomend|barat|para/) && !has(q, /compatib|va con|va en|anda|entra|sirve/) && !CHIPSET.some(([re]) => re.test(q))) {
        const list = C.findMoboFor(cpu); A.state.lastKind = "mobo";
        return reply([P(`Para el ${cpu.name} necesitás una placa ${cpu.socket} (${cpu.mem}). Las más convenientes con stock:`), list.length ? UL(L(list, 3)) : P("No encontré placas de ese socket con stock."),
          P((list[0] && list[0].note ? list[0].note + ". " : "") + stale())], { basis: "cat", pick: [list[0] && { cat: "motherboards", g: list[0].g, p: list[0].p, store: list[0].o.store }, cpuPick(cpu)], links: list.length ? [prodLink(list[0].g), { label: "Ver placas madre", href: "productos.html?cat=motherboards" }] : [] });
      }
      if (has(q, /\bram\b|memoria/) && has(q, /que|cual|recomend|le pongo|para|barat/)) {
        const gb = has(q, /\b16 ?gb\b/) ? 16 : has(q, /\b64 ?gb\b/) ? 64 : has(q, /\b8 ?gb\b/) ? 8 : 32, list = C.findRam(cpu, gb);
        return reply([P(`El ${cpu.name} usa ${cpu.mem}. Para jugar y uso general conviene ${gb} GB en dos módulos. Las más baratas con stock:`), list.length ? UL(L(list, 3)) : P("No encontré memorias así con stock."), P(stale())],
          { basis: "cat", pick: [list[0] && { cat: "memorias-ram", g: list[0].g, p: list[0].p, store: list[0].o.store }, cpuPick(cpu)], links: list.length ? [prodLink(list[0].g)] : [] });
      }
      if (has(q, /\bddr ?[45]\b/) && has(q, /va con|usa|acepta|soporta|sirve|compatible|anda|lleva|\bcon\b/)) {
        const d = q.match(/\bddr ?([45])\b/)[1], ok = (cpu.mem || "").includes("DDR" + d);
        return reply([P(ok ? `Sí: el ${cpu.name} (${cpu.socket}) usa ${cpu.mem}${cpu.mem === "DDR4/DDR5" ? ": depende de la placa que elijas" : ""}.` : `No: el ${cpu.name} es ${cpu.socket} y usa solo ${cpu.mem}. Las placas para él tampoco aceptan DDR${d}.`)], { basis: "cat" });
      }
      if (has(q, /\b(cache|l3)\b/)) return cpu.spec && cpu.spec.l3 ? reply([P(`El ${cpu.name} tiene ${cpu.spec.l3} MB de caché L3.`)], { basis: "cat" }) : null;
      return null;
    }

    // act. 54 (prueba a ciegas): seguimiento de una recomendación: «que tenga 16 GB de RAM», «¿y en cuotas?», «de esas dos, ¿cuál es más barata?»
    function recFollow(q) {
      const L = A.state.lastRec; if (!L || !L.ids || !L.ids.length || hwGuess(q)) return null;
      const gs = L.ids.map(id => PR.find(g => g.id === id)).filter(Boolean); if (!gs.length) return null;
      if (has(q, /^(y )?(en )?cuotas|^y (en|con) (cuotas|tarjeta)|^(se puede|puedo) (pagar|comprar) en cuotas/)) return installments(q, q, { ids: gs.map(g => g.id), section: "precios" }, gs);
      if (has(q, /(de )?(esas|esos|estas|estos)( dos| tres)?.*(mas barat|mas economic)|cual (es|sale) (la |el )?mas barat/)) {
        const b = gs.map(g => ({ g, o: cheapOffer(g) })).filter(x => x.o).sort((a, b) => CT.price(a.o) - CT.price(b.o));
        return b.length ? reply([P(`De las que te recomendé, la más barata es ${b[0].g.name} — ${offTxt(b[0].o)}.`)], { basis: "cat", links: [prodLink(b[0].g)] }) : null;
      }
      if (has(q, /^(y |pero )?(que|con|de) (tenga|sea|traiga|venga)|^(y |pero )?con \d|^(y |pero )?que (sea|tenga)/)) {
        const cat = L.tipo === "notebook" ? "notebooks" : "pcs-armadas", toks = (q.match(/\b\d+ ?(gb|tb)\b|\b(i[3579]|ryzen [3579]|ssd|rtx ?\d{4}|ips|oled|w11|windows)\b/g) || []).map(t => t.replace(/\s/g, ""));
        if (!toks.length) return null;
        const list = C.inCat(cat).filter(g => okPiece(g) && !CT.isUsed(g) && toks.every(t => norm(g.name).replace(/(\d) (gb|tb)\b/g, "$1$2").includes(t))).map(g => ({ g, o: cheapOffer(g) }))
          .filter(x => x.o && (!L.budget || CT.price(x.o) <= L.budget)).sort((a, b) => CT.price(a.o) - CT.price(b.o)).slice(0, 4);
        if (list.length) L.ids = list.map(x => x.g.id);
        return reply([P(list.length ? `${cat === "notebooks" ? "Notebooks" : "PCs armadas"} con ${toks.join(", ")}${L.budget ? " hasta " + CT.ARS(L.budget) : ""}, de la más barata a la más cara:` : `No encontré ${cat === "notebooks" ? "notebooks" : "PCs"} con ${toks.join(", ")}${L.budget ? " hasta " + CT.ARS(L.budget) : ""} con stock.`)].concat(list.length ? [UL(list.map(x => `${x.g.name} — ${offTxt(x.o)}`))] : []),
          { basis: "cat", links: list.length ? [prodLink(list[0].g)] : [] });
      }
      return null;
    }

    // act. 54 (prueba a ciegas): «¿qué procesador va con la RX 9060 XT?» y «¿y si le pongo una RX 9060 XT?»
    function gpuPlan(q, raw) {
      const gu = hwGuess(raw.replace(/\b(ryzen|r)\s?[3579]\s?\d{4}\w*|\b(core\s+)?i[3579][\s-]?\d{4,5}\w*/g, " "), "gpu"), g = gu && gu.k === "gpu" ? gu.h : null;
      if (!g || !C.armado) return null;
      const asksCpu = has(q, /que (procesador|micro|cpu)|procesador (va|le va|le pongo|conviene|necesito)|cpu (va|conviene)/);
      const swaps = has(q, /le pongo|en vez|cambio por|cambiarla por|si le meto|con una/) && !has(q, /fuente|mother|ram|gabinete|cuanto|precio/);
      if (!asksCpu && !swaps) return null;
      const ar = C.armado(g, 0), part = (parts, slot) => ((parts.find(p => p.slot === slot) || {}).title || "").replace(/^[^:]{3,22}:\s*/, "") || "sin dato";
      const o = C.inCat("placas-de-video").filter(x => okPiece(x) && !CT.isUsed(x) && (C.hwGpu(x.name) || {}).id === g.id).map(cheapOffer).filter(Boolean).sort((a, b) => CT.price(a) - CT.price(b))[0];
      return reply([P(`Con una ${g.name}:`), UL([o ? `La placa: desde ${offTxt(o)}.` : "La placa: sin stock nuevo ahora.", `Procesador que no la limita: ${part(ar.min, "cpu")}; sugerido: ${part(ar.sug, "cpu")}.`,
        `Fuente: ${g.psu} W o más (lo que pide ${g.vendor}).`, `Total estimado del equipo: desde ${CT.ARS(ar.totalMin.total)} (sugerido ${CT.ARS(ar.totalSug.total)}).`]),
        P("En «Armado de PC» ves cada pieza con su precio y dónde comprarla. " + stale())], { basis: "cat", links: [{ label: "Armado de PC", href: "armado.html" }] });
    }

    // act. 54: «¿por qué la 5060 Ti de 16 es tan cara?»: precio de cada versión y la razón
    function variantPrice(q, raw) {
      if (!has(q, /tan car|cuesta mas|sale mas|vale mas|diferencia de precio|por que (es|esta) mas car/)) return null;
      const gu = hwGuess(raw, "gpu"), g = gu && gu.k === "gpu" ? gu.h : null; if (!g) return null;
      const famN = h => h.name.replace(/\s+\d+\s?GB$/i, ""), fam = (HW.gpus || []).filter(x => famN(x) === famN(g));
      if (fam.length < 2) return null;
      const best = h => C.inCat("placas-de-video").filter(x => okPiece(x) && !CT.isUsed(x) && (C.hwGpu(x.name) || {}).id === h.id).map(x => cheapOffer(x)).filter(Boolean).sort((a, b) => CT.price(a) - CT.price(b))[0];
      const lines = fam.map(h => { const o = best(h); return `${h.name}: ${o ? "desde " + offTxt(o) : "sin stock nuevo"}`; });
      return reply([P(`La ${famN(g)} viene en dos versiones y la de más memoria cuesta más porque lleva el doble de VRAM (memoria GDDR7 que es cara) y suele venir en modelos más completos:`), UL(lines),
        P("En juegos la diferencia de FPS es chica en 1080p, pero los 16 GB evitan tirones en juegos nuevos con texturas altas y en 1440p. " + stale())], { basis: "cat" });
    }

    // act. 54: «mejor monitor para jugar por menos de 300 mil»
    function gamingMonitor(q, raw) {
      if (!has(q, /monitor/) || !has(q, /jugar|gamer|gaming|juegos/)) return null;
      const max = parseBudget(raw); if (!max) return null;
      const list = C.inCat("monitores").filter(g => okPiece(g) && !CT.isUsed(g)).map(g => ({ g, o: cheapOffer(g), hz: +((norm(g.name).match(/(\d{2,3}) ?hz/) || [])[1] || 0), inch: +((norm(g.name).match(/\b(2[2-9]|3[0-4])(?:[.,]\d)?\s*(?:"|''|pulg|\b)/) || [])[1] || 0) }))
        .filter(x => x.o && CT.price(x.o) <= max && x.hz >= 144).sort((a, b) => b.hz - a.hz || b.inch - a.inch || CT.price(a.o) - CT.price(b.o)).slice(0, 4);
      if (!list.length) return reply([P(`No encontré monitores de 144 Hz o más por menos de ${CT.ARS(max)} con stock.`)], { basis: "cat" });
      return reply([P(`Para jugar, por menos de ${CT.ARS(max)} lo que más importa es la frecuencia (Hz). Los de más Hz con stock:`), UL(list.map(x => `${x.g.name} — ${offTxt(x.o)}`)),
        P("Si jugás competitivo (Valorant, CS2), más Hz es mejor; para juegos tranquilos, un buen panel IPS de 144–180 Hz alcanza. " + stale())], { basis: "cat", links: [prodLink(list[0].g)] });
    }

    // act. 54: preguntas sobre el sitio que no son de hardware
    function aboutUs(q) {
      if (has(q, /\bdescuento|me (lo )?vend|venden|comprar (aca|en esta pagina)|pagar aca|me lo mandan|hacen envios|tienen local|son una tienda/))
        return reply([P("KyraNoHard no vende ni cobra: es un comparador. Los precios, descuentos, envíos y la garantía los pone cada tienda; desde la ficha vas directo a la tienda para comprar.")], { basis: "app", links: [{ label: "Ver tiendas", href: "tiendas.html" }] });
      if ((has(q, /\b(celular|celulares|smartphone|telefono|iphone|heladera|lavarropas|aire acondicionado|televisor|smart ?tv|bicicleta|auto|moto)\b/) && !has(q, /\bpc\b|notebook|monitor/))
        || (has(q, /\b(macbook|imac|ipad|ps5|ps4|playstation|xbox|consola|nintendo switch|steam deck)\b/) && !has(q, /auricular|joystick|control|mando|mouse|teclado|cable|para (la |el )?(ps|xbox|switch|consola)|compatible con/)))
        return reply([P("KyraNoHard compara solo hardware de PC (componentes, notebooks, monitores y periféricos) en tiendas argentinas. Para eso no tengo datos.")], { basis: "app" });
      if (has(q, /\biva\b|impuestos?/) && has(q, /incluye|incluido|con|sin|mas/))
        return reply([P("Sí: son los precios finales que publican las tiendas para consumidor final, con IVA incluido (algunas muestran además el precio sin IVA). Lo que no está incluido es el envío.")], { basis: "app" });
      if (has(q, /cada cuanto|con que frecuencia|cuantas veces/) && has(q, /actualiz|precios|datos/))
        return reply([P("Los precios se leen solos de cada tienda varias veces por día (el objetivo es cada 6 horas; a veces se demora más). " + A.freshness().text)], { basis: "app" });
      if (has(q, /\bdolar\b|cotizacion/))
        return reply([P("No sigo la cotización desde el asistente. En cada ficha de producto mostramos el precio convertido a dólar oficial, blue y tarjeta con la cotización del día.")], { basis: "app" });
      return null;
    }

    // act. 54: «¿qué gabinete me entra una placa de 330 mm?»: el dato que hay que mirar, no gabinetes con «330» en el nombre
    function caseFit(q, raw) {
      const m = q.match(/\b(\d{3}) ?mm\b/);
      if (!m && has(q, /gabinete/) && has(q, /entra|cabe|caben|sirve|va en/)) {   // «¿una RTX 4070 Super entra en un gabinete micro ATX?»
        const gu = hwGuess(raw, "gpu"), g = gu && gu.k === "gpu" ? gu.h : null;
        if (g) return reply([P(`Depende del modelo exacto de la placa y del gabinete: las ${g.name.replace(/\s+\d+\s?GB$/i, "")} miden distinto según la marca (las de dos ventiladores son más cortas que las de tres). Mirá el largo de la placa en su ficha y el «largo máximo de placa de video» del gabinete: tiene que sobrar al menos 10–20 mm.`),
          P("Muchos gabinetes micro ATX aceptan placas de más de 300 mm, pero no todos. Si el gabinete es ITX o «slim», revisalo con más cuidado.")], { basis: "gen", links: [{ label: "Ver gabinetes", href: "productos.html?cat=gabinetes" }] });
      }
      if (!m || !has(q, /gabinete|entra|cabe|caben|largo/)) return null;
      return reply([P(`Fijate en el dato «largo máximo de placa de video» (o «GPU clearance») del gabinete: tiene que ser de al menos ${m[1]} mm, y mejor con 10–20 mm de margen para los cables.`),
        P("Los gabinetes mid tower actuales suelen aceptar entre 330 y 400 mm; los compactos (micro ATX o mini ITX) muchas veces menos. Ese dato casi nunca está en el título de la tienda: confirmalo en la ficha del fabricante.")],
        { basis: "gen", links: [{ label: "Ver gabinetes", href: "productos.html?cat=gabinetes" }] });
    }

    /* act. 55 (juez 1): preguntas de consejo («¿me conviene armarla o comprarla armada?», «¿notebook o PC?», «¿NVIDIA o AMD?»)
       se contestan primero con texto claro. Antes la primera respondía con una PC de $5.258.300 que nadie había pedido. */
    function advice(q) {
      const asks = has(q, /convien|mejor|\bo\b|\bvs\b|vale la pena|que (me )?(recomend|aconsej)|diferencia/);
      if (!asks) return null;
      if ((has(q, /\barmarl[ao]\b|\barmar\b|por (piezas|partes|componentes)|armarla yo|la armo/) && has(q, /armad[ao]|hecha|lista|completa|ya armad/))
        || (has(q, /convien|vale la pena|es mejor/) && has(q, /\b(pc|computadora|compu) armada|comprarla armada|armarla|por piezas|por componentes/) && !parseBudget(q) && q.split(" ").length <= 9)) {
        return reply([P("Depende de qué te importe más. Las dos opciones sirven:"), UL([
          "PC ya armada: la comprás en una sola tienda, viene probada y con una sola garantía para todo el equipo. Lo que hay que mirar es lo que no se ve en la foto: que la fuente sea de marca y certificada, que la memoria venga en dos módulos y que el procesador no sea muy viejo.",
          "Por piezas: elegís cada componente, comprás cada uno donde esté más barato y después es más fácil mejorarla. A cambio, hay que armarla (o pagar el armado; muchas tiendas lo hacen si les comprás todo), cada tienda cobra su envío y cada pieza tiene su propia garantía."]),
          P("Si no tenés experiencia y querés algo simple, una PC armada de una tienda confiable es lo más cómodo. En precio no hay una regla fija: hoy a veces sale más barata la armada y a veces por piezas. En «Encontrá tu equipo» te mostramos las dos, con el total, para tu uso y tu presupuesto.")],
          { basis: "gen", links: [{ label: "Encontrá tu equipo", href: "encontra.html" }, { label: "Armado de PC", href: "armado.html" }], follow: ["PC para jugar Fortnite con 1.000.000", "PC para estudiar con 600.000"] });
      }
      if (has(q, /notebook|laptop|portatil/) && has(q, /\bpc\b|escritorio|torre|computadora de escritorio/)) {
        return reply([P("Depende sobre todo de si la vas a llevar a otro lado:"), UL([
          "Notebook: la llevás a donde quieras y ocupa poco. Por el mismo precio rinde menos, casi no se puede mejorar (a lo sumo memoria y disco) y si se rompe una parte es más caro arreglarla.",
          "PC de escritorio: por la misma plata rinde más, se puede mejorar de a poco (placa de video, memoria, disco) y se arregla más fácil. Necesitás monitor, teclado y mouse si no los tenés."]),
          P("Para jugar o editar video en casa, conviene la PC de escritorio. Para estudiar o trabajar en distintos lugares, la notebook.")],
          { basis: "gen", links: [{ label: "Encontrá tu equipo", href: "encontra.html" }], follow: ["Quiero una notebook para estudiar", "PC para jugar con 1.500.000"] });
      }
      if (!hwGuess(q) && has(q, /\bnvidia\b|geforce/) && has(q, /\bamd\b|radeon/)) {
        return reply([P("Las dos marcas de placas de video andan bien; conviene comparar el modelo puntual con su precio. En general:"), UL([
          "NVIDIA (GeForce RTX): DLSS (mejora los FPS con buena imagen), mejor trazado de rayos y mejor codificador para transmitir o editar video.",
          "AMD (Radeon RX): suele dar más FPS por el mismo precio y, en algunos modelos, más memoria de video (VRAM), que ayuda en 1440p y en juegos nuevos."]),
          P("Si me decís dos modelos (por ejemplo «¿RTX 5060 o RX 9060 XT 16 GB?») te comparo rendimiento y precio de hoy.")], { basis: "gen", follow: ["¿RTX 5060 o RX 9060 XT 16GB?"] });
      }
      if (!hwGuess(q) && has(q, /\bintel\b/) && has(q, /\bamd\b|ryzen/) && has(q, /procesador|micro|cpu|intel|ryzen/)) {
        return reply([P("Los dos andan bien; lo que importa es el modelo y el precio total con la placa madre y la memoria. En general:"), UL([
          "AMD (Ryzen): la plataforma AM5 se puede mejorar con procesadores nuevos durante varios años, y los modelos «X3D» son de los mejores para jugar. Un Ryzen 5 5600 (AM4) es de lo más barato que rinde bien para jugar.",
          "Intel (Core): los i5 de 12.ª a 14.ª generación con placa DDR4 salen económicos y andan muy bien para jugar y trabajar."]),
          P("Si me decís dos modelos te comparo rendimiento y precio de hoy.")], { basis: "gen" });
      }
      return null;
    }

    // act. 51 (jueces): «tengo Ryzen 5 3600 y GTX 1660, ¿qué mejoro?» va a «¿Qué actualizar?» con lo que escribió
    const UPG = /que (le )?(mejoro|actualizo|cambio primero|conviene (mejorar|cambiar|actualizar))|que (pieza|componente) (cambio|mejoro|actualizo)|(mejorar|actualizar) (mi|la) (pc|compu|computadora|equipo|maquina)|\bupgrade\b|cuello de botella (de|en) mi/;
    // act. 55 (juez 2): «tengo un ryzen 5 3600 y una 1660 super, ¿qué le cambio?», «¿qué le pongo a mi pc?», «¿qué le agrego?»
    const UPG2 = q => has(q, /\bque (le )?(cambio|pongo|agrego|meto|sumo)( primero| a (mi|la|esta) (pc|compu|computadora|maquina|equipo))?$/)
      || (has(q, /\btengo\b|\bmi (pc|compu|computadora|maquina|equipo)\b/) && has(q, /\bque (le )?(cambio|pongo|agrego|meto|sumo|mejoro|actualizo)\b|\b(cambiar|mejorar|actualizar|agregarle|ponerle|cambiarle)\b.*\b(algo|que)\b/) && !has(q, /\bque (fuente|procesador|micro|placa|ram|memoria|mother|disco|ssd|gabinete|cooler|monitor)\b/));
    function upgradeHint(raw) {
      const cpu = C.hwCpu(raw), gq = raw.replace(/\b(ryzen|r)\s?[3579]\s?\d{4}\w*|\b(core\s+)?i[3579][\s-]?\d{4,5}\w*/g, " "), gu = hwGuess(gq, "gpu");   // act. 55: «una 1660 super» sin «gtx»
      const gpu = C.hwGpu(gq) || (gu && gu.k === "gpu" ? gu.h : null), seen = [cpu && cpu.name, gpu && gpu.name].filter(Boolean);
      const generic = !cpu && /\b(core )?i[3579]\b(?![- ]?\d)|\bryzen [357]\b(?! ?\d{3,4})/.test(raw);   // act. 55: «un i5 de hace unos años»
      const ram = (raw.match(/\b(4|6|8|12|16|32|64) ?(gb|gigas?)? ?(de )?(ram|memoria)\b/) || [])[1];
      const t = raw.replace(/,?\s*\b(y )?(que|cual) (le )?(cambio|pongo|agrego|meto|sumo|mejoro|actualizo|conviene\b.*)\b.*$/, "").replace(/^(hola,? )?(tengo|uso) (una? )?/, "");   // la pregunta no es parte del equipo
      const have = seen.concat(generic ? ["un procesador " + raw.match(/\b(core )?i[3579]\b|\bryzen [357]\b/)[0] + " sin el modelo exacto"] : []).concat(ram ? [ram + " GB de RAM"] : []);
      return reply([P(have.length ? `Entendí que tenés ${have.join(", ").replace(/, ([^,]*)$/, " y $1")}.` : "Para decirte qué conviene mejorar necesito saber qué tenés (al menos el procesador o la placa de video)."),
        generic ? P("Sin el modelo exacto calculamos con uno típico de esa familia y te lo avisamos; si lo sabés (lo ves en Windows, en Configuración > Sistema > Información), escribilo y la respuesta es más precisa.") : null,
        P("En «¿Qué actualizar?» comparamos tu equipo con lo que hay en el catálogo y te decimos qué pieza limita, cuánto mejorarías y cuánto cuesta. Te dejo tu equipo ya cargado.")].filter(Boolean),
        { basis: "app", links: [{ label: "Ver qué actualizar", href: "actualizar.html#t=" + encodeURIComponent((t || raw).slice(0, 300)) }] });
    }
    const OTHER = /\bvs\.?\b|versus|cuotas?|tiendas?\b|mas barat|(^|[^a-z])que (es|son|significa)\b|para que sirve|historial|bajo de precio|compatib|guia|que (le )?mejoro|actualiz/;

    /* act. 54 (jueces): errores de tipeo y formas de decir comunes; los signos «¿?¡!» ya no rompen el reconocimiento */
    const TYPOS = [[/\bplca\b|\bplaca\s+de\s+bideo\b/g, "placa"], [/\bbideo\b|\bvideio\b|\bvido\b/g, "video"], [/\bnvidea\b|\bnvidya\b|\bnividia\b/g, "nvidia"],
      [/\bryzn\b|\brizen\b|\braizen\b|\bryzen?e\b|\brayzen\b/g, "ryzen"], [/\bprosesador\b|\bprocesadro\b|\bprocesdor\b/g, "procesador"], [/\bnotbook\b|\bnotebok\b|\bnotboock\b|\bnootebook\b/g, "notebook"],
      [/\bmemorya\b|\bmemria\b/g, "memoria"], [/\bmotherbord\b|\bmadre\b(?= ?b\d)/g, "mother"], [/\btarjeta (de )?(video|grafica)\b|\bgrafica\b(?! integrad)/g, "placa de video"],
      [/\bfuentes? de poder\b/g, "fuente"], [/\bmonitro\b|\bmonito\b/g, "monitor"], [/\brtx(\d{4})/g, "rtx $1"], [/\bgtx(\d{3,4})/g, "gtx $1"], [/\brx(\d{3,4})/g, "rx $1"],
      [/\b(xq|pq|porq)\b/g, "por que"],
      // act. 55 (juez 2): «9060 xt de 16» es la de 16 GB; «placa para 1440p» es la placa de video
      [/(\b(?:rtx |gtx |rx )?\d{4}(?: ?(?:ti super|ti|super|xtx|xt|gre))?) (?:de|con) (8|12|16|20|24|32)\b(?! ?(?:gb|gigas?))(?! ?(?:de )?(?:ram|memoria))/g, "$1 $2gb"],   // solo el número suelto: «de 8gb» queda igual (ver noSuchModel)
      [/\bplaca\b(?! (de video|madre|base|de sonido|de red|wifi|mother))(?=.*\b(1080p?|1440p?|4k|2k|fps|jugar|juegos?|gamer|vram)\b)/g, "placa de video"], [/^(q|k)\b/, "que"], [/\b(q|k) (es|son|significa|onda|fuente|placa|ram|me|le|conviene)\b/g, "que $2"], [/\bxfa\b/g, ""]];
    const fixText = t => TYPOS.reduce((x, [re, to]) => x.replace(re, to), norm(t).replace(/[¿?¡!]+/g, " ").replace(/\s+/g, " ").trim());

    /* act. 54 (prueba a ciegas): la conversación recuerda el último procesador y la última placa de video nombrados */
    const REF = /\b(esa|ese|esta|este|eso|esas|esos|estas|estos|la misma|el mismo)\b|\ble (pongo|pondria|va|sirve|meto|agrego)\b|^y\b|\bpara (el|la) (micro|procesador|placa)\b|\bque (procesador|micro|cpu|fuente|mother|ram) (va|le va|le pongo|conviene|necesito)\b|volviendo|retomando/;
    function withContext(q) {
      const L = A.state.last || {};
      if (!L.cpu && !L.gpu) return q;
      if (hwGuess(q) || !REF.test(q) || /\btengo\b/.test(q)) return q;   // act. 55: «tengo un i5…, ¿qué le agrego?» habla de SU equipo
      { const m = q.match(/^y (?:la |el )?(ti|super|xtx|xt|gre)\b/); if (m && L.gpu) return "precio " + norm(L.gpu.name).replace(/ \d+ ?gb$/, "").replace(/ (ti|super|xtx|xt|gre)$/, "") + " " + m[1]; }   // «y la ti?»
      const wantsCpu = /\b(micro|procesador|cpu|mother|placa madre|motherboard|ram|memoria|ddr|socket|cooler|disipador|chipset)\b/.test(q) || (/\bplaca\b(?! de video)/.test(q) && L.kind === "mobo");
      const wantsGpu = /\b(placa de video|grafica|gpu|vram|fuente|placa)\b/.test(q);
      const h = wantsCpu && L.cpu ? L.cpu : wantsGpu && L.gpu ? L.gpu : L.kind === "cpu" || L.kind === "mobo" ? L.cpu || L.gpu : L.gpu || L.cpu;
      return h ? q + " " + norm(h.name) : q;
    }
    function remember(q) {
      const L = A.state.last = A.state.last || {};
      const c = C.hwCpu(q), gq = q.replace(/\b(ryzen|r)\s?[3579]\s?\d{4}\w*|\b(core\s+)?i[3579][\s-]?\d{4,5}\w*/g, " "), g = C.hwGpu(gq) || C.hwGpuX(gq) || ((hwGuess(gq, "gpu") || {}).k === "gpu" ? hwGuess(gq, "gpu").h : null);
      if (c) { L.cpu = c; L.kind = A.state.lastKind === "mobo" ? "mobo" : "cpu"; }
      if (g) { L.gpu = g; if (!c) L.kind = "gpu"; }
      A.state.lastKind = null;
    }

    /* ---- punto de entrada local ---- */
    A.local = (question0, ctx) => {
      const qc = withContext(fixText(question0));
      const r = localCore(qc, ctx);
      remember(qc);
      if (r && r.pick) [].concat(r.pick).filter(x => x && x.g).forEach(x => { if (!(A.state.picks || {})[x.cat] || x.cat !== "procesadores" || !x.soft) A.state.picks = Object.assign({}, A.state.picks, { [x.cat]: x }); });   // etapa 11: para «¿cuánto sale todo junto?»
      return r;
    };
    const localCore = (question0, ctx) => {
      ctx = ctx || {};
      const question = fixText(question0);
      const q = question;
      if (!q) return reply([P("Escribí tu pregunta y te ayudo.")], { basis: "none" });
      if (has(q, /^(hola|buenas|buen dia|buenas tardes|buenas noches|hey|que tal)\b/) && q.length < 25) return reply([P("¡Hola! Soy el asistente de KyraNoHard. Puedo explicarte términos técnicos, comparar productos, contarte qué datos tenemos de las tiendas y recomendarte un equipo. ¿Qué necesitás?")], { basis: "gen", follow: A.suggestions(ctx) });
      // actualización 41: «¿cómo se usa la web?» → guía rápida (js/guia.js abre cualquier enlace a «#guia»)
      if (has(q, /guia( rapida)?|tutorial|recorrido|primera vez|como (se )?(usa|uso|utiliza|funciona) (la|esta) (web|pagina|sitio)|como (se )?usa (kyranohard|esto)|no se (como )?usar/)) return reply([P("Tenemos una guía rápida que te muestra, sección por sección, para qué sirve cada parte de la web: Productos, Armado de PC, ¿Qué actualizar?, Encontrá tu equipo y Comparar hardware."), P("También la abrís cuando quieras desde «Guía rápida», al final de cada página.")], { basis: "app", links: [{ label: "Ver la guía rápida", href: "#guia" }] });
      const stores = Object.keys(STORE_ALIASES).filter(k => STORE_ALIASES[k].test(q));
      // act. 54: cortesía («gracias capo»): no es una pregunta nueva ni una respuesta al recomendador
      if (has(q, /^(muchas )?(gracias|grax|genial|buenisimo|joya|perfecto|barbaro|de diez|excelente|dale gracias|ok gracias|listo gracias)\b/) && q.split(" ").length <= 5) {
        return reply([P("¡De nada! Cuando quieras seguimos: preguntame por un producto, una comparación o un armado.")], { basis: "gen", follow: A.suggestions(ctx) });
      }
      if (has(q, UPG) || UPG2(q)) { A.state.rec = null; return upgradeHint(question); }
      if (ctx.section !== "armado" && has(q, /\bfuentes?\b/) && has(q, /\b(que|cual|conviene|necesito|recomend\w*|pongo|elijo|compro|uso|va|cuanto|precio|sale)\b/) && !has(q, /que es|para que sirve|fuente de alimentacion es|\d{3,4} ?w\b.*(precio|cuanto|sale)|(corsair|evga|seasonic|thermaltake|cooler master|gigabyte|msi|asus|xpg|be quiet) \w*\d/) && !(has(q, /\d{3,4} ?(w|watts?)\b/) && has(q, /alcanza|sirve|basta|suficiente|aguanta|banca|anda|funciona/))) {
        const ps = psuForGpu(q, question) || ((hwGuess(q) || {}).k === "gpu" ? null : psuGeneric(q)); if (ps) return ps;
      }
      // act. 54 (jueces): el recomendador solo sigue si la respuesta le aporta algo (uso, presupuesto, tipo…) y no es otra pregunta
      const isQuestion = has(q, /^(cuant|que |cual|como |donde|cuando|por que|es |son |tiene|trae|sirve|alcanza|conviene|me conviene|hay |puedo|necesito saber)/) || twoModels(q);
      if (A.state.rec) {
        const pr = parseRec(question);
        const feeds = pr.budget || pr.dunno || pr.res || ((pr.usos || pr.tipo || pr.vagueGaming) && !isQuestion);
        if (feeds && !has(q, OTHER) && !twoModels(q)) return recommend(question, ctx);
      }
      // act. 55 (juez 2): «¿y con 1.200.000?» después de una recomendación: mismo pedido, presupuesto nuevo
      if (!A.state.rec && A.state.lastRec && A.state.lastRec.usos && parseBudget(question) && q.split(" ").length <= 8 && !hwGuess(question)
        && has(q, /^(y |pero |y si |si )?(con|tengo|hasta|por|mi presupuesto|presupuesto|son|me alcanza|alcanza|cuento con|gastando)?\b/) && !has(q, OTHER) && !(parseRec(question).usos)) {
        const L = A.state.lastRec; A.state.rec = { usos: L.usos, tipo: L.tipo || undefined, res: L.res || undefined }; return recommend(question, ctx);
      }
      { const ad = advice(q); if (ad) return ad; }
      { const au = aboutUs(q); if (au) return au; }
      { const tt = totalCost(q); if (tt) return tt; }
      { const rf = recFollow(q); if (rf) return rf; }
      if (has(q, /\bcuotas?\b|sin interes/) && has(q, /\btiendas?\b/) && !hwGuess(question)) return storesWithInstallments();
      if (has(q, /^(que|qu[eé]) (es|son|significa)|para que sirve|explic|que diferencia|diferencia (entre|de)|vale la pena|no entiendo/) && !has(q, /diferencias? (entre|de) (estos|los dos|ambos)/) && !twoModels(q)) { const g = glossary(q); if (g) return g; }
      { const pm = premise(q); if (pm) return pm; }
      if (twoModels(q)) { const v = versus(question); if (v) return v; }
      { const ns = noSuchModel(q) || noSuchCpu(q); if (ns) return ns; }
      { const cf = caseFit(q, question); if (cf) return cf; }
      if ((has(q, /\bsata\b/) && has(q, /nvme|m\.?2/)) || has(q, /cooler.*am4.*am5|am4.*(cooler|disipador).*am5/)) { const g = glossary(q); if (g) return g; }
      { const vp = variantPrice(q, question); if (vp) return vp; }
      { const gp = gpuPlan(q, question); if (gp) return gp; }
      { const gm = gamingMonitor(q, question); if (gm) return gm; }
      { const ra = ramAdvice(q); if (ra) return ra; }
      if (has(q, /mas potente|mas poderos[ao]|la mejor placa|tope de gama|mas rapida que (tienen|hay)/) && has(q, /placa|video|gpu/)) { const sg = strongestGpu(); if (sg) return sg; }
      if (has(q, /etiqueta|verificado|estimado|pendiente de verif|sin datos|que significa (el|la) (cartel|marca)/)) return aboutTags();
      if (stores.length === 1 && (has(q, /precio|cuanto|sale|cuesta|vale|stock|tiene|tienen|hay|esta|venden|a cuanto/) || hwGuess(q.replace(STORE_ALIASES[stores[0]], " ")) || q.replace(STORE_ALIASES[stores[0]], " ").replace(/\b(y|en|de|del|la|el|los|las|que|tal|es|son|me|un|una|tienda|che)\b/g, " ").trim().length >= 4) && !has(q, /confiable|reputacion|opinion|opinan|que onda|como es|recomendable|anda bien|serio|envio|garantia|segur|estafa|direccion|telefono|contacto|donde queda|horario/)) { const ps = productAtStore(q, stores[0]); if (ps) return ps; }
      if (!stores.length && has(q, /(que|cual|en que|la) tienda|donde (esta|sale|lo|la|compro|consigo|conviene)/) && has(q, /barat|precio|conviene|sale|comprar?|consigo|esta/) && (exactModel(q) || hwGuess(q))) { const pr = aboutPrice(q.replace(/(cual es )?(en )?(que|cual|la) tienda( mas barata| esta| sale| la venden| conviene)?( para comprar)?|donde (esta|sale|compro|consigo|conviene)( comprar)?/g, " precio "), ctx); if (pr) return pr; }
      if (stores.length || has(q, /(que )?tiendas|donde (compro|conviene)|confiable|reputacion|opiniones de la tienda|(que|cual|en que) tienda|tienda (conviene|me conviene|es mejor|recomend)/)) {
        if (stores.length || has(q, /tiendas?|confiable|reputacion/)) return aboutStores(q, stores);
      }
      if (has(q, /(precios?|datos|catalogo|informacion|pagina|web)\b.*actualiz|actualiz\w*\b.*(precios?|datos|catalogo)|desactualiz|cuando se actualiz|que tan viejo|datos viejos|frescos|cada cuanto/)) return reply([P(A.freshness().text), P(stale())], { basis: "app" });
      if (has(q, /peso|pesa|bateria|autonomia|medidas|liviana|ampliable|garantia/) && (has(q, /notebook|laptop/) || A.ctxGroups(ctx).some(g => g.category === "notebooks") || A.findProducts(question).some(g => g.category === "notebooks"))) return aboutNotebook(question, ctx);
      if (has(q, /^(que|qu[eé]) (es|son|significa)|para que sirve|explic|diferencia (entre|de)|vale la pena|no entiendo/) && !has(q, /diferencias? (entre|de) (estos|los dos|ambos)/)) { const g = glossary(q); if (g) return g; }
      if (ctx.section === "comparar" && has(q, /diferenc|resum|compar|cual (conviene|es mejor|gana|elijo)|conclusi|quien gana|cual me|que me conviene|que dato|falta/)) return comparison(ctx);
      if (ctx.section === "armado" && has(q, /fuente|procesador|que necesito|cuanto cuesta|total|minim|sugerid|recomendad|esta placa|compatib/)) return armadoCtx(ctx);
      if (ctx.section === "encontra" && has(q, /por que|como funciona|que respond|mis respuestas|que me falta/)) {
        const an = ctx.answers || {}; return reply([P("Las recomendaciones salen de lo que respondiste:"), UL([`Usos: ${(an.usos || []).join(", ") || "sin elegir"}`, `Tipo: ${an.tipo || "sin definir"}`, `Presupuesto: ${an.budget ? CT.ARS(an.budget) : "sin definir"}`]), P("Cuanto más completes, más ajustadas son las opciones. Cada una indica qué datos faltan.")], { basis: "app" });
      }
      { const fc = forCpu(q, question); if (fc) return fc; }
      if (!has(q, /\bcuotas?\b|sin interes/)) { const sf = specFacts(q, question); if (sf) return sf; }
      { const pf = productFacts(q, question, ctx); if (pf) return pf; }
      { const ps = psuForGpu(q, question); if (ps) return ps; }
      if (!A.state.rec) { const pa = pieceAdvice(q, question); if (pa) return pa; }
      if (has(q, /\bcuotas?\b|sin interes|financ/)) return installments(q, question, ctx);
      if (has(q, /bajo (de )?precio|subio|historial|evolucion|minimo historico|conviene (comprar|esperar)|esperar (a|que)|va a bajar|precio (anterior|historico)/)) return history(q, question, ctx);
      if (has(q, /\bvs\.?\b|versus|\bcontra\b/) || has(q, /^(compar\w*|diferencias? entre|cual es mejor|que es mejor|que conviene)\b.+\b(con|y|o)\b/) || has(q, /\S\s+o\s+(el |la )?\S.*(cual|que) (es )?(mejor|conviene|me conviene|rinde mas|elijo)/)) { const v = versus(question); if (v) return v; }
      const shortModelPrice = hwGuess(question) && has(q, /\bprecio\b|\bcuanto\b|\bsalen?\b|\bcuestan?\b|\bvalen?\b|a cuanto/) && q.split(" ").length <= 9 && !has(q, /\bpc\b|notebook|combo|\+/);
      if ((has(q, /mas barat|\bbarat[oa]s?\b|mas economic|menor precio|lo barato|economic[oa]s?\b|mejor precio|precio mas bajo|precio minimo|mas conveniente de precio/) || shortModelPrice) && !has(q, /tienda/)) { const ch = cheapest(q, question, shortModelPrice && !has(q, /barat|economic|menor precio|mejor precio|precio mas bajo|precio minimo/)); if (ch) return ch; }
      if (has(q, /compatib|va con|funciona con|entra en|sirve con/)) return compat();
      if (has(q, /recomend|que (compro|me conviene|notebook|pc|placa|procesador)|quiero (una|un|jugar|armar|comprar) |quiero jugar|busco jugar|\bjugar\b|busco (una|un) |necesito (una|un) |armame|me armo|presupuesto|para (jugar|estudiar|trabajar|programar|editar)/)
        || (parseBudget(question) && has(q, /\b(pc|computadora|compu|notebook|equipo|gamer|maquina)\b/))
        || (parseBudget(question) && (has(q, /\bjueg|\bjuga/) || USO_WORDS.some(([re]) => re.test(q))) && !hwGuess(question))   // act. 55: «fortnite y warzone, tengo 1 palo»
        || (has(q, /\bnotebook|laptop/) && USO_WORDS.some(([re]) => re.test(q)))) return recommend(question, ctx);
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

    /* ---- etapa 11: intérprete con IA (opcional, Cloudflare Workers AI) ----
       La IA NO responde: solo reescribe el mensaje para que se entienda solo («y la ti?» → «cuánto sale la rtx 5060 ti»).
       Los precios, el stock y los datos los sigue armando el motor de reglas con el catálogo. Si la IA no está, tarda o
       se agotó el cupo gratuito, el asistente sigue igual que antes, sin avisos. */
    A.aiDown = false;
    A.interpret = async (question, history) => {
      if (!A.endpoint || A.aiDown) return null;
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null, to = ctrl && setTimeout(() => ctrl.abort(), 7000);
      try {
        const r = await (opts.fetch || root.fetch)(A.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl && ctrl.signal,
          body: JSON.stringify({ q: String(question).slice(0, 300), history: (history || []).slice(-6).map(h => h.r === "assistant"
            ? { r: "assistant", c: String(h.c || "").replace(/\s+/g, " ").match(/^.*?(?=\.\s|:\s(?!\$)|$)/)[0].slice(0, 160) }   // de la respuesta, solo el encabezado: los nombres de productos de la lista confunden a la IA
            : { r: "user", c: String(h.c || "").slice(0, 200) }) }) });
        if (r.status === 404 || r.status === 405 || r.status === 503) { A.aiDown = true; return null; }   // no está desplegada: no se vuelve a intentar en esta visita
        if (!r.ok) return null;
        const j = await r.json(); const q = j && typeof j.q === "string" ? j.q.trim() : "";
        return q && q.length <= 300 && norm(q) !== norm(question) ? q : null;
      } catch { return null; } finally { if (to) clearTimeout(to); }
    };

    A.HIST = data.HIST || null;
    A.ask = async (question, ctx, history) => {
      // el widget agrega la pregunta actual al historial antes de llamar: se la saca para mandar solo lo anterior
      const prev = (history || []).slice(); if (prev.length && prev[prev.length - 1].r === "user" && prev[prev.length - 1].c === String(question).slice(0, 300)) prev.pop();
      let q = question, via = null;
      const keep = /todo junto|en total|\btotal\b|sumame|sumado/.test(fixText(question));   // el total lo resuelven las reglas con lo visto en la charla
      const social = keep || /^(hola|buenas|buen dia|buenas (tardes|noches)|hey|chau|adios|nos vemos|(muchas )?gracias|grax|genial|joya|perfecto|barbaro|de diez|excelente|ok|dale|listo|buenisimo)\b/.test(fixText(question)) && fixText(question).split(" ").length <= 6;
      const fx = fixText(question), selfOk = fx.split(" ").length >= 5 && !REF.test(fx) && !/^(y|e|pero|entonces|che|o sea|osea|bueno y)\b/.test(fx) && !/\b(las dos|los dos|ambas|ambos|todo junto|eso|esos|esas)\b/.test(fx)
        && (!!hwGuess(question) || /\b(placas? de video|procesador|micro|mother|motherboard|memoria|ram|ddr[45]|fuente|ssd|disco|nvme|monitor|notebook|gabinete|cooler)\b/.test(fx));
      if (!social && !selfOk && prev.some(h => h.r === "user")) { const iq = await A.interpret(question, prev); if (iq) { q = iq; via = iq; } }   // en una conversación, la IA aclara a qué se refiere
      if (!A.HIST && opts.loadHistory && /bajo (de )?precio|subio|historial|evolucion|minimo historico|conviene (comprar|esperar)|esperar (a|que)|va a bajar|precio (anterior|historico)/.test(norm(q))) {
        try { A.HIST = await opts.loadHistory(); } catch { A.HIST = null; }
      }
      let l = A.local(q, ctx);
      if (!l && via) l = A.local(question, ctx);   // la versión de la IA no se entendió: se prueba la original
      if (!l && !via && !social) { const iq = await A.interpret(question, prev); if (iq) { via = iq; l = A.local(iq, ctx); } }   // pregunta suelta que las reglas no entendieron
      if (l) { if (via) l.understood = via; return l; }
      const near = A.findProducts(q, 2);
      return reply([P("No tengo ese dato y prefiero no inventarlo."), P("Puedo ayudarte con: precios y stock del catálogo, fichas de notebooks (peso, medidas, garantía), reputación verificada de las tiendas, explicaciones de términos técnicos y recomendaciones según tu uso y presupuesto."),
        near.length ? P("¿Quizás buscabas: " + near.map(g => g.name.slice(0, 50)).join(" · ") + "?") : P("")], { basis: "none", follow: A.suggestions(ctx), understood: via || undefined });
    };
    A.BASIS = BASIS;
    return A;
  };

  /* ---------------- datos livianos del widget ---------------- */
  /* auditoría 18/12 · K7: el asistente bajaba data/products.json entero (2,9 MB comprimido, 20 MB al abrirse) aunque las
     páginas ya tienen un catálogo liviano. El widget usa data/cat/_lista.json (el mismo de «Productos»: los mismos
     productos y ofertas, con precios, stock, cuotas y cambios, sin enlaces a las tiendas ni claves de historial; ~2,1 MB
     y 12 MB). Las respuestas son las mismas (se probó pregunta por pregunta); lo que falta se completa solo si hace falta:
     - enlaces: cada oferta lleva la marca «kn-oferta:<id>#<n>»; si una respuesta trae ese botón, antes de mostrarla se
       busca el enlace real en la parte del catálogo del producto (data/p512/NN.json, ~15 KB). Si no está, va a la ficha.
     - historial («¿bajó de precio?»): como antes, products.json + history.json, y se completan las ofertas.
     Respaldo: si no está el liviano, products.json como antes. */
  CT.assistLight = {
    LK: "kn-oferta:",
    mark(l) {   // devuelve la lista de productos del liviano con la marca de enlace en cada oferta, o null
      if (!l || !Array.isArray(l.g) || !l.g.length) return null;
      for (const g of l.g) (g.offers || []).forEach((o, i) => { if (!o.url) o.url = "kn-oferta:" + g.id + "#" + i; });
      return l.g;
    },
    isLight: PR => Array.isArray(PR) && PR.some(g => (g.offers || []).some(o => String(o.url || "").startsWith("kn-oferta:"))),
    // misma cuenta que DET.shardUrl (js/detail.js) y build_data.shard_of
    shardUrl: id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return "data/p512/" + String(h % 512).padStart(2, "0") + ".json"; },
    match: (lo, i, full) => full && Array.isArray(full.offers) ? (full.offers[i] && full.offers[i].store === lo.store ? full.offers[i] : full.offers.find(x => x.store === lo.store && CT.price(x) === CT.price(lo))) : null,
    fill(PR, full) {   // completa enlaces y claves de historial de las ofertas livianas con las del catálogo completo
      if (!Array.isArray(PR) || !Array.isArray(full)) return;
      const by = new Map(full.map(g => [g.id, g]));
      for (const g of PR) (g.offers || []).forEach((o, i) => { const f = CT.assistLight.match(o, i, by.get(g.id)); if (f) { if (f.url) o.url = f.url; if (f.k) o.k = f.k; } });
    },
    async fixLinks(a, PR, getPart) {   // cambia las marcas de los botones por el enlace real (o la ficha del producto)
      const ls = (a && a.links || []).filter(l => l && typeof l.href === "string" && l.href.startsWith("kn-oferta:")); if (!ls.length) return;
      await Promise.all(ls.map(async l => {
        const m = /^kn-oferta:(.+)#(\d+)$/.exec(l.href), id = m ? m[1] : "", i = m ? +m[2] : -1;
        const lg = PR && PR.find(x => x.id === id), lo = lg && lg.offers[i];
        let part = null; try { part = id ? await getPart(id) : null; } catch { }
        const f = lo ? CT.assistLight.match(lo, i, part && part.g && part.g[id]) : null;
        const real = f && /^https?:\/\//.test(f.url || "") ? f.url : null;
        if (real && lo) lo.url = real;
        l.href = real || fURL(id);
      }));
    },
  };

  /* ---------------- widget (solo navegador) ---------------- */
  const CSS = `
#ctas-btn{position:fixed;right:16px;bottom:16px;z-index:9998;display:flex;align-items:center;gap:8px;padding:13px 18px;border:0;border-radius:999px;background:#2a56d8;color:#fff;font:600 15px var(--font);cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}
#ctas-btn:focus-visible,#ctas-p button:focus-visible,#ctas-p input:focus-visible,#ctas-p a:focus-visible{outline:3px solid var(--acc,#2556d9);outline-offset:2px;box-shadow:none}#ctas-h button:focus-visible{outline-color:var(--card,#fff);outline-offset:1px}
#ctas-p{position:fixed;right:16px;bottom:16px;z-index:9999;width:min(380px,calc(100vw - 32px));height:min(560px,calc(100dvh - 32px));display:none;flex-direction:column;background:var(--card,#fff);color:var(--tx,#16191f);border:1px solid var(--line,#e3e6ea);border-radius:14px;box-shadow:0 10px 36px rgba(0,0,0,.3);font:16px/1.5 var(--font);overflow:hidden}
#ctas-p.open{display:flex}#ctas-p.min{height:auto}#ctas-p.min #ctas-body,#ctas-p.min #ctas-form,#ctas-p.min #ctas-chips{display:none}
#ctas-h{display:flex;align-items:center;gap:8px;padding:10px 12px;background:var(--acc,#1f6feb);color:var(--card,#fff)}#ctas-h b{flex:1}
#ctas-h button{background:rgba(255,255,255,.18);border:0;color:inherit;border-radius:999px;width:36px;height:36px;font-size:18px;font-weight:700;cursor:pointer}
#ctas-mode{font-size:13px;padding:6px 12px;background:var(--soft,#eef0f3);color:var(--mut,#6a7280);border-bottom:1px solid var(--line,#e3e6ea)}
#ctas-body{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
.ctas-m{max-width:92%;padding:8px 11px;border-radius:12px;word-wrap:break-word}.ctas-m p{margin:0 0 6px}.ctas-m p:last-child{margin:0}.ctas-m ul{margin:4px 0 6px;padding-left:18px}
.ctas-u{align-self:flex-end;background:var(--acc,#1f6feb);color:var(--card,#fff)}.ctas-b{align-self:flex-start;background:var(--soft,#eef0f3)}
.ctas-src{display:block;margin-top:6px;font-size:13px;color:var(--mut,#6a7280)}.ctas-und{margin:0 0 6px;font-style:italic}
#ctas-chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 8px}
#ctas-chips button{border:1px solid var(--line,#e3e6ea);background:var(--card,#fff);color:var(--tx,#16191f);border-radius:999px;padding:8px 12px;font:inherit;font-size:14px;cursor:pointer}
#ctas-form{display:flex;gap:6px;padding:10px;border-top:1px solid var(--line,#e3e6ea)}
#ctas-form input{flex:1;min-width:0;padding:10px;border:1px solid var(--line,#e3e6ea);border-radius:8px;background:var(--card,#fff);color:var(--tx,#16191f);font:inherit}
#ctas-form button{padding:0 14px;border:0;border-radius:8px;background:var(--acc,#1f6feb);color:var(--card,#fff);font-weight:600;cursor:pointer}
.ctas-a a{display:inline-block;margin:4px 8px 0 0;font-weight:600}
@media(max-width:560px){#ctas-p{left:0;right:0;bottom:0;width:auto;height:min(78dvh,640px);border-radius:14px 14px 0 0;padding-bottom:env(safe-area-inset-bottom,0px)}#ctas-btn{right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:48px;height:48px;padding:0;justify-content:center}#ctas-btn .lb{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}#ctas-btn svg{width:22px;height:22px}}
#ctas-btn:active{transform:scale(.96)}#ctas-body{overscroll-behavior:contain}
@media(pointer:coarse){#ctas-h button{width:44px;height:44px}#ctas-chips button,#ctas-form button{min-height:44px}}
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
      /* auditoría 18/12 · K7: ver CT.assistLight (más arriba). Datos livianos, enlaces y claves de historial a pedido. */
      const AL = CT.assistLight;
      let PR0 = null, FULLP = null;
      const fullHist = () => FULLP || (FULLP = Promise.all([j("data/products.json", []), j("data/history.json", null)]).then(([pr, h]) => { AL.fill(PR0, pr); return h; }));
      const fixLinks = a => AL.fixLinks(a, PR0, id => j(AL.shardUrl(id), null));
      const load = () => loading || (loading = (async () => {
        await ensureScripts();
        const [HW, PR, META, SPECS, STORES, CFG] = cfg.data ? [cfg.data.HW, cfg.data.PR, cfg.data.META, cfg.data.SPECS, cfg.data.STORES, cfg.data.CFG]
          : await Promise.all([j("data/hardware.json", null), j("data/cat/_lista.json", null).then(l => AL.mark(l) || j("data/products.json", [])), j("data/meta.json", {}), j("data/specs.json", null), j("data/stores.json", null), j("data/config.json", {})]);
        if (!HW) throw new Error("no se pudo cargar la base de hardware");
        PR0 = AL.isLight(PR) ? PR : null;
        let st = {}; try { st = JSON.parse(sessionStorage.getItem("ctas-state") || "{}"); } catch { }
        eng = CT.makeAssistant({ HW, PR, META, SPECS, STORES, CFG }, { state: st, loadHistory: () => PR0 ? fullHist() : j("data/history.json", null) });   // act. 49: historial solo si se pregunta
        // etapa 11: en el dominio del sitio, el intérprete con IA vive en /api/asistente (Cloudflare). Solo se usa si responde.
        if (!eng.endpoint && /(^|\.)kyranohard\.com\.ar$/.test(location.hostname)) {
          const ok = await (async () => { try { const r = await fetch("/api/asistente", { cache: "no-store" }); return r.ok && (await r.json()).ok === true; } catch { return false; } })();
          if (ok) eng.endpoint = "/api/asistente";
        }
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
        const d = document.createElement("div"); d.className = "ctas-m " + (who === "u" ? "ctas-u" : "ctas-b");
        if (who === "u") d.textContent = m; else {
          d.innerHTML = (m.understood ? `<span class="ctas-src ctas-und">Entendí: «${esc(m.understood)}»</span>` : "") + m.blocks.map(b => b.t === "ul" ? "<ul>" + b.items.map(i => "<li>" + esc(i) + "</li>").join("") + "</ul>" : b.text ? "<p>" + esc(b.text) + "</p>" : "").join("") +
            (m.links.length ? '<div class="ctas-a">' + m.links.filter(l => l.href && l.href !== "#").map(l => `<a href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener nofollow"' : ""}>${esc(l.label)}</a>`).join("") + "</div>" : "") +
            `<span class="ctas-src">${esc(eng ? eng.BASIS[m.basis] || "" : "")}</span>`;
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
          const a = await e.ask(text, c, history); await fixLinks(a); wait.remove(); render(a, "b"); setChips(a.follow && a.follow.length ? a.follow : e.suggestions(c));
          history.push({ r: "assistant", c: a.blocks.map(b => b.text || (b.items || []).join("; ")).join(" ").slice(0, 300) });
          try { sessionStorage.setItem("ctas-state", JSON.stringify(e.state)); } catch { }
        } catch (err) { wait.remove(); render({ blocks: [P("No pude cargar los datos del catálogo (" + err.message + "). Probá recargar la página.")], links: [], basis: "none", src: "error" }, "b"); }
      };
      const open = async () => {
        p.classList.add("open"); p.classList.remove("min"); btn.style.display = "none"; btn.setAttribute("aria-expanded", "true");
        if (!body.children.length) {
          mode.textContent = "Cargando…";
          const slot = document.createElement("div"); slot.className = "ctas-m ctas-b"; slot.textContent = "Cargando…"; body.appendChild(slot);   // act. 51: el saludo queda primero
          try { const e = await load(); mode.textContent = e.endpoint ? "Precios y datos del catálogo. En las conversaciones, una IA (Cloudflare) interpreta a qué te referís; no escribas datos personales." : "Asistente local con reglas y datos del catálogo. No usa IA generativa y no envía tus datos a ningún servicio."; render(e.local("hola", ctx()), "b", slot); if (body.children.length === 1) setChips(e.suggestions(ctx())); }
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
