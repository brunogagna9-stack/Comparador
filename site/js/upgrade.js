/* KyraNoHard · motor de "¿Qué actualizar?": lee los componentes que la persona escribe, los ubica en la base de hardware
   y dice qué conviene cambiar para llegar a un objetivo (resolución + FPS), con productos REALES del catálogo.
   Regla de oro: lo que no sabemos se dice ("sin datos"); nunca se inventa un puntaje. */
(function (root) {
  "use strict";
  const CT = root.CT || require("./lib.js");

  CT.UPG_FPS = [[60, "Fluido (60 FPS)"], [100, "Muy fluido (100 FPS)"], [144, "Competitivo (144 FPS)"]];
  /* auditoría 18/12 · K6: faltaban los sockets Intel anteriores (un i5-9400F, LGA1151, terminaba sin tipo de memoria y la
     página podía mostrar DDR5). LGA1151 (6.ª a 9.ª gen.) y LGA1200 (10.ª y 11.ª) usan solo DDR4; LGA1150/1155 (2.ª a 5.ª)
     y AM3+ usan DDR3. LGA1700 acepta DDR4 o DDR5 según la placa: ahí no adivinamos (null). */
  const SOCKET_MEM = { AM4: "DDR4", AM5: "DDR5", LGA1851: "DDR5", LGA1200: "DDR4", LGA1151: "DDR4", LGA1150: "DDR3", LGA1155: "DDR3", "AM3+": "DDR3", LGA1700: null };
  CT.SOCKET_MEM = SOCKET_MEM;

  /* socket deducido SOLO por el número del modelo, para procesadores que no están en la base (se avisa que es deducido) */
  function guessSocket(txt) {
    const t = txt.toLowerCase();
    let m = t.match(/ryzen\s?(?:[3579])\s?(\d)\d{3}/);
    if (m) return +m[1] <= 5 ? "AM4" : "AM5";
    // auditoría 18/12 · K6: Core Ultra de escritorio (serie 200: 245K, 265F…) → LGA1851; los de notebook (U, H, serie 100) no
    if (/ultra\s?[3579]\s?2\d{2}(?:kf|k|f|t)?\b(?![a-z])/.test(t) && !/\d{3}(?:u|h|hx|v)\b/.test(t)) return "LGA1851";
    m = t.match(/(?:i[3579][- ]?|core\s?i[3579][- ]?)(\d{4,5})([a-z]*)/);
    if (m) {
      const n = m[1];
      if (/^(?:u|h|hq|hk|hx|m|y|g\d)$/.test(m[2])) return null;   // auditoría 18/12 · K6: procesadores de notebook (sin socket que cambiar)
      if (n.length === 4) return +n[0] >= 6 && +n[0] <= 9 ? "LGA1151" : n[0] === "4" || n[0] === "5" ? "LGA1150" : n[0] === "2" || n[0] === "3" ? "LGA1155" : null;
      const g = +n.slice(0, 2);
      return g === 10 || g === 11 ? "LGA1200" : g >= 12 && g <= 14 ? "LGA1700" : null;
    }
    return null;
  }
  CT.guessSocket = guessSocket;

  CT.makeUpgrade = function (C) {
    const HW = C.HW, price = CT.price, ARS = CT.ARS;
    const best = l => (l && l[0]) ? l[0] : null;

    /* ---------- 1. de texto libre a componentes ---------- */
    C.parseOwned = function (text) {
      const o = { cpu: null, gpu: null, cpuText: null, gpuText: null, ram: null, psu: null, mobo: null, storage: null, socketGuess: null, unknown: [], seen: [] };
      // act. 55: «ryzen 5 3600 gtx 1660 super 16gb» todo junto: se corta antes de la placa de video y de «N GB de RAM»
      text = String(text || "").replace(/\s+(?=(?:una?\s+)?(?:rtx|gtx|rx\s?\d|radeon|geforce|arc\s)\b)/gi, ", ").replace(/\s+(?=\d{1,3}\s?(?:gb|gigas?)\s?(?:de\s)?(?:ram|memoria|ddr\d)\b)/gi, ", ");
      const toks = String(text || "").split(/[\n,;+·|]|\s\/\s|\sy\s/i).map(s => s.trim()).filter(Boolean);
      // act. 55 (juez 2): «una 1660 super» (sin «gtx») también se reconoce; antes solo un número suelto («3060»)
      const lenientGpu = tok => {
        if (/ryzen|intel|core|\bi[3579]\b|athlon|pentium|celeron|\bgb\b|ram|memoria|ddr|ssd|disco|\bw\b|watt/i.test(tok)) return null;
        const m = tok.match(/(?:^|\s)(\d{4})\s*(ti super|ti|super|xtx|xt|gre)?\s*$/i);
        if (!m) return null;
        const t = m[1] + (m[2] ? " " + m[2] : "");
        return C.hwGpu("rtx " + t, null) || C.hwGpu("gtx " + t, null) || C.hwGpu("rx " + t, null);
      };
      /* act. 55 (juez 2): «tengo un i5 de hace unos años» o «un ryzen 5» sin modelo. En lugar de no entender nada, se asume un
         modelo típico de esa familia y se avisa con claridad (o.assumed): un i5 «de hace unos años» → Core i5-10400 (2020).
         Si el modelo real es más viejo, rinde menos; por eso se pide confirmar el modelo exacto. */
      const GENERIC = [[/\b(?:core\s?)?i3\b(?![- ]?\d)/i, "i3-10100"], [/\b(?:core\s?)?i5\b(?![- ]?\d)/i, "i5-10400"], [/\b(?:core\s?)?i7\b(?![- ]?\d)/i, "i7-10700"],
        [/\bryzen\s?3\b(?!\s?\d{3,4})/i, "r3-4100"], [/\bryzen\s?5\b(?!\s?\d{3,4})/i, "r5-3600"], [/\bryzen\s?7\b(?!\s?\d{3,4})/i, "r7-5700"]];
      for (const tok of toks) {
        // act. 55: «8 de ram», «16 gigas de memoria»: la RAM sin «GB»
        const rw = tok.match(/\b(\d{1,3})\s?(?:gb|gigas?|g)?\s?(?:de\s)?(?:ram|memoria)\b/i);
        if (rw && !/\b(rtx|gtx|rx|radeon|geforce|placa)\b/i.test(tok) && [4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128].includes(+rw[1])) { const d = (tok.match(/ddr\s?([345])/i) || [])[1]; o.ram = { gb: +rw[1], ddr: d ? "DDR" + d : null, text: tok }; o.seen.push(["Memoria", rw[1] + " GB" + (d ? " DDR" + d : ""), tok]); continue; }
        let g = C.hwGpu(tok) || lenientGpu(tok);
        { const m = !g && tok.match(/^(.*\D)\s?(\d{1,3})\s?gb$/i), g2 = m && (C.hwGpu(m[1]) || lenientGpu(m[1]));   // act. 55: «gtx 1660 super 16gb»: los 16 GB son la RAM
          if (g2 && g2.vram !== +m[2] && [8, 12, 16, 24, 32, 64].includes(+m[2])) { g = g2; if (!o.ram) { o.ram = { gb: +m[2], ddr: null, text: m[2] + " GB" }; o.seen.push(["Memoria", m[2] + " GB", m[2] + " GB"]); } } }
        const c = g ? null : C.hwCpu(tok);
        if (g) { if (!o.gpu) { o.gpu = g; o.seen.push(["Placa de video", g.name, tok]); } else o.unknown.push(tok); continue; }
        if (c) { if (!o.cpu) { o.cpu = c; o.seen.push(["Procesador", c.name, tok]); } else o.unknown.push(tok); continue; }
        if (/\b(ssd|nvme|hdd|m\.2|sata|disco)\b/i.test(tok)) { const s = CT.parse(tok, "almacenamiento"); o.storage = { text: tok, kind: s.kind || (/hdd|disco r[ií]gido|mec[aá]nic/i.test(tok) ? "HDD" : null), gb: s.gb }; o.seen.push(["Almacenamiento", tok, tok]); continue; }
        const pw = tok.match(/(\d{3,4})\s?w(?:atts?)?\b/i);
        if (pw) { o.psu = { w: +pw[1], text: tok }; o.seen.push(["Fuente", pw[1] + " W", tok]); continue; }
        const mb = CT.parse(tok, "motherboards");
        if (mb.chipset || mb.socket) { o.mobo = { chipset: mb.chipset, socket: mb.socket, ddr: mb.ddr, text: tok }; o.seen.push(["Placa madre", (mb.chipset || "") + (mb.socket ? " · " + mb.socket : ""), tok]); continue; }
        // una placa que conocemos pero sin rendimiento medido (p. ej. RTX 3050 6GB): no confundir sus "6 GB" con la RAM
        if (/\brtx\b|\bgtx\b|radeon|geforce|\brx\s?\d|\barc\b|vega|\bgt\s?\d/i.test(tok)) { const gx = C.hwGpuX ? C.hwGpuX(tok) : null; o.gpuText = o.gpuText || (gx ? gx.name : tok); continue; }
        if (/ddr[345]|\b\d{1,3}\s?gb\b|\b\d\s?x\s?\d{1,2}\b/i.test(tok)) {
          const r = CT.parse(tok, "memorias-ram");
          if (r.gb) { o.ram = { gb: r.gb, ddr: r.ddr, mhz: r.mhz, text: tok }; o.seen.push(["Memoria", r.gb + " GB" + (r.ddr ? " " + r.ddr : ""), tok]); continue; }
        }
        { const gen = !o.cpu && !/rtx|gtx|radeon|geforce/i.test(tok) && GENERIC.find(([re]) => re.test(tok)), hc = gen && (HW.cpus || []).find(c => c.id === gen[1]);
          if (hc) { o.cpu = hc; o.assumed = { text: tok, name: hc.name }; o.seen.push(["Procesador", hc.name + " (supuesto)", tok]); continue; } }
        if (/ryzen|core\s?i[3579]|\bi[3579][- ]\d|intel|ultra|athlon|pentium|celeron/i.test(tok) && !/rtx|gtx|radeon|geforce/i.test(tok)) { o.cpuText = o.cpuText || tok; o.socketGuess = guessSocket(tok); continue; }
        if (/\brtx\b|\bgtx\b|radeon|geforce|\brx\s?\d|\barc\b|vega|\bgt\s?\d/i.test(tok)) { o.gpuText = o.gpuText || tok; continue; }
        o.unknown.push(tok);
      }
      return o;
    };

    /* act. 55 (juez 2): puntaje APROXIMADO para evaluar el procesador que la persona YA TIENE cuando no figura en la tabla
       (75 de 118, entre ellos el Ryzen 5 3600, el 12100F y el 10400). Nunca se usa para recomendar comprar uno.
       1) Si existe la versión «X»/«K» del mismo modelo con puntaje, se toma ese puntaje ×0,95 (los modelos sin X/K
          tienen menos frecuencia). 2) Si no, una referencia por familia y generación, relativa a procesadores medidos
          (Ryzen 5 5600 = 54,7, Ryzen 5 5500 = 45,6, Ryzen 5 7600 = 66,7, i5-12400F = 47,5), tomada a la baja según
          las diferencias que muestran las comparativas publicadas (TechSpot/Hardware Unboxed, Tom's Hardware):
          Zen 2 (Ryzen 3000 y 4000) ~20 % por debajo del 5600; Intel 10.ª/11.ª gen. en ese mismo rango; Zen+ (3200G/3400G)
          ~40 % por debajo. Se muestra siempre como «estimado, confianza baja». */
    const byId = id => (HW.cpus || []).find(c => c.id === id);
    const FAM = [
      [/^r[579]-5(9|95)\d\dx/, "r7-5800x", 0.97], [/^r5-5600(xt|t)$/, "r5-5600", 1], [/^r7-5700$/, "r5-5600", 1],
      [/^r[357]-5\d{3}g|^r[57]-5[67]\d\dge|^r5-5650g|^r7-5755ge|^r5-5500x3d$/, "r5-5500", 1], [/^r3-5300g/, "r5-5500", 0.85],
      [/^r5-3600|^r5-4[56]00/, "r5-5600", 0.78], [/^r3-4100/, "r5-5600", 0.66], [/^r[35]-3[24]00g/, "r5-5600", 0.6],
      [/^r[57]-8[4-7]00[gf]/, "r5-7600", 0.85], [/^r5-8500g/, "r5-7600", 0.78],
      [/^i3-1[234]1\d\d/, "i5-12400f", 0.9], [/^i5-12400t/, "i5-12400f", 0.9],
      [/^i5-10400/, "r5-5600", 0.76], [/^i[57]-1(0[67]|1[4-7])00/, "r5-5600", 0.82], [/^i9-11900/, "r5-5600", 0.87], [/^i3-101/, "r5-5600", 0.6],
      [/^(c|pg|p|a)-/, "r5-5600", 0.35]];
    C.approxCpu = c => {
      if (!c || c.s) return null;
      const n = c.name, sib = (HW.cpus || []).find(x => x.s && x.socket === c.socket && (x.name === n + "X" || x.name === n + "K" || x.name === n.replace(/F$/, "") + "K" || x.name === n.replace(/F$/, "") + "KF"));
      if (sib) return { s: Math.round(sib.s * 0.95 * 10) / 10, n: `Aproximado a partir del ${sib.name} (misma familia, un poco más rápido): su puntaje menos un 5 %.` };
      const f = FAM.find(([re]) => re.test(c.id)), ref = f && byId(f[1]);
      if (!ref || !ref.s) return null;
      return { s: Math.round(ref.s * f[2] * 10) / 10, n: `Aproximado por familia y generación, comparado con el ${ref.name} (${f[2] === 1 ? "rendimiento parecido" : `~${Math.round((1 - f[2]) * 100)} % menos`}, según comparativas publicadas). Es una referencia: el real puede variar.` };
    };

    /* ---------- 2. diagnóstico ---------- */
    const priceOf = l => { const b = best(l); return b ? b.p : null; };
    const plat = (c, ramGb) => { // procesador + placa madre + memoria: costo de cambiar de plataforma
      const sc = best(C.findCpu(c)), sm = best(C.findMobo(c)), sr = best(C.findRam(c, ramGb));
      const parts = { cpu: sc, mobo: sm, ram: sr };
      const ok = !!(sc && sm && sr);
      return { c, parts, total: ok ? sc.p + sm.p + sr.p : null, partial: !ok };
    };

    C.advise = function (opts) {
      const o = opts.owned || C.parseOwned(opts.text), res = opts.res ?? 0, target = opts.fps || 60, budget = opts.budget > 0 ? +opts.budget : null;
      // act. 55: procesador sin puntaje → puntaje aproximado (solo para diagnosticar lo que ya tiene), marcado como estimado
      { const ap = o.cpu && !o.cpu.s && C.approxCpu(o.cpu); if (ap) o.cpu = Object.assign({}, o.cpu, { s: ap.s, se: { conf: "baja", n: ap.n }, approx: true }); }
      const gpu = o.gpu, cpu = o.cpu;
      const gF = gpu ? gpu.p[res] : null, cF = cpu && cpu.s ? C.cpuFps(cpu) : null;
      const out = { o, res, target, budget, steps: [], notes: [], cur: { gF, cF, eff: null, limiter: null, meets: null }, unknown: [], head: "" };
      const socket = cpu ? cpu.socket : (o.mobo && o.mobo.socket) || o.socketGuess || null;
      /* auditoría 18/12 · K6: la memoria de la plataforma sale del procesador conocido (su ficha), de la placa madre o del
         socket; la que anotó la persona se usa solo si no la sabemos. Si lo que anotó no coincide con la plataforma, se avisa
         (antes un i5-9400F con «16 GB DDR5» elegido en la lista quedaba como DDR5 sin ningún aviso). */
      const platMem = (cpu && /^DDR\d$/.test(cpu.mem || "") ? cpu.mem : null) || (o.mobo && o.mobo.ddr) || (socket && SOCKET_MEM[socket]) || null;
      const mem = platMem || (o.ram && o.ram.ddr) || null;
      if (o.ram && o.ram.ddr && platMem && o.ram.ddr !== platMem) out.memConflict = { have: o.ram.ddr, plat: platMem };
      if (out.memConflict) out.notes.push(`Anotaste memoria ${o.ram.ddr}, pero ${cpu ? `tu ${cpu.name}` : "tu procesador"} (socket ${socket}) usa ${platMem}: revisá cuál tenés (lo dice la etiqueta del módulo, o programas como CPU-Z). Si comprás memoria, tiene que ser ${platMem}.`);
      out.memAmbig = !mem && socket === "LGA1700";   // LGA1700: DDR4 o DDR5 según la placa madre

      if (!gpu && !cpu) { out.head = "Todavía no pudimos identificar ni tu procesador ni tu placa de video."; }
      if (o.cpuText && !cpu) out.unknown.push({ slot: "Procesador", text: o.cpuText, why: "No está en nuestra base de rendimiento" + (o.socketGuess ? ` (por el número del modelo parece ser socket ${o.socketGuess})` : "") + ". No inventamos un puntaje: por eso no podemos decir si limita a tu placa." });
      if (o.gpuText && !gpu) out.unknown.push({ slot: "Placa de video", text: o.gpuText, why: "No está en la tabla de rendimiento que usamos (solo mide placas de las últimas generaciones). No inventamos un puntaje." });
      if (cpu && !cpu.s) out.unknown.push({ slot: "Procesador", text: cpu.name, why: "Lo conocemos pero no tiene un puntaje de juegos comparable." });
      if (o.assumed) out.notes.unshift(`No dijiste el modelo exacto del procesador («${o.assumed.text}»): calculamos con un ${o.assumed.name}, uno típico de esa familia. Si el tuyo es más viejo, rinde menos y conviene cambiarlo antes. El modelo exacto lo ves en Windows, en Configuración > Sistema > Información.`);
      if (cpu && cpu.approx) out.notes.push(`El puntaje de tu ${cpu.name} es aproximado (no está en la tabla de pruebas): tomalo como una referencia.`);

      /* estado actual */
      if (gF != null && cF != null) {
        out.cur.eff = Math.min(gF, cF);
        out.cur.limiter = cF < gF * 0.9 ? "cpu" : gF < cF * 0.9 ? "gpu" : "balanced";
        out.cur.meets = out.cur.eff >= target;
      } else if (gF != null) { out.cur.eff = gF; out.cur.meets = gF >= target; } else if (cF != null) { out.cur.eff = cF; out.cur.meets = cF >= target; }

      /* PSU de lo que ya tiene */
      if (o.psu && gpu && cpu) {
        const need = C.psuFor(gpu, cpu).min;
        if (o.psu.w < need) out.steps.push({ kind: "psu", prio: 1, title: `Tu fuente (${o.psu.w} W) queda justa para lo que ya tenés`, why: `Con ${cpu.name} y ${gpu.name} el cálculo pide al menos ${need} W (procesador al máximo + placa + ~100 W del resto).`, options: C.findPsu(CT.up50(need * 1.15)).map(x => ({ shop: [x] })), need });
      }

      /* ----- placa de video ----- */
      const gpuStep = () => {
        const min = gF != null ? gF * 1.25 : target;
        let cands = HW.gpus.filter(g => !g.se && g.p[res] >= min); // no se recomienda comprar una placa de rendimiento estimado
        const items = [], over = [];
        let sinStock = 0, fueraPresup = 0;
        cands.forEach(g => {
          const shop = C.findGpu(g), pr = priceOf(shop);
          if (pr == null) { sinStock++; return; }
          const reach = cF != null ? Math.min(g.p[res], cF) : g.p[res];
          const capped = cF != null && cF < g.p[res] * 0.9;
          const ref = cpu || null, need = ref ? C.psuFor(g, ref).min : g.psu;
          const psuOk = o.psu ? o.psu.w >= need : null;
          const psuShop = psuOk === false ? best(C.findPsu(CT.up50(need * 1.15), true)) : null;
          const extra = psuShop ? psuShop.p : 0;
          const it = { kind: "gpu", g, shop, price: pr, reach, capped, need, psuOk, psuShop, total: pr + extra, meets: reach >= target };
          if (budget && pr + extra > budget) { fueraPresup++; over.push(Object.assign(it, { exceso: pr + extra - budget })); return; }
          items.push(it);
        });
        items.sort((a, b) => a.price - b.price);
        const ok = items.filter(x => x.meets);
        const pick = [];
        const add = x => { if (x && !pick.includes(x)) pick.push(x); };
        /* act. 55 (juez 2): antes se agregaba SIEMPRE la placa más cara (una RTX 5090 de $13.499.890 para un Ryzen 5 3600).
           Ahora las opciones después de la primera tienen tope: que tu procesador las pueda aprovechar (no más de ~1,1 veces
           los FPS que mueve) y que no cuesten más de 3 veces la primera opción. */
        const cap = x => (cF == null || x.g.p[res] <= cF * 1.1) && (!ok[0] || x.price <= ok[0].price * 3);
        const more = ok.slice(1).filter(cap);
        add(ok[0]); add(more.find(x => x.reach >= target * 1.2)); add(more.find(x => x.reach >= target * 1.45)); add(more[more.length - 1]);
        if (!ok.length) items.slice().sort((a, b) => b.reach - a.reach || a.price - b.price).slice(0, 2).forEach(add); // nada llega al objetivo: lo mejor disponible
        /* auditoría 18/12 · K6: si nada entra en el presupuesto, ya no termina en «Hay 20 que se pasan» sin mostrarlas: se dan
           las 3 más baratas que se pasan (con cuánto) para que haya por dónde seguir. */
        over.sort((a, b) => a.total - b.total);
        const okOver = over.find(x => x.meets);   // una que no llega al objetivo y cuesta más que otra que sí llega, no suma
        const cerca = pick.length ? [] : over.filter(x => x.meets || !okOver || x.total < okOver.total).slice(0, 3);
        return { options: pick, sinStock, fueraPresup, hayOk: ok.length > 0, cerca };
      };

      /* ----- procesador ----- */
      const cpuStep = () => {
        const base = cF, same = [], other = [];
        const gCap = gF != null ? gF : target;
        HW.cpus.forEach(c => {
          if (!c.s || (cpu && c.id === cpu.id)) return;
          if (cpu && c.s < cpu.s * 1.1) return;
          const f = C.cpuFps(c), reach = Math.min(gCap, f);
          if (cpu && c.socket === cpu.socket) {
            const shop = C.findCpu(c); // precio
            same.push({ kind: "cpu", c, f, reach, shop, price: priceOf(shop), meets: reach >= target });
          } else if (!c.se) other.push(c);
        });
        const sameBuy = same.filter(x => x.price != null).sort((a, b) => a.price - b.price);
        const sameNoStock = same.filter(x => x.price == null);
        const useful = sameBuy.filter(x => x.reach > (out.cur.eff || 0) * 1.08);
        const ramGb = o.ram && o.ram.gb >= 32 ? 32 : 16;
        let platform = [];
        if (!useful.some(x => x.meets) || !cpu) {
          platform = other.filter(c => C.cpuFps(c) >= Math.max(target, (base || 0) * 1.15) && (!socket || c.socket !== socket))
            .map(c => ({ kind: "plat", ...plat(c, ramGb), f: C.cpuFps(c), reach: Math.min(gCap, C.cpuFps(c)) }))
            .filter(x => !x.partial).sort((a, b) => a.total - b.total);
          const seenSock = new Set(), pk = [];
          platform.forEach(x => { if (pk.length < 3 && (!seenSock.has(x.c.socket) || pk.length < 2)) { seenSock.add(x.c.socket); pk.push(x); } });
          platform = pk;
        }
        return { same: useful.slice(0, 3), sameNoStock: sameNoStock.slice(0, 2), platform };
      };

      const cpuTooSlow = cF != null && (cF < target || (gF != null && cF < gF * 0.9));
      const gpuTooSlow = gF != null && gF < target;

      if (gpu && cpu && cF != null) {
        out.head = out.cur.meets
          ? `Con ${cpu.name} y ${gpu.name} ya llegás a ~${Math.round(out.cur.eff)} FPS a ${CT.RES[res]}: cumplís el objetivo de ${target} FPS. No hace falta cambiar nada para eso.`
          : out.cur.limiter === "gpu"
            ? `Lo que más te limita es la placa de video: hoy llegás a ~${Math.round(gF)} FPS a ${CT.RES[res]}, y tu ${cpu.name} podría mover ~${Math.round(cF)}.`
            : out.cur.limiter === "cpu"
              ? `Lo que más te limita es el procesador: tu ${cpu.name} mueve ~${Math.round(cF)} FPS y tu ${gpu.name} podría dar ~${Math.round(gF)} a ${CT.RES[res]}.`
              : `Procesador y placa están parejos (~${Math.round(out.cur.eff)} FPS a ${CT.RES[res]}); para llegar a ${target} FPS hay que mejorar ambos.`;
      } else if (gpu && gF != null) {
        out.head = `Tu ${gpu.name} da ~${Math.round(gF)} FPS a ${CT.RES[res]}.` + (cpu ? "" : " Sin el dato de tu procesador no podemos saber si limita.");
      } else if (cpu && cF != null) {
        out.head = `Tu ${cpu.name} puede mover placas de hasta ~${Math.round(cF)} FPS a ${CT.RES[res]}.` + " Sin el dato de tu placa de video no podemos saber cuál limita.";
      }

      const steps = [];
      if (gpu || !o.gpuText) {
        if (gpuTooSlow) { const r = gpuStep(); steps.push({ kind: "gpu", need: true, ...r, gpuLimits: out.cur.limiter !== "cpu" }); }
      } else if (cF != null) { // placa no identificada: ofrecemos qué placa aprovecharía este procesador
        const r = gpuStep(); steps.push({ kind: "gpu", need: false, ...r, unknownGpu: true });
      }
      if (cpuTooSlow) { const r = cpuStep(); steps.push({ kind: "cpu", need: true, ...r }); }
      const first = out.cur.limiter === "cpu" ? "cpu" : "gpu";
      steps.sort((a, b) => (a.kind === first ? -1 : 1) - (b.kind === first ? -1 : 1));
      out.steps.push(...steps);

      /* memoria */
      if (o.ram) {
        // auditoría 18/12 · K6: se compra la memoria de la plataforma (no la que se anotó si no coincide); en LGA1700 sin placa, DDR4 o DDR5
        if (o.ram.gb < 16) { const rm = mem || (out.memAmbig ? "DDR4/DDR5" : "DDR4");
          out.steps.push({ kind: "ram", need: true, title: `Memoria: ${o.ram.gb} GB es poco para jugar hoy`, why: "Los juegos exigentes piden 16 GB; con 32 GB tenés margen." + (rm === "DDR4/DDR5" ? " Tu placa madre define si es DDR4 o DDR5: fijate cuál usa antes de comprar." : ` Tiene que ser ${rm}.`), shop: C.findRam({ mem: rm }, 16), mem: rm }); }
        else if (o.ram.gb === 16 && target >= 100) out.notes.push("Tus 16 GB de RAM alcanzan; 32 GB solo se justifica si hacés muchas cosas a la vez.");
      } else out.notes.push("No dijiste cuánta memoria RAM tenés: no podemos evaluarla.");
      if (o.psu == null && (gpuTooSlow || cpuTooSlow)) out.notes.push("No dijiste qué fuente tenés: en cada placa te mostramos los watts que hacen falta para que la verifiques.");
      if (o.storage && o.storage.kind === "HDD") out.steps.push({ kind: "ssd", need: true, title: "Almacenamiento: pasá el sistema y tus juegos a un SSD", why: "Un disco mecánico (HDD) alarga las cargas y algunos juegos lo piden SSD. No cambia los FPS promedio.", shop: C.findSsd(1000) });

      if (opts.owned == null || true) {
        if (o.mobo && o.mobo.socket && cpu && o.mobo.socket !== cpu.socket) out.notes.push(`Ojo: tu placa madre parece ser socket ${o.mobo.socket} y tu procesador es ${cpu.socket}. Revisá que hayas escrito bien los modelos.`);
        if (socket && cpuTooSlow) out.notes.push(`Tu socket es ${socket}: un procesador del mismo socket entra en tu placa madre (confirmá en el sitio del fabricante la lista de compatibilidad y la versión de BIOS necesaria); cambiar de socket implica cambiar placa madre y, si pasás a DDR5, la memoria.`);
      }
      out.mem = mem; out.socket = socket;
      return out;
    };
  };

  root.CT = CT;
  if (typeof module !== "undefined" && module.exports) module.exports = CT;
})(typeof self !== "undefined" ? self : this);
