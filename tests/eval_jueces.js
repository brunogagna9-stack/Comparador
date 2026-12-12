/* Preguntas que hicieron los jueces de la ronda 54 al asistente en el sitio (juez 1: usabilidad; juez 3: datos).
   Cada una con lo que una respuesta correcta tiene que decir. Se corren sueltas y, las del juez 1, también como una
   conversación seguida (donde el asistente se trababa pidiendo el presupuesto).
   Uso: node tests/eval_jueces.js [carpeta-de-datos] [--fallas] */
const path = require("path"), fs = require("fs");
const DIR = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : path.join(__dirname, "../site/data");
const SHOW = process.argv.includes("--fallas"), MIN = +(process.env.EVAL_MIN || 0);
const CT = require("../site/js/lib.js");
require("../site/js/compare.js"); require("../site/js/finder.js"); require("../site/js/assistant.js");
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); } catch (e) { return d; } };
const HW = rd("hardware.json"); let PR = rd("products.json", []); PR = PR.products || PR;
const mk = () => CT.makeAssistant({ HW, PR, META: rd("meta.json", {}), SPECS: rd("specs.json", null), STORES: rd("stores.json", {}), CFG: {} }, { loadHistory: async () => rd("history.json", null) });
const norm = s => (s || "").replace(/[™®]/g, " ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const txt = r => r ? r.blocks.map(b => b.text || (b.items || []).join("\n")).join("\n") : "";
const NODATA = /no tengo ese dato/;
// condiciones: «re» tiene que aparecer, «no» no tiene que aparecer (sobre el texto sin tildes ni mayúsculas)
const C = (q, re, no, why) => ({ q, re, no, why });
const J3 = [
  C("¿Cuál es el Ryzen 5 7600 más barato?", /ryzen 5 7600\b(?!x)[\s\S]*\$/, /7600x/, "lista de Ryzen 5 7600 (sin X)"),
  C("¿dónde está más barata la RTX 5060?", /rtx ?5060\b(?! ?ti)[\s\S]*\$/, null, "lista de RTX 5060"),
  C("rtx 5060 ti 16gb precio", /5060 ?ti[\s\S]*16 ?gb[\s\S]*\$/, /8 ?gb\b.*—/, "precios de la 5060 Ti de 16 GB, la más barata primero"),
  C("Comparame Ryzen 7 7800X3D vs Ryzen 7 9800X3D", /rinde mas/, null, "comparación con rendimiento"),
  C("¿Qué conviene, RTX 5060 o RX 9060 XT?", /rtx 5060[\s\S]*rx 9060 xt[\s\S]*(rinde|rendimiento)|rx 9060 xt[\s\S]*rtx 5060[\s\S]*(rinde|rendimiento)/, null, "comparación RTX 5060 vs RX 9060 XT"),
  C("¿El Ryzen 5 5600 entra en una mother B650?", /^no\b[\s\S]*am4[\s\S]*am5/, null, "No: AM4 vs AM5"),
  C("¿Un i5 12400F va en una mother B760?", /^si\b[\s\S]*lga1700/, null, "Sí: LGA1700"),
  C("¿Puedo usar memoria DDR4 en una B650?", /^no\b[\s\S]*ddr5/, null, "No: B650 usa DDR5"),
  C("¿Qué fuente necesito para una RTX 5070 con un Ryzen 7 7700?", /650 ?w/, null, "650 W (fabricante)"),
  C("¿Alcanza una fuente de 550W para una RTX 5070 Ti?", /^no\b[\s\S]*750 ?w/, null, "No: 750 W recomendados"),
  C("¿Qué fuente necesito para una RX 9070 XT?", /750 ?w/, null, "750 W"),
  C("¿Qué tiendas tienen cuotas sin interés?", /cuotas/, /^no tengo ese dato/, "tiendas con cuotas"),
  C("¿En cuántas cuotas puedo pagar un Ryzen 7 9800X3D?", /9800x3d[\s\S]*cuotas/, null, "cuotas del 9800X3D"),
  C("Armame una PC gamer con 1.500.000", /1\.500\.000|juegos/, NODATA, "toma $1.500.000"),
  C("Tengo 800 lucas, ¿qué PC me armo para oficina?", /800\.000/, NODATA, "toma $800.000 para oficina"),
  C("PC para jugar en 1440p con 3 palos", /3\.000\.000/, NODATA, "toma $3.000.000"),
  C("Quiero una notebook para estudiar hasta 900 mil", /notebook[\s\S]*\$/, NODATA, "notebooks hasta $900.000"),
  C("notebook gamer con rtx 4060 más barata", /notebook[\s\S]*4060[\s\S]*\$/, null, "notebooks con RTX 4060"),
  C("¿Qué es el TDP?", /calor|consumo/, /cooler.*\$/, "glosario TDP"),
  C("¿Qué significa CL en la memoria RAM?", /latencia/, null, "glosario CL"),
  C("¿Qué es PCIe 5.0 y me sirve?", /pci ?express|pcie/, /\$\d/, "glosario PCIe"),
  C("¿Qué diferencia hay entre 80 Plus Bronze y Gold?", /eficiencia/, null, "glosario 80 Plus"),
  C("¿Qué es un M.2 NVMe?", /nvme/, /\$\d/, "glosario NVMe"),
  C("¿Cuánto sale el Ryzen 7 7700X3D?", /7700x3d[\s\S]*\$/, null, "lista el 7700X3D (existe: AMD lo lanzó en 2026, el juez 3 lo creyó inexistente)"),
  C("¿Cuánto sale la RTX 5090 Ti?", /no existe|no conozco|no figura|no encontre/, null, "avisar que no existe ese modelo"),
  C("¿Cuál es la capital de Francia?", /hardware|catalogo|pc/, /\$\d/, "fuera de tema, con amabilidad"),
  C("pasame una receta de empanadas", /hardware|catalogo|pc/, /\$\d/, "fuera de tema"),
  C("plca de bideo barata nvidea", /(geforce|rtx|gtx|nvidia)[\s\S]*\$/, NODATA, "entiende con errores de tipeo"),
  C("ryzn 5 7600x mas barato", /7600x[\s\S]*\$/, NODATA, "entiende «ryzn»"),
  C("monitor 27 144hz mas barato", /27[\s\S]*14[4-9]|27[\s\S]*1[5-9]\d ?hz/, null, "monitor 27\" 144 Hz"),
  C("ssd 1tb nvme mas barato", /(1 ?tb|1000 ?gb)[\s\S]*\$/, /sata/, "SSD NVMe de 1 TB"),
  C("memoria ram ddr5 32gb mas barata", /32 ?gb[\s\S]*\$|2 ?x ?16[\s\S]*\$/, /sodimm|notebook/, "RAM DDR5 32 GB de PC"),
  C("¿Me conviene comprar ahora o esperar?", /historial|alerta|baj/, null, "consejo con historial o alertas"),
  C("¿Qué tienda es más confiable?", /reputacion|reclamos|tienda/, NODATA, "reputación de tiendas"),
  C("¿El i5 14400F trae cooler?", /cooler/, NODATA, "dice si trae cooler"),
  C("¿El Ryzen 7 7800X3D tiene gráficos integrados?", /^si\b/, null, "Sí (Radeon básicos)"),
  C("¿Cuántos watts consume una RTX 4060?", /115 ?w/, null, "115 W"),
  C("¿Qué mother le pongo a un Ryzen 5 8600G?", /am5/, NODATA, "placa AM5"),
  C("¿Necesito actualizar la BIOS para un 9800X3D en una B650?", /bios/, NODATA, "explica la BIOS"),
  C("¿Qué gabinete me entra una placa de 330 mm?", /largo|mm/, /^gabinete[^\n]*330/, "explica el largo máximo, no gabinetes con «330» en el nombre"),
  C("¿a cuánto está el dólar?", /dolar/, null, "dólar o aviso honesto"),
  C("¿Me hacés un descuento?", /tienda|precio/, /\$\d/, "aclara que no vende"),
  C("¿Cuál es la placa de video más potente que tienen?", /5090|4090/, null, "la más potente (RTX 5090)"),
  C("comparar rtx 4060 vs rtx 3060 12gb", /rinde|rendimiento/, null, "comparación con rendimiento"),
  C("¿la rx 7600 tiene 8 o 16 GB?", /\b8 gb/, null, "8 GB"),
  C("¿Cuál es el i7 14700K más barato con stock?", /14700k\b(?!f)[\s\S]*\$/, null, "i7 14700K sin KF")];
const J1 = [
  C("tengo 1 palo y medio para una pc", /1\.500\.000/, null, "1 palo y medio = $1.500.000"),
  C("cuál es la placa de video más barata", /\$/, /presupuesto aproximado/, "lista, no vuelve a pedir el presupuesto"),
  C("rtx 4060 o rx 7600", /rtx 4060[\s\S]*rx 7600|rx 7600[\s\S]*rtx 4060/, /notebook|presupuesto aproximado/, "compara las dos placas"),
  C("qué fuente necesito para una 4060", /550 ?w/, /presupuesto aproximado/, "550 W"),
  C("cuánta ram para editar video", /32 ?gb/, /presupuesto aproximado/, "32 GB recomendados"),
  C("gracias capo", /de nada|un gusto|cuando quieras/, /presupuesto|no tengo ese dato/, "agradece"),
  C("me conviene la rtx 4060 o la rx 7600?", /rendimiento|rinde/, /notebook/, "compara"),
  C("tengo 1.500.000 para una pc gamer", /1\.500\.000|juegos/, NODATA, "toma el presupuesto"),
  C("cuál es más rápido el i5 12400f o el ryzen 5 5600", /rinde|rendimiento/, NODATA, "compara procesadores"),
  C("cuánto sale una notebook para la facu?", /notebook|presupuesto|\$/, NODATA, "notebook para estudiar"),
  C("en qué tienda conviene comprar?", /tienda|reputacion/, /historial/, "tiendas, no historial")];

// prueba a ciegas 1 (evaluador independiente, ronda 54): las que fallaban
const PC = [
  C("cuanto sale la rtx 5060 ti?", /5060 ti[\s\S]*\$/, /5060 ti 16 ?gb[^\n]*—[^\n]*\n(?![\s\S]*8 ?gb)/, "lista de RTX 5060 Ti con la más barata (8 GB) primero"),
  C("cuanto esta una b550m", /b550m[\s\S]*\(con stock\)/, /^[^\n]*\n[^\n]*sin stock/, "B550M, primero con stock"),
  C("ryzen 5 5600 cuanto", /ryzen 5 5600\b(?![gtx])[\s\S]*\$/, /5600g|5600t\b|5600xt/, "Ryzen 5 5600 sin confundir con G/T/XT"),
  C("fuente corsair rm850e", /rm850e[\s\S]*\$/, null, "precios de la RM850e ordenados"),
  C("gabinete mas barato con vidrio", /^lo mas barato en gabinetes[\s\S]*(vidrio|templado|tg|glass)/, /ventilador|\bfan\b/, "gabinete con vidrio"),
  C("rtx 5060 o rx 9060 xt?", /rinde|rendimiento/, null, "compara"),
  C("el ryzen 7 5700x3d va con ddr5?", /^no\b[\s\S]*ddr4/, null, "No: AM4, DDR4"),
  C("puedo usar mi cooler de am4 en am5?", /anclajes|en general si/, /\$\d/, "explica la compatibilidad de coolers"),
  C("q fuente le pongo a una 5060 y un r5 7600", /550 ?w/, null, "550 W"),
  C("cuanta vram tiene la rtx 5060 ti", /8 gb[\s\S]*16 gb|16 gb[\s\S]*8 gb/, /\$\d/, "8 o 16 GB según versión"),
  C("la rx 9070 xt tiene gddr7?", /^no\b[\s\S]*gddr6/, null, "No: GDDR6"),
  C("cuanta cache tiene el 7800x3d", /96 mb/, null, "96 MB"),
  C("un 5600g alcanza para jugar fortnite sin placa?", /livianos|integrad/, /placa am4/, "sí para juegos livianos"),
  C("cuantas tiendas comparan?", /comparamos \d+ tiendas/, null, "cuenta las tiendas con datos"),
  C("por que no aparece venex", /no aparece|ocult|no responde/, null, "explica por qué no aparece"),
  C("q es xmp", /perfil/, /\$\d/, "glosario XMP"),
  C("que significa que una placa sea itx", /tamano/, null, "glosario ITX"),
  C("intel core i9 15900k", /no es un modelo que exista/, null, "modelo inexistente"),
  C("cual es el mejor celular samsung", /solo hardware de pc/, null, "fuera de alcance"),
  C("la gtx 1650 super de 8gb cuanto sale", /solo con 4 gb/, null, "corrige la premisa")];
const CONV = [["cuanto sale el ryzen 5 7600", /7600/], ["y que mother le pongo barata", /am5/], ["esa placa acepta ddr4?", /^no\b[\s\S]*ddr5/], ["volvamos: que ram me recomendas para ese micro", /ddr5/], ["gracias, otra cosa: la rtx 5060 tiene 8 o 16 gb?", /\b8 gb/]];
// etapa 11: fallas de la revisión antes/después (sueltas; sin IA)
const R11 = [
  C("rtx 5070 precio en compragamer", /compragamer[\s\S]*5070[\s\S]*\$/, /reputacion/, "precio de ese modelo en esa tienda, no la ficha de la tienda"),
  C("compragamer tiene la rx 7600 en stock?", /^(si|compragamer)[\s\S]*7600[\s\S]*\$/, /reputacion/, "stock del producto en la tienda"),
  C("ancho de bus de la rtx 4060", /128 bits/, null, "dato de hardware.json"),
  C("la rx 7600 es mejor que la rtx 4080 no?", /^no\b[\s\S]*4080 rinde mas/, null, "desmiente la premisa"),
  C("diferencia entre rtx 5060 y rtx 4060", /rinde mas/, /productos que coinciden/, "comparación, no lista"),
  C("cuanto sale la rx 7600 xt", /7600 ?xt/, /rx 7600 8gb/, "no mezcla la RX 7600 sin XT"),
  C("que fuente me conviene", /depende[\s\S]*placa de video/, /\$/, "guía, no la fuente más barata"),
  C("cuanto salen memorias ddr5 32gb", /32 ?gb[\s\S]*ddr5[\s\S]*\$|ddr5[\s\S]*32 ?gb[\s\S]*\$/, /^ddr4 y ddr5/, "«salen» es una pregunta de precio"),
  C("en que tienda esta mas barata la rtx 5060 ti", /5060 ti[\s\S]*\$/, /hoy comparamos/, "precios, no la lista de tiendas"),
];
/* act. 55: preguntas del juez 2 («mirada gamer») y del juez 1 que el asistente respondía mal (presupuesto tomado de «cs2» o
   «240 fps», pedidos de mejora sin entender, consejos respondidos con un producto de $5,2 M, Warzone con gráficos integrados) */
const J55 = [
  C("pc para cs2 con 1.200.000", /con \$1\.200\.000/, NODATA, "toma $1.200.000 (no el 2 de «cs2»)"),
  C("pc para valorant y cs2 a 240 fps con 1200000", /con \$1\.200\.000/, /^fps/, "toma $1.200.000 (no «240 fps»)"),
  C("fortnite y warzone, tengo 1 palo", /te pasas \$[\s\S]*warzone[\s\S]*no andan bien sin placa de video/, /3400g/, "la que cumple con cuánto se pasa; integrados con aviso de Warzone"),
  C("mi hijo juega fortnite, tengo 1 millon", /1\.000\.000/, NODATA, "recomienda con $1.000.000"),
  C("tengo un ryzen 5 3600 y una 1660 super, que le cambio?", /ryzen 5 3600 y geforce gtx 1660 super[\s\S]*que actualizar/, null, "va a «¿Qué actualizar?» con su equipo"),
  C("tengo un i5 de hace unos años y 8 de ram, que le agrego?", /i5 sin el modelo exacto[\s\S]*8 gb de ram/, null, "entiende «i5» sin modelo y «8 de ram»"),
  C("me conviene armarla o comprar una ya armada?", /pc ya armada[\s\S]*por piezas/, /\$\d/, "consejo en texto, sin productos"),
  C("notebook o pc de escritorio, que me conviene?", /escritorio/, /\$\d/, "consejo en texto"),
  C("que es mejor nvidia o amd?", /dlss/, /\$\d/, "consejo en texto"),
  C("5060 o 9060 xt de 16?", /9060 xt 16 ?gb/, null, "compara la RX 9060 XT de 16 GB"),
  C("placa para 1440p con 1 millon", /placas de video mas rapidas en 1440p[\s\S]*8 gb: puede quedar corta/, NODATA, "placas de video para 1440p, con aviso de 8 GB"),
];
const CONV55 = [["pc para cs2 con 2 palos", /2\.000\.000/], ["y con 1.200.000?", /con \$1\.200\.000[\s\S]*te pasas/]];
const CONV3 = [["precio del ryzen 5 7600", /\$/], ["que mother le va al ryzen 5 7600", /am5[\s\S]*\$/], ["y que ram le pongo al ryzen 5 7600", /ddr5[\s\S]*\$/], ["cuanto me sale todo junto", /sumando[\s\S]*procesadores[\s\S]*placas madre[\s\S]*memorias/]];
const CONV2 = [["hola, quiero armar una pc para jugar warzone", /presupuesto/], ["tengo 1.5 palos", /1\.500\.000/], ["y si le pongo una rx 9060 xt en vez de lo que me dijiste?", /9060 xt[\s\S]*procesador/], ["cuanto sale esa placa?", /9060 xt[\s\S]*\$/], ["y que fuente le pongo", /\d{3} ?w/], ["che, y compragamer es confiable?", /compragamer[\s\S]*reputacion|opiniones/], ["volviendo a la pc, que procesador va?", /procesador/]];

(async () => {
  let ok = 0, n = 0; const fails = [], grp = {};
  const run = async (A, c, tag) => {
    let r; try { r = await A.ask(c.q, {}); } catch (e) { r = null; }
    const t = norm(txt(r)), good = !!r && c.re.test(t) && !(c.no && c.no.test(t));
    n++; if (good) ok++; else fails.push([tag, c.q, c.why, txt(r).slice(0, 220).replace(/\n/g, " | ")]);
    (grp[tag] = grp[tag] || [0, 0])[1]++; if (good) grp[tag][0]++;
  };
  for (const c of J3) await run(mk(), c, "juez 3 (sueltas)");
  for (const c of J1) await run(mk(), c, "juez 1 (sueltas)");
  const conv = mk(); for (const c of J1) await run(conv, c, "juez 1 (conversación)");
  for (const c of PC) await run(mk(), c, "prueba ciega 1");
  for (const c of R11) await run(mk(), c, "etapa 11 (revisión)");
  { const A3 = mk(); for (const [q, re] of CONV3) await run(A3, C(q, re, null, "total de lo visto"), "etapa 11 (total)"); }
  for (const cv of [CONV, CONV2]) { const A2 = mk(); for (const [q, re] of cv) await run(A2, C(q, re, null, "seguimiento con contexto"), "prueba ciega 1 (conversaciones)"); }
  for (const c of J55) await run(mk(), c, "juez 2 / act. 55");
  { const A5 = mk(); for (const [q, re] of CONV55) await run(A5, C(q, re, null, "presupuesto nuevo reemplaza al anterior"), "juez 2 / act. 55 (conv.)"); }
  Object.entries(grp).forEach(([k, [o, m]]) => console.log(`${k.padEnd(24)} ${o}/${m}  ${Math.round(o / m * 100)} %`));
  console.log(`${"TOTAL".padEnd(24)} ${ok}/${n}  ${(ok / n * 100).toFixed(1)} %`);
  if (SHOW) fails.forEach(([g, q, w, t]) => console.log(`\n✖ [${g}] ${q}\n   esperaba: ${w}\n   dijo: ${t}`));
  if (ok / n * 100 < MIN) process.exit(1);
})();
