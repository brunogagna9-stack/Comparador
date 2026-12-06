# Juez 2 · Experiencia de app móvil (PWA), rendimiento y publicación como app

Sitio evaluado: https://kyranohard.com.ar (en vivo, 5–6/12/2026). Código: /home/claude/kyra/site (solo lectura).
Herramientas: Playwright 1.56 con Chromium (Pixel 7, Galaxy S9+, iPhone SE, iPhone 15, iPad Mini emulados), CDP (CPU ×4, red 1,6 Mbps / 150 ms), Lighthouse 12 (instalado en /tmp/juez2/lh, corrió bien).
**WebKit no está instalado** (en /opt/pw-browsers solo hay Chromium), así que lo de iPhone es emulación de pantalla con Chromium más revisión del código: no reproduce el motor de Safari.
Todas las mediciones son de esta ronda. Scripts y capturas en /tmp/juez2/.

## Veredicto

Como PWA en Android está bastante bien hecha: se puede instalar sin errores, tiene barra inferior, el «atrás» del sistema cierra las ventanas y funciona sin conexión con aviso. Para publicarla como app faltan tres cosas:
1. **No existe `/.well-known/assetlinks.json`** (da 404). Sin ese archivo, una TWA de Play Store se abre con barra de URL, como si fuera Chrome.
2. **Los primeros usos con datos lentos son pesados**: buscar por primera vez tarda unos 9 s y Armar PC o Encontrá tardan unos 8 s en tener datos.
3. **El caché del teléfono crece sin control**: más de 27 MB después de una sesión normal.

En iPhone la experiencia es aceptable pero limitada por iOS. La App Store hoy es inviable tal como está la app.

| Área | Nota (1–10) |
|---|---|
| Android PWA | **8** |
| iPhone («Agregar a inicio») | **6,5** |
| Rendimiento móvil | **6,5** |
| Listo para Play Store (TWA) | **4** |
| Listo para App Store | **2** |

## Fortalezas (medidas)

- **Se puede instalar**: `Page.getInstallabilityErrors` da `[]` y el manifiesto no tiene errores. Está completo: `id`, `scope`, `start_url`, `display: standalone`, `lang es-AR`, íconos 192/512 normales y *maskable*, SVG, 4 atajos y 4 capturas (3 de celular y 1 de escritorio). Eso habilita la instalación «rica» de Chrome con capturas.
- **Service worker sensato**: páginas, JS y datos se piden primero a la red (no muestra precios viejos si hay conexión). Fuentes e íconos salen del caché. No intercepta otros dominios (Supabase y fotos de tiendas). Registra en `load`, así que no compite con la carga.
- **Sin conexión funciona**. Probé `setOffline(true)` y recargué: index, productos, armado, comparar, encontra y precios-* devuelven 200 y muestran la franja «Sin conexión: estás viendo los últimos precios guardados» (`#kn-off`, `role=status`). Productos muestra 29.385 resultados desde el caché y las fotos pasan a «Sin foto» (captura off_productos_fresh.png). Un producto inexistente muestra un «No encontramos este producto» prolijo. Ayudan las *speculation rules* de prefetch.
- **El «atrás» del sistema se comporta como en una app**: con Filtros, Asistente o ficha rápida abiertos, `page.goBack()` cierra la ventana sin salir de la página. Un segundo «atrás» vuelve a index (script t3_back.js).
- **Detalles nativos bien resueltos**:
  - `viewport-fit=cover` + `interactive-widget=resizes-content` y `env(safe-area-inset-*)` en barra inferior, botones flotantes y pie.
  - `100svh` con respaldo `100vh`.
  - `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation` y `user-select: none` en botones.
  - Todos los `:hover` están dentro de `@media (hover:hover) and (pointer:fine)`, así que no quedan pegados.
  - Estado `:active` para pantallas táctiles.
  - Ningún input visible con letra menor a 16 px en ninguna de las 6 páginas y 3 dispositivos, así que no hay zoom al tocar. El input del asistente también tiene 16 px.
- **Sin scroll horizontal** en 320 px (iPhone SE y Galaxy S9+) ni en 412 px. Sin errores JS en consola en 18 combinaciones de página y dispositivo.
- **Lighthouse móvil** (simulado): Accesibilidad 98–100, Buenas prácticas 100, SEO 100. Rendimiento: index 99, comparar 93, encontra 92, productos 87, producto 84, armado 82.
- **iOS**:
  - `apple-mobile-web-app-capable`, título, `apple-touch-icon` de 180×180 opaco y `theme-color` claro/oscuro, en todas las páginas menos 404.html.
  - Hay instrucciones de «Agregar a inicio» para Safari en preguntas.html#instalar.

## Problemas por gravedad

### Graves (impiden publicar o arruinan el primer uso)

1. **`/.well-known/assetlinks.json` da 404** (verificado con curl) y en el repo no hay carpeta `site/.well-known`.
   - Efecto: sin Digital Asset Links, la TWA de Bubblewrap se abre en modo «Custom Tab» con barra de URL arriba. Parece una web envuelta y es motivo típico de rechazo o malas reseñas.
   - Además, GitHub Pages con Jekyll ignora las carpetas que empiezan con punto.
   - Mejora: generar el archivo con Bubblewrap (`bubblewrap fingerprint`) con el SHA-256 de la clave de **Play App Signing** (no solo la local) y publicarlo. Agregar `.nojekyll` en la raíz del sitio o `include: [".well-known"]` en `_config.yml`.
   - Alternativa: servir assetlinks desde una regla de Cloudflare (Worker o Transform Rule que responda JSON en esa ruta). Eso independiza el archivo de GitHub Pages.

2. **Primer uso lento con datos móviles: los JSON se descargan enteros** (CPU ×4, 1,6 Mbps, 150 ms, sin caché):

   | Página | Transferido | JSON principal | Datos listos | Tareas largas |
   |---|---|---|---|---|
   | index | 418 KB | home.json 5 KB | 1,3 s | 1 (59 ms) |
   | productos | 709 KB | cat/_inicio.json 62 KB | ~2 s | 1 (65 ms) |
   | producto | 563 KB | **specs.json 145 KB (1,6 MB descomprimido) + p/15.json 109 KB** | ~3,7 s (LCP) | máx 107 ms |
   | armado | **1.421 KB** | **armar.json 1.125 KB (7,9 MB descomprimido)** | **8,2 s** | máx **407 ms**, TBT ≈ 680 ms |
   | encontra | **1.547 KB** | **encontra.json 1.095 KB (8,9 MB)** | **8,8 s** | máx **431 ms** |
   | comparar | 611 KB | specs.json 145 KB + cat/placas-de-video 190 KB | ~4 s | máx 102 ms |

   - **Buscador**: al escribir «rtx 4060» desde index, las primeras sugerencias aparecen **8,8 s después de la primera tecla**, porque baja `buscar.json` (1,56 MB comprimido, 6,7 MB descomprimido) recién al enfocar.
   - Lighthouse marca el TBT de armado (730 ms) y encontra (340 ms) y el LCP de producto (4,0 s) y productos (3,5 s).
   - Mejora: partir los JSON por categoría o rango.
     - armar y encontra: un archivo por categoría y presupuesto.
     - specs: un archivo por producto o junto a `p/NN.json`.
     - buscar: un índice liviano (nombre + id, unos 300 KB) y el resto bajo demanda.
     - Descomprimir y parsear en un **Web Worker** para que no haya tareas de más de 400 ms.
   - Alternativa: un endpoint de búsqueda en el Worker de Cloudflare (ya existe la carpeta `worker/`) que devuelva 20 resultados por consulta. O precargar `buscar.json` en segundo plano con `requestIdleCallback` después del primer render de index, así no se espera al tocar el buscador.

3. **El caché del service worker crece sin límite y contradice su propio comentario**. sw.js dice que los archivos grandes no se guardan, pero solo excluye `products.json` y `history.json`.
   - Tras una sesión normal (home, productos, 5 productos, encontra, armado, comparar, 2 páginas de precios y una búsqueda) medí **54 entradas y 27,1 MB** (`navigator.storage.estimate` = 27,2 MB):
     - encontra.json 7,1 MB
     - armar.json 7,2 MB
     - buscar.json 6,3 MB
     - specs.json 1,6 MB
     - cat/placas-de-video 1 MB
     - p/*.json 0,5 MB cada uno
   - Cada `producto.html?id=…` queda como entrada aparte: 5 en la prueba, y va a crecer sin fin.
   - En Android, Play muestra el «tamaño de datos» de la TWA y 30–80 MB para un comparador da mala impresión. En iOS, Safari puede borrar todo si falta espacio.
   - Mejora:
     - Excluir también `armar|encontra|buscar|specs|armar_per`, o guardarlos en un caché aparte con tope (por ejemplo los últimos 3).
     - Normalizar las navegaciones guardando `producto.html` sin query, porque es la misma página.
     - Poner un límite LRU de entradas en `data/p/` y `data/cat/`.
   - Alternativa: Workbox con `ExpirationPlugin` (maxEntries/maxAgeSeconds) por ruta.

### Medios

4. **CLS alto en comparar (0,376) y productos (0,148)**, medido con PerformanceObserver después de cargar datos.
   - Lighthouse no lo ve porque corta antes.
   - Comparar: al llegar los datos, `.row`, `.panel`, `.tog`, `#share` y `h2` saltan unos 300 px.
   - Productos: `#grid` baja 186 px cuando aparecen los chips y contadores.
   - Mejora: reservar el alto con `min-height` o esqueletos para chips, filtros y panel de comparar antes de pintar.
   - Alternativa: renderizar el estado vacío definitivo en el HTML estático y solo rellenar números.

5. **El encabezado ocupa demasiado en celulares chicos y duplica la navegación**.
   - En 320 px (iPhone SE y Galaxy S9+) el header mide **209 px de 568** (37 % de la pantalla). Además **el carrito se cae a una segunda fila solo** (captura ux_iPhoneSE_productos.png).
   - En 412 px mide 159 px.
   - Arriba repite la fila de pastillas «Productos / Armado de PC / ¿Qué actualizar?…» que ya está en la barra inferior.
   - En iPhone SE, en Productos no se ve ninguna tarjeta sin hacer scroll.
   - El header es `position: static`: al bajar desaparece el buscador y la barra inferior no tiene «Buscar».
   - Mejora: en móvil (`max-width: 800px` y pantallas táctiles):
     - ocultar la fila de pastillas;
     - pasar tema e historial a un menú «⋯» o a Cuenta;
     - cambiar «Inicio» de la barra inferior por «Buscar» (o agregarlo), con buscador sticky compacto de 48 px.
   - Alternativa: header que se esconde al bajar y reaparece al subir, como Mercado Libre.

6. **Fotos de producto lentas (son el LCP)**.
   - El LCP de producto y productos es una imagen de `imagenes.compragamer.com` con 1,9–2,5 s de «Load Delay» (se descubre recién después del JS y del JSON) y de tamaño completo.
   - Mejora: `<link rel="preconnect">` a los 3–4 CDNs de tiendas más usados y `fetchpriority="high"` en la primera foto.
   - Alternativa: pasar las fotos por un redimensionador (Cloudflare Images o Image Resizing, o un proxy en el Worker) para servir WebP de unos 300 px. De paso permite guardarlas en el caché del SW y tener fotos sin conexión.

7. **Sin aviso de actualización**: `skipWaiting()` + `clients.claim()` activan el SW nuevo en caliente, y la versión `VER = "kyra-v5"` no cambia entre actualizaciones (va por la 39 y la 50 y sigue v5).
   - Hoy no rompe nada porque todo va primero a la red, pero:
     - no hay forma de invalidar caché viejo;
     - una pestaña abierta puede mezclar JS viejo con HTML nuevo;
     - una app instalada no avisa «hay versión nueva».
   - Mejora: versionar `VER` en cada deploy (hash del build) y mostrar «Actualizado, tocá para recargar» en `controllerchange`.
   - Alternativa: query de versión en los assets (`layout.js?v=hash`) y pasar los JS y CSS a primero caché.

8. **Pedidos repetidos**: cada página pide `meta.json` 2 veces y `config.json` 2–3 veces (visto con red sin caché). Con caché HTTP de 600 s casi no pesa, pero en la primera carga en paralelo no se deduplican.
   - Mejora: un único `fetchJSON` memoizado en lib.js.

### Leves

9. **Íconos**:
   - El *maskable* tiene la «K» chica (aprox. 30 % del lienzo) y pierde la forma de chip del logo. En el cajón de Android se va a ver un círculo violeta con una K diminuta.
   - El apple-touch-icon tiene el mismo problema.
   - Los 4 atajos usan el mismo ícono de 96 px.
   - Mejora: agrandar el K o el chip hasta aprox. 70–75 % del área segura (verificar en maskable.app) y hacer íconos propios por atajo.

10. **El asistente abre con el input enfocado** (anillo naranja en back_asistente.png). En móvil eso abre el teclado y tapa media ventana apenas se toca «Asistente». Mejora: no autoenfocar si `pointer: coarse`.

11. **La barra inferior queda visible con el teclado abierto**. Con viewport de 480 px simulando teclado, `#kn-tab` queda en y=423 y se come 56 px. Mejora: ocultarla con `body:has(input:focus)` o con el evento `visualViewport.resize`.

12. **No hay CSS ni lógica para `display-mode: standalone`** (0 reglas). Dentro de la app instalada sigue el enlace «Instalar la app» en el pie y no se ajusta nada.
   - Mejora: ocultar «Instalar» en standalone.
   - Mejora: agregar `display_override: ["standalone"]` o `["window-controls-overlay"]` para escritorio, `launch_handler: {client_mode: "navigate-existing"}` y `share_target` para recibir links de tiendas.

13. **Instalación poco visible en Android**: `beforeinstallprompt` se captura y solo cambia el texto de un enlace en el pie. Mejora: una tarjeta discreta «Instalá KyraNoHard» después de 2 visitas o de seguir un producto, que se pueda cerrar para siempre.

14. **Overscroll**: `overscroll-behavior` es `auto` en `html` y `body`. En standalone de Android el «tirar para recargar» de Chrome no aplica, y en iOS rebota. Está bien así, pero conviene `overscroll-behavior: contain` en paneles (asistente y filtros) para que no arrastren la página de fondo. El desplegable de búsqueda ya lo tiene.

15. **Horizontal**: en 915×412 la barra inferior desaparece (corte por ancho de 800 px) y queda el header de escritorio (95 px). Es usable; solo conviene verificar el notch lateral en iPhone horizontal, que no pude probar sin WebKit.

## iPhone: qué ve el usuario

- Con «Agregar a inicio» en Safari tiene ícono (apple-touch-icon de 180 px), nombre «KyraNoHard», pantalla completa sin barra de Safari, barra inferior propia que respeta `safe-area-inset-bottom` y el mismo modo offline.
- No hay `apple-touch-startup-image`: al abrir aparece un instante en blanco. Es aceptable.
- El `status-bar-style default` está bien con fondo blanco, pero en modo oscuro la barra de estado queda blanca. Opción: `black-translucent` + `padding-top: env(safe-area-inset-top)` en el header.
- Limitaciones de iOS que no se pueden resolver desde la web:
  - **no hay prompt de instalación**: hay que explicarlo, y no se puede instalar desde Chrome iOS en versiones viejas;
  - **notificaciones push** solo en iOS 16.4+ y solo con la app instalada. Hoy el sitio no usa Push API: la campana es de avisos internos;
  - el **almacenamiento** se puede borrar tras unos 7 días sin uso si no está instalada, y está limitado por cuota. Con 27 MB de caché eso importa: los favoritos y listas guardados solo en `localStorage` pueden perderse si no hay cuenta (Supabase);
  - no hay sincronización en segundo plano ni widgets.
- No pude probar con WebKit real: falta verificar en un iPhone físico el teclado (`interactive-widget` no lo soporta Safari), `100svh` y los gestos de borde.

## Viabilidad de publicación

### Google Play (TWA con Bubblewrap o PWABuilder)

- Técnicamente está a un paso: manifiesto válido, se puede instalar, HTTPS, funciona offline y Lighthouse de buenas prácticas da 100. Falta **assetlinks.json** (grave 1).
- **Cuentas personales creadas después del 13/11/2023**: Google exige una **prueba cerrada con al menos 12 testers inscriptos de forma continua durante al menos 14 días** antes de pedir acceso a producción. Si un tester se da de baja y vuelve, su conteo de 14 días arranca de nuevo ([Google Play Console Help](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)). Planificar unas 3 semanas y reclutar 15–20 personas (amigos, foros de hardware) que la usen de verdad: Google también pide evidencia de uso y feedback en el formulario.
- **Política de contenido**: comparador de precios con enlaces a tiendas.
  - Sin pagos dentro de la app, así que no aplica Play Billing.
  - Hay que declarar que muestra marcas y fotos de terceros (fotos de tiendas y logos de AMD, Intel, NVIDIA) sin sugerir afiliación oficial.
  - Ojo con la política de **«funcionalidad mínima / spam de webview»**: la app tiene que aportar algo (offline, atajos, avisos), y lo tiene.
- **Data Safety**: hay cuentas con Supabase (email, listas, seguidos), así que hay que declarar recolección de email e identificadores, cifrado en tránsito y **opción de borrar la cuenta** (Google exige un link web para borrar la cuenta). No vi analíticas de terceros en index. Política de privacidad: privacidad.html existe, linkearla.
- Costos y otros: cuenta de desarrollador US$25 única vez, verificación de identidad del desarrollador y targetSdk actual (Bubblewrap lo resuelve al regenerar).

### App Store (iPhone)

- **Guía 4.2 (funcionalidad mínima)**: Apple rechaza apps que son «un sitio web empaquetado». Un WKWebView de este sitio casi seguro se rechaza. Además, cuesta US$99 por año.
- Alternativa realista: **Capacitor** reutilizando el mismo HTML, JS y CSS, con funciones nativas que justifiquen la app:
  - notificaciones push nativas de baja de precio (APNs vía Supabase o Worker);
  - widget o Live Activity del «producto seguido»;
  - escáner de código de barras o EAN en la tienda física;
  - compartir nativo y Face ID para la cuenta.
- Mientras tanto, **seguir con «Agregar a inicio»** y una página o tarjeta que lo explique con capturas de iOS.

## Plan de 5 pasos para lanzar la app

1. **Base técnica (1–2 días)**:
   - publicar `/.well-known/assetlinks.json` (con `.nojekyll` o una regla de Cloudflare);
   - limitar el caché del SW (excluir JSON grandes, LRU y normalizar `producto.html?id`);
   - versionar `VER` por deploy con aviso «nueva versión»;
   - rehacer el ícono maskable más grande.
2. **Rendimiento del primer uso (3–5 días)**:
   - partir `buscar`, `armar`, `encontra` y `specs` por categoría o producto;
   - parsear en Web Worker;
   - precargar el índice de búsqueda en idle;
   - preconnect y redimensionado de fotos;
   - corregir el CLS de comparar y productos.
   - Meta: datos listos en menos de 3 s en 1,6 Mbps, tareas largas de menos de 200 ms y CLS menor a 0,1.
3. **Pulido móvil (2 días)**:
   - header compacto en menos de 800 px (sin pastillas duplicadas, carrito sin saltar de línea en 320 px);
   - «Buscar» en la barra inferior;
   - ocultar la barra con el teclado abierto;
   - no autoenfocar el asistente;
   - CSS `display-mode: standalone`;
   - tarjeta de instalación discreta;
   - probar en un iPhone y un Android de gama baja reales.
4. **Play Store (unas 3 semanas, la mayor parte esperando)**:
   - Bubblewrap `init` con el manifiesto y Play App Signing, y huella en assetlinks;
   - ficha con las capturas del manifiesto;
   - Data Safety, política de privacidad y link de borrado de cuenta;
   - prueba cerrada con 15 o más testers durante 14 días o más, juntando feedback;
   - después, pedir producción.
5. **iPhone y futuro**:
   - mantener la PWA con guía de «Agregar a inicio»;
   - si la app Android funciona, evaluar Capacitor con push de baja de precio y widget como valor nativo para pasar la guía 4.2;
   - en paralelo, Web Push en la PWA (Android e iOS 16.4+ instalada) para los avisos de precio, que es la función que más justifica «tener la app».

## Evidencia (en /tmp/juez2/)

- **Scripts**: t1_pwa.js (instalabilidad y offline), t2_ux.js (inputs, overflow, header), t3_back.js (atrás, teclado, horizontal), t4_perf.js y t5_cls.js (rendimiento y CLS), t6.js (tiempo hasta datos y buscador), t7.js (tamaño del caché), t8.js (header sticky e iPad).
- **Lighthouse**: lh_*.json.
- **Capturas**: off_*.png, ux_*.png, back_*.png, teclado.png, landscape.png, iphone15_scroll.png, iconos.png.
