# Juez 1 — Usabilidad y experiencia de usuario (comprador argentino común, PC y celular)

Sitio: https://kyranohard.com.ar · Evaluación del 5–6/12/2026 · Herramienta: Playwright/Chromium con service workers bloqueados.
Dispositivos: escritorio 1366×768, Pixel 7 (412×915, vertical), Pixel 7 horizontal (863×360).
Todas las capturas citadas son de esta ronda y están en `/tmp/juez1/shots/` (scripts en `/tmp/juez1/*.js`, métricas crudas en `/tmp/juez1/recorrido1.json`).

---

## 1. Veredicto general

KyraNoHard tiene una base sólida: una navegación clara, un diseño prolijo y coherente, textos en rioplatense natural y una honestidad poco común sobre qué datos están verificados. Las 15 páginas cargan sin errores de JavaScript, ninguna tiene scroll horizontal, y los flujos guiados (Encontrá, alerta de precio, Comparar) se completan en pocos pasos.

El problema es que, en las tareas que más importan para un comprador común, el sitio **lo puede llevar a una conclusión equivocada sin avisarle**:

- Si ordenás por «Menor precio», aparece primero un producto **sin stock**, y la tarjeta del listado no lo indica.
- Si escribís el presupuesto como habla la gente («1,5 millones»), queda guardado como **$15**.
- En cuanto le das un presupuesto, el asistente **se traba en un bucle** y contesta lo mismo a cualquier pregunta.
- Varias fotos muestran **otro modelo** (una caja de RTX 5060 en una publicación de RTX 4060).

En celular se suma un encabezado que ocupa mucho espacio, letras del gráfico de precios ilegibles y botones chicos en las tarjetas.

| Plataforma | Nota |
|---|---|
| **PC (escritorio)** | **6,5 / 10** |
| **Celular** | **6 / 10** |

---

## 2. Fortalezas (con evidencia)

1. **Arquitectura clara y portada orientada a tareas.** Las seis tarjetas del inicio («Productos», «Armá tu PC», «¿Qué actualizar?», «Encontrá tu equipo», «Comparar», «¿Primera vez?») cubren las intenciones reales del usuario (`desk-index.png`, `mob-index.png`).
2. **Buscador con sugerencias de calidad.** Muestra foto, categoría y precio, resalta los términos y ofrece «Ver todos los resultados (52)» (`desk-buscar-sugerencias.png`, `mob-buscar-sugerencias.png`). Tolera «ryzen5 5600» sin espacio.
3. **Cuestionario de Encontrá bien resuelto.** Son seis pasos con barra de progreso, «No sé / omitir» en cada paso y atajos de presupuesto ($600.000 … $4.000.000) (`mob-enc-3.png`). El resultado explica por qué recomienda algo y qué falta («Peso: Sin datos… confirmalo con la tienda»). Es honesto.
4. **Alerta de precio con buena validación.** Si apretás Guardar con el campo vacío, avisa: «Escribí un precio en pesos, solo números». Con un valor cargado confirma «Guardado. Te falta que baje $20.000 (3%)» y el producto aparece en Productos → Seguidos (`mob-alerta.png`, `mob-alerta-guardada.png`, `mob-seguidos.png`).
5. **Ficha de producto completa.** Tiene precio en efectivo y con tarjeta, equivalente en dólares (oficial, blue y tarjeta), tienda con reputación y dirección, historial y especificaciones con etiquetas de confianza (`mob-prod-page.png`).
6. **Comparar** permite compartir la comparación con un enlace (la URL lleva `#cat=…&ids=…`). La conclusión es explicada, con «Según el criterio» y «Tené en cuenta», y el selector de prioridad («Jugar / Precio-prestaciones / Menor consumo») es muy entendible (`desk-cmp-1.png`).
7. **Modo oscuro consistente.** Las etiquetas Verificado y Estimado mantienen el contraste (`mob-dark-producto.png`, `desk-dark-comparar.png`).
8. **Accesibilidad básica razonable.** Todos los inputs tienen etiqueta (0 sin label, salvo uno en Actualizar), las imágenes tienen alt y los botones de íconos tienen aria-label («Cambiar a modo oscuro», «Mi lista de compra»). El foco de teclado se ve (outline de 3 px en las tarjetas). Esc cierra el modal y el botón Atrás también lo cierra.
9. **Estados vacíos útiles en Historial y Cuenta.** Explican qué se guarda, dónde y por qué (`mob-historial-uso.png`, `mob-cuenta-uso.png`).

---

## 3. Problemas ordenados por gravedad

### CRÍTICOS

**C1. Al ordenar por «Menor precio» aparecen primero productos sin stock, y la tarjeta no lo indica.**
- Qué hice (PC y celular): busqué «rtx 4060» y elegí Ordenar → Menor precio.
- Qué pasó:
  - El primer resultado, «Gigabyte Aero RTX 4060 $620.202», está **Sin stock**. Recién se ve al abrir la ficha (`desk-ficha1.png`).
  - En las 10 primeras tarjetas no aparece la palabra «stock» en ningún lado.
  - Solo 10 de los 52 resultados tienen stock.
  - El filtro «Solo con stock» está en el lateral a 1277 px de la parte de arriba en escritorio (debajo de unas 30 tiendas) y en celular escondido dentro de «Filtros».
  - En la ficha, la fila de la tienda sin stock se pinta de **verde** (el color de «mejor opción»).
- Impacto: el usuario cree que encontró la más barata, va a la tienda y no la puede comprar. Para un comparador, esto rompe la confianza.
- Mejora: con «Menor precio», mandar los productos sin stock al final, o activar «Solo con stock» por defecto, y mostrar en cada tarjeta un indicador «● Sin stock / ● Con stock / ● A confirmar». En la ficha, no pintar de verde una fila sin stock.
- Alternativa: poner un interruptor visible «Solo con stock» junto a «Ordenar», arriba de los resultados, en lugar del lateral.

**C2. Presupuesto escrito en lenguaje natural mal interpretado, sin aviso.**
- Inicio → «Te armamos la PC» (escritorio). En «Presupuesto máximo» escribí «1,5 millones» y toqué «Ver mi PC».
  - La URL quedó `b=15` y el resultado dice «presupuesto $15… te faltan $1.454.224».
  - No apareció ningún mensaje de validación.
  - «$1.500.000» y «1500000» sí funcionan.
- En el asistente pasa lo mismo: «tengo 1 palo y medio» se interpretó como **$1.000.000** («Con $1.000.000 no encontré un equipo…», `mob-asis-q1.png`).
- Mejora: interpretar «1,5 millones», «1.5M», «1 palo y medio» y «un palo» y repetir lo entendido («Entendimos $1.500.000, ¿es correcto?»). Con valores menores a $10.000, mostrar un error en línea.
- Alternativa: un campo con máscara de miles ($ 1.500.000 mientras se escribe) y los mismos chips de montos del cuestionario de Encontrá.

**C3. El asistente se traba en un bucle y no entiende preguntas básicas.**
Le hice 14 preguntas seguidas en celular y 11 sueltas en escritorio (`t_asis.js`, `t_asis2.js`):
- Después de la primera pregunta con presupuesto, contestó **«Tengo claro el uso. ¿Qué presupuesto aproximado tenés…?»** a:
  - «cuál es la placa de video más barata»
  - «rtx 4060 o rx 7600»
  - «qué fuente necesito para una 4060»
  - «cuánta ram para editar video»
  - «gracias capo»

  Son 5 de 14 respuestas idénticas y sin relación con la pregunta.
- En sesiones nuevas también falló:
  - «me conviene la rtx 4060 o la rx 7600?» → listó **notebooks** con RTX 4060 (`desk-asis-vs.png`).
  - «tengo 1.500.000 para una pc gamer» → «No tengo ese dato y prefiero no inventarlo».
  - «cuál es más rápido el i5 12400f o el ryzen 5 5600» → «No tengo ese dato», aunque el sitio tiene benchmarks.
  - «cuánto sale una notebook para la facu?» → «No tengo ese dato», con más de 1.700 notebooks en el catálogo.
  - «en qué tienda conviene comprar?» → «¿De qué producto querés ver el historial de precio?» (no tiene nada que ver).
  - «gracias capo» → «No tengo ese dato».
- Sí respondió bien:
  - la compatibilidad Ryzen 5 5600 / B450;
  - la fuente para una 4060 (en sesión nueva);
  - el monitor de 144 Hz más barato (con lista);
  - SSD vs disco rígido;
  - «tengo un i5 9400f con una gtx 1060» (lo derivó a Actualizar con los datos cargados);
  - los envíos («no tengo ese dato», honesto).
- Resumen: unas 6 respuestas útiles de 14 en la conversación, y 4 de 11 en sesiones nuevas.
- Impacto: el botón «Asistente» está siempre visible (botón flotante y barra inferior en celular). Un asistente que falla así genera más desconfianza que no tenerlo.
- Mejora:
  - que el estado «esperando presupuesto» se cancele si el próximo mensaje no contiene un número;
  - agregar intenciones para «X o Y / X vs Y» (llevar a Comparar con los dos cargados), «cuánto sale una notebook para…» (llevar a Encontrá con uso y tipo cargados), «tengo $N para una pc gamer» y agradecimientos.
- Alternativa: mientras tanto, marcarlo como «beta», sacarlo de la barra inferior (dejar «Comparar» en su lugar) y mostrar siempre 3 chips de acciones que sí funcionan.

### ALTOS

**A1. Fotos de otro modelo.**
- En la búsqueda «rtx 4060» ordenada por precio, la «Gigabyte Windforce RTX 4060» y la «Gigabyte Gaming RTX 4060» muestran cajas con «GEFORCE RTX 5060» (`desk-buscar-orden.png`, `mob-buscar-orden.png`).
- La «Aero RTX 4060» usa el archivo `…Aero-RTX-4070-12GB-OC-300x300.jpg`.
- Para un usuario no técnico, la foto es la confirmación de «es esto lo que busco».
- Mejora: si el modelo de la foto (por nombre de archivo o texto de la caja) no coincide con el título, usar la foto genérica de la categoría y agregar un aviso «foto ilustrativa».
- Alternativa: priorizar la foto de otra tienda que vende el mismo número de parte, o permitir «Reportar foto incorrecta» desde la tarjeta.

**A2. La relevancia de búsqueda pone primero lo que no se buscó.**
- «rtx 4060» con orden «Más relevante» devuelve:
  1. una **PC armada de $3.775.135**;
  2. una 4060 **Ti** outlet;
  3. una notebook;
  4. recién después, la placa.
- «rtx4060» (sin espacio) trae solo 10 resultados, casi todos notebooks, contra 52 con espacio.
- «gabinete» trae coolers para gabinete en 3.º y 4.º lugar.
- «placa video barata» → 0 resultados.
- Mejora: si la búsqueda es un modelo de componente, priorizar la categoría del componente y separar «Ti / Super». Normalizar «rtx4060» = «rtx 4060». Ignorar palabras como «barata» u «oferta» (o convertirlas en orden por precio).
- Alternativa: mostrar arriba de los resultados la sugerencia «¿Buscás placas de video RTX 4060? (36)», que lleve a la categoría con la búsqueda aplicada.

**A3. El estado vacío de búsqueda es pobre.**
- Con «xyzzy» o «placa video barata», el listado solo dice «Sin resultados.» en gris (`desk-vacio.png`).
- El lateral muestra «CATEGORÍA» vacío.
- Mejora: «No encontramos “…”. Probá con: [rtx 4060] [ryzen 5 5600] [notebook]», ofrecer correcciones, el enlace «Ver todas las categorías» y un botón «Preguntale al asistente».
- Alternativa: buscar de forma más flexible y avisar «Mostramos resultados parecidos».

**A4. Mensajes que se contradicen entre secciones.**
- Productos → «Solo con stock» incluye la «Zotac RTX 4060 Outlet» de NET Gaming. En Comparar, ese mismo producto dice «Stock sin confirmar · Pendiente de verificar» (`desk-dark-comparar.png`), y en el asistente «(stock sin confirmar)».
- El Armado con RTX 4060 dice «No encontré opciones con stock ahora mismo», mientras Productos muestra 10 con stock: las excluye por ser outlet, pero no lo explica.
- En el Armado, AMD e Intel dicen «precio incompleto», así que no hay total.
- Comparar: «el fabricante pide una fuente de 550 W (la otra, 550 W): puede obligarte a cambiar la fuente». Si las dos piden 550 W, la advertencia no tiene sentido.
- La tarjeta única de Encontrá dice «Punto de partida para comparar las otras dos columnas», pero hay una sola columna (`desk-presu-1.png`).
- Encontrá (notebook): «Puede clases virtuales, apuntes y trabajos» (falta el verbo).
- Mejora: un solo estado de stock con tres valores (Con stock / A confirmar / Sin stock) usado igual en todo el sitio. Que «Solo con stock» excluya los «a confirmar», o que lo diga. En el Armado, explicar «Hay 10 con stock, pero son outlet: [Incluir outlet]». Revisar las plantillas de texto con casos de valores iguales y de una sola columna.

**A5. «Armá tu PC – según tu presupuesto» no pide presupuesto.**
- La tarjeta del inicio promete «Piezas compatibles según tu presupuesto» y lleva a `armado.html`, que empieza por «Elegí una placa de video» (con la RTX 5070 preseleccionada) (`mob-armado-1.png`).
- El armado por presupuesto real está en el formulario del inicio y en Encontrá.
- Además, el mismo concepto tiene cuatro nombres: «Armá tu PC» (inicio), «Armado de PC» (menú), «Armar PC» (barra inferior) y «Te armamos la PC» (formulario).
- Mejora: que la tarjeta lleve a `encontra.html` con el tipo «PC de escritorio», o agregar a `armado.html` un tercer modo «Por presupuesto». Unificar los nombres.
- Alternativa: cambiar el texto de la tarjeta a «Elegí una placa o un procesador y te completamos el resto».

**A6. Presupuesto de $1.500.000 para jugar → una sola opción, y sin armado por piezas.**
- El formulario «Te armamos la PC» promete «equipos completos y compatibles», pero devuelve **una única PC armada** (Ryzen 5 5600 + RTX 3060 Ti, $1.454.239) y ninguna alternativa por componentes (`desk-presu-1.png`, `mob-presu-1.png`).
- Sin presupuesto sí aparecen tres columnas (económica, mejor relación, más rendimiento).
- Mejora: siempre mostrar al menos una alternativa por componentes con su total, o explicar por qué no hay («armarla por piezas sale $X, se pasa por $Y»).

### MEDIOS

**M1. Celular: el encabezado ocupa mucho y el menú superior está cortado.**
- El encabezado mide 159 px (17 % de la pantalla) entre logo, 4 botones redondos, buscador y fila de menú. El menú horizontal termina en «Enco» cortado, sin flecha ni degradé que indique que se desliza (`mob-index.png`, `mob-productos.png`).
- El mismo menú está duplicado con la barra inferior.
- En Productos, la primera tarjeta aparece a ~1.030 px (más de media pantalla): encabezado, título, chips de pestañas en 2 filas, Filtros, Ver, Ordenar y el chip de búsqueda.
- Mejora: en celular, sacar la fila de menú superior (ya está la barra inferior) y juntar «Filtros + Ordenar» en una sola fila fija. Pasar las pestañas a un carrusel de una línea.
- Alternativa: encabezado compacto que se oculta al bajar y reaparece al subir.

**M2. Ficha en celular: el precio queda abajo de todo.**
- En `producto.html` (Pixel 7), la foto ocupa casi toda la primera pantalla y el precio aparece recién a ~1.530/2.000 px de la captura; «Ir a la tienda más barata» queda cortado (`mob-prod-page.png`).
- Mejora: foto más chica (máx. 40 % del alto) o precio y botón principal al costado de la foto. Una barra fija abajo con «$720.000 · Ir a la tienda».

**M3. Gráfico de historial de precio ilegible en celular.**
- Los textos de los ejes (precios y fechas) miden **6 px de alto** en celular (medido en el SVG), tanto en claro como en oscuro (`mob-dark-producto.png`).
- El título «Historial de precio» está repetido (encabezado y dentro de la tarjeta).
- Con un solo punto de datos, la línea plana no aporta nada.
- Mejora: textos de al menos 12 px y menos marcas en los ejes. Con pocos datos, mostrar un texto («Precio estable en los últimos 30 días: $720.000») en lugar del gráfico.

**M4. Botones chicos en las tarjetas (celular).**
- Medidos en Pixel 7:
  - ☆ seguir: 28×28 px;
  - «⚖ Comparar»: 90×24 px;
  - «+ Lista»: 57×28 px;
  - en el Armado, ☆ mide 32×26 px y «+» 28×26 px (y «+» sin texto no explica qué agrega);
  - los enlaces de tienda en el Armado miden 15–16 px de alto;
  - los radios del formulario del inicio, 18×18 px (aunque la etiqueta sí es tocable).
- Además, «Comparar» y «+ Lista» se superponen a la foto (`mob-productos.png`).
- Mejora: mínimo 44×44 px (o 40 px con separación). Llevar Comparar y Lista debajo del precio, en una fila.
- Alternativa: un solo botón «⋯» por tarjeta con Seguir / Comparar / Lista.

**M5. Comparar en celular: página eterna.**
- Comparar 2 placas genera una página de ~8.700 px CSS (`mob-cmp-full.png`, partes `mob-cmp-part1/2.png`): cada especificación es una tarjeta que repite los dos nombres completos.
- Los nombres de los chips se cortan («Placa de Video MSI RTX 4060 Ventu…»).
- La conclusión no menciona el precio, que es el dato más importante para el usuario ($720.000 contra $629.900).
- Mejora: tabla de 2 columnas fija con encabezado pegajoso (A / B con color) y «Mostrar solo las diferencias» activado por defecto. Poner precio y stock al principio de la conclusión.
- Alternativa: un resumen de 3 renglones al principio («B es 13 % más barata y rinde 5 % menos»).

**M6. Botón flotante «Guía» que tapa contenido (escritorio y horizontal).**
- Sobre la esquina inferior izquierda tapa:
  - el selector de zona «Todo el país» (`desk-productos.png`);
  - la etiqueta «Presupuesto máximo» del inicio (`desk-index.png`);
  - «Puntuación relativa» en Comparar (`desk-cmp-1.png`);
  - el campo «Mín.» de precio en horizontal (`land-productos.png`).
- Mejora: ocultarlo después de la primera visita o pasarlo al menú de ayuda. Reservar espacio abajo (padding) para los botones flotantes.

**M7. Orden y posición perdidos al volver.**
- En Productos (escritorio): categoría Placas de video, orden «Menor precio», «Solo con stock». Entré a una ficha y volví con Atrás.
- El filtro de stock y la categoría se mantienen (`?cat=placas-de-video&stock=1`), pero **el orden volvió a «Más relevante»** y la página volvió arriba (scrollY 0).
- Mejora: guardar `sort` en la URL y recuperar la posición al volver.

**M8. Detalles técnicos y de jerga para un usuario no técnico.**
- «Pendiente de verificar» aparece en casi todas las especificaciones de PC armadas y notebooks, y genera duda en lugar de ayudar.
- En Actualizar: «Se estima escalando su tabla heredada (RTX 3090 = 100 %, 9 juegos, 2022) con la RTX 3060 12GB como ancla…».
- El procesador más común en Argentina (i5 9400F) «No está en nuestra base de rendimiento», así que el diagnóstico queda a medias.
- Mejora: llevar la metodología a un «¿Cómo lo calculamos?» desplegable y mostrar por defecto una frase simple. Agrupar las etiquetas: un solo aviso «Datos tomados del título de la tienda» por tarjeta, no uno por renglón.

**M9. Inconsistencias de números y nombres.**
- Pestañas «Todos 29385» (sin punto de miles) junto a «29.385 resultados».
- Las pestañas Todos / Bajaron / Subieron no reflejan la búsqueda activa (dicen 29.385 cuando hay 52 resultados).
- En el lateral, la cantidad por tienda es del total del catálogo, no de la búsqueda.
- Placas de video: 879 en Productos y 872 en Comparar.
- Resolución por defecto: 1440p en Comparar y 1080p en el resto.
- Mejora: un mismo formato numérico (es-AR) y contadores que respeten el contexto de la búsqueda.

### BAJOS

- **B1.** `producto.html` sin id no tiene h1 (el texto «No encontramos este producto» es un h2 o similar). Está bien resuelto visualmente (`mob-producto.png`), pero conviene que sea h1 para lectores de pantalla.
- **B2.** No hay enlace «Saltar al contenido»: con teclado, el primer Tab va al logo y hacen falta 12 Tab para llegar al contenido del inicio. El outline de los enlaces del encabezado es el del navegador (1 px auto), poco visible sobre el degradé.
- **B3.** Al abrir el modal rápido de producto, el foco queda en la tarjeta de atrás (no pasa al modal). Esc y Atrás sí lo cierran.
- **B4.** «Tiendas» y «Preguntas frecuentes» no están en el menú principal de escritorio (solo en el pie de página). La página Tiendas mide 15.600 px en escritorio y no tiene buscador ni índice.
- **B5.** El ícono de reloj del encabezado («Mi historial») son armados y comparaciones, no productos vistos ni precios. Un usuario lo asocia a «historial de precios». Mejor llamarlo «Mis armados».
- **B6.** Horizontal en celular: no hay barra inferior (bien), pero los botones flotantes «Guía» y «Asistente» tapan contenido y el encabezado ocupa 94 de 360 px (`land-productos.png`).
- **B7.** En modo oscuro, el encabezado translúcido deja ver el texto que pasa por detrás («Memoria de video» se lee debajo del logo, `desk-dark-comparar.png`). Conviene más opacidad.
- **B8.** «Placa de video más barata» (asistente) devuelve una GT 210 de 1 GB. Es técnicamente correcto pero inútil para jugar. Conviene agregar «para jugar, la más barata que sirve es…».

---

## 4. Sugerencias y alternativas (resumen por tema)

| Tema | Propuesta principal | Alternativa |
|---|---|---|
| Stock | Indicador de stock en cada tarjeta; sin stock al final con «Menor precio» | «Solo con stock» activo por defecto, con interruptor junto a Ordenar |
| Presupuesto | Interpretar «1,5 millones / 1 palo y medio» y confirmar lo entendido | Campo con máscara de miles y chips de montos |
| Asistente | Cancelar el estado de presupuesto si no hay número; intenciones «X vs Y», «notebook para…», «tengo $N» | Etiqueta «beta» y sacarlo de la barra inferior hasta que mejore |
| Fotos | Descartar fotos cuyo modelo no coincide; usar foto genérica | Botón «Reportar foto incorrecta» en la tarjeta |
| Búsqueda | Priorizar la categoría del componente; normalizar «rtx4060» | Sugerencia «¿Buscás placas RTX 4060? (36)» arriba de los resultados |
| Celular | Sacar la fila de menú superior, juntar Filtros y Ordenar en una barra fija, precio en la primera pantalla | Encabezado que se oculta al bajar |
| Comparar (celular) | Tabla de 2 columnas, «solo diferencias» por defecto, precio en la conclusión | Resumen de 3 renglones arriba |
| Consistencia | Un solo nombre para «Armar PC» y un solo estado de stock en todo el sitio | Glosario visible desde la Guía |

---

## 5. Los 5 cambios que haría primero

1. **Mostrar el stock en cada tarjeta y no premiar lo que no se puede comprar.** Con «Menor precio», los sin stock van al final; «Solo con stock» queda visible junto a Ordenar. (C1)
2. **Arreglar el asistente.** Que el estado de presupuesto no secuestre la conversación, interpretar «palo / millones» y cubrir «X o Y», «notebook para la facu» y «tengo $N para una PC». Si no se llega, bajarlo a «beta» y sacarlo de la barra inferior. (C3, C2)
3. **Interpretar y confirmar el presupuesto en todos los formularios** («1,5 millones» → $1.500.000, con eco «Entendimos…») y bloquear valores absurdos. (C2)
4. **Limpiar la confianza visual: fotos de otro modelo, contradicciones de stock y textos incoherentes** («la otra, 550 W», «otras dos columnas», «Puede clases…»). (A1, A4)
5. **Compactar el celular:** encabezado sin fila de menú duplicada, Filtros y Ordenar en una barra fija, precio y botón principal de la ficha en la primera pantalla, botones de 44 px, ejes del gráfico de 12 px y «Guía» que no tape contenido. (M1–M4, M6)
