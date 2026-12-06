# Etapa 9 · Entrenamiento del asistente (respuestas precisas)

El asistente funciona con reglas y con los datos del catálogo; no usa IA generativa, así que no «aprende» solo.
Para entrenarlo armé un **banco de evaluación**: 226 preguntas (generadas a partir de los modelos que hay en el
catálogo, más 30 escritas como habla la gente) cuya respuesta correcta se calcula aparte, directamente de los datos.
Cada falla se corrigió en las reglas y se volvió a medir.

Archivo: `tests/eval_asistente.js` · corre en el control de calidad con mínimo 95 %.

## Resultado

| Grupo | Antes | Después |
|---|---|---|
| Más barato · placa de video (24) | 29 % | 100 % |
| Más barato · procesador (53) | 69 % | 100 % |
| Comparar placas (12) | 0 % | 100 % |
| Comparar procesadores (9) | 0 % | 100 % |
| Compatibilidad procesador + placa (22) | 50 % | 100 % |
| Datos técnicos: VRAM, socket (25) | 68 % | 100 % |
| Fuente para placa (24) | 100 % | 100 % |
| Glosario (10) | 100 %* | 100 % |
| Cuotas (12) | 83 % | 100 % |
| Formas de hablar reales (30) | — | 100 % |
| Más barato con características (5) | — | 100 % |
| **Total** | **60 %** (primera medición, 186 preguntas) | **99,6–100 %** en tres fotos distintas del catálogo, incluida la recién publicada |

\* «qué es X3D» pasaba por casualidad: no había definición.

Lo que no pasa: preguntas ambiguas de cuotas (dos productos casi iguales). En esos casos el asistente muestra los
dos productos.

## Qué se corrigió
- «Más barato»: toma la oferta más barata con stock, aunque no esté confirmado, y lo avisa. Antes mostraba una
  más cara solo porque tenía stock confirmado. Entiende «precio más bajo», «mejor precio» y «más económico».
  Entiende modelos sin la marca («la 5070»). Ya no exige que la palabra «rx6600» aparezca tal cual. «RTX 3050»
  sin decir los GB incluye las de 6 y de 8 GB. 250K ≠ 250KF.
- Con características: 16 GB ≠ «16Gbit», NVMe excluye los SATA, «27 pulgadas» filtra por tamaño, y la RAM es de PC
  salvo que pidas de notebook.
- Comparar: dice cuál rinde más y cuánto (en 1080p, 1440p y 4K), con la fuente real: la tabla de rendimiento de
  Tom's Hardware. Agrega memoria, consumo y fuente recomendada. Si no tiene el dato, lo dice y no inventa.
  Entiende «X o Y, ¿cuál conviene?», «¿qué conviene más, X o Y?» y «4060 o 7600».
- Compatibilidad: «¿el Ryzen 5 7600 va en una B550?» → «No: AM5 vs AM4», por chipset y socket del fabricante.
  Antes daba solo una guía general.
- Datos técnicos del fabricante: VRAM, consumo, socket, núcleos e hilos, gráficos integrados.
- Plata: «800 lucas», «1 palo».
- Glosario nuevo: X3D, latencia CL, PCIe, Ti/Super/XT, sufijos de Intel (K, F, KF), ray tracing, BIOS.
- «Integrados» en «gráficos integrados» ya no se confunde con la tienda Integrados Argentinos.
- Las listas de precios por tienda ponen al final las ofertas sin stock.
- Entre dos productos casi iguales («Kraken V4» y «Kraken V4 X»), elige el que no agrega palabras que no pediste.
