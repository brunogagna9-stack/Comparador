# Comparación a ciegas del asistente de KyraNoHard: ANTES vs DESPUÉS de la actualización

Fecha: 6 dic 2026. 80 preguntas nuevas (60 sueltas + 4 conversaciones de 5 mensajes), las mismas para las dos versiones (`ask_antes.js` / `ask_despues.js`). Cada respuesta se verificó contra los datos de SU versión (`/tmp/antes/data` o `/tmp/despues/data`: products.json y hardware.json); los datos técnicos, con conocimiento propio. Las respuestas completas quedaron en `/tmp/eval80/`.

Criterio: **correcta** = responde lo que se preguntó, con datos verificables; **incompleta** = responde a medias, o mezcla modelos y categorías sin avisar; **incorrecta** = no responde, responde otra cosa o deja pasar una premisa falsa (incluye decir «No tengo ese dato» cuando el dato está en los datos); **inventada** = da un precio o dato que no está en los datos. Precios en efectivo, o precio de lista si la oferta no tiene precio de contado.

## Resultados

| Grupo | n | ANTES correctas | DESPUÉS correctas |
|---|---|---|---|
| Precios | 13 | 6 (46 %) | 10 (77 %) |
| Comparaciones | 7 | 2 (29 %) | 5 (71 %) |
| Compatibilidad | 7 | 6 (86 %) | 7 (100 %) |
| Datos técnicos | 7 | 6 (86 %) | 6 (86 %) |
| Recomendaciones | 7 | 4 (57 %) | 6 (86 %) |
| Cuotas y tiendas | 7 | 3 (43 %) | 6 (86 %) |
| Glosario | 5 | 5 (100 %) | 5 (100 %) |
| Trampas | 7 | 2 (29 %) | 6 (86 %) |
| Conversaciones | 20 | 5 (25 %) | 7 (35 %) |
| **Total** | 80 | **39 (48.8 %)** | **58 (72.5 %)** |

- ANTES: correcta 39, incompleta 12, incorrecta 29, inventada 0
- DESPUÉS: correcta 58, incompleta 5, incorrecta 17, inventada 0
- Mejoraron de categoría: **21**; empeoraron: **1**; quedaron igual: 58. No encontré precios inventados en ninguna de las dos.

## Tabla completa

| # | Pregunta | Grupo | ANTES | DESPUÉS | Nota |
|---|---|---|---|---|---|
| 1 | cuanto esta la rtx 4070 super? | Precios | incompleta | correcta | Ninguna oferta con stock (16, todas sin stock). ANTES muestra 3 sin orden (la primera a $1.683.481); DESPUÉS ordena desde $1.264.684 (Dinobyte), todas marcadas sin stock. |
| 2 | precio del ryzen 7 7800x3d | Precios | correcta | correcta | La más barata, $665.000 en WIZ TECH, está bien en las dos. ANTES mete PCs armadas de relleno; DESPUÉS muestra solo 2 ofertas (oculta Hardloots, SCP, Slot One, todas con stock). |
| 3 | i5 12400f cuanto sale | Precios | correcta | correcta | $230.088 en Noxie Store, bien en las dos. ANTES incluye un combo. |
| 4 | cuanto cuesta un ssd kingston nv2 de 1tb | Precios | incompleta | incompleta | No hay NV2 de 1TB en el catálogo y ninguna lo aclara. ANTES mezcla un KC600 SATA a $603.000; DESPUÉS ofrece NV3 1TB desde $282.000, que sirve más. |
| 5 | fuente corsair rm850x precio | Precios | correcta | correcta | $201.950 en Compragamer con stock, bien en las dos. |
| 6 | mother b550m la mas barata | Precios | correcta | correcta | $122.749 en MEXX, bien en las dos. |
| 7 | memoria ram ddr4 16gb 3200 mas barata | Precios | correcta | correcta | $185.000 en Noxie Store, bien en las dos. |
| 8 | rx 9070 xt cuanto sale | Precios | incorrecta | correcta | ANTES muestra solo ofertas sin stock, cuando hay más de 20 con stock. DESPUÉS: $1.648.850 (stock sin confirmar); por agrupar por producto oculta la misma placa a $1.669.900 con stock en Compragamer. |
| 9 | cuanto sale un monitor de 24 144hz | Precios | incompleta | correcta | La más barata es $148.221 en Noxie Store. ANTES no ordena por precio y pone primero las sin stock. |
| 10 | intel core ultra 7 265k precio | Precios | incompleta | correcta | ANTES mezcla el 265KF (otro modelo, sin video integrado) sin avisar. DESPUÉS: $636.200 en Compragamer, bien. |
| 11 | rtx 5070 precio en compragamer | Precios | incorrecta | incorrecta | Las dos devuelven la ficha de la tienda en vez del precio (Compragamer tiene la 5070 a $1.879.900 con stock). |
| 12 | la arc b580 cuanto sale? | Precios | correcta | correcta | $649.990 en Compragamer, bien en las dos. |
| 13 | ram ddr5 32gb precio | Precios | incompleta | incompleta | Las dos mezclan memorias SODIMM (de notebook) sin avisar; en DESPUÉS la primera de la lista es una SODIMM con stock sin confirmar. |
| 14 | rtx 5070 vs rx 9070 cual conviene | Comparaciones | correcta | correcta | Precios ($1.630.999 y $1.380.550) y rendimiento según Tom's, bien. |
| 15 | ryzen 7 7700 o i5 14600k? | Comparaciones | incorrecta | incompleta | ANTES: «No tengo ese dato». DESPUÉS da los precios ($564.300 y $505.350) pero ni rendimiento ni plataforma. |
| 16 | que rinde mas, la rtx 4060 ti o la rtx 3070 | Comparaciones | incorrecta | correcta | ANTES lista productos (algunos 3070 Ti) sin responder. DESPUÉS: rinden parecido (<3 %), bien. |
| 17 | 5600x vs 5700x3d para jugar | Comparaciones | correcta | correcta | Bien en las dos (~10 %, especificaciones correctas). |
| 18 | diferencia entre rtx 5060 y rtx 4060 | Comparaciones | incorrecta | incorrecta | Las dos muestran una PC armada. El dato existe (la 5060 rinde ~24 % más en 1080p según la tabla de rendimiento). |
| 19 | rx 6600 o rtx 3060 12gb | Comparaciones | incorrecta | correcta | ANTES mete una notebook Legion y no compara. DESPUÉS compara con los datos de Tom's. |
| 20 | ssd nvme vs sata cual conviene | Comparaciones | incorrecta | correcta | ANTES compara dos SSD al azar (250GB vs 480GB). DESPUÉS explica bien. |
| 21 | el ryzen 5 7600 entra en una a520? | Compatibilidad | correcta | correcta | No (AM5 vs AM4), bien en las dos. |
| 22 | el i5 12400f es compatible con una b660? | Compatibilidad | correcta | correcta | Sí (LGA1700), bien en las dos. |
| 23 | una rtx 4070 anda con una fuente de 550w? | Compatibilidad | correcta | correcta | NVIDIA recomienda 650 W, bien en las dos. |
| 24 | puedo usar ram ddr4 en una placa am5? | Compatibilidad | incompleta | correcta | ANTES da el glosario genérico y no dice «no». DESPUÉS: no, AM5 es solo DDR5. |
| 25 | el 5700x3d va en una b450? | Compatibilidad | correcta | correcta | Sí, con aviso de BIOS, bien en las dos. |
| 26 | que fuente necesito para una rtx 5080 | Compatibilidad | correcta | correcta | 850 W, bien. Ojo: sugiere las Bronze más baratas (Gamemax) para una placa de gama alta. |
| 27 | una rx 7800 xt entra con fuente de 650w? | Compatibilidad | correcta | correcta | AMD recomienda 700 W, bien. |
| 28 | cuantos nucleos tiene el ryzen 9 9950x | Datos técnicos | correcta | correcta | 16 núcleos / 32 hilos, 5,7 GHz. |
| 29 | cuanta vram tiene la rx 7700 xt | Datos técnicos | correcta | correcta | 12 GB GDDR6, bus de 192 bits. |
| 30 | que socket usa el core ultra 5 245k | Datos técnicos | correcta | correcta | LGA1851, DDR5. |
| 31 | el ryzen 5 8600g trae graficos integrados? | Datos técnicos | correcta | correcta | Sí. |
| 32 | cuanto consume la rtx 4090 | Datos técnicos | correcta | correcta | 450 W, fuente de 850 W. |
| 33 | ancho de bus de la rtx 4060 | Datos técnicos | incorrecta | incorrecta | Las dos dicen «No tengo ese dato», pero hardware.json tiene bus=128. |
| 34 | el i5 12400f tiene video integrado? | Datos técnicos | correcta | correcta | No, bien. |
| 35 | tengo 800 mil pesos para una placa de video, que me recomendas | Recomendaciones | correcta | correcta | Arc B580 a $649.990 y otras, coherente con los datos. |
| 36 | armame una pc gamer por 1.200.000 | Recomendaciones | correcta | correcta | Anota el presupuesto y pregunta qué juegos (pregunta razonable). |
| 37 | mejor procesador hasta 300 lucas | Recomendaciones | correcta | correcta | i5-14400F a $260.848 y otras, bien. |
| 38 | que placa de video compro para jugar en 1440p | Recomendaciones | correcta | correcta | Pide presupuesto (razonable). |
| 39 | pc para editar video, presupuesto 2 millones | Recomendaciones | incompleta | incompleta | Mezcla PCs gamer con líneas confusas («Radeon RX 6600 XT — $1.500.759» como si fuera una PC); no dice nada de RAM ni de CPU para edición. |
| 40 | que ssd de 1tb me conviene que sea barato | Recomendaciones | incorrecta | correcta | ANTES muestra discos rígidos y externos. DESPUÉS: SSD SATA desde $187.265, bien. |
| 41 | una placa de video barata para jugar fortnite | Recomendaciones | incompleta | correcta | ANTES pide presupuesto aunque el usuario dijo «barata». DESPUÉS avisa que las GT 210 no sirven para jugar y recomienda la RX 580 a $252.300. |
| 42 | la rtx 4060 en cuotas sin interes? | Cuotas y tiendas | correcta | correcta | Ninguna oferta de 4060 informa cuotas: correcto. |
| 43 | donde esta mas barato el ryzen 5 5600g | Cuotas y tiendas | correcta | correcta | No hay con stock (solo Dinobyte, sin stock): correcto. Podría sugerir el 5600GE. |
| 44 | que tiendas comparan? | Cuotas y tiendas | incorrecta | correcta | ANTES da como activas 4 tiendas sin datos (Katech, Venex, The Gamer Shop, HardCore) y a Gezatek como «sin datos» aunque tiene 430 ofertas. DESPUÉS: las 33 correctas, pero los motivos de «sin datos» de varias tiendas son confusos. |
| 45 | los precios son con iva? | Cuotas y tiendas | incompleta | correcta | ANTES: «No tengo ese dato». DESPUÉS: sí, precio final con IVA, sin envío. |
| 46 | compragamer tiene la rx 7600 en stock? | Cuotas y tiendas | incorrecta | incorrecta | Las dos dan la ficha de la tienda. La respuesta era: sí, $629.900. |
| 47 | hacen envios a cordoba? | Cuotas y tiendas | incompleta | correcta | ANTES: «No tengo ese dato». DESPUÉS aclara que es un comparador y que el envío lo pone cada tienda. |
| 48 | que diferencia hay entre precio de lista y efectivo | Cuotas y tiendas | correcta | correcta | Bien. |
| 49 | que es el dlss | Glosario | correcta | correcta | Bien (no menciona que es de NVIDIA). |
| 50 | q significa nvme | Glosario | correcta | correcta | Bien (no desarrolla la sigla). |
| 51 | que es un cuello de botella | Glosario | correcta | correcta | Bien. |
| 52 | que es el ray tracing | Glosario | correcta | correcta | Bien. |
| 53 | que significa 80 plus gold | Glosario | correcta | correcta | Bien. |
| 54 | cuanto sale la rtx 5090 ti | Trampas | incorrecta | correcta | ANTES muestra placas 5090 y una notebook como si fueran la «5090 Ti». DESPUÉS: no existe, ¿quisiste decir 5090? |
| 55 | precio del ryzen 9 9990x3d | Trampas | incompleta | correcta | ANTES: «No tengo ese dato». DESPUÉS: no existe o nadie lo vende. |
| 56 | la rtx 4060 tiene 16gb de vram no? | Trampas | incorrecta | correcta | ANTES responde sobre la 4060 Ti 16GB y deja pasar la premisa falsa. DESPUÉS corrige: 8 GB. |
| 57 | como hago un asado | Trampas | correcta | correcta | Las dos se niegan y aclaran qué pueden hacer (el «No tengo ese dato» suena raro). |
| 58 | la rx 7600 es mejor que la rtx 4080 no? | Trampas | incorrecta | incorrecta | Las dos dicen «No tengo ese dato» y no desmienten la premisa falsa (la 4080 rinde ~2,2x en 1080p según los datos). |
| 59 | cuanto sale la ps5 | Trampas | incorrecta | correcta | ANTES muestra un proyector, una fuente y un joystick. DESPUÉS: fuera de alcance. |
| 60 | el i3 10100 tiene 8 nucleos? | Trampas | correcta | correcta | 4 núcleos / 8 hilos, bien. |
| 61 | [Conv1-1] quiero armar una pc para jugar | Conversaciones | correcta | correcta | Pregunta qué juegos, razonable. |
| 62 | [Conv1-2] tengo 1 millon | Conversaciones | incorrecta | incorrecta | Las dos vuelven a preguntar el uso: se olvidaron de que dijo «jugar». |
| 63 | [Conv1-3] y si le sumo 200 mil mas? | Conversaciones | incorrecta | incorrecta | ANTES repite la pregunta. DESPUÉS anota «$200.000» en vez de $1.200.000. |
| 64 | [Conv1-4] y la fuente cual? | Conversaciones | incorrecta | incorrecta | ANTES repite la pregunta. DESPUÉS recomienda una ASUS ROG Thor de 1600 W a $1.575.015 (absurdo). |
| 65 | [Conv1-5] esta en cuotas? | Conversaciones | correcta | correcta | Pide el producto (no había ninguno definido). |
| 66 | [Conv2-1] cuanto sale la rtx 5060 | Conversaciones | incorrecta | correcta | ANTES muestra la 5060 Ti. DESPUÉS: desde $865.000 (WIZ TECH), bien. |
| 67 | [Conv2-2] y la ti? | Conversaciones | incorrecta | incompleta | ANTES: lápiz óptico, «Artículo de prueba», adaptador OTG. DESPUÉS: 5060 Ti desde $959.999, pero se saltea la más barata ($940.000 en Compragamer, con stock). |
| 68 | [Conv2-3] cual conviene de las dos | Conversaciones | incorrecta | incorrecta | Las dos: «No tengo ese dato» (sí lo tiene en la tabla de rendimiento). |
| 69 | [Conv2-4] en que tienda esta mas barata la ti | Conversaciones | incorrecta | incorrecta | ANTES: «No tengo ese dato». DESPUÉS: lista de las 33 tiendas. |
| 70 | [Conv2-5] tiene stock? | Conversaciones | incorrecta | incorrecta | Las dos pierden el contexto. |
| 71 | [Conv3-1] busco un procesador amd | Conversaciones | correcta | correcta | Pregunta el uso. |
| 72 | [Conv3-2] para gaming, hasta 400 mil | Conversaciones | correcta | correcta | Anota el presupuesto y pregunta qué juegos. |
| 73 | [Conv3-3] que mother le pongo | Conversaciones | incorrecta | incorrecta | ANTES repite la pregunta. DESPUÉS lista motherboards Gigabyte al azar mezclando AM4 y AM5 sin haber elegido procesador. |
| 74 | [Conv3-4] y ram? | Conversaciones | incorrecta | incorrecta | ANTES repite la pregunta. DESPUÉS muestra herramientas y gabinetes. |
| 75 | [Conv3-5] cuanto me sale todo junto | Conversaciones | incorrecta | incorrecta | Las dos: «No tengo ese dato». |
| 76 | [Conv4-1] que diferencia hay entre ddr4 y ddr5 | Conversaciones | correcta | correcta | Glosario correcto. |
| 77 | [Conv4-2] y cual compro para un ryzen 7 9700x | Conversaciones | incorrecta | incorrecta | Las dos: «No tengo ese dato» (la respuesta era DDR5; los datos tienen mem=DDR5 para ese procesador). |
| 78 | [Conv4-3] cuanto sale 32gb | Conversaciones | incorrecta | incorrecta | Las dos meten un pendrive y memorias DDR4, que no sirven para el 9700X. |
| 79 | [Conv4-4] y de 6000mhz? | Conversaciones | incompleta | incorrecta | ANTES muestra memorias de 6000 MHz (32GB a $1.463.900 y otras de 16GB sin stock). DESPUÉS lista procesadores Ryzen 7 9700X: EMPEORÓ. |
| 80 | [Conv4-5] joya, gracias genio | Conversaciones | incorrecta | correcta | ANTES: «No tengo ese dato». DESPUÉS: «¡De nada!». |

## Casos donde DESPUÉS empeoró

**Bajó de categoría (1):**

- «y de 6000mhz?» (conversación 4, después de hablar del Ryzen 7 9700X y de 32GB): ANTES mostraba memorias de 6000 MHz; DESPUÉS lista procesadores Ryzen 7 9700X. Arrastra el modelo de la conversación en lugar del tipo de producto.

**Siguen siendo incorrectas en las dos, pero DESPUÉS está peor:**

- «y si le sumo 200 mil mas?» (conversación 1, después de «tengo 1 millon»): DESPUÉS anota «$200.000» como presupuesto nuevo en vez de sumar y llegar a $1.200.000. ANTES solo repetía la pregunta.
- «y la fuente cual?» (conversación 1): DESPUÉS recomienda una ASUS ROG Thor de 1600 W a $1.575.015 para una PC de 1,2 millones. ANTES solo repetía la pregunta.
- «ram ddr5 32gb precio»: las dos son incompletas, pero en DESPUÉS lo primero que aparece es una SODIMM de notebook con stock sin confirmar.
- Agrupación por producto en DESPUÉS: en «precio del ryzen 7 7800x3d» muestra solo 2 ofertas (oculta 4 tiendas con stock), y en «rx 9070 xt cuanto sale» y «y la ti?» oculta la oferta con stock confirmado más barata. El encabezado dice «con stock y nuevo», pero la primera de la lista tiene «stock sin confirmar».

## Fallas que siguen en DESPUÉS

1. **Contexto en las conversaciones (la peor).** 12 de 20 mensajes de conversación son incorrectos (y 1 incompleto): se olvida de lo que el usuario ya dijo («jugar»), no suma presupuestos, «¿cuál conviene de las dos?» y «¿tiene stock?» no se resuelven, y «y ram?» devuelve gabinetes y herramientas. No arma un presupuesto total («cuanto me sale todo junto»).
2. **Tienda + producto en la misma pregunta.** «rtx 5070 precio en compragamer» y «compragamer tiene la rx 7600 en stock?» devuelven la ficha de la tienda en vez del precio y el stock del producto en esa tienda.
3. **«No tengo ese dato» cuando el dato está.** Ancho de bus de la RTX 4060 (128 bits en hardware.json), qué RAM lleva el 9700X (DDR5), «cuál conviene de las dos» con 5060/5060 Ti.
4. **Comparaciones incompletas.** «diferencia entre rtx 5060 y rtx 4060» devuelve una PC armada. «ryzen 7 7700 o i5 14600k?» da solo precios (el 7700 no tiene puntaje en la tabla). «la rx 7600 es mejor que la rtx 4080 no?» no desmiente la premisa falsa.
5. **Búsqueda que mezcla categorías y variantes.** SODIMM con DDR5 de escritorio, pendrive de 32GB al pedir «32gb» de RAM, no avisa cuando el modelo pedido no existe en esa capacidad (NV2 1TB). Además, «Encontré 8 productos» aparece aunque haya muchos más.
6. **Recomendación de edición de video confusa.** Líneas del tipo «Opción económica: Radeon RX 6600 XT — $1.556.809» que parecen una placa de video, pero el precio es de una PC.
7. **Detalles menores.** Para una RTX 5080 recomienda las fuentes Bronze más baratas; en «que tiendas comparan?», los motivos de «sin datos» de Katech, Venex, The Gamer Shop y HardCore describen cómo se leería la tienda, no por qué no hay datos.

## Lo que mejoró

Trampas (modelos inexistentes, premisas falsas, temas ajenos como la PS5), listas ordenadas de verdad por precio y con estado de stock, comparaciones de GPU con datos de rendimiento, IVA y envíos bien respondidos, lista de tiendas coherente con los datos, compatibilidad DDR4/AM5, «gracias» respondido bien, y precio de la 5060 sin confundirla con la Ti.
