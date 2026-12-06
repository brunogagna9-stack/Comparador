# 56 — Revisión antes / después de la etapa 10

Fecha: 2026-12-06. Publicación: main `a3a8c1f` (respaldo previo: `respaldo-antes-etapa-10` = `1323b91`).
Deploy: run 47628012407 (éxito). Calidad: run 47614690301 (éxito).

Método: se guardaron dos copias del sitio en producción, una antes de publicar
(`meta.updated` 2026-12-06 07:59) y otra después (08:44). Las dos se midieron
con los mismos scripts. Los datos de precios cambian entre corridas, así que
en las mediciones del asistente cada versión se evaluó contra sus propios datos.

## 1. Asistente

| Banco de preguntas | Antes | Después |
|---|---|---|
| Jueces + prueba ciega 1 + conversaciones (100) | 36/100 | 100/100 |
| Banco propio generado (226) | 226/226 | 226/226 |
| Preguntas nuevas, nunca vistas (comparación independiente) | 39/80 (48,8 %) | 58/80 (72,5 %) |

Advertencia: el banco de 100 se usó para entrenar, así que el 100 % no
mide cómo responde ante preguntas nuevas. Lo que sí mide eso es la fila de
preguntas nuevas, y las pruebas ciegas previas a la publicación
(51 % y 50 %).

Ejemplos medidos en producción (Pixel 7):

| Pregunta | Antes | Después |
|---|---|---|
| ¿Qué es el TDP? | Listaba coolers | Da la definición |
| rtx 4060 o rx 7600 | Listaba notebooks | Compara las dos placas |
| 1 palo y medio | Sin datos | Arma para $1.500.000 |
| gracias capo | Sin datos | «¡De nada!» |
| Precio del Ryzen 5 7600 | $454.900 | $360.900 (oferta más barata con stock) |
| y qué mother le pongo (tras un armado AM5) | Placa LGA1700 sin stock | Placas AM5 con stock |

### Comparación independiente con 80 preguntas nuevas

Un evaluador independiente hizo 80 preguntas que nunca se usaron para entrenar:
60 sueltas y 4 conversaciones de 5 mensajes. Las mismas preguntas fueron a las
dos versiones. Detalle completo en `56-anexo-asistente-80-preguntas.md`.

| Grupo | n | Antes | Después |
|---|---|---|---|
| Precios | 13 | 46 % | 77 % |
| Comparaciones | 7 | 29 % | 71 % |
| Compatibilidad | 7 | 86 % | 100 % |
| Datos técnicos | 7 | 86 % | 86 % |
| Recomendaciones | 7 | 57 % | 86 % |
| Cuotas y tiendas | 7 | 43 % | 86 % |
| Glosario | 5 | 100 % | 100 % |
| Trampas | 7 | 29 % | 86 % |
| Conversaciones | 20 | 25 % | 35 % |
| **Total** | 80 | **48,8 %** | **72,5 %** |

Mejoraron 21 respuestas y empeoró 1. No apareció ningún precio inventado en ninguna de las dos versiones.

## 2. Datos

| Medición | Antes | Después |
|---|---|---|
| Ofertas de Backup con precio por transferencia | 0 / 1178 | 1178 / 1178 |
| Placas de video dentro de «Refrigeración» | 9 | 0 |
| Fuentes dentro de «Accesorios» | 7 | 0 |
| Bicicletas / tóneres dentro de «Almacenamiento» | 15 | 0 |
| Notebooks «Not …» dentro de «Otros» | 9 | 0 |
| Cámaras CCTV / proyectores dentro de «Monitores» | 2 | 0 |
| Productos totales | 29.409 | 29.363 |

Ejemplo de Backup: lista $22.800 → transferencia $20.520 (10 % menos).
Ese descuento se asume fijo. Si la tienda lo cambia, hay que actualizarlo
a mano (`scrapers/woo.py`).

## 3. Armador

| Caso | Antes | Después |
|---|---|---|
| RAM 16 GB DDR5 sugerida | 1×16 GB 4800 MHz (EZ) | Kit 2×8 GB 5600 MHz (ADATA XPG) |
| Placa para Core Ultra 5 245K | H810 (gama de entrada) | B860 |

Costo: la RAM en kit doble canal sale más cara ($528.045 contra $384.999
en esta muestra). Rinde más, pero sube el total del armado.

## 4. Web (Pixel 7, producción)

| Medición | Antes | Después |
|---|---|---|
| Inicio, presupuesto «1,5 millones» | b=15 | b=1.500.000 |
| Tarjetas con estado de stock visible | 0 | 15 |
| Orden por precio | Primera tarjeta $620.202, sin stock y sin aviso | Las tarjetas sin stock van al final, con etiqueta |
| Orden guardado en la URL | No | Sí |
| Búsqueda «rtx 4060», primer resultado | Una PC armada | Placas de video |
| Errores de JavaScript | 0 | 0 |

## 5. Regresiones y pendientes

Lo que empeoró:

1. **Conversación, «y de 6000mhz?»** (después de hablar de RAM para un 9700X).
   Antes mostraba memorias de 6000 MHz. Ahora lista procesadores, porque arrastra el modelo de la charla.
2. **Conversación, «y si le sumo 200 mil más?»** Ahora toma $200.000 como presupuesto en lugar de sumarlo y llegar a $1.200.000.
3. **Conversación, «y la fuente cuál?»** Ahora recomienda una fuente de 1600 W a $1.575.015 para una PC de 1,2 millones.
4. **Al agrupar por producto se esconden ofertas.** Pasa en el 7800X3D, la 9070 XT y la 5060 Ti.
   A veces queda oculta la oferta más barata con stock confirmado.
   Además, el encabezado dice «con stock», pero la primera oferta tiene «stock sin confirmar».
5. **Armador:** la RAM en kit doble canal sube el total (ver la sección 3).

Lo que sigue fallando (en las dos versiones):

- **Conversaciones:** 12 de 20 mensajes son incorrectos.
  No suma presupuestos, olvida el uso que ya dijo el usuario y no arma un total.
- **Producto + tienda en la misma pregunta** («rtx 5070 en Compragamer»): devuelve la ficha de la tienda.
- **«No tengo ese dato» cuando el dato está:** el bus de la 4060, la RAM para el 9700X, cuál conviene entre la 5060 y la 5060 Ti.
- **Mezcla de categorías:** SODIMM con DDR5 de escritorio, un pendrive al pedir «32gb».
- **Premisas falsas sin corregir:** «la RX 7600 es mejor que la RTX 4080, no?».

Conclusión: la actualización mejora con claridad las preguntas sueltas (de 57 % a 85 %: 34/60 → 51/60).
Las conversaciones de varios mensajes siguen flojas (de 25 % a 35 %), y ahí están casi todas las regresiones.
