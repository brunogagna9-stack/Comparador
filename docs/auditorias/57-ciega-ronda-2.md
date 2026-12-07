# Evaluación ciega, etapa 11, ronda 2: ANTES (solo reglas) vs AHORA (reglas + intérprete IA)

Fecha: 6 dic 2026. Datos: /tmp/despues/data (products.json actualizado el 6 dic 2026, 08:44 UTC), los mismos para las dos versiones.
Preguntas: 40 sueltas y 10 conversaciones (48 mensajes), todas inventadas para esta ronda. No leí el código ni los bancos de prueba.
Salidas crudas: /tmp/juez12/antes_*.txt y /tmp/juez12/ahora_*.txt. Preguntas: /tmp/juez12/sueltas.txt y /tmp/juez12/convs.txt.

Criterio: correcta (C), incompleta (Inc), incorrecta (I) o inventada (Inv). Para el %, solo cuenta C.
- Verifiqué precios y stock contra `offers` (price_cash, store, stock) y los datos técnicos contra hardware.json.
- Si la lista que muestra la respuesta no trae lo más barato que sí está en stock, la cuento como Inc.
- Si el «Entendí» de AHORA está mal, la respuesta cuenta como error aunque la lista tenga sentido.
- No encontré datos inventados en ninguna de las dos versiones. Un detalle: el 7800X3D «$665.000 en WIZ TECH» sale de `price_list`, porque esa oferta tiene `price_cash` null. Está en los datos, así que no lo cuento como inventado.

## 1. Resultados

### Preguntas sueltas (40)

| Tipo | n | ANTES | AHORA |
|---|---|---|---|
| Precio de modelo concreto | 5 | 5/5 (100 %) | 4/5 (80 %) |
| Categoría con atributos | 5 | 2/5 (40 %) | 3/5 (60 %) |
| Comparaciones | 4 | 2/4 (50 %) | 4/4 (100 %) |
| Compatibilidad | 4 | 4/4 (100 %) | 4/4 (100 %) |
| Datos técnicos | 4 | 4/4 (100 %) | 4/4 (100 %) |
| Recomendación con presupuesto | 4 | 2/4 (50 %) | 2/4 (50 %) |
| Cuotas | 3 | 0/3 (0 %) | 0/3 (0 %) |
| Tiendas | 4 | 0/4 (0 %) | 3/4 (75 %) |
| Glosario | 3 | 3/3 (100 %) | 3/3 (100 %) |
| Trampas (inexistentes, premisa falsa, fuera de alcance) | 4 | 3/4 (75 %) | 3/4 (75 %) |
| **Total sueltas** | **40** | **25/40 (62,5 %)** | **30/40 (75 %)** |

### Conversaciones (10, 48 mensajes)

| Conversación | Mensajes | ANTES | AHORA |
|---|---|---|---|
| C1 RTX 5070 → ti → super → «cuál de las dos» → Compragamer | 5 | 1 | 2 |
| C2 SSD NVMe 500 GB → 1 TB → 2 TB → Maximus → cuotas | 5 | 1 | 2 |
| C3 armado Ryzen 5 7600 → mother → RAM → total → fuente | 5 | 2 | 3 |
| C4 placa 700k Warzone → 1 palo → cuál rinde más → fuente → precio fuente | 5 | 1 | 1 |
| C5 monitor 24" 165 Hz → 27 → 2K → cuotas | 4 | 1 | 2 |
| C6 i5 13400F → qué es la F → 14400F → cuál conviene → volver al 13400F (mother) | 5 | 1 | 4 |
| C7 gabinete con vidrio → blanco → cooler 5700X → volver al gabinete negro | 4 | 1 | 1 |
| C8 RX 9060 XT 16 GB → 8 GB → diferencia → vs 5060 Ti → dónde más barata | 5 | 1 | 3 |
| C9 teclado Redragon → mouse inalámbrico → Gaming City → auriculares | 4 | 2 | 2 |
| C10 notebook gamer 1,5 M → con RTX → 16 GB → Lenovo → 12 cuotas | 5 | 1 | 1 |
| **Total conversaciones** | **48** | **12/48 (25 %)** | **21/48 (43,8 %)** |
| Solo seguimientos (sin el primer mensaje) | 38 | 3/38 (7,9 %) | 11/38 (28,9 %) |

### Total general

| | ANTES | AHORA |
|---|---|---|
| Correctas | 37/88 (42,0 %) | 51/88 (58,0 %) |
| Inventadas | 0 | 0 |

### Cambios entre versiones
- **Mejoraron: 20 respuestas**, 6 sueltas y 14 de conversación. 3 de las 14 solo pasaron de I a Inc.
- **Empeoraron: 3 respuestas**, 2 sueltas y 1 de conversación.
- Las otras 65 quedaron con la misma nota.

Aunque AHORA mejora, en los seguimientos sigue acertando menos de 1 de cada 3. La mejora viene casi toda de tres lugares:
- las preguntas de tienda, que ahora también cambiaron en sueltas, no solo en seguimientos;
- «cuál conviene de los dos» cuando los dos modelos existen;
- los seguimientos simples de un solo atributo («y la de 8?», «y de 2?», «y de 27?»).

## 2. Regresiones (las 3)

1. **Suelta «ssd kingston nv3 1tb cuanto»**: pasó de C a I.
   - ANTES: listó el Kingston NV3 1TB desde $289.113 en SCP Hardstore, que es correcto (en los datos es $289.112,61, con stock).
   - AHORA: perdió «Kingston NV3». Dice «Encontré 230 productos» y empieza con un Verbatim Vi550 SATA a $187.265 y discos WICGTYP/Aimerican SATA. El NV3 no aparece.
   - En esta suelta no hubo «Entendí», así que el cambio está en las reglas o en la búsqueda, no en la IA.
2. **Suelta «fuente 750w 80 plus gold»**: pasó de Inc a I.
   - ANTES: ya era incompleta. Dio como más barata la XPG Kyber a $121.889 y se salteó la Teros TE-7175 750W 80 Plus Gold a $107.999,99 (Liontech) y las Arkham 80+ Gold a $99.899 (Gaming City).
   - AHORA: perdió el filtro Gold y empieza con fuentes genéricas LNZ de 750 W a $52.990, que no son Gold. Dice «252 productos».
   - Igual que la anterior: AHORA pierde el atributo de marca o certificación en búsquedas de categoría (la suelta «mother b650 wifi» también trae placas sin wifi).
3. **C9, mensaje 4, «y auriculares?» (después de «y en gaming city?»)**: pasó de C a I.
   - AHORA: «[Entendí: «cuánto sale los auriculares en gaming city»]», y responde «No encontré eso en Gaming City».
   - Es falso: Gaming City tiene 81 ofertas de auriculares no marcadas sin stock, desde $6.659.
   - El mensaje anterior falló igual: «No encontré eso en Gaming City» para mouse inalámbrico, cuando Gaming City tiene 57, desde $9.900 (Genius NX-7000).
   - ANTES dio la lista general de auriculares, que es una lectura razonable y con precios correctos.
   - AHORA, en cambio, afirma algo falso sobre el catálogo de una tienda: es peor que no saber.

## 3. Reinterpretaciones equivocadas de la IA

Hubo 34 líneas «Entendí»: 1 en sueltas y 33 en conversaciones. **Hay 8 mal o incompletas (24 %)**:

| # | Dónde | Mensaje del usuario | «Entendí» | Problema |
|---|---|---|---|---|
| 1 | Suelta 26 | «auris gamer baratos menos de 50 mil» | «cuánto sale el auris gamer» | Tiró el tope de $50.000 y encima no respondió («No tengo ese dato»). La IA no debería ni intervenir en una pregunta suelta. |
| 2 | C1 m2 | «y la ti?» (después de «precio rtx 5070») | «cuánto sale la ti» | Perdió «RTX 5070». Resultado: tinta T296 a $540, adaptador OTG y funda de iPhone. |
| 3 | C1 m4 | «cual conviene de las dos?» | «qué conviene, la rtx 5070 o la rtx 5070 super» | El sistema acababa de decir que la 5070 Super no existe. «Las dos» eran la 5070 y la 5070 Ti. |
| 4 | C1 m5 | «y en compragamer?» | «cuánto sale la rtx 5070 super en compragamer» | Arrastra un modelo inexistente y contesta «No encontré la RTX 5070 Super», en vez de mostrar la 5070/5070 Ti de Compragamer (hay, desde $1.760.500 y $2.572.750). |
| 5 | C2 m4 | «cual es el mas barato en maximus?» | «cuál es el más barato en ssd nvme de 2tb» | Perdió la tienda. Muestra el mismo listado general. En los datos, Maximus no tiene SSD NVMe a la venta, y eso es lo que había que decir. |
| 6 | C4 m2 | «y si estiro a 1 palo?» | «recomendame una placa de video con stock» | Perdió el presupuesto nuevo de $1.000.000, que era todo el sentido del mensaje, y vuelve a preguntar el presupuesto. |
| 7 | C7 m4 | «y el gabinete negro mas barato cual era?» | «cuánto sale el gabinete negro más barato» | Perdió el «con vidrio» del contexto y en la práctica también «negro»: lista una caja externa para disco 2,5" y gabinetes sin vidrio. La respuesta esperada era el Gamdias Argus E4 Elite Black Templado a $34.990 del primer mensaje. |
| 8 | C8 m4 | «y contra la 5060 ti?» | «cuánto sale la rtx 5060 ti de 8gb» | Convirtió una comparación (RX 9060 XT vs RTX 5060 Ti) en una consulta de precio. Los datos para comparar estaban: 98,3/93,2 FPS de la 9060 XT contra 105,2/100,4 de la 5060 Ti 16/8 GB. |

También hubo reinterpretaciones bien hechas pero mal ejecutadas. No las cuento como error de la IA, pero muestran que la reescritura sola no alcanza:
- C3 m4: «cuánto sale el ryzen 5 7600, la placa am5 y las memorias ddr5». Bien entendido, pero responde con la definición de DDR4/DDR5 del glosario.
- C3 m5: «cuánto sale una fuente para el ryzen 5 7600». Bien entendido, pero lista procesadores Ryzen 5 7600.
- C4 m5: «cuánto sale la fuente para la placa de video». Lista placas GT 710/G210.
- C10 m3 y m4: «notebook gamer lenovo con rtx y 16gb ram». Bien entendido, pero lista notebooks Enova/CX con Ryzen 3 3200U, sin RTX y sin Lenovo, y la misma lista dos veces.
- C2 m5 y C5 m4: «… en cuotas». Elige productos al azar (Lexar NM790, KTC 27SG651) y dice que no hay cuotas. En los datos hay 10 ofertas de SSD NVMe de 2 TB con cuotas, por ejemplo el Kingston NV3 2TB en Slot One a 12 cuotas sin interés.

## 4. Detalle de errores que comparten las dos versiones (sueltas)

- **«mother b650 wifi»** (I en las dos):
  - El primero de la lista es la Asrock B650 PRO RS WIFI a $295.022. Existe la MSI B650M GAMING WIFI a $211.269 en MEXX, con stock, y hay más B650M wifi alrededor de $212.000.
  - La lista viene desordenada: la Strix a $760.115 aparece antes que placas de $395.000.
  - Muestra productos sin stock.
  - AHORA además incluye la B650 Eagle, que no tiene wifi.
- **«tengo 800 lucas q placa me compro»** (Inc en las dos): pregunta el uso en lugar de dar placas de video de hasta $800.000, con un supuesto razonable.
- **«auris gamer baratos menos de 50 mil»** (I en las dos): «No tengo ese dato». Hay 488 ofertas de auriculares «gamer», desde $16.664.
- **«la rtx 5060 en cuotas sin interes donde?»** (Inc en las dos): muestra 2 productos y 4 ofertas. Se saltea, por ejemplo, la Inno3D RTX 5060 en Quantum Hardstore (12 cuotas sin interés de $108.665, contado $977.988).
- **«q tienda tiene 12 cuotas para el ryzen 7 9700x»** (I en las dos):
  - Devuelve la lista de las 33 tiendas.
  - La respuesta está en los datos: Slot One (12 de $81.125) y Quantum Hardstore (12 de $72.088).
- **«monitor en 6 cuotas»** (I en las dos):
  - Responde con un «Monitor Solarmax 18.5» y un «CABLE D-PORT», sin cuotas.
  - Hay 92 ofertas de monitores con 6 cuotas sin interés, por ejemplo el Harrison 20" en Integrados Argentinos.
- **«venex es confiable? tienen buenos precios?»** (Inc en las dos): da la reputación de Google, pero no aclara que Venex está fuera del comparador porque responde 403 y se oculta por antigüedad. «Tienen buenos precios» queda sin respuesta.
- **«por que el i9 14900k es mas barato que el i3?»** (I en las dos):
  - Lista precios del i9 (desde $989.900) y no corrige la premisa falsa.
  - El i3 más caro con stock sale $345.960.
- **Diferencias de ANTES que AHORA arregló**:
  - «diferencia entre 5600x y 5700x»: ANTES dio un texto genérico. AHORA lo compara bien (57 vs 57,5 de puntaje, 6/12 vs 8/16, $270.852 vs $317.990).
  - «rx 7600 vs rtx 4060»: ANTES dijo «diferencia menor al 3 %», y en 1440p es 4,8 %. AHORA separa por resolución.
  - «notebook con rtx 4050»: ANTES se salteó la Alienware a $2.190.251 y la MSI a $2.204.990, con stock.
  - Las tres de «tal producto/categoría en tal tienda»: ANTES devolvía la ficha de la tienda.

## 5. Las 5 fallas más importantes que siguen

1. **Cuotas: 0 de 7 en las dos versiones** (3 sueltas y 4 seguimientos).
   - Ante «en cuotas», «en 6 cuotas» o «12 cuotas para X», el asistente elige uno o dos productos que parecen al azar (un cable, un fan Aerocool, un monitor de 18,5") y dice que no hay cuotas, cuando los datos sí las tienen.
   - Es la peor función y no cambió nada.
2. **Seguimientos con un atributo nuevo encima de los anteriores: se pierden filtros.**
   - En C10, «con 16gb ram» y «si es lenovo» se reescriben bien, pero la búsqueda descarta RTX y Lenovo y devuelve notebooks de oficina.
   - En sueltas, AHORA pierde «Gold» y «Kingston NV3».
   - La IA ayuda a entender, pero el buscador no respeta todos los atributos de la frase reescrita.
3. **Seguimientos de cálculo o razonamiento: «No tengo ese dato y prefiero no inventarlo».**
   - Cae ahí con «cuánto sale todo junto», «cuál rinde más de esas», «dónde la consigo más barata», «y si estiro a 1 palo» y «qué es la F».
   - AHORA los reescribe, pero igual terminan en el glosario equivocado o en el mismo mensaje de que no tiene el dato.
   - Un armado guiado (C3) no puede cerrar con un total.
4. **Tienda en contexto: respuestas falsas o perdidas.**
   - AHORA afirma «No encontré eso en Gaming City» para mouse inalámbrico y para auriculares, y Gaming City tiene decenas de cada uno.
   - Pierde «Maximus» en C2.
   - ANTES, ante cualquier tienda, devuelve la ficha de reputación.
   - Decir que una tienda no tiene algo cuando sí lo tiene puede hacer que el usuario compre más caro en otro lado.
5. **Modelos inexistentes y premisas falsas en contexto.**
   - En sueltas, «RTX 5090 Ti» y «RX 9080 XT» se detectan bien.
   - En conversación, la «5070 Super» contamina los mensajes siguientes: «cuál conviene de las dos» y «y en Compragamer» siguen buscando la Super.
   - La premisa «el i9 es más barato que el i3» no se corrige en ninguna de las dos versiones.

Otras observaciones:
- Varias salidas de AHORA aparecen cortadas a mitad de frase. Pasa en el disclaimer, en la lista de tiendas y en un ítem de «notebook con rtx 4050». Puede ser un recorte del script de prueba y no del asistente: no lo conté como error, pero conviene revisarlo.
- La latencia de AHORA es de 7 a 12 s por mensaje reinterpretado (36 a 51 s por conversación de 5 mensajes).
- En sueltas, AHORA saca las memorias SODIMM de «ram ddr5 32gb». ANTES ponía primera una SODIMM de notebook. Lo conté como C en las dos.
