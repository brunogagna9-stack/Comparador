# Prueba ciega del asistente de KyraNoHard, etapa 11, ronda 3

Evaluador independiente. Preguntas nuevas, inventadas para esta ronda (no salen de los bancos de prueba ni del código, que no leí).
Fecha: 6 dic 2026. Datos: snapshot del 6 dic 2026, 5:44 (los mismos para las dos versiones).

- **ANTES** = `ask_despues.js` (versión publicada, solo reglas).
- **AHORA** = `ask_ahora.mjs` (reglas + intérprete con IA que reescribe los seguimientos).

Cada respuesta se verificó a mano contra `products.json` (ofertas, `price_cash`/`price_list`, tienda y stock) y `hardware.json` (fichas, rendimiento, fuente recomendada y requisitos de juegos).

Las salidas crudas están en `/tmp/jueces/ronda3-crudo/`.

## Criterio de calificación

- **C, correcta**: responde lo pedido y los datos coinciden con los archivos. Pedir una aclaración razonable también cuenta (por ejemplo, qué juegos para armar una PC).
- **I, incompleta**: responde en parte, u omite la opción que respondía de verdad (por ejemplo, la más barata con stock o un tope de cuotas mayor).
- **X, incorrecta**: no responde lo pedido, responde otra cosa, ignora un atributo explícito, se niega con un «no tengo ese dato» cuando el dato existe, o da números equivocados.
- **Inventada**: un dato o precio que no está en los archivos. **No encontré ninguna en esta ronda.** Todos los precios mostrados existen; los de WIZ TECH salen de `price_list`, porque esa tienda no publica precio de contado.

Si el «Entendí» de AHORA estaba mal, la respuesta cuenta como error de AHORA.

Aviso: los scripts se llaman ANTES y AHORA, así que la prueba no fue ciega en sentido estricto. Para compensar, califiqué con el mismo criterio mensaje por mensaje y verifiqué cada número.

---

## 1. Resultados generales

| Grupo | n | ANTES correctas | AHORA correctas |
|---|---|---|---|
| Preguntas sueltas | 40 | 23 (57,5 %) | 30 (75,0 %) |
| Conversaciones: primer mensaje | 10 | 6 (60 %) | 8 (80 %) |
| Conversaciones: seguimientos | 36 | 7 (19,4 %) | 17 (47,2 %) |
| Conversaciones: total | 46 | 13 (28,3 %) | 25 (54,3 %) |
| **Total** | **86** | **36 (41,9 %)** | **55 (64,0 %)** |

Distribución completa:

| | C | I | X | Inventada |
|---|---|---|---|---|
| ANTES | 36 | 8 | 42 | 0 |
| AHORA | 55 | 7 | 24 | 0 |

**Cambios entre versiones: 23 respuestas mejoraron y 2 empeoraron.** Las otras 61 quedaron igual: 33 correctas en las dos y 28 mal en las dos.

- Sueltas: 7 mejoraron y ninguna empeoró.
- Conversaciones: 16 mejoraron y 2 empeoraron.

### 1.1 Preguntas sueltas por tipo

| Tipo | Preguntas | ANTES | AHORA |
|---|---|---|---|
| Precio de modelo concreto | 1, 2, 3, 37 | 2/4 | 4/4 |
| Categoría con atributos | 4–9, 34–36 | 3/9 | 3/9 |
| Comparaciones | 10, 11 | 2/2 | 2/2 |
| Compatibilidad | 12, 13, 38 | 3/3 | 3/3 |
| Datos técnicos | 14–17 | 3/4 | 4/4 |
| Recomendación con presupuesto o juego | 18, 19, 33, 39 | 2/4 | 2/4 |
| Cuotas | 20, 21 | 0/2 | 0/2 |
| Tiendas (producto o categoría en una tienda) | 22, 23, 24, 40 | 0/4 | 4/4 |
| Glosario | 25, 26, 27 | 3/3 | 3/3 |
| Trampas (inexistente, premisa falsa, fuera de alcance) | 28–32 | 5/5 | 5/5 |
| **Total** | 40 | **23/40** | **30/40** |

La mejora en sueltas viene de **las consultas por tienda** (4 de 4; ANTES devolvía la ficha de reputación de la tienda en vez del producto), del bus de la RTX 5060, del G203 y de la RX 9070 XT. **Las preguntas de categoría con atributos no mejoraron nada (3 de 9 en las dos).**

### 1.2 Detalle de las sueltas

| # | Pregunta | ANTES | AHORA | Nota de verificación |
|---|---|---|---|---|
| 1 | cuanto esta el ryzen 5 7600 ? | C | C | $360.900 en Compragamer ✔ |
| 2 | precio del i5 12400f | C | C | $230.088 en Noxie ✔ |
| 3 | rx 9070xt cuanto sale la mas barata | I | C | ANTES omite la Reaper de Compragamer ($1.669.900, la más barata con stock confirmado); solo muestra la de Compufan, con stock sin confirmar |
| 4 | ssd nvme 1tb el mas barato q haya | C | C | $230.000 en Noxie ✔ |
| 5 | memoria ram ddr5 32gb (2x16) mas barata | X | X | Las dos dicen $986.300 (Netac en MyM). Hay más baratas: Corsair 2x16 a $945.854 en Acuario y Netac 16GBx2 a $952.798 en Hardloots |
| 6 | fuente 650w 80 plus bronze barata | X | X | Ignoran «80 Plus Bronze»: encabezan LNZ genéricas. La Raptor Volt Bronze aparece recién quinta |
| 7 | monitor 27 pulgadas 165hz mas economico | C | C | $398.000 en Max Tecno ✔ |
| 8 | mother b650 mas barata con wifi | X | X | Ignoran «wifi»: la MSI B650M-B no tiene. La más barata con wifi es la MSI B650M Gaming WIFI, $211.269 en MEXX |
| 9 | auris inalambricos gamer baratos hasta 50 lucas | X | X | «No tengo ese dato», pero hay decenas de auriculares inalámbricos con stock por menos de $50.000 |
| 10 | 5060 ti 16gb o rx 9060 xt 16gb | C | C | Porcentajes 7/9/14 ✔ con `hardware.json` |
| 11 | 7800x3d vs 14700k pa jugar | C | C | ~12 % ✔ (85,6 contra 76,4) |
| 12 | ryzen 5 5600 en mother b650? | C | C | AM4 contra AM5 ✔ |
| 13 | ram ddr4 con ryzen 7 9700x | C | C | ✔ |
| 14 | fuente pa una rtx 5070 ti | C | C | 750 W ✔ |
| 15 | nucleos del i5 14600k | C | C | 14 núcleos y 20 hilos ✔ |
| 16 | vram rx 7800 xt | C | C | 16 GB y 256 bits ✔ |
| 17 | bus de memoria rtx 5060 | X | C | ANTES: «No tengo ese dato». AHORA: 128 bits y 448 GB/s ✔ |
| 18 | armame una pc gamer con 1 palo y medio | C | C | Pregunta qué juegos (aclaración razonable) |
| 19 | tengo 600 lucas q placa de video me compro | I | I | Las dos omiten la Intel Arc B570 ($559.990 en Compragamer, con stock, rendimiento 63,5), que rinde más que la RTX 2060 (50,5) que encabeza la lista |
| 20 | en cuantas cuotas puedo pagar una rtx 5070 | I | I | Solo muestran ofertas en 6 cuotas; hay 12 cuotas (Quantum, Slot One) y 18 (Nickhard Aero, con stock) |
| 21 | la rtx 4060 tiene cuotas sin interes? | X | X | «¿De qué producto?»: no reconoce el modelo. La respuesta correcta era que ninguna oferta de 4060 publica cuotas |
| 22 | 9800x3d en compragamer | X | C | ANTES: ficha de la tienda. AHORA: $1.006.300 ✔ y más barato en Noxie a $827.223 ✔ |
| 23 | placas de video en mexx | X | C | AHORA: 21 ofertas, desde $258.269 ✔ |
| 24 | teclados mecanicos en dinobyte | X | C | AHORA: desde $39.000 ✔ |
| 25 | que es el tdp | C | C | |
| 26 | q significa cl | C | C | |
| 27 | q es un x3d | C | C | |
| 28 | rtx 5090 ti | C | C | Dice que no existe y sugiere la 5090 |
| 29 | ryzen 9 9990x | C | C | |
| 30 | 4090 con 32gb? | C | C | Corrige: tiene 24 GB |
| 31 | como hago un asado | C | C | Fuera de alcance |
| 32 | cuanto sale la ps5 | C | C | Fuera de alcance |
| 33 | procesador para rx 9070 sin cuello de botella | C | C | RX 9070 desde $1.380.550 ✔ |
| 34 | notebook gamer con rtx 4060 la mas barata | X | X | Las dos dicen que la única es la MSI de $3.377.994 con stock sin confirmar. Se les escapa la Lenovo LOQ «RTX4060» a $2.611.400 en Compragamer, con stock |
| 35 | watercooling 240mm el mas barato | C | C | $50.999 en Noxie ✔ |
| 36 | gabinete con vidrio templado y 4 coolers barato | X | X | Ignoran «4 coolers» y listan gabinetes «S/ Cooler». Hay modelos con 4 fans desde $48.898 |
| 37 | mouse logitech g203 precio | X | C | ANTES: la más barata a $32.334 (encuentra 8 productos). Real: $29.300 en Compragamer, que AHORA sí da |
| 38 | i7 14700k en b760 ddr4 | C | C | |
| 39 | rx 580 8gb pa cyberpunk? | X | X | Las dos piden presupuesto. `hardware.json` dice que la RX 580 8GB es justo el requisito mínimo de Cyberpunk |
| 40 | 3060 12gb en nickhard | X | C | AHORA: $1.112.735 y $1.123.135 ✔, y más barato en Gezatek a $919.990 ✔ |

### 1.3 Conversaciones

| Conv. | Mensajes | ANTES | AHORA | Cambio |
|---|---|---|---|---|
| C1. RTX 5070 → Ti → cuál conviene → fuente → Compragamer | 5 | C X X X X | C C X C C | +3 |
| C2. SSD 1TB → 2TB → SATA → tienda del más barato | 4 | C X X X | C C X X | +1 |
| C3. PC con $1M → 1,5M → total → fuente → cambiar placa | 5 | I X X X I | I X C I I | +2 |
| C4. Ryzen 5 7600 → mother → RAM → total | 4 | C C X X | C C C C | +2 |
| C5. Monitor 24" 144 Hz → 27" → HyperX → vuelta al monitor de 165 Hz | 4 | C X I X | C X I C | +1 |
| C6. 9060 XT o 5060 Ti → más barata → MEXX → cuotas | 4 | X C X C | X C C X | +1 −1 |
| C7. 12400F → DDR5 → 13400F → núcleos → cuál conviene | 5 | C X C X X | C C C X X | +1 |
| C8. DDR4 16GB → 32 → 3200 MHz → qué es CL → recomendación | 5 | I X X C C | C C C X C | +3 −1 |
| C9. RTX 4060 → Cyberpunk → Wukong → con la 3060 → precio | 5 | C X X X C | C X X X C | 0 |
| C10. Fuente 750 W Gold → modular → Nickhard → 5070 Ti → 5080 | 5 | I X X X X | C X X X I | +2 |
| **Total** | 46 | **13 C, 5 I, 28 X** | **25 C, 5 I, 16 X** | **+16 −2** |

Lo que mejoró de verdad en las conversaciones:

- **Cambios de variante o capacidad:** «y la ti?», «y de 2tb?», «y 32?», «en 3200mhz».
  - ANTES respondía cualquier cosa: una RTX 5070 sin Ti más ofertas sin stock, monitores de 32" y un servidor Proliant de $11 millones para «y 32?», cables SATA, un tóner Lexmark para «y de 27?».
- **Tienda puntual dentro de la conversación:** Compragamer en C1 y MEXX en C6.
- **Total de piezas en C4:** $360.900 + $137.711 + $945.854 = $1.444.465 ✔.
- **Primeros mensajes más precisos en AHORA:**
  - C8 encuentra la DDR4 de 16 GB a $185.000, que ANTES no veía.
  - C10 encuentra la fuente de 750 W Gold a $99.899, contra $121.889 en ANTES.

---

## 2. Regresiones (2)

### R1. C6, mensaje 4: «y en cuotas?» (la conversación venía hablando de la RX 9060 XT 16GB en MEXX)

- Conversación: «la 9060 xt 16gb o la 5060 ti 16gb?» → «y cual es mas barata» (lista RX 9060 XT) → «la de amd en mexx cuanto esta» → **«y en cuotas?»**
- **ANTES (correcta):** muestra las dos RX 9060 XT 16GB más baratas (ASRock Challenger y XFX Swift) y dice que ninguna tienda informa cuotas para ellas. Es cierto: en todo el archivo, las únicas 9060 XT 16GB con cuotas son de Nickhard y figuran sin stock.
- **AHORA (incorrecta):** `[Entendí: «cuánto sale la rtx 5060 ti de 16gb en cuotas»]`. Cambió el producto: los últimos dos mensajes eran sobre «la de amd». Muestra cuotas de una RTX 5060 Ti en Quantum, ShopGamer y Armytech.
- Gravedad alta: el usuario recibe con total confianza información de cuotas de **otro producto**.

### R2. C8, mensaje 4: «q es cl?»

- Conversación: «ram ddr4 16gb» → «y 32?» → «en 3200mhz» → **«q es cl?»**
- **ANTES (correcta):** explica la latencia CL.
- **AHORA (incorrecta):** `[Entendí: «¿qué es lo más barato en ram ddr4 de 32gb de 3200mhz?»]`. Tiró la pregunta de glosario y la cambió por una de precio. Encima, la respuesta final fue la entrada de glosario «DDR4 y DDR5», que no es ni lo que preguntó el usuario ni lo que «entendió» el intérprete.
- Gravedad media. Es grave conceptualmente: el intérprete pisa una pregunta autocontenida que no necesitaba reescritura. La misma pregunta suelta («q significa cl en las memorias ram») sale bien en las dos versiones.

---

## 3. Reinterpretaciones equivocadas de AHORA

En los 46 mensajes de conversación aparecieron 22 «Entendí»:

- **5 claramente equivocados (23 %);**
- 2 parcialmente equivocados;
- 15 correctos.

| Conv. y mensaje | Mensaje del usuario | «Entendí» | Qué estaba mal |
|---|---|---|---|
| C2 m3 | «y sata?» (venía de SSD NVMe de 1 y 2 TB) | «cuánto sale un disco sata de 2tb» | Perdió «SSD» y listó discos rígidos (Seagate Barracuda a $302.810, etc.). Lo pedido era SSD SATA de 2 TB; el más barato es el Crucial BX500 a $383.229 en Acuario |
| C5 m2 | «y de 27?» (venía de «monitor 24 144hz barato») | «cuánto sale el monitor de 27 pulgadas» | Perdió «144 Hz». El primero de la lista es un monitor de oficina de 60 Hz |
| C6 m4 | «y en cuotas?» (venía de «la de amd en mexx») | «cuánto sale la rtx 5060 ti de 16gb en cuotas» | Cambió de producto (es la regresión R1) |
| C8 m4 | «q es cl?» | «¿qué es lo más barato en ram ddr4 de 32gb de 3200mhz?» | Cambió una pregunta de glosario por una de precio (es la regresión R2) |
| C9 m4 | «y con la 3060?» (venía de «corre el cyberpunk?» y «y el wukong?») | «cuánto sale una rtx 3060» | El usuario preguntaba si los juegos corren con la 3060, no el precio. ANTES también falló, así que no es regresión |
| C9 m3 (parcial) | «y el wukong?» | «corre el wukong» | Perdió la placa de la que se hablaba (RTX 4060). La respuesta terminó siendo la lista de precios de la 4060 |
| C10 m5 (parcial) | «y para la 5080?» (venía de «me alcanza [la de 750 W] para una 5070 ti?») | «cuánto sale una fuente para una rtx 5080» | Se desvió de «¿me alcanza la de 750 W?» a «qué fuente comprar». Igual sirve en parte, porque dice que NVIDIA pide 850 W |

Además, el intérprete **no se activó** en varios seguimientos donde hacía falta:

- **C7 m4 «cuantos nucleos tiene»:** era el 13400F, que tiene 10 núcleos y 16 hilos. AHORA listó procesadores Athlon 3000G.
- **C10 m4 «me alcanza para una 5070 ti?»:** listó precios de la 5070 Ti en vez de responder que sí (NVIDIA pide 750 W).
- **C2 m4 «el mas barato de esos en q tienda esta y tiene stock?»:** respondió «No tengo ese dato».
- **C3 m2 «y si estiro a 1.5?»:** respondió «No tengo ese dato».

En otros casos el «Entendí» fue correcto pero la respuesta no usó la reescritura:

- **C10 m2 y m3:** con «cuánto sale una fuente de 750w 80 plus gold modular» y su variante «en nickhard», respondió la guía genérica de fuentes en vez de listar modelos. Existen la Teros TE-7175 a $108.000 en Liontech y a $109.206 en Nickhard.

---

## 4. Las 5 fallas más importantes que siguen (en las dos versiones)

1. **Se ignoran los atributos explícitos en búsquedas por categoría.** Pasó con «con wifi», «80 Plus Bronze», «4 coolers», «2x16» (encuentra uno pero no el más barato) y «inalámbricos» (dice «No tengo ese dato»). También con «RTX 4060» en notebooks, donde no encuentra «RTX4060» escrito sin espacio. Fallan 6 de las 9 sueltas de este tipo, igual en ANTES y en AHORA. Es la falla más frecuente y la más dañina: la respuesta parece segura («Lo más barato en…») pero es otra cosa.
2. **No se usan los requisitos de juegos de `hardware.json`.**
   - «la rx 580 sirve pa jugar al cyberpunk?», «corre el cyberpunk?», «y el wukong?» y «y con la 3060?» fallan en las dos versiones.
   - La respuesta es pedir presupuesto, decir «No tengo ese dato» o mostrar una lista de precios, aunque el dato existe: la RX 580 8GB es el requisito mínimo de Cyberpunk y la RTX 2060 SUPER el recomendado.
3. **Los seguimientos que piden razonar, y no un precio, siguen fallando.**
   - «cual de los dos me conviene» (12400F contra 13400F), «me alcanza para una 5070 ti?», «el mas barato de esos en q tienda esta», «y si estiro a 1.5?», «cambiale la placa por una rx 9060 xt».
   - El intérprete ayuda poco acá: o no se activa, o reescribe hacia una búsqueda de precio.
   - Sigue además el armado de C3: con $1M para Fortnite y Valorant dice que no encontró equipo y que lo más barato sale $2.169.283, pero en la misma respuesta recomienda una PC armada de $471.731.
4. **Error en los porcentajes de las comparaciones según el orden de los productos.** Cuando se nombra primero el producto más lento, el comparador calcula cuánto *menos* rinde el lento y lo presenta como cuánto *más* rinde el rápido. Así subestima la diferencia:
   - **C1, RTX 5070 contra 5070 Ti:** dice 15/17/21 %, pero según `hardware.json` es 17/21/26 %.
   - **C6, 9060 XT contra 5060 Ti:** dice 7/8/12 %. Con el orden inverso, en la suelta n.º 10, da 7/9/14 %, que es lo correcto.
   - Afecta a las dos versiones.
5. **Cuotas incompletas, y el intérprete no es confiable para arrastrar el producto correcto.**
   - «en cuantas cuotas puedo pagar una rtx 5070» solo muestra ofertas en 6 cuotas, cuando hay 12 y 18 sin interés.
   - «la rtx 4060 tiene cuotas sin interes en algun lado?» ni siquiera reconoce el modelo.
   - En conversación, AHORA reescribió cuotas sobre el producto equivocado (R1).
   - En general, 5 de 22 reescrituras (23 %) estaban mal. Ninguna inventa datos, pero varias pierden un atributo (SSD, 144 Hz) o cambian el referente.

Otras fallas menores que siguen:

- «tengo 600 lucas q placa de video me compro» no considera la Arc B570, la más rápida con stock en ese presupuesto.
- Precios de «HyperX Cloud»: las dos empiezan en $100.850, pero hay Cloud Mini Wireless con stock a $84.435 en Nickhard y a $90.300 en Dinobyte.

---

## 5. Conclusión

AHORA es claramente mejor que ANTES: **64 % contra 42 % de correctas en total, con 23 mejoras y 2 regresiones.** La diferencia más grande está en los seguimientos de conversación (47 % contra 19 %) y en las consultas por tienda (4 de 4 contra 0 de 4).

Igual sería un error inflarlo:

- AHORA sigue fallando **más de la mitad de los seguimientos** (19 de 36 no son correctos).
- Las sueltas de categoría con atributos no mejoraron nada.
- Las dos regresiones vienen del intérprete, que reescribe mensajes que no necesitaban reescritura («q es cl?») o arrastra el producto equivocado.

Antes de publicar, conviene:

- impedir que el intérprete reescriba preguntas autocontenidas de glosario;
- obligarlo a conservar los atributos (SSD, Hz) y el último producto nombrado.
