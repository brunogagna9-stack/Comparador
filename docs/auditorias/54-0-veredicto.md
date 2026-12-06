# Ronda 54 · Cinco jueces independientes (PC, celular y app) · veredicto unificado

Fecha: 5–6/12/2026, con la etapa 9 ya publicada. Informes completos en `54-juez-1` a `54-juez-5`.

## Notas

| Juez | Foco | Notas |
|---|---|---|
| 1 | Usabilidad | PC 6,5 · celular 6 |
| 2 | App Android/iPhone | Android PWA 8 · iPhone 6,5 · rendimiento 6,5 · Play Store 4 · App Store 2 |
| 3 | Datos y asistente | precios 9 · stock 7 · agrupación 7 · asistente 4,5 · herramientas 7 (global 7) |
| 4 | Ingeniería y seguridad | arquitectura 7 · seguridad 7,5 · privacidad 5,5 · código 6,5 · SEO 6 · operación 6,5 |
| 5 | Producto y negocio | producto técnico 7,5 · negocio 4,5 · propuesta 5 · confianza 6 · competencia 4 · contenido 5 · retención 4 · app 3 |

## En qué coinciden

1. **El asistente no está a la altura.** Los jueces 1 y 3 lo probaron en el sitio y acertó entre el 40 % y el 60 %. Lo verifiqué con el código publicado y las fallas son reales:
   - «¿Qué es el TDP?» con signo de pregunta devuelve coolers;
   - «rtx 4060 o rx 7600» devuelve notebooks;
   - se traba pidiendo el uso («gracias capo»);
   - «1 palo y medio» da 1 millón;
   - «notebook para la facu» y los errores de tipeo no se entienden.

   El banco de 226 preguntas daba 99–100 % porque las fallas se corrigieron con esas mismas preguntas: estaba sobreajustado, como advirtió el juez 4. Hace falta un conjunto de preguntas de prueba separado, escrito por otros (las de los jueces sirven).
2. **El stock confunde.** Al ordenar por precio, el primero puede estar sin stock, y las tarjetas no muestran el stock. Además, la misma oferta figura «con stock» en un lado y «sin confirmar» en otro (jueces 1 y 3).
3. **El celular está apretado.** El encabezado es alto (159–209 px), la navegación aparece duplicada arriba y abajo, el precio de la ficha queda debajo de la foto y hay botones chicos en las tarjetas (jueces 1 y 2).
4. **Fichas sin identidad propia.** Las 29.000 fichas tienen el mismo título en el HTML, devuelven 200 aunque el producto no exista y al compartirlas sale una vista previa genérica (jueces 4 y 5).
5. **Falta un responsable identificado.** No figuran titular ni correo de contacto, aunque hay cuentas con correo. Eso afecta la Ley 25.326 y la confianza (jueces 4 y 5).
6. **Se repite «sin interés» cuando no lo es.** En el 99 % de las ofertas con esa frase, las cuotas suman más que el contado (juez 5). Es la mayor oportunidad de diferenciarse: mostrar el costo real de las cuotas.

## Datos: lo bueno y lo que falta (juez 3)

- **Precios:** coinciden con la tienda en 129 de 131 ofertas (98,5 %); las cuotas, en 14 de 14.
- **Backup Computación:** su «contado» es en realidad el precio de lista, así que figura 11 % más caro.
- **Productos repartidos:** el mismo producto sigue en varias fichas. El i5-14400 aparece en 7 y hay 416 números de parte repetidos.
- **Categorías:** placas de video en refrigeración porque el título dice «Fan», bicicletas y tóners en almacenamiento, y notebooks en «otros».
- **Stock que no se lee:** XT-PC, Compufan, Armytech y Maximus publican el stock, pero no lo tomamos.
- **Armado:**
  - pone un solo módulo de RAM donde dice «dual channel»;
  - ofrece RAM de notebook para una PC de escritorio;
  - junta un procesador K con una placa H810, que no permite overclock.

## App (juez 2)

- **Android:** la PWA está bien hecha; Lighthouse en celular da rendimiento 82–99, accesibilidad 98–100, y buenas prácticas y SEO 100.
- **Falta para Play Store:**
  - `/.well-known/assetlinks.json` (hoy da 404, y GitHub Pages ignora las carpetas que empiezan con punto);
  - un tope al caché del service worker, que llega a 27 MB por sesión;
  - un aviso cuando hay versión nueva;
  - la prueba cerrada con 12 testers durante 14 días.
- **Con red lenta:** buscar, Armar y Encontrá tardan unos 8 s la primera vez, porque los archivos JSON se bajan enteros.
- **App Store:** inviable sin funciones nativas (guía 4.2).

## Ingeniería (juez 4)

- **Vulnerabilidades:** las 4 avisadas por GitHub (cross-spawn y minimatch) son herramientas de desarrollo, no llegan al sitio y las fallas de cross-spawn son solo de Windows. Se arreglan aceptando los PR #13, #14 y #12.
- **Seguridad:** las cabeceras están completas y las reglas de acceso de Supabase se verificaron en vivo.
- **Repositorio:** pesa 260 MB porque los datos se guardan en main.
- **Actualizaciones:** el programador de GitHub deja huecos de 11 a 13 horas sin actualizar.
- **Guardado:** `git push || true` puede perder cambios sin avisar.

## Producto (juez 5)

- **Competencia:** hay al menos 7 comparadores locales; BuscaHard cubre 73 tiendas y PCompara 50. Ninguno resuelve bien el costo real de las cuotas ni guía al que no sabe de hardware.
- **Cobertura:** el 83 % de los productos está en una sola tienda.
- **Analítica:** no está activada, así que no hay forma de medir el uso.
- **App nativa:** no conviene hoy; alcanza la PWA con notificaciones.

## Plan propuesto por prioridad

**Etapa 10 (confianza, inmediata)**
1. Asistente:
   - quitar el «¿» antes de interpretar;
   - comparar cuando la pregunta es «X o Y»;
   - salir de la recomendación ante «gracias» o un tema nuevo;
   - entender «y medio», «facu» y errores de tipeo;
   - avisar de modelos que no existen.
   - Además, armar un conjunto de pruebas separado con las 100 preguntas de los jueces, que no se use para ajustar.
2. Stock visible en cada tarjeta, los sin stock al final al ordenar por precio y estados coherentes entre secciones.
3. «1,5 millones» en el formulario del inicio y confirmación del monto entendido.
4. Backup: tomar como contado el precio con transferencia.
5. Categorías:
   - «Fan» no convierte una placa de video en refrigeración;
   - bicicletas y tóners afuera;
   - notebooks de ShopGamer.
6. Armado: RAM en pares, sin SO-DIMM en una PC de escritorio y placa compatible con overclock para procesadores K.
7. Textos incoherentes: Comparar («550 W, la otra 550 W»), Encontrá («las otras dos columnas»).

**Etapa 11 (celular y app)**
- Encabezado compacto con «Buscar» en la barra inferior.
- Precio arriba en la ficha y botones de 44 px en las tarjetas.
- assetlinks y `.nojekyll`.
- Tope al caché y aviso de versión nueva.
- JSON partidos por categoría.

**Etapa 12 (diferencial y crecimiento)**
- Costo real de las cuotas (recargo y CFT).
- Fichas con título propio y vista previa al compartir.
- 404 real.
- Analítica.

**Lo que tiene que decidir Bruno**
- Titular y correo de contacto (Ley 25.326).
- Activar la analítica.
- Aceptar los PR de Dependabot.
- Cron externo.
- Cuenta de Play Console y testers.
