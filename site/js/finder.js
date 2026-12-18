/* KyraNoHard · motor de "Encontrá tu equipo": traduce respuestas sencillas en requisitos y busca productos REALES del catálogo. */
(function (root) {
  "use strict";
  const CT = root.CT || require("./lib.js");
  if (!CT.makeCompare) require("./compare.js");
  const { ARS, price } = CT;

  CT.USOS = [
    { id: "oficina", label: "Oficina, navegación y videollamadas", g: "Trabajo y estudio" },
    { id: "estudio", label: "Estudio, clases y universidad", g: "Trabajo y estudio" },
    { id: "programacion", label: "Programación y desarrollo", g: "Trabajo y estudio" },
    { id: "multitarea", label: "Multitarea y trabajo exigente", g: "Trabajo y estudio" },
    { id: "diseno", label: "Diseño gráfico y edición de imágenes", g: "Creación" },
    { id: "video", label: "Edición de video y producción audiovisual", g: "Creación" },
    { id: "render3d", label: "Modelado 3D, render, arquitectura y CAD", g: "Creación" },
    { id: "streaming", label: "Streaming, grabación y creación de contenido", g: "Creación" },
    { id: "gaming_casual", label: "Gaming casual", g: "Juegos" },
    { id: "gaming_comp", label: "Juegos competitivos a muchos FPS (CS2, Valorant, Fortnite, LoL)", g: "Juegos" },
    { id: "gaming_pesado", label: "Juegos exigentes (gráficos altos)", g: "Juegos" },
    { id: "eficiencia", label: "Bajo consumo, poco ruido o portabilidad", g: "Preferencias" },
  ];
  const USO_TXT = {
    oficina: "navegar, usar Office y hacer videollamadas", estudio: "clases virtuales, apuntes y trabajos", programacion: "programar y compilar proyectos",
    multitarea: "tener muchas aplicaciones abiertas", diseno: "editar imágenes y diseñar", video: "editar video", render3d: "modelar y renderizar en 3D",
    streaming: "transmitir y grabar", gaming_casual: "jugar sin exigencias altas", gaming_comp: "jugar competitivo (CS2, Valorant, Fortnite, LoL) a muchos FPS", gaming_pesado: "jugar títulos exigentes",
    eficiencia: "uso general con bajo consumo",
  };
  const RESIDX = { "1080": 0, "1440": 1, "4k": 2 };

  /* ---------- 1. de respuestas a requisitos ---------- */
  CT.needs = a => {
    const u = new Set(a.usos || []), n = { ram: { min: 8, rec: 16 }, ssd: 256, gpu: "none", gpuReq: [], cpuScore: null, cores: null, res: RESIDX[a.res] ?? 0, notes: [], why: [] };
    const up = (k, min, rec) => { n.ram.min = Math.max(n.ram.min, min); n.ram.rec = Math.max(n.ram.rec, rec); n.ssd = Math.max(n.ssd, k); };
    const gpu = (level, req) => { if (level === "gaming" || n.gpu === "none") n.gpu = level === "gaming" ? "gaming" : (n.gpu === "gaming" ? "gaming" : level); if (req) n.gpuReq.push(req); };
    if (u.has("programacion")) { up(512, 16, 32); n.cores = Math.max(n.cores || 0, 6); }
    if (u.has("multitarea")) { up(512, 16, 32); n.cores = Math.max(n.cores || 0, 6); }
    if (u.has("diseno")) { up(512, 16, 32); gpu("basic"); }
    if (u.has("video")) { up(1000, 16, 32); gpu("gaming", { res: 0, fps: 60 }); n.cores = Math.max(n.cores || 0, 8); }
    if (u.has("render3d")) { up(1000, 32, 32); gpu("gaming", { res: 0, fps: 70 }); n.cores = Math.max(n.cores || 0, 8); }
    if (u.has("streaming")) { up(512, 16, 32); gpu("gaming", { res: 0, fps: 45 }); n.cores = Math.max(n.cores || 0, 6); }
    if (u.has("gaming_casual")) { up(512, 16, 16); gpu("gaming", { res: n.res, fps: 45 }); }
    if (u.has("gaming_pesado")) { up(1000, 16, 32); gpu("gaming", { res: n.res, fps: 60 }); }
    /* act. 55 (jueces 1 y 2): «competitivo» son juegos livianos para la placa (CS2, Valorant, Fortnite, LoL) jugados en 1080p a
       muchos FPS para monitores de 144/240 Hz. Antes se pedían 100 FPS de promedio en juegos AAA en Ultra y un procesador de
       70 o más, y el mínimo pasaba de $2,2 millones (más caro que «exigentes»). Ahora: placa de ~60 FPS en 1080p AAA (se
       acepta desde 50 para incluir la RX 6600, que en esos juegos supera de sobra los 144 FPS) y procesador de puntaje ≥ 52
       (≈55; deja entrar al Ryzen 5 5600 estimado con su margen y al i5-14400F). Son umbrales nuestros, conservadores. */
    if (u.has("gaming_comp")) { up(512, 16, 16); gpu("gaming", { res: 0, fps: 50 }); n.cpuScore = Math.max(n.cpuScore || 0, 52); n.comp = true; }
    n.gaming = n.gpu === "gaming";
    if (n.gaming) n.why.push("tu uso necesita una placa de video dedicada");
    if (n.res > 0 && n.gaming) n.why.push("a " + CT.RES[n.res] + " la placa debe ser más potente que para 1080p");
    return n;
  };

  /* act. 50: nivel aproximado del procesador de una notebook por su nombre (0 = muy básico … 4 = alto). Es una guía para
     ordenar, no una medición: Celeron/Athlon 0; Ryzen 3000U, Core i3 de 10.ª, N100/N200/N305/N350 1; Ryzen 5000/7000U de
     gama baja, Core i3 de 12.ª+, Core 3 1,5; Ryzen 5 5000+/i5 de 11.ª+/Core 5 2,5; Ryzen 7/i7/Core 7/Ultra 5-7 3,5; HX/Ryzen 9/i9/Ultra 9 4. */
  CT.nbCpuTier = cpu => {
    const t = String(cpu || "").toLowerCase().replace(/[-_]/g, " ");
    if (/celeron|athlon|pentium|mediatek|n4\d{3}|n5\d{3}|\bn[0-9]{4}\b/.test(t) && !/\bn(100|150|200|250|300|305|350|355)\b/.test(t)) return 0;
    if (/ryzen 9|\bi9\b|core i9|ultra 9|\d{4,5}hx\b/.test(t)) return 4;
    if (/ryzen 7|\bi7\b|core i7|core 7|ultra 7|ultra 5|apple m\d/.test(t)) return 3.5;
    if (/ryzen 5 ?[2-3]\d{3}u/.test(t) || /ryzen 3 ?[2-3]\d{3}u/.test(t) || /\bi3 ?10\d{2}|\bi3 ?1[01]\d{2}g/.test(t) || /\bn(100|150|200|250|300|305|350|355)\b|i3 ?n3/.test(t)) return 1;
    if (/ryzen 3|\bi3\b|core i3|core 3/.test(t)) return 1.5;
    if (/ryzen 5|\bi5\b|core i5|core 5/.test(t)) return 2.5;
    return 1.5;
  };
  CT.makeFinder = function (C) {
    CT.makeCompare(C);
    const HW = C.HW, gpuRank = n => { const m = /(rtx|gtx|rx|arc)\s?([a-z]?)(\d)(\d{2})/i.exec(n || ""); return m ? (+m[3]) * 10 + ({ 3: 1, 4: 2, 5: 3 }[Math.floor(+m[4] / 10)] || ({ 5: 1, 6: 2, 7: 3, 8: 4, 9: 5 })[+m[4][0]] || 1) : null; };
    const gpuLine = n => { const m = /(rtx|gtx)\s?(\d)(\d)(\d{2})/i.exec(n || ""); return m ? (+m[2]) * 10 + ({ 5: 1, 6: 2, 7: 3, 8: 4, 9: 5 }[+m[3]] || 0) : null; };
    CT.gpuLine = gpuLine;
    const upd = C.updated;
    const lbl = { eco: "Opción económica", bal: "Opción equilibrada", perf: "Opción de mayor rendimiento", one: "Opción encontrada" };

    /* elige hasta 3 alternativas distintas; cands = [{score,total,...}] ya válidas para los requisitos */
    C.pick3 = (cands, budget, enfoque, res) => {
      const under = budget ? cands.filter(c => c.total <= budget) : cands.slice();
      if (!under.length) return { picks: [], under: 0 };
      const byTotal = under.slice().sort((a, b) => a.total - b.total || b.score - a.score);
      const eco = byTotal[0];
      let perfPool = budget ? under : under.filter(c => c.total <= eco.total * 2.5);   // sin presupuesto: hasta 2,5 veces la económica
      // act. 51 (jueces): no se llama «de mayor rendimiento» a una notebook cuyo procesador no figura en el título
      const known = perfPool.filter(c => c.cpuKnown !== false);
      if (known.length) perfPool = known;
      const perf = perfPool.slice().sort((a, b) => b.score - a.score || a.total - b.total)[0];
      // la equilibrada queda en el medio: más cara que la económica y más barata que la de mayor rendimiento
      /* auditoría 18/12 (KY-A9-01): la «equilibrada» tampoco puede ser una con el procesador desconocido (título cortado: «Ryzen 5 40…»)
         ni una que, costando más, trae menos memoria o menos disco que la económica sin un procesador de nivel superior: se
         ofrecía una Lenovo de $965.620 con 256 GB frente a la económica de 480 GB y «Procesador: Sin datos». */
      const tierOf = c => c.s ? CT.nbCpuTier(c.s.cpu || "") : null;
      const worse = c => c.s && eco.s && ((c.s.ram || 0) < (eco.s.ram || 0) || (c.s.ssd || 0) < (eco.s.ssd || 0)) && !(tierOf(c) > tierOf(eco));
      const okBal = c => c.cpuKnown !== false && !worse(c);
      const mid0 = under.filter(c => c !== eco && c !== perf && c.total >= eco.total && c.total <= perf.total);
      const rest0 = mid0.length ? mid0 : under.filter(c => c !== eco && c !== perf && c.total <= perf.total);
      const rest = rest0.filter(okBal);
      // act. 55 (juez 2): en 1440p o 4K, para la equilibrada, las placas de 8 GB de VRAM cuentan un 15 % menos
      const vramOf = c => ((c.kind === "build" ? c.g : c.hg) || {}).vram, bsc = c => c.score * (res >= 1 && vramOf(c) && vramOf(c) <= 8 ? 0.85 : 1);
      const bal = rest.slice().sort((a, b) => bsc(b) / b.total - bsc(a) / a.total)[0];
      const picks = [];
      const add = (k, c) => { if (c && !picks.find(p => p.c === c)) picks.push({ k, label: lbl[k], c }); };
      add("eco", eco); add("bal", bal); add("perf", perf);
      if (picks.length === 1) picks[0].label = lbl.one;
      // siempre en el mismo orden: económica · equilibrada · mayor rendimiento (para comparar si conviene gastar más)
      picks.forEach(p => { p.similar = byTotal.filter(c => c !== p.c).sort((x, y) => Math.abs(x.total - p.c.total) - Math.abs(y.total - p.c.total)).slice(0, 3); });
      return { picks, under: under.length };
    };

    /* ---------- 2. notebooks ---------- */
    C.recNotebooks = (a, n) => {
      const all = C.inCat("notebooks"), cands = [], excl = { datos: 0, ram: 0, ssd: 0, gpu: 0, stock: 0 };
      all.forEach(g => {
        if (!CT.okToRecommend(g)) { excl.usado = (excl.usado || 0) + 1; return; }   // act. 46: outlet / usados, salvo que se pidan
        const o = C.bestOffer(g); if (!o) { excl.stock++; return; }
        const s = CT.parse(g.name, "notebooks");
        if (!s.ram || !s.ssd) { excl.datos++; return; }
        if (s.ram < n.ram.min) { excl.ram++; return; }
        if (s.ssd < n.ssd) { excl.ssd++; return; }
        const rank = gpuLine(s.gpu); if (n.gaming && !s.gpu) { excl.gpu++; return; }
        if (n.gpuReq.some(r => r.fps >= 60) && (rank == null || rank < 22 && !/rx|arc/i.test(s.gpu || ""))) { excl.gpu++; return; }
        const pw = a.portable === "si" ? C.sf(g, "peso") : null;   // si la va a llevar de un lado a otro, se prefiere la liviana (solo con peso publicado)
        const cpuT = CT.nbCpuTier(s.cpu || g.name);   // act. 50: el procesador pesa (antes ganaba un Ryzen 3 3200U de 2019 por tener más disco)
        if (cpuT === 0 && !n.gaming && (n.ram.min >= 8)) { excl.cpu = (excl.cpu || 0) + 1; return; }   // Celeron / Athlon: demasiado lentos para uso general
        const score = s.ram / 16 + s.ssd / 512 + cpuT * 0.9 + (s.gpu ? 1.5 + (rank || 20) / 20 : 0) + (s.hz ? s.hz / 240 : 0) + (pw ? Math.max(0, (2.4 - pw.v)) * 0.5 : 0);
        cands.push({ kind: "notebook", g, o, total: CT.price(o), score, s, cpuKnown: !!s.cpu });
      });
      return { cands, excl };
    };

    /* ---------- 3. PC armadas ---------- */
    C.recPcs = (a, n) => {
      const cands = [], excl = { datos: 0, ram: 0, ssd: 0, gpu: 0, stock: 0 }, res = n.res;
      C.inCat("pcs-armadas").forEach(g => {
        if (/combo|service|servicio|instalaci/i.test(g.name)) return;
        if (!CT.okToRecommend(g)) { excl.usado = (excl.usado || 0) + 1; return; }   // act. 46: outlet / usados, salvo que se pidan
        const o = C.bestOffer(g); if (!o) { excl.stock++; return; }
        const s = CT.parse(g.name, "pcs-armadas"), hg = C.hwGpu(g.name, s.vram ?? null), hc = C.hwCpu(g.name);
        if (!s.ram || !s.ssd) { excl.datos++; return; }
        if (s.ram < n.ram.min) { excl.ram++; return; }
        if (s.ssd < n.ssd) { excl.ssd++; return; }
        // act. 55 (juez 2): edición de video / 3D pide 8 núcleos; antes se recomendaban PC con Ryzen 5 5500 (6 núcleos)
        if (n.cores && hc && hc.spec && hc.spec.cores && hc.spec.cores < n.cores) { excl.cores = (excl.cores || 0) + 1; return; }
        let fps = null, cpuKnown = false;
        if (n.gaming) {
          if (!hg) { excl.gpu++; return; }
          if (n.gpuReq.some(r => hg.p[r.res] < r.fps)) { excl.gpu++; return; }
          fps = hg.p[res]; const cf = hc && hc.s ? C.cpuFps(hc) : null; cpuKnown = !!cf; if (cf) fps = Math.min(fps, cf);
          if (n.cpuScore && !(hc && C.cpuS(hc) >= n.cpuScore)) { excl.gpu++; return; }   // act. 55: estimados con margen
        } else if (!s.gpu) { const ig = CT.hasIgpu(g.name); if (ig !== true) { excl.gpu++; return; } }
        // act. 55: para editar video o 3D también cuentan los núcleos (antes solo los FPS en juegos) y el procesador conocido por
        // sus núcleos ya alcanza para elegirlo como «de mayor rendimiento»
        const work = n.cores >= 8 && hc && hc.spec ? hc.spec.cores * 6 + s.ram / 4 : 0;
        if (work) cpuKnown = true;
        const score = n.gaming ? fps + work : s.ram / 16 + s.ssd / 512 + (hc ? hc.spec.threads / 8 : 0);
        cands.push({ kind: "pc", g, o, total: CT.price(o), score, s, hg, hc, fps, cpuKnown });
      });
      return { cands, excl };
    };

    /* ---------- 4. PC por componentes (reusa la lógica del armado) ---------- */
    const finalize = (title, parts, extra) => { const t = C.total(parts); return { kind: "build", title, parts, total: t.total, priced: t.priced, missing: t.missing, ...extra }; };
    /* El procesador que elige el armado (el más barato que no limita a la placa) puede no cumplir lo que pide el uso
       (p. ej. 8 núcleos para editar video o puntaje alto para muchos FPS). En ese caso se busca el más barato con stock que
       sí lo cumpla; si ninguno alcanza a la placa, se usa el más rápido de los que cumplen y se avisa (short). */
    const fitCpu = (cc, g, res, factor, n) => {
      // act. 55: los puntajes estimados cuentan con margen (C.cpuS) en lugar de excluirse
      const ok = c => C.cpuS(c) && (!n.cpuScore || C.cpuS(c) >= n.cpuScore) && (!n.cores || (c.spec && c.spec.cores >= n.cores));
      if (ok(cc.c)) return cc;
      const pool = HW.cpus.filter(c => ok(c) && C.findCpu(c).length);
      if (!pool.length) return null;
      const Gv = g.p[res], price1 = c => C.findCpu(c)[0].p;
      const enough = pool.filter(c => C.cpuFpsRec(c) >= factor * Gv).sort((x, y) => price1(x) - price1(y));
      if (enough.length) return { c: enough[0], short: false };
      return { c: pool.sort((x, y) => C.cpuFpsRec(y) - C.cpuFpsRec(x))[0], short: true };
    };
    C.recBuilds = (a, n) => {
      const cands = [], res = n.res;
      if (n.gaming) {
        HW.gpus.filter(g => !g.se).forEach(g => {
          if (n.gpuReq.some(r => g.p[r.res] < r.fps)) return;
          if (!C.findGpu(g).length) return;
          const pp = C.pickPair(g, res);
          [["min", fitCpu(pp.cMin, g, res, 0.8, n)], ["sug", fitCpu(pp.cSug, g, res, 1.0, n)]].forEach(([kind, cc]) => {
            if (!cc) return;
            const parts = C.parts(g, cc.c, cc.short, kind, res, { ram: kind === "min" ? n.ram.min : n.ram.rec, ssd: n.ssd });
            const b = finalize("", parts, { g, c: cc.c, cfg: kind, short: cc.short });
            const cf = cc.c.s ? C.cpuFpsRec(cc.c) : null, fps = cf ? Math.min(g.p[res], cf) : g.p[res];
            Object.assign(b, { score: fps, fps });
            if (b.priced >= parts.length - 1 && !b.missing.some(m => ["Placa de video", "Procesador", "Fuente de poder"].includes(m))) cands.push(b);
          });
        });
      } else {
        const psuRam = [["min", n.ram.min <= 8 ? 8 : 16], ["rec", Math.max(16, n.ram.rec)]];
        HW.cpus.forEach(c => {
          if (!c.spec.igpu || (n.cores && c.spec.cores < n.cores)) return;
          const cpuShop = C.findCpu(c).filter(x => CT.hasIgpu(x.g.name) === true); if (!cpuShop.length) return;
          psuRam.forEach(([kind, gb]) => {
            const w = CT.up50((c.maxp || c.tdp * 2) + 150), ram = gb, ddr = C.platDdr(c, ram) || c.mem;   // act. 55: misma DDR en placa y memoria
            const parts = [
              { slot: "cpu", label: "Procesador", title: "Procesador: " + c.name, why: `${c.socket} · ${c.cores || c.spec.cores} núcleos · gráficos integrados (sin placa de video).`, shop: cpuShop, key: "cpu:" + c.id },
              C.moboPart(c, ddr),
              { slot: "ram", label: "Memoria RAM", title: `Memoria RAM: ${ram} GB ${ddr}`, why: "En dos módulos si es posible.", shop: C.findRam({ mem: ddr }, ram), key: "ram:" + ram + ":" + ddr },
              { slot: "ssd", label: "Almacenamiento", title: `SSD ${n.ssd >= 1000 ? "1 TB" : n.ssd >= 500 ? "500 GB" : "250 GB"}`, why: "NVMe preferido.", shop: C.findSsd(n.ssd >= 1000 ? 1000 : n.ssd >= 500 ? 500 : 250), key: "ssd" },
              { slot: "psu", label: "Fuente de poder", title: `Fuente de poder: ${w} W o más`, why: "Procesador al máximo + resto del equipo; 80 Plus.", shop: C.findPsu(w), key: "psu:" + w },
            ].concat(C.extraParts(c, null, ddr));
            const b = finalize("", parts, { c, cfg: kind });
            Object.assign(b, { score: c.spec.threads + ram / 4 });
            if (b.priced >= parts.length - 1 && !b.missing.includes("Procesador") && !b.missing.includes("Placa madre")) cands.push(b);
          });
        });
      }
      return { cands };
    };

    /* ---------- 5. mejorar la PC que ya tiene ---------- */
    C.upgrade = (a, n) => {
      const h = a.have || {}, out = { gpus: [], cpus: [], notes: [] };
      const cpu = HW.cpus.find(c => c.id === h.cpu) || null, cur = HW.gpus.find(g => g.id === h.gpu) || null, psuW = +h.psu || null, res = n.res;
      const goal = h.goal || "gpu";
      if (goal === "gpu" || goal === "todo") {
        HW.gpus.filter(g => !g.se && C.findGpu(g).length && (!cur || g.p[res] >= cur.p[res] * 1.25) && !n.gpuReq.some(r => g.p[r.res] < r.fps)).forEach(g => {
          const compat = [];
          if (psuW) compat.push(psuW >= g.psu ? { s: "ok", t: `Tu fuente de ${psuW} W cumple el mínimo del fabricante (${g.psu} W). Igual verificá que tenga los conectores de la placa.` }
            : { s: "bad", t: `Tu fuente de ${psuW} W es menor a los ${g.psu} W que pide el fabricante: tendrías que cambiarla.` });
          else compat.push({ s: "unk", t: `No sabemos qué fuente tenés: el fabricante pide ${g.psu} W y los conectores de la placa. Verificalo antes de comprar.` });
          if (cpu && cpu.s) { const cf = C.cpuFps(cpu); compat.push(cf >= g.p[res] * .8 ? { s: "ok", t: `Tu ${cpu.name} alcanza para esta placa sin un cuello de botella importante (a ${CT.RES[res]}).` }
            : { s: "warn", t: `Tu ${cpu.name} limitaría a esta placa (≈${Math.round(cf)} FPS contra ~${Math.round(g.p[res])}): conviene mejorar también el procesador.` }); }
          else compat.push({ s: "unk", t: cpu ? `No tenemos puntaje de juegos de tu ${cpu.name}: no podemos descartar un cuello de botella.` : "No sabemos qué procesador tenés: no podemos estimar si limitaría a la placa." });
          compat.push({ s: "unk", t: "No podemos comprobar el espacio en tu gabinete ni la ranura PCIe: medí el largo de la placa." });
          out.gpus.push({ g, shop: C.findGpu(g), compat, bad: compat.some(c => c.s === "bad"), warn: compat.some(c => c.s === "warn") });
        });
        out.gpus.sort((x, y) => x.shop[0].p - y.shop[0].p);
        if (n.budget || a.budget) { const b = a.budget; out.gpus = out.gpus.filter(x => !b || x.shop[0].p <= b); }
      }
      if ((goal === "cpu" || goal === "todo") && cpu) {
        HW.cpus.filter(c => c.id !== cpu.id && c.s && cpu.s && c.s > cpu.s * 1.1 && C.findCpu(c).length).forEach(c => {
          const same = c.socket === cpu.socket, compat = [];
          compat.push(same ? { s: "ok", t: `Mismo socket (${c.socket}) que tu ${cpu.name}: entra en tu placa madre si su chipset y BIOS lo soportan. Verificalo en el sitio del fabricante de tu placa.` }
            : { s: "warn", t: `Cambia el socket (${cpu.socket} → ${c.socket}): necesitás placa madre nueva${cpu.mem !== c.mem ? " y memoria " + c.mem : ""}.` });
          if (psuW && cur) compat.push(psuW >= c.maxp + cur.tgp + 100 ? { s: "ok", t: `Tu fuente de ${psuW} W alcanza para este procesador con tu placa actual.` } : { s: "warn", t: `Con tu placa actual y este procesador, el consumo máximo estimado supera tu fuente de ${psuW} W.` });
          const total = same ? C.findCpu(c)[0].p : C.findCpu(c)[0].p + (C.findMobo(c)[0] ? C.findMobo(c)[0].p : 0);
          out.cpus.push({ c, shop: C.findCpu(c), mobo: same ? [] : C.findMobo(c), compat, total, cost: same ? "solo el procesador" : "procesador + placa madre" });
        });
        out.cpus.sort((x, y) => x.total - y.total);
        if (a.budget) out.cpus = out.cpus.filter(x => x.total <= a.budget);
      } else if (goal === "cpu" && !cpu) out.notes.push("Elegí tu procesador actual para poder ver qué mejoras entran en tu placa madre.");
      else if (goal === "cpu" && cpu && !cpu.s) out.notes.push(`No tenemos un puntaje de juegos de tu ${cpu.name}, así que no podemos asegurar qué procesadores lo mejorarían. Elegí otra opción o empezá por la placa de video.`);
      return out;
    };

    /* ---------- 6. explicación de cada resultado ---------- */
    C.explain = (a, n, c) => {
      const pros = [], cons = [], does = [], limits = [], specs = [], p = [];
      const T = { ver: "ver", pend: "pend", est: "est", bench: "bench" };
      let ram = null, ssd = null, fps = c.fps ?? null;
      if (c.kind === "notebook" || c.kind === "pc") {
        const s = c.s; ram = s.ram; ssd = s.ssd;
        specs.push(["Procesador", s.cpu || "Sin datos", s.cpu ? "pend" : "nd"], ["Placa de video", s.gpu ? s.gpu + (s.vram ? " " + s.vram + " GB" : "") : (c.kind === "notebook" ? "No indicada (gráficos integrados)" : "No indicada"), s.gpu ? "pend" : "nd"],
          ["Memoria RAM", s.ram + " GB", "pend"], ["Almacenamiento", (s.ssd >= 1000 ? s.ssd / 1000 + " TB" : s.ssd + " GB") + " SSD", "pend"]);
        if (s.inch) specs.push(["Pantalla", s.inch + '"' + (s.hz ? " · " + s.hz + " Hz" : ""), "pend"]);
        if (c.kind === "notebook") {
          const pw = C.sf(c.g, "peso"), amp = C.sf(c.g, "ram_ampliable"), gr = C.sf(c.g, "garantia"), pn = C.sf(c.g, "panel"), cpuF = C.sf(c.g, "cpu");
          const why = C.specMissing(c.g, "peso") === "sin ficha" ? "la tienda no publicó una ficha técnica de este modelo" : "la ficha de la tienda no lo informa";
          const src = r => ` (${[r.src, r.sku ? "SKU " + r.sku : "", r.date].filter(Boolean).join(", ")})`;   // act. 50: sin «SKU undefined»
          if (pw) {
            specs.push(["Peso", pw.v.toString().replace(".", ",") + " kg" + src(pw), pw.tag]);
            if (a.portable === "si") { if (pw.v <= 1.7) pros.push(`Pesa ${pw.v.toString().replace(".", ",")} kg según la ficha de la tienda: cómoda para llevar.`); else if (pw.v >= 2.2) cons.push(`Pesa ${pw.v.toString().replace(".", ",")} kg: pesada para transportar todos los días.`); }
          } else {
            specs.push(["Peso", "Sin datos (" + why + ")", "nd"]);
            limits.push("No pudimos obtener el peso: " + why + (a.portable === "si" ? ". Dijiste que la vas a transportar, así que confirmalo con la tienda o en la hoja técnica del fabricante." : "."));
          }
          const bw = C.sf(c.g, "bateria_wh");   // act. 50: la batería ya puede venir de Icecat o de la descripción de una tienda
          if (bw) specs.push(["Batería", String(bw.v).replace(".", ",") + " Wh" + src(bw), bw.tag]);
          else {
            specs.push(["Batería", "Sin datos: no la encontramos para este modelo (ni del fabricante ni de las tiendas)", "nd"]);
            limits.push("Batería: no tenemos la capacidad de este modelo y no usamos la autonomía de marketing como si fuera real. Buscala en la hoja técnica del fabricante" + (a.portable === "si" ? " (dijiste que la vas a transportar)." : "."));
          }
          if (amp) specs.push(["RAM ampliable", (amp.v ? "Sí" : "No") + " (" + amp.note + ")", amp.tag]);
          if (pn) specs.push(["Panel", pn.v, pn.tag]);
          if (gr) specs.push(["Garantía de la tienda", gr.v + " meses", gr.tag]);
          if (cpuF && cpuF.tag === "pend" && cpuF.note) limits.push(cpuF.note);
          if (amp && !amp.v && s.ram < n.ram.rec) cons.push(`Su RAM no se puede ampliar (${amp.note.toLowerCase()}): conviene que ya venga con los ${n.ram.rec} GB que necesitás.`);
          if (amp && amp.v && s.ram < n.ram.rec) pros.push("Tiene un slot de RAM libre: podés ampliarla más adelante.");
        }
        if (c.kind === "pc" && c.hg) specs.push(["Rendimiento en juegos a " + CT.RES[n.res], "~" + Math.round(fps) + " FPS (estimado)", "est"]);
        if (c.kind === "pc" && n.gaming && !c.cpuKnown) limits.push("No tenemos el puntaje de juegos de este procesador: el rendimiento podría ser menor al estimado.");
        if (c.kind === "notebook" && s.gpu) limits.push("No hay benchmarks de notebooks en nuestras fuentes: no sabemos cuántos FPS dará esa placa (la versión móvil rinde menos que la de escritorio).");
      } else if (c.kind === "build") {
        const sp = c.parts; ram = c.parts.find(x => x.slot === "ram").title.match(/(\d+) GB/)[1] * 1;
        if (c.g) specs.push(["Rendimiento en juegos a " + CT.RES[n.res], "~" + Math.round(fps) + " FPS (estimado)", "est"]);
      }
      if (ram != null) { if (ram >= n.ram.rec) pros.push(`Memoria de ${ram} GB: cómoda para lo que elegiste.`); else cons.push(`Memoria de ${ram} GB: alcanza para empezar, pero con tus usos conviene llegar a ${n.ram.rec} GB.`); }
      if (c.kind !== "build" && ssd != null) { if (ssd >= n.ssd) pros.push(`Almacenamiento de ${ssd >= 1000 ? ssd / 1000 + " TB" : ssd + " GB"} SSD, suficiente para empezar.`); }
      if (n.gaming && fps) {
        const need = Math.max(...n.gpuReq.filter(r => r.res === n.res).map(r => r.fps), 0);
        if (need && fps >= need * 1.3) pros.push(`Rinde ~${Math.round(fps)} FPS promedio a ${CT.RES[n.res]} en juegos exigentes: supera con margen lo que necesitás (~${need}).`);
        else if (need && fps >= need) pros.push(`Rinde ~${Math.round(fps)} FPS promedio a ${CT.RES[n.res]}: cumple lo que necesitás (~${need}), sin mucho margen.`);
        const g = c.g && c.g.vram ? c.g : (c.hg || null);
        if (g && g.vram <= 8 && n.res >= 1) cons.push(`${g.vram} GB de VRAM: justo para ${CT.RES[n.res]} con texturas altas en juegos nuevos.`);
        if (c.short) cons.push("El procesador más potente de nuestra lista igual podría limitar a la placa.");
      }
      if (c.kind === "build") { if (c.cfg === "min") limits.push("Es la configuración mínima sin cuello de botella: deja poco margen de fuente y de memoria para ampliar."); else pros.push("Configuración sugerida: fuente con ~25 % de margen y memoria holgada."); }
      (a.usos || []).forEach(u => {
        const ok = (!n.gaming || !["gaming_casual", "gaming_comp", "gaming_pesado", "video", "render3d", "streaming"].includes(u) || (fps && fps >= 45)) && (ram == null || ram >= (["video", "render3d", "programacion", "multitarea", "diseno"].includes(u) ? 16 : 8));
        const unk = c.kind === "notebook" && ["gaming_casual", "gaming_comp", "gaming_pesado", "video", "render3d"].includes(u);
        (unk ? limits : ok ? does : limits).push(unk ? `Para ${USO_TXT[u]} no podemos asegurar el resultado: faltan benchmarks de esta placa de notebook.` : ok ? `Sirve para ${USO_TXT[u]} (estimado según sus especificaciones).` : `Para ${USO_TXT[u]} queda justo con estas especificaciones.`);
      });
      if ((a.usos || []).includes("video") || (a.usos || []).includes("render3d")) limits.push("No tenemos benchmarks de render/edición: la potencia del procesador para esos programas no está medida en nuestras fuentes.");
      if (a.usos && a.usos.includes("gaming_comp") && !c.cpuKnown && c.kind === "pc") limits.push("Para muchos FPS importa el procesador y el monitor de alta frecuencia (Hz).");
      // act. 55: qué esperar en juegos competitivos, sin inventar FPS por juego (no tenemos esas mediciones): según el procesador
      if (a.usos && a.usos.includes("gaming_comp") && n.gaming && (c.kind === "build" || c.kind === "pc")) {
        const cs = C.cpuS(c.kind === "build" ? c.c : c.hc);
        if (cs) does.push(cs >= 65 ? "Juegos competitivos (CS2, Valorant, Fortnite en calidad competitiva): procesador de los más rápidos para muchos FPS, ideal para monitores de 144 Hz y bueno para 240 Hz (estimado)."
          : "Juegos competitivos (CS2, Valorant, Fortnite en calidad competitiva): alcanza para aprovechar un monitor de 144 Hz; para 240 Hz conviene un procesador más rápido (estimado).");
      }
      return { pros, cons, does, limits, specs };
    };

    /* act. 55: alternativa con gráficos integrados para quien no llega a una placa de video. Se elige el mejor video integrado
       que entra en el presupuesto (orden aproximado: 8700G > 8600G > 5700G/5600GT/5600G > 5300G/8500G > 3400G), siempre con
       16 GB y SSD de 512 GB, entre PC armadas y armados por componentes. */
    const IGPU_RANK = { "r7-8700g": 6, "r5-8600g": 5, "r7-5700g": 4, "r5-5600gt": 4, "r5-5600g": 4, "r5-5650g": 4, "r5-5600ge": 4, "r7-5700ge": 4, "r7-5755ge": 4, "r3-5300g": 3, "r5-8500g": 3, "r5-4600g": 3, "r5-3400g": 1, "r3-3200g": 0 };
    const igpuOf = name => { const h = C.hwCpu(name); return h && IGPU_RANK[h.id] != null ? h : null; };
    C.igpuAlt = budget => {
      const ia = { usos: ["estudio"], res: "1080" }, n2 = { ram: { min: 16, rec: 16 }, ssd: 500, gpu: "none", gaming: false, gpuReq: [], cpuScore: null, cores: null, res: 0, notes: [], why: [] };
      const pcs = C.recPcs(ia, n2).cands.filter(x => !x.s.gpu && x.s.ram >= 16 && igpuOf(x.g.name)).map(x => Object.assign(x, { rank: IGPU_RANK[igpuOf(x.g.name).id] }));
      const bs = C.recBuilds(ia, n2).cands.filter(x => IGPU_RANK[x.c.id] != null && x.cfg === "min").map(x => Object.assign(x, { rank: IGPU_RANK[x.c.id] }));
      const ok = pcs.concat(bs).filter(x => x.total <= budget && x.rank >= 1).sort((x, y) => y.rank - x.rank || x.total - y.total);
      return ok[0] ? { c: ok[0], n: n2, a: ia, kind: "igpu" } : null;
    };

    /* ---------- 7. orquestador ---------- */
    C.recommend = (a, extras = true) => {
      const n = CT.needs(a); n.budget = a.budget || null;
      const tipo = a.tipo || "nose", out = { n, sections: [], insufficient: null, upgrade: null, notes: [] };
      if (a.have && a.have.tiene) { out.upgrade = C.upgrade(a, n); return out; }
      const mk = (key, title, cands, excl) => ({ key, title, cands, excl, ...C.pick3(cands, a.budget, a.enfoque, n.res) });
      const want = tipo === "nose" ? (n.gaming ? ["armada", "componentes"] : ["armada", "notebook"]) : tipo === "pc" ? ["armada", "componentes"] : [tipo];
      if (want.includes("armada")) { const r = C.recPcs(a, n); out.sections.push(mk("pc", "PC armada", r.cands, r.excl)); }
      if (want.includes("componentes")) { const r = C.recBuilds(a, n); out.sections.push(mk("build", "PC por componentes", r.cands)); }
      if (want.includes("notebook")) { const r = C.recNotebooks(a, n); out.sections.push(mk("notebook", "Notebook", r.cands, r.excl)); }
      out.sections.forEach(s => s.picks.forEach(p => { Object.assign(p, C.explain(a, n, p.c)); }));
      const any = out.sections.some(s => s.picks.length);
      /* auditoría 18/12 (KY-A3-02): con 1,5 millones salía una sola PC armada y la sección «PC por componentes» desaparecía
         (la más barata por partes costaba $1.529.435). Ahora esa sección muestra la más barata que cumple y cuánto te pasás
         («Si estirás a…»), para comparar los dos caminos. */
      if (any && a.budget) out.sections.forEach(s => {
        if (s.picks.length || !s.cands.length) return;
        const c = s.cands.slice().sort((x, y) => x.total - y.total || y.score - x.score)[0];
        s.stretch = Object.assign({ k: "over", label: `Si estirás a ${ARS(c.total)} (te pasás ${ARS(c.total - a.budget)})`, c, over: c.total - a.budget }, C.explain(a, n, c));
      });
      if (!any) { /* presupuesto insuficiente: decir qué falta y qué alternativas reales hay */
        const noBud = { ...a, budget: null }, all = [];
        out.sections.forEach(s => { s.cands.forEach(c => all.push(c)); });
        const minTotal = all.length ? Math.min(...all.map(c => c.total)) : null;
        const alt = [];
        if (n.gaming && a.budget) { /* ¿qué sí se puede jugar con ese presupuesto? */
          const ca = { usos: ["gaming_casual"], res: "1080" }, r = CT.needs(ca); r.budget = a.budget;
          const cs = [...C.recBuilds(ca, r).cands, ...C.recPcs(ca, r).cands].filter(c => c.total <= a.budget).sort((x, y) => y.score - x.score);
          if (cs[0] && !(a.usos || []).every(u => u === "gaming_casual")) alt.push({ c: cs[0], n: r, a: ca, kind: "casual" });
          // act. 55 (jueces 1 y 2): si tampoco alcanza para una placa de video, un equipo con gráficos integrados de los buenos
          // (Ryzen «G») y 16 GB, para juegos livianos; la placa de video se suma después. Se avisa que Warzone, Cyberpunk y
          // similares la necesitan. Antes se ofrecía un Ryzen 5 3400G de 2019 con 8 GB en un solo módulo.
          const ig = C.igpuAlt(a.budget); if (ig && !alt.length) alt.push(ig);
        }
        // act. 55 (juez 1): en lugar de un «no alcanza» sin nada, la opción más barata que sí cumple, con cuánto te pasás
        const cheap = a.budget && all.length ? all.slice().sort((x, y) => x.total - y.total || y.score - x.score)[0] : null;
        const over = cheap ? Object.assign({ k: "over", label: `La más barata que cumple (te pasás ${ARS(cheap.total - a.budget)})`, c: cheap, over: cheap.total - a.budget }, C.explain(a, n, cheap)) : null;
        alt.forEach(x => {
          Object.assign(x, C.explain(x.a, x.n, x.c), { k: "alt", label: x.kind === "igpu" ? "Alternativa dentro de tu presupuesto: gráficos integrados" : "Alternativa dentro de tu presupuesto: juegos casuales" });
          if (x.kind === "igpu") { x.does = ["Juegos livianos con los gráficos integrados: Fortnite, Valorant, LoL, Minecraft o Roblox en calidad baja o media (1080p o 720p)."];
            x.limits.unshift("Warzone, Cyberpunk y otros juegos exigentes necesitan una placa de video: se puede sumar más adelante (revisá que la fuente alcance para la que elijas).", "Pedí la memoria en dos módulos (dual channel): con gráficos integrados se nota mucho."); }
          else x.limits.unshift("Rinde menos de lo que pediste: es para jugar en calidad media o baja.");
        });
        out.insufficient = { minTotal, budget: a.budget, alt, over, reason: all.length ? "con tu presupuesto no hay productos que cumplan lo que necesitás" : "no encontramos en el catálogo productos con stock que cumplan esos requisitos",
          hard: [n.cores ? `procesador de ${n.cores} núcleos o más` : null, n.cpuScore ? "procesador rápido para muchos FPS" : null, n.gpuReq.length ? `placa de video para ~${Math.max(...n.gpuReq.map(r => r.fps))} FPS` : null, `${n.ram.min} GB de RAM`, `SSD de ${n.ssd >= 1000 ? "1 TB" : n.ssd + " GB"}`].filter(Boolean) };
      }
      out.updated = upd;
      return out;
    };
    return C;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = CT;
})(typeof self !== "undefined" ? self : this);
