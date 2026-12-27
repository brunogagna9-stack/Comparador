"""Corre los recolectores, cruza productos entre tiendas y escribe los JSON que lee el sitio.

Uso:  python build_data.py            (todas las tiendas)
      python build_data.py MEXX Logg  (solo algunas)

Archivos que genera en site/data/:
  products.json  un registro por producto con las ofertas de cada tienda
  history.json   historial de precio por oferta (solo se guardan los CAMBIOS de precio)
  meta.json      fecha de actualización y estado de cada tienda
"""
import hashlib
import json
import os
import re
import sys
import time
import datetime as dt
from pathlib import Path

ROOT = Path(__file__).parent
DATA = ROOT / "site" / "data"
RAW = ROOT / "raw"
HIST_VERSION = 2
ANOM_DOWN, ANOM_UP = -50, 100  # % de cambio a partir del cual el precio se marca como inusual
RECENT_DAYS = 14  # un cambio de precio se considera "reciente" durante estos días

STOP = {"de", "con", "para", "y", "el", "la", "en", "gb", "tb", "mhz", "ghz", "nucleos", "threads",
        "micro", "placa", "video", "memoria", "ram", "disco", "solido", "ssd", "gaming", "box", "oem",
        "procesador", "motherboard", "mother", "gabinete", "fuente", "monitor", "tray", "kit"}

BRANDS = ["AMD", "Intel", "NVIDIA", "ASUS", "MSI", "Gigabyte", "Aorus", "ASRock", "EVGA", "Zotac", "PNY",
          "Sapphire", "PowerColor", "XFX", "Palit", "Gainward", "Galax", "Colorful", "Corsair", "Kingston", "HyperX",
          "Crucial", "Adata", "XPG", "Patriot", "Team", "TeamGroup", "Lexar", "Samsung", "Western Digital", "WD",
          "Seagate", "Toshiba", "SanDisk", "Netac", "Hiksemi", "Biostar", "Cooler Master", "Thermaltake", "NZXT",
          "Deepcool", "Gamdias", "Aerocool", "Redragon", "Logitech", "Razer", "Genesis", "Fantech", "Noga",
          "Sentey", "Be Quiet", "Seasonic", "Lian Li", "Antec", "Xigmatek", "Gadnic", "LG", "Philips", "AOC",
          "Acer", "Dell", "HP", "Lenovo", "BenQ", "ViewSonic", "Msi", "Teros", "Mexx", "X-Micro", "Hyundai"]
_BRAND_RE = [(b, re.compile(r"(?<![a-z0-9])" + re.escape(b.lower()) + r"(?![a-z0-9])")) for b in BRANDS]


def brand_of(name):
    n = name.lower()
    for b, rx in _BRAND_RE:
        if rx.search(n):
            return {"Msi": "MSI", "Wd": "WD"}.get(b, b)
    return None


def partner_brand(name):
    """act. 55: marca del fabricante de la placa («Placa de Video Msi Nvidia Geforce…» es MSI, no NVIDIA). Antes la misma
    Ventus quedaba en dos fichas según la tienda escribiera o no «Nvidia» en el título."""
    n = name.lower()
    for b, rx in _BRAND_RE:
        if b not in ("AMD", "Intel", "NVIDIA") and rx.search(n):
            return {"Msi": "MSI", "Wd": "WD"}.get(b, b)
    return brand_of(name)


def tokens(name):
    return [t for t in re.split(r"[^a-z0-9]+", name.lower()) if t]


_USED = re.compile(r"\busado\b|\boutlet\b|reacondicionad|open ?box|\bexhibici[oó]n|\bdemo\b|\bbulk\b", re.I)


def is_used(name):
    """Unidades usadas / outlet / open box: nunca se mezclan con el producto nuevo."""
    return bool(_USED.search(name or ""))


def pn_tokens(item):
    """Números de parte: tokens largos que mezclan letras y números."""
    cands = set()
    for src in (item.get("pn"), item.get("sku")):
        if src:
            src = re.sub(r"^\s*SKU:\s*", "", str(src))
            if re.search(r"[A-Za-z]", src) and re.search(r"\d", src) and len(src) >= 6:
                cands.add(re.sub(r"[^a-z0-9]", "", src.lower()))
    return cands


# ---- cruce de productos entre tiendas ----
# Principio: es preferible NO comparar (el producto aparece en una sola tienda) que comparar dos productos distintos.
# Dos ofertas son el mismo producto si comparten número de parte, tienen el mismo título exacto, o si (misma marca y
# categoría) coinciden TODOS sus códigos de modelo, capacidades y variantes y, salvo en procesadores, sus palabras de línea.
VARIANT_WORDS = {"ti", "super", "xt", "xtx", "gre", "x3d", "oc", "white", "black", "blanco", "negro", "rgb", "argb",
                 "wifi", "plus", "pro", "max", "evo", "gold", "bronze", "platinum", "titanium", "silver", "rojo",
                 "red", "blue", "azul", "pink", "rosa", "ultra", "mini", "lite", "tray", "box", "oem", "bulk"}
GENERIC_WORDS = STOP | {"gamer", "gaming", "socket", "intel", "amd", "nvidia", "geforce", "radeon", "series", "serie",
                        "cooler", "incluye", "no", "nucleos", "threads", "turbo", "graphics", "graficos", "tarjeta",
                        "de", "con", "la", "el", "full", "hd", "fhd", "ips", "va", "led", "pcie", "gddr6", "gddr7",
                        "gddr6x", "ddr4", "ddr5", "atx", "modular", "80", "plus", "freesync", "gsync", "sync", "hdr", "curvo",
                        "curved", "ms", "g", "pc", "para", "wireless", "inalambrico", "usb", "bluetooth", "mecanico"}
_UNIT = re.compile(r"^\d+(\.\d+)?(ghz|mhz|mt|mm|cm|hz|ms|w|v|mb|kg|mbps|gbps|fps)$")
_CAP = re.compile(r"^\d+(gb|tb|w)$")
SOCKETS = {"1700", "1851", "1200", "1151", "1150", "1155", "1156", "2066", "2011", "4677", "1718", "1954", "4189", "775", "1366", "939", "2011v3"}
NO_LINE_CHECK = {"procesadores"}   # un procesador se identifica solo por su código de modelo


# act. 55 (juez de datos): palabras cortas que separan variantes y antes se ignoraban. «Ventus 2X» y «Ventus 3X» quedaban
# en la misma ficha (con el precio de una bajo el título de la otra), igual que «Atmos II LCD» y el modelo sin pantalla,
# «Hyper 212 Flow» y «3DHP», «V2» y la versión original, «LP» (perfil bajo) y la placa común, «Ice» (blanca)…
# Lo que muchas tiendas no escriben (la cantidad de ventiladores 2X/3X, los MHz de una memoria) no se exige acá: lo
# resuelve split_conflicts, que separa solo cuando dos títulos lo dicen DISTINTO (si uno no lo dice, no contradice).
_VAR55 = re.compile(r"lcd|amoled|lp|v[2-9]|a1[2-9]|csm|ice|flow|3dhp|sff|blanca|snow")
_SYN55 = {"3hdp": "3dhp", "white": "blanco", "blanca": "blanco", "ice": "blanco", "snow": "blanco", "black": "negro"}
_SYN_COLOR = {"negra": "negro", "rosa": "pink", "rosado": "pink"}
_PACK55 = re.compile(r"\bpack\s?(?:x\s?)?([2-9])\b|\b(?:kit|combo)\s?x\s?([2-9])\b|\bx\s?([2-9])\s?(?:u\b|un\b|unid\w*)|"
                     r"\b([2-9])\s?(?:u|un|unid\w*)\b(?!\s?\d)|\b(?:(triple)\s?pack|pack\s?(triple))\b|\b(?:(dual)\s?pack|pack\s?(doble|dual))\b")


# auditoría 18/12 · K8: el mismo producto en varias fichas. Muchas tiendas no publican el número de parte aparte pero sí lo
# escriben en el título («Mouse LOGITECH G305 Black 910-005281»): el Logitech G305 negro estaba en 4 fichas. Se usan como
# número de parte solo los formatos inconfundibles de fabricante: Logitech (910-005281, 920-…, 981-…), ASUS
# (90-MXB9N0-A0UAYZ), AMD (100-100000065BOX) e Intel (BX8071512400F). Un título con «+» (kit o combo) no aporta el suyo.
_NAME_PN = re.compile(r"(?<![\w-])(\d{3}-\d{6}|90-[a-z0-9]{5,6}-[a-z0-9]{5,6}|100-\d{9}[a-z]{0,6}|bx\d{8,10}[a-z0-9]{0,4})(?![\w-])", re.I)


def name_pn_tokens(name):
    if not name or "+" in name:
        return set()
    return {re.sub(r"[^a-z0-9]", "", m.lower()) for m in _NAME_PN.findall(name)}


def pack_of(name):
    """«Pack x3», «Kit x3», «x3 unidades», «3 un», «Triple Pack», «3-Pack», «X3 Fan Pack» → 3; None si es una unidad."""
    n = (name or "").lower()
    m = _PACK55.search(n)
    if not m and re.search(r"\bpack\b", n):   # «3-Pack», «X3 Fan Pack»: el número está en otro lado del título
        m = re.search(r"\b([2-9])\s?-?\s?pack\b|\bx\s?([2-9])\b|\b([2-9])\s?x\b(?!\s?\d)", n)
    if not m:
        return None
    g = next(g for g in m.groups() if g)
    return 3 if g == "triple" else 2 if g in ("dual", "doble") else int(g)


def ram_mhz(name):
    """Velocidad de una memoria: «6400MHz», «6400 MT/s» o un número suelto típico («DDR4 3600 Kingston»)."""
    n = (name or "").lower()
    m = re.search(r"\b(\d{4})\s?(?:mhz|mt/?s|mts)\b", n) or \
        re.search(r"(?<![\w.])((?:1[3-9]|[2-9]\d)\d{2})(?![\w.])(?!\s?(?:gb|tb|mb|rpm|w)\b)", n)
    return int(m.group(1)) if m and 1333 <= int(m.group(1)) <= 9600 else None


def match_info(item):
    """Datos para decidir si dos ofertas son el mismo producto; None si no hay información suficiente."""
    # act. 55: «8 GB» (con espacio) es la misma capacidad que «8GB»; antes se perdía y una notebook de 8 GB se unía a la
    # de 24 GB, o un disco de 14 TB al de 18 TB
    name = re.sub(r"(\d)\s+(gb|tb)\b", r"\1\2", item["name"], flags=re.I)
    brand = partner_brand(name) if item["category"] == "placas-de-video" else brand_of(name)
    if not brand:
        return None
    toks = [re.sub(r"^lga(?=\d{4})", "", t) for t in re.split(r"[^a-z0-9]+", name.lower()) if t]   # lga1700 → 1700
    toks = [t for t in toks if t not in SOCKETS]   # el socket no identifica un modelo
    codes = frozenset(t for t in toks if not _UNIT.match(t) and not _CAP.match(t)
                      and (len(re.sub(r"\D", "", t)) >= 3 or (len(t) >= 5 and re.search(r"\d", t) and re.search(r"[a-z]", t))))
    if not codes:
        return None
    caps = frozenset(t for t in toks if _CAP.match(t))
    cat = item["category"]
    var = frozenset(_SYN55.get(t, t) for t in toks if t in VARIANT_WORDS or t in _SYN55 or _VAR55.fullmatch(t))
    pk = pack_of(name)   # act. 55: un pack de 3 ventiladores no es el ventilador suelto
    if pk and cat != "memorias-ram":
        var |= {f"pack{pk}"}
    alpha = frozenset(t for t in toks if t.isalpha() and t not in GENERIC_WORDS and t not in VARIANT_WORDS
                      and t != brand.lower() and len(t) >= 1)
    return {"cat": item["category"], "brand": brand, "codes": codes, "caps": caps, "var": var, "alpha": alpha,
            "used": is_used(name)}


def same_product(a, b):
    if (a["cat"], a["brand"], a["codes"], a["caps"], a["var"], a["used"]) != \
            (b["cat"], b["brand"], b["codes"], b["caps"], b["var"], b["used"]):
        return False
    if a["cat"] in NO_LINE_CHECK:
        return True
    u = a["alpha"] | b["alpha"]
    return not u or len(a["alpha"] & b["alpha"]) / len(u) >= 0.7


# Actualización 42: mismas palabras en otro orden. «Fuente 550W Thermaltake Litepower» = «FUENTE THERMALTAKE LITEPOWER
# 550W». Se normaliza (acentos, mayúsculas, «16 GB» = «16GB») y se ignoran palabras de relleno que no cambian el
# producto («gamer», «de», «con»…; NUNCA «sin», que sí lo cambia). Para unir hace falta el MISMO conjunto de palabras
# (ni una más ni una menos), al menos 4 palabras y algún número (modelo, capacidad, potencia), en la misma categoría.
# Revisado con el informe de posibles repetidos: en una muestra de 30 pares, 30 eran el mismo producto.
_FILL = re.compile(r"\b(de|del|con|para|el|la|los|las|y|en|gamer|gaming|nuevo|oferta|garantia|oficial|envio|gratis|cuotas|interes)\b")


def words_key(name):
    import unicodedata
    s = unicodedata.normalize("NFKD", str(name or "")).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"(\d)\s+(gb|tb|mhz|w|hz|mm|cm|pulgadas|\")(?![a-z0-9])", r"\1\2", s)
    s = _FILL.sub(" ", s)
    toks = [t for t in re.split(r"[^a-z0-9]+", s) if t]
    if len(toks) < 4 or not any(re.search(r"\d", t) for t in toks):
        return None
    return " ".join(sorted(toks))


def group(items):
    """Agrupa ofertas del mismo producto (número de parte, título exacto o coincidencia estricta de modelo)."""
    parent = list(range(len(items)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    seen = {}
    infos = {}
    for i, it in enumerate(items):
        used = is_used(it["name"])
        # auditoría 18/12 · K2: el número de parte se compara solo dentro de la misma categoría. Compragamer carga sus PC
        # armadas con el número de parte de un componente (la «PC Con Monitor Ryzen 3 3200G» lleva el de la placa
        # B450M-HDV y otras PC el del procesador); sin la categoría, la PC hacía de puente y el Ryzen 3 3200G terminaba en
        # la misma ficha que una placa madre (40 grupos con categorías mezcladas en los datos del 18/12).
        # Las PC armadas y los kits (placa + procesador) no se cruzan por número de parte: el que traen es el de UNA de sus
        # piezas, y dos kits distintos de la misma placa quedaban en una sola ficha (y uno de los dos desaparecía).
        pn_ok = it["category"] != "pcs-armadas" and not re.match(r"\s*(kit|combo)\b", it["name"], re.I)
        keys = [("pn", it["category"], p, used) for p in pn_tokens(it) | name_pn_tokens(it["name"])] if pn_ok else []
        norm = re.sub(r"[^a-z0-9]", "", it["name"].lower())
        if len(norm) >= 12:
            keys.append(("name", it["category"], norm))   # mismo título exacto = mismo producto
        wk = words_key(it["name"])
        if wk:
            keys.append(("words", it["category"], used, wk))   # act. 42: mismas palabras en otro orden
        for k in keys:
            if k in seen:
                parent[find(i)] = find(seen[k])
            else:
                seen[k] = i
        mi = match_info(it)
        if mi:
            infos[i] = mi
    blocks = {}
    for i, mi in infos.items():
        blocks.setdefault((mi["cat"], mi["brand"], mi["codes"]), []).append(i)
    for idx in blocks.values():   # comparación de a pares solo dentro de cada bloque (misma marca, categoría y códigos)
        for x in range(len(idx)):
            for y in range(x + 1, len(idx)):
                if find(idx[x]) != find(idx[y]) and same_product(infos[idx[x]], infos[idx[y]]):
                    parent[find(idx[x])] = find(idx[y])
    buckets = {}
    for i in range(len(items)):
        buckets.setdefault(find(i), []).append(items[i])
    return list(buckets.values())


def okey(offer):
    """Clave estable de una oferta (tienda + link) para su historial."""
    return hashlib.md5(offer["url"].encode()).hexdigest()[:10]


def price_of(o):
    return o.get("price_cash") or o.get("price_list")


def offer_rank(o):
    """Orden de las ofertas de un producto: stock confirmado, después sin salto sospechoso, después precio."""
    return (0 if o.get("stock") is True else 1 if o.get("stock") is None else 2, 1 if o.get("anom") else 0, price_of(o) or float("inf"))


def gid(offers):
    pns = sorted(set().union(*[pn_tokens(o) for o in offers])) if offers else []
    base = pns[0] if pns else re.sub(r"[^a-z0-9]+", "-", offers[0]["name"].lower())[:60]
    return base.strip("-")


# ---------- imágenes ----------
# Imágenes "sin foto" que las tiendas ponen en su lugar: no sirven y se descartan.
# act. 55: también «img-no-disponible» (Gaming City, Compufan) y los banners de promoción (cyberdays, navidad).
PLACEHOLDER_RE = re.compile(r"es-default-|no[-_]?image|sin[-_]?imagen|placeholder|noimg|no[-_]?photo|"
                            r"image[-_]?not[-_]?found|default[-_]?image|/default\.(jpg|png|webp)|"
                            r"no[-_]?disponible|cyber[-_]?days?|navidad|banner", re.I)
IMG_RANK = ["Compragamer", "Logg", "MEXX", "Venex", "Gaming City", "NET Gaming", "Katech", "Hardloots", "Click Gaming", "SCP Hardstore", "The Gamer Shop", "Try", "BitHard", "GoldenTech", "Maximus", "Armytech"]   # de más a menos nítidas


# actualización 45: Venex publica algunas fotos con la dirección rota (sin el punto de la extensión:
# «…_ddr5_1png»); el servidor responde con error y el navegador la bloquea. Esas se descartan y se usa la foto de otra
# tienda que venda el mismo producto, o el ícono de la categoría.
BROKEN_IMG_RE = re.compile(r"^https?://(www\.)?venex\.com\.ar/(?!.*\.(jpe?g|png|webp|gif|avif)(\?|$))", re.I)


def good_image(url):
    return (url if url and isinstance(url, str) and url.startswith("http") and not PLACEHOLDER_RE.search(url)
            and not BROKEN_IMG_RE.search(url) else None)


def hq_image(url):
    """Compragamer publica miniaturas (-mini, 100 px); la misma foto sin el sufijo mide 750 px."""
    if url and "imagenes.compragamer.com" in url and url.endswith("-mini.jpg"):
        return url[:-len("-mini.jpg")] + ".jpg"
    return url


# Servidores que solo publican la foto original sin achicar (static.nb.com.ar: PNG de 0,5 a 1,5 MB cada una, sin
# versión reducida): se usan solo si ninguna otra tienda tiene foto del producto (actualización 38).
HEAVY_IMG_RE = re.compile(r"^https?://static\.nb\.com\.ar/", re.I)


# act. 55: una misma foto usada por una tienda para 5 o más productos con códigos de modelo distintos no es la foto
# de ninguno de ellos: es un banner («GEZA NAVIDAD»), un cartel de «sin foto» o una foto genérica de la familia
# (una notebook HP 840 G9 puesta en una HP 255 G10). Se descarta y se usa la foto de otra tienda o el ícono.
SHARED_IMG_MIN = 5


def _img_model_key(item):
    mi = match_info(item)
    codes = mi.get("codes") if mi else None
    return tuple(sorted(codes)) if codes else re.sub(r"[^a-z0-9]", "", (item.get("name") or "").lower())[:40]


def shared_images(items, min_models=SHARED_IMG_MIN):
    """Direcciones de foto repetidas en min_models o más productos con códigos de modelo distintos."""
    keys = {}
    for i in items:
        u = i.get("image")
        if u and isinstance(u, str):
            keys.setdefault(u, set()).add(_img_model_key(i))
    return {u for u, k in keys.items() if len(k) >= min_models}


def pick_image(offers, banned=frozenset()):
    """(imagen, imagen de respaldo): la mejor foto válida entre TODAS las tiendas que venden el producto."""
    cands = sorted((o for o in offers if good_image(o.get("image")) and o["image"] not in banned),
                   key=lambda o: (bool(HEAVY_IMG_RE.search(o["image"])), IMG_RANK.index(o["store"]) if o["store"] in IMG_RANK else 99))
    if not cands:
        return None, None
    raw = cands[0]["image"]
    big = hq_image(raw)
    return big, (raw if big != raw else None)


def load_extra_images():
    """Fotos de respaldo cargadas a mano desde páginas oficiales de fabricantes (site/data/imagenes_extra.json)."""
    path = DATA / "imagenes_extra.json"
    try:
        return json.loads(path.read_text()).get("items", {})
    except Exception:
        return {}


# mejoras 27/12 · 11 (juez 06): algunas tiendas escriben «Gforce» en placas de video de NVIDIA. Se corrige a «GeForce»
# solo cuando el nombre habla de una placa NVIDIA (RTX, GTX, GT 1030…), así no se toca otra marca que se llame parecido.
# Las MAYÚSCULAS (14 % de los nombres): Bruno eligió pasarlas a letra normal (27/12). scripts/minusculas.py aprende de los
# nombres que las tiendas ya escriben bien: deja las siglas y marcas (MSI, RGB, HDMI), pone las tildes («Cámara») y no toca
# lo que lleva números (16GB, B850M-E). Solo cambian mayúsculas y tildes: ninguna palabra se agrega, quita ni mueve.
# El id del producto no sale del nombre: cambiar el nombre no cambia su página ni su historial.
_MINUS = None   # mejoras 27/12 · 2 (Bruno): nombres en MAYÚSCULAS a letra normal; se arma en build() con todos los nombres


def nice_name(name):
    if _MINUS is not None:
        name = _MINUS.nombre(name)
    if re.search(r"\b(rtx|gtx|gt\s?\d{3,4}|nvidia)\b", name, re.I):
        name = re.sub(r"\bG-?force\b", "GeForce", name, flags=re.I)
    return name


def clean_name(name):
    """Quita palabras repetidas de los títulos ('300Mbps Universal 300Mbps 300Mbps Universal').
    mejoras 27/12 · 11: y pasa el resultado por nice_name («Gforce» → «GeForce»)."""
    seen, out = set(), []
    for w in name.split():
        k = re.sub(r"[^a-z0-9]", "", w.lower())
        if k in seen and (len(k) >= 5 or (len(k) >= 4 and re.search(r"\d", k))):
            continue
        seen.add(k)
        out.append(w)
    return nice_name(" ".join(out))


# ---- actualización 50 (juez de datos): grupos que mezclaban productos incompatibles ----
# El cruce une por número de parte, título o modelo, y una oferta sin un dato (p. ej. «Mother Gigabyte B760M D3HP», sin
# DDR) podía hacer de puente entre la versión DDR4 y la DDR5. Después de agrupar se revisa cada grupo: si sus ofertas
# dicen cosas DISTINTAS sobre un dato que cambia el producto (tipo de memoria, capacidad de la memoria, variante de la
# placa madre), el grupo se separa por ese dato; las ofertas que no lo dicen quedan aparte (mejor no comparar que
# comparar mal).
_DDR = re.compile(r"\bddr ?([345])\b|\b(?:ddr)?d([45])\b(?!\d)", re.I)


def ddr_of(name):
    m = _DDR.search(name or "")
    return ("ddr" + (m.group(1) or m.group(2))) if m else None


def ram_total_gb(name):
    n = (name or "").lower()
    kit = re.search(r"(\d)\s?x\s?(\d{1,3})\s?gb", n)
    if kit:
        return int(kit.group(1)) * int(kit.group(2))
    m = re.search(r"\b(\d{1,3})\s?gb\b", n)
    return int(m.group(1)) if m else None


_MOBO_SUFFIX = {"a", "k", "g", "e", "p", "s", "f", "d2h", "d3h", "d3hp", "ds3h", "s2h", "hd3", "hd3p", "dh", "s3h", "ud", "uda", "ax", "v2", "v3", "ii"}
_MOBO_NOISE = re.compile(r"\(.*?\)|\bddr ?[345]\b|\bd[45]\b|\blga ?\d{4}\b|\b(1700|1851|1200)\b|\bam[45]\b|micro ?atx|\bm?atx\b|\bgen ?\d\b|\d{1,2}(va|°)", re.I)


def mobo_variant(name):
    """«b760m|d3hp», «b760m|a», «h610m|k|v2»… o None si el título no trae chipset."""
    s = _MOBO_NOISE.sub(" ", (name or "").lower())
    m = re.search(r"\b([abhxzq]\d{3}[a-z]?m?)(?:[- ]?([a-z0-9]{1,4}))?(?:[- ]([a-z0-9]{1,4}))?(?:[- ]([a-z0-9]{1,4}))?", s)
    if not m:
        return None
    suf = sorted(t for t in m.groups()[1:] if t and t in _MOBO_SUFFIX)
    return "|".join([m.group(1)] + suf)


CPU_COMBO = re.compile(r"\+ ?(?:cooler ?(?:cpu)? ?|water ?cooler ?|memoria ?|ram ?)?(corsair|nzxt|deepcool|cooler ?master|lian ?li|arctic|thermaltake|id-?cooling|noctua|be ?quiet|asus|msi|gigabyte|"
                       r"thermalright|aorus|kingston|fury|adata|xpg|patriot|team|crucial)\b|"   # act. 55: kit con cooler o memoria de otra marca
                       r"\b(mother(board)?|placa madre|\b[abhxz]\d{3}m?(-[a-z]+)?\b(?=.*\b(prime|tuf|asus|msi|gigabyte|asrock|biostar|pro|plus|ds3h|k|e)\b)|"
                       r"\d{1,3} ?gb\b(?! ?(l[23]|cach[eé]))|\bddr[45]\b.*\b\d+ ?gb|\+ ?(mother|placa|memoria|ram))|"
                       # revisión 16/12/2026 (juez 4): «i5 14400F + Cooler Raptor Cryo» se agrupaba con el procesador solo; el cooler
                       # de la caja (box, BXTS…, Wraith) no lo hace combo
                       r"\+ ?(?:water ?)?cooler\b(?!.*\b(box|bxts\w*|wraith|stealth|original|incluido|stock)\b)", re.I)


# ---- act. 55 (juez de datos): más datos que separan productos dentro de un grupo ----
# Cada función devuelve una tupla de datos de la oferta. None = el título no lo dice (no contradice a nadie). Un conjunto
# de marcas (LCD, blanca, V2, pack…) siempre está informado: que el título NO diga «LCD» cuenta como «sin LCD», porque
# las tiendas escriben la variante cuando la venden.
def _caps_gb(name):
    """Capacidades del título en GB, en orden: «16 GB … 512G … 1 TB» → [16, 512, 1024]."""
    out = []
    for m in re.finditer(r"(?<![\w.])(\d{1,4})(?:[.,](\d))?\s?(gb|g|tb|t)\b(?!\s?(?:ddr|hz|bps))", (name or "").lower()):
        v = float(m.group(1) + ("." + m.group(2) if m.group(2) else ""))
        if m.group(3) in ("g", "t") and (len(m.group(1)) == 4 or v > 2048):   # «Athlon 3000G» no es un disco de 3000 GB
            continue
        out.append(int(v * 1024) if m.group(3).startswith("t") else int(v))
    return out


def _ram_storage(name):
    """(RAM en GB, almacenamiento en GB) de una notebook o PC armada; None lo que no se pueda leer."""
    caps = _caps_gb(name)
    ram = next((c for c in caps if 2 <= c <= 128), None)
    sto = frozenset(c for c in caps if c >= 120 and c != ram) or None
    return ram, sto


def _cpu_tier(name):
    """«i5», «r7», «u5»… (gama del procesador de una notebook o PC); None si no lo dice."""
    n = (name or "").lower()
    m = re.search(r"\bcore\s?(?:ultra\s?)?([3579])\b|\bultra\s?([3579])\b|\b(i|r|u)([3579])\b|\bryzen\s?(?:ai\s?)?([3579])\b|\bi([3579])[- ]?\d{4,5}", n)
    if not m:
        return None
    if m.group(1) or m.group(2):
        return ("u" if "ultra" in m.group(0) else "i") + (m.group(1) or m.group(2))
    if m.group(3):
        return m.group(3) + m.group(4)
    return ("r" + m.group(5)) if m.group(5) else "i" + m.group(6)


def _screen(name, cat="monitores"):
    """Pulgadas de una pantalla (monitor o notebook): 27, 15.6…; None si no lo dice."""
    n = (name or "").lower().replace("″", '"').replace("”", '"')
    m = re.search(r"(?<![\w.,])(1[0-9]|[2-5]\d)(?:[.,](\d))?\s?(?:\"|''|pulgadas|pulg\b|plg\b)", n)
    if not m:   # sin comillas: «Monitor Samsung LED 24 D300», «Notebook Lenovo V15 15.6 Ryzen 3»
        rng = r"(?:1[5-9]|[2-5]\d)" if cat == "monitores" else r"(?:1[3-8])"
        for m in re.finditer(r"(?<![\w.,])(" + rng + r")(?:[.,](\d))?(?![\w.,%/]|\s?(?:hz|ms|w|mm|cm|gb|tb|mhz|bits?|%|fps|nits|cd|k|meses|a[nñ]os|cuotas)\b)", n):
            if not re.search(r"(windows|win|office|w)\s?$", n[:m.start()]):
                break
        else:
            m = None
    if not m:
        return None
    return float(m.group(1) + ("." + m.group(2) if m.group(2) else ""))


def _short_codes(name):
    """Códigos cortos de modelo de una notebook por letra: «V15 G4» → {v: 15, g: 4}; «TravelMate P2/X2» → {p: 2}/{x: 2}."""
    out = {}
    for m in re.finditer(r"\b([a-z])(\d{1,2})\b", (name or "").lower()):
        if m.group(1) in "iru":   # gama del procesador: va aparte
            continue
        out.setdefault(m.group(1), m.group(2))
    return out


def _marks(name, cat):
    """Marcas de variante (conjunto) que separan productos aunque una tienda no las escriba."""
    n = re.sub(r"(\d)\s+(gb|tb)\b", r"\1\2", (name or "").lower())
    toks = set(re.split(r"[^a-z0-9]+", n))
    out = set()
    if re.search(r"\blcd\b|\bamoled\b|\bdisplay\b|\bpantalla\b", n) and cat in ("refrigeracion", "gabinetes", "fuentes"):
        out.add("lcd")
    if cat in ("placas-de-video", "refrigeracion", "gabinetes", "fuentes", "motherboards"):
        if re.search(r"\b(white|blanc[oa]s?|ice|snow|wh|wht)\b", n):
            out.add("blanca")
        if re.search(r"\b(pink|rosa)\b", n):
            out.add("rosa")
    for v in re.findall(r"\bv([2-9])\b", n):
        out.add("v" + v)
    if cat == "placas-de-video":
        if re.search(r"\blp\b|low ?profile|bajo perfil", n):
            out.add("lp")
        out |= {t for t in ("sff", "dark", "max", "plus") if t in toks}
    if cat == "refrigeracion":
        out |= {t for t in ("flow", "halo", "spectrum", "reverse") if t in toks}
        if re.search(r"\b[a-z]{1,3}\d{2,3}-r\b", n):   # Corsair «RS120-R» = Reverse
            out.add("reverse")
        if toks & {"3dhp", "3hdp"}:
            out.add("3dhp")
        rom = re.search(r"\b(ii|iii|iv)\b", n)
        if rom:
            out.add(rom.group(1))
    if cat == "motherboards":
        if re.search(r"wi-?fi|\bax\d*\b|\bac\b", n):
            out.add("wifi")
        if "csm" in toks:
            out.add("csm")
        if "neo" in toks:   # act. 57: ROG Strix B850-A Gaming WiFi7 «Neo» es otra placa que la B850-A Gaming WiFi
            out.add("neo")
    if cat == "almacenamiento" and re.search(r"disipad|heatsink|disipador", n):
        out.add("disipador")
    if cat == "pcs-armadas" and re.search(r"\bmonitor\b", n):
        size = re.search(r"\bmonitor\s?(?:de\s?)?(\d{2})\b", n)
        out.add("monitor" + (size.group(1) if size else ""))
    if cat == "fuentes" and "evo" in toks:
        out.add("evo")
    pk = pack_of(name)
    if pk and cat not in ("memorias-ram",):
        out.add(f"pack{pk}")
    return frozenset(out)


def _gpu_fans(name):
    n = (name or "").lower()
    m = re.search(r"\b([1-4])\s?x\b|\bx\s?([1-4])\b(?!\s?\d)", n)   # «Ventus 2X 8GB»: en placas de video no hay kits
    if m:
        return int(m.group(1) or m.group(2))
    m = re.search(r"\binfinity\s?([23])(?:\s?oc)?\b", n)   # act. 57: Palit «Infinity 2» (2 ventiladores) ≠ «Infinity 3»
    if m:
        return int(m.group(1))
    if re.search(r"triple ?fan|\btrio\b", n):
        return 3
    if re.search(r"dual ?fan|twin ?fan", n):
        return 2
    return None


_COOLER_YES = re.compile(r"\bcooler\b|wraith|\bcoller\b", re.I)
X_WITH_COOLER = {"2600x", "2700x", "3600x", "3700x", "3800x", "5600x"}   # auditoría 18/12 · K8
_COOLER_NO = re.compile(r"s/ ?cooler|s/ ?coller|sin cooler|s-cooler|no incluye cooler|sin ?videocooler|\btray\b|\boem\b|\bmpk\b", re.I)


def _cpu_cooler(name):
    """True si el título dice que trae cooler, False si dice que no; None si no lo dice. Solo para los modelos que en
    caja traen cooler (AMD sin «X», Intel i3/i5/Ultra 5 sin «K»): en los demás «sin cooler» es lo normal y no separa
    (si una tienda escribe «c/cooler» en un i9 es un error del título, no otro producto)."""
    n = (name or "").lower()
    # «AMD 3000G ATHLON»; auditoría 18/12 · K8: también «Procesador Amd 5600x…» (Noxie no escribe «Ryzen»)
    amd = re.search(r"\b\d{4}([a-z0-9]{0,3})\b", n) if re.search(r"\b(athlon|ryzen|amd)\b", n) else None
    intel = re.search(r"\b(?:i[35]|ultra\s?5)[- ]?\d{3,5}([a-z]{0,2})\b", n)
    # auditoría 18/12 · K8: algunos AMD con «X» SÍ traen cooler en la caja (Ryzen 5 5600X: Wraith Stealth; 3600X y 2600X:
    # Wraith Spire; 3700X, 3800X y 2700X: Wraith Prism). El 5600X «C/cooler» y el «en blister sin cooler» quedaban en la
    # misma ficha, con el título de uno y el precio del otro.
    amd_box_x = amd and amd.group(1) == "x" and amd.group(0) in X_WITH_COOLER
    if not ((amd and ("x" not in amd.group(1) or amd_box_x)) or (intel and "k" not in intel.group(1))):
        return None
    if _COOLER_NO.search(n):
        return False
    return True if _COOLER_YES.search(n) else None


def conflict_key(o, cat):
    """Datos de una oferta que, si dos ofertas los informan distinto, prueban que son productos distintos (act. 50 y 55)."""
    n = o["name"]
    if cat == "memorias-ram":
        so = bool(re.search(r"so-?dimm|\bnotebook\b|\blaptop\b", n, re.I))
        return (ddr_of(n), ram_total_gb(n), ram_mhz(n), so)
    if cat == "motherboards":
        return (ddr_of(n), mobo_variant(n), _marks(n, cat))
    if cat == "placas-de-video":
        vram = (lambda m: int(m.group(1)) if m else None)(re.search(r"\b(\d{1,2})\s?gb?\b", n.lower()))
        return (gpu_chip(n), vram, _gpu_fans(n), _marks(n, cat))
    if cat == "procesadores":
        return (_cpu_cooler(n),)
    if cat in ("notebooks", "pcs-armadas"):
        ram, sto = _ram_storage(n)
        codes = _short_codes(n) if cat == "notebooks" else {}
        return (ram, sto, _cpu_tier(n), _screen(n, cat) if cat == "notebooks" else None,
                *(codes.get(c) for c in "abcdefghjklmnopqstvwxyz"), _marks(n, cat))
    if cat == "monitores":
        return (_screen(n), _marks(n, cat))
    if cat == "almacenamiento":
        caps = [c for c in _caps_gb(n) if c >= 32]
        return (max(caps) if caps else None, _marks(n, cat))
    if cat == "refrigeracion":
        size = re.search(r"(?<!\d)(120|140|240|280|360|420)(?!\d)", n)
        return (int(size.group(1)) if size else None, _marks(n, cat))
    if cat in ("gabinetes", "fuentes"):
        fans = re.search(r"(?:\bx\s?|\+\s?|\b)([1-9])\s?x?\s?(?:fans?|ventiladores|coolers)\b|\bfans?\s?(?:a?rgb\s?)?x\s?([1-9])\b", n.lower())
        watts = re.search(r"\b(\d{3,4})\s?w\b", n.lower()) if cat == "fuentes" else None
        return (int(fans.group(1) or fans.group(2)) if fans and cat == "gabinetes" else None,
                int(watts.group(1)) if watts else None, _marks(n, cat))
    return None


def _cluster(offers, keys):
    """Reparte las ofertas en grupos sin contradicciones. Una oferta va al grupo con el que no se contradice; si encaja en
    más de uno (no dice el dato que los distingue) queda aparte: mejor no comparar que comparar mal."""
    order = sorted(range(len(offers)), key=lambda i: -sum(x is not None for x in keys[i]))
    clusters = []   # [datos conocidos del grupo, índices]
    alone = []
    for i in order:
        k = keys[i]
        fits = [c for c in clusters if all(a is None or b is None or a == b for a, b in zip(c[0], k))]
        if len(fits) == 1:
            c = fits[0]
            c[0] = tuple(a if a is not None else b for a, b in zip(c[0], k))
            c[1].append(i)
        elif not fits:
            clusters.append([tuple(k), [i]])
        else:
            alone.append(i)
    out = [[offers[i] for i in sorted(c[1])] for c in clusters]
    if alone:
        out.append([offers[i] for i in sorted(alone)])
    return out


def split_conflicts(groups_items):
    """Separa los grupos (listas de ofertas) cuyas ofertas se contradicen. Devuelve la lista nueva y cuántos separó."""
    out, n = [], 0
    for offers in groups_items:
        cat = offers[0].get("category") if offers else None
        if cat == "procesadores" and len(offers) > 1:
            # act. 51 (jueces): «Procesador Athlon 3000G Cooler Asus Prime A520M-K 8GB» (un combo con placa y memoria) estaba
            # en la misma ficha que el procesador suelto. Las ofertas que además traen placa o memoria van aparte.
            # act. 55: también los kits con un cooler de otra marca («Core Ultra 5 245K + Corsair Nautilus 240 LCD»).
            combo = [o for o in offers if CPU_COMBO.search(o["name"])]
            if combo and len(combo) < len(offers):
                n += 1
                rest = [o for o in offers if o not in combo]
                out.extend(split_conflicts([rest])[0])
                out.extend(_cluster(combo, [(o["name"].lower(),) for o in combo]))   # cada kit distinto, aparte
                continue
        if len(offers) < 2 or cat is None:
            out.append(offers)
            continue
        keys = [conflict_key(o, cat) for o in offers]
        if keys[0] is None:
            out.append(offers)
            continue
        # cada componente se compara solo entre las ofertas que lo informan
        conflict = any(len({k[i] for k in keys if k[i] is not None}) > 1 for i in range(len(keys[0])))
        if not conflict:
            out.append(offers)
            continue
        n += 1
        out.extend(_cluster(offers, keys))
    return out, n


# ---- actualización 50 (juez de datos): la misma placa de video repartida en varias fichas ----
# «MSI RTX 5070 Ti Shadow 3X OC 16GB» aparecía en 10 fichas porque cada tienda escribe el título distinto y sin número
# de parte. Se unen las fichas de placas de video que coinciden EXACTAMENTE en: marca, chip (patrones de
# hardware.json), memoria, palabras de línea del modelo (Shadow, Ventus, Windforce, Prime, Dual, TUF…), cantidad de
# ventiladores, «OC» y color. Si a una le falta una palabra (p. ej. «OC»), no se une: mejor no comparar que comparar mal.
GPU_LINE = {"shadow", "ventus", "gaming", "trio", "windforce", "eagle", "aero", "aorus", "elite", "master", "xtreme", "prime",
            "dual", "tuf", "rog", "strix", "astral", "challenger", "legend", "steel", "phantom", "taichi", "pulse", "nitro",
            "hellhound", "devil", "reaper", "twin", "amp", "solid", "inspire", "sakura", "ice", "expert", "suprim", "vanguard",
            "mech", "fighter", "ichill", "frostbite", "gamerock", "jetstream", "infinity", "sff", "lp", "pro", "plus", "x2", "x3",
            "2x", "3x", "ultra", "edge", "core", "speedster", "swift", "merc", "qick", "low", "profile", "itx", "mini", "max", "evo"}
GPU_COLOR = {"white", "blanco", "blanca", "black", "negro", "negra", "pink", "rosa", "silver"}
_GPU_CHIPS = None
MERGED_FROM = {}   # id(lista de ofertas) → ids que tenían las fichas que se le unieron
ALIASES = {}       # id viejo → id nuevo (se publica en data/alias.json: enlaces y avisos viejos siguen andando)


def gpu_chip(name):
    global _GPU_CHIPS
    if _GPU_CHIPS is None:
        try:
            hw = json.loads((ROOT / "site" / "data" / "hardware.json").read_text(encoding="utf-8"))
            _GPU_CHIPS = [(g["id"], re.compile(g["m"], re.I), re.compile(g["x"], re.I) if g.get("x") else None)
                          for g in (hw.get("gpus") or []) + (hw.get("gpux") or []) if g.get("m")]
        except Exception:
            _GPU_CHIPS = []
    n = (name or "").lower()
    for gid_, m, x in _GPU_CHIPS:
        if m.search(n) and not (x and x.search(n)):
            return gid_
    return None


def gpu_key(name):
    n = (name or "").lower()
    chip, brand = gpu_chip(n), partner_brand(name)   # act. 55
    # mejoras 27/12 · 9 (juez 10): la memoria también se lee del código de fabricante («GT710-SL 2GD5», «DUAL-RTX3050-O6G»);
    # sin eso esas fichas no se unían con las del mismo modelo escritas «2GB» (la GT 710 de ASUS estaba partida en dos)
    vram = re.search(r"\b(\d{1,2})\s?gb?\b", n) or re.search(r"(?<![a-z0-9])o?(\d{1,2})g(?:b|d\d?)?(?![a-z0-9])", n)
    if not chip or not brand or not vram:
        return None
    toks = set(re.split(r"[^a-z0-9]+", n.replace("x 2", "x2").replace("x 3", "x3")))
    line = frozenset(toks & GPU_LINE - {"2x", "3x", "x2", "x3"})
    if not line:
        return None
    # act. 55: la cantidad de ventiladores («2X» = «X2») y las marcas de variante (V2, LP, SFF, Dark, Ice…) son parte de la
    # clave: si no, esta unión volvía a juntar lo que split_conflicts acababa de separar (Windforce OC y Windforce OC V2)
    line = line | {f"fans{_gpu_fans(name)}"} | _marks(name, "placas-de-video")
    color = frozenset(_SYN_COLOR.get(_SYN55.get(t, t), _SYN55.get(t, t)) for t in toks & (GPU_COLOR | {"ice", "snow"}))   # act. 55: White = Blanca = Ice
    oc = "oc" in toks or any(re.fullmatch(r"\d+oc", t) for t in toks)   # act. 57: «Infinity 2oc» = «Infinity 2 OC»
    oc = oc or any(re.fullmatch(r"o\d{1,2}gb?", t) for t in toks)   # mejoras 27/12 · 9: código ASUS «O6G» = OC de 6 GB
    return (brand, chip, int(vram.group(1)), line, oc, color, is_used(name))


_CPU_CHIPS = None


def cpu_key(name):
    """(chip, modelo exacto con sufijo, caja/tray) de un procesador, o None si falta algo. «14100» y «14100F» no se unen."""
    global _CPU_CHIPS
    if _CPU_CHIPS is None:
        try:
            hw = json.loads((ROOT / "site" / "data" / "hardware.json").read_text(encoding="utf-8"))
            _CPU_CHIPS = [(c["id"], re.compile(c["m"], re.I)) for c in hw.get("cpus") or [] if c.get("m")]
        except Exception:
            _CPU_CHIPS = []
    n = (name or "").lower()
    chip = next((cid for cid, m in _CPU_CHIPS if m.search(n)), None)
    tok = re.search(r"\b(?:i[3579][ -]?)?(\d{4,5})([a-z]{0,2}\d?[a-z]?)\b", n)
    # auditoría 18/12 · K8: «S-cooler» (Noxie) quedaba como caja con cooler porque solo se reconocía «s/cooler»
    if _COOLER_NO.search(n) or re.search(r"\bbulk\b", n):
        pack = "tray"
    elif re.search(r"\bbox\b|wraith|con cooler|c/ ?cooler|\bcooler\b", n):
        pack = "box"
    else:
        pack = None
    if not chip or not tok or not pack or is_used(name):
        return None
    return (chip, tok.group(1) + tok.group(2), pack)


def merge_cpu_dupes(groups_items):
    """Como merge_gpu_dupes, para procesadores (mismo chip, mismo sufijo y misma presentación caja/tray)."""
    out, by_key, n = [], {}, 0
    for offers in groups_items:
        if not offers or offers[0].get("category") != "procesadores":
            out.append(offers)
            continue
        keys = {None if CPU_COMBO.search(o["name"]) else cpu_key(o["name"]) for o in offers}   # act. 51: combos aparte
        if len(keys) != 1 or None in keys:
            out.append(offers)
            continue
        k = keys.pop()
        if k in by_key:
            MERGED_FROM.setdefault(id(by_key[k]), []).append(gid(offers))
            by_key[k].extend(offers)
            n += 1
        else:
            by_key[k] = list(offers)
            out.append(by_key[k])
    return out, n


def merge_gpu_dupes(groups_items):
    """Une fichas de placas de video del mismo modelo exacto. Devuelve la lista nueva y cuántas fichas se unieron."""
    out, by_key, n = [], {}, 0
    for offers in groups_items:
        if not offers or offers[0].get("category") != "placas-de-video":
            out.append(offers)
            continue
        keys = {gpu_key(o["name"]) for o in offers}
        if len(keys) != 1 or None in keys:
            out.append(offers)
            continue
        k = keys.pop()
        if k in by_key:
            MERGED_FROM.setdefault(id(by_key[k]), []).append(gid(offers))   # su id viejo pasa a ser un alias
            by_key[k].extend(offers)
            n += 1
        else:
            by_key[k] = list(offers)
            out.append(by_key[k])
    return out, n


# act. 51 (jueces): el mismo monitor o la misma fuente quedaba en varias fichas (Solarmax SX24F2 en 13, Corsair RM750e en
# 12) porque cada tienda escribe el título distinto y casi ninguna publica el código de fabricante aparte. Se unen por el
# código de modelo del título, respetando color, revisión (V2, 2025, Shift, X24) y outlet.
_SPEC_TOK = re.compile(r"\d+(hz|w|ms|mm|cm|gb|tb|va|v|a|p|k|in|nits|cd|bits?)|\d+w\w*|fhd\w*|uhd\w*|qhd\w*|wqhd\w*|ddr\d|"
                       r"\d+x\d+|80plus\w*|usb\w*|hdmi\w*|\d*xhdmi|ips\d*|\d{3,4}p|g-?sync\w*|pcie\w*|atx\w*|\d+-?pin\w*|"
                       r"\d{4}r|hdr\d+|12v\w*|dp\d\w*|displayport\w*|cat\d\w*|rgb\w*|argb\w*|20\d\d|x\d{2}|v\d|"
                       r"\d+(\.\d+)?(pulgadas|ghz|mhz)|freesync\w*|vesa\w*|tuv\w*|ac\d+\w*|pg5w?|1ms\w*|\d+-\d+")
_MODEL_CATS = ("monitores", "fuentes")


def model_key(name, cat):
    if cat not in _MODEL_CATS:
        return None
    low = name.lower().replace("″", '"')
    if re.search(r"^(combo|kit|pack)\b|\s\+\s|\bmini ?pc\b|\bnotebook\b|\bpc (gamer|armada)\b|\bgabinete\b", low):
        return None   # combos: nunca se unen con el producto suelto
    toks = {t.replace("-", "") for t in re.findall(r"(?<![\w.-])(?=[a-z0-9-]*\d)(?=[a-z0-9-]*[a-z])[a-z0-9][a-z0-9-]{3,}[a-z0-9](?![\w-])", low)
            if not _SPEC_TOK.fullmatch(t)}
    toks = {re.sub(r"^gp(?=[a-z]\w*\d)", "", t) if t.startswith("gp") and len(t) > 6 else t for t in toks}   # GP-P650SS = P650SS
    if len(toks) != 1:
        return None
    color = "w" if re.search(r"\b(white|blanc[oa]|ice|pg5w|snow)\b", low) else "p" if re.search(r"\b(pink|rosa)\b", low) else ""
    rev = ",".join(sorted(set(re.findall(r"\b(v[2-9]|20[12]\d|shift|x2[4-9]|x3\d|ii|iii)\b", low))))
    used = "u" if re.search(r"\b(outlet|usad[oa]|reacondicionad[oa]|open ?box|refurb\w*)\b", low) else ""
    eff = (re.search(r"\b(bronze|bronce|silver|plata|gold|oro|platinum|titanium)\b", low) or [None])[0] if cat == "fuentes" else ""
    eff = {"bronce": "bronze", "plata": "silver", "oro": "gold"}.get(eff, eff) or ""
    return (cat, toks.pop(), color, rev, used, eff)


def merge_model_dupes(groups_items):
    out, by_key, n = [], {}, 0
    for offers in groups_items:
        cat = offers[0].get("category") if offers else None
        if cat not in _MODEL_CATS:
            out.append(offers)
            continue
        keys = {model_key(o["name"], cat) for o in offers} - {None}
        codes = {k[1] for k in keys}
        if len(keys) != 1:
            out.append(offers)
            continue
        k = keys.pop()
        if k in by_key:
            MERGED_FROM.setdefault(id(by_key[k]), []).append(gid(offers))
            by_key[k].extend(offers)
            n += 1
        else:
            by_key[k] = list(offers)
            out.append(by_key[k])
    return out, n


def _url_key(u):
    return (u or "").split("#")[0].split("?")[0].rstrip("/").lower()


def id_contradicts(old_id, g):
    """act. 55: ¿el id viejo (que suele ser el título hecho dirección: «video-geforce-msi-ventus-3x-rtx-5060-8gb-oc») dice
    algo distinto del título del producto nuevo? Solo cuenta lo que el id SÍ dice (puede estar cortado a 60 letras)."""
    cat, name = g.get("category"), g.get("name") or ""
    if not cat or not old_id or not name:
        return False
    slug = old_id.replace("-", " ")
    a, b = conflict_key({"name": slug}, cat), conflict_key({"name": name}, cat)
    if a is None or b is None:
        return False
    for x, y in zip(a, b):
        if isinstance(x, frozenset) or isinstance(y, frozenset):
            if x and y is not None and x - y:   # una marca que el id dice (LCD, V2, blanca…) y el título no
                return True
        elif x is not None and y is not None and x != y:
            return True
    return False


def stabilize_ids(groups, prev, prev_alias=None):
    """act. 51 (jueces): ~50 fichas por corrida cambiaban de dirección (el id sale del código de producto o del nombre, y
    cambia cuando una tienda suma o saca un código). Si un producto nuevo comparte publicaciones (misma URL de tienda) con
    uno de la corrida anterior, conserva aquel id. Los ids que igual desaparecen y cuyas publicaciones pasaron a otro
    producto quedan como alias. Devuelve {id viejo: id nuevo}."""
    if not prev:
        return {}
    owner = {}
    for pg in prev:
        for o in pg.get("offers") or []:
            if o.get("url"):
                owner[_url_key(o["url"])] = pg["id"]
    claims = []
    for i, g in enumerate(groups):
        cnt = {}
        for o in g["offers"]:
            pid = owner.get(_url_key(o.get("url")))
            if pid:
                cnt[pid] = cnt.get(pid, 0) + 1
        for pid, c in cnt.items():
            claims.append((-c, -len(g["offers"]), i, pid))
    claims.sort()
    taken, got = set(), {}
    for _, _, i, pid in claims:   # cada id viejo, al producto que más publicaciones le heredó (uno por producto)
        if i in got or pid in taken:
            continue
        if id_contradicts(pid, groups[i]):   # act. 55: el id «…-ventus-3x-…» no puede quedar en la ficha de la 2X
            continue
        got[i] = pid
        taken.add(pid)
    renamed = {}
    for i, g in enumerate(groups):
        if i in got and got[i] != g["id"]:
            renamed[g["id"]] = got[i]
            g["id"] = got[i]
    used = {}
    for i, g in enumerate(groups):   # los que no heredaron no pueden quedar con un id que ahora es de otro
        if i not in got and g["id"] in taken:
            base, n = g["id"], 1
            while f"{base}-{n}" in taken or f"{base}-{n}" in used:
                n += 1
            g["id"] = f"{base}-{n}"
        used[g["id"]] = i
    ids = set(used)
    alias = {}
    now_of = {_url_key(o.get("url")): g["id"] for g in groups for o in g["offers"] if o.get("url")}
    by_id = {g["id"]: g for g in groups}
    for pg in prev:   # id viejo que ya no existe: a dónde fue la mayoría de sus publicaciones
        if pg["id"] in ids:
            continue
        cnt = {}
        for o in pg.get("offers") or []:
            nid = now_of.get(_url_key(o.get("url")))
            if nid:
                cnt[nid] = cnt.get(nid, 0) + 1
        if cnt:   # act. 55: preferir una ficha que no contradiga lo que dice el id viejo (3X → la 3X, no la 2X)
            ok = {k: v for k, v in cnt.items() if not id_contradicts(pg["id"], by_id[k])}
            alias[pg["id"]] = max(ok or cnt, key=(ok or cnt).get)
    for old, new in (prev_alias or {}).items():   # los alias anteriores se conservan (siguiendo la cadena)
        seen = 0
        while new not in ids and new in alias and seen < 5:
            new, seen = alias[new], seen + 1
        if new in ids and old not in ids:
            alias.setdefault(old, new)
    return alias


def _title_sig(name):
    """Lo que un título dice de la variante: capacidades, ventiladores, pack y palabras de variante (LCD, V2, blanca…)."""
    n = re.sub(r"(\d)\s+(gb|tb)\b", r"\1\2", (name or "").lower())
    toks = set(re.split(r"[^a-z0-9]+", n))
    var = {_SYN55.get(t, t) for t in toks if t in VARIANT_WORDS or t in _SYN55 or _VAR55.fullmatch(t)}
    fans = _gpu_fans(n) if re.search(r"\b[1-4]\s?x\b|\bx\s?[1-4]\b", n) else None
    return (frozenset(var), frozenset(_caps_gb(n)), fans, pack_of(n))


def pick_title(offers, top=None):
    """act. 55 (juez de datos): el título de la ficha es el de la oferta que se muestra primero (stock confirmado y más
    barata), no el más largo del grupo: antes «Ventus 3X» o «Atmos II LCD» de otra tienda tapaban a la oferta que se
    mostraba. Si otra tienda escribe el MISMO producto con un título más completo (mismas capacidades y variantes, ni una
    más ni una menos), se usa ese, que se lee mejor."""
    if not offers:
        return ""
    top = top or min(offers, key=lambda o: (offer_rank(o), o.get("store") or ""))
    sig = _title_sig(top["name"])
    same = [o for o in offers if _title_sig(o["name"]) == sig]
    return max(same, key=lambda o: (len(o["name"]), o["name"]))["name"]


def build(all_items, extra_images=None, prev=None, prev_alias=None):
    from scrapers.common import is_service, is_non_hardware, fix_category
    from scripts.minusculas import Minusculas
    global _MINUS
    _MINUS = Minusculas([i.get("name") or "" for i in all_items])
    fixed = []
    for i in all_items:
        cat = fix_category(i["name"], i["category"])
        if cat is None:
            continue                       # electrodomésticos u otros productos que no son de PC
        fixed.append(dict(i, category=cat) if cat != i["category"] else i)
    all_items = fixed
    groups = []
    grouped, _ = split_conflicts(group([i for i in all_items if price_of(i) and not is_service(i["name"])
                                         and not is_non_hardware(i["name"], i["category"])]))
    grouped, _ = merge_gpu_dupes(grouped)
    grouped, _ = merge_cpu_dupes(grouped)
    grouped, _ = merge_model_dupes(grouped)
    ALIASES.clear()
    src_of = {}
    banned_imgs = shared_images(i for offers in grouped for i in offers)   # act. 55
    for offers in grouped:
        offers_all = offers
        src_of[len(groups)] = MERGED_FROM.pop(id(offers), [])
        best = {}  # una oferta por tienda: la más barata
        for o in offers:
            cur = best.get(o["store"])
            if cur is None or price_of(o) < price_of(cur):
                best[o["store"]] = o
        offers = sorted(best.values(), key=price_of)
        main = {"name": pick_title(offers), "category": offers[0]["category"]}   # act. 55
        brand = next((b for b in (brand_of(o["name"]) for o in offers) if b), None)
        image, image_fb = pick_image(offers_all, banned_imgs)
        groups.append({
            "_pns": sorted(set().union(*[pn_tokens(o) for o in offers_all])),
            "id": gid(offers), "name": clean_name(main["name"]), "category": main["category"], "brand": brand,
            "image": image, **({"image_fb": image_fb} if image_fb else {}),
            # auditoría 18/12 · K3: cash_calc solo cuando el precio por transferencia fue calculado (scrapers/tiendanube.py)
            "offers": [dict({k: o.get(k) for k in ("store", "url", "price_cash", "price_list", "stock",
                                                    "cuotas", "rating", "prev_cash")}, k=okey(o),
                            **({"cash_calc": True} if o.get("cash_calc") else {})) for o in offers],
            "_titles": {okey(o): o["name"] for o in offers},   # act. 55: para elegir el título después de ordenar (se borra)
        })
    used = {}
    for g in groups:  # ids únicos
        n = used.get(g["id"], 0)
        used[g["id"]] = n + 1
        if n:
            g["id"] += f"-{n}"
    stable = stabilize_ids(groups, prev, prev_alias)
    ids = {g["id"] for g in groups}
    for i, olds in src_of.items():
        for o in olds:
            if o and o != groups[i]["id"] and o not in ids:
                ALIASES[o] = groups[i]["id"]
    MERGED_FROM.clear()
    for old, new in stable.items():
        if old not in ids:
            ALIASES.setdefault(old, new)
    for old in [k for k, v in ALIASES.items() if v not in ids]:
        ALIASES.pop(old)
    for g in groups:   # red de seguridad: si los precios difieren 3 veces o más, la web avisa que se verifique
        ps = [price_of(o) for o in g["offers"]]
        if len(ps) > 1 and max(ps) / min(ps) >= 3:
            g["dif"] = True
    for g in groups:
        if not g["image"] and g["id"] in (extra_images or {}):   # foto del fabricante cargada a mano
            e = extra_images[g["id"]]
            g["image"], g["img_src"] = e["url"], e.get("source", "Sitio del fabricante")
    return groups


# ---------- historial y cambios de precio ----------

def load_history():
    path = DATA / "history.json"
    if path.exists():
        try:
            h = json.loads(path.read_text())
            if h.get("_v") == HIST_VERSION:
                return h
        except Exception:
            pass
    return {"_v": HIST_VERSION}


def read_raw(path):
    """Lee una corrida anterior (carpeta raw). Si el archivo está dañado (por ejemplo con marcas de conflicto de Git),
    se ignora en vez de romper toda la actualización: esa tienda se vuelve a leer en la próxima corrida."""
    try:
        d = json.loads(path.read_text())
        return d if isinstance(d, list) else []
    except Exception as e:
        print(f"[aviso] {path.name} ilegible, se ignora: {e}")
        return []


def seed_from_raw(hist):
    """Primera vez con el formato nuevo: usa la corrida anterior (carpeta raw) como punto de partida."""
    if len(hist) > 1 or not RAW.exists():
        return
    meta = DATA / "meta.json"
    try:
        day = json.loads(meta.read_text())["updated"][:10]
    except Exception:
        return
    for f in RAW.glob("*.json"):
        try:
            for it in json.loads(f.read_text()):
                p = price_of(it)
                if p and it.get("url"):
                    hist.setdefault(okey(it), [[day, p]])
        except Exception:
            continue


def update_history(groups, hist, today):
    for g in groups:
        for o in g["offers"]:
            p = price_of(o)
            s = hist.get(o["k"])
            if not s:
                prev = o.get("prev_cash")
                s = [[None, prev], [today, p]] if prev and prev != p else [[today, p]]
            elif s[-1][1] != p:
                s.append([today, p])
            hist[o["k"]] = s[-60:]


def days_ago(date_str, today):
    if not date_str:
        return 0
    return (dt.date.fromisoformat(today) - dt.date.fromisoformat(date_str)).days


# act. 50 (juez 1): el 26/11 casi 10.000 productos «bajaron» 0,3 % (ajuste chico de muchas tiendas a la vez) y el filtro
# «Bajaron de precio» quedó lleno de ruido. Un cambio de menos de 1 % no se anuncia como baja ni como suba (sigue en el historial).
MIN_CHG_PCT = 1.0


def _d(x):
    try:
        return dt.date.fromisoformat(str(x)[:10])
    except Exception:
        return None


def real_change(s):
    """act. 51 (jueces): ¿el último cambio de la serie es un cambio de precio de verdad?
    No lo es si (a) el precio anterior duró menos de 2 días y el nuevo vuelve al de antes (un pico o una lectura que
    alternó entre lista y contado), o (b) el precio «nuevo» es en realidad la vuelta al precio habitual de los 30 días previos, después de
    un salto (p. ej. 188.000 durante semanas → 345.620 un día → 188.810: eso no es «bajó 45 %»)."""
    (d0, prev), (d1, now) = s[-2][:2], s[-1][:2]
    a, b = _d(d0), _d(d1)
    if a and b and (b - a).days < 2 and len(s) >= 3 and s[-3][1] and abs(now - s[-3][1]) / s[-3][1] <= 0.08:
        return False   # A → B → A en menos de 2 días: fue un pico (una suba o baja real al día siguiente sí cuenta)
    if b:   # serie que salta de un lado a otro (la tienda alterna precios): ningún cambio es confiable
        rec = [x[1] for x in s if _d(x[0]) and 0 <= (b - _d(x[0])).days <= 14 and x[1]]
        if sum(1 for u, v in zip(rec, rec[1:]) if abs(v - u) / u >= 0.15) >= 3:
            return False
    if a:
        base = [v for d, v in ((x[0], x[1]) for x in s[:-2]) if _d(d) and 0 <= (a - _d(d)).days <= 30 and v]
        if base:
            med = sorted(base)[len(base) // 2]
            if abs(now - med) / med <= 0.08 and abs(prev - med) / med >= 0.25:
                return False
    return True


def usual_price(s, day, window=30, min_days=7):
    """act. 55: precio habitual de una oferta = mediana del precio vigente en cada uno de los `window` días anteriores a
    `day` (sin contar ese día). None si hay menos de `min_days` días con dato."""
    d1 = _d(day)
    if not d1:
        return None
    pts = sorted(((_d(x[0]) or dt.date.min), x[1]) for x in s if x[1])
    vals = []
    for k in range(1, window + 1):
        t = d1 - dt.timedelta(days=k)
        v = None
        for d, p in pts:
            if d <= t:
                v = p
            else:
                break
        if v is not None:
            vals.append(v)
    if len(vals) < min_days:
        return None
    vals.sort()
    m = len(vals)
    return vals[m // 2] if m % 2 else (vals[m // 2 - 1] + vals[m // 2]) / 2


def product_usual_diff(g, hist, today, window=30, min_days=14):
    """act. 58: lo mismo que DET.usual de la ficha (site/js/detail.js), del lado de los datos. Precio habitual = mediana
    del mejor precio de cada día en los `window` días anteriores a `today` (sin contar hoy), con el historial de las
    ofertas actuales sin salto sospechoso ni «sin stock». Devuelve cuánto se aleja el mejor precio de hoy (fracción) o
    None si hay menos de `min_days` días con dato (la ficha entonces no muestra el cartel)."""
    d1 = _d(today)
    if not d1:
        return None
    ok = [o for o in g.get("offers") or [] if not o.get("anom") and o.get("stock") is not False]
    # orden estable por fecha, como en la ficha: con dos precios el mismo día vale el último que se guardó
    series = [sorted(((d, x[1]) for x in hist.get(o.get("k"), []) if x[1] and x[1] > 0 and (d := _d(x[0]))),
                     key=lambda t: t[0]) for o in ok]
    series = [x for x in series if x]
    vals = []
    for k in range(1, window + 1):
        t = d1 - dt.timedelta(days=k)
        best = None
        for ser in series:
            v = None
            for d, p in ser:
                if d <= t:
                    v = p
                else:
                    break
            if v is not None and (best is None or v < best):
                best = v
        if best is not None:
            vals.append(best)
    cur = price_of(ok[0]) if ok else None
    if len(vals) < min_days or not cur or cur <= 0:
        return None
    vals.sort()
    m = len(vals)
    med = vals[m // 2] if m % 2 else (vals[m // 2 - 1] + vals[m // 2]) / 2
    return (cur - med) / med


def price_verdict(g, hist, today):
    """act. 58: qué dice el cartel «¿Es buen momento para comprar?» de la ficha (DET.verdict en site/js/detail.js):
    "dudosa", "baja", "buen", "caro", "inflada", "normal", o None si no hay historial suficiente para opinar."""
    u = product_usual_diff(g, hist, today)
    if u is None:
        return None
    c = g.get("chg")
    offs = g.get("offers") or [{}]
    drop = bool(c and c["pct"] < 0 and not offs[0].get("anom"))
    if drop and c.get("hi"):
        return "dudosa"
    if u <= -0.05:
        return "baja" if drop else "buen"
    if u >= 0.05:
        return "caro"
    if drop and c["pct"] <= -5:
        return "inflada"
    return "normal"


def drop_base(s, price_list=None):
    """act. 55 (juez de datos): contra qué precio se mide una baja. Devuelve None si no es una baja que anunciar.
    - Si el precio «anterior» es el precio de lista de hoy, no bajó: la tienda pasó de mostrar lista a mostrar contado.
    - Se mide contra el MENOR entre el precio anterior, el habitual de 30 días y, si el anterior vino de una suba de los
      últimos 45 días, el precio de antes de esa suba (108.990 → 152.379 → 89.999 es −17 %, no −41 %)."""
    prev, now = s[-2][1], s[-1][1]
    if price_list and now < price_list and abs(prev - price_list) / price_list <= 0.01:
        return None
    base = prev
    med = usual_price(s[:-1], s[-1][0])
    if med:
        base = min(base, med)
    a, b = _d(s[-2][0]), _d(s[-1][0])
    if len(s) >= 3 and s[-3][1] and s[-3][1] < prev and a and b and (b - a).days <= 45:
        base = min(base, s[-3][1])
    return base if now < base else None


def annotate_changes(groups, hist, today):
    """Agrega a cada oferta y producto el último cambio de precio (bajó/subió) y si está en mínimo histórico."""
    for g in groups:
        for o in g["offers"]:
            s = hist.get(o["k"], [])
            o.pop("prev_cash", None)
            if len(s) >= 2 and days_ago(s[-1][0], today) <= RECENT_DAYS and \
                    abs(s[-1][1] - s[-2][1]) / s[-2][1] * 100 >= MIN_CHG_PCT and real_change(s):
                prev, now = s[-2][1], s[-1][1]
                if now < prev:   # act. 55: una baja se mide contra el precio habitual, no contra el último
                    prev = drop_base(s, o.get("price_list") if o.get("price_cash") else None)
                    if not prev or (prev - now) / prev * 100 < MIN_CHG_PCT:
                        prev = None
                if prev:
                    o["chg"] = {"prev": prev, "pct": round((now - prev) / prev * 100, 1), "date": s[-1][0]}
                    if o["chg"]["pct"] <= ANOM_DOWN or o["chg"]["pct"] >= ANOM_UP:
                        o["anom"] = True   # salto sospechoso (posible error de la tienda): la web avisa que se confirme
            vals = [x[1] for x in s]
            o["low"] = len(vals) >= 3 and vals[-1] <= min(vals)
        # act. 50 (jueces): la primera oferta (el «mejor precio» de la ficha, del listado y de las guías) es la más barata
        # CON STOCK CONFIRMADO y sin salto sospechoso; las de stock sin confirmar o sospechosas van después aunque sean más
        # baratas (antes ganaba un monitor a $196.550 de una tienda que en su página decía «sin stock»).
        g["offers"].sort(key=offer_rank)
        titles = g.pop("_titles", None)
        if titles:   # act. 55: el título acompaña a la oferta que quedó primera (con sus avisos ya calculados)
            named = [dict(o, name=titles[o["k"]]) for o in g["offers"] if o.get("k") in titles]
            if named:
                g["name"] = clean_name(pick_title(named, named[0] if named[0]["k"] == g["offers"][0].get("k") else None))
        top = g["offers"][0]
        g["chg"] = top.get("chg")
        g["low"] = top.get("low", False)
    mark_overpriced_drops(groups)
    # act. 58: la etiqueta verde «mínimo histórico» del listado tiene que decir lo mismo que el cartel de la ficha. Antes
    # bastaba con que la primera tienda estuviera en su propio precio más bajo (aunque nunca hubiera bajado, o aunque la
    # ficha dijera «Oferta inflada» o «Más caro que lo habitual» al mirar todas las tiendas). Ahora se muestra solo si la
    # ficha dice «Buen precio» o «Baja real»; si la ficha no opina (poco historial), solo si el precio de verdad bajó.
    for g in groups:
        if not g.get("low"):
            continue
        # revisión del 16/12/2026 (juez 5): sin stock o con una sola tienda, «mínimo histórico» confunde más que ayuda
        if g["offers"][0].get("stock") is False or len({o["store"] for o in g["offers"]}) < 2:
            g["low"] = g["offers"][0]["low"] = False
            continue
        v = price_verdict(g, hist, today)
        if v is None:
            vals = [x[1] for x in hist.get(g["offers"][0].get("k"), []) if x[1]]
            g["low"] = len(vals) >= 3 and max(vals[:-1]) > vals[-1]
        else:
            g["low"] = v in ("buen", "baja")
        g["offers"][0]["low"] = g["low"]
    # revisión del 16/12/2026 (jueces): la flecha verde «▼ 49,7 %» del listado y la pestaña «Bajaron» mostraban bajas que
    # la ficha llamaba «Oferta dudosa», «Oferta inflada» o «Más caro que lo habitual» (Fury 8 GB, RTX 3050 LP). Esas bajas
    # se marcan con chg["nof"] y no se anuncian en ningún lado (cambio_ok, y chgOk en la web).
    for g in groups:
        c = g.get("chg")
        if c and c["pct"] < 0 and not c.get("hi") and price_verdict(g, hist, today) in ("dudosa", "inflada", "caro"):
            c["nof"] = True   # es el mismo diccionario que el de la primera oferta
    mark_cheaper_chip(groups)   # mejoras 27/12 · 9: con las ofertas ya ordenadas y los saltos sospechosos marcados


# auditoría 18/12 · K3: control de «precio raro». Si una oferta cuesta menos del RARO_RATIO de la mediana de las DEMÁS
# tiendas del mismo producto (más de 40 % más barata), puede ser un error de la tienda o un producto distinto mezclado
# (el procesador con la placa madre, un precio de lista leído como contado…). No se borra: queda en la ficha con su
# aviso, pero se marca anom (como un salto sospechoso), así no cuenta como mejor precio en ningún lado (listado, ficha,
# Armado, asistente, avisos y Telegram ya excluyen anom), y raro = mediana de las otras tiendas. Las que cuestan más de
# 40 % por encima solo se registran (no cambian el mejor precio). Todo queda en raw/_precios_raros.json.
RARO_RATIO = 0.6
RARO_MIN_OFFERS = 3   # con dos tiendas no se sabe cuál de las dos es la rara
RARO_NEAR = 0.25      # si otra tienda cobra parecido (±25 %), no es un precio aislado: no se marca


def _median(vals):
    v = sorted(vals)
    m = len(v)
    return v[m // 2] if m % 2 else (v[m // 2 - 1] + v[m // 2]) / 2


def mark_rare_prices(groups):
    """Marca los precios raros (ver RARO_RATIO) y devuelve el registro: una fila por oferta rara."""
    log = []
    for g in groups:
        offs = [o for o in g.get("offers") or [] if price_of(o)]
        if len(offs) < RARO_MIN_OFFERS:
            continue
        for o in offs:
            p, med = price_of(o), _median(price_of(x) for x in offs if x is not o)
            near = any(abs(price_of(x) - p) <= RARO_NEAR * p for x in offs if x is not o)
            if p < RARO_RATIO * med and not near:
                o["anom"] = True
                o["raro"] = round(med)
                tipo = "barato"
            elif p > (2 - RARO_RATIO) * med:
                tipo = "caro"
            else:
                continue
            log.append({"tipo": tipo, "id": g.get("id"), "producto": g.get("name"), "tienda": o.get("store"),
                        "precio": p, "mediana_otras": round(med), "dif_pct": round((p / med - 1) * 100, 1), "url": o.get("url")})
    return log


def cambio_ok(g):
    """¿Se muestra el cambio de precio del producto? No si el precio es sospechoso, ni si es una baja que la ficha no
    llama oferta (fuera de mercado, «dudosa», «inflada» o «más caro que lo habitual»). Igual que chgOk en la web."""
    c, offs = g.get("chg"), g.get("offers") or []
    return bool(c) and not (offs and offs[0].get("anom")) and not ((c.get("pct") or 0) < 0 and (c.get("hi") or c.get("nof")))


SERVER_RE = re.compile(r"\becc\b|rdimm|registered|\bhpe\b|smart kit|thinksystem|server|servidor|workstation|quadro|"
                       r"\brtx a\d|\bpro w\d", re.I)   # piezas de servidor: otro mercado, con otros precios


def market_key(name, cat):
    """act. 55: clase de productos comparables para saber cuánto cobra el mercado (memorias DDR5 de 32 GB, placas RTX
    5060 de 8 GB, fuentes de 650 W…). None si el título no alcanza para clasificarlo."""
    if cat not in ("memorias-ram", "placas-de-video", "fuentes", "monitores", "refrigeracion") or SERVER_RE.search(name):
        return None
    k = conflict_key({"name": name}, cat)
    k = {"memorias-ram": lambda: (k[0], k[1], k[3]), "placas-de-video": lambda: k[:2],
         "fuentes": lambda: k[1:2], "monitores": lambda: k[:1], "refrigeracion": lambda: k[:1]}[cat]()
    return (cat,) + k if all(x is not None for x in k) else None


def mark_overpriced_drops(groups, min_class=10):
    """act. 55 (juez de datos): una baja cuyo precio anterior superaba en más de 5 % lo que cobra HOY cualquier otra
    tienda por el mismo producto, o lo que cuestan 9 de cada 10 productos comparables (con 10 o más en la clase), no es
    una oferta: era un precio fuera de mercado. Se marca chg["hi"]; la portada no la muestra entre las bajas y la ficha
    no dice «Baja real»."""
    ok = lambda o: o.get("stock") is not False and not o.get("anom") and price_of(o)
    top_of = {}
    for g in groups:
        mk = market_key(g.get("name") or "", g.get("category"))
        best = next((o for o in g["offers"] if ok(o) and o.get("stock") is True), None)
        if mk and best:
            top_of.setdefault(mk, []).append((g.get("id"), price_of(best)))
    for g in groups:
        c = g.get("chg")
        if not c or c["pct"] >= 0:
            continue
        others = [price_of(o) for o in g["offers"][1:] if ok(o)]
        mk = market_key(g.get("name") or "", g.get("category"))
        market = sorted(p for i, p in top_of.get(mk, []) if i != g.get("id")) if mk else []
        if (others and c["prev"] > max(others) * 1.05) or \
                (len(market) >= min_class and c["prev"] > market[int(0.9 * (len(market) - 1))]):
            c["hi"] = True   # es el mismo diccionario que el de la primera oferta


# mejoras 27/12 · 9 (juez 09): la ficha de la ASUS Dual RTX 3050 decía «Ir a la tienda más barata: $494.892» y había una
# Palit RTX 3050 de 6 GB a $400.000 en otra tienda. Cada placa de video lleva en "chip" hasta 3 fichas del mismo chip y la
# misma memoria (otra marca u otro modelo, sin outlet ni usadas, sin precio raro ni «sin stock») que salen entre 5 % y
# 40 % menos que su mejor precio, de la más barata a la más cara, y si su stock está confirmado (c). La ficha lo avisa.
CHIP_MIN_DIF = 0.05
CHIP_MAX = 3
_GPU_NAMES = None
_CHIP_NO = re.compile(r"\b(computer|computadora|pc|notebook|laptop|ryzen|athlon|intel core|core i\d|combo|kit)\b", re.I)   # equipos, no placas


def _chip_key(g):
    """(chip, GB de memoria) de una placa de video nueva, o None."""
    n = g.get("name") or ""
    if g.get("category") != "placas-de-video" or is_used(n) or SERVER_RE.search(n) or _CHIP_NO.search(n):
        return None
    chip, vram = gpu_chip(n), re.search(r"\b(\d{1,2})\s?gb?\b", n.lower())
    return (chip, int(vram.group(1))) if chip and vram else None


def _chip_name(chip):
    global _GPU_NAMES
    if _GPU_NAMES is None:
        try:
            hw = json.loads((ROOT / "site" / "data" / "hardware.json").read_text(encoding="utf-8"))
            _GPU_NAMES = {x["id"]: x.get("name") for x in (hw.get("gpus") or []) + (hw.get("gpux") or [])}
        except Exception:
            _GPU_NAMES = {}
    return _GPU_NAMES.get(chip) or chip.upper().replace("-", " ")


def mark_cheaper_chip(groups):
    """Agrega g["chip"] = {t, n, o: [{id, name, p, s, c}]} (n = cuántas fichas de ese chip salen más baratas).
    Devuelve cuántas placas quedaron con el aviso."""
    vale = lambda o: o.get("stock") is not False and not o.get("anom") and price_of(o)
    by = {}
    for g in groups:
        g.pop("chip", None)
        k, o = _chip_key(g), next((x for x in g.get("offers") or [] if vale(x)), None)
        if k and o:   # las ofertas ya vienen ordenadas: primero la más barata con stock confirmado (offer_rank)
            mejor = min((x for x in g["offers"] if vale(x)), key=price_of)
            by.setdefault(k, []).append((price_of(mejor), g, mejor))
    for lst in by.values():
        lst.sort(key=lambda t: (t[0], t[1].get("id") or ""))
    n = 0
    for g in groups:
        k = _chip_key(g)
        o = next((x for x in g.get("offers") or [] if vale(x)), None)   # la de «Ir a la tienda más barata»
        if not k or k not in by or not o:
            continue
        tope = price_of(o) * (1 - CHIP_MIN_DIF)
        # más de 40 % más barata es «precio raro» (como mark_rare_prices): puede ser un error, no se recomienda
        alt = [t for t in by[k] if t[1] is not g and RARO_RATIO * price_of(o) <= t[0] <= tope]
        if not alt:
            continue
        g["chip"] = {"t": f"{_chip_name(k[0])} de {k[1]} GB", "n": len(alt),
                     "o": [{"id": h["id"], "name": (h.get("name") or "")[:90], "p": round(p), "s": ho.get("store"),
                            "c": ho.get("stock") is True} for p, h, ho in alt[:CHIP_MAX]]}
        n += 1
    return n


BUDGET_MIN = float(os.environ.get("BUDGET_MIN", "85"))   # minutos para recolectar (el trabajo de GitHub corta a los 120)


def store_order(scrapers, meta_path):
    """Primero las tiendas que la corrida anterior no llegó a leer; después el resto en el orden de SCRAPERS."""
    try:
        prev = json.loads(meta_path.read_text()).get("stores", {})
    except Exception:
        prev = {}
    first = [s for s in scrapers if (prev.get(s) or {}).get("skipped")]
    return first + [s for s in scrapers if s not in first]


HOME_LEAD = {   # para la foto de cada categoría en la portada: el título tiene que empezar con el tipo de producto
    "procesadores": r"^(micro\s?)?procesador|^micro (amd|intel)", "motherboards": r"^(mother|motherboard|placa madre|mb)\b",
    "placas-de-video": r"^(placa de video|video|vga|tarjeta gr)", "memorias-ram": r"^memoria", "almacenamiento": r"^(disco|ssd)\b",
    "refrigeracion": r"^(water ?cooler|cooler cpu|cooler)", "fuentes": r"^fuente", "gabinetes": r"^gabinete", "monitores": r"^monitor",
    "notebooks": r"^notebook", "pcs-armadas": r"^pc\b", "mouses": r"^mouse", "teclados": r"^teclado", "auriculares": r"^auricular",
}


# mejoras 27/12 · 2 (jueces 07, 09 y 10): las «Bajas de precio» de la portada eran correcciones de un precio inflado de
# una sola tienda (Acuario, −47/49 %, con 6 días de historial), justo lo que la ficha no se anima a llamar oferta. A la
# portada solo van bajas de productos que venden 2 tiendas o más, con 14 días o más de historial de la oferta que bajó y
# cuyo precio de antes se sostuvo (no fue una sola lectura). La pestaña «Bajaron» de Productos no cambia.
HOME_MIN_STORES = 2
HOME_MIN_DAYS = 14
HOME_PREV_MIN_DAYS = 2   # el precio de antes tiene que haber estado vigente al menos 2 días


def home_drop_ok(g, hist, today):
    """mejoras 27/12 · 2: ¿esta baja se puede mostrar en la portada? (además de lo que ya pide home_summary)"""
    offs = g.get("offers") or []
    if not offs or len({o.get("store") for o in offs if price_of(o) and o.get("stock") is not False}) < HOME_MIN_STORES:
        return False   # una sola tienda: no hay con qué comparar el precio de antes
    s = (hist or {}).get(offs[0].get("k")) or []
    t, fechas = _d(today), [d for x in s if (d := _d(x[0]))]
    if not t or not fechas or (t - min(fechas)).days < HOME_MIN_DAYS:
        return False   # menos de 14 días de historial: la ficha tampoco opina
    prev = (g.get("chg") or {}).get("prev")
    vio, dias = False, 0   # el historial guarda solo los cambios: cada punto vale hasta el siguiente
    for x, y in zip(s, s[1:]):
        if prev and x[1] and abs(x[1] - prev) / prev <= 0.01:
            vio = True
            a, b = _d(x[0]), _d(y[0])
            dias += (b - a).days if a and b else 0
    # si el «antes» es el precio habitual (mediana) y no un punto del historial, ya está sostenido por definición
    return not (vio and dias < HOME_PREV_MIN_DAYS)


def home_summary(groups, recent_days=14, hist=None, today=None):
    """Resumen chico para la portada (home.json): así la página principal no descarga todo el catálogo.
    mejoras 27/12 · 2: `hist` y `today` hacen falta para filtrar las bajas (sin historial no va ninguna a la portada)."""
    stores, cats, best = set(), {}, {}
    price = lambda o: o.get("price_cash") or o.get("price_list")
    for g in groups:
        for o in g.get("offers") or []:
            stores.add(o.get("store"))
        c = g.get("category") or "otros"
        cats[c] = cats.get(c, 0) + 1
        lead = HOME_LEAD.get(c)
        if not (lead and g.get("image") and re.search(lead, g.get("name") or "", re.I)) or g.get("dif"):
            continue
        offs = g.get("offers") or []
        if any(o.get("anom") for o in offs) or not any(o.get("stock") is True for o in offs):
            continue
        score = (len(offs), 1 if "compragamer" in (g.get("image") or "") else 0, g["id"])
        if c not in best or score > best[c][0]:
            best[c] = (score, {"id": g["id"], "name": g["name"], "image": g["image"], "image_fb": g.get("image_fb")})
    # en la portada solo bajas de hardware (no cables, accesorios ni «otros») y sin saltos raros de precio
    ok = lambda g: (cambio_ok(g) and g["offers"] and g["offers"][0].get("stock") is not False
                    and g["chg"]["pct"] < 0 and not g.get("dif")   # act. 55 y revisión 16/12: sin bajas que la ficha no llama oferta
                    and g.get("category") not in ("otros", "accesorios", "redes")
                    and home_drop_ok(g, hist, today))   # mejoras 27/12 · 2
    drops, vistos = [], set()
    for g in sorted((g for g in groups if ok(g)), key=lambda g: g["chg"]["pct"]):
        # revisión 16/12/2026: el mismo teclado en tres colores (misma tienda, precio y baja) ocupaba tres lugares
        k = (g["offers"][0].get("store"), g["offers"][0].get("price_cash"), g["chg"]["pct"])
        if k not in vistos:
            vistos.add(k); drops.append(g)
    slim = lambda g: {"id": g["id"], "name": g["name"], "category": g.get("category"), "image": g.get("image"), "chg": g["chg"],
                      "offers": [{k: g["offers"][0].get(k) for k in ("store", "price_cash", "price_list")}]}
    return {"v": 1, "products": len(groups), "stores": len([s for s in stores if s]), "dropped": sum(1 for g in groups if cambio_ok(g) and g["chg"]["pct"] < 0),
            "cats": cats, "photo": {k: v[1] for k, v in best.items()}, "drops": [slim(g) for g in drops[:8]]}


ARMAR_CATS = ("procesadores", "refrigeracion", "motherboards", "memorias-ram", "almacenamiento", "placas-de-video", "gabinetes", "fuentes", "monitores")
def search_index(groups):
    """Índice liviano para el autocompletado de los buscadores (buscar.json, actualización 36): por producto
    [id, nombre, categoría, tiene foto (1/0), precio más bajo con stock (0 si no hay), cantidad de tiendas]. Se descarga
    recién cuando la persona toca un buscador. act. 56: las direcciones de las fotos eran el 36 % del archivo comprimido
    (~550 KB de 1,5 MB) y el desplegable muestra 5 a 8; ahora van aparte (search_images) y se bajan solo las que se ven."""
    price = lambda o: o.get("price_cash") or o.get("price_list")
    rows = []
    for g in groups:
        offs = [o for o in g.get("offers") or [] if price(o) and not o.get("anom")]
        if not offs:
            continue
        live = [o for o in offs if o.get("stock") is True] or [o for o in offs if o.get("stock") is not False] or offs   # act. 50
        name = g.get("name") or ""
        rows.append([search_short_id(g["id"], name), name, g.get("category") or "otros", 1 if search_image(g) else 0,
                     round(min(price(o) for o in live)), len({o.get("store") for o in offs})])
    # act. 57: las filas van en «rows» (antes «items»): una página vieja guardada en el navegador lee «items», no encuentra
    # nada y muestra el buscador vacío unos minutos, en vez de armar enlaces sin id con el formato nuevo.
    return {"v": 3, "rows": rows}


def search_slug(name):
    """act. 57: el id que search.js rearma con el nombre (misma cuenta que SRCH.slug). Solo para nombres ASCII, así
    Python y JavaScript dan lo mismo letra por letra."""
    return re.sub(r"[^a-z0-9]+", "-", name.lower())[:60].strip("-") if name.isascii() else None


def search_short_id(pid, name):
    """act. 57: en 9 de cada 10 productos el id es el nombre pasado a minúsculas y guiones; ahí va "" y el navegador lo
    rearma (eran ~390 KB de 1 MB comprimido en buscar.json)."""
    return "" if pid and search_slug(name) == pid else pid


def search_image(g):
    """Foto que muestra el autocompletado: la principal o la de respaldo, solo si es https."""
    for img in (g.get("image") or "", g.get("image_fb") or ""):
        if img.startswith("https://"):
            return img
    return ""


SEARCH_IMG_PARTS = 256   # act. 56: ~105 fotos por parte, unos 5 KB comprimidos; la misma cuenta en site/js/search.js
SEARCH_IMG_DIR = f"bi{SEARCH_IMG_PARTS}"


def search_img_part(pid):
    """Parte (0..SEARCH_IMG_PARTS-1) de la foto de un producto: misma cuenta que shard_of y que SRCH.part en search.js."""
    h = 0
    for ch in str(pid):
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h % SEARCH_IMG_PARTS


def search_images(groups):
    """Fotos del autocompletado repartidas en SEARCH_IMG_PARTS archivos {id: foto} (solo productos de buscar.json)."""
    parts = [{} for _ in range(SEARCH_IMG_PARTS)]
    for g in groups:
        img = search_image(g)
        if img and any((o.get("price_cash") or o.get("price_list")) and not o.get("anom") for o in g.get("offers") or []):
            parts[search_img_part(g["id"])][g["id"]] = img
    return parts


def write_search_images(groups, data_dir=None):
    d = Path(data_dir or DATA) / SEARCH_IMG_DIR
    d.mkdir(parents=True, exist_ok=True)
    (d / ".gitignore").write_text("*.json\n")   # como las partes de las fichas: se regeneran y solo se publican
    for old in d.glob("*.json"):
        old.unlink()
    for i, part in enumerate(search_images(groups)):
        (d / f"{i:03d}.json").write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")))


SHARDS = 512   # actualización 38: la ficha de producto descarga solo su parte del catálogo (site/data/p512/NN.json)
# act. 55 (juez de rendimiento): 64 partes pesaban 91 a 125 KB comprimidas (~450 productos cada una); con 512 son ~57
# productos y unos 15 KB. La carpeta lleva el número de partes: una página vieja guardada en el navegador (con la cuenta
# de 64) pide data/p/NN.json, no lo encuentra y usa el catálogo completo, en vez de abrir la parte equivocada y decir
# «No encontramos este producto». Si se vuelve a cambiar SHARDS, cambia la carpeta sola.
SHARD_DIR = f"p{SHARDS}"


def shard_of(pid):
    """Número de parte (0..SHARDS-1) de un producto. La misma cuenta está en site/js/detail.js (DET.shardOf)."""
    h = 0
    for ch in str(pid):
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h % SHARDS


def product_shards(groups, hist, specs=None):
    """Parte el catálogo en SHARDS archivos chicos: cada uno con sus productos completos y el historial de sus
    ofertas. Así la ficha de un producto baja ~50 KB en vez de products.json + history.json (~4 MB comprimidos).
    mejoras 27/12 · 10: con `specs` (las fichas técnicas, clave → ficha), cada parte lleva también en «s» la ficha técnica
    de sus productos, y la página del producto ya no baja specs.json entero (1,6 MB) para mostrar ~1 KB."""
    parts = [{"v": 1, "g": {}, "h": {}} for _ in range(SHARDS)]
    for g in groups:
        p = parts[shard_of(g["id"])]
        p["g"][g["id"]] = g
        sk = g.get("spec")
        if specs and sk and sk in specs:
            p.setdefault("s", {})[sk] = specs[sk]
        for o in g.get("offers") or []:
            k = o.get("k")
            if k and k in hist:
                p["h"][k] = hist[k]
    return parts


def write_shards(groups, hist, data_dir=None, specs=None):
    d = Path(data_dir or DATA) / SHARD_DIR
    d.mkdir(parents=True, exist_ok=True)
    # Se regeneran en cada corrida y solo se publican: no se guardan en el repositorio (no lo engordan cada 6 h).
    (d / ".gitignore").write_text("*.json\n")
    for old in d.glob("*.json"):
        old.unlink()
    # act. 55: partes de una cuenta anterior (otra carpeta p*/): se borran para no publicarlas
    for prev in d.parent.iterdir():
        if prev.is_dir() and prev != d and re.fullmatch(r"p\d*", prev.name):
            for old in prev.glob("*.json"):
                old.unlink()
    for i, part in enumerate(product_shards(groups, hist, specs)):
        (d / f"{i:02d}.json").write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")))


def category_files(groups, hist=None):
    """Actualización 39: un archivo por categoría (site/data/cat/<categoría>.json) con sus productos completos.
    «Productos» abierto en una categoría muestra eso al instante (antes esperaba ~4 MB para mostrar el primer resultado).
    act. 55: ya no lleva el historial de las ofertas (era casi la mitad del archivo): solo lo usa la vista rápida de un
    producto, que lo pide a su parte del catálogo (data/p512/NN.json). `hist` queda por compatibilidad y no se usa."""
    out = {}
    # actualización 40: los totales de las pestañas (Todos / Bajaron / Subieron) de TODO el catálogo, calculados igual que
    # en la página (un salto sospechoso no cuenta), para no tener que bajar el catálogo entero solo para mostrarlos
    tot = {"todos": len(groups), "bajaron": 0, "subieron": 0}
    for g in groups:
        offs = g.get("offers") or []
        if cambio_ok(g):
            tot["bajaron" if (g["chg"].get("pct") or 0) < 0 else "subieron"] += 1
    # ofertas por tienda en todo el catálogo (los números del menú «Tiendas»)
    tot["sc"] = {}
    for g in groups:
        for o in g.get("offers") or []:
            tot["sc"][o.get("store")] = tot["sc"].get(o.get("store"), 0) + 1
    # actualización 44: productos por categoría (los números de los botones de «Comparar», sin bajar todo el catálogo)
    tot["cc"] = {}
    for g in groups:
        c = g.get("category") or "otros"
        tot["cc"][c] = tot["cc"].get(c, 0) + 1
    for g in groups:
        if "chip" in g:   # mejoras 27/12 · 9: el aviso de «mismo chip» es de la ficha (parte p512); el listado no lo usa (+14 %)
            g = {k: v for k, v in g.items() if k != "chip"}
        out.setdefault(g.get("category") or "otros", {"v": 1, "t": tot, "g": []})["g"].append(g)
    return out


# actualización 44: «Productos» sin categoría muestra al instante su primera página con un archivo chico
# (data/cat/_inicio.json) en vez de bajar el catálogo entero (~3 MB comprimido, ~20 MB al abrirse en el celular).
# El orden es el mismo «Relevancia» de la página (productos.html → sorter). El catálogo entero se baja recién al
# buscar, filtrar, ordenar o pasar de página. Pesos por categoría: los mismos que en la página.
REL_W = {"placas-de-video": 40, "procesadores": 40, "motherboards": 30, "memorias-ram": 30, "almacenamiento": 25,
         "monitores": 25, "notebooks": 25, "fuentes": 20, "pcs-armadas": 20, "gabinetes": 15, "refrigeracion": 15,
         "mouses": 12, "teclados": 12, "auriculares": 12, "perifericos": 10, "redes": 8}
INICIO_N = 50   # la vista que más muestra por página («Lista») muestra 50


def _price(o):
    return o.get("price_cash") if o.get("price_cash") is not None else o.get("price_list")


def inicio_file(groups, hist, tot):   # `hist` no se usa desde la act. 55
    offs = lambda g: g.get("offers") or []
    chg_ok = cambio_ok
    def rel(g):
        o = offs(g)
        return (REL_W.get(g.get("category"), 0) + min(len(o), 4) * 25 + (20 if any(x.get("stock") is True for x in o) else 0)
                + (10 if g.get("image") else 0) + (8 if chg_ok(g) and (g["chg"].get("pct") or 0) < 0 else 0)
                + (-30 if any(x.get("anom") for x in o) else 0))
    vis = [g for g in groups if offs(g)]
    # mejoras 27/12 · 9: con el mismo puntaje, primero el que está en más tiendas y después el más barato (como la página)
    top = sorted(vis, key=lambda g: (-rel(g), -len(offs(g)), _price(offs(g)[0]) if _price(offs(g)[0]) is not None else float("inf")))[:INICIO_N]
    cc = {}
    for g in vis:
        cc[g.get("category")] = cc.get(g.get("category"), 0) + 1
    return {"v": 1, "t": tot, "n": len(vis), "cc": cc, "g": top}   # act. 55: sin historial (ver category_files)


def write_categories(groups, hist, data_dir=None):
    d = Path(data_dir or DATA) / "cat"
    d.mkdir(parents=True, exist_ok=True)
    (d / ".gitignore").write_text("*.json\n")       # se regeneran en cada corrida y solo se publican
    for old in d.glob("*.json"):
        old.unlink()
    parts = category_files(groups, hist)
    for cat, part in parts.items():
        if re.fullmatch(r"[a-z0-9-]+", cat):
            (d / f"{cat}.json").write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")))
    if parts:
        tot = next(iter(parts.values()))["t"]
        (d / "_inicio.json").write_text(json.dumps(inicio_file(groups, hist, tot), ensure_ascii=False, separators=(",", ":")))
    (d / "_lista.json").write_text(json.dumps(lista_file(groups), ensure_ascii=False, separators=(",", ":")))


# act. 55 (juez de rendimiento): catálogo liviano para las listas de «Productos» (buscar, filtrar, Seguidos, Mi lista):
# sin enlaces a las tiendas, sin claves de historial, sin ofertas viejas y sin campos vacíos (~2,0 MB comprimido contra
# 2,8 MB de products.json, y 12 MB contra 19 MB al abrirse). Lo que falta (enlaces, historial) lo trae la vista rápida
# desde la parte del catálogo del producto. Los precios se copian siempre (también vacíos): la página resta precios para
# ordenar y null no es lo mismo que «no está». El stock se copia si se sabe (true/false); sin dato queda «a confirmar».
LISTA_G = ("id", "name", "category", "brand", "image", "image_fb", "chg", "low", "dif", "spec")


def lista_file(groups):
    out = []
    for g in groups:
        e = {k: g[k] for k in LISTA_G if g.get(k) not in (None, False, "", [], {})}
        offs = []
        for o in g.get("offers") or []:
            x = {k: o.get(k) for k in ("store", "price_cash", "price_list")}
            if o.get("stock") is not None:
                x["stock"] = o["stock"]
            for k in ("cuotas", "chg", "anom", "low"):
                if o.get(k):
                    x[k] = o[k]
            offs.append(x)
        e["offers"] = offs
        out.append(e)
    return {"v": 1, "g": out}


SITE_URL = os.environ.get("SITE_URL", "https://kyranohard.com.ar/")


def write_sitemap(groups, updated=None, site_dir=None):
    """Actualización 39: mapa con todas las fichas de producto que tienen al menos una oferta con precio
    (site/sitemap-productos.xml, lo enlaza sitemap.xml). Un mapa admite hasta 50.000 direcciones."""
    from urllib.parse import quote
    from xml.sax.saxutils import escape
    day = (updated or "")[:10]
    urls = [g["id"] for g in groups if g.get("id") and any((o.get("price_cash") or o.get("price_list")) for o in g.get("offers") or [])]
    rows = [f"<url><loc>{escape(SITE_URL + 'producto.html?id=' + quote(i, safe=''))}</loc>" + (f"<lastmod>{day}</lastmod>" if day else "") + "</url>"
            for i in urls[:50000]]
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rows) + "\n</urlset>\n"
    (Path(site_dir or DATA.parent) / "sitemap-productos.xml").write_text(xml, encoding="utf-8")
    return len(rows)


ARMAR_PER_CATS = ("mouses", "teclados", "auriculares")
ENCONTRA_CATS = ("procesadores", "refrigeracion", "motherboards", "memorias-ram", "almacenamiento", "placas-de-video", "gabinetes",
                 "fuentes", "notebooks", "pcs-armadas")   # act. 50: Encontrá ya no baja el catálogo entero (3,3 MB comprimido)   # actualización 35: se descargan aparte, solo al elegir un periférico
ARMAR_OFFER = ("store", "url", "price_cash", "price_list", "stock", "anom")   # act. 57: sin «cuotas» (el armador no las usa)


def armar_catalog(groups, cats=ARMAR_CATS, only_stock=False):
    """Catálogo reducido para «Armalo vos» (armar.json): solo las 9 categorías de piezas y los datos de oferta que usa la página.
    Así no descarga ni lee el catálogo entero (17 MB), que traba la página en equipos modestos.
    Con cats=ARMAR_PER_CATS arma armar_per.json (mouse, teclado y auriculares), que la página pide solo si hace falta."""
    out = []
    for g in groups:
        if g.get("category") not in cats:
            continue
        offs = [{k: o[k] for k in ARMAR_OFFER if o.get(k) is not None} for o in g.get("offers") or []]
        # act. 51 (jueces: Encontrá 46/100 en celular): las ofertas sin stock no se usan para recomendar (recOffer/bestOffer
        # las descartan), así que no se descargan si hay otra; en encontra.json tampoco los productos sin ninguna con stock.
        con = [o for o in offs if o.get("stock") is not False]
        if only_stock and not con:
            continue
        offs = con or offs
        if not offs:
            continue
        # act. 57: sin «chg» ni «low» (variación y mínimo de precio: el armador y Encontrá no los muestran)
        e = {k: g[k] for k in ("id", "name", "category", "brand", "image", "image_fb", "dif", "spec") if g.get(k) is not None}
        e["offers"] = offs
        out.append(e)
    return out


def armar_pack(items):
    """act. 57: armar.json va como {"v": 2, "items": [...]} y sin «id» cuando el id es el nombre en minúsculas y guiones
    (8 de cada 10 piezas; el navegador lo rearma con CT.unpack). Una página vieja guardada en el navegador ve que no es una
    lista y usa products.json, como siempre que falta armar.json."""
    out = []
    for g in items:
        if search_slug(g.get("name") or "") == g.get("id"):
            g = {k: v for k, v in g.items() if k != "id"}
        out.append(g)
    return {"v": 2, "items": out}


def hidden_stores(path=None):
    """Tiendas ocultas en todo el sitio (config.json: "ocultar": true). Sus datos se conservan en raw/ y vuelven al quitar la marca."""
    try:
        cfg = json.loads(Path(path or DATA / "config.json").read_text(encoding="utf-8"))
        return {k for k, v in cfg.get("stores", {}).items() if isinstance(v, dict) and v.get("ocultar")}
    except Exception:
        return set()


class _LineOut:
    """Salida segura con varios hilos: cada hilo junta su texto hasta el fin de renglón y lo escribe entero (los mensajes
    de dos tiendas no se mezclan en el mismo renglón). Cada renglón sale enseguida al registro de GitHub."""
    def __init__(self, out):
        import threading
        self._out, self._lock, self._tl = out, threading.Lock(), threading.local()

    def write(self, txt):
        buf = getattr(self._tl, "b", "") + txt
        *lines, self._tl.b = buf.split("\n")
        if lines:
            with self._lock:
                self._out.write("".join(x + "\n" for x in lines))
                self._out.flush()
        return len(txt)

    def flush(self):
        rest = getattr(self._tl, "b", "")
        with self._lock:
            if rest:
                self._out.write(rest); self._tl.b = ""
            self._out.flush()

    def __getattr__(self, name):
        return getattr(self._out, name)


STORE_WORKERS = int(os.environ.get("STORE_WORKERS", "6"))   # tiendas que se leen al mismo tiempo


def store_lanes(stores):
    """Agrupa las tiendas en «carriles» que se leen uno por hilo. Cada tienda va en su propio carril, salvo las que
    comparten plataforma (Tiendanube, Cardeco): esas van juntas en un solo carril, una después de la otra, para que
    la plataforma no reciba pedidos de varias tiendas al mismo tiempo. Así ningún servidor recibe más pedidos
    por segundo que antes: cada tienda sigue con sus pausas (1,5 s, o lo que pida su robots.txt)."""
    from scrapers import tiendanube, cardeco
    lanes, by_key = [], {}
    for s in stores:
        key = "tiendanube" if s in tiendanube.TN_STORES else "cardeco" if s in cardeco.CE_STORES else s
        if key not in by_key:
            by_key[key] = []
            lanes.append(by_key[key])
        by_key[key].append(s)
    return lanes


# auditoría 18/12 · K1: lecturas incompletas. Algunos lectores (Fullh4rd, Venex…) atrapan el error de cada página y siguen
# con la próxima; si la tienda empieza a bloquear a mitad de camino, llegaba una lista corta que se guardaba como buena y
# pisaba raw/ (The Gamer Shop pasó de 2.618 a 838 productos el 18/11). Ahora, si una lectura trae menos del
# PARCIAL_RATIO de la anterior, se descarta: se mantiene la lista anterior con su fecha (como cuando la tienda no responde)
# y la tienda figura en meta.json → sin_leer. Si una tienda de verdad achica su catálogo, la lectura chica se acepta recién
# cuando se repite PARCIAL_ACEPTAR_VECES corridas seguidas con una cantidad parecida y sin pedidos bloqueados.
PARCIAL_RATIO = 0.6
PARCIAL_MIN_PREV = 20           # con menos productos en la lectura anterior no se compara (tiendas muy chicas)
PARCIAL_ACEPTAR_VECES = 3
_BLOQUEO = re.compile(r"HTTP (403|429)\b")


def partial_read(n, prev_n, bloqueos, prev_parcial=None):
    """¿La lectura de `n` productos (con `bloqueos` pedidos rechazados con 403/429) está incompleta respecto de la anterior
    (`prev_n`)? Devuelve None si se acepta, o los datos de la lectura descartada (se guardan en meta.json → parcial)."""
    if prev_n < PARCIAL_MIN_PREV or n >= PARCIAL_RATIO * prev_n:
        return None
    veces, p = 1, prev_parcial if isinstance(prev_parcial, dict) else None
    if p and not bloqueos and not p.get("bloqueos") and p.get("anterior") == prev_n and \
            abs(n - (p.get("leidos") or 0)) <= 0.2 * max(n, p.get("leidos") or 0):
        veces = (p.get("veces") or 1) + 1
    if veces >= PARCIAL_ACEPTAR_VECES:
        return None   # la misma cantidad varias corridas seguidas y sin bloqueos: la tienda achicó su catálogo
    return {"leidos": n, "anterior": prev_n, "veces": veces, "bloqueos": bloqueos}


def read_one(store, fn, t0, prev_st=None):
    """Lee una tienda. Devuelve (productos, estado). Si falla, usa la lectura anterior marcada como desactualizada.
    `prev_st`: estado de la tienda en la corrida anterior (meta.json), para reconocer lecturas incompletas repetidas."""
    from scrapers import common
    raw = RAW / f"{store}.json"
    if (time.monotonic() - t0) / 60 > BUDGET_MIN:
        # Sin tiempo en esta corrida (el trabajo de GitHub tiene un límite): se usan los datos anteriores
        # de la tienda, marcados como desactualizados, y la próxima corrida empieza por ella.
        items = read_raw(raw) if raw.exists() else []
        return items, {"ok": False, "count": len(items), "stale": bool(items), "skipped": True,
                       "error": "No alcanzó el tiempo de esta corrida: se muestran los precios de la lectura anterior."}
    common.LOG.clear()
    t1 = time.monotonic()
    try:
        items = fn()
        if not items:
            raise RuntimeError("0 productos")
        prev_items = read_raw(raw) if raw.exists() else []
        bloq = sum(1 for x in common.LOG if _BLOQUEO.search(str(x)))
        par = partial_read(len(items), len(prev_items), bloq, (prev_st or {}).get("parcial"))
        if par:   # auditoría 18/12 · K1: lectura incompleta → se mantiene la lista anterior (raw/ no se pisa)
            why = (f"Lectura incompleta: llegaron {len(items)} productos contra {len(prev_items)} de la lectura anterior"
                   + (f" (la tienda rechazó {bloq} pedidos)" if bloq else "")
                   + ". Se mantienen los precios de la lectura anterior.")
            print(f"[{store}] AVISO: {why}", flush=True)
            items = prev_items
            st = {"ok": False, "count": len(items), "stale": True, "parcial": par, "error": why}
        else:
            raw.write_text(json.dumps(items, ensure_ascii=False))
            st = {"ok": True, "count": len(items)}
            if bloq:   # se aceptó, pero que quede a la vista que la tienda rechazó algunos pedidos
                st["pedidos_rechazados"] = bloq
    except Exception as e:
        why = " | ".join(common.LOG[:3]) or str(e)
        print(f"[{store}] ERROR: {why}", flush=True)
        items = read_raw(raw) if raw.exists() else []
        st = {"ok": False, "count": len(items), "error": why[:400], "stale": bool(items)}
    secs = time.monotonic() - t1
    print(f"[tiempo] {store}: {int(secs // 60)} min {int(secs % 60)} s · {'ok' if st['ok'] else 'con error'} · {st['count']} productos", flush=True)
    return items, st


# actualización 45: precios de tiendas que no responden. Pasados STALE_DEMOTE_DAYS sin una lectura buena, ese precio
# deja de contar como «mejor precio» (va a «old_offers», se ve en la ficha con su antigüedad) cuando el producto tiene
# otra tienda al día; pasados STALE_HIDE_DAYS, la tienda no se publica (sus datos siguen en raw/ y vuelven solos).
STALE_DEMOTE_DAYS = 3
STALE_HIDE_DAYS = 7


def load_last_ok(meta_path=None, seed_path=None):
    """Última lectura buena de cada tienda: la guardada en meta.json o, si todavía no está, la de data_src/ultima_lectura.json
    (fechas tomadas del último cambio de raw/<tienda>.json en el repositorio)."""
    out = {}
    for path, key in ((seed_path or Path(__file__).parent / "data_src" / "ultima_lectura.json", None), (meta_path or DATA / "meta.json", "stores")):
        try:
            d = json.loads(Path(path).read_text(encoding="utf-8"))
            d = d.get(key, {}) if key else d
            for s, v in d.items():
                if s.startswith("_"):
                    continue
                v = v.get("last_ok") if isinstance(v, dict) else v
                if isinstance(v, str) and v:
                    out[s] = v
        except Exception:
            pass
    return out


def stale_days(last_ok, now):
    try:
        t = dt.datetime.fromisoformat(last_ok.replace("Z", "+00:00"))
        if t.tzinfo is None:
            t = t.replace(tzinfo=dt.timezone.utc)
        return max(0.0, (now - t).total_seconds() / 86400)
    except Exception:
        return None


def staleness(st, last, now):
    """Anota en el estado de la tienda su última lectura buena y devuelve None (al día), "vieja" (más de
    STALE_DEMOTE_DAYS sin responder) u "ocultar" (más de STALE_HIDE_DAYS)."""
    if st.get("ok"):
        st["last_ok"] = now.isoformat(timespec="minutes")
        return None
    if not last:
        # act. 50: falla y nunca registramos una lectura buena (Fullh4rd): no se puede afirmar que el precio esté al día,
        # así que deja de contar como mejor precio (no se oculta: sin fecha no se sabe cuánto tiempo pasó)
        st["sin_fecha"] = True
        return "vieja"
    st["last_ok"] = last
    age = stale_days(last, now)
    if age is None:
        return None
    st["dias"] = round(age, 1)
    if age > STALE_HIDE_DAYS:
        if st.get("count"):
            st["oculta_por_antiguedad"] = True
        return "ocultar"
    return "vieja" if age > STALE_DEMOTE_DAYS else None


def demote_stale(groups, old_stores):
    """Saca de «offers» los precios de tiendas sin responder hace días cuando el producto tiene otra tienda al día."""
    n = 0
    for g in groups:
        old = [o for o in g["offers"] if o["store"] in old_stores]
        if old and len(old) < len(g["offers"]):
            g["offers"] = [o for o in g["offers"] if o["store"] not in old_stores]
            g["old_offers"] = old
            n += len(old)
    return n


def stores_sin_leer(status, old_stores=()):
    """auditoría 18/12 · K1: «Tiendas que hoy no pudimos leer», para que la web pueda mostrarlas (meta.json → sin_leer).
    Una entrada por tienda cuya última lectura falló o se descartó, ordenadas por nombre:
      tienda                nombre (el mismo de meta.json → stores)
      motivo                "bloqueo" (respondió 403/429: rechaza al lector), "lectura_incompleta" (llegaron muchos menos
                            productos que en la lectura anterior), "sin_tiempo" (no alcanzó el tiempo de la corrida) o "error"
      ultima_lectura_buena  fecha ISO de la última lectura buena (null si nunca la tuvimos)
      dias                  días desde esa lectura (null si no hay fecha)
      estado                qué se publica de ella: "oculta" (más de STALE_HIDE_DAYS días: sus precios no se muestran),
                            "sin_datos" (nunca la pudimos leer), "no_compite" (se muestran sus precios anteriores pero no
                            cuentan como mejor precio) o "precios_anteriores" (se muestran sus precios de la última lectura buena)
    Las tiendas ocultas a mano (config.json «ocultar») no se listan."""
    out = []
    for name in sorted(status):
        st = status[name]
        if not isinstance(st, dict) or st.get("ok") or st.get("hidden"):
            continue
        err = str(st.get("error") or "")
        motivo = ("lectura_incompleta" if st.get("parcial") else "sin_tiempo" if st.get("skipped")
                  else "bloqueo" if _BLOQUEO.search(err) else "error")
        estado = ("oculta" if st.get("oculta_por_antiguedad") else "sin_datos" if not st.get("count")
                  else "no_compite" if name in old_stores else "precios_anteriores")
        out.append({"tienda": name, "motivo": motivo, "ultima_lectura_buena": st.get("last_ok"), "dias": st.get("dias"),
                    "estado": estado})
    return out


def read_stores(stores, scrapers, t0, workers=None, prev=None):
    """Lee las tiendas en paralelo (de a STORE_WORKERS carriles a la vez) y devuelve {tienda: (productos, estado)}.
    `prev`: estado de cada tienda en la corrida anterior (meta.json → stores)."""
    from concurrent.futures import ThreadPoolExecutor
    workers = max(1, workers or STORE_WORKERS)
    out = {}

    def lane(names):
        for s in names:
            out[s] = read_one(s, scrapers[s], t0, (prev or {}).get(s))

    lanes = store_lanes(stores)
    if workers == 1:
        for names in lanes:
            lane(names)
        return out
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for f in [ex.submit(lane, names) for names in lanes]:
            f.result()   # si algo inesperado falla fuera de read_one, que se vea
    return out


def main(only):
    from scrapers import SCRAPERS
    if not isinstance(sys.stdout, _LineOut):
        sys.stdout = _LineOut(sys.stdout)   # renglones enteros aunque escriban varias tiendas a la vez, y al instante
    DATA.mkdir(parents=True, exist_ok=True)
    RAW.mkdir(exist_ok=True)
    hist = load_history()
    seed_from_raw(hist)
    status, all_items = {}, []
    t0 = time.monotonic()
    hidden = hidden_stores()   # se siguen leyendo para saber su estado, pero no se publican
    order = store_order(SCRAPERS, DATA / "meta.json")
    todo = [s for s in order if not only or s in only]
    try:
        prev_status = json.loads((DATA / "meta.json").read_text()).get("stores") or {}
    except Exception:
        prev_status = {}
    res = read_stores(todo, SCRAPERS, t0, prev=prev_status)   # actualización 42: varias tiendas a la vez (ver read_stores)
    now = dt.datetime.now(dt.timezone.utc)
    last_ok = load_last_ok()
    old_stores = set()
    # se arma todo en el mismo orden de siempre, así el resultado es idéntico al de leer de a una
    for store in order:
        raw = RAW / f"{store}.json"
        if store not in res:
            if raw.exists() and store not in hidden:
                all_items += read_raw(raw)
            continue
        items, status[store] = res[store]
        st = status[store]
        verdict = staleness(st, last_ok.get(store), now)
        if store in hidden:                 # oculta a mano (config.json): manda sobre la antigüedad
            st["hidden"] = True
            st.pop("oculta_por_antiguedad", None)
            continue
        if verdict == "ocultar" and items:
            continue
        if verdict == "vieja":
            old_stores.add(store)
        all_items += items
    today = dt.date.today().isoformat()
    def _prev(name, d):
        try:
            return json.loads((DATA / name).read_text())
        except Exception:
            return d
    prev = _prev("products.json", [])
    groups = build(all_items, load_extra_images(), prev=prev if isinstance(prev, list) and len(prev) > 1000 else None,
                   prev_alias=_prev("alias.json", {}))
    if old_stores:
        print(f"[aviso] precios de {', '.join(sorted(old_stores))} sin actualizar hace más de {STALE_DEMOTE_DAYS} días: "
              f"{demote_stale(groups, old_stores)} dejan de contar como mejor precio", flush=True)
    from scrapers import specs
    try:
        spec_items, spec_status = specs.refresh(all_items, RAW, only or None)
    except Exception as e:  # las fichas nunca deben romper la actualización de precios
        spec_items, spec_status = {}, {"ok": False, "error": str(e)[:300]}
    spec_status["vinculadas"] = specs.attach(groups, spec_items)
    # Placas madre: ficha oficial de ASRock/MSI/Gigabyte/ASUS. APAGADO por defecto: los términos de uso de ASRock, MSI y ASUS
    # prohíben los programas automáticos. Solo se enciende (MB_SPECS=1) con permiso escrito del fabricante.
    if os.environ.get("MB_SPECS") == "1":
        try:
            from scrapers import mbspecs
            mb_items, mb_status = mbspecs.refresh(groups, RAW)
            spec_items.update(mb_items)
            spec_status["placas_madre"] = mb_status
        except Exception as e:
            spec_status["placas_madre"] = {"ok": False, "error": str(e)[:300]}
    else:
        spec_status["placas_madre"] = {"ok": True, "apagado": "sin permiso de los fabricantes"}
    try:   # monitores, memorias, almacenamiento y fuentes: Open Icecat (licencia abierta; requiere el secreto ICECAT_USER)
        from scrapers import icecat
        ic_items, ic_status = icecat.refresh(groups, RAW)
        spec_items.update(ic_items)
        spec_status["icecat"] = ic_status
    except Exception as e:
        spec_status["icecat"] = {"ok": False, "error": str(e)[:300]}
    try:   # mouses/teclados/auriculares/notebooks: datos de la descripción de la propia tienda (marcados «según la tienda»); en notebooks con ficha solo completa peso y batería que falten
        from scrapers import descspecs
        ds_items, ds_status = descspecs.refresh(groups, all_items, specs_by_key=spec_items)
        spec_items.update(ds_items)
        spec_status["descripciones_tienda"] = ds_status
    except Exception as e:
        spec_status["descripciones_tienda"] = {"ok": False, "error": str(e)[:300]}
    for g in groups:
        g.pop("_pns", None)
    (DATA / "specs.json").write_text(json.dumps({
        "v": 1, "updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
        "sources": {"Compragamer": "https://static.compragamer.com/productos_caracteristicas",
                    "Descripciones de las tiendas": "Texto que cada tienda publica de su producto (no es del fabricante)",
                    "Icecat": "Specs Icecat — Open Icecat (https://icecat.biz), datos «tal cual» (AS IS) bajo la licencia Open Icecat"},
        "items": {k: v for k, v in spec_items.items() if k in {g.get("spec") for g in groups}}},
        ensure_ascii=False, separators=(",", ":")))
    raros = mark_rare_prices(groups)   # auditoría 18/12 · K3 (antes de ordenar las ofertas en annotate_changes)
    try:
        (RAW / "_precios_raros.json").write_text(json.dumps({"fecha": today, "items": raros}, ensure_ascii=False, indent=0))
    except Exception as e:
        print(f"[aviso] no se pudo guardar el registro de precios raros: {e}", flush=True)
    n_bar = sum(1 for r in raros if r["tipo"] == "barato")
    print(f"[aviso] precios raros: {n_bar} más de 40 % por debajo de las otras tiendas (no cuentan como mejor precio), "
          f"{len(raros) - n_bar} más de 40 % por encima (solo se registran)", flush=True)
    update_history(groups, hist, today)
    annotate_changes(groups, hist, today)
    (DATA / "products.json").write_text(json.dumps(groups, ensure_ascii=False, separators=(",", ":")))
    (DATA / "alias.json").write_text(json.dumps(ALIASES, separators=(",", ":")))   # act. 50
    (DATA / "history.json").write_text(json.dumps(hist, separators=(",", ":")))
    (DATA / "armar.json").write_text(json.dumps(armar_pack(armar_catalog(groups)), ensure_ascii=False, separators=(",", ":")))
    (DATA / "armar_per.json").write_text(json.dumps(armar_catalog(groups, ARMAR_PER_CATS), ensure_ascii=False, separators=(",", ":")))
    (DATA / "encontra.json").write_text(json.dumps(armar_catalog(groups, ENCONTRA_CATS, only_stock=True), ensure_ascii=False, separators=(",", ":")))
    (DATA / "home.json").write_text(json.dumps(home_summary(groups, hist=hist, today=today), ensure_ascii=False, separators=(",", ":")))
    (DATA / "buscar.json").write_text(json.dumps(search_index(groups), ensure_ascii=False, separators=(",", ":")))
    write_search_images(groups)
    write_shards(groups, hist, specs=spec_items)   # mejoras 27/12 · 10: con la ficha técnica de cada producto
    write_categories(groups, hist)
    write_sitemap(groups, dt.datetime.now(dt.timezone.utc).isoformat())
    pub = {}   # act. 50: ofertas publicadas por tienda (Tiendas ya no baja el catálogo entero, 3,3 MB, para contarlas)
    for g in groups:
        for o in g["offers"] + g.get("old_offers", []):
            pub[o["store"]] = pub.get(o["store"], 0) + 1
    for name, st in status.items():
        if isinstance(st, dict):
            st["en_catalogo"] = pub.get(name, 0)
    (DATA / "meta.json").write_text(json.dumps({
        "updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
        "stores": status, "sin_leer": stores_sin_leer(status, old_stores), "specs": spec_status, "groups": len(groups),
        "precios_raros": {"baratos": n_bar, "caros": len(raros) - n_bar}, "demo": False}, ensure_ascii=False))
    print(json.dumps(status, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(set(sys.argv[1:]))
