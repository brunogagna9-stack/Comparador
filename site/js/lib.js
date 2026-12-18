/* KyraNoHard · núcleo compartido (precios, especificaciones, armado de PC).
   Se usa desde el navegador (window.CT) y desde las pruebas en Node (require). */
(function (root) {
  "use strict";
  const CT = {};

  /* ---------- utilidades ---------- */
  // act. 57: armar.json llega como {v, items} y sin «id» cuando es el nombre en minúsculas y guiones (search_slug en
  // build_data.py). Devuelve la lista con los ids completos, o null si no sirve (la página usa products.json).
  CT.slug = name => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  CT.unpack = d => { const a = Array.isArray(d) ? d : d && Array.isArray(d.items) ? d.items : null; if (!a || !a.length) return null;
    for (const g of a) if (!g.id) g.id = CT.slug(g.name); return a; };
  CT.esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /* Comparaciones guardadas en el navegador: una por tipo de producto («comparar»: {categoría: [ids]}), hasta 4 cada una.
     Así se pueden mandar procesadores y placas de video desde Productos sin mezclarlos: cada tipo es su propia comparación. */
  // nombre de una categoría aunque la página no cargue compare.js (que define CT.CATS)
  CT.catName = k => (CT.CATS && CT.CATS[k]) || ({ "placas-de-video": "Placas de video", procesadores: "Procesadores", motherboards: "Placas madre", "memorias-ram": "Memorias RAM",
    almacenamiento: "SSD y discos", fuentes: "Fuentes", gabinetes: "Gabinetes", refrigeracion: "Refrigeración", monitores: "Monitores", notebooks: "Notebooks",
    "pcs-armadas": "PC armadas", mouses: "Mouse", teclados: "Teclados", auriculares: "Auriculares" })[k] || String(k || "").replace(/-/g, " ");
  CT.CMP_MAX = 4;
  CT.cmp = {
    all() { try { const v = JSON.parse(localStorage.getItem("comparar") || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } },
    save(v) { try { localStorage.setItem("comparar", JSON.stringify(v)); } catch (e) { } },
    list(cat) { return (this.all()[cat] || []).slice(0, CT.CMP_MAX); },
    has(id, cat) { return this.list(cat).includes(id); },
    set(cat, ids) { const v = this.all(); if (ids.length) v[cat] = ids.slice(0, CT.CMP_MAX); else delete v[cat]; this.save(v); },
    /* agrega o quita; devuelve {on, n, full} */
    toggle(id, cat) { const l = this.list(cat), i = l.indexOf(id);
      if (i >= 0) { l.splice(i, 1); this.set(cat, l); return { on: false, n: l.length, full: false }; }
      if (l.length >= CT.CMP_MAX) return { on: false, n: l.length, full: true };
      l.push(id); this.set(cat, l); return { on: true, n: l.length, full: false }; },
    count() { return Object.values(this.all()).reduce((a, l) => a + (Array.isArray(l) ? l.length : 0), 0); },
  };
  // act. 45: un solo formateador (toLocaleString arma uno nuevo en cada llamada: ~37 veces más lento en el celular)
  const NF = typeof Intl !== "undefined" ? new Intl.NumberFormat("es-AR") : null;
  CT.ARS = n => "$" + (NF ? NF.format(Math.round(n)) : Math.round(n).toLocaleString("es-AR"));
  CT.price = o => o.price_cash ?? o.price_list;
  /* Revisión 16/12/2026 · costo real de las cuotas: cuántas, de cuánto, el total y cuánto más que el efectivo.
     Nunca dice «sin interés» si el total pasa el precio de contado (las tiendas lo calculan sobre el de lista).
     o.cuotas es el texto de la tienda («6 cuotas sin interés de $ 49.900»); si no hay, se usa la regla de la tienda (config). */
  CT.cuotas = (o, cfgStore) => {
    let n = 0, v = 0;
    const m = o.cuotas && String(o.cuotas).match(/(\d+)\s*cuotas?\b.*?\$\s*([\d.]+(?:,\d+)?)/i);
    if (m) { n = +m[1]; v = +m[2].replace(/\./g, "").replace(",", "."); }
    else if (!o.cuotas && cfgStore && cfgStore.cuotas && cfgStore.cuotas.n && o.price_list) { n = cfgStore.cuotas.n; v = o.price_list / n; }
    if (!n || !v) return o.cuotas ? { txt: String(o.cuotas) } : null;
    const total = n * v, cash = o.price_cash || o.price_list, rec = cash ? Math.round((total / cash - 1) * 100) : 0;
    const sin = rec <= 0 && (/sin inter/i.test(o.cuotas || "") || (!o.cuotas && cfgStore.cuotas.sin_interes));
    return { n, v, total, rec, txt: `${n} cuotas${sin ? " sin interés" : ""} de ${CT.ARS(v)}`, extra: rec > 0 ? `total ${CT.ARS(total)}, ${rec}% más que en efectivo` : rec < 0 ? `total ${CT.ARS(total)}` : "" };
  };
  /* Números de página para el paginador: siempre la primera y la última, la actual con sus vecinas, y "…" en los saltos. */
  CT.pageList = (cur, total) => {
    if (total <= 1) return [1];
    const keep = new Set([1, total, cur - 1, cur, cur + 1]);
    if (cur <= 3) { keep.add(2); keep.add(3); keep.add(4); }
    if (cur >= total - 2) { keep.add(total - 1); keep.add(total - 2); keep.add(total - 3); }
    const out = []; let last = 0;
    [...keep].filter(n => n >= 1 && n <= total).sort((a, b) => a - b).forEach(n => {
      if (n - last === 2) out.push(last + 1); else if (n - last > 2) out.push("…");
      out.push(n); last = n;
    });
    return out;
  };
  CT.up50 = x => Math.ceil(x / 50) * 50;
  CT.RES = ["1080p", "1440p", "4K"];
  const rxm = (m, x) => { const a = new RegExp(m, "i"), b = x ? new RegExp(x, "i") : null; return n => a.test(n) && !(b && b.test(n)); };
  CT.rxm = rxm;
  const num = s => s == null ? null : parseFloat(String(s).replace(",", "."));

  /* ---------- especificaciones leídas del TÍTULO de la tienda ----------
     Son datos "pendientes de verificar": la tienda los escribió, no los comprobamos contra la ficha. */
  const NOT_PC = /\b(cable|adaptador|soporte|riser|kit de herramientas|funda|bolso|mochila|combo)\b/i;
  CT.NOT_PC = NOT_PC;

  function vramOf(name) {
    const m = name.match(/(?<![\d.])(\d{1,2})\s?gb/i) || name.match(/(?<![\d.])(\d{1,2})g\b(?!\s?(hz|bps))/i);   // act. 53: «OC 8G» = 8 GB
    return m && [2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32, 48].includes(+m[1]) ? +m[1] : null;
  }
  CT.vramOf = vramOf;
  /* Nombre limpio para reconocer el modelo: sin ™ ® ©, «16G» = «16GB», «1030GT» = «GT 1030», «G210» = «GT 210». */
  const hwName = n => String(n || "").replace(/[™®©]/g, " ").replace(/\s+/g, " ");
  // solo para placas de video: «16G» = «16GB», «1030GT» = «GT 1030», «G210» = «GT 210» (en procesadores «5600GT» es otra cosa)
  const gpuName = n => hwName(n).replace(/\b(\d{1,2})\s?G\b(?![bB])/g, "$1GB").replace(/\b(1030|710|730|740|610)\s?GT\b/i, "GT $1").replace(/\bG(210|710|730)\b/i, "GT $1");
  CT.hwName = hwName; CT.gpuName = gpuName;

  function capacity(txt) { // devuelve GB
    const m = txt.match(/(\d+(?:[.,]\d+)?)\s?(tb|gb)\b/i);
    return m ? Math.round(num(m[1]) * (m[2].toLowerCase() === "tb" ? 1000 : 1)) : null;
  }

  function ramSpec(n) {
    const out = { ddr: null, gb: null, mods: null, mhz: null, cl: null, laptop: /so-?\s?dimm|notebook|laptop|portatil/i.test(n) };   // act. 54: «so-dimm» también
    const d = n.match(/ddr([2345])/i); if (d) out.ddr = "DDR" + d[1];
    const k = n.match(/(\d+)\s?x\s?(\d+)\s?gb/i);
    if (k) { out.mods = +k[1]; out.gb = +k[1] * +k[2]; }
    else { const t = n.match(/(\d+)\s?gb/i); if (t) { out.gb = +t[1]; out.mods = 1;
      // «32GB 2X16»: módulos sin «GB» en el segundo número; solo si la cuenta da el total del título
      const x = n.match(/\b([248])\s?x\s?(\d{1,2})\b/i); if (x && +x[1] * +x[2] === out.gb) out.mods = +x[1]; } }
    const mh = n.match(/(\d{3,5})\s?(?:mhz|mt\/?s)\b/i) || n.match(/ddr[45][- ](\d{4})\b/i); if (mh) out.mhz = +mh[1];
    const cl = n.match(/\bcl\s?-?(\d{2})\b/i); if (cl) out.cl = +cl[1];
    if (out.mhz && out.cl) out.lat = Math.round(out.cl * 2000 / out.mhz * 10) / 10; // latencia real en ns
    return out;
  }
  function storageSpec(n) {
    const o = { kind: null, gb: capacity(n), iface: null, gen: null, mbs: null };
    if (/\bssd\b|s[oó]lido/i.test(n)) o.kind = "SSD";
    else if (/\bhdd\b|r[ií]gido|\brpm\b/i.test(n)) o.kind = "HDD";
    else if (/micro ?sd|sdxc|sdhc|pendrive|usb/i.test(n)) o.kind = "Memoria flash";
    if (/nvme|pci-?e|gen ?[345]/i.test(n)) o.iface = "NVMe (M.2)";
    else if (/m\.2/i.test(n)) o.iface = "M.2 (sin especificar)";
    else if (/sata/i.test(n)) o.iface = "SATA";
    const g = n.match(/gen\s?([345])/i); if (g) o.gen = "PCIe " + g[1] + ".0";
    const sp = n.match(/(\d{3,5})\s?mb\/s/i); if (sp) o.mbs = +sp[1];
    if (!o.iface && o.kind === "Memoria flash") { const u = n.match(/uhs-?(i{1,2})\b|usb[ -]?(3\.\d|c)\b/i); if (u) o.iface = u[1] ? "UHS-" + u[1].toUpperCase() : "USB " + u[2].toUpperCase(); }
    const rpm = n.match(/(\d{4,5})\s?rpm/i); if (rpm) o.rpm = +rpm[1];
    // la generación PCIe solo existe en discos NVMe: en SATA, discos rígidos y memorias flash "no aplica"
    const ext = /externo|port[aá]til|usb|micro ?sd/i.test(n);
    if (!o.iface && ext && /externo|port[aá]til/i.test(n) && /usb|tipo[ -]?c|type[ -]?c/i.test(n)) o.iface = "USB (externo)";
    o.genNA = o.kind === "HDD" || o.kind === "Memoria flash" || o.iface === "SATA" || ext;
    o.external = /externo|port[aá]til|usb|micro ?sd/i.test(n);
    return o;
  }
  const CERT = { white: 1, bronze: 2, silver: 3, gold: 4, platinum: 5, titanium: 6 };
  /* act. 55: fabricantes de fuentes conocidos (con reseñas independientes y garantía oficial en el país en la mayoría de los
     casos). No es una garantía de calidad de cada modelo: sirve para no elegir una genérica cuando la diferencia es chica. */
  const PSU_BRAND = /\b(corsair|seasonic|be ?quiet|evga|msi|cooler ?master|thermaltake|gigabyte|aorus|asus|xpg|adata|nzxt|antec|fsp|lian ?li|deepcool|gamer ?storm|montech|super ?flower|silverstone|fractal|phanteks|cougar)\b/i;
  CT.psuBrand = n => PSU_BRAND.test(n || "");
  function psuSpec(n) {
    const ws = [...n.matchAll(/(\d{3,4})\s?w\b/gi)].map(m => +m[1]).filter(x => x >= 150 && x <= 2000);
    // act. 55: también «80+ Bronze» y los nombres en castellano («80 Plus Bronce», «Blanco»), que antes quedaban sin certificación o como White
    const w = ws.length ? [Math.min(...ws)] : null, c = n.match(/80\s?(?:\+\s?plus|\+|plus)\s?(?:(white|blanc[oa]|bronze|bronce|silver|plata|gold|oro|platinum|platino|titanium|titanio)\b)?/i);
    const cy = !c && n.match(/cybenetics\s?(bronze|silver|gold|platinum|titanium|diamond)/i);
    const CERT_ES = { blanco: "white", blanca: "white", bronce: "bronze", plata: "silver", oro: "gold", platino: "platinum", titanio: "titanium" };
    const cert = c ? (c[1] ? CERT_ES[c[1].toLowerCase()] || c[1].toLowerCase() : "white") : null;
    return { w: w ? w[0] : null, wMany: ws.length > 1 && new Set(ws).size > 1, cert, certRank: cert ? CERT[cert] : null, cyb: cy ? "Cybenetics " + cy[1][0].toUpperCase() + cy[1].slice(1).toLowerCase() : null, modular: /modular/i.test(n) && !/no modular|semi/i.test(n), semi: /semi[- ]?modular/i.test(n),
      atx3: (n.match(/atx\s?3\.\d/i) || [null])[0], bulk: /bulk/i.test(n) };
  }
  const CHIPSETS = "a320 b350 x370 x470 h310 b360 h370 z370 b365 z390 h410 b460 h470 z490 h670 h770 a520 b450 b550 x570 a620 b650 b650e x670 x670e b840 b850 x870 x870e h510 b560 z590 h610 b660 b760 z690 z790 h810 b860 z890".split(" ");
  const CHIP_SOCKET = { a620: "AM5", b650: "AM5", b650e: "AM5", x670: "AM5", x670e: "AM5", b840: "AM5", b850: "AM5", x870: "AM5", x870e: "AM5",
    a320: "AM4", a520: "AM4", b450: "AM4", b550: "AM4", x570: "AM4", h610: "LGA1700", b660: "LGA1700", b760: "LGA1700", z690: "LGA1700", z790: "LGA1700",
    h810: "LGA1851", b860: "LGA1851", z890: "LGA1851", h510: "LGA1200", b560: "LGA1200", z590: "LGA1200",
    b350: "AM4", x370: "AM4", x470: "AM4", h410: "LGA1200", b460: "LGA1200", h470: "LGA1200", z490: "LGA1200", h670: "LGA1700", h770: "LGA1700",
    h310: "LGA1151", b360: "LGA1151", h370: "LGA1151", z370: "LGA1151", b365: "LGA1151", z390: "LGA1151" };
  function moboSpec(n) {
    const o = { socket: null, chipset: null, ddr: null, form: null, wifi: /wi-?fi|wifi/i.test(n) };
    if (/\bam5\b/i.test(n)) o.socket = "AM5"; else if (/\bam4\b/i.test(n)) o.socket = "AM4";
    else if (/1851/.test(n)) o.socket = "LGA1851"; else if (/1700/.test(n)) o.socket = "LGA1700"; else if (/1200/.test(n)) o.socket = "LGA1200";
    const t = n.toLowerCase().match(/\b([abxhz]\d{3}e?)(?=[a-z\-\/ ]|$)/g);
    if (t) o.chipset = (t.map(x => x.toUpperCase()).find(x => CHIPSETS.includes(x.toLowerCase())) || null);
    if (!o.chipset) { const m = n.match(/\b([ABXHZ]\d{3}E?)M?\b/i); if (m && CHIPSETS.includes(m[1].toLowerCase())) o.chipset = m[1].toUpperCase(); }
    if (!o.socket && o.chipset) o.socket = CHIP_SOCKET[o.chipset.toLowerCase()] || null; // deducido del chipset
    const d = n.match(/ddr([45])/i) || n.match(/\bd([45])\b/i); if (d) o.ddr = "DDR" + d[1];
    else if (o.socket) { const only = { AM4: "DDR4", LGA1200: "DDR4", LGA1151: "DDR4", AM5: "DDR5", LGA1851: "DDR5" }[o.socket]; if (only) { o.ddr = only; o.ddrBySocket = true; } }
    if (/mini[- ]?itx|\bitx\b|\b[abxhz]\d{3}e?i\b/i.test(n)) o.form = "Mini-ITX";
    else if (/e-?atx/i.test(n)) o.form = "E-ATX";
    else if (/m-?atx|micro[- ]?atx|\b[abxhz]\d{3}e?m\b/i.test(n)) o.form = "Micro-ATX";
    else if (/\batx\b/i.test(n)) o.form = "ATX";
    return o;
  }
  const PSU = psuSpec, MOBO = moboSpec, RAM = ramSpec, STORAGE = storageSpec;
  const RESMAP = { "fhd": [1920, 1080, "FHD 1080p"], "1080p": [1920, 1080, "FHD 1080p"], "qhd": [2560, 1440, "QHD 1440p"], "wqhd": [2560, 1440, "QHD 1440p"],
    "fullhd": [1920, 1080, "FHD 1080p"], "ultrahd": [3840, 2160, "4K UHD"], "1440p": [2560, 1440, "QHD 1440p"], "2k": [2560, 1440, "QHD 1440p"], "4k": [3840, 2160, "4K UHD"], "uhd": [3840, 2160, "4K UHD"] };
  function monitorSpec(n) {
    const o = { inch: null, hz: null, panel: null, ms: null, res: null, px: null, curved: /curv/i.test(n) };
    const i = n.match(/(\d{2}(?:[.,]\d)?)\s?("|”|“|″|''|´|'|pulg|in\b)/i); if (i) o.inch = num(i[1]);
    else { const j = n.match(/\b(2[0-9]|3[0-9]|4[0-9])(?:[.,]\d)?\s?"/) || n.match(/\b(1[89]|[234]\d)([.,]\d)?\s+(?=led\b|ips\b|va\b|fhd\b|qhd\b|uhd\b|full\b|curvo\b|gamer\b|\d{2,3}\s?hz\b)/i); if (j) o.inch = num(j[1] + (j[2] || "")); }
    const h = n.match(/(\d{2,3})\s?hz/i); if (h) o.hz = +h[1];
    const p = n.match(/\b(qd-?oled|w-?oled|oled|nano ?ips|fast ?ips|ah-?ips|ips|hva|sva|mva|va|tn|pls|mini ?led)\b/i);
    if (p) { const k = p[1].toUpperCase().replace(/\s|-/g, ""); o.panel = { QDOLED: "QD-OLED", WOLED: "OLED (WOLED)", NANOIPS: "IPS (Nano IPS)", FASTIPS: "IPS (Fast IPS)", AHIPS: "IPS", HVA: "VA (HVA)", SVA: "VA (SVA)", MVA: "VA (MVA)", MINILED: "Mini LED" }[k] || k; }
    const m = n.match(/(\d(?:[.,]\d)?)\s?ms/i); if (m) o.ms = num(m[1]);
    const r = n.match(/\b(4k|uhd|wqhd|qhd|1440p|2k|fhd|1080p|full ?hd|ultra ?hd)\b/i);
    if (r) { const e = RESMAP[r[1].toLowerCase().replace(/\s/g, "")]; o.res = e[2]; o.px = e[0] * e[1]; }
    else { const x = n.match(/\b(1920|2560|3440|3840|1366|1600)\s?[x×]\s?(1080|1440|2160|768|900|1200)\b/i);
      if (x) { o.px = +x[1] * +x[2]; o.res = { "1920x1080": "FHD 1080p", "2560x1440": "QHD 1440p", "3840x2160": "4K UHD", "3440x1440": "UWQHD 3440×1440" }[x[1] + "x" + x[2]] || x[1] + "×" + x[2]; } }
    return o;
  }
  const CPU_RX = /(ryzen\s?(?:ai\s?)?[3579]\s?\d{3,5}\w*|core\s?ultra\s?[579]\s?\w+|core\s?[3579]\s?\d{3}\w*|core\s?i[3579][- ]?\w+|\bi[3579][- ]\w+|\bi[3579]\s\d{4,5}\w*|\br[3579][- ]\d{4}\w*|intel\s?n\d+|celeron\s?\w+|pentium\s?\w+|snapdragon\s?\w+|apple m\d)/i;
  const GPU_RX = /(rtx\s?\d{4}\s?(?:ti\s?super|super|ti)?|gtx\s?\d{4}\s?(?:ti)?|rx\s?\d{4}\s?(?:xtx|xt|gre)?|arc\s?[ab]\d{3})/i;
  function systemSpec(n) { // notebooks y PC armadas
    const o = { cpu: null, gpu: null, ram: null, ssd: null, vram: null, inch: null, hz: null, ddr: null, os: null };
    const c = n.match(CPU_RX); if (c) o.cpu = c[1].replace(/\s+/g, " ").trim();
    const g = n.match(GPU_RX); if (g) o.gpu = g[1].replace(/\s+/g, " ").toUpperCase().trim();
    const d = n.match(/ddr([45])/i); if (d) o.ddr = "DDR" + d[1];
    const ins = n.match(/(\d{2}(?:[.,]\d)?)\s?("|”|''|pulg)/i); if (ins) o.inch = num(ins[1]);
    const hz = n.match(/(\d{2,3})\s?hz/i); if (hz) o.hz = +hz[1];
    if (/win(dows)?\s?11|\bw11\b/i.test(n)) o.os = "Windows 11"; else if (/freedos|sin sistema|sin so/i.test(n)) o.os = "Sin sistema operativo";
    const re = /(\d+(?:[.,]\d+)?)\s?(tb|gb)\b/gi; let m; const nums = [];
    while ((m = re.exec(n))) {
      const val = num(m[1]) * (m[2].toLowerCase() === "tb" ? 1000 : 1), a = Math.max(0, m.index - 11), b = m.index + m[0].length + 11;
      const before = n.slice(a, m.index), after = n.slice(m.index + m[0].length, b);
      nums.push({ val, kb: /(ssd|nvme|m\.2|hdd)\s*$/i.test(before), ka: /^\s*(ssd|nvme|m\.2|hdd)/i.test(after),
        gpu: val <= 48 && /\b(rtx|gtx|rx|arc)[\w\s]{0,14}$/i.test(before) });
    }
    const st = nums.find(x => x.kb) || nums.find(x => x.ka && x.val >= 120);
    if (st) { o.ssd = st.val; st.used = true; }
    const vr = nums.find(x => !x.used && x.gpu); if (vr) { o.vram = vr.val; vr.used = true; }
    const rm = nums.find(x => !x.used && x.val <= 128); if (rm) { o.ram = rm.val; rm.used = true; }
    if (o.ssd == null) { const bare = nums.find(x => !x.used && x.val >= 120); if (bare) o.ssd = bare.val; }
    // act. 50: títulos abreviados («+SSD256G», «I3-1025G1/8G/256 Ssd»)
    if (o.ssd == null) { const s2 = n.match(/(?:ssd|nvme|m\.2)\s*(\d{3,4})\s*(?:g|gb)?\b/i) || n.match(/\/\s*(\d{3,4})\s*(?:g|gb)?\s*ssd\b/i); if (s2 && +s2[1] >= 120 && +s2[1] <= 4096) o.ssd = +s2[1]; }
    if (o.ram == null) { const r2 = n.match(/(?:[\/+]\s*|\s)(4|8|12|16|24|32|64)\s?g(?:b)?\b(?!\s*(?:ssd|hdd|emmc|nvme))/i); if (r2) o.ram = +r2[1]; }
    return o;
  }
  /* ---- periféricos: lo que dice el TÍTULO (la ficha de la tienda, si existe, tiene prioridad) ---- */
  const WIRELESS = /inal[aá]mbric|wireless|\bbluetooth\b|2[.,]4 ?ghz|lightspeed|hyperspeed|\bwifi\b/i;
  function mouseSpec(n) {
    const o = { dpi: null, botones: null, peso: null, polling: null, sensor: null, wireless: WIRELESS.test(n) ? true : /\bcable|cableado|usb\b/i.test(n) ? false : null,
      rgb: /\brgb\b|rainbow|argb|lightsync|chroma/i.test(n) ? "RGB" : /retro-?ilumin|retrolumin|\bled\b|colores/i.test(n) ? "Iluminado" : null, clicks: null };
    const d = n.match(/(\d{1,2}[.,]?\d{3}|\d{3,5})\s?(?:dpi|cpi)\b/i); if (d) o.dpi = +d[1].replace(/[.,]/, "");
    const b = n.match(/(\d{1,2})\s?botones/i); if (b) o.botones = +b[1];
    const w = n.match(/\b(\d{2,3})\s?(?:g|gr|gramos)\b/i); if (w && +w[1] >= 30 && +w[1] <= 200) o.peso = +w[1];
    const h = n.match(/(\d{3,4})\s?hz\b/i); if (h) o.polling = +h[1];
    const se = n.match(/\b(hero(?: 2| 25k| 16k)?|focus ?pro(?: 3[05]k)?|paw ?\d{4}|pmw ?\d{4}|true move \w+|tracker|[oó]ptico|l[aá]ser)\b/i);
    if (se) o.sensor = se[1].replace(/^optico$/i, "Óptico").replace(/^laser$/i, "Láser");
    const c = n.match(/(\d{1,3})\s?(?:millones|m)\s?(?:de\s)?(?:clics|clicks)/i); if (c) o.clicks = +c[1];
    return o;
  }
  function keyboardSpec(n) {
    const o = { mec: /mec[aá]nic|mechanical/i.test(n) ? "Mecánico" : /membrana|membrane/i.test(n) ? "Membrana" : /[oó]ptico/i.test(n) ? "Óptico-mecánico" : null,
      switch: null, formato: null, rgb: /\brgb\b|rainbow|argb|lightsync|chroma/i.test(n) ? "RGB" : /retro-?ilumin|retrolumin|\bled\b|\d colores/i.test(n) ? "Retroiluminado" : null, wireless: WIRELESS.test(n) ? true : null, idioma: null };
    const sw = n.match(/\b(outemu|gateron|kailh|cherry ?mx|huano|jixian|akko|tte|redragon)?\s?(red|blue|brown|black|yellow|silver|speed silver|white|banana|lemon)\s?(?:switch(?:es)?)?\b/i);
    if (sw && /switch|outemu|gateron|kailh|cherry|huano|jixian|akko|mec[aá]nic/i.test(n)) o.switch = [sw[1], sw[2]].filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1).toLowerCase()).join(" ");
    const f = n.match(/\b(60|65|75|80|96|98|100)\s?%|\b(tkl|tenkeyless)\b|\bfull ?size\b/i);
    if (f) o.formato = f[1] ? f[1] + " %" : f[2] ? "TKL (sin pad numérico)" : "Completo";
    if (/espa[ñn]ol|\besp?\b|latam|\bla\b|ñ/i.test(n)) o.idioma = "Español"; else if (/ingl[eé]s|\bus\b|english/i.test(n)) o.idioma = "Inglés";
    const c = n.match(/(\d{1,3})\s?(?:millones|m)\s?(?:de\s)?(?:pulsaciones|keystrokes)/i); o.vida = c ? +c[1] : null;
    return o;
  }
  function headsetSpec(n) {
    const o = { wireless: WIRELESS.test(n) ? true : null, surround: /7[.,]1/.test(n) ? "7.1 (virtual o real, según el modelo)" : null,
      driver: null, mic: /micr[oó]fono|\bmic\b|headset/i.test(n) || null, anc: /cancelaci[oó]n (activa )?de ruido|\banc\b|noise cancel/i.test(n) || null,
      conexion: null, rgb: /\brgb\b|argb/i.test(n) || null, tipo: /in-?ear|earbuds|intraural/i.test(n) ? "In-ear" : /headset|vincha|over-?ear|on-?ear/i.test(n) ? "Vincha (over-ear)" : null };
    const d = n.match(/\b(\d{2})\s?mm\b/i); if (d && +d[1] >= 6 && +d[1] <= 60) o.driver = +d[1];
    const con = []; if (/usb/i.test(n)) con.push("USB"); if (/3[.,]5 ?mm|jack|\bp2\b/i.test(n)) con.push("Jack 3,5 mm"); if (/bluetooth/i.test(n)) con.push("Bluetooth"); if (/2[.,]4 ?ghz|receptor|lightspeed|hyperspeed/i.test(n)) con.push("Inalámbrico 2,4 GHz");
    if (con.length) o.conexion = con.join(" + ");
    return o;
  }
  CT.parse = function (name, cat) {
    switch (cat) {
      case "memorias-ram": return ramSpec(name);
      case "almacenamiento": return storageSpec(name);
      case "fuentes": return psuSpec(name);
      case "motherboards": return moboSpec(name);
      case "monitores": return monitorSpec(name);
      case "notebooks": case "pcs-armadas": return systemSpec(name);
      case "mouses": return mouseSpec(name);
      case "teclados": return keyboardSpec(name);
      case "auriculares": return headsetSpec(name);
      case "placas-de-video": return { vram: vramOf(name) };
      default: return {};
    }
  };
  CT.hasIgpu = function (name) { // ¿el procesador del producto trae gráficos integrados? (null = no se sabe)
    const n = name.toLowerCase();
    let m = n.match(/(?:ryzen\s?[3579]\s?|\br[3579][ -])(\d{4})([a-z0-9]*)/);
    if (m) { if (/f/.test(m[2])) return false; if (/g/.test(m[2])) return true; return +m[1][0] >= 7; }
    m = n.match(/(?:core\s?i[3579][- ]?|\bi[3579][- ]|core\s?ultra\s?[579]\s?)(\d{3,5})([a-z0-9]*)/);
    if (m) return !/f/.test(m[2]);
    return null;
  };

  /* act. 46: controles para RECOMENDAR piezas (armados y «Encontrá tu equipo»).
     - WRONG_TYPE: productos que una tienda publicó en una categoría pero son otra cosa (una placa madre cargada como
       memoria RAM, un combo de procesador + placa, una carcasa externa de disco). Nunca se recomiendan en ese lugar.
     - USED_RE: outlet, usado, reacondicionado u «open box». No se recomiendan salvo que la persona lo pida
       (casilla «Incluir outlet y reacondicionados», guardada en este navegador). Siguen visibles en el catálogo. */
  CT.WRONG_TYPE = {
    "memorias-ram": /\b(mother|motherboard|board|placa madre|mainboard)\b/i,
    "motherboards": /\bcombo\b|\bkit\b.*\b(procesador|micro|ryzen|core i\d)\b/i,
    "procesadores": /\b(mother|motherboard|placa madre)\b|\bcombo\b/i,
    "almacenamiento": /\b(carry|cofre|enclosure|caddy|docking)\b/i,
    "placas-de-video": /\b(soporte|riser|bracket|backplate)\b/i,
    "fuentes": /\b(extensor|adaptador)\b/i,
  };
  CT.USED_RE = /\b(outlet|usad[oa]s?|reacondicionad[oa]s?|refurb(ished)?|open ?box|segunda mano|semi ?nuev[oa]s?)\b/i;
  CT.allowUsed = () => { try { return localStorage.getItem("incluirOutlet") === "1"; } catch (e) { return false; } };
  CT.setAllowUsed = v => { try { v ? localStorage.setItem("incluirOutlet", "1") : localStorage.removeItem("incluirOutlet"); } catch (e) { } };
  CT.isUsed = g => CT.USED_RE.test((g && g.name) || "");
  CT.okToRecommend = g => !!g && !(CT.WRONG_TYPE[g.category] && CT.WRONG_TYPE[g.category].test(g.name)) && (CT.allowUsed() || !CT.isUsed(g));

  /* ---------- contexto con el catálogo y la base de hardware ---------- */
  CT.create = function (HW, PR, meta, SPECS, VER) {
    const C = { HW, PR, meta: meta || {}, SPECS: SPECS && SPECS.items ? SPECS : null, VER: VER || null };
    /* ficha técnica verificada de un notebook (specs.json); devuelve null si la tienda no la publica */
    C.spec = g => (g && g.spec && C.SPECS && C.SPECS.items[g.spec]) || null;
    C.sf = (g, field) => {
      const it = C.spec(g), r = it && it.f[field]; if (!r) return null;
      return { v: r.v, u: r.u || "", tag: r.l || "ver", note: r.n || "", src: r.s || it.s, url: r.url || it.url, date: it.d, sku: it.sku };   // act. 47: un dato puede venir de otra tienda
    };
    C.specMissing = (g, field) => { const it = C.spec(g); return !it ? "sin ficha" : (it.miss || []).includes(field) ? "no publicado" : null; };
    /* actualización 40: el catálogo no cambia mientras la página está abierta, así que se agrupa UNA vez por categoría y
       se recuerdan los resultados ya calculados (antes Armado recorría las ~14.000 piezas decenas de veces y trababa el celular) */
    const BYCAT = new Map(); PR.forEach(g => { let a = BYCAT.get(g.category); if (!a) BYCAT.set(g.category, a = []); a.push(g); });
    const inCat = c => BYCAT.get(c) || [];
    C.inCat = c => inCat(c).slice();
    const memo = f => { const m = new Map(); return k => { let v = m.get(k); if (v === undefined && !m.has(k)) { v = f(k); m.set(k, v); } return v; }; };
    const psuSpec = memo(PSU), moboSpec = memo(MOBO), ramSpec = memo(RAM), storageSpec = memo(STORAGE);
    C.updated = (meta && meta.updated) || null;

    /* ofertas: la más barata con stock (o stock sin confirmar); nunca sin stock confirmado */
    /* act. 50 (jueces): primero las de stock CONFIRMADO, de una tienda al día y sin salto sospechoso; solo si no hay
       ninguna así se cae a «stock sin confirmar», tienda que no responde o precio sospechoso (y se marca en la ficha).
       Antes ganaba la más barata aunque la tienda no confirmara stock (296 productos) o no respondiera hace días. */
    C.offerRank = o => (o.stock === true ? 0 : 2) + (C.staleStore(o.store) ? 4 : 0) + (o.anom ? 1 : 0);
    C.bestOffer = g => {
      const l = g.offers.filter(o => o.stock !== false && CT.price(o));
      if (!l.length) return null;
      return l.sort((a, b) => C.offerRank(a) - C.offerRank(b) || CT.price(a) - CT.price(b))[0];
    };
    /* Para RECOMENDAR (armado, encontrá tu equipo) no se usa un precio que difiere 3 veces o más del resto de las tiendas
       (casi siempre es un error de publicación o un producto mal cruzado): con 3 o más tiendas se descarta el que se aleja
       de la mediana; con solo 2 no se sabe cuál está bien y el producto no se recomienda. */
    C.recOffer = g => {
      if (!g.dif) return C.bestOffer(g);
      const l = g.offers.filter(o => o.stock !== false && CT.price(o)); if (l.length < 3) return null;
      const ps = l.map(CT.price).sort((a, b) => a - b), med = ps[Math.floor(ps.length / 2)];
      const ok = l.filter(o => CT.price(o) >= med * 0.45 && CT.price(o) <= med * 2.2);
      return ok.length ? ok.sort((a, b) => CT.price(a) - CT.price(b))[0] : null;
    };
    /* act. 46: una tienda «vieja» es la que no responde a las lecturas hace más de un día: su precio puede haber cambiado */
    C.staleStore = s => { const m = ((C.meta && C.meta.stores) || {})[s]; if (!m || m.ok) return false;
      const d = m.last_ok ? (Date.now() - Date.parse(m.last_ok)) / 864e5 : NaN; return !(d < 1); };
    /* para recomendar: la oferta de una tienda al día si el producto la tiene; si no, la de la tienda vieja (marcada) */
    const recFresh = g => { const o = C.recOffer(g); if (!o || !C.staleStore(o.store)) return o;
      const f = g.offers.filter(x => x.stock !== false && CT.price(x) && !C.staleStore(x.store)).sort((a, b) => CT.price(a) - CT.price(b))[0];
      return f && (!g.dif || CT.price(f) <= CT.price(o) * 2.2) ? f : o; };
    C.cheapest = (list, n = 3) => {
      const seen = new Set(), out = [];
      // act. 46: nunca una pieza de otro tipo, ni outlet / usada (salvo que se pida); las de tiendas que no responden van
      // después de las que están al día (su precio puede no ser el real)
      list.filter(CT.okToRecommend).map(g => { const o = recFresh(g); return o ? { g, o, p: CT.price(o), st: C.staleStore(o.store) ? 1 : 0 } : null; }).filter(Boolean)
        .sort((a, b) => a.st - b.st || a.p - b.p).forEach(x => { const k = x.g.id + "|" + x.o.url; if (!seen.has(k) && seen.size < n) { seen.add(k); delete x.st; out.push(x); } });
      return out;
    };

    /* coincidencia de productos del catálogo con la base de hardware */
    const gpuTests = HW.gpus.map(g => [g, rxm(g.m, g.x)]);
    const cpuTests = HW.cpus.map(c => [c, rxm(c.m)]);
    C.hwGpu = (name, vram) => { if (NOT_PC.test(name)) return null; name = gpuName(name); const v = vram === undefined ? vramOf(name) : vram; // en PC armadas la VRAM sale del análisis del título, no del primer "GB"
      const hit = gpuTests.find(([g, t]) => t(name) && (v == null || v === g.vram)); return hit ? hit[0] : null; };
    /* Placas que solo se comparan (sin datos suficientes para recomendarlas). Solo las usan Comparar y la página de producto. */
    const gpuxTests = (HW.gpux || []).map(g => [g, rxm(g.m, g.x)]);
    C.hwGpuX = (name, vram) => { if (NOT_PC.test(name)) return null; name = gpuName(name); const v = vram === undefined ? vramOf(name) : vram;
      const hit = gpuxTests.find(([g, t]) => t(name) && (v == null || v === g.vram)); return hit ? hit[0] : null; };
    /* "Sin Cooler" / "con cooler Wraith" describen al procesador, no lo convierten en un cooler */
    const cpuClean = memo(n => n.replace(/\((?:simil|similar|equivalente|tipo)\b[^)]*\)|\b(?:simil|similar a|equivalente a)\s+\S+(?:\s+\S+)?/ig, " ").replace(/\+?\s*\bwraith\s+(?:stealth|spire|prism|max)\b(?:\s+cooler)?/ig, " ").replace(/\+\s*(?:cooler|disipador)\b/ig, " ").replace(/\b(?:sin|con|incluye|no incluye|s\/|c\/)\s?(?:cooler|disipador|ventilador|fan)(?:\s+(?:wraith|stock|original|stealth|prism))?(?:\s+(?:stealth|spire))?/ig, " "));
    /* Por qué un producto no tiene ficha (para decirlo en lugar de un aviso genérico). */
    C.hwWhy = (name, cat) => {
      if (cat === "placas-de-video") {
        const n = gpuName(name), v = vramOf(n), fam = g => { let m = g.m; if (/\.\*/.test(m)) { const f = m.split("|")[0].split(".*")[0]; try { new RegExp(f); m = f; } catch (e) { } } return rxm(m, g.x)(n); }, all = [...HW.gpus, ...(HW.gpux || [])].filter(fam);   // familia del modelo, sin exigir la memoria
        const sizes = [...new Set(all.map(g => g.vram))].sort((a, b) => a - b);
        if (!all.length) return "el modelo no está en nuestra base de fichas oficiales";
        if (v == null && sizes.length > 1) return `la tienda no indica la memoria y el ${all[0].name.replace(/ \(.*\)| \d+GB$/, "")} existe en ${sizes.join(" y ")} GB, que rinden distinto`;
        if (v != null && !sizes.includes(v)) return `la tienda dice ${v} GB y el fabricante del chip lo hace en ${sizes.join(" o ")} GB: puede ser un error del título o una variante no oficial`;
        return null;
      }
      if (cat === "procesadores") return C.hwCpu(name) ? null : "el modelo no está en nuestra base de fichas oficiales";
      return null;
    };
    C.hwCpu = name => { name = cpuClean(hwName(name).replace(/\bvideo\s?cooler\b/ig, "video").replace(/\b(?:y|e)\s+(?:cooler|disipador)\b/ig, " "));
      // publicaciones de PROCESADORES que mencionan el cooler («…Vega 7 Cooler», «Sin Cooler», «S-coolers», «+ Wraith Stealth Cooler»): no son disipadores
      if (/^\s*(procesador|micro(procesador)?|cpu)\b/i.test(name)) name = name.replace(/(?:\+\s*|\b(?:con|c\/|sin|s\/|s-|no incluye|incluye)\s*)?(?:wraith\s+\w+\s+)?\b(?:coolers?|disipador)\b/ig, " ");
      if (/cooler|disipador|fan|pasta|\bkit\b/i.test(name)) return null; const hit = cpuTests.find(([c, t]) => t(name)); return hit ? hit[0] : null; };

    const isPc = n => /^pc\b|\bpc (armada|gamer|powered)|powered by|notebook|combo|\bkit\b|all in one/i.test(n);
    C.findGpu = memo(g => { const t = rxm(g.m, g.x);
      return C.cheapest(inCat("placas-de-video").filter(p => !isPc(p.name) && !NOT_PC.test(p.name) && t(p.name) && (vramOf(p.name) == null || vramOf(p.name) === g.vram))); });
    C.findCpu = memo(c => { const t = rxm(c.m);
      return C.cheapest(inCat("procesadores").filter(p => { const n = cpuClean(p.name); return t(n) && !/cooler|disipador|fan|\bkit\b|combo|pc /i.test(n); })); });
    /* act. 55 (juez gamer): con placa de video dedicada (gpu = true) la fuente tiene que ser 80 Plus Bronze o mejor (nada de
       «80 Plus White»). Entre las que cumplen se prefiere una de marca reconocida si cuesta hasta $35.000 o un 50 % más que
       la genérica más barata (en un armado de $1,5–4 millones es un 1–2 % del total, y la fuente alimenta a todo lo demás).
       Si ninguna de marca entra en ese margen, va primero la genérica y se dice por qué. */
    C.findPsu = (w, gpu) => {
      const list = C.cheapest(inCat("fuentes").filter(p => { const s = psuSpec(p.name); return s.w && s.w >= w && s.w <= w + 250 && s.cert && (!gpu || s.certRank >= 2) && !/combo|gabinete/i.test(p.name); }), 80);
      const brand = list.filter(x => CT.psuBrand(x.g.name)), gen = list.filter(x => !CT.psuBrand(x.g.name));
      const minTxt = gpu ? "80 Plus Bronze o mejor" : "con certificación 80 Plus";
      if (brand.length && (!gen.length || brand[0].p <= gen[0].p + Math.max(35000, gen[0].p * 0.5))) {
        brand.forEach(x => { x.note = `Marca reconocida y ${minTxt}: es la que alimenta toda la PC y cuesta poco más que una genérica.`; });
        gen.forEach(x => { x.note = "Genérica: más barata, pero de calidad menos probada."; });
        return brand.slice(0, 2).concat(gen.slice(0, 1), brand.slice(2)).slice(0, 3);
      }
      list.forEach(x => { x.note = CT.psuBrand(x.g.name) ? `Marca reconocida y ${minTxt}.` : `No hay una de marca reconocida a precio parecido: esta es ${minTxt}${gpu ? ", lo mínimo que aceptamos con placa de video" : ""}.`; });
      return list.slice(0, 3);
    };
    C.findMobo = c => C.cheapest(inCat("motherboards").filter(p => moboSpec(p.name).socket === c.socket));
    C.findRam = (c, gb) => { const ddr = c.mem === "DDR5" ? /ddr5/i : c.mem === "DDR4" ? /ddr4/i : c.mem === "DDR3" ? /ddr3/i : /ddr[45]/i;   // auditoría 18/12 · K6: DDR3 (LGA1150/1155)
      const all = inCat("memorias-ram").filter(p => { const s = ramSpec(p.name); return ddr.test(p.name) && !s.laptop && s.gb && s.gb >= gb && s.gb <= gb * 2; });
      // act. 54 (juez 3): el armado dice «en dos módulos (dual channel)»: se eligen kits de 2 módulos; si no hay ninguno, los sueltos
      const kits = all.filter(p => ramSpec(p.name).mods >= 2);
      return C.cheapest(kits.length ? kits : all); };
    C.findSsd = gb => C.cheapest(inCat("almacenamiento").filter(p => { const s = storageSpec(p.name);
      return s.kind === "SSD" && !s.external && s.gb && s.gb >= gb && s.gb <= gb * 2.1 && /nvme|m\.2|sata/i.test(p.name); }));

    /* ---------- compatibilidad extra del armado (actualización 26) ---------- */
    // ¿El procesador trae disipador en la caja? true / false / null (no se sabe). Manda lo que dice el título de la tienda.
    CT.coolerIncluded = (c, listing) => {
      const n = listing || "";
      if (/\b(tray|oem)\b|s\/\s?cooler|sin (cooler|disipador)|no incluye (cooler|disipador)/i.test(n)) return false;
      if (/c\/\s?cooler|con (cooler|disipador)|incluye (cooler|disipador)|wraith|laminar/i.test(n)) return true;
      const id = c.id || "";
      if (/x3d|k\b|kp$|k-|\dk$/i.test(id) || /\bK( Plus)?$|KF$/i.test(c.name)) return false;
      if (c.vendor === "Intel") return true;                                         // los Intel sin K traen el cooler Laminar
      if (/^r\d-(5500|5600|5600g|5600gt|5600t|5600x|5600xt|5700|5700g|4500|4100|3400g|3200g|7600|7700|7900|8500g|8600g|8700g|8400f|8700f)$/.test(id)) return true;
      if (/^r\d-\d{4}x/.test(id)) return false;                                     // Ryzen X (5700X en adelante, 7000X, 9000X) sin cooler
      return null;
    };
    const COOLER_BAD = /procesador|micro\b|\bryzen\b|core i\d|\bgabinete\b|pasta|grasa|silicona|t[eé]rmic|thermal|compuesto|pad t|\bkit\b|combo|mouse|soporte|bracket|ventilador para gabinete|pack|fan x?\d|notebook|base/i;
    const isAio = n => /water|watercool|l[ií]quid|\baio\b|all-in-one|\blc\s?(ii|iii|iv|\d)|\bml\d{3}|\blc\b/i.test(n);
    const aioSize = n => { const m = n.match(/\b(120|240|280|360|420)\s?(mm)?\b/); return m ? +m[1] : null; };
    const statedTdp = n => { const m = n.match(/\b(\d{2,3})\s?w\b/i); return m ? +m[1] : null; };
    const GOOD_AIR = /hyper\s?212|ak\s?(400|500|620)|frozn|se-2\d\d|assassin|peerless|phantom spirit|gammaxx|ag400|ag620|rc400|rc\s?700|tower|torre|heatpipe/i;
    // si el título nombra sockets, tiene que nombrar el del procesador (AM5 acepta los de AM4; LGA1851, los de LGA1700)
    const coolerFits = (n, socket) => { const l = n.toLowerCase(), named = /am4|am5|1700|1851|1200|115\d|lga|intel|amd/.test(l);
      if (!named) return true;
      const ok = { AM5: /am5|am4|\bamd\b/, AM4: /am4|\bamd\b/, LGA1851: /1851|1700|\bintel\b/, LGA1700: /1700|\bintel\b/, LGA1200: /1200|115\d|\bintel\b/ }[socket];
      return ok ? ok.test(l) : true; };
    C.coolerTier = c => { const w = c.maxp || (c.tdp ? c.tdp * 1.35 : 90); return w <= 95 ? 1 : w <= 170 ? 2 : 3; };
    /* ---- fichas verificadas (verified.json): coolers con sus sockets y gabinetes con sus medidas (actualización 33) ----
       Con la ficha se garantiza la compatibilidad; sin ficha se avisa que hay que confirmarla con la tienda. */
    const vprep = l => (l || []).map(e => Object.assign({ t: rxm(e.m, e.x) }, e));
    const VCO = vprep(VER && VER.coolers), VCA = vprep(VER && VER.cases), VGP = vprep(VER && VER.gpus);
    const MOUNT_EQ = { AM5: ["AM4"], LGA1851: ["LGA1700"] }, VARIANT = /\b(max|plus)\b/i;
    C.verCooler = memo(n => VCO.find(e => e.t(n)) || null);
    C.verCase = memo(n => VCA.find(e => e.t(n)) || null);
    C.verGpu = (n, chip) => VGP.find(e => e.t(n) && (!e.chip || e.chip === chip) && (!VARIANT.test(n) || VARIANT.test(e.name))) || null;
    // true = la ficha dice que soporta el socket · false = la ficha dice que no · null = no hay ficha
    C.coolerSocketOk = (n, socket) => { const v = C.verCooler(n); if (!v) return null; const s = /^LGA115/.test(socket) ? "LGA115x" : socket;
      return v.sockets.includes(s) || (MOUNT_EQ[socket] || []).some(x => v.sockets.includes(x)); };
    /* hasta 2 opciones verificadas primero (la primera es la que suma al total) y, como alternativa, la más barata sin ficha completa */
    const pickVer = rows => { const v = rows.filter(x => x.ver), rest = rows.filter(x => !x.ver && x.part).concat(rows.filter(x => !x.ver && !x.part));
      return v.length ? v.slice(0, 2).concat(rest.slice(0, 3 - Math.min(v.length, 2))) : rest.slice(0, 3); };
    const markCooler = (list, c) => {
      if (!VCO.length) return list.slice(0, 3);
      const rows = list.map(x => Object.assign(x, { ver: C.coolerSocketOk(x.g.name, c.socket) })).filter(x => x.ver !== false);
      rows.forEach(x => { x.note = x.ver ? `✓ Soporte para ${c.socket} verificado en la ficha del fabricante.` : `Sin ficha verificada: confirmá con la tienda que incluya el soporte para ${c.socket}.`; });
      return pickVer(rows); };
    C.findCooler = c => { const w = c.maxp || (c.tdp ? c.tdp * 1.35 : 90), tier = C.coolerTier(c);
      return markCooler(C.cheapest(inCat("refrigeracion").filter(p => { const n = p.name; if (COOLER_BAD.test(n) || !/cooler|\bdisipador\b|water|aio|l[ií]quid|refrigeraci/i.test(n)) return false;
        if (isAio(n)) { const z = aioSize(n); return z && (tier === 3 ? z >= 360 : tier === 2 ? z >= 240 : z >= 240); }
        if (tier === 3) return false;                                                   // >170 W: solo líquida de 360 o más
        const t = statedTdp(n); if (t != null) return t >= w + (tier === 2 ? 20 : 0);
        return GOOD_AIR.test(n); }).filter(p => coolerFits(p.name, c.socket)), 60), c); };   // sin potencia declarada solo se aceptan modelos de torre conocidos
    // Placas madre: ¿soportan ese procesador de fábrica o pueden necesitar actualizar la BIOS? y ¿alcanzan para su consumo?
    CT.biosNeed = (c, chipset) => {
      const ch = (chipset || "").toLowerCase(), id = c.id || "";
      if (!ch) return "unk";
      if (c.socket === "AM5" && /^r\d-(9\d{3}|8\d{3})/.test(id) && /^(a620|b650e?|x670e?)$/.test(ch)) return "bios";
      if (c.socket === "AM4" && /^r\d-(5\d{3}|4\d{3})/.test(id) && /^(a320|b350|x370|b450|x470)$/.test(ch)) return "bios";
      if (c.socket === "LGA1700" && /^i\d-1[34]\d{3}/.test(id) && /^(h610|b660|h670|z690)$/.test(ch)) return "bios";
      return "ok";
    };
    // act. 55 (juez gamer): con «ddr» solo placas de esa memoria (en LGA1700 hay placas DDR4 y DDR5 y la memoria elegida tiene
    // que coincidir; una placa de ese socket que no dice qué memoria usa queda afuera en ese caso)
    C.findMoboFor = (c, ddr) => {
      const heavy = (c.maxp || 0) > 160, entry = /^(a620|h610|a520|a320|h810)$/, kOc = c.vendor === "Intel" && /k/i.test(c.id.split("-").pop());
      const all = inCat("motherboards").filter(p => moboSpec(p.name).socket === c.socket && (!ddr || moboSpec(p.name).ddr === ddr));
      const upper = all.filter(p => !entry.test((moboSpec(p.name).chipset || "").toLowerCase()));
      // act. 54 (juez 3): un Intel «K» con una H810/H610 no tiene sentido; y si una B860/B760 cuesta hasta 40 % más que la de
      // entrada, se prefiere (es la que recomienda el propio texto del armado)
      const minP = l => Math.min(...C.cheapest(l, 5).map(x => x.p).concat([Infinity]));
      const pool = (heavy || kOc) && upper.length ? upper : upper.length && minP(upper) <= minP(all) * 1.4 ? upper : all;
      const shop = C.cheapest(pool, 400).map(x => { const ch = moboSpec(x.g.name).chipset, b = CT.biosNeed(c, ch);
        return Object.assign(x, { bios: b, note: b === "bios" ? `⚠ es anterior a ${c.name}: si es de stock viejo puede necesitar actualizar la BIOS (muchas lo hacen sin procesador, con BIOS Flashback / Q-Flash Plus); preguntá a la tienda` : b === "unk" ? "chipset no indicado en el título: confirmá que soporte este procesador" : "" }); });
      const ok = shop.filter(x => x.bios === "ok"), cheapest = shop[0];
      // se prefiere una placa que lo soporte de fábrica si no cuesta mucho más (hasta +50 % o +$60.000)
      const first = ok.length && cheapest && ok[0].p - cheapest.p <= Math.max(cheapest.p * 0.5, 60000) ? ok[0] : cheapest;
      return first ? [first, ...shop.filter(x => x !== first && (x.bios !== "bios" || first.bios === "bios"))].slice(0, 3) : [];
    };
    // Gabinete según el tamaño de la placa madre elegida
    // act. 45: la lista de gabinetes ordenada por precio solo depende del tamaño de placa (ATX o no): se arma una vez
    const caseBase = memo(atx => C.cheapest(inCat("gabinetes").filter(p => /^(gabinete|gab)\b/i.test(p.name) && !/kit|combo|fuente|\b\d{3,4}\s?w\b|teclado|mouse|tec\+|slim|\bitx\b|sin vidrio/i.test(p.name)
        && (!atx || !/m-?atx|micro|mini[- ]?tower|matx/i.test(p.name))), 100000));
    C.findCase = (moboName, gpuName, gpuChip) => { const f = moboName ? moboSpec(moboName).form : null, atx = f !== "Micro-ATX" && f !== "Mini-ITX";   // tamaño desconocido: se asume ATX
      const list = caseBase(atx).map(x => Object.assign({}, x));   // todo el catálogo: los verificados no siempre están entre los más baratos
      if (!VCA.length) return list.slice(0, 3);
      const need = f || "ATX", gv = gpuName ? C.verGpu(gpuName, gpuChip) : null, any = VER && VER.rules && VER.rules.gpu_any ? VER.rules.gpu_any.len : 381;
      const rows = list.map(x => { const v = C.verCase(x.g.name); if (!v) return Object.assign(x, { ver: null, note: "Sin ficha verificada: confirmá en la tienda que acepte placas " + need + " y medí el largo de la placa de video." });
        if (!Array.isArray(v.forms)) return Object.assign(x, { ver: null, note: "Sin ficha verificada del tamaño de placa: confirmá en la tienda que acepte placas " + need + "." });
        if (!v.forms.includes(need)) return Object.assign(x, { ver: false });
        if (gpuName && v.gpu && (gv ? gv.len > v.gpu : v.gpu < any)) return Object.assign(x, gv ? { ver: false } : { ver: null, part: true, note: `Ficha del fabricante: acepta placas ${need} y placas de video de hasta ${v.gpu} mm. No tenemos el largo de la placa de video elegida: confirmalo antes de comprar.` });
        return Object.assign(x, { ver: true, note: `✓ Verificado en la ficha del fabricante: acepta placas ${need}` + (gpuName && v.gpu ? ` y placas de video de hasta ${v.gpu} mm${gv ? ` (la elegida mide ${gv.len} mm)` : ""}` : "") + "." }); })
        .filter(x => x.ver !== false);
      return pickVer(rows); };
    // Placas de video que en la mayoría de los modelos usan el conector de 16 pines (12V-2x6 / 12VHPWR)
    CT.uses16pin = g => g.vendor === "NVIDIA" && /rtx\s?[45]0\d0/i.test(g.name) && g.tgp >= 200;
    C.findPsuFor = (w, g) => { const base = C.findPsu(w, true);
      if (!g || !CT.uses16pin(g) || !base.length) return base;
      // act. 55: Bronze o mejor también acá; de 250 W para arriba (RTX 5070 en adelante) se exige ATX 3.x con el conector de
      // 16 pines nativo si existe en el catálogo, sin importar la diferencia de precio (es una pieza de $1–13 millones)
      const a3 = inCat("fuentes").filter(p => { const s = psuSpec(p.name); return s.w && s.w >= w && s.w <= w + 250 && s.cert && s.certRank >= 2 && /atx\s?3|12vhpwr|12v-?2x6|pcie\s?5/i.test(p.name) && !/combo|gabinete/i.test(p.name); });
      const l3 = C.cheapest(a3, 40), b3 = l3.filter(x => CT.psuBrand(x.g.name)), best3 = (b3.length && (!l3.length || b3[0].p <= l3[0].p + Math.max(35000, l3[0].p * 0.5)) ? b3.concat(l3.filter(x => !b3.includes(x))) : l3).slice(0, 3);
      const must = g.tgp >= 250, n3 = x => (CT.psuBrand(x.g.name) ? "Marca reconocida, " : "") + "ATX 3.x: trae el conector de 16 pines de la placa, sin adaptador.";
      return best3.length && (must || best3[0].p <= base[0].p * 1.2) ? best3.map(x => Object.assign(x, { note: n3(x) })) : base.map(x => Object.assign(x, { note: (x.note ? x.note + " " : "") + "Usá el adaptador de 16 pines que viene con la placa de video." })); };

    /* act. 45: el catálogo no cambia mientras la página está abierta, así que cada búsqueda de pieza se calcula una sola vez
       por combinación de datos (antes Armado repetía las mismas búsquedas entre miles de productos decenas de veces).
       Se devuelve una copia de cada resultado porque quien la usa le agrega notas. */
    const memoK = (f, key) => { const m = new Map(); return (...a) => { const k = key(...a); let v = m.get(k);
      if (v === undefined) { v = f(...a); m.set(k, v); } return Array.isArray(v) ? v.map(x => Object.assign({}, x)) : v; }; };
    const cpuKey = c => [c.id, c.name, c.socket, c.maxp, c.tdp, c.mem].join("|");
    C.findPsu = memoK(C.findPsu, (w, gpu) => w + "|" + !!gpu);
    C.findMobo = memoK(C.findMobo, c => c.socket);
    C.findRam = memoK(C.findRam, (c, gb) => c.mem + "|" + gb);
    C.findSsd = memoK(C.findSsd, gb => gb);
    C.findCooler = memoK(C.findCooler, cpuKey);
    C.findMoboFor = memoK(C.findMoboFor, (c, ddr) => cpuKey(c) + "|" + (ddr || ""));
    /* act. 55: memoria de la plataforma. Si el socket acepta DDR4 y DDR5 (LGA1700), se elige la combinación placa + memoria
       más barata de las dos y se usa la MISMA en la placa, sus alternativas y la memoria (antes podía salir una placa DDR5
       con memoria DDR4). */
    C.platDdr = memoK((c, gb) => {
      if (c.mem !== "DDR4/DDR5") return c.mem;
      const cost = d => { const m = C.findMoboFor(c, d)[0], r = C.findRam({ mem: d }, gb)[0]; return m && r ? m.p + r.p : Infinity; };
      const c4 = cost("DDR4"), c5 = cost("DDR5");
      return c4 === Infinity && c5 === Infinity ? null : c4 <= c5 ? "DDR4" : "DDR5";
    }, (c, gb) => cpuKey(c) + "|" + gb);
    C.findCase = memoK(C.findCase, (m, gn, gc) => [m, gn, gc].join("|"));
    C.findPsuFor = memoK(C.findPsuFor, (w, g) => [w, g && g.vendor, g && g.name, g && g.tgp].join("|"));

    /* ---------- lógica de armado (la misma que usaba armado.html) ---------- */
    C.cpuFps = c => c.s ? HW.ref.gpu_fps_ref * c.s / HW.ref.cpu_score_ref : null;
    /* act. 55 (juez gamer): para RECOMENDAR una compra también se aceptan los procesadores con puntaje estimado («se») de
       confianza alta o media, con un margen en contra (puntaje ×0,95). Antes se excluían todos y los armados salían siempre
       con el i5-14400F, aunque un Ryzen 5 5600 + A520M cuesta ~$117.000 menos y rinde parecido para jugar. Los de confianza
       baja (supuestos nuestros sin medición, p. ej. Ryzen 5 5500) siguen sin recomendarse para comprar. */
    C.cpuS = c => !c || !c.s ? null : !c.se ? c.s : c.se.conf === "baja" ? null : Math.round(c.s * 0.95 * 10) / 10;
    C.cpuFpsRec = c => C.cpuS(c) ? HW.ref.gpu_fps_ref * C.cpuS(c) / HW.ref.cpu_score_ref : null;
    C.pickCpu = (Gv, factor, vendor) => {
      const l = HW.cpus.filter(c => C.cpuS(c) && (!vendor || c.vendor === vendor)).sort((a, b) => C.cpuS(a) - C.cpuS(b));
      // entre los que alcanzan, el más barato con stock (si ninguno tiene precio, el de menor puntaje que alcanza)
      const okAll = l.filter(c => C.cpuFpsRec(c) >= factor * Gv);
      if (!okAll.length) return { c: l[l.length - 1], short: true };
      const price = c => { const x = C.findCpu ? C.findCpu(c)[0] : null; return x ? x.p : Infinity; };
      const best = okAll.reduce((m, c) => price(c) < price(m) ? c : m, okAll[0]);
      return { c: best, short: false };
    };
    C.psuFor = (g, c) => { const base = (c.maxp || c.tdp * 2) + g.tgp + 100, min = Math.max(g.psu, CT.up50(base)), sug = Math.max(min, CT.up50(base * 1.25)); return { min, sug, base }; };
    /* Procesador para cada nivel (mínimo / sugerido). vendor = "AMD" | "Intel" fuerza la marca; sin vendor se elige
       la plataforma más barata completa (procesador + placa madre + memoria + resto) entre las dos que alcanzan. */
    C.pickPair = (g, res, vendor) => {
      const Gv = g.p[res];
      const mk = (f, kind) => {
        if (vendor) return C.pickCpu(Gv, f, vendor);
        const a = C.pickCpu(Gv, f, "AMD"), b = C.pickCpu(Gv, f, "Intel");
        if (a.short !== b.short) return a.short ? b : a;
        const cost = x => { const t = C.total(C.parts(g, x.c, x.short, kind, res)); return t.missing.length ? Infinity : t.total; };
        const ca = cost(a), cb = cost(b);
        if (ca !== cb) return ca < cb ? a : b;
        return a.c.s <= b.c.s ? a : b;
      };
      return { cMin: mk(.8, "min"), cSug: mk(1.0, "sug") };
    };
    const MOBO_WHY = { AM5: "Chipset A620 (básico) o B650/B850 (recomendado). Solo DDR5.", AM4: "Chipset A520/B450 (básico) o B550 (recomendado). Solo DDR4; verificá la BIOS para el modelo exacto.",
      LGA1851: "Chipset B860 (recomendado) o Z890 (para overclock). Solo DDR5.", LGA1700: "Chipset B660/B760 (recomendado) o Z690/Z790 (para overclock). Acepta DDR4 o DDR5 según la placa: la memoria debe coincidir con ella." };

    /* Devuelve las partes de UNA configuración. Cada parte tiene una clave estable (slot + modelo) para detectar
       cuáles coinciden entre mínimo y sugerido. */
    C.parts = (g, c, short, kind, res, ov = {}) => {
      const ramGb = Math.max(kind === "min" ? 16 : 32, ov.ram || 0), ssdGb = Math.max(kind === "min" ? 500 : 1000, ov.ssd || 0), p = C.psuFor(g, c), psuW = kind === "min" ? p.min : p.sug;
      const ssdLabel = ssdGb >= 1000 ? ssdGb / 1000 + " TB" : ssdGb + " GB", ddr = C.platDdr(c, ramGb) || c.mem;   // act. 55: misma DDR en placa y memoria
      return [
        { slot: "gpu", label: "Placa de video", key: "gpu:" + g.id, title: "Placa de video: " + g.name,
          why: `${g.vram} GB de VRAM · consumo ${g.tgp} W (${g.vendor}).`, shop: C.findGpu(g) },
        { slot: "cpu", label: "Procesador", key: "cpu:" + c.id, title: "Procesador: " + c.name,
          why: `${c.socket} · ${c.mem} · ${c.tdp} W base, ${c.maxp ? `hasta ~${c.maxp} W${c.vendor === "AMD" ? " (estimado)" : ""}` : "potencia máxima no publicada"}.` +
            (c.s ? ` Puntaje de juegos ${c.s}/100${c.se ? " (estimado: para elegirlo le restamos un 5 %)" : ""} (≈${Math.round(C.cpuFps(c))} FPS máx. en el suite).` : "") +
            (short ? " Es el más potente de la lista y aun así podría limitar a esta placa." : ""), shop: C.findCpu(c) },
        { slot: "psu", label: "Fuente de poder", key: "psu:" + psuW + (CT.uses16pin(g) ? ":16" : ""), title: `Fuente de poder: ${psuW} W o más`,
          why: "Incluye procesador al máximo + placa + ~100 W del resto. " + (kind === "min" ? "Es el piso: no bajes de este valor." : "Con ~25 % de margen para que trabaje holgada y dure más.") +
            (CT.uses16pin(g) ? " Esta placa usa en la mayoría de los modelos el conector de 16 pines (12V-2x6): se prefieren fuentes ATX 3.x que lo traen; si no, se usa el adaptador que viene con la placa." : " Debe tener los conectores de la placa (8 pines PCIe) y ser 80 Plus Bronze o mejor (act. 55): una genérica sin certificar es lo primero que conviene evitar."), shop: C.findPsuFor(psuW, g), watts: psuW },
        C.moboPart(c, ddr),
        { slot: "ram", label: "Memoria RAM", key: "ram:" + ramGb + ":" + ddr, title: `Memoria RAM: ${ramGb} GB ${ddr === "DDR4/DDR5" ? "(DDR4 o DDR5 según la placa)" : ddr}`,
          why: "En dos módulos (dual channel). " + (kind === "min" ? "16 GB es lo que piden hoy los juegos exigentes." : "32 GB da margen para juegos nuevos y varias aplicaciones a la vez."), shop: C.findRam({ mem: ddr }, ramGb) },
        { slot: "ssd", label: "Almacenamiento", key: "ssd:" + ssdGb, title: `Almacenamiento: SSD ${ssdLabel} (NVMe preferido)`,
          why: "Cyberpunk 2077 y Black Myth: Wukong exigen SSD; ocupan 70 y 130 GB.", shop: C.findSsd(ssdGb) },
      ].concat(C.extraParts(c, g, ddr));
    };
    /* placa madre con aviso de BIOS y sin placas de entrada para procesadores de alto consumo */
    C.moboPart = (c, ddr) => { const shop = C.findMoboFor(c, ddr || undefined), b = shop[0];
      const heavy = (c.maxp || 0) > 160;
      return { slot: "mobo", label: "Placa madre", key: "mobo:" + (b ? b.g.id : c.socket) + (b && b.bios === "bios" ? ":bios" : ""), title: `Placa madre (socket ${c.socket})`,
        why: MOBO_WHY[c.socket] + (heavy ? ` Para un procesador de ~${c.maxp} W se evitan las placas de entrada (A620/H610), que suelen quedar justas de alimentación.` : "") +
          (b && b.bios === "bios" ? ` ⚠ La más conveniente puede necesitar actualizar la BIOS para ${c.name}.` : ""), shop }; };
    /* disipador (si el procesador no lo trae) y gabinete */
    C.extraParts = (c, g, ddr) => {
      const out = [], cpuL = C.findCpu(c)[0], inc = CT.coolerIncluded(c, cpuL ? cpuL.g.name : "");
      if (inc !== true) { const tier = C.coolerTier(c), w = c.maxp || Math.round((c.tdp || 65) * 1.35);
        out.push({ slot: "cooler", label: "Disipador del procesador", key: "cooler:" + tier + ":" + inc, title: `Disipador del procesador${inc === null ? " (si no lo trae)" : ""}`,
          why: (inc === false ? "Este procesador (o la publicación más barata) viene sin disipador. " : "No sabemos si la caja trae disipador: confirmalo con la tienda; si lo trae, podés sacarlo del total. ") +
            (tier === 1 ? `Consume hasta ~${w} W: alcanza un disipador de aire común.` : tier === 2 ? `Consume hasta ~${w} W: hace falta un disipador de aire tipo torre o una líquida de 240 mm.` : `Consume hasta ~${w} W: conviene una refrigeración líquida de 360 mm.`) +
            " Primero van los que tienen el soporte para " + c.socket + " verificado en la ficha del fabricante.", shop: C.findCooler(c), optional: inc === null }); }
      const mobo = C.findMoboFor(c, ddr || undefined)[0], f = mobo ? moboSpec(mobo.g.name).form : null;
      out.push({ slot: "case", label: "Gabinete", key: "case:" + (f || "?"), title: `Gabinete${f ? " (para placa " + f + ")" : " (para placa ATX)"}`,
        why: (g ? `Primero van los gabinetes con ficha del fabricante verificada (tamaño de placa y largo de la placa de video); los demás dicen qué confirmar. ` : "") + "Que entre la fuente (ATX) y, si elegís líquida, que tenga lugar para el radiador.",
        shop: C.findCase(mobo && mobo.g.name, g && (C.findGpu(g)[0] || {}).g ? C.findGpu(g)[0].g.name : null, g && g.id) });
      return out;
    };
    /* Separa lo compartido de lo propio de cada configuración (comparando slot por slot). */
    C.split = (minP, sugP) => {
      const shared = [], onlyMin = [], onlySug = [];
      minP.forEach((a, i) => { const b = sugP[i]; if (b && a.slot === b.slot && a.key === b.key) shared.push(a); else { onlyMin.push(a); onlySug.push(b); } });
      return { shared, onlyMin: onlyMin.filter(Boolean), onlySug: onlySug.filter(Boolean) };
    };
    /* Total de UNA configuración: suma lo compartido + lo propio una sola vez cada parte. */
    C.total = parts => {
      let total = 0, priced = 0; const missing = [];
      parts.forEach(p => { const best = p.shop && p.shop[0]; if (best) { total += best.p; priced++; } else missing.push(p.label); });
      return { total, priced, count: parts.length, missing };
    };
    C.armado = (g, res, vendor) => {
      const { cMin, cSug } = C.pickPair(g, res, vendor);
      const min = C.parts(g, cMin.c, cMin.short, "min", res), sug = C.parts(g, cSug.c, cSug.short, "sug", res);
      const sp = C.split(min, sug);
      return { cMin, cSug, min, sug, ...sp, totalMin: C.total(min), totalSug: C.total(sug) };
    };
    /* auditoría 18/12 · «Armado de PC» sin presupuesto: con un monto, la placa de video que más rinde cuyo armado COMPLETO
       (configuración mínima, con todas las piezas con precio) entra; hasta 3 que entran, de la que más rinde a la que menos, y
       «si estirás»: la más barata que rinde al menos un 10 % más. Si ninguna entra, la más barata completa y cuánto falta.
       Usa el mismo armado de la página (C.armado), no calcula nada aparte. */
    C.byBudget = (budget, res, vendor) => {
      const all = [];
      HW.gpus.filter(g => !g.se && C.findGpu(g).length).forEach(g => {
        const A = C.armado(g, res, vendor), t = A.totalMin, ts = A.totalSug;
        if (t.missing.length) return;   // «precio incompleto»: no se puede saber si entra
        all.push({ g, fps: g.p[res], total: t.total, sug: ts.missing.length ? null : ts.total, cpu: A.cMin.c });
      });
      const fit = all.filter(x => x.total <= budget).sort((a, b) => b.fps - a.fps || a.total - b.total);
      const best = fit[0] || null;
      const cheapest = all.slice().sort((a, b) => a.total - b.total)[0] || null;
      const next = best ? all.filter(x => x.total > budget && x.fps >= best.fps * 1.1).sort((a, b) => a.total - b.total)[0] || null : null;
      return { budget, fit: fit.slice(0, 3), best, next, cheapest: best ? null : cheapest };
    };
    C.bucket = fps => fps >= 100 ? ["c-ok", "Excelente"] : fps >= 60 ? ["c-ok", "Muy bueno"] : fps >= 45 ? ["c-warn", "Jugable"] : ["c-bad", "Justo"];
    return C;
  };

  /* auditoría 18/12 · links de Google Maps: 32 de 33 tiendas enlazaban una búsqueda genérica por dominio
     (google.com/maps/search/compragamer.com). Cuando stores.json tiene la dirección del local, el enlace busca el nombre de la
     ficha + esa dirección (formato oficial de Google: maps/search/?api=1&query=…). Sin dirección se deja el enlace que había:
     no se inventan direcciones. CT.cleanAddr deja una sola dirección (sin aclaraciones entre paréntesis ni la segunda sucursal). */
  CT.cleanAddr = a => {
    a = String(a || "").replace(/\s*\([^)]*\)/g, "").replace(/\s*«[^»]*»/g, "").replace(/\s+/g, " ").trim();
    const y = a.match(/^(.*?\d+[^,]*?)\s+y\s+[A-ZÁÉÍÓÚÑ]/);
    if (y) { const city = a.split(",").slice(-1)[0].trim(); a = y[1].replace(/,\s*$/, "") + (city && !y[1].includes(city) ? ", " + city : ""); }
    return a.replace(/\s+,/g, ",").replace(/,\s*$/, "");
  };
  CT.mapsQuery = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  CT.genericMaps = u => /google\.[a-z.]+\/maps\/search\/[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?$/i.test(String(u || ""));
  /* enlace de la reputación (r) de una tienda (s, nombre name): el mismo si ya apunta a un local; si es genérico y hay dirección, el local */
  CT.repMapsUrl = (name, s, r) => {
    const a = s && s.contact && s.contact.address;
    if (!r || !r.url) return null;
    if (!CT.genericMaps(r.url) || !a) return r.url;
    return CT.mapsQuery(String(r.listing || name).replace(/[.\s]+$/, "") + ", " + CT.cleanAddr(a));
  };
  CT.addrMapsUrl = (name, a) => a ? CT.mapsQuery(name + ", " + CT.cleanAddr(a)) : null;

  /* auditoría 18/12: monto escrito como en el inicio («1.500.000», «1,5 millones», «800 mil», «1 palo y medio») → pesos */
  CT.parseMoney = t => {
    t = String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const m = t.match(/(\d+(?:[.,]\d+)*)\s*(millones|millon|palos?|mil|lucas?|k|m)?\b/);
    if (!m) return /\b(un|1) (palo|millon)\b/.test(t) ? (/y medio/.test(t) ? 1500000 : 1000000) : 0;
    const u = m[2] || "", x = m[1]; let n;
    if (/^(millones|millon|palos?|m)$/.test(u)) { n = parseFloat(x.replace(/\./g, "").replace(",", ".")); if (/y medio/.test(t)) n += 0.5; n *= 1e6; }
    else if (/^(mil|lucas?|k)$/.test(u)) n = parseFloat(x.replace(/\./g, "").replace(",", ".")) * 1e3;
    else n = +x.replace(/[.,]/g, "");
    return Math.round(n) || 0;
  };

  root.CT = CT;
  if (typeof module !== "undefined" && module.exports) module.exports = CT;
})(typeof self !== "undefined" ? self : this);
