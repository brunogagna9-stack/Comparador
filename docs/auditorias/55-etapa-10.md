# Etapa 10 · Confianza (correcciones de la ronda 54)

Rama `etapa-10` (sin publicar). Este informe se basa en los cinco jueces (`54-juez-*`) y en dos pruebas a ciegas del asistente hechas por evaluadores independientes (`54-prueba-ciega-1` y `-2`).

## Lo que se hizo

**Stock y productos**
- Cada tarjeta muestra «Con stock», «Stock a confirmar» o «Sin stock».
- Al ordenar, lo que no tiene ninguna oferta con stock va al final.
- La fila sin stock ya no se pinta como «la mejor» en la ficha.
- El filtro se llama «Ocultar sin stock», que es lo que hace.
- Buscar «rtx 4060» muestra primero placas de video, no PCs armadas.
- El orden elegido queda en la dirección: no se pierde al volver atrás.

**Inicio**
- El presupuesto entiende «1,5 millones», «palo y medio» y «800 mil», y muestra el monto entendido.
- Si el monto es absurdo (por ejemplo $15), avisa en lugar de buscar.

**Datos**
- Backup Computación: el contado es el precio con 10 % por transferencia que publica la tienda. Antes figuraba 11 % más cara.
- Categorías corregidas:
  - placas de video con «Dual Fan» que caían en refrigeración;
  - fuentes «Cable USA» que caían en accesorios;
  - PCs armadas escritas con «|»;
  - notebooks «Not Hp…» de ShopGamer;
  - cámaras de seguridad (CCTV) y proyectores, que ahora van a «otros»;
  - bicicletas y tóners, que se sacan del catálogo.
- `hardware.json`:
  - «Ti» ya no coincide con la palabra «tiene»;
  - el Core Ultra 5 250K Plus figura con gráficos integrados;
  - el dato de la RX 6600 a 1440p es el que publica Tom's Hardware (24,8 FPS), verificado.

**Armado**
- La RAM se elige en kit de dos módulos, como dice el texto (doble canal), y no usa memoria de notebook.
- Un Intel «K» ya no va con placas H810 o H610.
- Se prefiere una placa B si cuesta hasta 40 % más que la de entrada.

**Textos**
- Comparar no dice «puede obligarte a cambiar la fuente» si las dos piden la misma.
- Encontrá dice «Sirve para…» en lugar de «Puede clases virtuales».
- La descripción de Armado dice lo que hace.
- Comparar no marca como ventaja los núcleos de marcas distintas.

**Asistente**
- Entiende:
  - signos, errores de tipeo y abreviaturas («q», «xq»);
  - comparaciones del tipo «X o Y»;
  - «gracias»;
  - «lucas», «palos» y «y medio»;
  - «facu».
- Ya no se traba pidiendo el presupuesto.
- Recuerda el procesador y la placa de la conversación («esa placa», «ese micro», «y qué fuente le pongo»).
- Precios: muestra las ofertas ordenadas, primero las que tienen stock.
- Recomienda placa madre y RAM para un procesador.
- Compatibilidad: responde DDR por socket o chipset, BIOS, «¿alcanza una fuente de 550 W?» y si una placa entra en el gabinete.
- Datos técnicos: VRAM por versión, tipo de memoria (GDDR) y caché.
- Detecta modelos que no existen y corrige premisas falsas.
- Responde con datos reales sobre tiendas con cuotas y tiendas ocultas.
- Glosario ampliado.
- Seguimiento de una recomendación: «que tenga 16 GB», «¿y en cuotas?», «¿de esas cuál es más barata?».
- Con poco presupuesto para Valorant o Fortnite, ofrece una PC con gráficos integrados.
- Aclara que no tiene datos de consolas, celulares ni Mac.

## Medición del asistente (honesta)

| Conjunto | Antes | Después |
|---|---|---|
| Banco propio (226 preguntas generadas del catálogo) | 99–100 % | 99,6 % |
| Preguntas de los jueces 1 y 3 + prueba ciega 1 (100) | 45,6 % | 100 % |
| Prueba a ciegas 1 (115 preguntas nuevas, evaluador independiente) | — | 51,3 % (eran las preguntas originales; las falladas se corrigieron después) |
| **Prueba a ciegas 2 (145 preguntas nuevas, otro evaluador, después de las correcciones)** | — | **50 %** (57 % en preguntas sueltas, 27 % en conversaciones) |

Las preguntas conocidas pasan al 100 %, pero con preguntas nuevas el asistente queda cerca del 50–57 %. Un asistente por reglas no generaliza: cada ronda arregla lo que se probó, y aparecen fallas nuevas con preguntas distintas. **No inventa precios** (0 respuestas inventadas en las dos pruebas): cuando falla, muestra otra cosa o dice que no sabe.

**Opciones para decidir:**
1. Dejarlo así, marcado «beta», con sugerencias de preguntas que sí responde bien.
2. Seguir con rondas de prueba a ciegas y corrección (cada una sube algunos puntos).
3. Usar IA generativa sobre los mismos datos (el código ya tiene el punto de conexión «IA opcional»). Requiere una clave de API y tiene costo por pregunta.

## Verificación
- Pruebas: `run_tests.py` OK (Python, JS, asistente con 25 pruebas y cuentas).
- Bancos: propio 225/226; jueces y prueba ciega 100/100.
- Navegador: celular y PC sin errores. Verificados la tarjeta de stock, el orden, el presupuesto «1,5 millones» → $1.500.000 y el asistente con «¿Qué es el TDP?», «rtx 4060 o rx 7600» y «gracias capo».
- Control de calidad en GitHub sobre la rama (run 47614690301): success.
