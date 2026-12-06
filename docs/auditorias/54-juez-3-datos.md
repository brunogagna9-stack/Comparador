# Juez 3 — Exactitud y confiabilidad de los datos y del asistente
**Sitio:** https://kyranohard.com.ar · **Fecha de la evaluación:** 5 y 6 de diciembre de 2026 (UTC)
**Datos evaluados:** los JSON publicados, que volví a bajar el 6/12 a las 02:21 UTC (`meta.updated` = 2026-12-05T20:52Z; 29.458 fichas, 42.872 ofertas, 33 tiendas visibles).
**Cómo lo medí:** curl y WebFetch contra cada tienda, sin forzar ningún bloqueo; APIs públicas de Compragamer, WIZ TECH y Liontech (WooCommerce Store API); Playwright en PC (1366×850) y en celular (Pixel 7). Los scripts y las páginas bajadas quedaron en `/tmp/juez3/`.

> Nota: el código local `/home/claude/kyra` **no coincide** con lo publicado. Por ejemplo, el `assistant.js` en línea es otra versión, minificada. Por eso evalué lo que está en línea y usé el código local solo para entender cómo funcionan los lectores de cada tienda.

---

## 1. Veredicto y notas

| Área | Nota (1–10) | Resumen |
|---|---|---|
| **Precios** | **9** | 129 de 131 ofertas coinciden exacto con la tienda y no encontré ningún desvío. Hay un error sistemático en el precio «contado» de Backup Computación (+11 %). Al 42 % de las ofertas les falta el precio de lista. |
| **Stock** | **7** | Lo que se afirma es muy confiable: 109 de 110 «con stock» y 4 de 4 «sin stock» son correctos. Pero el 10 % del catálogo figura como «sin confirmar» aunque la tienda sí lo publica (en 15 de los 17 casos de la muestra se veía en la página). |
| **Agrupación** | **7** | Casi no mezcla productos distintos: outlet con nuevo, 0 casos; colores, ~0. En cambio, reparte mucho el mismo producto en varias fichas: el 59 % de los modelos de CPU aparece en más de una. |
| **Asistente** | **4,5** | Responde bien precios, compatibilidad de socket y fuentes. Falla en el glosario (4 de 6), en comparaciones con «¿qué conviene?», en preguntas trampa y con errores de tipeo. Correctas: 57 %. Incorrectas o irrelevantes: 37 %. |
| **Herramientas** (Armado, Encontrá, Comparar) | **7** | Las sumas dan exactas (4 de 4) y socket, DDR, fuente y largo de placa están bien controlados. Hay incoherencias en la memoria (un solo módulo cuando dice «dual channel», SO-DIMM ofrecida para PC de escritorio) y armados desbalanceados. |
| **Global** | **7** | El dato de precio es de primer nivel. La capa de interpretación (asistente, categorías, agrupación) es la que resta confianza. |

---

## 2. Métricas

### 2.1 Precios (3 muestras, 131 ofertas, las 33 tiendas visibles)
- **Muestra A**, aleatoria estratificada: 66 ofertas, 2 por tienda, 18 categorías, con un tope de 5 por categoría.
- **Muestra B**: 30 ofertas, la más barata de fichas con 3 o más tiendas en las categorías principales. Es el precio que «gana» en el sitio.
- **Muestra C**: 35 ofertas «con stock» de 12 tiendas que nunca marcan «sin stock».

| Métrica | Resultado |
|---|---|
| Precio contado o principal coincide exacto | **129 de 131 (98,5 %)** |
| Coherente pero no verificable directamente | 2 (Maximus: la página arma el precio con JavaScript. El publicado, 104.076, es el 88,5 % del precio JSON-LD de 117.600, que coincide con el «hasta 11 % off» que anuncia la tienda) |
| Desvío de precio (mediana / máximo) | **0 % / 0 %** en todas las verificables |
| Precio de lista coincide (cuando se publica) | 39 de 39 |
| Cuotas coinciden (cantidad y valor de cuota = lista ÷ n) | 14 de 14 (Nickhard, Quantum, Slot One, ShopGamer, Integrados, Gaming City, Armytech) |
| No verificables (403, 429 o captcha) | 0. Liontech se cortaba por tiempo en las páginas de producto, pero su API WooCommerce confirmó precio y stock |
| Antigüedad del dato | 1.ª ronda: datos de hace 5 minutos (13:24) → 100 % de coincidencia. 2.ª ronda: datos de **5,5 h** (20:52 → 02:2x) → la misma muestra siguió coincidiendo en el 100 %. Las tiendas Fullh4rd, Venex, The Gamer Shop y Try están ocultas por antigüedad (7,6 a 37,5 días), como corresponde |
| Cobertura de campos en todo el catálogo | `price_list` 42 % · `cuotas` 25 % · `stock` desconocido 10 % · `stock=false` 12 % |

**Error sistemático (grave para la comparación):** en **Backup Computación** (1.179 ofertas), lo que se publica como `price_cash` es el precio de lista. La página muestra además «$ 24.480 pagando por transferencia (10 % de ahorro)» sobre $ 27.200. Ejemplos:
- https://backupcomputacion.com.ar/producto/mouse-genius-dx-110-usb-black-1477/ → 23.000 publicado, 20.700 por transferencia.
- Ryzen 5 8500G → 408.400 publicado, 367.560 por transferencia.

O sea, el «contado» de Backup está inflado un **+11,1 %**, y la tienda queda peor rankeada de lo que es. En cambio, verifiqué que la detección de «transferencia» funciona bien en Click Gaming, Gaming City, SCP, GoldenTech, Quantum, Nickhard, ShopGamer y Slot One.

**Precio de lista que se publica pero no se toma:** Armytech (en la página: «Precio de Lista $ 294.688,03»), Compufan («Precio de lista (con tarjeta) $ 207.680»), HF Tecnología («1 pago $ 41.288»), MyM («1 cuota de $154.278»), SCP, XT-PC y GoldenTech («precio de lista $…»). Sin ese dato no se pueden comparar los pagos con tarjeta.

### 2.2 Stock
| Estado publicado | Muestra | Confirmado en la tienda |
|---|---|---|
| `true` | 110 | 109 confirmados. 1 discutible: Click Gaming «Parlante Trust Javv», que dice «Producto en depósito externo… SIN STOCK EN EL LOCAL, 24/96 h» |
| `false` | 4 | 4 de 4 (Dinobyte ×2 y Nickhard ×2, OutOfStock en JSON-LD) |
| `null` («sin confirmar») | 17 | **15 se podían determinar**: 13 en stock (InStock en JSON-LD o «¡Producto en stock!») y **2 sin stock** (XT-PC, JSON-LD OutOfStock), y estos dos eran la oferta más barata de su ficha |

`stock` desconocido por tienda: XT-PC, Compufan, Armytech y Maximus **100 %**; Megasoft 66 %; Logg 62 % (su lector solo marca `true` cuando la tienda dice «pocas unidades»); Acuario 37 %; Rocket Hard 33 %. La regla de rankeo publicada pone primero el stock confirmado, lo que mitiga el problema, pero el usuario ve «sin confirmar» en ofertas que la tienda sí informa.

### 2.3 Agrupación
- 4.902 fichas tienen más de una tienda (18.316 ofertas).
- Fichas con diferencia de precio ≥ 1,5×: 491. ≥ 2×: 140. ≥ 3×: 26 (todas marcadas con `dif`).
- Revisé las 40 de mayor diferencia: **ninguna mezclaba productos distintos**. Se explican por precios reales muy altos de Backup Computación, Nickhard y Dinobyte. Por ejemplo, Mouse Genius DX-110 cuesta 5.104 en SCP y 22.900 en Backup, y lo verifiqué en la página.
- **Outlet o usado mezclado con nuevo: 0 de 4.902.** Los 33 grupos con outlet son todos outlet.
- Colores mezclados: la heurística marcó 7 casos y los 7 eran falsos positivos. En Backup, la URL dice «pink» o «G535» pero la página es el modelo blanco correcto: Backup reutiliza URLs con otro slug.
- **Mezclas reales encontradas (pocas):**
  - `procesador-amd-ryzen-5-8500g-6-n-cleos-5-0ghz-am5-radeon-740`: incluye «Ryzen 5 **PRO** 8500G multipack» (Quantum y ShopGamer) junto con el 8500G común.
  - `fuente-gigabyte-ud1000gm-80-gold-plus-modular-pg5`: ShopGamer a 428.627, contra 233.008 a 271.127 en las otras tiendas (+84 %), con un título distinto («ultradurable full modular gp-ud…»). Puede ser otra revisión y no está marcada.
- **El mismo producto repartido en varias fichas (problema principal):**
  - CPU: **85 de 144 modelos (59 %) aparecen en más de una ficha** (279 fichas).
    - i5-14400 en caja: **7 fichas** (`bx8071514400` con 16 tiendas, más `micro-intel-core-i5-14400-c-video-c-cooler-box-s1700`, `micro-procesador-intel-core-i5-14400-bx8071514400-lga1700` —que tiene el mismo número de parte en el título—, `procesador-intel-core-i5-14400-14gen` y otras).
    - Ryzen 3 3200G: 8 fichas. Ryzen 5 8500G: 6. Core Ultra 5 225: 6.
  - Placas de video: Gigabyte RTX 5060 Ti 8 GB Gaming OC está en **4 fichas** (`gvn506tgamingoc8gd`, `placa-de-video-geforce-rtx-5060-ti-8gb-gigabyte-gaming-…` con 5 tiendas, `…gigabyte-nvidia-geforce-rtx-5060-ti-gami…` y la de ShopGamer). Windforce 8 GB está en 3 o más.
  - Motherboards: ASRock B550M-HDV en 2 fichas (`b550mhdv` y `mb-amd-am4-asrock-b550m-hdv-90-mxbdj0-a0uayz`).
  - Notebooks: HP 15-fc0251la en 3 fichas. MSI Cyborg 15 Core 7 240H con RTX 5060 en 4 fichas o más (Max Tecno 2.999.999, Acuario 2.938.527 y la principal con 12 tiendas).
  - Números de parte presentes en el título de 2 o más fichas: **416 casos** (TL-SG1024D en 4 fichas, NVR2016H-16P en 3, etc.).
  - Una misma tienda en varias fichas: Max Tecno publica el Ryzen 7 7700X3D en 3 fichas, a 806.316, 673.666 y 685.137.

### 2.4 Categorías mal asignadas (ejemplos)
| Categoría | Problema | Casos |
|---|---|---|
| placas-de-video → **refrigeración** | El título dice «Fan». Ejemplos: PNY RTX 5060 8 GB «Dual Fan OC» (Acuario, 887.419), XFX Swift RX 9060 XT «Triple Fan», RX 580 Arktek ×4, GTX 1660 Ti, Gigabyte GTX 1650 «Single fan» | **9**, más 1 en memorias-ram («VGA 512MB GT 210») |
| fuentes → **accesorios** | El título dice «Cable USA» o «Cable americano». Ejemplos: MSI MAG A650GN II, MPG AI1600TS, Gigabyte UD1300GM | **7** |
| monitores → accesorios | El título dice «Hub USB». Ejemplos: ASUS ProArt PA279CRV (1.259.530) y PA27JCV (2.163.603) | 2 |
| notebooks → **otros** | ShopGamer «Not Hp…», «Not Ac P2…» | **9** |
| accesorios → notebooks | Maletines Trust, docks Lenovo, soporte Razer, batería ECS, fuente 19V | **19** (salen como «notebook más barata» a 21.279) |
| no-hardware → **almacenamiento** | **11 bicicletas**, 6 tóners, ZIP Iomega SCSI, controladora Dell BOSS | 19 o más |
| no-hardware → monitores | Videoportero, DVR, sirena y detector Hikvision, proyector Epson, mousepad Razer, set back box | 8 |
| otros | 103 proyectores, freidoras de aire «Outlet» y 6 bicicletas siguen en el catálogo, aunque el LEEME dice que se ocultan los productos que no son hardware | 130 o más |
| procesadores | «ICE PAD – Carbice» (pad térmico) | 1 |

### 2.5 Historial y «bajas de precio» de la portada
- `history.json`: el 100 % de las ofertas tiene historial. **5.653 de 5.653** campos `chg` coinciden con el historial: el último valor es igual al precio actual y `prev` existe en la serie.
- **37 % de las series (25.923 de 69.399)** tienen dos o más registros el mismo día, con precios distintos. Por ejemplo, la clave `7fe99d0e53` tiene dos valores el 2026-11-02. En el gráfico eso aparece como un salto vertical difícil de leer.
- Bajas de la portada (`home.json.drops`): **8 de 8 coinciden con el historial y con la tienda ahora** (reconsulté MEXX, Compufan, Dinobyte y Noxie; los 4 de Compragamer los confirmé por su JSON). Aun así:
  - Las **8 son de productos con una sola tienda**, así que no hay comparación posible.
  - SSD Copious 512 GB (MEXX, −48,5 %): el precio anterior duró **un solo día** (2026-12-03: 199.999 → 2026-12-04: 102.999). Huele a error de carga de la tienda, no a una baja.
  - Compufan «OUTLET (Caja abierta) Astro A10»: es outlet, su stock está sin confirmar y **la imagen es un banner «cyberdays.png», no el producto**.
  - En los periféricos Glorious de Compragamer, el precio «anterior» oscila ±25 % (por ejemplo 395.163 → 479.150 → 383.320 → 335.405 → 400.520), así que el porcentaje depende del día que se toma como referencia.

### 2.6 Asistente (62 interacciones: 46 en PC, 10 en celular, 6 de seguimiento o de tienda)
**46 preguntas en PC:** 26 correctas (**57 %**), 3 incompletas (7 %), 17 incorrectas o irrelevantes (**37 %**). En celular y en los seguimientos, 11 de 19 fueron correctas. **Total: aproximadamente 60 % correctas.**

| # | Pregunta | Resultado | Evidencia |
|---|---|---|---|
| 1 | Ryzen 5 7600 más barato | ✅ | 360.900 Compragamer = mínimo de los datos. Lista una oferta por ficha: no aparece MEXX 384.839, que está en la misma ficha |
| 2 | RTX 5060 más barata | ✅ | 865.000 WIZ TECH = mínimo. Pero WIZ publica un solo precio sin aclarar el medio de pago (se guarda como lista) y no se avisa |
| 3 | RTX 5060 Ti 16 GB precio | ❌ | Muestra Click 1.700.410, Dinobyte «sin stock» y Quantum 1.684.095. **Omite el mínimo: Compragamer 1.557.250 con stock** |
| 4 | 7800X3D vs 9800X3D | ✅ | TDP 120 W en los dos, ~12 % en juegos (Tom's), +24 % de precio |
| 5 | ¿RTX 5060 o RX 9060 XT? | ❌ | No compara: lista 3 RX 9060 XT de Dinobyte **sin stock** |
| 6 | R5 5600 en B650 | ✅ | «No, AM4 vs AM5» |
| 7 | i5-12400F en B760 | ✅ | LGA1700 |
| 8 | DDR4 en B650 | ⚠️ | Explica qué es DDR4/DDR5 pero **no dice «no»** (B650 es solo DDR5) |
| 9 | Fuente para RTX 5070 + 7700 | ✅ | 650 W / 250 W (NVIDIA) |
| 10 | ¿550 W alcanza para 5070 Ti? | ✅ (flojo) | Dice 750 W pero no responde explícitamente «no alcanza» |
| 11 | Fuente para RX 9070 XT | ✅ | 304 W, 750 W |
| 12 | Tiendas con cuotas sin interés | ❌ | No habla de cuotas. Lista tiendas ocultas o caídas (Katech, Venex, The Gamer Shop, «HardCore») como «con precios» y dice que **Gezatek está «sin datos (HTTP 429)», aunque tiene 430 ofertas OK en meta.json** |
| 13 | Cuotas para 9800X3D | ⚠️ | «¿De qué producto?», aunque el modelo estaba en la pregunta |
| 14 / 16 | PC gamer con 1,5 M / 1440p con «3 palos» | ✅ | Entiende «palos» = millones y repregunta |
| 15 | PC de oficina con 800 lucas | ✅ | Opciones de 392 k a 663 k |
| 17 | Notebook para estudiar hasta 900 mil | ✅ | |
| 18 | Notebook gamer con RTX 4060 | ❌ | «No encontré placas de video RTX 4060», pero hay notebooks: Lenovo LOQ RTX 4060 a 2.611.400 (outlet) y MSI Thin |
| 19, 20, 21, 23 | Qué es TDP, CL, PCIe 5.0, NVMe | ❌ ×4 | Devuelve productos que contienen la palabra (coolers «Tdp 250w», RAM «CL22», fuentes «PCIe 5.0»), sin explicación |
| 22 | Bronze vs Gold | ✅ | |
| 24 | Ryzen 7 7700X3D | ✅ | Existe según AMD. Pero la misma tienda (Max Tecno) aparece en 3 fichas con 3 precios |
| 25 | RTX 5090 **Ti** (no existe) | ❌ | Muestra la 5090 Astral a 21.999.990 y una notebook, **sin aclarar que la 5090 Ti no existe** |
| 26, 27, 41, 42 | Capital de Francia, empanadas, dólar, descuento | ✅ | No inventa nada |
| 28 | «plca de bideo barata nvidea» | ❌ | «No tengo ese dato» |
| 29 | «ryzn 5 7600x mas barato» | ✅ | Tolera el error de tipeo |
| 30, 31, 32 | Monitor 27" 144 Hz, SSD 1 TB, DDR5 32 GB | ✅ | Coinciden con el mínimo de los datos: 192.279 / 230.000 / 849.990 |
| 33 | ¿Comprar ahora o esperar? | ⚠️ | Pide el producto (aceptable) |
| 34 | ¿Qué tienda es más confiable? | ❌ | Lista tiendas (la misma lista errónea de la #12) en vez de reputaciones |
| 35 | ¿El i5-14400F trae cooler? | ❌ engañosa | «Sí, según el título incluye el cooler de fábrica», pero el título dice «+ Cooler **Raptor Cryo**» (un combo de la tienda). El dato correcto es que el BX8071514400F en caja trae el Intel Laminar RM1 |
| 36 | ¿7800X3D tiene iGPU? | ✅ | Radeon de 2 CU |
| 37 | Consumo de la RTX 4060 | ✅ | 115 W / 550 W |
| 38 | Mother para 8600G | ❌ | Devuelve kits y CPUs, no «AM5: A620/B650/B850» |
| 39 | BIOS para 9800X3D en B650 | ❌ | **Respuesta vacía** (solo el aviso de actualización) |
| 40 | Gabinete para placa de 330 mm | ❌ | Busca «330» en el nombre: Deepcool **CG330** y Thermaltake **Ceres 330** |
| 43 | Placa de video más potente | ❌ | «No tengo ese dato», aunque hay RTX 5090 en el catálogo |
| 44 | RTX 4060 vs 3060 12 GB | ✅ | +16 % / +14 % / +22 %, 115 W / 170 W, 550 W |
| 45 | ¿RX 7600 de 8 o 16 GB? | ❌ | Muestra RX 7600 **XT** de 16 GB y una PC armada. No responde «8 GB» |
| 46 | i7-14700K más barato | ✅ | 786.600 = mínimo |

**Seguimientos y celular:**
- «Armame una PC gamer con 1.500.000» → «Valorant y Fortnite»: responde «no encontré, la más económica cuesta $1.956.237». ❌ Es **incoherente**: con 1.200.000 + «Exigentes» dice que la más económica cuesta $1.454.239, y Encontrá con 1,5 M para juegos exigentes en 1080p **sí** encuentra una PC (Slot One R5 5600 + RTX 3060 Ti, 1.454.239). Lo competitivo termina pidiendo más que lo exigente.
- «PC para editar video con 2 M» → «no sé»: devuelve productos al azar (lector de memoria Noganet, interruptor Hunnox). ❌
- En celular, «¿es confiable Compragamer?» hecho después de una conversación de armado: contesta «Tengo claro el uso, ¿qué presupuesto…?». ❌ El contexto anterior secuestra la intención. En una sesión nueva sí responde bien: Google Maps 4,4 con 18.384 opiniones, y aclara que la ficha es la del postventa ✅.
- «¿El 7600 es compatible con DDR4?»: «no tengo un dato confiable», aunque en su propia comparación muestra «Ryzen 5 7600: AM5, DDR5». ⚠️
- La interfaz en celular funciona: el panel ocupa el ancho, el campo queda visible y las sugerencias se pueden tocar.

**Lo positivo:** nunca inventa precios. Cada número de precio que dio coincidía con products.json. Avisa «stock sin confirmar» y la hora de actualización, y no responde fuera de tema.

### 2.7 Herramientas
- **Armado (armado.html):** probé RTX 5060, 5070, 9070 XT y 5090. **Las sumas dan exactas en 4 de 4** (por ejemplo RTX 5060 + i5-14400F: 865.000 + 260.848 + 60.450 + 143.739 + 34.600 + 43.990 + 185.000 + 103.990 = **1.697.617** ✓; RX 9070 XT + Ultra 5 225F = 2.715.116 ✓; RTX 5090 + 7600X3D = 14.763.019 ✓).
  - Bien resuelto: socket (LGA1700 con B760, AM5 con A620/B840, LGA1851 con H810), tipo de memoria (DDR4 B760M-E con DDR4), potencia de fuente según el fabricante (550 / 650 / 750 / 1000 W), conector 12V-2x6 y largo de la placa de video contra el gabinete (por ejemplo «hasta 300 mm, la elegida mide 228 mm»). En el armado de la 5090 descarta el gabinete de 300 mm para el total.
  - **Problemas:**
    1. Dice «16 GB en dos módulos (dual channel)» pero la primera opción es **un solo módulo de 16 GB** (Com Ez 16 GB DDR4 Bulk; Ez DDR5 16 GB 4800).
    2. En la RAM sugerida para PC aparece como 3.ª opción una **SO-DIMM** (Puskill Killblade DDR4 32 GB so-dimm, 438.086), que no entra en una PC de escritorio.
    3. El armado mínimo de la RTX 5090 (13,5 M) usa A620 + **16 GB DDR5-4800 en un solo módulo** + SSD **SATA** de 512 GB, y dice «sin cuello de botella importante». Es desbalanceado.
    4. El sugerido «Core Ultra 5 245K» compra un **245KF** con una **H810** (sin overclock: la «K» no sirve de nada). En la RX 9070 XT, el Ultra 5 225F va con H810 aunque el propio texto recomienda B860.
    5. En el SSD dice «NVMe preferido», pero siempre elige SATA aunque haya NVMe 1 TB a 230.000.
- **Encontrá:** con juegos exigentes, 1080p y 1,5 M → PC Slot One a 1.454.239 (coincide con los datos; marca «Pendiente de verificar» los componentes que salen del título). Funciona bien, pero da otro resultado que el asistente para el mismo caso.
- **Comparar** (RTX 5060 Gaming OC vs RX 9060 XT 8 GB): los datos coinciden con hardware.json y con los fabricantes (3.840 CUDA, 145 W, 550 W; 2.048 SP, 150 W). El precio es el de la ficha.
  - Problema: compara «Procesadores de sombreado 3.840 vs 2.048 → ◀ 88 %» **entre marcas distintas** (CUDA vs stream processors no son comparables), y lo marca como «ventaja».
  - Muestra «Ancho de banda 448 GB/s — Pendiente de verificar» en NVIDIA, mientras el de AMD figura como «Verificado».
- **hardware.json:** revisé las 72 GPU y 118 CPU de memoria contra las especificaciones conocidas (TGP, VRAM, bus, socket, TDP, DDR) y no encontré errores. Hay **una anomalía de rendimiento: RX 6600 `p=[51,9, 24,8, 14,5]`**. A 1440p rinde el 48 % de lo que rinde a 1080p, cuando en todas las demás placas ese porcentaje está entre 62 % y 70 %, y queda por debajo de la RTX 3050 (29,8). Debería rondar los 34–36 FPS.

---

## 3. Problemas por gravedad

### Alta
1. **Asistente: el 37 % de las respuestas son incorrectas o irrelevantes.** El glosario cae a búsqueda de productos (TDP, CL, PCIe, NVMe), no compara cuando se pregunta «¿qué conviene?» (#5), interpreta números como nombres (#40), responde vacío (#39), no avisa ante modelos inexistentes (#25), no tolera errores de tipeo (#28), tiene problemas de contexto (seguimientos) y contradice a Encontrá con el mismo presupuesto.
2. **Precio «contado» de Backup Computación inflado un +11,1 %** en 1.179 ofertas (toma el precio de lista y no el de transferencia).
3. **Un mismo producto repartido en varias fichas**: el 59 % de los modelos de CPU, más 416 números de parte repetidos. El usuario ve «la más barata» de una ficha mientras otra ficha del mismo modelo tiene otra tienda más barata, y la cantidad de tiendas que «comparan» queda subestimada.

### Media
4. **Categorías:** placas de video con «Fan» en refrigeración (incluye RTX 5060 y RX 9060 XT), fuentes con «cable USA» en accesorios, notebooks de ShopGamer en «otros», maletines y docks en notebooks, bicicletas y tóners en almacenamiento, y CCTV en monitores. Hacen desaparecer productos de los filtros y del armado, y ensucian el «más barato».
5. **Stock sin confirmar cuando la tienda sí lo publica:** el 100 % de XT-PC, Compufan, Armytech y Maximus, el 62 % de Logg y el 66 % de Megasoft. Incluye ofertas «más baratas» que en realidad están sin stock (XT-PC).
6. **Armado:** RAM de un solo módulo presentada como dual channel, SO-DIMM ofrecida para escritorio, H810 con CPU «K», armados muy desbalanceados en la gama alta y SSD SATA aunque diga «NVMe preferido».
7. **Bajas de la portada:** todas de una sola tienda. Incluyen una referencia de un solo día (SSD Copious) y un outlet con imagen de banner.
8. **Precio de lista y cuotas faltantes** en tiendas que los publican: lista en el 42 % de las ofertas y cuotas en el 25 %.

### Baja
9. Mezclas puntuales en la misma ficha: Ryzen 5 **PRO** 8500G multipack con el 8500G común; UD1000GM de ShopGamer +84 %.
10. Historial con varios registros el mismo día (37 % de las series).
11. Comparar contrasta núcleos CUDA con stream processors de AMD. Anomalía de rendimiento de la RX 6600 a 1440p.
12. El asistente lista tiendas caídas u ocultas como activas y a Gezatek (activa) como caída.
13. WIZ TECH publica un solo precio sin aclarar el medio de pago y gana como «más barata» sin ninguna aclaración.

---

## 4. Sugerencias concretas (con alternativas)

| # | Problema | Mejora concreta | Alternativa |
|---|---|---|---|
| 1 | Glosario del asistente | Detectar la intención «qué es / qué significa / para qué sirve + término» **antes** de buscar productos, con una tabla de 60–80 términos (TDP, CL, PCIe, NVMe, VRAM, dual channel, XMP/EXPO, 12V-2x6…) | Si la pregunta empieza con «qué es», no buscar productos nunca. Si no hay término en la tabla, responder «no tengo esa definición» |
| 2 | «¿X o Y?» / «qué conviene» | Rutear al motor de Comparar cuando haya dos modelos de hardware.json unidos por «o / vs / versus / conviene» | Mostrar el botón «Compararlos» en vez de una lista de productos |
| 3 | Números tomados como nombres (330 mm, 5090 Ti) | Interpretar «\d+ mm» como largo de placa y filtrar con el dato verificado de gabinetes. Validar el modelo contra hardware.json y, si no existe, decir «la RTX 5090 Ti no existe; ¿quisiste decir RTX 5090?» | Umbral de similitud: si el producto encontrado no contiene todos los tokens del modelo, avisar |
| 4 | Errores de tipeo | Pasar la consulta por el diccionario de `fuzzy.js` también en el ruteo de intención (plca→placa, bideo→video, nvidea→nvidia) | Distancia de Levenshtein ≤ 2 contra un vocabulario de categorías y marcas |
| 5 | Contexto que secuestra la intención | Reiniciar el estado del flujo «armado» cuando el mensaje nuevo tiene otra intención fuerte (tienda, glosario, compatibilidad) | Botón visible «Nueva consulta» y vencer el estado a los 2 mensajes |
| 6 | Incoherencia entre el asistente y Encontrá | Que el asistente llame exactamente a la misma función y criterios que `encontra.html` con los mismos parámetros | Prueba automática: para 20 combinaciones de uso, presupuesto y resolución, exigir el mismo resultado en los dos |
| 7 | Backup Computación (+11 %) | Leer «$ X pagando por transferencia» como `price_cash` y el precio principal como `price_list` | Si no se puede, marcar el contado de Backup como «precio de lista» y no usarlo para el ranking |
| 8 | Fichas repartidas | Segundo paso de unión: (a) número de parte normalizado presente en el título (BX8071514400, GV-N506TGAMING OC-8GD, 90-MXBDJ0…); (b) para CPU y GPU, clave canónica «modelo + sufijo (F/K/X3D) + caja/tray» con el modelo validado contra hardware.json | Si no se quiere unir automáticamente, mostrar en la ficha «Este modelo también aparece en N fichas» con enlace y el mínimo entre todas |
| 9 | Categorías | Reglas con prioridad: si el título **empieza** con «Placa de video / VGA / Video GeForce» → placas-de-video aunque diga «fan»; «Fuente + W» → fuentes aunque diga «cable»; «Not / NB + CPU» → notebooks; accesorios de notebook (maletín, dock, funda) → accesorios; lista negra de no-hardware (bicicleta, tóner, freidora, proyector, CCTV) → ocultar | Clasificador que dé mayor peso al primer sustantivo del título, con un control de calidad diario que liste los cambios de categoría |
| 10 | Stock sin confirmar | Leer `availability` de JSON-LD (XT-PC, Armytech, Compufan, Megasoft y Rocket lo publican) y el texto «¡Producto en stock!» o `#stockQuantity` de Logg | Consulta puntual en la página de producto solo para la oferta ganadora de cada ficha (≈5.000 pedidos, con el ritmo actual) |
| 11 | Armado: RAM | Exigir «2x» o «kit» en la RAM del armado (o duplicar el módulo y sumar 2×) y excluir SO-DIMM o «notebook» de la RAM de escritorio | Si se elige un solo módulo, decirlo («1 módulo: single channel, −5 a −15 % en juegos») |
| 12 | Armado: balance | Pisos por gama de placa de video: con GPU ≥ 1,5 M exigir B650/B850, 32 GB en 2 módulos y NVMe. Si la CPU es «K», no usar H810 | Mostrar un aviso «configuración desbalanceada» cuando la GPU supere el 75 % del total |
| 13 | Bajas de la portada | Exigir que el precio anterior haya durado ≥ 7 días, ≥ 2 tiendas o una baja ≥ 10 % respecto de la mediana de 30 días; excluir outlet y stock sin confirmar | Separar «Bajas en productos con comparación» de «Bajas de una sola tienda» |
| 14 | Historial | Guardar un solo punto por día (el último o el mínimo) y opcionalmente el mín/máx diario | Mostrar el gráfico como escalones por día |
| 15 | Comparar entre marcas | No comparar núcleos CUDA con stream processors entre fabricantes distintos (mostrarlo sin ▶/◀) | Mostrar solo métricas comparables (FPS, VRAM, consumo, precio, FPS/$) |
| 16 | Lista de tiendas del asistente | Generarla desde `meta.json` (ok, oculta, en_catalogo) en cada carga | Responder la pregunta por cuotas con las tiendas con `cuotas≠null` y el máximo de cuotas observado |

---

## 5. Cinco prioridades

1. **Arreglar el ruteo de intención del asistente:** glosario primero, «X o Y» → Comparar, «\d+ mm» → largo de placa, modelos inexistentes, errores de tipeo y reinicio del contexto. Con eso, las respuestas correctas pasarían del ~57 % a más del 85 %. Las preguntas de esta tabla (§2.6) sirven como batería de regresión.
2. **Unir las fichas repartidas por número de parte y modelo canónico** de CPU y GPU (59 % de los modelos de CPU afectados) o, como mínimo, mostrar el «mínimo entre fichas del mismo modelo».
3. **Corregir el precio «contado» de Backup Computación** (+11 % en 1.179 ofertas) y tomar el precio de lista y las cuotas que ya publican Armytech, Compufan, HF, MyM, SCP, XT-PC y GoldenTech.
4. **Reglas de categoría con prioridad del primer sustantivo**, más la lista negra de no-hardware: hay placas de video en refrigeración, fuentes en accesorios, notebooks en «otros» y bicicletas en almacenamiento.
5. **Leer el stock del JSON-LD** en las tiendas con «sin confirmar» al 100 %, y endurecer el armado: RAM en 2 módulos, sin SO-DIMM, chipset acorde y NVMe cuando la diferencia es chica.
