# Juez 5 — Producto, mercado, contenido, confianza y modelo de negocio
**Sitio:** https://kyranohard.com.ar (KyraNoHard) · **Fecha de la evaluación:** 5–6/12/2026
**Método:** navegación con Playwright en PC (1366×800) y celular (Pixel 7), capturas en `/tmp/juez5/` (todas de esta ronda), lectura de los datos públicos en vivo (`/data/meta.json`, `/data/products.json`, `/data/config.json`, sitemaps), lectura del código en `/home/claude/kyra` (solo lectura) y búsqueda web de competencia y normativa.

---

## 1. Veredicto

KyraNoHard es, en ejecución y honestidad, **uno de los comparadores de hardware más cuidados que vi en Argentina**: etiquetas de confiabilidad de datos («Verificado / Benchmark / Estimado / Pendiente»), reputación de tiendas con fuente y fecha, avisos de dato viejo y de precio raro, historial, armado, cuestionarios y términos claros. La ficha de producto es muy buena.

El problema es que **llega tarde a un mercado lleno** (encontré al menos 7 comparadores locales que hacen lo mismo, varios con más tiendas) y **no tiene ninguna diferencia que se entienda en 5 segundos**. Además tiene tres agujeros de negocio serios: **no mide nada** (no hay analítica), **no se sabe quién está detrás** (sin titular ni correo) y **repite «cuotas sin interés» de las tiendas cuando casi nunca lo son**, que es justo el tipo de dato que un comparador honesto debería corregir. Y el 83 % del catálogo está en una sola tienda, o sea que en la mayoría de las fichas no hay nada que comparar.

Hacer una app nativa ahora sería un error de prioridades. Ya tiene PWA. Primero hay que ganar tráfico y retención en la web.

| Dimensión | Nota (1–10) | Comentario corto |
|---|---|---|
| Propuesta de valor | **5** | Lindo, pero genérico: «Hardware al mejor precio, sin vueltas» lo dice cualquiera. En la portada no aparece ni un número (tiendas, productos) ni un precio. |
| Confianza | **6** | Metodología excelente y transparente, pero es anónimo: sin titular, sin correo, el contacto es GitHub y muestra «cuotas sin interés» que legalmente no lo son. |
| Competitividad | **4** | 31–33 tiendas activas contra 73 (BuscaHard) y 50 (PCompara). Le faltan Venex y Fullh4rd (lo bloquean). Varias de sus funciones ya las tienen otros. |
| Contenido / SEO | **5** | 14 guías por categoría bien hechas, pero las 29.385 fichas tienen el mismo título en el HTML, no hay comparativas «X vs Y» ni notas, y hay errores visibles. |
| Retención | **4** | Hay cuentas y avisos, pero no newsletter, canal ni comunidad (los enlaces están en `null`), y sin analítica no se sabe si alguien vuelve. |
| Potencial de negocio | **4** | Afiliados en hardware pagan poco (ML: 4 % en computación). Sin tráfico medido, hoy no hay nada que vender. |
| Sentido de la app | **3** | Una PWA cubre el 90 %. Una app nativa solo se justifica por avisos push, y eso se puede hacer con Web Push. |

**Nota global: 4,5/10 como negocio, 7,5/10 como producto técnico.**

---

## 2. Evidencia principal (lo que medí)

### 2.1 Cobertura (datos en vivo, 5/12/2026 13:24 UTC)
- `meta.json` lista **39 tiendas**. **6 fallan o están ocultas**: Venex (403, 16,7 días sin datos, oculta), Fullh4rd (403, oculta), Try (403, 37 días, oculta), The Gamer Shop (oculta, 16,7 días), Katech (403, 0 productos) y HardCore (0). La guía de placas de video dice «**32 tiendas**».
- **29.385 productos agrupados y 42.794 ofertas.** **24.489 grupos (83 %) tienen una sola tienda.** Solo 4.896 se pueden comparar de verdad y apenas 1.209 están en 5 tiendas o más. El número grande («29.385 resultados») infla la percepción de cobertura.
- Por categoría: la más grande es «Otros» (2.809). Procesadores tiene apenas 410 productos y placas de video 879, justo las categorías que más se buscan.
- Stock: 4.451 ofertas (10 %) con «stock sin confirmar».
- **Falta media Argentina del retail:** Mercado Libre, Frávega, Musimundo, Garbarino, Cetrogar, Megatone, On City y Coto/Carrefour en notebooks y monitores. En hardware gamer faltan, entre otros, Venex y Fullh4rd (bloqueadas), Gamer Factory (descartada), Ignatech, Black, Compel, 710 Technology, Space y Portal Tech. Varias de estas sí las tienen los competidores (ver §3).
- **Peso de esa falta:** para componentes de PC, las tiendas gamer cubren la mayor parte. Pero para **notebooks, monitores y periféricos** (que son el 50 % del catálogo de Kyra) el comprador promedio mira Mercado Libre y las cadenas de electro primero. Sin ML, el usuario igual tiene que abrir ML para comparar, y eso le quita el motivo de usar el comparador.

### 2.2 Cuotas: el hallazgo más delicado
- El **24,8 %** de las ofertas tiene cuotas. En la ficha de la RTX 5060 Ti, **13 de 14 tiendas dicen «consultar»**. La promesa de «compará cuotas» se cumple poco.
- **9.292 ofertas dicen «sin interés». En 9.206 (99,1 %) la suma de las cuotas supera el precio de contado en más del 2 %.** La mediana del precio de lista/tarjeta contra el de contado es **+33 %** y el percentil 90 es +54 %. Ejemplo: Integrados Argentinos, RTX 5060 Ti a $1.118.127 de contado, «6 cuotas sin interés de $248.473», que suman $1.490.838 (+33 %). Otro: auriculares Redragon H120 en Slot One, «12 cuotas sin interés» que suman un 54 % más que el contado.
- La normativa dice que **no se puede usar la frase «sin interés» cuando el costo de la financiación se traslada al precio**, y que se considera así «cuando el precio de contado sea inferior a la sumatoria del valor de las cuotas» ([Res. SC 240-E/2017, Boletín Oficial](https://www.boletinoficial.gob.ar/detalleAviso/primera/160576/20170328); [Res. 51/2017](https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-51-2017-271185/texto)). En comercio electrónico además hay que informar el **CFT** ([Precios transparentes, Derecho Fácil](https://www.argentina.gob.ar/justicia/derechofacil/leysimple/precios-transparentes)), y la [Res. SIyC 4/2025](https://www.boletinoficial.gov.ar/detalleAviso/primera/319787/20250117) exige precio de contado, cuotas y CFT cuando se exhiben precios financiados.
- Kyra no vende, así que la obligación principal es de la tienda. Pero al **reproducir textualmente «sin interés»** se vuelve vocero de una publicidad engañosa, y eso **contradice su propio sello de «Precios sin maquillaje»**. Lo bueno es que esto es una **oportunidad de diferenciación enorme** (ver §5).
- En el listado de celular, la tarjeta muestra el precio de lista tachado al lado del de contado (por ejemplo «$106.660 ~~$107.782~~»). Visualmente parece «oferta», cuando en realidad es la diferencia contado/tarjeta.

### 2.3 Propuesta de valor y primer uso
- **PC** (`pc_index.png`): el título «Hardware al mejor precio, sin vueltas» y seis botones de igual peso. No hay buscador destacado en el hero (está arriba, chico), ni ningún número de confianza («33 tiendas, actualizado hace 1 h»), ni un producto o precio. El cuestionario «¿No sabés qué comprar?» aparece recién debajo.
- **Celular** (`cel_index.png`): la primera pantalla entera son 6 tarjetas apiladas. **No se ve ni un precio ni un producto** sin scrollear, y el menú superior queda cortado («Enco…»).
- **Ficha en celular** (`cel_producto_html_id_gvn506teaglemaxoc8gd.png`): la foto ocupa casi toda la pantalla y el botón «Ir a la tienda más barata» queda debajo del pliegue. Lo que importa (la tabla de tiendas) arranca dos pantallas más abajo.
- **Bajas de precio en la portada**: la primera es «SSD 512Gb Copious de $199.999 a $102.999 (-48,5 %)», una marca desconocida con un «precio anterior» poco creíble. La segunda es un producto OUTLET (caja abierta). Mostrar eso como vidriera **le quita credibilidad** a la detección de precios raros que el sitio dice tener. PCompara, en cambio, etiqueta «oferta real vs. inflada» ([pcompara.com](https://pcompara.com/)).
- Tono: claro, rioplatense y honesto. Bien. Hay errores de concordancia generados automáticamente («**Los** placas de video», «Ver, filtrar y ordenar **todos los** placas de video»).

### 2.4 Confianza
- Lo bueno: términos claros (gratis, «ningún pago cambia el orden»), privacidad detallada (Supabase/Brevo, transferencia al exterior), reputación de Google Maps con fecha y advertencias («pocas opiniones»), cómo se lee cada tienda, robots.txt respetado y un identificador de bot. Está muy por encima del promedio del rubro.
- Lo malo:
  - **Anónimo.** `config.json` tiene `"titular": null` y `"contact_email": null`. Términos, privacidad y contacto dicen «todavía no hay un correo propio del sitio» y mandan a **GitHub** (que requiere cuenta y es público). Un comprador común no sabe qué es GitHub y una tienda no va a pedir cosas por ahí. Para un sitio que **guarda cuentas con correo y contraseña**, la Ley 25.326 exige un responsable identificable y un canal para ejercer derechos.
  - **Inconsistencias visibles**: en `tiendas.html`, Gezatek figura «no disponible: la tienda respondió HTTP 429», pero `meta.json` dice ok con 431 productos. Katech figura como conexión «completa» y «sin datos ahora». La guía dice 32 tiendas, la portada no dice ninguna y el filtro muestra otra cantidad.
  - **Clasificación**: en la guía de **placas de video**, la sección «Bajaron de precio» muestra **dos notebooks HP Victus**. Productos muy visibles en la página que más tráfico debería traer.

### 2.5 SEO y contenido
- Hay sitemaps (12 páginas, 14 guías y **29.385 fichas**). Las guías `precios-*.html` traen HTML con contenido real, canonical y JSON-LD. Eso está bien hecho.
- **Las 29.385 fichas son `producto.html?id=…` y se arman con JavaScript.** En el HTML que reciben Google y WhatsApp todas tienen **el mismo `<title>` y la misma descripción y og:title («Producto · KyraNoHard»)**. Comprobado con curl. Consecuencias:
  1. Google puede tratarlas como duplicadas y renderizar pocas. El grueso del potencial orgánico («rtx 5060 ti precio argentina») queda en manos de competidores con páginas estáticas, como pcompara.com/placas-de-video o las comparativas de comparador-hardware.com.ar.
  2. **Al compartir una ficha por WhatsApp, la vista previa dice «Producto · KyraNoHard»** con la imagen genérica. Eso mata el crecimiento boca a boca, que en Argentina pasa por WhatsApp.
- Falta contenido de intención alta: «mejor placa de video calidad-precio [mes]», «PC gamer por $1.000.000 / $1.500.000 / $2.000.000» como páginas estáticas que se actualizan, «RTX 5060 vs RX 9060 XT», «¿conviene comprar ahora o esperar?» (con el historial), «dónde comprar hardware seguro», cómo calcular cuotas y CFT, y guías de compatibilidad (AM4/AM5, DDR4/DDR5). Competidores como [comparador-hardware.com.ar](https://www.comparador-hardware.com.ar/comparativa) y [mejorescompras.com.ar](https://mejorescompras.com.ar/componentes-de-pc/mejor-placa-de-video-argentina-2026) ya lo hacen.

### 2.6 Retención
- Existen: lista de compra local, «Seguir precio», cuentas (Supabase **activado**) y avisos por mail (Brevo).
- No existen: `email_form_url: null` y `whatsapp_channel_url: null`, o sea **ni newsletter ni canal de WhatsApp**. Tampoco Discord, ni Web Push, ni resumen semanal en marcha. BuscaHard ya tiene un **canal de ofertas en WhatsApp** ([buscahard.com.ar](https://buscahard.com.ar/)) y HardSeek un Discord ([hardseek.net](https://hardseek.net/ar)).
- **Sin analítica** (`analytics_id: null`). No hay ninguna forma de saber visitas, búsquedas sin resultado, clics a tiendas ni retención. **Sin eso no se puede monetizar ni priorizar nada.**

### 2.7 Costos y escalabilidad (para alguien que no programa)
- Hoy el costo es casi cero: GitHub Pages/Actions, Cloudflare, Supabase y Brevo gratis, más el dominio.
- Riesgos: (1) **Brevo gratis = 300 correos por día**; con unos cientos de seguidores activos, los avisos se cortan. (2) El plan gratis de Supabase **pausa proyectos inactivos** y tiene límites. (3) El scraping es frágil: 6 de 39 tiendas caídas en este momento y cada cambio de HTML rompe un lector. El dueño depende de pedirle arreglos a una IA. (4) La actualización completa ya roza el límite de tiempo de las Actions (NET Gaming exige 5 s entre pedidos). **Sumar tiendas grandes como ML o Frávega por scraping no escala**: hace falta la API o feeds.

---

## 3. Competencia (con fuentes)

| Sitio | Tiendas | Diferenciales | Lo que Kyra hace mejor | Lo que hacen mejor que Kyra |
|---|---|---|---|---|
| **BuscaHard** — [buscahard.com.ar](https://buscahard.com.ar/) | **73** | Canal de ofertas por WhatsApp, «Sumá tu tienda / Costos y planes» (modelo B2B), armado | Datos técnicos verificados, reputación con fuente, cuestionarios | Más del doble de tiendas (incluye Venex, Full H4rd, Try, Black, Compel, 710 Technology), canal de WhatsApp, modelo de ingresos con tiendas |
| **PCompara** — [pcompara.com](https://pcompara.com/) | **50** (14k productos) | «Oferta real vs. inflada», precio en dólar oficial/MEP/blue, alertas con precio objetivo, blog, firma identificable («Hecho en Argentina por Wild Ideas») | Etiquetas de verificación de specs, «¿Qué actualizar?», «Encontrá tu equipo» | Detección de descuentos inflados como mensaje principal, catálogo más limpio, más tiendas, una empresa detrás |
| **Comparador Hardware AR** — [comparador-hardware.com.ar](https://www.comparador-hardware.com.ar/) | «Más de 30» (46 en el filtro) | Suma el **envío** por tienda, comparativas X vs Y, guías por presupuesto, analítica con consentimiento, **afiliados y patrocinios rotulados** | Asistente, cuestionarios, reputación | Costo final con envío, contenido SEO de comparativas, transparencia comercial ya implementada |
| **KuroGamer** — [kurogamer.com](https://kurogamer.com/) | 34+ | «Catálogo canónico» (una ficha por número de parte), efectivo vs lista, alertas por correo | Transparencia de datos | Agrupación por número de parte como argumento central, incluye Venex/Fullh4rd/Gamer Factory |
| **Elsuperhard** — [elsuperhard.com](https://www.elsuperhard.com/) | ~8 | Cuotas, historial, favoritos | Mucha más cobertura y funciones | Portada más simple, con buscador como protagonista |
| **HardSeek** — [hardseek.net/ar](https://hardseek.net/ar) | 26 | LATAM, Discord, cupones, builds | Frescura (HardSeek mostraba «actualizado hace 32 d») | Comunidad (Discord), cupones |
| **BestGaming** — [bestgaming.com.ar](https://bestgaming.com.ar/) | n/d | Outlet, blog, **donaciones**, espacios patrocinados | Confianza de datos | Monetización ya probada (patrocinios, donaciones) |
| **Mercado Libre** | — (marketplace) | Es donde empieza la búsqueda de muchos argentinos; programa de afiliados con **4 % en computación** ([ML ayuda 27913](https://www.mercadolibre.com.ar/ayuda/27913)) | Neutralidad, comparación entre tiendas | Confianza de pago (Mercado Pago, compra protegida), envíos, catálogo gigante |
| **PCPartPicker** | No cubre Argentina; un hilo de su foro pide sumar Compra Gamer, Venex, Maximus, etc. ([foro PCPP](https://pcpartpicker.com/forums/topic/487555-more-countries)) | Compatibilidad, builds públicos, comunidad | Precios locales | Builds compartibles con URL linda, comunidad global |
| **Comunidades** | r/PcGamerArgentina (~10–11 mil miembros) ([reddit](https://www.reddit.com/r/PcGamerArgentina/about)), grupos de Facebook como «PC Gamers Argentina» ([fb](https://www.facebook.com/groups/1482312995375273)) | Consejos humanos («armame una PC con 1,2M») | — | Confianza social. Son **canal de adquisición**, no competencia. |

**Conclusión de competencia:** el mercado de «comparador de hardware argentino» está **saturado y sin diferenciación**. Lo que nadie hace bien todavía, y que Kyra tiene base para hacer, es: (a) **costo real de cada forma de pago** (contado vs. cuotas con CFT/recargo calculado), (b) **recomendación guiada para no expertos** («Encontrá tu equipo», «¿Qué actualizar?») con datos verificados y (c) **transparencia total de datos**. Esa tiene que ser la posición, no «otro comparador más».

---

## 4. Problemas por gravedad

### Críticos
1. **Sin analítica.** No se puede saber nada del uso. *Mejora:* activar una analítica sin cookies (Cloudflare Web Analytics, gratis, ya está detrás de Cloudflare) y medir búsquedas, clics «Ir a la tienda» por tienda y retorno. *Alternativa:* GA4 con el aviso de cookies que ya está previsto en `config.json`, o Plausible/Umami.
2. **Reproduce «cuotas sin interés» que no lo son (99,1 % de los casos).** *Mejora:* no mostrar la frase de la tienda. Mostrar «6 cuotas de $248.473 · total $1.490.838 · **+33 % vs. contado**», calcular el CFT/TEA estimado y ordenar por «costo total en cuotas». *Alternativa mínima:* poner «la tienda lo llama sin interés» y al lado el recargo, más un tooltip que explique la Res. 240/2017.
3. **Anonimato.** Sin titular ni correo, y contacto solo por GitHub. *Mejora:* correo propio (por ejemplo contacto@kyranohard.com.ar con Cloudflare Email Routing, gratis), nombre o razón social del responsable en privacidad y términos, y un formulario de contacto. *Alternativa:* si no quiere usar su nombre, un monotributo o marca registrada y un «Quiénes somos» con la historia del proyecto.
4. **Fichas de producto sin título propio en el HTML** (SEO y vista previa de WhatsApp). *Mejora:* generar cada ficha como página estática (`/p/rtx-5060-ti-gigabyte-eagle-max-oc.html`) con título, descripción, og:image y JSON-LD Product/AggregateOffer, al menos para los ~4.900 productos que están en 2 tiendas o más. *Alternativa:* un Cloudflare Worker que inyecte title/og según el `id`.

### Altos
5. **El 83 % del catálogo está en una sola tienda.** *Mejora:* priorizar en la portada, el orden por defecto y el sitemap los productos comparables. Mostrar «comparado en N tiendas» como filtro por defecto (≥2) y bajar «Otros», «Redes» y «Cables» a segundo plano. *Alternativa:* mejorar el cruce por número de parte en las tiendas grandes antes de sumar tiendas nuevas.
6. **Cobertura menor que la de los rivales y tiendas clave bloqueadas** (Venex, Fullh4rd, Try). *Mejora:* escribirles a esas tiendas ofreciendo tráfico medible (requiere el punto 1) y pidiendo un feed. *Alternativa:* sumar tiendas con API WooCommerce/Tiendanube públicas, que son las más estables, y ML vía su API o afiliados solo para notebooks, monitores y periféricos.
7. **Portada sin propuesta concreta.** *Mejora:* título con diferencial y número, por ejemplo «Precios reales de hardware en 33 tiendas argentinas: contado, cuotas y cuánto te cuesta financiar», el buscador grande en el centro, debajo un bloque de «ofertas reales de hoy» filtradas y 3 accesos, no 6. *Alternativa:* en celular, que la primera pantalla sea buscador + 4 ofertas reales, y los accesos en la barra inferior (que ya existe).
8. **Vidriera de «bajas» con ofertas sospechosas** (marca desconocida −48,5 %, outlet). *Mejora:* exigir para la portada ≥2 tiendas, que el precio previo se haya mantenido N días (como el «oferta real» de PCompara), excluir outlet y marcas sin reputación. *Alternativa:* separar «Bajas verificadas» de «Bajas sin confirmar».
9. **Errores visibles de clasificación y texto** (notebooks en la guía de placas de video, «Los placas de video», estados contradictorios en Tiendas). *Mejora:* concordancia de género por categoría en `scripts/guias.py` y una regla para que la guía use solo productos de su categoría. Unificar el estado de tienda desde `meta.json`. *Alternativa:* una revisión humana semanal de las 14 guías con una lista de control.

### Medios
10. **El precio tachado de lista parece una oferta.** *Mejora:* rotularlo «Tarjeta $X / Contado $Y (−10 %)» en lugar de tacharlo.
11. **Ficha en celular: la foto empuja el botón y la tabla.** *Mejora:* foto de 40 % del alto, precio + «Ir a la tienda» + «Seguir precio» visibles en la primera pantalla, y botón fijo abajo.
12. **Retención sin canal.** *Mejora:* activar el resumen semanal (ya programado) y un canal de WhatsApp. *Alternativa:* Telegram, que permite bots gratis y automáticos, a diferencia de WhatsApp.
13. **Límites de Brevo/Supabase.** *Mejora:* agrupar avisos en un correo diario por usuario y monitorear el uso. Presupuestar USD 25/mes cuando haya más de 300 usuarios con avisos.
14. **Envío no incluido.** comparador-hardware ya suma el envío por tienda. *Mejora:* al menos «envío gratis desde $X» por tienda (dato manual en `stores.json`) y un costo estimado por código postal en la lista de compra.

### Bajos
15. Menú superior cortado en celular («Enco…»). Íconos sin texto en el encabezado (luna, reloj, persona, carrito) que confunden: el carrito es la «lista», no una compra.
16. La «guía rápida» compite con el asistente y con el botón «Guía» flotante: hay tres ayudas superpuestas.
17. Términos: falta aclarar la cotización del dólar como referencia y la fuente (DolarApi), y que el «Benchmark» de FPS es orientativo.

---

## 5. Sugerencias estratégicas y alternativas

**Posicionamiento recomendado:** *«El comparador que te dice cuánto te cuesta de verdad.»* Tres pilares que hoy ningún rival junta:
1. **Costo real del pago**: contado vs. cada plan de cuotas, con recargo y CFT estimado, «mejor tienda si pagás en 6 cuotas» y aviso «esta tienda dice sin interés pero cobra +33 %». Además es contenido con potencial de prensa y redes («el 99 % de las cuotas sin interés de hardware no lo son»).
2. **Para el que no sabe**: «Encontrá tu equipo» y «¿Qué actualizar?» como protagonistas, con resultados compartibles con URL y vista previa linda.
3. **Datos honestos**: «oferta real», precio histórico mínimo y confianza de cada dato (ya lo tiene, hay que venderlo).

*Alternativa de nicho:* enfocarse solo en **armado de PC** (el PCPartPicker argentino: builds públicos, compatibilidad, «esta build hoy cuesta X en Y tiendas») y dejar de competir en «comparar todo». *Otra alternativa:* asociarse o fusionarse con un competidor que ya tenga tráfico (por ejemplo, ofrecer el motor de specs verificadas y cuestionarios a BuscaHard o PCompara).

**Monetización ética (en orden):**
| Opción | Potencial | Riesgo para la confianza | Cómo mitigarlo |
|---|---|---|---|
| Afiliados con tiendas propias (acuerdo directo de CPA/CPC) | Medio | Que parezca que ordena según quién paga | Rotular «enlace con comisión», orden siempre por precio y publicar la lista de acuerdos (como comparador-hardware) |
| Afiliados de Mercado Libre | Bajo: 4 % directa y 2 % indirecta en computación, pago a 60 días, requiere monotributo ([ML](https://www.mercadolibre.com.ar/ayuda/27913); [Hotmart](https://hotmart.com/es/blog/afiliados-mercado-libre)) | Bajo si se rotula | Solo como una tienda más en la tabla |
| Plan B2B para tiendas (feed prioritario, panel de estadísticas de clics, ficha verificada) | **El más alto y estable** (BuscaHard ya publica «Costos y planes») | Alto si afecta el orden | Vender **datos y herramientas**, nunca posición. Destacados separados y rotulados «Patrocinado». |
| Publicidad (AdSense) | Bajo con poco tráfico, ensucia la experiencia en celular | Medio | Solo después de 50k visitas/mes y fuera de la tabla de precios |
| Donaciones (Cafecito) | Bajo | Nulo | Útil desde el día 1 para cubrir el dominio y Brevo |

**La app:** hoy **no se justifica una app nativa**. Ya hay PWA (`manifest.webmanifest`, `sw.js`), sin costo de tiendas de apps (USD 25 Google Play y USD 99/año Apple), sin revisiones y sin mantener dos códigos. Lo que justificaría una app:
- **Avisos push de baja de precio con precio objetivo** (esto se puede hacer con Web Push en Android y en iPhone si la PWA se instala, iOS 16.4+).
- **Escáner de código de barras o de caja en el local** para ver si el precio de la góndola es bueno (útil en Galería Jardín, por ejemplo). Es interesante pero de nicho.
- **Widget** de «mi lista hoy cuesta $X».

*Recomendación:* empaquetar la PWA con TWA/Bubblewrap para Play Store solo cuando haya más de 1.000 usuarios con avisos activos. Dejar iPhone para después.

---

## 6. Hoja de ruta de 90 días

**Días 1–15: medir y dar la cara**
- Cloudflare Web Analytics y eventos de clic «Ir a la tienda» (contador simple en un Worker o parámetros UTM).
- Correo propio, titular o responsable en privacidad y términos, y una página «Quiénes somos».
- Corregir: notebooks en la guía de GPU, concordancias («Las placas»), estados contradictorios de tiendas y la vidriera de bajas (≥2 tiendas, sin outlet).
- Cambiar «sin interés» por «N cuotas de $X · total $Y · +Z % vs. contado».

**Días 16–45: diferencial y SEO**
- Lanzar el **«Costo real de las cuotas»**: columna de recargo y CFT estimado, orden por costo en cuotas y página explicativa. Publicar el dato «X % de las cuotas sin interés no lo son» en Reddit/Twitter con la metodología.
- Fichas estáticas con título, og y JSON-LD para los ~4.900 productos comparables, y vista previa de WhatsApp correcta.
- Nueva portada: buscador central, número de tiendas y hora de actualización, ofertas reales y 3 accesos.
- 10 páginas de contenido: «PC gamer por $1M / $1,5M / $2M / $3M (actualizada a diario)», 4 comparativas X vs Y de las más buscadas y «¿Conviene comprar ahora?».

**Días 46–75: retención**
- Activar el resumen semanal por correo y un canal de WhatsApp o Telegram con «bajas reales de la semana».
- Avisos con **precio objetivo** y Web Push en la PWA.
- Builds compartibles con URL y vista previa, y botón «Pedir opinión en r/PcGamerArgentina» con la lista formateada.
- Participar como persona (no spam) en Reddit y grupos de Facebook respondiendo «armame una PC con X» con builds de Kyra.

**Días 76–90: negocio y cobertura**
- Con 60 días de datos de clics: escribir a 10 tiendas (empezando por Venex, Fullh4rd y Try) con «te mandamos N clics/mes», pidiendo un feed o autorización, y probar acuerdos de CPA rotulados.
- Sumar afiliados de ML solo para notebooks, monitores y periféricos, rotulados.
- Cafecito para donaciones.
- Revisar métricas: visitas orgánicas, % de usuarios que vuelven, clics por visita y suscriptores. **Decidir la app recién acá**, con datos.

**Metas sugeridas a 90 días:** 5.000 visitas orgánicas/mes, 300 suscriptores a avisos o canal, 8 % de clics a tienda por visita y 2 tiendas con feed o acuerdo.

---

## 7. Fuentes
- Competidores: [BuscaHard](https://buscahard.com.ar/), [PCompara](https://pcompara.com/) y [su guía de placas](https://pcompara.com/placas-de-video), [Comparador Hardware AR](https://www.comparador-hardware.com.ar/) y [comparativas](https://www.comparador-hardware.com.ar/comparativa), [KuroGamer](https://kurogamer.com/), [Elsuperhard](https://www.elsuperhard.com/), [HardSeek](https://hardseek.net/ar), [BestGaming](https://bestgaming.com.ar/), [MejoresCompras](https://mejorescompras.com.ar/componentes-de-pc/mejor-placa-de-video-argentina-2026), [Frávega placas de video](https://www.fravega.com/l/informatica/gaming-pc/placas-de-video/), [foro PCPartPicker «More countries»](https://pcpartpicker.com/forums/topic/487555-more-countries).
- Comunidades: [r/PcGamerArgentina](https://www.reddit.com/r/PcGamerArgentina/about), [PC Gamers Argentina (Facebook)](https://www.facebook.com/groups/1482312995375273).
- Afiliados de ML: [porcentajes por categoría](https://www.mercadolibre.com.ar/ayuda/27913), [términos](https://www.mercadolibre.com.ar/ayuda/30228), [anuncio 2026](https://news.mercadolibre.com/programa-de-afiliados-y-creadores-argentina-2026), [Hotmart: requisitos y tabla](https://hotmart.com/es/blog/afiliados-mercado-libre).
- Normativa: [Res. 51/2017](https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-51-2017-271185/texto), [Res. 240-E/2017](https://www.boletinoficial.gob.ar/detalleAviso/primera/160576/20170328), [Res. SIyC 4/2025](https://www.boletinoficial.gov.ar/detalleAviso/primera/319787/20250117), [Res. 446/2025](https://www.boletinoficial.gob.ar/detalleAviso/primera/333879/20251103), [Precios transparentes (Derecho Fácil)](https://www.argentina.gob.ar/justicia/derechofacil/leysimple/precios-transparentes), [Ley 24.240 art. 36](https://www.argentina.gob.ar/normativa/nacional/ley-24051-638/actualizacion).
- Evidencia propia: capturas `/tmp/juez5/pc_*.png` y `/tmp/juez5/cel_*.png`, y datos `/tmp/juez5/products.json` (descargado el 5/12/2026 de https://kyranohard.com.ar/data/products.json).

*Nota legal: esto es un análisis general de producto, no un asesoramiento jurídico. Antes de monetizar conviene una consulta con un abogado de defensa del consumidor y datos personales.*
