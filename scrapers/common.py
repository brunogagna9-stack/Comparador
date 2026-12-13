"""Utilidades compartidas por todos los recolectores."""
import re
import threading
import time
import requests

UA = "ComparadorARBot/0.1 (proyecto personal sin fines de lucro; respeta robots.txt)"
DELAY = 1.5  # segundos entre pedidos a una misma tienda (para no molestar)

class _ThreadLog:
    """Lista de errores de la tienda que se está leyendo. Desde la actualización 42 se leen varias tiendas a la vez
    (cada una en su propio hilo), así que cada hilo tiene su propia lista: los errores de una tienda no se mezclan
    con los de otra. Se usa igual que una lista común (append, pop, clear, [:3], len, ==)."""
    def __init__(self):
        self._tl = threading.local()

    def _l(self):
        if not hasattr(self._tl, "v"):
            self._tl.v = []
        return self._tl.v

    def __getattr__(self, name):   # append, pop, clear, extend…
        return getattr(self._l(), name)

    def __getitem__(self, i):
        return self._l()[i]

    def __len__(self):
        return len(self._l())

    def __iter__(self):
        return iter(self._l())

    def __eq__(self, other):
        return self._l() == other

    def __repr__(self):
        return repr(self._l())


LOG = _ThreadLog()  # mensajes de error de la corrida actual (los lee build_data.py)


def _new_session():
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept-Language": "es-AR,es;q=0.9"})
    return s


_session = _new_session()   # la del hilo principal (la usan también las fichas de Icecat)
_tls = threading.local()


def session():
    """Una sesión por hilo: requests.Session no garantiza ser segura si varios hilos la usan a la vez."""
    if threading.current_thread() is threading.main_thread():
        return _session
    if not hasattr(_tls, "s"):
        _tls.s = _new_session()
    return _tls.s


def get(url, as_json=False, retries=3, delay=None):
    """Descarga una URL con pausa y reintentos. Devuelve texto o JSON."""
    last = None
    for i in range(retries):
        try:
            time.sleep(DELAY if delay is None else delay)
            r = session().get(url, timeout=40)
            if r.status_code == 200:
                return r.json() if as_json else r.text
            last = f"HTTP {r.status_code}"
            if r.status_code in (403, 429):
                break  # nos pidieron que paremos: no insistimos
            if r.status_code == 404:
                break  # la página no existe: reintentar no cambia nada
        except Exception as e:  # red caída, timeout, etc.
            last = str(e)
        time.sleep(2 * (i + 1))
    LOG.append(f"{url} -> {last}")
    raise RuntimeError(f"No se pudo leer {url}: {last}")


def not_found(err):
    """True si el error de get() fue «la página no existe» (HTTP 404)."""
    return "HTTP 404" in str(err)


def post(url, data, as_json=False, retries=3):
    """POST de un formulario público (paginación de Logg). Misma pausa, reintentos y respeto a 403/429 que get()."""
    last = None
    for i in range(retries):
        try:
            time.sleep(DELAY)
            r = session().post(url, data=data, timeout=40)
            if r.status_code == 200:
                return r.json() if as_json else r.text
            last = f"HTTP {r.status_code}"
            if r.status_code in (403, 429):
                break
        except Exception as e:
            last = str(e)
        time.sleep(2 * (i + 1))
    LOG.append(f"{url} -> {last}")
    raise RuntimeError(f"No se pudo leer {url}: {last}")


def parse_ars(text):
    """'$49.899' -> 49899.0 ; '$270.920,08' -> 270920.08 ; devuelve None si no hay número."""
    if text is None:
        return None
    s = re.sub(r"[^\d.,]", "", str(text))
    if not s:
        return None
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    else:
        # sin coma: el punto es separador de miles ("49.899"), salvo decimales tipo "12.5"
        if re.fullmatch(r"\d{1,3}(\.\d{3})+", s):
            s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


CATEGORIES = [  # el orden importa: la primera regla que coincide gana
    ("accesorios", r"\bcable\b|adaptador|conversor|splitter hdmi|hub usb|alargue"),
    ("almacenamiento", r"micro ?sd|sdhc|sdxc|pendrive|tarjeta de memoria|memoria flash"),
    ("pcs-armadas", r"armad[oa]|^pc\b|\bpc (de escritorio|gamer|powered)|powered by|all in one|kit de actualizaci"),
    ("notebooks", r"notebook|laptop|netbook"),
    ("monitores", r"monitor|pantalla"),
    ("fuentes", r"\bfuente\b|fuentes de alimentaci|power supply"),
    ("gabinetes", r"gabinete"),
    ("refrigeracion", r"cooler|refrigeraci|disipador|water ?cooling|pasta t[eé]rmica|\bfan\b|ventilador"),
    ("procesadores", r"^(procesador(es)?|micro|cpu)\b"),   # "Procesador … Gráficos Radeon" no es una placa de video
    ("placas-de-video", r"placa de video|geforce|radeon|\brtx ?\d|\bgtx ?\d|\brx ?\d{3,4}|\barc ?[ab]\d|video card"),
    ("motherboards", r"\bmother|motherboard|placa madre|mainboard"),
    ("procesadores", r"procesador|ryzen|core i[3579]\b|core ultra|athlon|pentium|celeron|xeon|\bcpu\b"),
    ("memorias-ram", r"memoria ram|\bddr[2345]\b|sodimm|\bdimm\b|memorias?\b(?!.*(sd|flash))"),
    ("almacenamiento", r"\bssd\b|nvme|m\.2|\bhdd\b|disco"),
    ("perifericos", r"teclado|mouse|auricular|headset|joystick|gamepad|webcam|parlante|micr[oó]fono|\bpad\b|silla|volante"),
    ("redes", r"router|placa de red|wifi|wi-fi|access point|\bswitch\b|repetidor"),
    # act. 47: títulos sin la palabra «fuente» ni «memoria» (Quantum: «Gigabyte | P650B 650W 80 Plus Bronze»,
    # «Kingston 4GB 2666Mhz KVR»). Van al final: solo si ninguna regla anterior coincidió.
    ("fuentes", r"\b\d{3,4} ?w\b.{0,40}\b80 ?(\+|plus)|\b80 ?(\+|plus).{0,40}\b\d{3,4} ?w\b"),
    ("memorias-ram", r"\b\d{1,3} ?gb\b.{0,12}\b\d{4} ?mhz\b"),
]

# Subcategorías de Compragamer -> categoría propia (ver scrapers/compragamer.py)
CG_SUBCATS = {
    "procesadores": "procesadores", "mothers": "motherboards", "placas de video": "placas-de-video",
    "memorias notebook": "memorias-ram", "memorias": "memorias-ram", "discos": "almacenamiento",
    "tarjetas de memorias": "almacenamiento", "fuentes": "fuentes", "gabinetes": "gabinetes",
    "monitores": "monitores", "coolers": "refrigeracion", "pasta": "refrigeracion", "notebooks": "notebooks",
    "armados": "pcs-armadas", "pc de escritorio": "pcs-armadas", "kits de actualiz": "pcs-armadas",
    "mouses": "perifericos", "teclados": "perifericos", "auriculares": "perifericos", "joysticks": "perifericos",
    "webcam": "perifericos", "parlantes": "perifericos", "sillas": "perifericos", "micr": "perifericos",
    "routers": "redes", "placas de red": "redes", "cables": "accesorios",
}


def is_service(name):
    """Servicios que no son productos comparables (p. ej. el 'ARMADO DE PC' de Compragamer)."""
    n = (name or "").lower().strip()
    return bool(re.match(r"^(armado|servic(io|e)|instalaci[oó]n|mano de obra)\b", n)
                or re.search(r"armado (de|express|item|ítem)|armado item|\bitem \d{3,4}\b.*armado", n)
                or re.search(r"actualizaci[oó]n de bios|extensi[oó]n de garant[ií]a|^garant[ií]a\b", n)
                or re.match(r"^asesoramiento\b", n))


_NON_HW = re.compile(r"\brobot\b|transformers|\bfunda\b|\bcelular\b|\btoner\b|cartucho|\btinta\b|\bjuguete|"
                     r"smart ?tv|televisor|\bsoporte (de )?tv\b|soporte tv|\bheladera|\bpeluche|\bperfume", re.I)


# Correcciones de categoría que valen para TODAS las tiendas (la categoría de la tienda a veces es demasiado amplia:
# mini PCs y consolas dentro de "procesadores", accesorios dentro de "placas de video", etc.). Primera regla que coincide.
_FIX = [
    # act. 54 (juez 3): lo que empieza por su tipo no lo cambia una palabra suelta del título
    (re.compile(r"^(?!.*\bimpresora\b).*(?:\bbicicletas?\b|\brodado \d{2}\b.*\bfreno|\bt[oó]ner\b|\bcartucho\b.*\b(brother|hp|epson|canon|samsung|pag|negro|cian|magenta|amarillo)\b|\bwaste toner\b|\blexmark\b|\(vencid[oa]\))", re.I), None),
    (re.compile(r"^(placa de video|video (radeon|geforce|nvidia|amd)|vga|tarjeta de video)\b", re.I), "placas-de-video"),   # «Dual Fan» no la vuelve refrigeración
    (re.compile(r"^(?=.*\|)(?=.*\b(ryzen|core i[3579]|core ultra)\b)(?=.*\b(rtx|gtx|rx ?\d{4}|radeon)\b)", re.I), "pcs-armadas"),   # «Ryzen 7 9800X3D | B850 | … | RTX 5070 Ti»
    (re.compile(r"^fuente\b(?!.*\bcargador\b).*\b([3-9]\d{2}|1\d{3}|2000) ?w\b", re.I), "fuentes"),   # «… Cable USA»: es una fuente de PC
    (re.compile(r"^(cctv|dvr|nvr)\b|^(?!(disco|ssd|cable|hd|hdd)\b).*\bproyector\b", re.I), "otros"),
    (re.compile(r"^bater[ií]a\b.*\b(p/|para)\b", re.I), "accesorios"),
    (re.compile(r"^(multi)?procesadora\b|\bprocesadora (manual|de alimentos)\b|licuadora|batidora|\bpicadora\b", re.I), None),      # electrodomésticos: fuera
    # actualización 30: notebooks, PC y placas madre publicadas dentro de «procesadores» o «placas de video»
    (re.compile(r"^(?!(funda|mochila|bolso|malet[ií]n|cargador|soporte|base|teclado|mouse|bater[ií]a|pantalla|cable|adaptador|protector|sticker|skin|cover|monitor|auricular)\b)"
                r"(?:(nb|notebook|laptop)\b|not (hp|ln|ac|as|dl|ms|lenovo|acer|asus|dell)\b|.*\b(vivobook|zenbook|macbook|thinkpad|ideapad|zbook)\b)", re.I), "notebooks"),
    (re.compile(r"^(aio|all in one|workstation)\b|\bthinkcentre\b|^servidor\b|^hpe proliant\b.*\bservidor|\bproliant\b.*\bservidor rack", re.I), "pcs-armadas"),
    (re.compile(r"^(mb|mother(board)?)\b", re.I), "motherboards"),
    (re.compile(r"^consola\b|steam ?deck|legion go\b|rog ally|^(combo )?tablet\b|^celular\b", re.I), "otros"),
    (re.compile(r"^mini ?pc\b|^barebone\b|\bnuc\b.*\bmini\b|^(combo|kit)\b.*\b(ryzen|core ?i[3579]|intel ?i[3579]|core ultra|intel core|athlon|pentium)\b", re.I), "pcs-armadas"),
    # Combos/kits que mezclan varios productos (gabinete + fuente, placa de video + fuente…): no son ni fuente ni gabinete
    (re.compile(r"^(combo|kit)\b.*\b(gabinete|placa de video|rtx|radeon|rx ?\d{4}|5060|teclado|mouse)\b.*\bfuente\b|"
                r"^(combo|kit)\b.*\bfuente\b.*\b(gabinete|placa de video|teclado|mouse)\b|^kit (gabinete|asus)\b|^combo (gabinete|placa)\b", re.I), "otros"),
    (re.compile(r"^(gabinete|gab)\b", re.I), "gabinetes"),
    # actualización 46: «Board Asus Prime A520M-K…» es una placa madre (una tienda la publicó como memoria RAM)
    (re.compile(r"^(board|mainboard)\b", re.I), "motherboards"),
    # actualización 45: casos claros que quedaban en «otros»
    (re.compile(r"^(c[aá]mara web|web ?cam)\b", re.I), "perifericos"),
    (re.compile(r"^(vga|video|placa de video)\b.*\b(quadro|rtx a\d{3,4}|rtx pro \d{4})\b", re.I), "placas-de-video"),
    # act. 51 (jueces): lo que no es de PC y caía en «monitores», «fuentes» o «memorias» por una palabra del título
    (re.compile(r"^(c[aá]mara|camara)\b.*\b(web ?cam|videoconferencia|streaming|stream)\b|^c[aá]mara\b.*\b(logitech|razer|elgato)\b", re.I), "perifericos"),
    (re.compile(r"^(c[aá]mara|camara)\b|\bpara alarma\b|^(detector|sensor|contacto magn\w*)\b.*\balarma\b", re.I), "otros"),   # seguridad: no son monitores
    (re.compile(r"contadora (y clasificadora )?de billetes|\btramontina\b|^pantalla inteligente\b|\becho show\b|"
                r"^(televisor|smart ?tv)\b|^protector de pantalla\b.*\b(nintendo|switch|celular|iphone|samsung galaxy)\b|"
                r"\bprotector de pantalla\b.*\bpara nintendo\b", re.I), None),
    (re.compile(r"^(video ?proyector|proyector)\b|^pantalla\b.*\bproyector\b", re.I), "otros"),
    (re.compile(r"^(simulador|volante)\b|^accesorio simulador\b", re.I), "perifericos"),
    (re.compile(r"^(ups|estabilizador)\b|\bups\b.*\b\d{3,4} ?va\b", re.I), "otros"),
    (re.compile(r"^(router|unifi|grandstream|access point)\b|^switch\b(?!.*\b(kit|kailh|gateron|cherry|outemu|ducky|teclado|mec[aá]nic\w*|joy-?con|nintendo)\b)|\bmikrotik\b.*\b(router|switch|ccr|crs|rb\d)", re.I), "redes"),
    (re.compile(r"^fuente\b.*\b(cargador|\d{1,2}(\.\d)? ?v \d+(\.\d+)? ?a)\b|^fuente \d{1,2}v\b", re.I), "accesorios"),
    (re.compile(r"^lector de (memoria|tarjetas?)\b", re.I), "accesorios"),
    (re.compile(r"^tarjeta madre\b", re.I), "motherboards"),
    (re.compile(r"^water ?cool\w*\b", re.I), "refrigeracion"),
    (re.compile(r"^usb \d{1,4} ?gb?\b", re.I), "almacenamiento"),
    (re.compile(r"^(conectores|kit herramientas|vertical graphics|hub\b|trafo\b|cargador\b|spliter|splitter|google chromecast|kit hpe)|"
                r"para olt\b|\bsin fuente\b", re.I), "accesorios"),
    # Producto que EMPIEZA con su tipo: manda sobre la categoría de la tienda y sobre palabras sueltas del título
    # («Procesador … (Sin Cooler)» es un procesador, no refrigeración; «Memoria … C/ Disipador» es una memoria).
    # «CPU Cooler …» y «Cooler CPU …» son coolers; los repuestos de servidor (disipador para el segundo CPU) van a «otros»
    (re.compile(r"^(cpu|procesador)\s+(cooler|disipador|fan)\b", re.I), "refrigeracion"),
    (re.compile(r"\b(heat ?sink|disipador|cooler|fan)\b.*\b(segundo cpu|r\d{3}\b|poweredge|proliant)|^dell (standar|cooler|heat ?sink)", re.I), "otros"),
    (re.compile(r"^((micro\s?)?procesador(es)?|microprocesador(es)?|proces\.|cpu\b)|^micro\s+(amd|intel|ryzen|core|athlon|pentium|celeron)\b", re.I), "procesadores"),
    (re.compile(r"^memorias?\s+(micro ?)?(sd|flash)", re.I), "almacenamiento"),
    (re.compile(r"^memorias?\b.*\b(ddr[2345]|ram)\b|^ram\b", re.I), "memorias-ram"),
    (re.compile(r"^(disco|ssd|hdd?|unidad (de estado )?s[oó]lid[ao]|pen ?drive|micro ?sd\w*)\b", re.I), "almacenamiento"),
    (re.compile(r"^(silla|mousepad|pad mouse|alfombrilla|alfombra)\b", re.I), "perifericos"),
    (re.compile(r"^(controlador(a)?(?! de juegos)|hub|m[oó]dulo|sistema)\b.*\b(led|argb|rgb|icue|lcd|fan)\b|^argb\b.*controller|led controller", re.I), "accesorios"),
    (re.compile(r"^soporte\b.*\b(celular|joystick|auricular|tarjeta gr[aá]fica|placa de video|gpu|vga)\b", re.I), "accesorios"),
    (re.compile(r"^(heladera|conservadora|sobres?|lampara|l[aá]mpara|fee\b|cargo\b|servicio)\b|dropshipping", re.I), None),
    (re.compile(r"^(fan|ventilador|cooler (para )?gabinete|cooler (cpu|gamemax)|watercool\w*|water ?cooler|disipador|pasta)\b", re.I), "refrigeracion"),
    (re.compile(r"^proyector\b", re.I), "otros"),
    (re.compile(r"^(joystick|gamepad)\b", re.I), "perifericos"),
    (re.compile(r"^(mochila|bolso|maletín|funda)\b|^base (refrigerante |para notebook|notebook)", re.I), "perifericos"),
    (re.compile(r"^soporte (para )?(gpu|placa|vga)|^kit de herramientas|^(kit|pack) (de )?(accesorios|cables)|^cables? sata|^carcasa\b|^lector de tarjetas|^cable\b", re.I), "accesorios"),
]


# Periféricos que se comparan con su propia ficha (mouse, teclado, auriculares). Los combos y accesorios quedan en "perifericos".
_PERI = [
    (re.compile(r"\b(mouse|rat[oó]n)\b(?!\s?-?pad)", re.I), "mouses"),
    (re.compile(r"\bteclado\b", re.I), "teclados"),
    (re.compile(r"\b(auricular(es)?|headset|headphones?|earbuds|in-?ear|vincha)\b", re.I), "auriculares"),
]
_NOT_SINGLE = re.compile(r"\bcombo\b|\bkit\b|\bpack\b|\+|\by\s+(mouse|teclado|auricular)|soporte|funda|repuesto|cable\b|almohadillas?|"
                         r"pad\b|mouse ?pad|alfombrilla|keycaps?|switch(es)? para|bungee|limpiador|teclado num[eé]rico", re.I)


# act. 50 (jueces): accesorios publicados como notebook, monitor o procesador (bases cooler, soportes, maletines, brazos
# para monitor, pasta térmica, contact frame). Solo se corrigen dentro de esas categorías.
_ACC_IN = re.compile(r"^(base|stand|soporte|porta|bolso|malet[ií]n|mochila|funda|sleeve|brazo|protector de tensi[oó]n)\b"
                     r"(?!.*\b(ryzen|core ?i[3579]|intel ?i[3579]|celeron)\b)|^(grasa|pasta)( t[eé]rmica| siliconada)?\b|"
                     r"^contact ?frame\b|^(thermal|termal) (paste|grizzly)", re.I)


def fix_category(name, category):
    """Devuelve la categoría corregida, o None si el producto no es hardware de PC (se descarta)."""
    n = (name or "").strip()
    if category in ("notebooks", "monitores", "procesadores") and _ACC_IN.search(n):
        return "accesorios"
    lead = re.match(r"^(mouse|teclado|auricular(es)?|headset)\b", n, re.I)
    for rx, cat in _FIX:
        if rx.search(n):
            return cat
    if (category == "perifericos" or lead) and not _NOT_SINGLE.search(n):
        hits = [cat for rx, cat in _PERI if rx.search(n)]
        if len(hits) == 1:          # un solo tipo de periférico en el título: se compara con su ficha propia
            return hits[0]
    return category


def is_non_hardware(name, category):
    """Productos de la categoría 'otros' que no son hardware de PC (robots, fundas, toners, televisores…)."""
    return category == "otros" and bool(_NON_HW.search(name or ""))


def canon_category(*texts):
    blob = " ".join(t for t in texts if t).lower()
    for slug, pat in CATEGORIES:
        if re.search(pat, blob):
            return slug
    return "otros"


# act. 57: algunas tiendas ponen en «src» un cartel común a todo el sitio (Compufan dejó «cyberdays.png» en los 656
# productos del listado) y la foto real en un atributo de carga diferida («data-src»…), o en una segunda <img>.
_IMG_ATTRS = ("data-src", "data-original", "data-lazy-src", "data-lazy", "data-zoom-image", "src", "srcset", "data-srcset")
_PROMO_IMG = re.compile(r"cyberdays|hotsale|black.?friday|navidad|banner|no[-_]?image|no[-_]?photo|no[-_]?disponible|"
                        r"sin[-_]?(foto|imagen)|placeholder|blank\.|loading|spinner|App_PictureFiles|^data:", re.I)


def img_url(*imgs):
    """Primera dirección de foto de producto entre las <img> dadas (en orden), salteando carteles y marcadores."""
    for img in imgs:
        if img is None:
            continue
        for attr in _IMG_ATTRS:
            val = (img.get(attr) or "").strip()
            if attr.endswith("srcset") and val:
                val = val.split(",")[0].split()[0]
            if val and not _PROMO_IMG.search(val):
                return "https://" + val[len("http://"):] if val.startswith("http://") else val
    return None


def product(store, name, url, price_cash=None, price_list=None, stock=None,
            sku=None, pn=None, image=None, category=None, cuotas=None, rating=None, prev_cash=None):
    return {
        "store": store, "name": " ".join((name or "").split()), "url": url,
        "price_cash": price_cash, "price_list": price_list, "stock": stock,
        "sku": sku, "pn": pn, "image": image,
        "category": category or canon_category(name),
        "cuotas": cuotas, "rating": rating, "prev_cash": prev_cash,
    }
