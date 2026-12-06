# 57 — Etapa 11: intérprete con IA gratuito para el asistente (en la rama etapa-11, sin publicar)

## Qué se hizo

- **Intérprete con IA** (`worker/asistente-ia.js`): corre en Cloudflare Workers AI, con el cupo gratuito y el modelo Llama 3.1 8B.
  - Solo reescribe los mensajes de seguimiento de una conversación para que se entiendan solos («¿y la Ti?» → «cuánto sale la RTX 5060 Ti»).
  - No responde precios ni datos: eso lo siguen haciendo las reglas, con el catálogo.
- **Protecciones** (se agregaron después de la primera prueba a ciegas). Si alguna se activa, se descarta la reescritura y se usa el mensaje original:
  - la reescritura solo puede usar palabras que ya estén en la conversación: no puede agregar modelos, marcas, categorías ni montos;
  - un monto nuevo tiene que salir de sumar o restar montos de la charla;
  - no puede perder palabras nuevas del usuario ni el modelo base;
  - no se reinterpretan los mensajes que ya se entienden solos, los saludos ni los pedidos de total.
- Si la IA no está desplegada, tarda, falla o se agotó el cupo, el asistente sigue igual que antes, sin avisos.
- Cuando la IA reinterpreta un mensaje, la respuesta muestra «Entendí: «…»».
- **Correcciones de reglas encontradas en la revisión y en las tres rondas a ciegas:**
  - producto o categoría en una tienda, y la tienda más barata para un producto;
  - premisas falsas;
  - bus, núcleos y arquitectura de las placas de video;
  - preguntas con «salen», «cuestan» o «valen»;
  - no mezclar modelos parecidos (RX 7600 con 7600 XT);
  - no esconder la oferta más barata con stock confirmado;
  - búsquedas por categoría con todos los atributos (memoria, SSD, pulgadas, marca, certificación, wifi);
  - guía de fuente cuando no hay placa de video elegida;
  - total de las piezas vistas en la charla;
  - consumibles vencidos fuera del catálogo.
- **Dos errores que ya estaban en la versión publicada:**
  - en las comparaciones de placas, el porcentaje de 4K se le atribuía al ganador de 1080p aunque ganara la otra;
  - el porcentaje salía mal cuando se nombraba primero la placa más lenta.

## Resultados (evaluadores independientes, preguntas nuevas en cada ronda, verificadas contra los datos)

| Ronda | ANTES (publicada) | AHORA (rama) | Mejoraron / empeoraron |
|---|---|---|---|
| 1 (77 respuestas) | 49 % | 61 % | 11 / 2 |
| 2 (88 respuestas) | 42 % | 58 % | 20 / 3 |
| 3 (86 respuestas) | 41,9 % | 64,0 % | 23 / 2 |

En la ronda 3, las preguntas sueltas pasaron de 57,5 % a 75 %, y los seguimientos de conversación de 19,4 % a 47,2 %. En las tres rondas, ninguna de las dos versiones inventó un dato.

Después de cada ronda se corrigieron las fallas que encontró. Los números de cada ronda miden la versión anterior a esas correcciones: el resultado de la ronda 3 no incluye la corrección del porcentaje de rendimiento.

## Lo que sigue fallando

- **Cuotas:** no busca la opción más barata en la cantidad de cuotas pedida.
- **Requisitos de juegos:** «¿la RX 580 corre Cyberpunk?».
- **Seguimientos que piden razonar:** «¿me alcanza para una 5070 Ti?», «y si estiro a 1,5?».
- **Errores de la IA:** todavía reinterpreta mal alrededor de 1 de cada 4 o 5 mensajes. Ejemplo: la IA cambió de placa al preguntar «¿y en cuotas?».
- **Modelos inexistentes:** cuando uno aparece en la charla («5070 Super»), contamina los mensajes que siguen.

## Costo y límites

- **Consumo medido:** cada reinterpretación usa unos 790 tokens de entrada y 19 de salida, alrededor de 4 «neuronas». El cupo gratuito es de 10.000 neuronas por día, o sea unas 2.500 reinterpretaciones diarias. Es una estimación hecha con el mismo tokenizador.
- **Si se agota el cupo:** en el plan gratuito, las llamadas fallan y no se cobra nada.
- **Pruebas:** se hicieron con el mismo modelo, cuantizado (Q4), corriendo en la CPU de este entorno. En Cloudflare el modelo es la versión fp8, que debería rendir igual o un poco mejor, y la respuesta tarda alrededor de un segundo, no los 10 a 15 segundos de estas pruebas.
- **Pendiente:** no está verificado en Cloudflare de verdad, porque falta que Bruno haga los pasos de `docs/activar-ia-cloudflare.md`.
