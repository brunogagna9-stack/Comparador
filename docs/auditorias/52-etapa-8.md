# Etapa 8 · Correcciones de los 5 jueces (Fase 1 «confianza» y Fase 2 «sensación de app»)

Rama: `etapa-8` (sin publicar; espera autorización).

## Fase 1 · Confianza en los datos

| Problema que marcaron los jueces | Qué se hizo | Evidencia |
|---|---|---|
| Bajas de precio falsas (picos de un día, vaivén lista/contado) | `real_change`: no se anuncia un cambio si el precio anterior duró menos de 2 días y volvió al de antes, si vuelve a la mediana de 30 días tras un pico ≥ 25 %, o si la serie alternó 3+ veces ±15 % en 14 días | Con los datos publicados: «bajaron» 1936 → 869, «subieron» 4278 → 3095. Titan 240, Elite 681 y Masterliquid ya no figuran. Test `test_actualizacion_51_cambios_reales` |
| La portada mostraba bajas de productos sin stock | «Bajas recientes» excluye ofertas sin stock y anómalas | `home_summary` |
| ~50 fichas cambiaban de dirección por corrida | `stabilize_ids`: un producto que comparte publicaciones (misma URL) con uno de la corrida anterior conserva el id; alias acumulados | Simulación con dos corridas reales: ids viejos perdidos sin redirección 656 → 38 (los 38 ya no se publican en ninguna tienda). Test `test_actualizacion_51_ids_estables` |
| Monitores y fuentes repetidos (Solarmax SX24F2 en 13 fichas, Corsair RM750e en 12) | Unión por código de modelo del título, respetando color, revisión (V2, 2025, Shift, X24), eficiencia (Gold/Platinum) y outlet; los combos nunca se unen | Monitores 1601 → 995 fichas, fuentes también bajan; revisé las uniones con precios muy distintos y corregí combos y Gold/Platinum. Test `test_actualizacion_51_monitores_y_fuentes` |
| Combo Athlon 3000G + placa + 8 GB en la ficha del procesador suelto | Las ofertas con placa o memoria se separan y no entran en la unión de CPUs | Test `test_actualizacion_51_combo_no_se_une_al_procesador` |
| Basura en categorías | Cámaras/alarmas → otros; Echo Show, Tramontina, contadora de billetes, protector de Switch → fuera; volantes → periféricos; UPS → otros; routers → redes; fuentes 12 V → accesorios; lectores de memoria → accesorios; «Tarjeta madre» → motherboards; «Water Cooling» → refrigeración | Test `test_actualizacion_51_categorias` (18 casos, incluye los que no deben cambiar: webcams, discos CCTV, switches de teclado) |

### Asistente
- «RTX 5060 más barata» devolvía una GT 210: ahora filtra por el modelo exacto (y por números sueltos si no reconoce el modelo). «SSD 1 TB» ya no trae discos externos.
- «Tengo Ryzen 5 3600 y GTX 1660, ¿qué mejoro?» → lleva a «¿Qué actualizar?» con el equipo ya cargado.
- «800000» sin puntos se toma como presupuesto.
- Si en medio del recomendador preguntás otra cosa (qué es la VRAM, comparar, cuotas), responde eso en lugar de volver a pedir el presupuesto; y si el presupuesto no alcanza, ofrece subirlo con un botón.
- El saludo siempre queda primero aunque escribas mientras carga (probado con el catálogo demorado 2,5 s).
- 25 pruebas del asistente OK (5 nuevas).

## Fase 2 · Sensación de app

- Celular: barra de navegación fija abajo (Inicio, Productos, Armar PC, Encontrá, Asistente). Reemplaza los botones flotantes que tapaban el contenido. Se oculta cuando hay una ventana abierta.
- El botón «atrás» del teléfono cierra el asistente, la ficha rápida, la lista y los filtros en lugar de salir de la página. Probado: cierra y la dirección con los filtros se conserva.
- Botones del encabezado de 44 px en celular. Único elemento por debajo: el logo (alto 30 px, ancho 172 px).
- Encabezado sin desborde horizontal entre 1000 y 1400 px (antes se salía 120–230 px).
- Manifiesto completo: id, categorías, íconos «maskable» 192 y 512, íconos de atajos de 96 px, 4 atajos, capturas de celular y de escritorio, theme_color igual al encabezado.
- iPhone: etiquetas de pantalla completa y nombre corto; guía «¿Se puede instalar como app?» en Preguntas (Android, iPhone, computadora) y «Instalar la app» en el pie (en Android abre el instalador).
- Aviso «Sin conexión: estás viendo los últimos precios guardados».
- Gráfico de historial: mejor precio de cada día + las 4 tiendas más baratas (antes podía tener 27 líneas).
- Página 404 con encabezado, pie y barra de navegación.
- Contraste en modo oscuro: texto oscuro sobre el azul claro (asistente, «Quitar búsqueda», ficha rápida).
- Presupuesto de la portada con estilo; etiqueta asociada en Comparar.
- Encontrá: las preguntas aparecen en ~0,4 s y el catálogo (sin productos sin stock, −15 %) baja mientras respondés. Aviso «Viene sin Windows» para equipos FreeDOS; «mayor rendimiento» solo con procesador conocido; botones para seguir cuando no hay resultados.
- Service worker v5 para que la app instalada tome los cambios.

## Verificación
- `python3 tests/run_tests.py`: OK (incluye JS, asistente y cuentas).
- Recorrido de las 16 páginas en celular (Pixel 7) y PC (1366 px): sin errores de JavaScript ni desborde horizontal.
- Control de calidad en GitHub sobre la rama (run 46298177520): éxito.

## No hecho (queda para después)
- «Armado de PC» sigue bajando armar.json completo (~1,1 MB comprimido) al abrir.
- El asistente todavía no menciona el último cambio de precio igual que la ficha.
- Tiendas sin stock legible (Maximus, XT-PC, Compufan, Armytech) y pesos de notebooks: sin cambios.
- Las 6 tiendas que bloquean (403) siguen sin leerse: no se fuerza el bloqueo.
- Fase 3 (Android en Play Store) necesita la cuenta de Play Console del usuario.
