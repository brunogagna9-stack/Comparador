# Evaluación ciega — etapa 11: ANTES (solo reglas) vs AHORA (reglas + intérprete IA)

Fecha: 6 dic 2026. Datos: `/tmp/despues/data/products.json` y `hardware.json` (son los mismos para las dos versiones). No leí el código del asistente ni los bancos de prueba.
Preguntas y salidas sin procesar: `/tmp/juez11/` (`sueltas.txt`, `convs.sh`, `antes_*.txt`, `ahora_*.txt`).

Criterio: **correcta** = responde lo pedido con datos verificables y sin omitir lo esencial (por ejemplo, la oferta más barata con stock). **Incompleta** = no es falsa, pero le falta lo central o no es el mínimo real. **Incorrecta** = afirma algo falso, responde otra cosa o no responde. **Inventada** = dato que no está en los datos. En los % solo cuenta como acierto la «correcta». Si el «Entendí» de AHORA está mal, cuenta como error aunque la lista tenga sentido.

No encontré ninguna respuesta **inventada** en ninguna de las dos versiones: todos los precios y tiendas citados existen en products.json, y los datos técnicos coinciden con hardware.json. Los errores son omisiones, respuestas a otra pregunta y comparaciones mal calculadas.

---

## 1. Resumen numérico

| Grupo | n | ANTES correctas | AHORA correctas |
|---|---|---|---|
| Sueltas — precios de modelos | 7 | 5 (71 %) | 6 (86 %) |
| Sueltas — comparaciones | 5 | 2 (40 %) | 3 (60 %) |
| Sueltas — compatibilidad | 5 | 5 (100 %) | 5 (100 %) |
| Sueltas — datos técnicos | 5 | 5 (100 %) | 5 (100 %) |
| Sueltas — recomendaciones con presupuesto | 5 | 4 (80 %) | 4 (80 %) |
| Sueltas — cuotas | 3 | 2 (67 %) | 2 (67 %) |
| Sueltas — tiendas / «X en tienda Y» | 4 | 0 (0 %) | 2 (50 %) |
| Sueltas — glosario | 2 | 2 (100 %) | 2 (100 %) |
| Sueltas — trampas (inexistentes, premisa falsa, fuera de tema) | 4 | 3 (75 %) | 3 (75 %) |
| **Total sueltas** | **40** | **28 (70 %)** | **32 (80 %)** |
| Conversaciones — primer mensaje | 8 | 6 (75 %) | 5 (63 %) |
| Conversaciones — seguimientos | 29 | 4 (14 %) | 10 (34 %) |
| **Total conversaciones (mensajes)** | **37** | **10 (27 %)** | **15 (41 %)** |
| **TOTAL GENERAL** | **77** | **38 (49 %)** | **47 (61 %)** |

- **Mejoraron** (pasaron de no correcta a correcta): **11** (4 sueltas y 7 de conversación).
- **Empeoraron** (pasaron de correcta a no correcta): **2** (las dos en conversaciones). Hay además 2 que siguieron mal pero empeoraron en gravedad (ver §4).
- Reinterpretaciones de la IA: 29 «Entendí» en seguimientos (cada seguimiento se reinterpretó), **10 equivocados (34 %)**. Hubo además 1 «Entendí» innecesario en una pregunta suelta, que repitió el texto igual y no sirvió de nada.
- Conversaciones que salieron bien de punta a punta: **0 de 8 en ANTES, 0 de 8 en AHORA**.
- Costo: AHORA hace de 3 a 4 llamadas a la IA por conversación, de 32 a 58 s en total (de 10 a 15 s por seguimiento).

---

## 2. Preguntas sueltas (40), detalle

C = correcta, Inc = incompleta, X = incorrecta.

| # | Pregunta | ANTES | AHORA | Nota (verificado contra los datos) |
|---|---|---|---|---|
| 1 | cuanto sale la rtx 5060 ti 16gb? | C | C | Mínimo $1.557.250 en Compragamer ✓ |
| 2 | precio del ryzen 5 7600 | C | C | $360.900 en Compragamer ✓ |
| 3 | q sale una 9060xt de 8 | C | C | $839.990 en HF Tecnología ✓ |
| 4 | cuanto esta el i5 12400f mas barato | C | C | $230.088 en Noxie ✓ |
| 5 | precio ram ddr4 16gb 3200 | X | X | «Encontré 8 productos», desde $237.355, y mezcla SODIMM de notebook. Hay muchas más baratas con stock: $199.080 en Rocket Hard, $199.999 en Integrados y $210.400 en Compragamer (377 ofertas que coinciden) |
| 6 | un ssd de 1tb nvme barato? | C | C | $230.000 en Noxie ✓ |
| 7 | cuanto sale la rx 9070 xt | Inc | C | ANTES omite la PowerColor Reaper a $1.669.900 en Compragamer, **con stock**, y encabeza con una oferta de stock sin confirmar. AHORA la incluye |
| 8 | 5070 o 9070 cual conviene | C | C | Precios mínimos ✓; 9070 +6 % / +7 % ✓ |
| 9 | ryzen 7 7800x3d vs i7 14700k para jugar | C | C | ✓ (85,6 vs 76,4) |
| 10 | 4060 vs 3060 12gb q es mejor | X | X | Dice que la 4060 rinde «22 % más en 4K». En hardware.json la 3060 12GB tiene 22,2 FPS y la 4060 17,4 FPS: **en 4K gana la 3060** |
| 11 | diferencia entre 9600x y 7600 | Inc | C | ANTES solo dice «Podés comparar hasta 4 productos…». AHORA compara bien (+9 %, mismo TDP, precios ✓) |
| 12 | b580 vs rtx 5060 | X | X | Dice que la 5060 rinde «27 % más en 4K». Según los datos, en 4K la B580 da 27,6 y la 5060 21,8: **gana la B580**. Además toma la B580 a $731.654 (Nickhard) cuando hay una a $649.990 en Compragamer con stock, así que la diferencia de precio está mal |
| 13 | el ryzen 5 5600 va en una b650? | C | C | |
| 14 | que fuente necesito para una rtx 5080 | C | C | 850 W ✓; Gamemax $85.338 ✓ |
| 15 | un i5 14400f entra en mother h610? | C | C | |
| 16 | la 7800x3d usa ddr4 no? | C | C | Corrige la premisa ✓ |
| 17 | me alcanza una fuente de 550w para la rx 9070 xt | C | C | 750 W ✓; Raptor $72.203 ✓ |
| 18–22 | VRAM 5070 / núcleos 9700X / consumo 4070S / iGPU 8600G / socket 245K | C | C | Todo coincide con hardware.json |
| 23 | tengo 600 lucas q placa de video me compro | C | C | RTX 2060 $494.159 (la más rápida nueva con stock por debajo de $600.000) ✓ |
| 24 | armame una pc gamer con 1 palo | C | C | Pide los juegos: es una aclaración razonable |
| 25 | mejor procesador para jugar hasta 300 mil | C | C | 14400F, 5600X, 5600, 12400F, 5500 ✓ |
| 26 | notebook para la facu hasta 800k | Inc | Inc | Da una sola opción (Ryzen 3 3200U a $720.209), cuando hay unas 18 con stock en ese rango (por ejemplo, una Asus i3-1215U a $699.990 en HF) |
| 27 | que gpu me compro para jugar cyberpunk | C | C | Pide el presupuesto |
| 28 | rtx 5060 en 12 cuotas sin interes | Inc | Inc | Muestra 2 productos e incluye planes de 6 cuotas. La 5060 más barata en 12 cuotas no aparece: Inno3D en Quantum, 12 × $108.665 |
| 29 | donde puedo comprar un ryzen 7 9800x3d en cuotas | C | C | Ninguna oferta con stock informa cuotas ✓ |
| 30 | cuanto queda la cuota de una 5070 ti en 6 cuotas | C | C | ShopGamer 6 × $720.069 ✓ |
| 31 | la 5060 en compragamer cuanto sale | X | **C** | ANTES devuelve la ficha de reputación de la tienda. AHORA: $885.000, y más barato en WIZ TECH a $865.000 ✓ |
| 32 | que tiene mexx de placas de video | X | X | Las dos devuelven la ficha de la tienda, no los productos (MEXX tiene 21 placas) |
| 33 | hay stock del 9800x3d en maximus? | X | **C** | ANTES devuelve la ficha de la tienda. AHORA dice «No encontré … en Maximus» (correcto: solo lo tiene dentro de una PC armada) y da alternativas ✓ |
| 34 | cual es la tienda mas barata para comprar un ryzen 5 5600 | X | X | Las dos dicen «No tengo ese dato». La respuesta era Hyper Gaming, $244.200. En AHORA aparece un «Entendí» que repite la pregunta tal cual y no sirve |
| 35–36 | bottleneck / tdp | C | C | |
| 37 | rtx 5050 ti | C | C | No existe; sugiere la 5050 ✓ |
| 38 | rx 9080 xt | C | C | |
| 39 | heladera no frost | C | C | Fuera de alcance ✓ |
| 40 | por que la 4090 tiene 32gb y la 5090 24? | Inc | Inc | No corrige la premisa invertida. La tabla muestra los valores bien (24 y 32 GB), pero no le dice al usuario que está confundido |

**Sueltas: 4 mejoras (7, 11, 31, 33) y 0 regresiones.** La mejora en sueltas no viene del intérprete IA (no se activó en ninguna, salvo un caso que no aportó nada). Viene de cambios en las reglas o en el código de la versión AHORA: el patrón «producto en tienda», la comparación de procesadores y la lista que ahora incluye las ofertas con stock.

---

## 3. Conversaciones (8 conversaciones, 37 mensajes)

### C1 — «cuanto sale la rtx 5060» → «y la ti?» → «y la de 16gb?» → «cual conviene de las dos?» → «y en compragamer?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | C | C |
| 2 | Inc (el mínimo que muestra es $959.999; omite la de Compragamer a $940.000 con stock) | **C** ($940.000 ✓) |
| 3 | X («la 5060 viene solo con 8 GB»: perdió el «Ti») | X — **Entendí: «cuánto sale la memoria de 16gb»** → lista RAM |
| 4 | X («No tengo ese dato») | X — **Entendí: «¿cuál conviene entre la memoria de 16gb y la memoria de 8gb?»** |
| 5 | X (ficha de Compragamer) | X — **Entendí: «¿cuánto sale la memoria ram corsair vengeance 16gb ddr5 5200mhz en compragamer?»** |

### C2 — «pc gamer con 800 lucas para fortnite» → «y si le sumo 100 lucas?» → «que fuente le pongo?» → «cuanto sale todo junto?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | C (no hay PC con placa de video por $800.000; ofrece una Ryzen 3400G a $471.731 ✓) | C |
| 2 | X (entiende «Con $100.000») | **C** (Entendí 900.000 ✓) |
| 3 | X (lista cables de alimentación) | **C** (guía de potencias y pide la placa: razonable) |
| 4 | X | X — **Entendí: «… con presupuesto de 1.200.000»**: inventó un presupuesto (era $900.000) |

### C3 — «ryzen 5 7600 precio» → «que mother le va?» → «y memoria?» → «cuanto sale todo junto?» → «y con un 9600x en vez del 7600?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | C | C |
| 2 | C (AM5, B650M-B $137.711 ✓) | C |
| 3 | X (repite la lista del procesador) | **C** (DDR5, 2×16 GB, Corsair $945.854 = el kit 2×16 más barato con stock ✓) |
| 4 | X («No tengo ese dato») | X — Entendí: «… y 16gb de memoria ddr5» (cambió los 32 GB recomendados por 16). La respuesta es la entrada del glosario DDR4/DDR5, no una suma |
| 5 | X | X — **Entendí: «… con un ryzen 9 9600x …»** (es Ryzen 5). Encima suma $1.444.465 **con el 7600**, no con el 9600X |

### C4 — «rx 9070 xt» → «que fuente necesita» → «y la 5070 ti?» → «cual rinde mas?» → «y en 12 cuotas cual queda mas barata?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | C | C |
| 2 | X («No tengo ese dato») | **C** (750 W ✓) |
| 3 | Inc (pone como más barata con stock una de $2.646.160; hay una a $2.425.000 en WIZ TECH) | **C** (lo interpreta como «fuente para la 5070 Ti», 750 W ✓; es una lectura válida porque venía hablando de fuentes) |
| 4 | X | Inc (el Entendí está bien, pero responde el genérico «Podés comparar hasta 4 productos…») |
| 5 | Inc (solo cuotas de la 5070 Ti) | X — **Entendí: «¿qué fuente de poder es la más barata en 12 cuotas para la rtx 5070 ti?»** → lista fuentes |

### C5 — «monitor 24 165hz» → «y de 27?» → «che y un mouse inalambrico barato?» → «volviendo al monitor, el mas barato de 27 donde esta?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | C ($231.747 en Max Tecno ✓) | C |
| 2 | X (perdió los 165 Hz y mete un **tóner Lexmark «27 COLOR (VENCIDO)» a $33.021**) | Inc (Entendí ✓, pero muestra solo 2 MSI de 240 Hz desde $323.100. Hay un PCBOX de 27" a 180 Hz por $212.545 en Max Tecno y un E-View de 27" a 165 Hz) |
| 3 | X (lista mouses **con cable** USB; los inalámbricos arrancan en $4.500) | X (lo mismo) |
| 4 | C ($148.499 en Gaming City) | C |

### C6 — «i5 12400f» → «le va ddr5?» → «y el 14400f?» → «cual de los dos me conviene para jugar?» → «y en noxie lo tienen?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | C | **Inc (regresión)**: en la lista del 12400F se cuela un «Core i3 14100 … RINDE +Q I5 12400» |
| 2 | X (repite precios, no contesta si acepta DDR5) | X (Entendí ✓, pero repite los precios: no dice que acepta DDR4 y DDR5) |
| 3 | Inc (el mínimo que muestra es $309.990; hay uno a $260.848 en SCP) | X — **Entendí: «le va ddr5 al i9 14400f»** (la lista sí muestra bien el 14400F desde $260.848) |
| 4 | Inc (pregunta qué juegos en vez de comparar) | **C** (14400F más rápido, 10 núcleos / 16 hilos, diferencia $30.760 ✓) |
| 5 | X (pregunta «¿para qué lo vas a usar?») | X — **Entendí: «¿tienen la memoria ddr5 y el procesador intel core i9 14400f en noxie?»** (la respuesta, que Noxie no tiene el 14400F, es correcta en los datos) |

### C7 — «notebook con rtx 4050» → «y con 4060?» → «hasta 1.5 palos» → «la mas barata de esas en cuotas?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | Inc (el mínimo que muestra es $2.235.223 con stock sin confirmar; omite la Alienware a $2.190.251 y la MSI a $2.204.990, las dos con stock) | Inc (lo mismo) |
| 2 | X (lista placas de video de escritorio sin stock) | X — **Entendí: «¿cuántos productos encontraste con rtx 4060?»** (perdió «notebook») |
| 3 | X | Inc (Entendí ✓; pregunta el uso. No avisa que no hay ninguna notebook con 4060 por debajo de 1,5 M: la más barata sale $2.611.400) |
| 4 | X (cuotas de placas de video) | Inc («¿De qué producto?») |

### C8 — «ssd 1tb» → «y de 2?» → «nvme o sata cual me conviene?» → «el mas barato de 2tb nvme» → «y en dinobyte?»
| msg | ANTES | AHORA |
|---|---|---|
| 1 | Inc (el mínimo que muestra es $209.990; hay un Verbatim de 1 TB a $187.265 en Acuario con stock) | Inc (lo mismo) |
| 2 | X («No tengo ese dato») | X (Entendí ✓, pero responde con la entrada del glosario SATA/NVMe) |
| 3 | C (glosario) | C |
| 4 | **C** ($484.450 en Compragamer ✓) | **X (regresión)**: la IA reescribe una pregunta autosuficiente como «¿qué es el más barato de los ssd nvme de 2tb?» y el texto reescrito cae en el glosario |
| 5 | X (ficha de Dinobyte) | Inc («No encontré eso en Dinobyte»: Dinobyte tiene 39 SSD de 2 TB listados, todos sin stock, y no lo aclara. Como alternativas da $515.000 y $529.990 y omite el de Compragamer a $484.450) |

---

## 4. Regresiones (todas)

1. **C6 msg 1 «i5 12400f»** (primer mensaje; no interviene la IA): la lista de AHORA mete un Core i3-14100 de XT-PC («RINDE +Q I5 12400») entre los 12400F. ANTES estaba limpia. El cambio en la búsqueda de AHORA (que ahora encuentra «12 productos» en vez de 8) trae resultados ajenos.
2. **C8 msg 4 «el mas barato de 2tb nvme»**: ANTES respondía bien ($484.450 en Compragamer). AHORA la IA reescribe una pregunta que no necesitaba reinterpretarse y, con el texto nuevo («¿qué es el más barato…?»), el «qué es» la manda al glosario. **La IA reescribe aunque el mensaje ya sea autosuficiente, y la reescritura puede activar otra regla.**

Siguieron mal, pero empeoraron en gravedad:
3. **C4 msg 5**: ANTES daba las cuotas de la 5070 Ti (respuesta incompleta). AHORA lista fuentes de alimentación, que no tienen nada que ver con la pregunta.
4. **C6 msg 3**: la lista de AHORA es mejor (encuentra el 14400F a $260.848, que ANTES no veía), pero el «Entendí» dice «i9 14400f» y le agrega DDR5. El usuario ve una reinterpretación absurda.

---

## 5. Reinterpretaciones equivocadas de la IA (10 de 29)

| Conversación / msg | Mensaje original | «Entendí» | Error |
|---|---|---|---|
| C1/3 | y la de 16gb? | «cuánto sale la memoria de 16gb» | Se refería a la 5060 Ti de 16 GB, no a memoria |
| C1/4 | cual conviene de las dos? | «¿cuál conviene entre la memoria de 16gb y la memoria de 8gb?» | Arrastra el error anterior; eran la 5060 Ti de 8 GB y la de 16 GB |
| C1/5 | y en compragamer? | «¿cuánto sale la memoria ram corsair vengeance 16gb ddr5 5200mhz en compragamer?» | Inventa un producto concreto que el usuario nunca nombró |
| C2/4 | cuanto sale todo junto? | «… para jugar fortnite con presupuesto de 1.200.000» | Inventa un presupuesto (era $900.000) |
| C3/4 | cuanto sale todo junto? | «… el ryzen 5 7600, una placa am5 y 16gb de memoria ddr5» | Cambia los 32 GB de la respuesta anterior por 16 GB (error menor) |
| C3/5 | y con un 9600x en vez del 7600? | «… con un ryzen 9 9600x …» | Inventa «Ryzen 9»; además el sistema siguió usando el 7600 |
| C4/5 | y en 12 cuotas cual queda mas barata? | «¿qué fuente de poder es la más barata en 12 cuotas para la rtx 5070 ti?» | Se refería a cuál de las dos placas (9070 XT o 5070 Ti) |
| C6/3 | y el 14400f? | «le va ddr5 al i9 14400f» | Inventa «i9». (Arrastrar la pregunta de DDR5 es defendible) |
| C6/5 | y en noxie lo tienen? | «¿tienen la memoria ddr5 y el procesador intel core i9 14400f en noxie?» | Agrega «memoria DDR5» y otra vez «i9» |
| C7/2 | y con 4060? | «¿cuántos productos encontraste con rtx 4060?» | Pierde «notebook» y cambia la intención (precio → conteo) |

Patrones: (a) **confunde «16gb» con memoria RAM** cuando el contexto es una placa de video; (b) **inventa datos**: «Ryzen 9», «i9», «1.200.000», un modelo Corsair concreto; (c) **pierde la categoría** («notebook»); (d) **reescribe mensajes que ya eran autosuficientes** (C8/4 y la suelta #34), cosa que en el mejor caso no aporta y en el peor rompe la respuesta. Además, en 5 casos el «Entendí» era correcto, pero la regla que vino después respondió mal (C4/4, C6/2, C8/2, C7/3 y C3/4): el cuello de botella no es solo la IA.

---

## 6. Las 5 fallas más importantes que siguen

1. **Seguimientos en conversación: 34 % de aciertos en AHORA (14 % en ANTES).** Ninguna de las 8 conversaciones sale bien entera. El intérprete arregla el «y si le sumo 100 lucas» o el «y memoria?», pero se equivoca en 1 de cada 3 reinterpretaciones e inventa modelos o números. Ese error se arrastra por toda la conversación: en C1, por ejemplo, desde el mensaje 3 todo es sobre RAM.
2. **El modo lista («Encontré N productos que coinciden…») omite las ofertas más baratas con stock.** Pasó en RAM DDR4 16 GB (desde $237.355 cuando hay a $199.080), SSD de 1 TB ($209.990 contra $187.265), notebooks con 4050 ($2.235.223 contra $2.190.251), monitores de 27" de alta frecuencia, la 5070 Ti en ANTES y el 14400F en ANTES. Además ignora atributos (mouse «inalámbrico» → muestra con cable), mezcla SODIMM con memoria de escritorio y llegó a colar un tóner vencido. El usuario cree ver «lo más barato» y no lo es.
3. **«Producto en tienda» y «tienda más barata» siguen flojos.** «que tiene mexx de placas de video» → ficha de la tienda. «cual es la tienda mas barata para comprar un ryzen 5 5600» → «No tengo ese dato», y era la consulta más básica del sitio (Hyper Gaming, $244.200). En Dinobyte responde «No encontré» cuando el producto está listado sin stock. AHORA mejoró el caso «modelo en tienda» (#31, #33), pero no el de «categoría en tienda» ni el de «tienda más barata».
4. **Comparaciones de placas de video con el % de 4K invertido.** En «4060 vs 3060 12GB» y en «B580 vs 5060» dice que la ganadora en 1080p también gana en 4K por 22–27 %, cuando según hardware.json en 4K gana la otra. Es un dato técnico falso que se presenta como de Tom's Hardware, y está igual en las dos versiones. Además la comparación no siempre toma el precio mínimo (B580 a $731.654 contra $649.990), y el seguimiento «cual rinde mas?» cae en el texto genérico.
5. **Sumas y cuotas en contexto.** «cuanto sale todo junto?» nunca salió bien: ANTES dice que no tiene el dato; AHORA responde el glosario DDR o suma con el procesador equivocado. «X en 12 cuotas» no busca la opción más barata en esa cantidad de cuotas (para la 5060 omite Quantum, 12 × $108.665) y mezcla planes de 6 y 18. Relacionado: el glosario se dispara en preguntas de precio («y de 2?», «el más barato de 2tb nvme» reescrito).

Otras observaciones: no corrige la premisa falsa de «la 4090 tiene 32 GB y la 5090 24». «notebook para la facu hasta 800k» da una sola opción cuando hay unas 18. Cada seguimiento de AHORA tarda de 10 a 15 s en CPU (C1 tardó 58 s en total).

---

## 7. Veredicto

AHORA es mejor que ANTES: 61 % contra 49 % de aciertos en total, con 11 mejoras y 2 regresiones. Pero la ganancia es moderada y tiene dos orígenes distintos:
- En las **sueltas** (+4) la mejora viene de reglas nuevas, no de la IA.
- En las **conversaciones** (+5 aciertos, de 10 a 15 sobre 37) la IA ayuda en referencias simples («sumo 100 lucas», «y memoria?», «que fuente necesita»), pero el 34 % de reinterpretaciones equivocadas, con modelos y números inventados en el «Entendí», es un riesgo de confianza visible para el usuario. Además, reescribir mensajes autosuficientes ya rompió al menos una respuesta que antes estaba bien.

Recomendación: no reescribir cuando el mensaje ya nombra producto y categoría; prohibir que el «Entendí» agregue modelos, números o atributos que no estén en la conversación (validarlo contra el historial); y arreglar el modo lista para que siempre incluya el mínimo real con stock.
