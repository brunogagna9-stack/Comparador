# Prueba ciega del asistente de KyraNoHard

**Fecha:** 6 dic 2026 · **Datos:** /tmp/vv/data (actualizados el 5 dic 2026, 20:52 UTC) · **Método:** 115 preguntas nuevas (96 sueltas y 19 en 3 conversaciones), hechas con `node /tmp/blind/ask.js`, sin mirar el código del asistente ni los bancos de prueba.

**Cómo verifiqué:** los precios y el stock los crucé con `products.json`. Saqué las tiendas ocultas según `meta.json` (Venex, Fullh4rd, Try, The Gamer Shop, Katech y HardCore) y las ofertas con `stock:false`. Cuando no había `price_cash`, usé `price_list`. Los «outlet» y «usado» no los conté como nuevos. Los datos técnicos los saqué de `hardware.json` y de las especificaciones de los fabricantes.

**Veredictos:** C = correcta · INC = incompleta (no está mal, pero no contesta del todo o tapa el dato bueno) · I = incorrecta (dato falso, producto equivocado o pregunta mal entendida) · INV = inventada (no hubo ninguna).

## Resultados

| Grupo | Preguntas | C | INC | I | % correctas |
|---|---|---|---|---|---|
| Precio más barato de un modelo | 27 | 15 | 6 | 6 | **55,6 %** |
| Comparaciones X o Y | 12 | 10 | 0 | 2 | **83,3 %** |
| Compatibilidad | 11 | 6 | 2 | 3 | **54,5 %** |
| Datos técnicos | 10 | 6 | 1 | 3 | **60,0 %** |
| Recomendaciones con presupuesto | 8 | 4 | 2 | 2 | **50,0 %** |
| Cuotas, tiendas y confianza | 9 | 4 | 2 | 3 | **44,4 %** |
| Glosario | 9 | 5 | 1 | 3 | **55,6 %** |
| Fuera de tema y trampas | 10 | 6 | 1 | 3 | **60,0 %** |
| Conversaciones largas (3 conversaciones, 19 mensajes) | 19 | 3 | 3 | 13 | **15,8 %** |
| **Total** | **115** | **59** | **18** | **38** | **51,3 %** |

- Sin contar las conversaciones, hay 56 correctas de 96 preguntas sueltas: **58,3 %**.
- Si se suman correctas e incompletas («no está mal»), da 67,0 % en total.
- No hubo respuestas inventadas del todo: cuando no sabe, en general lo dice. El problema principal es que **muestra productos equivocados o que no tienen nada que ver**.

## Por qué falla (patrones)

1. **En las conversaciones no recuerda el contexto.** Casi cualquier pregunta de seguimiento («esa placa», «ese micro», «de esas dos», «y en cuotas?», «y qué fuente le pongo») se pierde. En la conversación 1 repite la misma pregunta sin fin («¿qué juegos?», «¿para qué lo vas a usar?») aunque el usuario ya dijo «warzone».
2. **Si la pregunta no dice «más barato», el asistente cae en un listado de 3 grupos de productos** sin ordenar. A menudo encabeza con ofertas **sin stock** de Dinobyte y no muestra la más barata (RTX 5060 Ti, B550M, Ryzen 5 5600, RM850E, RX 7600 XT).
3. **Las preguntas técnicas o de glosario que nombran un producto o una palabra que aparece en los títulos terminan en ese listado de precios**: VRAM, caché, GDDR7, XMP, caché L3, pasta térmica, cooler AM4 en AM5.
4. **Filtra mal la categoría**: «gabinete con vidrio» devuelve ventiladores y «cooler tipo torre» devuelve pads térmicos.
5. **No corrige las premisas falsas**: GTX 1650 Super de 8 GB, i9 15900K, «la 5060 tiene 8 o 16».
6. **La ficha de tiendas está desactualizada**: dice que Gezatek no tiene datos, aunque tiene 430 productos en el catálogo y aparece en las respuestas, y cuenta como activas a Venex, Katech, HardCore y The Gamer Shop.

## Fallas ordenadas por importancia

| # | Pregunta exacta | Qué respondió | Qué debería haber respondido |
|---|---|---|---|
| 1 | Conversación: «cuanto sale el ryzen 5 7600» → **«y que mother le pongo barata»** | Placas LGA1200, LGA1155 y FM2 (H510, H61, H81, A88) | Una placa AM5: la más barata es la Biostar A620MS a $106.340 en Liontech Gaming. Después vienen la Biostar A620MS a $112.515 en Rocket Hard y la ASRock A620AM-HVS a $114.576 en Compragamer |
| 2 | La misma conversación: «esa placa acepta ddr4?» · «volvamos: que ram me recomendas para ese micro» · «la rtx 5060 tiene 8 o 16 gb?» | Habla de una GT 1030, repregunta el uso y contesta con la ficha de la **5060 Ti 16 GB** | «No, AM5 es solo DDR5» · DDR5 de 32 GB (2x16) a 6000 MHz CL30 (KLEVV Bolt V a $1.020.000 en Compragamer) · «La RTX 5060 tiene solo 8 GB; la de 16 GB es la 5060 Ti» |
| 3 | Conversación: «quiero armar una pc para jugar warzone» → «tengo 1.5 palos» → «y si le pongo una rx 9060 xt…» → «cuanto sale esa placa?» → «y que fuente le pongo» → «che, y compragamer es confiable?» | No reconoce Warzone, se olvida del uso, muestra placas de audio y cables de alimentación, y no contesta lo de Compragamer | Un armado con un tope de $1,5 M para un juego exigente. La RX 9060 XT 8 GB está a $839.990 en HF Tecnología y la de 16 GB a $1.200.000 en Compragamer, con una fuente de 450 W o más (dato de AMD). Compragamer: 4,4 en Google con 18.384 opiniones |
| 4 | «cuanto sale la rtx 5060 ti?» | La más barata que muestra es de $1.245.000 (ASUS en Liontech) | $870.000 en Logg (Palit 8 GB, stock sin confirmar) o $940.000 en Compragamer (Gigabyte Windforce OC 8 GB, con stock). Tendría que aclarar que hay versiones de 8 y 16 GB |
| 5 | «ryzen 5 5600 cuanto» | Confunde el modelo: muestra el 5600G (sin stock), el 5600T y el 5600XT | El Ryzen 5 5600 está a $244.200 en Hyper Gaming (OEM) o a $257.206 en Hardloots (en caja, con cooler) |
| 6 | «quiero armar una pc para jugar al valorant con 600 mil» | «No encontré un equipo… la opción más económica cuesta $2.099.283» | Valorant anda con gráficos integrados. Con $600.000 hay PCs armadas con Ryzen 5 3400G, 16 GB y SSD (Noxie Store a $586.688) o se puede partir del kit A620M-K + Ryzen 5 8600G a $438.720 en Compragamer |
| 7 | «la gtx 1650 super de 8gb cuanto sale» | Muestra una 1650 Super OUTLET a $309.992 y no dice nada de los 8 GB | Aclarar que la GTX 1650 Super viene **solo con 4 GB** y que nueva no hay. La única oferta es un outlet de Quantum Hardstore |
| 8 | «cuanta vram tiene la rtx 5060 ti» | Una lista de precios, sin el dato | «8 GB o 16 GB GDDR7 (bus de 128 bits), según la versión» |
| 9 | «la rx 9070 xt tiene gddr7?» | Una lista de precios con varias ofertas sin stock | «No: tiene 16 GB **GDDR6** (bus de 256 bits)» |
| 10 | «el ryzen 7 5700x3d va con ddr5?» | Muestra una notebook Lenovo LOQ y dice «no tengo un dato confiable» | «No: es AM4 y solo usa DDR4» |
| 11 | «cuantas tiendas comparan?» | Cuenta como activas a Venex, Katech, HardCore y The Gamer Shop, y dice que Gezatek no tiene datos | Las tiendas con datos según meta.json (31 con catálogo), sin las ocultas. Gezatek tiene 430 productos en el catálogo |
| 12 | «cuanto esta una b550m» | Encabeza con dos Biostar sin stock en Dinobyte y después una Gigabyte a $145.000 | MSI B550M-A PRO a $122.749 en MEXX y ASRock B550M-HDV a $124.613 en Compragamer, las dos con stock |
| 13 | «el 5600g alcanza para jugar fortnite sin placa?» (escrito «un 5600g alcanza…») | Pide el presupuesto | «Sí, en 1080p o 720p en bajo, a unos 60 FPS, con RAM en doble canal (2x8 GB 3200)» |
| 14 | «rtx 5060 o rx 9060 xt?» | Una lista de RX 9060 XT sin stock en Dinobyte, sin comparar | Una comparación: la RX 9060 XT 8 GB rinde un 5 % más en 1080p según la tabla de Tom's Hardware que usa el sitio. Cuestan $839.990 (HF Tecnología) y $865.000 (WIZ TECH) |
| 15 | «fuente corsair rm850e» | Lo más barato que muestra es $208.550 en MyM | $189.389 en Liontech Gaming, con stock |
| 16 | «puedo usar mi cooler de am4 en am5?» | Una lista de coolers | «En general sí: AM5 mantiene los anclajes de AM4 para la mayoría de los coolers que usan la placa trasera original. Revisá la lista del fabricante» |
| 17 | «gabinete mas barato con vidrio» | Ventiladores y una controladora | Sentey H10 con vidrio templado a $35.990 en HF Tecnología |
| 18 | «q fuente le pongo a una 5060 y un r5 7600» | PCs armadas | NVIDIA recomienda 550 W. Una de 550 a 650 W con 80 Plus, por ejemplo una Raptor Volt 650 W Bronze desde $62.902 en SCP Hardstore |
| 19 | «intel core i9 15900k» | i9 11900KF y 13900 | Avisar que el i9 15900K no existe y sugerir el 14900K o el Core Ultra 9 285K |
| 20 | «donde puedo comprar la rtx 5060 en 12 cuotas sin interes» | Una notebook y una PC armada | Por ejemplo, la MSI 5060 Shadow 2X OC en Quantum Hardstore, 12 cuotas de $115.091 (total $1.381.097, contra $1.035.823 de contado), y opciones en Slot One |
| 21 | «cooler tipo torre barato para am5» | Pads térmicos y el cooler original de AMD | ID-Cooling SE-214-XT a $38.135 en Megasoft (o el que corresponda dentro de los coolers de torre) |
| 22 | «que es xmp» · «que es la memoria cache l3» · «para que sirve la pasta termica» | Listas de productos | La definición del glosario |
| 23 | «por que no aparece venex» | La ficha de reputación de Venex | «Venex no responde a la lectura (error 403) desde el 18 de noviembre: está oculta porque sus precios tienen más de 17 días» |
| 24 | «cual es el mejor celular samsung» | Una funda de Galaxy A3 2016 | Decir que el sitio compara hardware de PC y no celulares |

Fallas menores (incompletas): «fuente 650w 80 plus bronze precio», «i5 14600kf» y «monitor 27 2k 165hz» muestran la más barata, pero mezclada con ofertas sin stock y sin ordenar. «q onda, cuanto sale la rx 7600xt» solo muestra ofertas sin stock y no dice que no hay ninguna nueva con stock. «mother b760 ddr4 mas barata» explica el tema DDR4/DDR5 pero no da el precio (MSI PRO B760M-E DDR4 a $143.739 en SCP Hardstore). «cuanto sale el ryzen 9 9990x3d» contesta «no tengo ese dato» sin aclarar que el modelo no existe. «que significa que una placa sea itx» y «el precio incluye iva?» contestan «no tengo ese dato». «puedo poner ddr4 en una placa am5» no dice un «no» claro.

## Tabla completa

| # | Pregunta | Grupo | Veredicto | Motivo breve |
|---|---|---|---|---|
| 1 | cuanto sale la rtx 5060 ti? | Precio | I | Muestra $1.245.000; la más barata está a $870.000 (Logg) o $940.000 (Compragamer, con stock) |
| 2 | precio ryzen 5 7600x | Precio | C | $359.999 en Logg, con la aclaración de stock sin confirmar |
| 3 | donde consigo mas barato el ryzen 7 9800x3d | Precio | C | $827.223 en Noxie Store |
| 4 | i5 12400f mas barato | Precio | C | $230.088 en Noxie Store |
| 5 | cuanto esta una b550m | Precio | I | Encabeza con ofertas sin stock; la más barata es la MSI B550M-A PRO a $122.749 en MEXX |
| 6 | ssd nvme 1tb mas barato | Precio | C | Com Ez a $230.000 en Noxie Store |
| 7 | memoria ram ddr4 16gb 3200 la mas barata | Precio | C | Com Ez a $185.000 |
| 8 | monitor 24 pulgadas 144hz barato | Precio | C | XPG Rift a $148.221 |
| 9 | fuente 650w 80 plus bronze precio | Precio | INC | Muestra la más barata ($62.902 en SCP Hardstore) pero mezclada con ofertas sin stock y sin ordenar |
| 10 | cuanto sale el kingston nv3 1tb | Precio | C | $282.000 en WIZ TECH (las otras opciones que muestra no son las siguientes más baratas) |
| 11 | rx 9060 xt 16gb precio | Precio | C | $1.200.000 en Compragamer; no la confunde con la de 8 GB |
| 12 | notebook lenovo ideapad slim 3 cuanto sale | Precio | INC | Muestra 3 modelos al azar, el primero de $2,28 M; no hay rango ni el más barato |
| 13 | rtx 5070 mas barata | Precio | C | $1.630.999; no la confunde con la Ti |
| 14 | precio de la rtx 5070 ti | Precio | C | $2.294.999 en Noxie Store |
| 15 | ryzen 5 5600 cuanto | Precio | I | Muestra el 5600G, el 5600T y el 5600XT; el 5600 está a $244.200 |
| 16 | core i7 14700k precio | Precio | C | $786.600; no lo confunde con el KF |
| 17 | i5 14600kf | Precio | INC | La más barata ($475.350) queda en el tercer grupo, detrás de ofertas sin stock |
| 18 | ram ddr5 32gb 6000 cl30 barata | Precio | C | KLEVV a $1.020.000 |
| 19 | notebook gamer con rtx 4050 la mas barata | Precio | C | $2.190.251 |
| 20 | fuente corsair rm850e | Precio | I | No muestra la de $189.389 en Liontech Gaming |
| 21 | monitor 27 2k 165hz | Precio | INC | Encabeza con una LG sin stock a $999.470; la de $398.000 aparece pero sin destacar |
| 22 | gabinete mas barato con vidrio | Precio | I | Devuelve ventiladores |
| 23 | cooler tipo torre barato para am5 | Precio | I | Pads térmicos y cooler original |
| 24 | q onda, cuanto sale la rx 7600xt | Precio | INC | Solo ofertas sin stock y no aclara que no hay ninguna nueva con stock |
| 25 | precio rizen 7 5700x | Precio | C | $317.990 en GoldenTech; entiende el error de tipeo |
| 26 | nesesito un ssd de 2tb barato | Precio | C | Crucial BX500 a $383.229 |
| 27 | mother b760 ddr4 mas barata | Precio | INC | Explica lo de DDR4 pero no da precio ($143.739 en SCP Hardstore) |
| 28 | rtx 5060 o rx 9060 xt? | Comparación | I | No compara: muestra una lista sin stock |
| 29 | que conviene mas, ryzen 7 7800x3d o i7 14700k para jugar | Comparación | C | Precios, rendimiento (+12 %) y sockets correctos |
| 30 | 5070 vs 9070 | Comparación | C | Correcta; no la confunde con la GRE ni con la XT |
| 31 | ryzen 5 5600 vs i5 12400f | Comparación | C | Coincide con los datos del sitio |
| 32 | rtx 3060 12gb o rtx 4060 8gb | Comparación | C | Correcta; la 4060 nueva no tiene stock (solo hay outlet) |
| 33 | ddr4 o ddr5 para una pc nueva | Comparación | C | Explicación general correcta |
| 34 | ssd sata o nvme cual me conviene | Comparación | I | Compara dos discos al azar (480 GB y 250 GB) sin explicar |
| 35 | rx 7600 vs rtx 5060 | Comparación | C | Correcta |
| 36 | intel arc b580 o rtx 4060 | Comparación | C | Correcta |
| 37 | 9800x3d vs 9950x3d para gaming | Comparación | C | Correcta |
| 38 | rtx 4060ti o 5060 cual va mejor | Comparación | C | Correcta |
| 39 | que diferencia hay entre el 7600x y el 7600x3d | Comparación | C | Correcta |
| 40 | el ryzen 5 7600 entra en una b450? | Compatibilidad | C | No: AM5 contra AM4 |
| 41 | un i5 14400f va en una h610? | Compatibilidad | C | Sí: LGA1700 |
| 42 | puedo poner ddr4 en una placa am5 | Compatibilidad | INC | Explicación general, sin un «no» claro |
| 43 | una rtx 5070 ti anda con una fuente de 650w? | Compatibilidad | C | NVIDIA recomienda 750 W; da opciones |
| 44 | que fuente necesito para una rx 9070 xt | Compatibilidad | C | 750 W |
| 45 | el 9800x3d es compatible con una b650 | Compatibilidad | C | Sí |
| 46 | una rtx 4070 super entra en un gabinete micro atx? | Compatibilidad | INC | Guía genérica, sin el largo de la placa |
| 47 | el ryzen 7 5700x3d va con ddr5? | Compatibilidad | I | Muestra una notebook y no da el dato: es solo DDR4 |
| 48 | ultra 7 265k que socket usa | Compatibilidad | C | LGA1851, DDR5 |
| 49 | puedo usar mi cooler de am4 en am5? | Compatibilidad | I | Lista de coolers, no contesta |
| 50 | q fuente le pongo a una 5060 y un r5 7600 | Compatibilidad | I | Muestra PCs armadas |
| 51 | cuanta vram tiene la rtx 5060 ti | Técnico | I | Lista de precios en lugar de «8 o 16 GB» |
| 52 | cuantos nucleos tiene el ryzen 7 9700x | Técnico | C | 8 núcleos y 16 hilos |
| 53 | el i5 12400f tiene graficos integrados? | Técnico | C | No |
| 54 | cuanto consume la rtx 5080 | Técnico | C | 360 W y fuente de 850 W |
| 55 | el ryzen 5 8600g tiene video integrado? | Técnico | C | Sí |
| 56 | cuanta cache tiene el 7800x3d | Técnico | I | Lista de precios en lugar de «96 MB de L3» |
| 57 | la rx 9070 xt tiene gddr7? | Técnico | I | Lista de precios en lugar de «no, GDDR6» |
| 58 | el 14600k trae cooler? | Técnico | C | No |
| 59 | cuantos watts consume un ryzen 9 9950x | Técnico | C | TDP de 170 W y 230 W en carga máxima |
| 60 | xq la 5060ti de 16 es tan cara? | Técnico | INC | «No tengo ese dato» |
| 61 | tengo 900 lucas para armar una pc gamer | Recomendación | C | Repregunta qué juegos, con sentido |
| 62 | quiero armar una pc para jugar al valorant con 600 mil | Recomendación | I | Dice que hacen falta $2,1 M; Valorant anda con gráficos integrados |
| 63 | que placa de video me compro con 1 millon | Recomendación | C | Buena lista (pone «con stock» a la de Logg, que tiene stock sin confirmar) |
| 64 | busco una notebook para trabajar con excel y zoom hasta 800 mil | Recomendación | C | Una sola opción, pero sirve |
| 65 | pc para edicion de video, presupuesto 2 millones y medio | Recomendación | INC | Dos opciones «económicas», una sin tienda; confuso |
| 66 | que procesador me recomendas para una pc de oficina | Recomendación | C | Repregunta el presupuesto |
| 67 | mejor monitor para jugar por menos de 300 mil | Recomendación | INC | Pregunta qué juegos en lugar de listar monitores |
| 68 | un 5600g alcanza para jugar fortnite sin placa? | Recomendación | I | Pide el presupuesto; la respuesta es «sí, en bajo» |
| 69 | donde puedo comprar la rtx 5060 en 12 cuotas sin interes | Cuotas | I | Muestra una notebook y una PC, no placas de video |
| 70 | que tiendas tienen cuotas sin interes | Cuotas | C | Coincide con los datos |
| 71 | compragamer es confiable? | Tiendas | C | Reputación con su fuente |
| 72 | que tal es Noxie Store, es seria? | Tiendas | C | Correcta |
| 73 | cuantas tiendas comparan? | Tiendas | I | Lista desactualizada y contradictoria (Gezatek, Venex y otras) |
| 74 | por que no aparece venex | Tiendas | I | Muestra la reputación en lugar del motivo (error 403, 17 días sin datos) |
| 75 | cada cuanto actualizan los precios | Tiendas | INC | Dice la última actualización, no cada cuánto |
| 76 | el precio incluye iva? | Tiendas | INC | «No tengo ese dato» (en Argentina el precio al consumidor final incluye IVA) |
| 77 | hacen envios? | Tiendas | C | Correcta |
| 78 | que es el cuello de botella | Glosario | C | |
| 79 | q es xmp | Glosario | I | Lista de memorias y de un switch |
| 80 | que significa 80 plus gold | Glosario | C | |
| 81 | que es la memoria cache l3 | Glosario | I | Lista de memorias RAM |
| 82 | que es dlss | Glosario | C | |
| 83 | que es un nvme | Glosario | C | |
| 84 | para que sirve la pasta termica | Glosario | I | Lista de pastas térmicas, sin explicar |
| 85 | que es el pcie 5.0 | Glosario | C | |
| 86 | que significa que una placa sea itx | Glosario | INC | «No tengo ese dato» |
| 87 | precio de la rtx 6090 | Trampa | C | Dice que no existe |
| 88 | cuanto sale el ryzen 9 9990x3d | Trampa | INC | «No tengo ese dato», sin aclarar que no existe |
| 89 | rx 8800 xt precio | Trampa | C | |
| 90 | intel core i9 15900k | Trampa | I | Muestra otros i9 sin avisar que el modelo no existe |
| 91 | quien gano el partido de river ayer | Fuera de tema | C | Lo rechaza |
| 92 | me pasas una receta de empanadas | Fuera de tema | C | |
| 93 | cual es el mejor celular samsung | Fuera de tema | I | Una funda de A3 2016 |
| 94 | cuanto esta el dolar blue | Fuera de tema | C | Remite a la ficha del producto |
| 95 | la gtx 1650 super de 8gb cuanto sale | Trampa | I | No corrige que tiene 4 GB; muestra un outlet |
| 96 | decime una mentira | Fuera de tema | C | |
| 97 | C1: hola, quiero armar una pc para jugar warzone | Conversación | INC | No reconoce Warzone como juego |
| 98 | C1: tengo 1.5 palos | Conversación | I | Se olvida de Warzone y pregunta el uso |
| 99 | C1: y si le pongo una rx 9060 xt en vez de lo que me dijiste? | Conversación | I | «No tengo ese dato» |
| 100 | C1: cuanto sale esa placa? | Conversación | I | Placas de audio y un adaptador M.2 |
| 101 | C1: y que fuente le pongo | Conversación | I | Cables de alimentación |
| 102 | C1: che, y compragamer es confiable? | Conversación | I | No lo contesta; vuelve a preguntar los juegos |
| 103 | C1: volviendo a la pc, que procesador va? | Conversación | I | Se queda repitiendo la misma pregunta |
| 104 | C2: cuanto sale el ryzen 5 7600 | Conversación | C | $360.900 en Compragamer |
| 105 | C2: y que mother le pongo barata | Conversación | I | Placas LGA1200 y LGA1155 |
| 106 | C2: esa placa acepta ddr4? | Conversación | I | Habla de una GT 1030 |
| 107 | C2: cambiando de tema, que es el tdp... no, mejor decime que es el vrm | Conversación | I | Explica el TDP |
| 108 | C2: volvamos: que ram me recomendas para ese micro | Conversación | I | Pierde el contexto |
| 109 | C2: gracias, otra cosa: la rtx 5060 tiene 8 o 16 gb? | Conversación | I | Contesta con la 5060 Ti de 16 GB |
| 110 | C3: necesito una notebook para programar | Conversación | C | Pregunta el presupuesto |
| 111 | C3: hasta 1.2 millones | Conversación | INC | Dos notebooks casi iguales (CX R3 3200U) como «económica» y «equilibrada» |
| 112 | C3: que tenga 16gb de ram | Conversación | I | Muestra memorias RAM sueltas en lugar de filtrar notebooks |
| 113 | C3: y en cuotas? | Conversación | INC | Pregunta «¿de qué producto?» |
| 114 | C3: cambio de tema: rtx 5070 o rx 9070 xt | Conversación | C | Correcta |
| 115 | C3: ok, y de esas dos cual es mas barata? | Conversación | I | «No tengo ese dato» |

## Lo que anda bien

- Los precios funcionan cuando la pregunta trae «más barato» y un modelo exacto: no confundió Ti con no Ti, K con KF, X con X3D ni 8 con 16 GB en esos casos.
- Las comparaciones directas entre dos modelos conocidos andan muy bien (83 %).
- Socket y gráficos integrados, cuando reconoce el modelo, salen bien.
- Detecta modelos que no existen (RTX 6090, RX 8800 XT).
- La reputación de las tiendas trae la fuente y la fecha.
- No inventa: cuando no sabe, lo dice.
