# Juez 4 — Ingeniería, seguridad, privacidad, operación y SEO técnico
**Sitio:** https://kyranohard.com.ar · **Repo:** brunogagna9-stack/Comparador (HEAD 540ab3e, 05/12/2026) · **Fecha:** 05–06/12/2026
Revisión en modo lectura: no se modificó el repo ni se corrieron los scrapers contra tiendas.

## Veredicto
Para un proyecto de una sola persona sin backend, la ingeniería está **muy por encima de lo esperable**: cabeceras de seguridad completas, RLS de Supabase **verificada en producción**, pruebas que corren antes de cada publicación, control de calidad con axe/Lighthouse/ESLint, OSV-Scanner y Dependabot, y scrapers con pausas y respeto explícito a 403/429. Los puntos flojos son estructurales y van a doler con el tiempo: **los datos se versionan en git** (≈260 MB y creciendo), **las 29.385 fichas de producto se renderizan solo con JavaScript** (soft-404 incluidos), la **política de privacidad no identifica al responsable ni tiene contacto** teniendo cuentas activas, y la operación depende de un cron de GitHub que no cumple horarios.

| Eje | Nota |
|---|---|
| Arquitectura | 7 |
| Seguridad | 7.5 |
| Privacidad / cumplimiento | 5.5 |
| Calidad de código | 6.5 |
| SEO técnico | 6 |
| Operación | 6.5 |
| **Global** | **6.5** |

---
## 1. Las 4 alertas de Dependabot (1 crítica, 2 altas, 1 baja)
No tengo permiso para leer `/dependabot/alerts` (HTTP 403 «Resource not accessible by integration»), así que las reconstruí con `npm audit --package-lock-only` sobre una copia de `calidad/package-lock.json` y con el registro de OSV-Scanner:

| Paquete | Versión | Aviso | Gravedad |
|---|---|---|---|
| cross-spawn | 7.0.6 | GHSA-ghv9-86vm-4v8m (inyección de comandos en Windows con .bat) | **Crítica** (CVSS 9.2 según OSV) |
| cross-spawn | 7.0.6 | GHSA-m6qr-m48x-3xhh (inyección de argumentos en Windows) | Alta |
| cross-spawn | 7.0.6 | GHSA-w3gc-668g-rf8f (inyección de comandos en Windows; «high» según las notas de la 7.1.1) | Alta |
| minimatch | 11.0.9 | GHSA-3924-r96c-gp9w (proto key en la caché del matcher) | Baja |

**¿Afecta a producción? No.** Evidencia:
- Las dos son dependencias **de desarrollo** (`"dev": true` en el lockfile), traídas por `eslint` (cross-spawn ^7.0.6, minimatch ^11.0.5) y `glob`/`@eslint/config-array`. Solo existen en `calidad/`, que corre en GitHub Actions (`calidad.yml`), nunca en el sitio publicado.
- Las tres de cross-spawn **solo aplican en Windows**; el CI corre en `ubuntu-24.04`. La de minimatch requiere patrones controlados por un atacante; ESLint usa patrones fijos del repo.
- El sitio publicado usa librerías propias en `site/js/vendor/` (Supabase 2.117.3, Driver.js 1.10.2, three.js, uFuzzy 1.0.19), que no figuran en ninguna alerta.

**Acción:** aceptar los PR abiertos **#13** (cross-spawn 7.1.2) y **#14** (minimatch 11.0.10) —ya pasaron «Control de calidad»— y luego #12. Riesgo real hoy: **nulo**; es higiene. Ojo: OSV-Scanner ya lo había marcado en rojo el **02/12** (`gh run view`: «1 Critical … cross-spawn (dev) 7.0.6 → 7.1.0») y nadie actuó en 3 días: falta un aviso que llegue a una persona.

---
## 2. Arquitectura y operación

**Cómo funciona.** `actualizar.yml` (cron `17 */6 * * *` + despertador horario + `workflow_dispatch` + **cada push a main**) → `run_tests.py` → `build_data.py` (≈25 tiendas en hilos, `scrapers/common.py` con `DELAY=1.5`, 3 reintentos, corte ante 403/429/404) → `check_data.py` (si falla, no publica) → guías, dólar, avisos por mail (Supabase+Brevo) → esbuild → **commit de `site/data` y `raw/` en main** → Pages.

**Lo bueno**
- Validación previa a publicar (`check_data.py`) y reintento de `deploy-pages` (actualizar.yml:89-97).
- Datos troceados para la ficha (`data/p/NN.json`, ~50 KB) en lugar de bajar 20 MB.
- Secretos solo en `secrets.*`; `account.js:104` rechaza explícitamente una clave *secret* de Supabase en `config.json`.

**Problemas (con evidencia)**
1. **Datos en git: crecimiento sin techo (Alta a mediano plazo).** `gh api repos/... --jq .size` → **260.036 KB**; `git count-objects -vH` → pack 247 MB con 389 commits. Cada corrida del bot reescribe ~37 archivos JSON minificados en **una sola línea** (`git show --stat`: «37 files changed, 37 insertions(+), 37 deletions(-)»): `products.json` 20 MB, `history.json` 10 MB, `encontra.json` 8,9 MB, `armar.json` 7,9 MB, `buscar.json` 6,7 MB y `raw/icecat_cache.json` 23 MB. Con 3–5 corridas/día el repo pasa el GB recomendado por GitHub en pocos meses, los clones se vuelven lentos y `products.json` se acerca al aviso de 50 MB (el límite duro es 100 MB por archivo).
   - *Mejora:* dejar de commitear `site/data` (ya se publica desde `$RUNNER_TEMP/site_publicar`) y guardar el estado entre corridas como **artifact/cache de Actions** o como **asset de un Release** «estado-datos» sobrescrito.
   - *Alternativa:* una rama huérfana `datos` con `git push --force` de un único commit (historia de 1), o Cloudflare R2 (10 GB gratis) para los JSON.
2. **El cron de GitHub no se cumple.** Runs del 04→05/12: 07:59, 17:24, 20:55, 07:56 → **11 h sin actualizar** aunque el despertador es horario (solo corrió 3 veces ese día). Lo documenta el propio `despertador.yml` («los precios llegaron a tener 13 horas»).
   - *Mejora:* disparar desde afuera: un **Cron Trigger de Cloudflare Workers** (gratis, puntual) que llame a `workflow_dispatch` con un token de permisos mínimos (solo `actions:write` sobre el repo).
   - *Alternativa:* cron-job.org / UptimeRobot llamando a la API, o mover los scrapers a un VPS barato.
3. **Cada push de código vuelve a leer TODAS las tiendas.** `actualizar.yml` tiene `push: branches: [main]`; el 05/12 hubo una corrida programada a las 07:56 y otra por push a las 13:07 (17,9 min). Más pedidos a las tiendas sin necesidad y 18 min de espera para un cambio de CSS.
   - *Mejora:* en push, solo reconstruir y publicar con los datos `raw/` existentes (paso `build_data.py --sin-leer`), o `paths-ignore` para `site/**`.
4. **Fallas silenciosas en el guardado.** actualizar.yml:80-82: `git fetch … || true`, `git merge -X ours … || git merge --abort || true`, `git push || true`. Si el push falla, la corrida queda verde pero el estado (`raw/`, historial) no se guarda y la próxima arranca de datos viejos. Además `-X ours` resuelve **cualquier** conflicto (también de código) a favor de la copia del runner, que puede revertir en silencio un cambio humano en conflicto.
   - *Mejora:* si `git push` falla, escribir `::warning::` y marcar el paso como fallido después de publicar; restringir el merge a `site/data raw` (`git checkout origin/main -- . ':!site/data' ':!raw'` antes de commitear).
   - *Alternativa:* resuelto de raíz con el punto 1 (los datos no van a main).
5. **Tiempo por corrida 17–22 min**, con `timeout-minutes: 120`. Sobra margen; el cuello es NET Gaming (Crawl-delay 5 s). Repo público ⇒ minutos de Actions gratis; sin riesgo de costo hoy.
6. **26 ramas** (`respaldo-antes-46…53`, `etapa-*`, `prueba-*`): ruido; usar tags `respaldo-NN` en vez de ramas.

---
## 3. Seguridad web

**Cabeceras** (`curl -I` a `/`, `/producto.html`, `/data/products.json`, `/sw.js`, `/js/lib.js`, `/robots.txt`, 404): todas devuelven **HSTS** (`max-age=15552000; includeSubDomains`), **CSP**, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`. Muy bien (regla de transformación de Cloudflare, documentada en `docs/seguridad-cabeceras.md`).

Problemas:
1. **CSP con `script-src 'unsafe-inline'` (Media).** Necesario porque las páginas tienen JS en línea (p. ej. `producto.html` completo) y manejadores en línea (`js/search.js:57` usa `onerror="…innerHTML…"`). Anula buena parte de la protección contra XSS, y además permite URLs `javascript:`.
   - *Mejora:* mover el JS en línea a archivos (ya existe esbuild en el flujo) y reemplazar `onerror=` por `addEventListener`; luego quitar `'unsafe-inline'`.
   - *Alternativa:* hashes `'sha256-…'` generados en `minificar.mjs`, o `'strict-dynamic'` con nonce vía un Worker de Cloudflare.
2. **HSTS sin `preload` y 180 días** (Baja): subir a `max-age=31536000; includeSubDomains; preload` y registrarlo en hstspreload.org.
3. **`Access-Control-Allow-Origin: *` en todo** (Baja): cualquiera puede consumir los JSON desde su web (scraping del scraper). No es una vulnerabilidad, pero conviene saberlo; GitHub Pages lo impone.
4. **innerHTML con datos de tiendas (Baja, bien resuelto).** Hay ~100 usos de `innerHTML`, pero casi siempre con `esc()` (`js/layout.js:12`, `detail.js:5`, `quickview.js:10`, `search.js:7`, `combo.js:9`). Detalles:
   - Hay **6 copias distintas de `esc`**; unas escapan `'` y otras no (`layout.js`, `detail.js`, `quickview.js`, `history.js`). Hoy es seguro porque los atributos van con comillas dobles, pero es frágil. `js/builder.js:57` define `esc = s => String(s ?? "")` (**no escapa nada**; hoy no se usa, es código muerto peligroso). → Un único `CT.esc` en `lib.js` y borrar el resto.
   - Los `href="${esc(o.url)}"` (p. ej. `producto.html:119`, `comparar.html:205`, `encontra.html:163`) **no validan el esquema**: si una tienda publicara `javascript:…`, con `'unsafe-inline'` se ejecutaría al hacer clic. Hoy las 42.687 ofertas son `https` (verificado), pero no hay barrera estructural. → En `build_data.py`/`check_data.py` descartar ofertas cuya URL no empiece con `https://` y cuyo host no sea el de la tienda.
   - El título y el JSON-LD se arman bien (`producto.html:84`: `JSON.stringify(ld).replace(/</g,"\\u003c")`). Los parámetros de URL (`id`) se usan con `encodeURIComponent` y búsqueda exacta; `account.js:77` valida las URLs del historial con lista blanca.
5. **Supabase — bien.** `data_src/supabase.sql` activa RLS en las 4 tablas, políticas por `auth.uid()`, `revoke all … from anon`, `security definer set search_path=''`, límites por trigger. **Lo comprobé en producción** con la clave pública: `GET /rest/v1/{follows,profiles,history,notifications_log}` → **401 «permission denied»**, y `rpc/notify_targets` → **401**. Pendiente menor: `history.url` no se valida en la base (solo en el cliente); agregar `check (url ~ '^[a-z0-9_-]+\.html')`.
6. **Proxy de IA (`worker/assistant-proxy.js`)**: CORS por origen exacto, límite de 20 consultas/10 min por IP **en memoria** (se reinicia con cada instancia, inútil contra abuso distribuido), `MAX_BODY` 6000. Hoy está **apagado** (`config.assistant.endpoint = null`). Si se activa: usar Rate Limiting de Cloudflare o KV/Durable Object y un tope de gasto en el proveedor.
7. **Cadena de suministro.** `requirements.txt` sin versiones fijas para `requests`, `beautifulsoup4`, `lxml` (solo `rapidfuzz==3.14.6`): cada corrida instala lo último y OSV no puede evaluar versiones concretas. → `pip-compile` con hashes (`--require-hashes`). Las Actions se fijan por tag (`@v7`), no por SHA; para un repo con `contents: write` y secretos (Supabase secret, Brevo) conviene fijar por SHA (Dependabot las actualiza igual). Las librerías del sitio están alojadas en el propio dominio (bien: sin CDN de terceros). GoatCounter se cargaría desde `gc.zgo.at` sin SRI (hoy apagado).
8. **Service worker** (`site/sw.js`): red primero para páginas/JS/datos, cache solo para fuentes e íconos, excluye `products/history.json`, borra cachés viejas en `activate`. Correcto. Riesgo menor: cachea cualquier respuesta `basic` OK sin límite de tamaño (p. ej. `encontra.json` 8,9 MB) → poner tope o lista blanca.

---
## 4. Privacidad (Ley 25.326)
**Qué se recolecta realmente hoy** (`config.json` en vivo): GoatCounter **apagado** (no hay `stats`), sin beacon de Cloudflare Analytics en el HTML, AdSense/GA apagados, asistente IA apagado, **cuentas Supabase activas** (correo, contraseña con hash, seguimientos, historial, IP de login) y avisos por mail vía Brevo. localStorage: `seg`, `lista`, historial y armados.

Lo bueno: la política (`privacidad.html`) es clara, describe cada proveedor, el almacenamiento local, la transferencia al exterior, la baja de la cuenta con borrado en cascada (`delete_my_account()`), e incluye la leyenda de la AAIP y el art. 14 inc. 3.

Problemas:
1. **Responsable no identificado y sin contacto (Alta para cumplimiento).** `privacidad.html:52`: «Responsable: *el titular del proyecto KyraNoHard*. Contacto: *…*», porque `config.json` tiene `titular: null` y `contact_email: null` (verificado en vivo). La Ley 25.326 (art. 6) exige informar la identidad y el domicilio del responsable, y para ejercer los derechos de acceso, rectificación y supresión (arts. 14–16) tiene que haber un canal. `contacto.html` también dice «Correo: …»: el único canal es abrir un issue **público** en GitHub, inadecuado para pedidos sobre datos personales.
   - *Mejora:* crear `contacto@kyranohard.com.ar` (Cloudflare Email Routing, gratis) y completar `titular` (nombre o razón social) y `contact_email`.
   - *Alternativa:* formulario con Formspree/Brevo que no exponga los datos públicamente.
2. **Registro de la base ante la AAIP (Media).** Una base con correos de usuarios para avisos es, en principio, una base registrable (art. 21; el trámite en la AAIP es gratuito y en línea). Verificarlo con un profesional; hoy no hay mención.
3. **Consentimiento a la transferencia internacional «al crear la cuenta lo aceptás» (Media).** Mejor una casilla explícita (no premarcada) en el alta, con enlace a la política, guardando fecha y versión aceptada.
4. **La política describe servicios apagados** (GoatCounter, Cloudflare Web Analytics, AdSense) con «si está activado»: es correcto, pero conviene una tabla «activo hoy: sí/no» generada desde `config.json`, como ya se hace con el correo.
5. **Datos de la cuenta en `notifications_log.items` (jsonb)** sin política de retención: definir borrado a 12 meses (cron de Supabase).

---
## 5. Calidad de código
- **Pruebas:** `python3 tests/run_tests.py` → «tests OK» en **4 s** (84 funciones en `tests/test_all.py`, 2.176 líneas, más pruebas JS de asistente, filtros, armado, historial, cuentas). `node tests/eval_asistente.js site/data` → **226/226 (100 %)**. Bien que las pruebas bloqueen la publicación.
- **Pero:** el banco de 226 preguntas se armó «verificado contra el catálogo» (commit 4ad879e) y el asistente se ajustó a ese mismo banco: un 100 % mide memorización, no generalización. → Separar un conjunto **reservado** (20–30 % que nunca se use para ajustar reglas) y medir ahí.
- Sin cobertura medida; sin pytest (runner propio). Ruff solo con `E9,F63,F7,F82` (errores de sintaxis): prácticamente sin lint de Python. → `ruff check --select E,F,B,UP` gradual; `coverage run`.
- **Archivos grandes y monolíticos:** `site/js/assistant.js` 86 KB, `lib.js` 51 KB, `compare.js` 49 KB, `build_data.py` 1.285 líneas; páginas HTML con cientos de líneas de JS en línea (p. ej. `productos.html`, `producto.html`) con líneas de 700+ caracteres. Difícil de revisar y fuerza `'unsafe-inline'`.
- **Duplicación:** 6 funciones `esc`, `CATS` repetido en varias páginas, `config.json`/`meta.json` descargados 2–3 veces por página (medido con Playwright: `meta.json,config.json,…,meta.json,config.json,config.json`).
- **Manejo de errores:** muchos `try{…}catch{}` vacíos (p. ej. `producto.html:63-65,87`) que ocultan fallas; aceptable en UI, pero conviene al menos `console.warn` en modo desarrollo.
- `LEEME.md` de 862 líneas como bitácora por «actualización N»: valioso como historia, malo como documentación; falta un `ARQUITECTURA.md` corto.

---
## 6. SEO técnico y rendimiento
**Bien:** `robots.txt` permite todo y declara el sitemap; índice de sitemaps (páginas, guías, productos); canonical en todas las páginas medidas; `precios-*.html` son **HTML estático** con `ItemList` JSON-LD y 85 enlaces a fichas; las 26 URLs de `sitemap-paginas`+`sitemap-guias` responden 200; sin errores de consola en 7 páginas × PC y celular.

Problemas:
1. **Las 29.385 fichas son una sola plantilla renderizada con JS (Alta).** `curl …/producto.html?id=tca1200nv` devuelve `<title>Producto · KyraNoHard</title>`, descripción genérica, sin canonical ni Product en el HTML: todo lo agrega `seo()` (`producto.html:69-87`) después de bajar los JSON. Google puede renderizar JS, pero con 29 k URLs de un sitio nuevo la cola de renderizado y el presupuesto de rastreo juegan en contra; Bing/otros y las vistas previas de WhatsApp/redes ven solo lo genérico.
   - *Mejora:* generar en el build una página estática por producto (`/p/<id>.html` o `/producto/<id>/`) con título, descripción, precio y JSON-LD ya escritos (el script `guias.py` ya hace algo parecido para categorías). 30 k archivos de ~5 KB ≈ 150 MB: cabe en Pages (1 GB) pero conviene limitar a productos con ofertas vigentes.
   - *Alternativa:* un Worker de Cloudflare delante de `producto.html` que inyecte `<title>`, meta, canonical y JSON-LD a partir de `data/p/NN.json` (HTMLRewriter), sin generar archivos.
2. **Soft-404:** `producto.html?id=noexiste123` → **HTTP 200**; el `noindex` se agrega por JS (`producto.html:133`). → Con páginas estáticas, los inexistentes darían 404 real; con Worker, devolver 404/410.
3. **`lastmod` falso:** las 29.385 URLs del sitemap tienen el mismo `<lastmod>2026-12-05` (`build_data.py:958`). Google deja de confiar en `lastmod` si siempre es «hoy». → Usar la fecha del último cambio de precio/oferta de cada producto. También sobran `changefreq`/`priority` (Google los ignora).
4. **JSON-LD de producto:** `AggregateOffer` sin `offers` individuales con `seller`, sin `sku`/`mpn`/`gtin` aunque hay datos de Icecat; sin `BreadcrumbList`. Agregar `mpn`/`gtin13` donde existan mejora la elegibilidad para fragmentos enriquecidos.
5. **Rendimiento (Playwright, sin caché, Pixel 7 con 4× CPU y ~1,6 Mbps):** LCP inicio 1,6 s, productos 1,6 s, ficha **2,2 s**, armar/comparar/encontrá < 0,7 s; CLS ≈ 0 salvo `productos.html` en PC (**0,106**, límite de «bueno» 0,1). Transferencia real: inicio 667 KB, ficha 560 KB, **armar 1,57 MB, encontrá 1,54 MB** (bajan `armar.json`/`encontra.json`/`specs.json` completos). Cache-Control `max-age=600` en todo y `cf-cache-status: DYNAMIC` para HTML/JSON: Cloudflare no cachea en el borde. → Regla de caché de Cloudflare para `/data/*.json` (edge TTL 10 min + purga al publicar) y `immutable` para `fonts/` e `img/` con nombre versionado.

---
## 7. Respeto a las tiendas
**Bien:** UA propio (`ComparadorARBot/0.1 …`), pausa de 1,5 s por tienda (5 s para NET Gaming por su Crawl-delay), corte inmediato ante 403/429 y 404, revisión manual de robots.txt documentada en cada scraper (`venex.py:2`, `gamingcity.py:2`, `armytech.py:3`, `mym.py:5`, `woo.py:16`), uso de APIs públicas de WooCommerce/Tiendanube cuando están permitidas, y Mercado Libre solo por API oficial (todavía desconectado).

Problemas:
1. **El UA dice «respeta robots.txt» pero no lo verifica en cada corrida.** `urllib.robotparser` solo aparece en `scripts/diagnostico_tiendas.py:15`; los scrapers no lo consultan. Si una tienda cambia su robots.txt, el bot sigue. → Chequear robots.txt (cacheado por 24 h) en `common.get()` y saltear la tienda si prohíbe la ruta; respetar `Crawl-delay` automáticamente.
2. **UA sin contacto** y con nombre distinto de la marca: agregar URL (`+https://kyranohard.com.ar/tiendas.html`) para que una tienda sepa a quién escribir.
3. **No se respeta `Retry-After`** y no hay `If-Modified-Since`/ETag: con 4–5 corridas/día (más los pushes), pedir solo lo que cambió reduciría carga.
4. Frecuencia: 4 corridas teóricas por día es razonable; las corridas extra por push (punto 2.3) no.

---
## 8. Problemas por gravedad
**Alta**
- A1. Responsable y contacto vacíos en la política de privacidad con cuentas activas (Ley 25.326 arts. 6 y 14–16).
- A2. Fichas de producto solo con JS + soft-404 + `lastmod` uniforme: limita la indexación de 29 k URLs, el principal activo SEO.
- A3. Datos versionados en main: repo de 260 MB creciendo con cada corrida; JSON de 20–23 MB en una línea.

**Media**
- M1. CSP con `'unsafe-inline'` + hrefs de tiendas sin validación de esquema.
- M2. Cron de GitHub impuntual (huecos de 11–13 h) pese al despertador.
- M3. `git push || true` y `merge -X ours` sobre todo el árbol: pérdida silenciosa de estado o de cambios.
- M4. Cada push de código re-scrapea todas las tiendas.
- M5. robots.txt no verificado en tiempo de ejecución.
- M6. Dependencias de Python sin fijar; Actions por tag.
- M7. Evaluación del asistente sin conjunto reservado (100 % sobreajustado).
- M8. Consentimiento implícito a la transferencia internacional; posible registro de la base ante la AAIP.

**Baja**
- B1. 4 alertas Dependabot de herramientas de desarrollo (sin impacto en producción): aceptar PR #13, #14, #12.
- B2. 6 copias de `esc`, una que no escapa (`builder.js:57`).
- B3. Sin caché en el borde de Cloudflare; JSON repetidos por página; CLS 0,106 en productos (PC).
- B4. HSTS sin preload; rate limit del proxy IA en memoria; 26 ramas de respaldo.
- B5. Lint de Python casi nulo; archivos de 50–86 KB; JS en línea en las páginas.

## 9. Cinco prioridades
1. **Completar titular y correo de contacto** (Cloudflare Email Routing) en `config.json`, casilla explícita de consentimiento en el alta de cuenta, y consultar el registro de la base en la AAIP. *(1 hora + trámite)*
2. **Sacar los datos de main:** publicar desde la copia temporal (ya existe) y guardar el estado en un Release/artifact o rama huérfana con historia de 1 commit; hacer que un push falle visiblemente si no guarda. De paso, que un push de código no re-scrapee. *(medio día)*
3. **Fichas estáticas (o Worker con HTMLRewriter)** con título, descripción, canonical y JSON-LD en el HTML inicial, 404 real para inexistentes y `lastmod` por producto. *(1–2 días; el mayor retorno en tráfico)*
4. **Endurecer la CSP:** mover el JS en línea a archivos, quitar `onerror=` en línea, validar `https://` + host de la tienda en las URLs de ofertas, un único `esc`; después quitar `'unsafe-inline'`. *(1–2 días)*
5. **Operación confiable:** disparo externo puntual (Cron Trigger de Cloudflare → `workflow_dispatch`), chequeo automático de robots.txt en `common.get()`, `requirements.txt` con versiones y hashes, aceptar los PR de Dependabot y que la cruz roja de OSV/calidad llegue por mail o issue. *(medio día)*

## Anexo: comandos usados
`gh run list -L 60` (duraciones 17–22 min, despertador 3 corridas/día), `gh api repos/.../pulls/{12,13,14}`, `gh run view <seguridad> --log`, `npm audit --package-lock-only` (copia en /tmp), `curl -sI` a 9 URLs, `curl` a `/rest/v1/*` de Supabase con la clave pública (solo lectura, 401 en todas), `python3 tests/run_tests.py`, `node tests/eval_asistente.js site/data`, Playwright (7 páginas × PC/celular, y transferencia sin service worker), muestreo de 26 URLs de sitemaps (todas 200), análisis de `sitemap-productos.xml` (29.385 URLs, 1 sola fecha).
