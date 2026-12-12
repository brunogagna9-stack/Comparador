/* KyraNoHard · «Armalo vos»: motor de compatibilidad pieza por pieza (actualización 28).
   Se usa desde armar.html y desde las pruebas en Node.

   Cada dato tiene un origen:
     "fab"    dato del fabricante (base de hardware, tabla verificada con enlace a la ficha oficial, Icecat)
     "regla"  regla fija de la norma (p. ej. AM4 solo usa DDR4; una placa «B650M» es Micro-ATX; un gabinete ATX acepta Micro-ATX)
     "tienda" lo que dice el título de la publicación (solo se usa para identificar el producto: socket, DDR, potencia…)
   Cada control entre dos piezas da:
     "ok"  compatible y comprobado · "no" incompatible (con el motivo) · "unk" no se puede comprobar (falta el dato, con el motivo)
   Un producto se ofrece como COMPATIBLE solo si todos sus controles dan "ok". Si alguno da "unk" va a la sección aparte
   «No pudimos verificar la compatibilidad»; nunca se muestra como compatible algo que no se comprobó. */
(function (root) {
  "use strict";
  const CT = root.CT || (typeof require === "function" ? require("./lib.js") : null);
  const FX = root.FX || (typeof require === "function" ? require("./facets.js") : null);
  const B = {};

  B.SLOTS = [
    { k: "cpu", l: "Procesador", cat: "procesadores", req: true },
    { k: "cooler", l: "Cooler del procesador", cat: "refrigeracion", req: true },
    { k: "mobo", l: "Motherboard", cat: "motherboards", req: true },
    { k: "ram", l: "Memoria RAM", cat: "memorias-ram", req: true, multi: 4 },
    { k: "ram2", l: "Memoria RAM 2", cat: "memorias-ram", base: "ram" },
    { k: "ram3", l: "Memoria RAM 3", cat: "memorias-ram", base: "ram" },
    { k: "ram4", l: "Memoria RAM 4", cat: "memorias-ram", base: "ram" },
    { k: "ssd", l: "Almacenamiento", cat: "almacenamiento", req: true, multi: 4 },
    { k: "ssd2", l: "Almacenamiento 2", cat: "almacenamiento", base: "ssd" },
    { k: "ssd3", l: "Almacenamiento 3", cat: "almacenamiento", base: "ssd" },
    { k: "ssd4", l: "Almacenamiento 4", cat: "almacenamiento", base: "ssd" },
    { k: "gpu", l: "Placa de video", cat: "placas-de-video", req: true },
    { k: "case", l: "Gabinete", cat: "gabinetes", req: true },
    { k: "fan", l: "Ventiladores de gabinete", cat: "refrigeracion", req: false, multi: 3 },
    { k: "fan2", l: "Ventiladores de gabinete 2", cat: "refrigeracion", base: "fan" },
    { k: "fan3", l: "Ventiladores de gabinete 3", cat: "refrigeracion", base: "fan" },
    { k: "psu", l: "Fuente", cat: "fuentes", req: true },
    { k: "monitor", l: "Monitor", cat: "monitores", req: false, per: true },
    { k: "mouse", l: "Mouse", cat: "mouses", req: false, per: true },
    { k: "kb", l: "Teclado", cat: "teclados", req: false, per: true },
    { k: "hp", l: "Auriculares", cat: "auriculares", req: false, per: true },
  ];
  /* lugares extra (2.ª memoria, 2.º disco, más ventiladores): mismo tipo de pieza que su lugar base */
  B.base = k => { const s = B.SLOTS.find(x => x.k === k); return (s && s.base) || k; };
  B.MAIN = () => B.SLOTS.filter(s => !s.base);
  B.slot = k => B.SLOTS.find(s => s.k === k);
  const SOCKETS = ["AM4", "AM5", "LGA1700", "LGA1851", "LGA1200"];
  B.SOCKETS = SOCKETS;
  B.FORMS = ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX"];
  // qué placas entran en cada formato de gabinete (norma ATX: los agujeros de Micro-ATX y Mini-ITX son un subconjunto)
  const FORM_FITS = { "E-ATX": ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX"], "ATX": ["ATX", "Micro-ATX", "Mini-ITX"], "Micro-ATX": ["Micro-ATX", "Mini-ITX"], "Mini-ITX": ["Mini-ITX"] };
  B.FORM_FITS = FORM_FITS;
  /* Montajes equivalentes publicados por los fabricantes de procesadores:
     AMD: los coolers de AM4 se montan en AM5 con la placa trasera de fábrica · Intel: LGA1851 usa el mismo montaje que LGA1700. */
  const MOUNT_EQ = { AM5: ["AM4"], LGA1851: ["LGA1700"] };
  B.MOUNT_SRC = { AM5: "https://www.amd.com/en/partner/articles/socket-am5-change-game.html", LGA1851: "https://www.intel.com/content/www/us/en/support/articles/000099700.html" };

  const f = (v, src, extra) => v == null ? null : Object.assign({ v, src }, extra || {});
  const esc = s => String(s ?? "");

  B.create = function (C, VER) {
    const E = { C, VER: VER || {} };
    FX.init(C); FX.clear(C.PR || []);
    const rx = (m, x) => { const a = new RegExp(m, "i"), b = x ? new RegExp(x, "i") : null; return n => a.test(n) && !(b && b.test(n)); };
    const prep = l => (l || []).map(e => Object.assign({ t: rx(e.m, e.x) }, e));
    const VC = prep(E.VER.coolers), VK = prep(E.VER.cases), VG = prep(E.VER.gpus);
    E.verCooler = n => VC.find(e => e.t(n)) || null;
    E.verCase = n => VK.find(e => e.t(n)) || null;
    const VARIANT = /\b(max|plus)\b/i;   // «EAGLE MAX», «VENTUS 2X PLUS»: otro diseño, otro largo
    E.verGpu = (n, chip) => VG.find(e => e.t(n) && (!e.chip || e.chip === chip) && (!VARIANT.test(n) || VARIANT.test(e.name))) || null;
    const src = e => ({ url: e.src, date: e.d, ref: e.name });

    /* ---------- qué productos pertenecen a cada lugar ---------- */
    const BAD = /\bcombo\b|\bkit\b(?!.*\b(x2|2x)\b.*\b(ddr|gb)\b)|\bpack\b|bundle|\+\s*(mouse|teclado|auricular|fuente|placa)|usado|reacondicionad|exhibici|repuesto|soporte|cable\b/i;
    const BADP = /\bcombo\b|\bkit\b|\bpack\b|bundle|usado|reacondicionad|exhibici|repuesto/i;   // periféricos: «con cable» es válido
    E.isSlotProduct = (k, g) => {
      const n = g.name; k = B.base(k);
      if (k === "mouse" || k === "kb" || k === "hp") { if (BADP.test(n)) return false; }
      else if (k === "fan") { if (/usado|reacondicionad|exhibici|repuesto/i.test(n)) return false; }
      else if (k !== "ram" && BAD.test(n)) return false;
      if (k === "ram" && /\bcombo\b|usado|reacondicionad/i.test(n)) return false;
      switch (k) {
        case "cpu": return !!FX.cpuFamily(n) && !/cooler|disipador|notebook|\bpc\b/i.test(n) && !/Servidor/.test(FX.cpuFamily(n));
        case "cooler": { const t = FX.val(g, FX.defs("refrigeracion")[0]); return t === "Líquida (watercooler)" || t === "Cooler de aire para procesador"; }
        case "mobo": return !/notebook|\bpc\b/i.test(n);
        case "ram": return /ddr|memoria|ram/i.test(n) && !/^(mb|mother|mainboard|placa madre)\b|\bmother(board)?\b|\b(notebook|pc)\s+(gamer|armada)\b|^(notebook|pc)\b/i.test(n);   // hay placas madre publicadas en la categoría de memorias
        case "ssd": { const t = FX.val(g, FX.defs("almacenamiento")[0]); return !!t && /^(SSD NVMe|SSD SATA|SSD M\.2|SSD \(sin|Disco rígido)/.test(t)
          && !/extern|\bext\b|port[aá]til|portable|carry|enclosure|cofre|carcasa|adaptador|docking|\busb\b|rugged/i.test(n); }
        case "gpu": return !!(C.hwGpu(n) || C.hwGpuX(n)) && !/^pc\b|notebook|\bkit\b/i.test(n);
        case "case": return /^(gabinete|gab)\b/i.test(n) && !/\bkit\b|combo|tec\+|teclado|mouse/i.test(n);
        case "psu": return !!CT.parse(n, "fuentes").w && !/gabinete|combo|\bkit\b/i.test(n);
        case "monitor": return /monitor/i.test(n);
        case "fan": return FX.val(g, FX.defs("refrigeracion")[0]) === "Ventiladores para gabinete";
        case "mouse": return /\bmouse\b|\bmice\b/i.test(n) && !/pad\b|mousepad|alfombr|teclado|bungee|soporte|funda/i.test(n);
        case "kb": return /teclado|keyboard/i.test(n) && !/mouse|keycap|funda|soporte|cubre|protector|reposa/i.test(n);
        case "hp": return /auricular|headset|vincha|headphone|cascos?\b/i.test(n) && !/soporte|almohadill|adaptador|cable\b|funda|repuesto/i.test(n);
      }
      return false;
    };

    /* ---------- atributos de cada pieza con su origen ---------- */
    E.attrs = (k, g) => {
      const n = g.name, a = {}; k = B.base(k);
      if (k === "cpu") {
        const hw = C.hwCpu(n);
        if (hw) { a.hw = hw; a.socket = f(hw.socket, "fab", { url: hw.vurl }); a.mem = f(hw.mem, "fab");
          // act. 55 (juez de datos): en AMD la potencia máxima no es de la ficha: es el TDP × 1,35 (estimado); en Intel sí es oficial
          a.maxp = hw.vendor === "AMD" ? f(hw.maxp, "regla", { note: "estimado: TDP × 1,35 (AMD no publica la potencia máxima)" }) : f(hw.maxp, "fab");
          // la ficha agrupa variantes con y sin «F» (12700 / 12700F): los gráficos integrados se deciden por el modelo exacto del título
          const t = CT.hasIgpu(n);
          if (hw.spec && typeof hw.spec.igpu === "boolean") a.igpu = t != null && t !== hw.spec.igpu ? f(t, "regla", { note: t ? "el modelo del título no lleva «F»: trae gráficos integrados" : "el modelo del título lleva «F»: no trae gráficos integrados" }) : f(hw.spec.igpu, "fab"); }
        if (!a.socket) { const s = FX.cpuSocket(n); if (s && SOCKETS.includes(s)) a.socket = f(s, /am[45]|1700|1851|1200/i.test(n) ? "tienda" : "regla"); }
        if (!a.mem && a.socket) a.mem = f({ AM4: "DDR4", AM5: "DDR5", LGA1851: "DDR5", LGA1200: "DDR4", LGA1700: "DDR4/DDR5" }[a.socket.v], "regla");
        if (!a.igpu) { const t = CT.hasIgpu(n); if (/sin (video|gr[aá]ficos)|s\/\s?video/i.test(n)) a.igpu = f(false, "tienda"); else if (/c\/\s?video|con video/i.test(n)) a.igpu = f(true, "tienda"); else if (t != null) a.igpu = f(t, "regla"); }
        const ci = CT.coolerIncluded(hw || {}, n); if (ci != null) a.cooler = f(ci, /cooler|tray|oem|wraith|laminar/i.test(n) ? "tienda" : "regla");
      } else if (k === "mobo") {
        const s = CT.parse(n, "motherboards");
        if (s.socket) a.socket = f(s.socket, /am[45]|1700|1851|1200/i.test(n) ? "tienda" : "regla");
        if (s.chipset) a.chipset = f(s.chipset, "tienda");
        if (s.ddr) a.ddr = f(s.ddr, s.ddrBySocket ? "regla" : "tienda");
        if (s.form) a.form = f(s.form, /atx|itx/i.test(n) ? "tienda" : "regla");
        // «B650E-I», «Z890-ITX»: Mini-ITX aunque la I vaya separada por guion
        if (!a.form && /\b[abxhz]\d{3}e?[-\s](i|itx)\b/i.test(n)) a.form = f("Mini-ITX", "regla", { note: "la «I» del modelo indica Mini-ITX" });
        // Convención de ASUS, MSI, Gigabyte y ASRock: chipset con «M» = Micro-ATX, con «I» = Mini-ITX, sin letra = ATX.
        // No se aplica a los modelos tope de gama, que a veces son E-ATX.
        if (!a.form && s.chipset && /\b(asus|msi|gigabyte|aorus|asrock|rog|tuf|prime|mag|mpg|pro)\b/i.test(n) && !/extreme|xtreme|godlike|creator|sage|dominus|\bws\b|e-?atx/i.test(n)
          && new RegExp("\\b" + s.chipset + "(?![mi])", "i").test(n)) a.form = f("ATX", "regla", { note: "el modelo no lleva «M» ni «I» después del chipset: es ATX según la convención de nombres del fabricante" });
      } else if (k === "ram") {
        const s = CT.parse(n, "memorias-ram");
        if (s.ddr) a.ddr = f(s.ddr, "tienda");
        const lap = !!s.laptop || /so-?dimm|notebook|laptop/i.test(n);
        a.sodimm = f(lap, lap ? "tienda" : "regla");
        if (s.gb) a.gb = f(s.gb, "tienda");
        if (s.mods) a.mods = f(s.mods, "tienda");
      } else if (k === "gpu") {
        const hw = C.hwGpu(n) || C.hwGpuX(n);
        if (hw) { a.hw = hw; a.tgp = f(hw.tgp, "fab", { url: hw.vurl }); if (hw.psu) a.psurec = f(hw.psu, "fab", { url: hw.vurl }); a.pin16 = f(CT.uses16pin(hw), "regla"); }
        const v = E.verGpu(n, hw && hw.id); if (v) { a.len = f(v.len, "fab", src(v)); if (v.slots) a.slots = f(v.slots, "fab", src(v)); }
      } else if (k === "cooler") {
        const t = FX.val(g, FX.defs("refrigeracion")[0]);
        a.type = f(t === "Líquida (watercooler)" ? "aio" : "aire", "tienda");
        const v = E.verCooler(n);
        if (v) { a.sockets = f(v.sockets, "fab", src(v)); if (v.h) a.h = f(v.h, "fab", src(v)); if (v.rad) a.rad = f(v.rad, "fab", src(v)); if (v.type) a.type = f(v.type, "fab", src(v)); if (v.tdp) a.tdp = f(v.tdp, "fab", src(v)); }
        if (!a.rad && a.type.v === "aio") { const m = n.match(/\b(120|240|280|360|420)\s?(mm)?\b/); if (m) a.rad = f(+m[1], "tienda"); }
      } else if (k === "case") {
        const v = E.verCase(n);
        if (v) { a.forms = f(v.forms, "fab", src(v)); if (v.gpu) a.gpuMax = f(v.gpu, "fab", Object.assign(src(v), { note: v.note })); if (v.gpurad) a.gpuMaxRad = f(v.gpurad, "fab", src(v)); if (v.cpuh) a.coolerMax = f(v.cpuh, "fab", src(v)); if (v.rad) a.rads = f(v.rad, "fab", src(v)); }
        if (!a.forms) { const c = FX.val(g, FX.defs("gabinetes")[0]); const top = { "E-ATX / Full Tower": "E-ATX", "ATX (Mid Tower)": "ATX", "Micro-ATX": "Micro-ATX", "Mini-ITX": "Mini-ITX" }[c];
          if (top) a.forms = f(FORM_FITS[top], "regla", { note: `el título dice ${c}; por norma acepta ${FORM_FITS[top].join(", ")}` }); }
      } else if (k === "psu") {
        const s = CT.parse(n, "fuentes");
        if (s.w) a.w = f(s.w, "tienda");
        a.atx3 = f(!!(s.atx3 || /12vhpwr|12v-?2x6|pcie\s?5/i.test(n)), "tienda");
        if (s.cert) a.cert = f(s.cert, "tienda");
      } else if (k === "ssd") {
        const t = FX.val(g, FX.defs("almacenamiento")[0]); a.kind = f(t, "tienda");
      } else if (k === "fan") {
        const m = n.match(/\b(80|92|120|140|200)\s?mm\b/i) || n.match(/\b(120|140)\b/); if (m) a.size = f(+m[1], "tienda");
        const c = n.match(/\b(?:x\s?|pack\s?(?:x\s?)?|kit\s?(?:x\s?)?)([2-6])\b|\b([2-6])\s?(?:en\s?1|in\s?1|unidades|ventiladores|fans?)\b/i);
        a.count = f(c ? +(c[1] || c[2]) : 1, c ? "tienda" : "regla");
      }
      return a;
    };

    /* atributos de lo que el usuario YA TIENE (eligió el modelo o cargó el dato a mano) */
    E.slotAttrs = (k, entry, byId) => {   // k puede ser un lugar extra (ram2): se lee como su lugar base
      if (!entry || entry.skip) return null;
      let a = {};
      if (entry.id && byId(entry.id)) a = E.attrs(k, byId(entry.id));
      if (entry.attrs) for (const [key, v] of Object.entries(entry.attrs)) if (v != null && v !== "") a[key] = f(key === "forms" ? FORM_FITS[v] || [v] : (typeof v === "string" && /^\d+$/.test(v) ? +v : v), "usuario");
      return a;
    };

    /* ---------- marca (para las pestañas AMD / Intel / NVIDIA) ---------- */
    E.brand = (k, g, a) => {
      a = a || E.attrs(k, g); k = B.base(k);
      if (k === "cpu") return FX.cpuBrand(g.name) || (a.socket ? (/^AM/.test(a.socket.v) ? "AMD" : "Intel") : null);
      if (k === "mobo") return a.socket ? (/^AM/.test(a.socket.v) ? "AMD" : "Intel") : null;
      if (k === "gpu") { const v = a.hw && a.hw.vendor; if (v) return v; const n = g.name;
        return /\b(rtx|gtx|geforce|nvidia|gt\s?\d{3,4})\b/i.test(n) ? "NVIDIA" : /\brx\s?\d{3,4}|radeon/i.test(n) ? "AMD" : /\barc\s?[ab]\d{3}/i.test(n) ? "Intel" : null; }
      return null;
    };
    /* generación de la pieza para el orden «Recomendados» (más nueva = mayor) */
    const GEN = { AM5: 3, LGA1851: 3, LGA1700: 2, AM4: 2, LGA1200: 1 };
    E.gen = (k, a) => { k = B.base(k);
      if ((k === "cpu" || k === "mobo") && a.socket) return GEN[a.socket.v] || 0;
      if (k === "ram" && a.ddr) return a.ddr.v === "DDR5" ? 2 : a.ddr.v === "DDR4" ? 1 : 0;
      if (k === "gpu" && a.hw) { const id = a.hw.id || ""; return /^(rtx-50|rx-90|arc-b)/.test(id) ? 3 : /^(rtx-40|rx-7)/.test(id) ? 2 : 1; }
      return 0;
    };

    /* ---------- controles entre dos piezas ---------- */
    const OK = (txt, srcs) => ({ s: "ok", txt, srcs }), NO = txt => ({ s: "no", txt }), UNK = txt => ({ s: "unk", txt }), WARN = txt => ({ s: "warn", txt });
    const has = (a, key) => a && a[key] && a[key].v != null;
    const norm = s => /^LGA115/.test(s) ? "LGA115x" : s;
    const mountOk = (cpuSock, list) => list.includes(norm(cpuSock)) || (MOUNT_EQ[cpuSock] || []).some(s => list.includes(s));
    const ANY = (E.VER.rules || {}).gpu_any || null;    // largo de la placa de video más larga que existe
    // estimación de consumo de todo el equipo (procesador a máxima potencia + placa + 75 W del resto)
    E.watts = X => { const c = X.cpu && X.cpu.maxp ? X.cpu.maxp.v : null, g = X.gpu && X.gpu.tgp ? X.gpu.tgp.v : 0; return c == null ? null : Math.round(c + g + 75); };
    E.psuNeed = X => {
      if (X.gpu && X.gpu.psurec) return { w: X.gpu.psurec.v, why: `fuente recomendada por el fabricante del chip para esta placa (${X.gpu.psurec.v} W)`, src: "fab" };
      if (X.gpu && !X.gpu.tgp) return null;                                       // hay placa de video pero sin consumo conocido
      const w = E.watts(X); if (w == null) return null;
      const need = Math.ceil(w * 1.3 / 50) * 50;
      return { w: need, why: `consumo estimado ${w} W + 30 % de margen`, src: "regla" };
    };
    const PAIRS = [
      ["cpu", "mobo", (c, m) => {
        if (!has(c, "socket") || !has(m, "socket")) return UNK("falta el socket de " + (!has(c, "socket") ? "el procesador" : "la motherboard"));
        if (c.socket.v !== m.socket.v) return NO(`socket distinto: el procesador es ${c.socket.v} y la placa ${m.socket.v}`);
        const out = OK(`mismo socket (${c.socket.v})`);
        if (c.hw && has(m, "chipset") && CT.biosNeed(c.hw, m.chipset.v) === "bios") out.warn = `la placa ${m.chipset.v} es anterior al procesador: si es de stock viejo puede necesitar actualizar la BIOS (preguntá a la tienda; muchas se actualizan sin procesador)`;
        return out; }],
      ["cpu", "ram", (c, r) => {
        if (!has(r, "ddr")) return UNK("la memoria no indica si es DDR4 o DDR5");
        if (has(c, "mem") && !c.mem.v.split("/").includes(r.ddr.v)) return NO(`el procesador usa ${c.mem.v} y la memoria es ${r.ddr.v}`);
        return OK(`el procesador acepta ${r.ddr.v}`); }],
      ["mobo", "ram", (m, r) => {
        if (has(r, "sodimm") && r.sodimm.v) return NO("es memoria para notebook (SO-DIMM): no entra en una placa de PC");
        if (!has(r, "ddr") || !has(m, "ddr")) return UNK("falta saber si " + (!has(m, "ddr") ? "la placa" : "la memoria") + " es DDR4 o DDR5");
        return m.ddr.v === r.ddr.v ? OK(`las dos son ${r.ddr.v}`) : NO(`la placa usa ${m.ddr.v} y la memoria es ${r.ddr.v}`); }],
      ["cpu", "cooler", (c, k) => {
        if (!has(c, "socket")) return UNK("falta el socket del procesador");
        if (!has(k, "sockets")) return UNK("no tenemos la ficha del fabricante del cooler con los sockets que soporta");
        if (!mountOk(c.socket.v, k.sockets.v)) return NO(`el cooler no trae soporte para ${c.socket.v} (soporta ${k.sockets.v.join(", ")})`);
        const eq = !k.sockets.v.includes(norm(c.socket.v));
        const out = OK(eq ? `soporta ${MOUNT_EQ[c.socket.v][0]}, que usa el mismo montaje que ${c.socket.v} según ${c.socket.v === "AM5" ? "AMD" : "Intel"}` : `soporta ${c.socket.v}`);
        if (has(k, "tdp") && has(c, "maxp") && k.tdp.v < c.maxp.v) out.warn = `el fabricante lo indica para hasta ${k.tdp.v} W y el procesador llega a ~${c.maxp.v} W: puede quedar justo`;
        else if (k.type && k.type.v === "aire" && has(c, "maxp") && c.maxp.v > 170) out.warn = `procesador de ~${c.maxp.v} W: para este consumo se recomienda refrigeración líquida de 360 mm`;
        return out; }],
      ["mobo", "case", (m, k) => {
        if (!has(m, "form")) return UNK("la motherboard no indica su tamaño (ATX, Micro-ATX…)");
        if (!has(k, "forms")) return UNK("no tenemos la ficha del gabinete con los tamaños de placa que acepta");
        return k.forms.v.includes(m.form.v) ? OK(`el gabinete acepta placas ${m.form.v}`) : NO(`la placa es ${m.form.v} y el gabinete acepta ${k.forms.v.join(", ")}`); }],
      ["gpu", "case", (g, k) => {
        if (!has(k, "gpuMax")) return UNK("no tenemos el largo máximo de placa de video que acepta el gabinete");
        if (!has(g, "len")) return ANY && k.gpuMax.v >= ANY.len ? OK(`el gabinete acepta placas de hasta ${k.gpuMax.v} mm y la más larga que se fabricó mide ${ANY.len} mm`)
          : UNK("no tenemos el largo de esta placa de video en la ficha del fabricante");
        return g.len.v <= k.gpuMax.v ? OK(`la placa mide ${g.len.v} mm y el gabinete acepta hasta ${k.gpuMax.v} mm`) : NO(`la placa mide ${g.len.v} mm y el gabinete acepta hasta ${k.gpuMax.v} mm`); }],
      ["cooler", "case", (c, k) => {
        if (c.type && c.type.v === "aio") {
          if (!has(c, "rad")) return UNK("no sabemos la medida del radiador");
          if (!has(k, "rads")) return UNK("no tenemos la ficha del gabinete con los radiadores que acepta");
          return k.rads.v.includes(c.rad.v) ? OK(`el gabinete acepta radiadores de ${c.rad.v} mm`) : NO(`el radiador es de ${c.rad.v} mm y el gabinete acepta ${k.rads.v.join(", ")} mm`);
        }
        if (!has(c, "h")) return UNK("no tenemos el alto del cooler");
        if (!has(k, "coolerMax")) return UNK("no tenemos el alto máximo de cooler que acepta el gabinete");
        return c.h.v <= k.coolerMax.v ? OK(`el cooler mide ${c.h.v} mm de alto y el gabinete acepta hasta ${k.coolerMax.v} mm`) : NO(`el cooler mide ${c.h.v} mm y el gabinete acepta hasta ${k.coolerMax.v} mm`); }],
    ];
    E.PAIRS = PAIRS;
    // la fuente se controla contra el conjunto (procesador + placa de video)
    const psuCheck = (p, X) => {
      if (!has(p, "w")) return UNK("la fuente no indica su potencia");
      const need = E.psuNeed(X); if (!need) return null;           // todavía no hay datos para calcular (falta procesador o placa)
      if (p.w.v < need.w) return NO(`es de ${p.w.v} W y el equipo necesita ${need.w} W (${need.why})`);
      const out = OK(`${p.w.v} W alcanza: ${need.why}`);
      if (X.gpu && has(X.gpu, "pin16") && X.gpu.pin16.v && has(p, "atx3") && !p.atx3.v) out.warn = "la placa de video usa el conector de 16 pines: esta fuente no dice ser ATX 3.x, vas a usar el adaptador que viene con la placa";
      return out;
    };

    /* Controla un producto candidato (o lo ya elegido) para el lugar k contra el resto del armado.
       X = { cpu: attrs, mobo: attrs, … } de las piezas ya elegidas (sin la del lugar k). */
    E.check = (k, a, X) => {
      const res = []; k = B.base(k);
      for (const [p, q, fn] of PAIRS) for (const xk of Object.keys(X)) {   // también contra los lugares extra (ram2 cuenta como memoria)
        const xb = B.base(xk);
        if (p === k && xb === q) res.push(Object.assign({ with: xk }, fn(a, X[xk])));
        else if (q === k && xb === p) res.push(Object.assign({ with: xk }, fn(X[xk], a)));
      }
      if (k === "psu") { const r = psuCheck(a, X); if (r) res.push(Object.assign({ with: "cpu+gpu" }, r)); }
      if ((k === "cpu" || k === "gpu") && X.psu) { const Y = Object.assign({}, X, { [k]: a }); const r = psuCheck(X.psu, Y); if (r) res.push(Object.assign({ with: "psu" }, r)); }
      // gabinetes que pierden largo de placa de video si el radiador va adelante: aviso cuando hay refrigeración líquida
      { const G = k === "gpu" ? a : X.gpu, K = k === "case" ? a : X.case, Q = k === "cooler" ? a : X.cooler;
        if (G && K && Q && has(G, "len") && has(K, "gpuMaxRad") && Q.type && Q.type.v === "aio" && G.len.v > K.gpuMaxRad.v && (k === "gpu" || k === "case" || k === "cooler"))
          res.push({ with: "case", s: "ok", txt: "entra con el radiador arriba", warn: `si montás el radiador adelante el gabinete acepta placas de hasta ${K.gpuMaxRad.v} mm y esta mide ${G.len.v} mm: montalo arriba` }); }
      if (k === "ram" && a.sodimm && a.sodimm.v && !res.some(r => r.s === "no")) res.push({ with: "pc", s: "no", txt: "es memoria para notebook (SO-DIMM): no entra en una placa de PC" });
      if (k === "ram" && has(a, "ddr") && /^DDR[123]$/.test(a.ddr.v) && !res.some(r => r.s === "no")) res.push({ with: "pc", s: "no", txt: `${a.ddr.v}: no la usa ninguna motherboard que se venda hoy` });
      if (k === "cpu" && !X.mobo) {
        if (!has(a, "socket")) res.push({ with: "pc", s: "unk", txt: "no sabemos el socket del procesador" });
        else if (!SOCKETS.includes(a.socket.v)) res.push({ with: "pc", s: "no", txt: `socket ${a.socket.v}: ya no hay motherboards a la venta para este procesador` });
      }
      const st = res.some(r => r.s === "no") ? "no" : res.some(r => r.s === "unk") ? "unk" : "ok";
      return { s: st, res };
    };

    /* Recorre el catálogo para el lugar k: compatibles (comprobados), sin verificar e incompatibles (con conteo por motivo). */
    E.candidates = (k, X, products) => {
      const out = { ok: [], unk: [], no: 0, why: {}, unkWhy: {} };
      for (const g of products) {
        if (g.category !== B.slot(k).cat || !E.isSlotProduct(k, g)) continue;
        const o = C.recOffer(g); if (!o) continue;
        const a = E.attrs(k, g), r = E.check(k, a, X);
        const row = { g, o, p: CT.price(o), a, r, b: E.brand(k, g, a), n: new Set(g.offers.filter(x => x.stock !== false && CT.price(x)).map(x => x.store)).size, gen: E.gen(k, a) };
        if (r.s === "ok") out.ok.push(row);
        else if (r.s === "unk") { out.unk.push(row); r.res.filter(x => x.s === "unk").forEach(x => { out.unkWhy[x.txt] = (out.unkWhy[x.txt] || 0) + 1; }); }
        else { out.no++; const w = r.res.find(x => x.s === "no"); let key = w.txt.replace(/\s*\([^)]*\d[^)]*\)/g, "").trim(); const gen = [[/^es de \d+ W/, "la potencia no alcanza para el equipo"], [/^la placa mide \d+ mm/, "la placa de video es más larga de lo que acepta el gabinete"], [/^el cooler mide \d+ mm/, "el cooler es más alto de lo que acepta el gabinete"]].find(([r]) => r.test(key)); if (gen) key = gen[1]; out.why[key] = (out.why[key] || 0) + 1; }
      }
      const by = (a, b) => a.p - b.p; out.ok.sort(by); out.unk.sort(by);
      return out;
    };

    /* Estado de todo el armado: qué falta, qué se comprobó, avisos y total. */
    E.summary = (build, byId) => {
      const X = {}; for (const s of B.SLOTS) { const a = E.slotAttrs(s.k, build[s.k], byId); if (a) X[s.k] = a; }
      const issues = [], warns = [], checks = [];
      for (const s of B.SLOTS) { if (!X[s.k]) continue; const others = Object.assign({}, X); delete others[s.k];
        const r = E.check(s.k, X[s.k], others);
        r.res.forEach(x => { const key = [s.k, x.with].sort().join("|") + x.txt; if (checks.some(c => c.key === key)) return; checks.push(Object.assign({ key, slot: s.k }, x)); if (x.warn) warns.push(x.warn); }); }
      checks.forEach(c => { if (c.s === "no") issues.push(c); });
      const missing = B.SLOTS.filter(s => s.req && !build[s.k]).map(s => s.k);   // los lugares extra y los periféricos son opcionales
      // sin placa de video: el procesador tiene que tener gráficos integrados
      if (build.gpu && build.gpu.skip && X.cpu && X.cpu.igpu && X.cpu.igpu.v === false) issues.push({ s: "no", slot: "gpu", txt: "el procesador no tiene gráficos integrados: sin placa de video no hay imagen" });
      if (build.gpu && build.gpu.skip && X.cpu && !X.cpu.igpu) checks.push({ s: "unk", slot: "gpu", txt: "no sabemos si el procesador tiene gráficos integrados" });
      if (build.cooler && build.cooler.skip === "incl" && X.cpu && X.cpu.cooler && X.cpu.cooler.v === false) issues.push({ s: "no", slot: "cooler", txt: "este procesador no trae cooler en la caja" });
      const of = b => B.SLOTS.filter(s => B.base(s.k) === b && X[s.k]).map(s => ({ k: s.k, a: X[s.k], e: build[s.k] }));
      const m2 = of("ssd").filter(d => d.a.kind && /NVMe|M\.2/.test(d.a.kind.v || "")).length;
      if (m2 === 1) warns.push("disco M.2: todas las placas de los sockets actuales traen al menos una ranura M.2, pero confirmá cuántas tiene la que elijas si vas a poner más de uno");
      else if (m2 > 1) warns.push(`vas a poner ${m2} discos M.2: confirmá que la placa tenga ${m2} ranuras M.2 (muchas placas económicas y Micro-ATX traen 1 o 2) y si alguna comparte líneas con los puertos SATA`);
      // varias memorias: mismo tipo, cuántos módulos entran y aviso si son modelos distintos
      const rams = of("ram");
      if (rams.length) {
        const ddrs = [...new Set(rams.map(r => r.a.ddr && r.a.ddr.v).filter(Boolean))];
        if (ddrs.length > 1) issues.push({ s: "no", slot: rams[1].k, txt: `combinás memorias ${ddrs.join(" y ")}: una placa usa un solo tipo` });
        if (rams.length > 1 && new Set(rams.map(r => r.e.id || JSON.stringify(r.e.attrs || {}))).size > 1)
          warns.push("combinás memorias de modelos distintos: suelen funcionar, pero la placa usa la velocidad y la latencia de la más lenta y a veces hay que ajustarla en la BIOS. Lo más seguro es un kit con todos los módulos iguales");
        const mods = rams.reduce((t, r) => t + (r.a.mods ? r.a.mods.v : 1), 0), form = X.mobo && X.mobo.form ? X.mobo.form.v : null;
        const cap = form === "Mini-ITX" ? 2 : 4;
        if (mods > cap) issues.push({ s: "no", slot: rams[rams.length - 1].k, txt: `son ${mods} módulos de memoria y ${form === "Mini-ITX" ? "las placas Mini-ITX tienen 2 ranuras" : "las placas de los sockets actuales tienen como máximo 4 ranuras"}` });
        else if (mods > 2 && form === "Micro-ATX") warns.push(`son ${mods} módulos de memoria: muchas placas Micro-ATX tienen solo 2 ranuras, confirmá que la tuya tenga ${mods}`);
        else if (mods > 2 && !form) warns.push(`son ${mods} módulos de memoria: confirmá que la placa tenga ${mods} ranuras`);
        if (mods > 2 && mods <= cap && ddrs[0] === "DDR5") warns.push(`con ${mods} módulos DDR5 quedan dos por canal: AMD e Intel indican para eso una velocidad máxima soportada menor que con 2 módulos. Si buscás velocidad, conviene 2 módulos más grandes`);
      }
      const fans = of("fan");
      if (fans.length) { const n = fans.reduce((t, x) => t + (x.a.count ? x.a.count.v : 1), 0), sz = [...new Set(fans.map(x => x.a.size && x.a.size.v).filter(Boolean))];
        warns.push(`ventiladores de gabinete (${n}${sz.length ? " de " + sz.join(" y ") + " mm" : ""}): confirmá en la ficha del gabinete cuántos de esa medida acepta y cuántos trae, y que la placa tenga conectores suficientes (o usá un divisor)`); }
      let total = 0, totalPer = 0, priced = 0;
      for (const s of B.SLOTS) { const e = build[s.k]; if (e && e.id && !e.own) { const g = byId(e.id), o = g && C.recOffer(g); if (o) { if (s.per) totalPer += CT.price(o); else total += CT.price(o); priced++; } } }
      const need = E.psuNeed(X);
      return { X, issues, warns, checks, unk: checks.filter(c => c.s === "unk"), missing, total, totalPer, totalAll: total + totalPer, priced, watts: E.watts(X), need };
    };

    /* actualización 43: ¿se puede comprar todo en una misma tienda? Para cada tienda suma su precio (con stock, sin
       precios inusuales) de cada pieza elegida. → { pieces, full: [hasta 3 tiendas que tienen TODO, de menor a mayor],
       best: la tienda que más piezas tiene si ninguna tiene todo }. Con menos de 2 piezas con precio no aplica. */
    E.oneStore = (build, byId) => {
      const groups = B.SLOTS.map(s => build[s.k]).filter(e => e && e.id && !e.own).map(e => byId(e.id)).filter(Boolean);
      if (groups.length < 2) return null;
      const per = {};
      for (const g of groups) {
        const seen = {};
        for (const o of g.offers || []) { if (o.stock === false || o.anom) continue; const p = CT.price(o); if (!(p > 0)) continue; if (!(o.store in seen) || p < seen[o.store]) seen[o.store] = p; }
        for (const st of Object.keys(seen)) { const x = per[st] || (per[st] = { store: st, total: 0, n: 0 }); x.total += seen[st]; x.n++; }
      }
      const all = Object.values(per);
      return { pieces: groups.length, full: all.filter(x => x.n === groups.length).sort((a, b) => a.total - b.total).slice(0, 3),
        best: all.filter(x => x.n < groups.length).sort((a, b) => b.n - a.n || a.total - b.total)[0] || null };
    };

    /* armado <-> texto para la dirección de la página (para compartir): cpu=id;gpu=-;case=own:id… */
    E.encode = build => Object.entries(build).filter(([, e]) => e).map(([k, e]) => k + "=" + (e.skip ? "-" + (e.skip === "incl" ? "i" : "") : (e.own ? "o" : "") + (e.id ? encodeURIComponent(e.id) : "") + (e.attrs ? "~" + Object.entries(e.attrs).map(([a, v]) => a + ":" + encodeURIComponent(v)).join(",") : ""))).join(";");
    E.decode = s => { const b = {}; String(s || "").split(";").forEach(p => { const m = p.match(/^(\w+)=(.*)$/); if (!m || !B.slot(m[1])) return; const v = m[2];
      if (v === "-" || v === "-i") { b[m[1]] = { skip: v === "-i" ? "incl" : true }; return; }
      const [idp, at] = v.split("~"); const e = {}; let id = idp; if (id.startsWith("o")) { e.own = true; id = id.slice(1); } if (id) e.id = decodeURIComponent(id);
      if (at) { e.attrs = {}; at.split(",").forEach(x => { const [a, val] = x.split(":"); if (a) e.attrs[a] = decodeURIComponent(val || ""); }); }
      if (e.id || e.attrs) b[m[1]] = e; }); return b; };
    return E;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = B; else root.BLD = B;
})(typeof self !== "undefined" ? self : this);
