import json, sys
sys.path.insert(0, ".")
from scrapers.common import parse_ars, canon_category, fix_category
from scrapers import mexx, maximus, gezatek, fullh4rd, logg, compragamer
import build_data as bd

def test_ars():
    assert parse_ars("$49.899") == 49899
    assert parse_ars("$270.920,08") == 270920.08
    assert parse_ars("") is None

MEXX = '''<div class="productos"><h4 class="card-title"><a href="/producto/x">Micro AMD Ryzen 5 5500 AM4</a></h4>
<div class="card-description"><span>Art: 100-100000457BOX</span><span>AMD</span></div>
<span class="enstocklistado">EN STOCK</span><div class="price"><h4><b>$129.900</b></h4></div></div>'''
MAX = '''<article class="mxCardProduct" id="card-55"><a class="mxCardProduct__link" href="/Producto/x.aspx?ITEM=55/PN=100-100000457BOX/"></a>
<div class="mxCardProduct__title">Procesador AMD Ryzen 5 5500 Box</div><div class="mxCardProduct__price">$124.500</div>
<div class="mxCardProduct__oldPrice">$140.000</div><div class="mxCardProduct__installments">3 cuotas sin interés</div>
<span class="mxCardProduct__ratingScore">4,8</span><span class="mxCardProduct__ratingCount">(12)</span></article>'''
GEZA = '''<div class="prod-cat" data-id="7891" data-nombre="Micro AMD Ryzen 5 5500 - 6 Nucleos 12 Threads 4.2Ghz AM4" data-precio="119000">
<h4 class="card-title"><a href="/procesadores/procesadores-amd/micro-7891.html">x</a></h4><font class="et">En stock</font>
<h6 class="precio_mp">$131.000</h6><h4 class="pecio_final"><b>$119.000</b></h4></div>'''
FULL = '''<article class="results-card"><a class="results-card__title-link" href="/prod/123/ryzen-5-5500">Procesador AMD Ryzen 5 5500 AM4</a>
<div class="results-card__meta">Procesadores</div><div class="results-card__price-current">$118.920,08</div><div class="results-card__price-list">$130.000,00</div></article>'''
LOGG = '''<a class="product-card" href="/Products/9"><h5 class="card-title">Micro AMD Ryzen 5 5500 AM4</h5><h5 class="card-price">$127.000</h5>¡Quedan pocas!</a>'''
CG = [{"id_producto": 1, "nombre": "Procesador AMD Ryzen 5 5500 AM4 Box", "precioEspecial": 121000, "precioLista": 133000,
       "stock": 3, "codigo_principal": ["100-100000457BOX"], "id_subcategoria": 5}]

def test_parsers_and_matching():
    items = (mexx.parse(MEXX) + maximus.parse(MAX) + gezatek.parse(GEZA) + fullh4rd.parse(FULL)
             + logg.parse(LOGG) + compragamer.parse(CG, {5: "Procesadores"}))
    assert len(items) == 6 and all(i["price_cash"] for i in items)
    assert items[1]["rating"] == {"score": 4.8, "count": 12}
    assert items[2]["price_cash"] == 119000 and items[2]["price_list"] == 131000
    assert items[3]["price_cash"] == 118920.08
    assert all(i["category"] == "procesadores" for i in items), [i["category"] for i in items]
    groups = bd.build(items)
    # MEXX, Maximus y Compragamer comparten PN; Gezatek/Fullh4rd/Logg se cruzan por nombre (modelo 5500 + am4)
    print(json.dumps([(g["name"], [(o["store"], o["price_cash"]) for o in g["offers"]]) for g in groups], ensure_ascii=False))
    assert len(groups) <= 2


def test_history_and_changes():
    import datetime as dt
    today = "2026-10-22"
    items = (compragamer.parse([{"id_producto": 1, "nombre": "Procesador AMD Ryzen 5 5500 AM4 Box", "precioEspecial": 100000,
                                 "precioEspecialAnterior": 120000, "stock": 2, "vendible": 1,
                                 "codigo_principal": ["SKU: 100-100000457BOX"], "id_subcategoria": 27,
                                 "imagenes": [{"nombre": "1_x_abc"}]}], {27: "Procesadores AMD"}))
    assert items[0]["pn"] == "100-100000457BOX" and items[0]["image"].endswith("1_x_abc-mini.jpg")
    groups = bd.build(items)
    hist = {"_v": 2}
    bd.update_history(groups, hist, today)
    bd.annotate_changes(groups, hist, today)
    assert groups[0]["chg"]["pct"] == -16.7 and groups[0]["brand"] == "AMD"
    # sube mañana
    items[0]["price_cash"] = 110000
    g2 = bd.build(items); bd.update_history(g2, hist, "2026-10-23"); bd.annotate_changes(g2, hist, "2026-10-23")
    assert g2[0]["chg"]["pct"] == 10.0
    # categorías
    from scrapers.common import canon_category
    assert canon_category("Cable Premium Micro Hdmi A Hdmi") == "accesorios"
    assert canon_category("Memoria Micro SDHC Team 16GB") == "almacenamiento"
    assert canon_category("Fuente X-Micro 550W OEM") == "fuentes"
    assert canon_category("Micro AMD Ryzen 5 5500") == "procesadores"
    assert canon_category("ARMADO ITEM 6302 GTX 1050 Ti ATHLON 950 8GB") == "pcs-armadas"


def test_servicios():
    from scrapers.common import is_service
    for n in ["ARMADO DE PC FM2+ A8 A10", "ARMADO ITEM 6302 GTX 1050 Ti ATHLON 950 8GB", "Armado de PC item 5104",
              "ARMADO EXPRESS DE PC", "ARMADO DE BRIX/NOTEBOOK Y AFINES", "ARMADO DE PC ASUS"]:
        assert is_service(n), n
    for n in ["PC Armada Gamer Ryzen 5 5600 RTX 4060", "Procesador AMD Ryzen 5 5500", "Gabinete con fuente"]:
        assert not is_service(n), n


def test_hardware_json():
    import re, subprocess, sys
    import make_hardware as mh
    ids = [g[0] for g in mh.G] + [c[0] for c in mh.C] + [l[0] for l in mh.LEG] + [g[0] for g in mh.GX]
    assert len(ids) == len(set(ids))
    for g in mh.G:
        assert g[4] > 0 and g[5] >= g[4] and all(x > 0 for x in g[6]), g[0]   # la fuente nunca es menor al consumo
        re.compile(g[9]); re.compile(g[10] or "x")
    assert all(k in {c[0] for c in mh.C} for k in mh.EST)
    for k, (conf, note) in mh.EST.items():     # todo puntaje estimado dice cómo se calculó
        assert conf in ("alta", "media", "baja") and len(note) > 30, k
    for l in mh.LEG:                            # placas viejas: estimadas, con datos coherentes y sin pisar a otras
        assert l[4] > 0 and l[5] >= l[4] and 10 < l[6] < 100, l[0]
        re.compile(l[7]); re.compile(l[8] or "x")
    for c in mh.C:
        # sin puntaje de juegos solo si no hay medición (i3-12100F y los agregados por la auditoría, todos con ficha oficial)
        assert c[7] is not None or c[0] == "i3-12100f" or c[0] in mh.NEW_CPU, c[0]
        assert (c[6] is None or c[6] >= c[5]) and c[3] in ("AM4", "AM5", "LGA1700", "LGA1851", "LGA1200", "LGA1151"), c[0]
        re.compile(c[9])
        # el tipo de memoria debe ser coherente con el socket
        assert (c[3] in ("AM5", "LGA1851")) == (c[4] == "DDR5") or c[3] == "LGA1700", c[0]
        assert c[3] != "LGA1200" or c[4] == "DDR4", c[0]
    for g in mh.GX:                              # placas solo para comparar
        assert g[4] > 0 and (g[5] is None or g[5] >= g[4]) and g[0] in mh.VURL and g[0] in mh.GS, g[0]
        re.compile(g[9]); re.compile(g[10] or "x")
    for i in mh.NEW_CPU:                         # cada procesador agregado tiene ficha oficial y especificaciones
        assert i in mh.VURL and i in mh.CS and mh.VERIFIED.get(i), i


def test_categorias_pc_armadas():
    from scrapers.common import canon_category, is_service
    for n in ["PC Armada AMD Ryzen 5 5500 RTX 3050 16GB 512GB", "PC Powered by MSI Ultimate Intel Ultra 5 245KF B860 RTX 5060",
              "PC Gamer R7-7700X 32GB RAM SSD 1TB RX 9070 XT 16GB WIFI"]:
        assert canon_category(n) == "pcs-armadas", n   # antes caían en "placas de video"
    assert canon_category("Placa de Video MSI GeForce RTX 5070 Ti 16GB") == "placas-de-video"
    assert is_service("Service Instalación Cooler CPU en equipos armados")
    assert canon_category("MONITOR 19 PERFORMANCE PF185R VGA/HDMI") == "monitores"   # «HDMI» en el título no lo vuelve accesorio
    assert canon_category("Cable HDMI 2.1 2 metros") == "accesorios"


def test_hardware_especificaciones():
    import json, re
    from pathlib import Path
    hw = json.loads((Path("site/data/hardware.json")).read_text())
    # actualización 15: fichas oficiales nuevas; lo que la ficha no aclara NO figura como verificado
    gx = {g["id"]: g for g in hw["gpux"]}
    assert gx["gt-1030"]["spec"]["bw"] is None and "tgp" not in gx["gt-1030"]["ver"], "ficha de NVIDIA inconsistente: sin verificar"
    assert gx["arc-a380"]["spec"]["bw"] == 186 and "sp" not in gx["arc-a380"]["ver"]
    cp = {c["id"]: c for c in hw["cpus"]}
    assert cp["p-4560"]["socket"] == "LGA1151" and cp["c-4900"]["spec"]["threads"] == 2 and cp["pg-5400"]["s"] is None
    for g in hw["gpus"]:
        sp = g["spec"]
        assert sp["bw"] == round(sp["bus"] / 8 * sp["gbps"]), g["id"]
        assert set(g["ver"]) <= set(sp) | {"vram", "tgp", "psu"}, g["id"]
        re.compile(g["m"])
    for c in hw["cpus"]:
        sp = c["spec"]
        assert sp["threads"] >= sp["cores"] and sp["boost"] > 3, c["id"]
        assert set(c["ver"]) <= set(sp) | {"tdp", "maxp", "socket", "mem"}, c["id"]
        assert not re.search(c["m"], "placa de video rx 7600 8gb", re.I), c["id"]   # "RX 7600" no es el Ryzen 5 7600
    # lo verificado trae enlace oficial y fecha; lo antiguo sin ficha legible no se marca verificado
    from urllib.parse import urlparse
    for x in hw["gpus"] + hw["cpus"]:
        if x["ver"]:
            assert x["vurl"].startswith("https://") and urlparse(x["vurl"]).netloc.endswith(("nvidia.com", "amd.com", "intel.com")), x["id"]
            assert re.match(r"\d{4}-\d\d-\d\d$", x["vdate"]), x["id"]
        else:
            assert "vurl" not in x and "vdate" not in x, x["id"]
    assert all(c["ver"] for c in hw["cpus"]) and all({"cores", "threads", "boost", "l3", "tdp"} <= set(c["ver"]) for c in hw["cpus"])
    by = {g["id"]: g for g in hw["gpus"]}
    assert (by["rtx-3080"]["tgp"], by["rtx-4060ti"]["tgp"], by["rx-9060xt-8"]["tgp"]) == (320, 160, 150), "correcciones contra la ficha oficial"
    assert not any(by[i]["ver"] for i in by if by[i].get("se")), "las placas con rendimiento estimado no figuran como verificadas"
    assert {"tgp", "psu", "vram"} <= set(by["rtx-5070"]["ver"]) and by["rx-7900xtx"]["ver"].count("bus") == 0
    # Intel F no trae gráficos integrados
    for c in hw["cpus"]:
        if c["id"].endswith("f") and c["vendor"] == "Intel":
            assert c["spec"]["igpu"] is False, c["id"]


# ---------- fichas técnicas (actualización 4) ----------
import tempfile, datetime as _dt
from scrapers import specs as _sp

_CHARS = json.load(open("tests/fixtures/specs_cg.json"))
_NB = [
    {"store": "Compragamer", "category": "notebooks", "pid": 17501, "sku": "83DK006HAR", "pn": "83DK006HAR", "warranty_months": 12,
     "name": 'Notebook Lenovo Yoga 7 14" AMD Ryzen 5 8640HS 8GB DDR5 SSD 512GB', "url": "https://compragamer.com/producto/x_17501"},
    {"store": "Compragamer", "category": "notebooks", "pid": 20131, "sku": "ANV15-41-R6NM", "pn": "ANV15-41-R6NM", "warranty_months": 12,
     "name": 'Notebook Gamer Acer Nitro V 15 Ryzen 5 7535HS 8GB RTX 3050', "url": "https://compragamer.com/producto/y_20131"},
    {"store": "Compragamer", "category": "notebooks", "pid": 21080, "sku": "83GS00VXAR", "pn": "83GS00VXAR", "warranty_months": 6,
     "name": "Notebook Gamer Lenovo LOQ 15IAX9 i5 12450HX", "url": "https://compragamer.com/producto/z_21080"},
]


def test_specs_normalize_units_and_provenance():
    items = _sp.build_items(_CHARS, _NB, "2026-10-23")
    a = items["83dk006har"]
    assert a["f"]["peso"] == {"v": 1.61, "u": "kg"}
    assert a["f"]["pantalla"]["v"] == 14 and a["f"]["hz"]["u"] == "Hz"
    assert a["f"]["ram_ampliable"]["v"] is False and a["f"]["ram_instalada"]["v"] == 8
    assert a["f"]["garantia"] == {"v": 12, "u": "meses", "n": "Garantía informada por la tienda."}
    assert a["s"] == "Compragamer" and a["d"] == "2026-10-23" and a["sku"] == "83DK006HAR" and a["url"].endswith("_17501")
    assert "bateria_wh" in a["miss"], "la batería no la publica la fuente: tiene que figurar como sin datos, no inventarse"
    assert "bateria_wh" not in a["f"] and "autonomia_h" not in a["f"]


def test_specs_variants_and_contradictions():
    items = _sp.build_items(_CHARS, _NB, "2026-10-23")
    b = items["anv1541r6nm"]
    assert b["f"]["ram_ampliable"]["v"] is True and b["f"]["ram_instalada"]["v"] == 8
    assert b["f"]["cpu"]["l"] == "pend" and "7535HS" in b["f"]["cpu"]["n"]   # título y ficha se contradicen
    assert "l" not in items["83dk006har"]["f"]["cpu"]                          # sin contradicción: nivel por defecto
    c = items["83gs00vxar"]            # sin ficha en la tienda: solo queda la garantía
    assert c["sheet"] is False and "peso" in c["miss"] and "peso" not in c["f"]


def test_specs_attach_only_exact_sku():
    items = _sp.build_items(_CHARS, _NB, "2026-10-23")
    groups = [{"category": "notebooks", "offers": [], "_pns": ["83dk006har", "otro123abc"]},
              {"category": "notebooks", "offers": [], "_pns": ["anv1541r6nm", "83dk006har"]},   # ambiguo: dos fichas → no se adjunta
              {"category": "notebooks", "offers": [], "_pns": ["zzz999zzz"]},
              {"category": "gpu", "offers": [], "_pns": ["83dk006har"]}]
    assert _sp.attach(groups, items) == 1
    assert groups[0]["spec"] == "83dk006har" and "spec" not in groups[1] and "spec" not in groups[2] and "spec" not in groups[3]


def test_specs_cache_ttl_and_blocked_source():
    d = tempfile.mkdtemp()
    now = _dt.datetime(2026, 10, 23, 12, tzinfo=_dt.timezone.utc)
    calls = []
    def ok():
        calls.append(1); return _CHARS
    it, st = _sp.refresh(_NB, d, fetch=ok, now=now)
    assert st["ok"] and len(calls) == 1 and len(it) == 3
    it, st = _sp.refresh(_NB, d, fetch=ok, now=now + _dt.timedelta(hours=3))      # dentro del TTL: no consulta de nuevo
    assert st.get("cached") and len(calls) == 1
    def blocked():
        raise RuntimeError("HTTP 403")
    it, st = _sp.refresh(_NB, d, fetch=blocked, now=now + _dt.timedelta(hours=30))  # vencido y bloqueado: conserva y avisa
    assert st["ok"] is False and st["stale"] is True and len(it) == 3
    it, st = _sp.refresh(_NB, tempfile.mkdtemp(), fetch=blocked, now=now)         # sin caché: vacío, sin inventar
    assert it == {} and st["ok"] is False


# ---------- tiendas nuevas (actualización 4) ----------
from scrapers import goldentech as _gt, armytech as _at


def test_goldentech_parse():
    items = _gt.parse(json.load(open("tests/fixtures/goldentech.json")))
    assert len(items) == 2, "se descartan las variables y las que no están en pesos"
    a, b = items
    assert a["price_cash"] == 997269.24, "el precio viene en centavos: 99726924 → $997.269,24"
    assert a["category"] == "placas-de-video" and a["stock"] is True and a["store"] == "GoldenTech"
    assert a["sku"] is None and a["pn"] is None and a["store_sku"] == "EL_ASUPDV90YV0GB2X", "el SKU interno no se usa para cruzar"
    assert b["price_cash"] == 87713.35 and b["price_list"] == 95000 and b["stock"] is False and b["category"] == "perifericos"


def test_armytech_parse():
    items = _at.parse(open("tests/fixtures/armytech.html").read())
    assert len(items) == 2
    a = items[0]
    assert a["price_cash"] == 727524.82 and a["category"] == "placas-de-video" and a["store_id"] == "6467"
    assert a["stock"] is None, "el listado no informa stock: no se inventa"
    assert a["price_list"] is None, "no se deduce un precio de lista"
    assert a["cuotas"] == "6 cuotas sin interés de $ 144.292" and a["ean"] == "4719331356743" and a["brand"] == "Gigabyte"
    assert items[1]["price_cash"] == 30000 and items[1]["cuotas"] is None


def test_tiendas_nuevas_no_cruzan_por_sku_interno():
    gt = _gt.parse(json.load(open("tests/fixtures/goldentech.json")))
    at = _at.parse(open("tests/fixtures/armytech.html").read())
    cg = [{"store": "Compragamer", "name": "Placa de Video ASUS GeForce RTX 3060 O12G V2", "url": "https://x/1", "price_cash": 900000,
           "price_list": None, "stock": True, "sku": "90YV0GB2", "pn": "90YV0GB2", "image": None, "category": "placas-de-video", "cuotas": None, "rating": None}]
    groups = bd.build(gt + at + cg)
    names = sorted(g["name"] for g in groups)
    assert len(groups) == len({g["id"] for g in groups}), "ids únicos"
    stores = {o["store"] for g in groups for o in g["offers"]}
    assert {"GoldenTech", "Armytech", "Compragamer"} <= stores


def test_stores_json_reputacion_verificable():
    """Cada puntaje tiene fuente, ficha, fecha y URL; una sola plataforma por tienda; sin ficha verificable no hay puntaje."""
    import re
    d = json.load(open("site/data/stores.json"))["stores"]
    for name, s in d.items():
        for r in s["reputation"]:
            assert r["source"] and r["listing"] and r["url"].startswith("https://") and re.match(r"\d{4}-\d\d-\d\d$", r["date"]), name
            assert isinstance(r["count"], int) and r["count"] > 0 and 1 <= r["score"] <= 5, name
            if r["count"] < 100:   # muestra chica: se avisa en los datos y en la web
                assert any("Pocas opiniones" in n for n in s.get("notes", [])), name + ": falta aviso de muestra chica"
        assert len({r["source"] for r in s["reputation"]}) == len(s["reputation"]), "una puntuación por plataforma; nunca promediadas"
        if not s["reputation"]:
            assert any("ficha" in n.lower() or "reputación" in n.lower() for n in s.get("notes", [])), name + ": explicar por qué no hay puntaje"
    con = {n for n, s in d.items() if s["reputation"]}
    # actualización 42: se completaron 16 tiendas más (ficha de Google Maps con el mismo sitio web que la tienda)
    # 21/12/2026: se sumaron Hardloots, ShopGamer, WIZ TECH, XT-PC, Quantum Hardstore y MyM Computación (ficha con el mismo sitio web).
    # Gaming City sigue sin una ficha única; las tres «no disponible» no se leen, así que no se les carga puntaje.
    sin = {"Gaming City", "IgnaTech", "Portal Tech & Gaming", "Vertex Retail"}
    assert len(con) == 39 and sin == set(d) - con, "solo estas tiendas quedan sin puntaje verificado"
    assert "average" not in json.dumps(d).lower()

def test_logg_marcado_actual():
    from scrapers import logg
    html = '''<a class="product-card " href="/ProductDetail/Ryzen-7-7800X3D-WOF" onclick="callGtagFunction('False','59939','x')"><div class="card-labels"></div>
    <div class="card-img-container"><img src="https://logg.api.cygnus.market/static/a.webp" class="card-img-top" alt="Procesador AMD Ryzen 7 7800X3D 5GHz 96MB Gráficos Radeon Zen4 AM5"></div>
    <div class="card-body"><p class="card-text">Procesador AMD Ryzen 7 7800X3D 5GHz 96MB Gráficos Radeon Zen4 AM5</p><h5 class="card-price"><span class=""> $ 729.999</span></h5></div></a>
    <a class="product-card" href="/ProductDetail/x"><div class="card-body"><p class="card-text">Sin precio</p></div></a>'''
    it = logg.parse(html, "procesadores")
    assert len(it) == 2 and it[0]["name"].startswith("Procesador AMD Ryzen 7 7800X3D") and it[0]["price_cash"] == 729999
    assert it[0]["url"] == "https://logg.com.ar/ProductDetail/Ryzen-7-7800X3D-WOF" and it[0]["category"] == "procesadores" and it[0]["stock"] is None
    assert it[1]["price_cash"] is None   # sin precio: build_data lo descarta, no se inventa


def test_procesador_con_graficos_radeon_no_es_placa():
    assert canon_category("Procesador AMD Ryzen 7 7800X3D 5GHz 96MB Gráficos Radeon Zen4 AM5") == "procesadores"
    assert canon_category("Micro AMD Ryzen 5 5500 AM4") == "procesadores"
    assert canon_category("Placa de Video Radeon RX 7600 8GB") == "placas-de-video"


def test_logg_paginacion():
    from scrapers import logg
    p1 = '''<form method="post"><input type="hidden" name="HeaderCategory.Name" value="Gabinetes"><input name="FilterText" value="">
    <select name="order"><option value="0">Ordenar</option><option value="1" selected>Precio</option></select><input type="hidden" name="__RequestVerificationToken" value="TOK">
    <ul class="pagination"><li class="page-item active"><button formaction="/Products?pageNumber=1&amp;handler=GoToPage">1</button></li>
    <li class="page-item"><button class="page-link" formaction="/Products?pageNumber=2&amp;mode=Vertical&amp;handler=GoToPage">Siguiente</button></li></ul></form>'''
    p2 = '''<ul class="pagination"><li class="page-item active"><button>2</button></li><li class="page-item"><button class="page-link" formaction="/Products?pageNumber=2&amp;handler=GoToPage">Siguiente</button></li></ul>'''
    f = logg.form_fields(p1)
    assert f == {"HeaderCategory.Name": "Gabinetes", "FilterText": "", "order": "1", "__RequestVerificationToken": "TOK"}, f
    assert logg.next_page(p1) == "https://logg.com.ar/Products?pageNumber=2&mode=Vertical&handler=GoToPage"
    assert logg.next_page(p2) is None, "última página: el «Siguiente» apunta a sí misma"
    assert logg.next_page("<p>sin paginación</p>") is None


def test_precio_inusual():
    base = {"store": "X", "name": "Procesador AMD Ryzen 5 5500 AM4 Box", "url": "https://x/1", "price_cash": 100000, "price_list": None,
            "stock": True, "sku": "100-100000457BOX", "pn": "100-100000457BOX", "image": None, "category": "procesadores", "cuotas": None, "rating": None}
    hist = {"_v": 2}
    for day, price in [("2026-10-20", 100000), ("2026-10-21", 30000)]:
        it = dict(base, price_cash=price); g = bd.build([it]); bd.update_history(g, hist, day); bd.annotate_changes(g, hist, day)
    assert g[0]["offers"][0].get("anom") is True and g[0]["offers"][0]["chg"]["pct"] == -70.0
    it = dict(base, price_cash=32000); g = bd.build([it]); bd.update_history(g, hist, "2026-10-22"); bd.annotate_changes(g, hist, "2026-10-22")
    assert not g[0]["offers"][0].get("anom"), "un cambio normal no se marca"


def _it(store, name, cat, image=None, price=100000, pn=None, url=None):
    return {"store": store, "name": name, "url": url or f"https://{store}/{abs(hash(name + store)) % 99999}",
            "price_cash": price, "price_list": None, "stock": True, "sku": pn, "pn": pn, "image": image,
            "category": cat, "cuotas": None, "rating": None}


def test_imagenes():
    mini = "https://imagenes.compragamer.com/productos/compragamer_Imganen_general_1_X_abc-mini.jpg"
    assert bd.hq_image(mini).endswith("_abc.jpg") and "-mini" not in bd.hq_image(mini)
    assert bd.hq_image("https://otra.com/a-mini.jpg") == "https://otra.com/a-mini.jpg", "solo se toca Compragamer"
    ph = "https://www.armytech.com.ar/img/p/es-default-home_default.jpg"
    assert bd.good_image(ph) is None and bd.good_image("https://www.armytech.com.ar/123-home_default/x.jpg")
    # el placeholder de una tienda se descarta y se usa la foto de otra tienda que vende lo mismo
    a = _it("Armytech", "Fuente MSI MAG A650GN 650W 80 Plus Gold", "fuentes", ph, 90000, "A650GN-X1")
    b = _it("Logg", "Fuente MSI MAG A650GN 650W 80 Plus Gold", "fuentes", "https://logg.api.cygnus.market/p.jpg", 95000, "A650GN-X1")
    g = bd.build([a, b])
    assert len(g) == 1 and g[0]["image"] == "https://logg.api.cygnus.market/p.jpg"
    c = _it("Compragamer", "Memoria Team DDR5 16GB 6000 MHz Vulcan CL38", "memorias-ram", mini, 80000, "FLARD516G6000HC38J01")
    g = bd.build([c])
    assert g[0]["image"] == bd.hq_image(mini) and g[0]["image_fb"] == mini, "alta resolución + respaldo"
    # sin foto en ninguna tienda: se usa la cargada a mano del fabricante, con su fuente
    d = _it("Armytech", "Mother Asus Prime B760m-a D4 1700", "motherboards", ph, 150000)
    g = bd.build([d], {"mother-asus-prime-b760m-a-d4-1700": {"url": "https://dlcdnwebimgs.asus.com/x", "source": "Sitio del fabricante (asus.com)"}})
    assert g[0]["image"] == "https://dlcdnwebimgs.asus.com/x" and "asus.com" in g[0]["img_src"]
    g = bd.build([d]); assert g[0]["image"] is None
    import json as _j
    ex = _j.load(open("site/data/imagenes_extra.json"))["items"]
    assert ex and all(v["url"].startswith("https://") and v["page"] and v["source"] for v in ex.values())


def test_limpieza_catalogo():
    from scrapers import common as cm
    assert cm.is_service("Actualización de Bios")
    assert cm.is_non_hardware("Robot Robosen Transformers Optimus Prime", "otros")
    assert cm.is_non_hardware("Funda Celular Samsung Flip Wallet A3", "otros")
    assert cm.is_non_hardware("SMART TV HYUNDAI 32'' HD", "otros")
    assert not cm.is_non_hardware("UPS con Estabilizador Lyonn 800ap", "otros")
    assert not cm.is_non_hardware("Monitor Smart TV Samsung 27", "monitores"), "solo la categoría 'otros'"
    g = bd.build([_it("A", "Robot Robosen Transformers G1 Bumblebee", "otros"), _it("A", "Actualización de Bios", "otros"),
                  _it("A", "UPS Lyonn CTB 800ap 800v Display", "otros")])
    assert [x["name"] for x in g] == ["UPS Lyonn CTB 800ap 800v Display"]
    assert bd.clean_name("Extensor de Red TP-Link TL-WA850RE WIFI 300Mbps White 300Mbps Universal 300Mbps 300Mbps Universal") == \
        "Extensor de Red TP-Link TL-WA850RE WIFI 300Mbps White Universal"
    assert bd.clean_name("Mouse Pad Gamer Pad XL") == "Mouse Pad Gamer Pad XL", "palabras cortas no se tocan"


def test_cruce_entre_tiendas():
    # mismo nombre exacto con distinto URL: un solo producto
    g = bd.build([_it("A", "Teclado Mecanico Redragon Kumara K552 Rainbow", "perifericos", price=50000),
                  _it("B", "Teclado Mecanico Redragon Kumara K552 Rainbow", "perifericos", price=52000)])
    assert len(g) == 1 and len(g[0]["offers"]) == 2
    # cruce flexible: misma marca, modelo y variante aunque el título esté ordenado distinto
    g = bd.build([_it("Compragamer", 'Monitor Gamer ASUS VA27EHF-J 27" FHD IPS 100Hz', "monitores", price=200000),
                  _it("MEXX", 'Monitor Gamer 27" Asus Full Hd Ips 100Hz 1Ms Freesync VA27EHF-J', "monitores", price=190000)])
    assert len(g) == 1 and [o["store"] for o in g[0]["offers"]] == ["MEXX", "Compragamer"]
    # variantes distintas NO se mezclan (Ti / Super / color)
    g = bd.build([_it("A", "Placa de Video MSI GeForce RTX 5060 Ti 16GB Ventus", "placas-de-video", price=1000000),
                  _it("B", "Placa de Video MSI GeForce RTX 5060 16GB Ventus", "placas-de-video", price=900000)])
    assert len(g) == 2
    g = bd.build([_it("A", "Auriculares Redragon Ire PRO H848 Wireless 2.4Ghz Black 7.1", "perifericos", price=100000),
                  _it("B", "Auriculares Redragon Ire PRO H848 Wireless 2.4Ghz White 7.1", "perifericos", price=100000)])
    assert len(g) == 2
    # usado / outlet nunca se mezcla con el nuevo, aunque comparta número de parte
    g = bd.build([_it("A", "Monitor Gamer ASUS VA27EHF-J 27 FHD IPS 100Hz", "monitores", pn="90LM0560-B01170"),
                  _it("A", "Monitor Gamer ASUS VA27EHF-J 27 FHD IPS 100Hz - Usado en evento", "monitores", pn="90LM0560-B01170", price=150000)])
    assert len(g) == 2


def test_cruce_no_mezcla_productos_distintos():
    """Casos reales que el cruce anterior juntaba por error (se vieron en la web publicada)."""
    gpu = _it("Maximus", "Placa de Video MSI Nvidia GeForce RTX 5070 Ventus 2X 12GB OC GDDR7", "placas-de-video", price=1708380)
    psu = _it("Compragamer", "Fuente ASUS PRIME 750W 80 Plus Gold AP-750G Full Modular ATX 3.1 PCIe 5.1", "fuentes", price=166600)
    gpu2 = _it("Armytech", "Placa de Video GeForce RTX 5070 12GB ASUS ROG Strix OC 12GB GDDR7", "placas-de-video", price=1910247)
    assert len(bd.build([gpu, psu, gpu2])) == 3
    m1 = _it("Compragamer", "Mother Asrock A520M HDV AM4", "motherboards", price=81407)
    m2 = _it("Armytech", "Mother Asus Prime A520m-k Am4", "motherboards", price=82246)
    m3 = _it("MEXX", "Motherboard AM4 - Gigabyte A520M K V2", "motherboards", price=97999)
    m4 = _it("A", "Mother Asus Prime A520M-E Am4", "motherboards", price=70000)
    pc = _it("Maximus", "PC Armada AMD Ryzen 5 5600GT 16GB 512GB", "pcs-armadas", price=841590)
    assert len(bd.build([m1, m2, m3, m4, pc])) == 5, "chipset igual no es producto igual"
    # dos placas del mismo chip pero de línea distinta (Dual / TUF / Prime) no se cruzan
    a = _it("A", "Placa de Video ASUS Dual GeForce RTX 5060 Ti 16GB GDDR7 OC", "placas-de-video", price=1000000)
    b = _it("B", "Placa de Video ASUS TUF Gaming GeForce RTX 5060 Ti 16GB GDDR7 OC", "placas-de-video", price=1200000)
    assert len(bd.build([a, b])) == 2
    # el mismo procesador con títulos distintos sí se cruza; tray y box no
    c1 = _it("A", "Procesador AMD Ryzen 5 5500 3.6GHz Turbo 4.2 AM4", "procesadores", price=120000)
    c2 = _it("B", "Micro AMD Ryzen 5 5500 - 6 Nucleos 12 Threads 4.2Ghz AM4", "procesadores", price=125000)
    c3 = _it("C", "Procesador AMD Ryzen 5 5500 Tray AM4", "procesadores", price=100000)
    g = bd.build([c1, c2, c3]); assert sorted(len(x["offers"]) for x in g) == [1, 2]


def test_aviso_precios_muy_distintos():
    a = _it("A", "Teclado Mecanico Redragon Kumara K552 Rainbow", "perifericos", price=50000)
    b = _it("B", "Teclado Mecanico Redragon Kumara K552 Rainbow", "perifericos", price=500000)
    assert bd.build([a, b])[0].get("dif") is True
    b["price_cash"] = 55000
    assert not bd.build([a, b])[0].get("dif")


# ---------- tiendas nuevas (actualización 7) ----------
from scrapers import katech as _kt, venex as _vx, gamingcity as _gc, netgaming as _ng


def test_katech_parse():
    items = _kt.parse(json.load(open("tests/fixtures/katech.json")))
    assert len(items) == 2 and all(i["store"] == "Katech" for i in items)
    a, b = items
    assert a["price_cash"] == 368500 and a["stock"] is True and a["category"] == "perifericos" and a["pn"] is None and a["store_sku"] == "MIC037"
    assert b["price_cash"] == 120000 and b["price_list"] == 135000 and b["stock"] is False and b["category"] == "procesadores"


def test_tiendas_woocommerce_nuevas():
    """Seis tiendas WooCommerce (actualización 9): precios con y sin centavos, nombres con entidades HTML, categoría y registro."""
    from scrapers import woo, SCRAPERS
    F = json.load(open("tests/fixtures/woo_stores.json"))
    # act. 42: Hardloots pasó a leerse por su página «Tienda» (woohtml); su ejemplo de la API se conserva para el lector
    assert set(F) == set(woo.WOO_STORES) | {"Hardloots"} and all(n in SCRAPERS for n in F)
    got = {n: woo.parse(F[n], n)[0] for n in F}
    assert got["Hardloots"]["price_cash"] == 44102 and got["Hardloots"]["price_list"] == 67849, "minor_unit 0: ya vienen en pesos"
    assert got["SCP Hardstore"]["price_cash"] == 912668.31, "minor_unit 2: centavos"
    assert got["The Gamer Shop"]["price_cash"] == 856100 and got["The Gamer Shop"]["category"] == "pcs-armadas"
    assert got["Try"]["name"].endswith("512GB NVMe – Sin armar") and "&#" not in got["Try"]["name"]
    assert got["Click Gaming"]["category"] == "monitores" and got["Click Gaming"]["pn"] is None and got["Click Gaming"]["store_sku"] == "AIR_215742"
    assert all(g["store"] == n and g["stock"] is True and g["url"].startswith("https://") for n, g in got.items())
    stores = json.load(open("site/data/stores.json"))["stores"]
    cfg = json.load(open("site/data/config.json"))["stores"]
    for n in woo.WOO_STORES:
        assert n in stores and n in cfg, n


def test_tiendas_nuevas_actualizacion_15():
    """Tiendanube, plataforma «card-ecommerce», WooCommerce por HTML, WIZ TECH, XT-PC y Compufan: precios, stock y registro."""
    from scrapers import SCRAPERS, woo, woohtml, tiendanube, cardeco, wiztech, xtpc, compufan
    F = json.load(open("tests/fixtures/woo_stores.json"))
    mt = woo.parse(F["Max Tecno"], "Max Tecno")[0]
    assert mt["price_cash"] == 582804.75 and mt["category"] == "motherboards"
    lt = woo.parse(F["Liontech Gaming"], "Liontech Gaming")[0]
    assert lt["price_cash"] == 101999.99 and lt["price_list"] == 110159.98 and lt["category"] == "gabinetes"
    hf = woo.parse(F["HF Tecnología"], "HF Tecnología")[0]
    assert "&#" not in hf["name"] and fix_category(hf["name"], hf["category"]) == "otros", "una tablet no es almacenamiento"
    # WooCommerce por HTML (HardCore prohíbe la API en robots.txt)
    h = open("tests/fixtures/hardcore.html").read()
    hc = woohtml.parse(h, "HardCore")
    assert woohtml.last_page(h) == 25 and len(hc) == 2, "el «armá tu PC» configurable no tiene precio único"
    assert hc[0]["price_cash"] == 2355 and hc[0]["price_list"] is None and hc[0]["stock"] is True
    assert hc[1]["price_cash"] == 21195 and hc[1]["price_list"] == 25120 and fix_category(hc[1]["name"], hc[1]["category"]) == "mouses"
    # Tiendanube: precio con transferencia (centavos) o desde data-variants; sin descuento -> un solo precio
    tn = tiendanube.parse(open("tests/fixtures/tiendanube.html").read(), "37 Bytes")
    assert [round(i["price_cash"], 2) for i in tn] == [314998.9, 499999.1, 3082.85, 120000]
    assert [i["price_list"] for i in tn] == [384145, 609755, 4742.84, None]
    assert [i["stock"] for i in tn] == [True, True, True, False] and tn[0]["category"] == "almacenamiento"
    assert tn[1]["category"] == "memorias-ram" and tn[0]["url"].startswith("https://www.37bytes.com.ar/productos/")
    # card-ecommerce: «Precio especial» = contado; lista = el mayor entre «Precio lista» y el de tarjeta
    ce = cardeco.parse(open("tests/fixtures/cardeco.html").read(), "Noxie Store", "placas-de-video")
    assert [(i["price_cash"], i["price_list"], i["stock"]) for i in ce] == [(121547, 158011, True), (20404, 24076, True), (15999, None, False)]
    assert [i["category"] for i in ce] == ["placas-de-video", "fuentes", "almacenamiento"] and ce[0]["store_sku"] == "GT 710 2GD3 LP"
    # WIZ TECH: un solo precio -> lista (no se afirma contado); «consultar» y celulares fuera; «a pedido» sin stock confirmado
    wz = wiztech.parse(json.load(open("tests/fixtures/wiztech.json")))
    assert len(wz) == 2 and wz[0]["price_cash"] is None and wz[0]["price_list"] == 84000 and wz[0]["category"] == "auriculares"
    assert wz[1]["stock"] is None and wz[1]["category"] == "placas-de-video" and wz[1]["url"].startswith("https://wiztech.com.ar/catalogo/")
    # XT-PC: precio especial (débito/transferencia/efectivo) = contado; sin stock en el listado
    xt = xtpc.parse(open("tests/fixtures/xtpc.html").read(), "placas-de-video")
    assert xt[0]["price_cash"] == 93477.6 and xt[0]["price_list"] is None and xt[0]["stock"] is None   # act. 50: el 2.º precio del listado no es el de lista
    assert xt[0]["url"] == "https://www.xt-pc.com.ar/prod/31476/placa-de-video-radeon-r5-230-2gb-ddr3-low-profile-akr230d3s2gl1"
    # Compufan: act. 50: la ficha aclara que es el precio para efectivo y transferencia -> contado; imagen por https
    cf = compufan.parse(open("tests/fixtures/compufan.html").read(), "Con placa de video")
    assert cf[0]["price_cash"] == 888599 and cf[0]["price_list"] is None and cf[0]["category"] == "pcs-armadas" and cf[0]["image"].startswith("https://")
    assert compufan.page_url("https://www.compufanstore.com.ar/ARTICULOS/X/CAT_ID=63/SCAT_ID=3948/m=0/BUS=/compufanstore.aspx", 2) == \
        "https://www.compufanstore.com.ar/ARTICULOS/X;CAT_ID=63;SCAT_ID=3948;m=0;BUS=;A_PAGENUMBER=2;/compufanstore.aspx"
    # registro: cada tienda nueva tiene lector y ficha en stores.json. La entrada en config.json es opcional
    # (solo sirve para ocultarla o anotar sus cuotas): config.json es del dueño del sitio y no viaja en las actualizaciones.
    stores = json.load(open("site/data/stores.json"))["stores"]
    cfg = json.load(open("site/data/config.json"))["stores"]
    nuevas = list(woohtml.HTML_STORES) + list(tiendanube.TN_STORES) + list(cardeco.CE_STORES) + ["WIZ TECH", "XT-PC", "Compufan Store"]
    for n in nuevas + list(woo.WOO_STORES):
        assert n in SCRAPERS and n in stores, n
        assert isinstance(cfg.get(n, {}), dict), n
    assert stores["IgnaTech"]["integration"] == stores["Portal Tech & Gaming"]["integration"] == "no disponible"


def test_xtpc_corta_en_el_relleno():
    """Pasada la última página XT-PC muestra siempre los mismos productos de relleno: no se agregan."""
    from scrapers import xtpc
    fx = open("tests/fixtures/xtpc.html").read()
    pag = lambda n: fx.replace("31476", f"9{n}1").replace("12149", f"9{n}2")
    def fake(u):
        n = int(u.rsplit("/", 1)[1])
        if n == 999 or ("/3/" in u and n > 6):
            return pag(0)                                          # relleno
        return pag(n) * 6 if "/3/" in u else "<html></html>"       # 12 productos por página
    orig, xtpc.get = xtpc.get, fake
    try:
        got = xtpc.scrape()
    finally:
        xtpc.get = orig
    assert len(got) == 12 and not any("/prod/901/" in i["url"] for i in got), "6 páginas reales x 2 productos, sin el relleno"


def test_presupuesto_de_tiempo():
    """Las tiendas que no se leyeron por falta de tiempo van primero en la corrida siguiente."""
    import build_data, tempfile, pathlib
    with tempfile.TemporaryDirectory() as d:
        m = pathlib.Path(d) / "meta.json"
        m.write_text(json.dumps({"stores": {"C": {"ok": False, "skipped": True}, "A": {"ok": True}}}))
        assert build_data.store_order({"A": 1, "B": 2, "C": 3}, m) == ["C", "A", "B"]
        assert build_data.store_order({"A": 1, "B": 2}, pathlib.Path(d) / "no.json") == ["A", "B"]


def test_venex_parse():
    items = _vx.parse(open("tests/fixtures/venex.html").read(), "microprocesadores")
    assert len(items) == 2, "se descarta el que no tiene precio"
    a, b = items
    assert a["name"].endswith("Bulk (Simil 5600GT)"), "nombre completo desde el alt, no el título cortado con «...»"
    assert a["price_cash"] == 259990 and a["category"] == "procesadores" and a["stock"] is None and a["pn"] is None
    assert a["image"] == "https://www.venex.com.ar/products_images/thumb/1787161580_procesador_amd_ryzen_5_pro_5650g_612_44ghz_am4_bulk_2png"
    assert b["price_cash"] == 339999 and b["url"].startswith("https://www.venex.com.ar/componentes-de-pc/")


def test_gamingcity_parse():
    html = open("tests/fixtures/gamingcity.html").read()
    items = _gc.parse(html, "procesadores")
    assert len(items) == 2
    a, b = items
    assert a["price_cash"] == 87399 and a["price_list"] == 91999 and a["stock"] is True and a["category"] == "procesadores"
    assert a["cuotas"] == "12 cuotas de $ 10.733", "no se afirma que sea sin interés"
    assert a["url"] == "https://www.gamingcity.com.ar/micro-amd-procesador-amd-ryzen-3-3200g-radeon-bulk-8-4c-4t---det--18184"
    assert a["image"].endswith("imagen1_400x400.jpg")
    assert b["stock"] is False and b["price_list"] is None and b["category"] == "motherboards"
    assert _gc.next_page(html) == "https://www.gamingcity.com.ar/procesadores-componentes--prod--27--view--grilla-25"


def test_netgaming_parse():
    items = _ng.parse(open("tests/fixtures/netgaming.html").read(), "todas las memorias")
    assert len(items) == 2, "se descarta el producto sin precio"
    a, b = items
    assert a["price_cash"] == 2646 and a["price_list"] == 2940 and a["stock"] is True and a["store_sku"] == "33806" and a["pn"] is None
    assert b["price_cash"] == 90000 and b["stock"] is False and b["category"] == "memorias-ram"
    assert _ng.DELAY >= 5, "su robots.txt pide Crawl-delay: 5"


def test_tiendas_nuevas_se_cruzan_con_cuidado():
    cg = _it("Compragamer", "Procesador Intel Core i5 14400F 4.7GHz Turbo Socket 1700 Raptor Lake", "procesadores", price=350000)
    vx = _vx.parse(open("tests/fixtures/venex.html").read(), "microprocesadores")
    g = bd.build(vx + [cg])
    two = [x for x in g if len(x["offers"]) == 2]
    assert len(two) == 1 and {o["store"] for o in two[0]["offers"]} == {"Venex", "Compragamer"}


# ---------- avisos / resumen semanal ----------
def _load_resumen():
    import importlib.util
    spec = importlib.util.spec_from_file_location("enviar_resumen", "scripts/enviar_resumen.py")
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


def test_resumen_semanal():
    m = _load_resumen()
    def g(name, pct, **o):
        off = dict({"store": "Compragamer", "url": "https://c/x", "price_cash": 90000, "stock": True}, **o)
        return {"name": name, "offers": [off], "chg": {"prev": 100000, "pct": pct, "date": "2026-10-23"}}
    groups = [g("Baja chica", -3), g("Baja buena", -20), g("Baja enorme", -60, anom=True), g("Sin stock", -30, stock=False),
              g("Mas baja", -35), dict(g("Precios raros", -40), dif=True), {"name": "Sin cambio", "offers": [{"store": "A", "url": "u", "price_cash": 1}]}]
    rows = m.top_drops(groups)
    assert [r["name"] for r in rows] == ["Mas baja", "Baja buena"], "solo bajas confiables: sin saltos sospechosos, sin stock agotado, sin precios dudosos"
    subject, html, text = m.render(rows, "2026-10-24")
    assert "2 productos" in subject and "$90.000" in text and "35% menos" in text and "<script" not in html
    assert m.render([], "2026-10-24") is None
    # nombres con HTML se escapan
    h = m.render([dict(rows[0], name="<b>x</b>")], "2026-10-24")[1]
    assert "&lt;b&gt;" in h
    # Brevo: sin secretos no hace nada; con secretos crea BORRADOR y solo envía si se pide
    assert m.crear_campana("a", "<p>x</p>", "2026-10-24", env={}) is None
    calls = []
    fake = lambda path, payload, key, method="POST": (calls.append((path, payload)) or {"id": 7})
    env = {"BREVO_API_KEY": "k", "BREVO_LIST_ID": "3", "BREVO_SENDER_EMAIL": "a@b.com"}
    r = m.crear_campana("a", "<p>x</p>", "2026-10-24", env=env, call=fake)
    assert r == {"id": 7, "estado": "borrador"} and len(calls) == 1 and calls[0][1]["recipients"] == {"listIds": [3]}
    r = m.crear_campana("a", "<p>x</p>", "2026-10-24", env=dict(env, BREVO_ENVIAR_YA="1"), call=fake)
    assert r["estado"] == "enviada" and calls[-1][0] == "/emailCampaigns/7/sendNow"


def test_datos_danados_no_se_publican():
    """Un products.json con marcas de conflicto de Git dejó la web sin productos: ahora se detecta antes de publicar,
    y una corrida anterior dañada no rompe la actualización."""
    import tempfile, importlib.util
    from pathlib import Path
    spec = importlib.util.spec_from_file_location("check_data", "scripts/check_data.py")
    cd = importlib.util.module_from_spec(spec); spec.loader.exec_module(cd)
    with tempfile.TemporaryDirectory() as t:
        r = Path(t); (r / "site/data").mkdir(parents=True); (r / "raw").mkdir()
        good = json.dumps([{"id": str(i)} for i in range(80)])
        (r / "site/data/products.json").write_text(good)
        assert cd.check(r) == []
        (r / "site/data/products.json").write_text("<<<<<<< HEAD\n" + good + "\n=======\n" + good + "\n>>>>>>> abc")
        e = cd.check(r); assert len(e) == 1 and "conflicto" in e[0]
        (r / "site/data/products.json").write_text(good[:-5])
        assert "JSON inválido" in cd.check(r)[0]
        (r / "site/data/products.json").write_text("[]")
        assert "no se publica" in cd.check(r)[0]
        (r / "site/data/products.json").write_text(good); (r / "raw/X.json").write_text("<<<<<<< HEAD\n[1]")
        assert "raw/X.json" in cd.check(r)[0]
    import build_data
    with tempfile.TemporaryDirectory() as t:
        f = Path(t) / "Tienda.json"
        f.write_text("<<<<<<< HEAD\n[]"); assert build_data.read_raw(f) == []
        f.write_text('[{"a": 1}]'); assert build_data.read_raw(f) == [{"a": 1}]
        f.write_text('{"a": 1}'); assert build_data.read_raw(f) == []
    wf = Path(".github/workflows/actualizar.yml").read_text()
    assert "pull --rebase" not in wf
    assert "check_data.py" in wf and "site_publicar" in wf


def test_estructura_del_sitio():
    """Todas las páginas comparten encabezado/pie; «Productos» es el nombre único; no quedan nombres viejos."""
    import re
    from pathlib import Path
    site = Path(__file__).resolve().parent.parent / "site"
    paginas = ["index", "productos", "armado", "actualizar", "encontra", "comparar", "producto"]
    for n in paginas:
        h = (site / f"{n}.html").read_text(encoding="utf-8")
        assert 'css/layout.css' in h and 'js/layout.js' in h, n
        assert "🛒 Mi lista" not in h and "Comparador de precios</a>" not in h and "<header" not in h, n
        assert f'data-page="{"productos" if n == "producto" else n}"' in h, n
    lay = (site / "js" / "layout.js").read_text(encoding="utf-8")
    assert lay.count("Productos") >= 1 and "mi lista de compra" in lay and 'id="lcount"' in lay and "Volver arriba" in lay
    for h in ("productos.html", "armado.html", "actualizar.html", "encontra.html", "comparar.html"):
        assert h in lay
    p = (site / "productos.html").read_text(encoding="utf-8")
    assert "const PER=perPage()" in p and "repeat(3,minmax(0,1fr))" in p  # act. 41: 15/35/50 por página según la vista and "Mostrar más" not in p and "position:sticky" in p and "margin:auto" in p
    # el buscador del encabezado no puede llamarse "q": comparar.html tiene su propio buscador y los dos se pisaban
    assert 'id="qh"' in lay and 'id="q"' not in lay
    assert 'id="q"' in (site / "comparar.html").read_text(encoding="utf-8")
    # abrir un producto en otra pestaña: enlace real en cada tarjeta y botón en la ventana de detalle
    assert 'class="stretch"' in p and "Abrir en otra pestaña" in p and "DET.url" in p
    assert (site / "js" / "detail.js").exists() and "Dónde comprarlo" in (site / "js" / "producto.js").read_text(encoding="utf-8")


def test_correccion_de_categorias():
    """Mini PCs, consolas, electrodomésticos y accesorios que las tiendas ponen en categorías de componentes."""
    from scrapers.common import fix_category as f
    assert f("Mini Pc Acemagic Ryzen 5 3500U 8Gb Ssd 256Gb", "procesadores") == "pcs-armadas"
    assert f("Consola Lenovo Legion Go S Ryzen Z2 Go 16Gb", "procesadores") == "otros"
    assert f("Multiprocesadora Atma C/Vaso 9 En 1 650W 1,8L", "procesadores") is None
    assert f("Procesadora Manual Liliana Twistmix Roja", "procesadores") is None
    assert f("Procesador AMD Ryzen 5 5600", "procesadores") == "procesadores"
    assert f("Soporte GPU Gaming City Altura Regulable", "placas-de-video") == "accesorios"
    assert f("Combo Actualización AMD Ryzen 7 8700G 16GB", "procesadores") == "pcs-armadas"
    assert f("Combo Tablet Xiaomi Redmi Pad 2 11\" 8GB 256GB", "almacenamiento") == "otros"
    assert f("Notebook Lenovo IdeaPad", "notebooks") == "notebooks"
    import build_data
    g = build_data.build([
        {"store": "A", "name": "Multiprocesadora Atma 650W", "url": "u1", "price_cash": 100, "price_list": 110, "stock": True,
         "sku": None, "pn": None, "image": None, "category": "procesadores", "cuotas": None, "rating": None, "prev_cash": None},
        {"store": "A", "name": "Mini Pc CX Ryzen 5 3500U 8Gb", "url": "u2", "price_cash": 100, "price_list": 110, "stock": True,
         "sku": None, "pn": None, "image": None, "category": "procesadores", "cuotas": None, "rating": None, "prev_cash": None}])
    assert [x["category"] for x in g] == ["pcs-armadas"]


def test_fichas_perifericos():
    """Mouse, teclados y auriculares: categoría propia y ficha de la tienda normalizada (etiquetas con o sin tildes)."""
    from scrapers import specs
    from scrapers.common import fix_category as f
    assert f("Mouse Gamer Logitech G502 Hero", "perifericos") == "mouses"
    assert f("Mouse Pad Redragon Flick L", "perifericos") == "perifericos"
    assert f("Combo Teclado y Mouse Logitech MK120", "perifericos") == "perifericos"
    assert f("Teclado Mecanico Redragon Kumara K552", "perifericos") == "teclados"
    assert f("Auriculares HyperX Cloud II", "perifericos") == "auriculares"
    m, miss = specs.normalize({"caracteristicas": [
        {"etiqueta": "DPI Máximos", "valor": "25600"}, {"etiqueta": "Cantidad de botones", "valor": "11"},
        {"etiqueta": "Peso", "valor": "121", "unidades": "gr"}, {"etiqueta": "Tipo de sensor", "valor": "Óptico"},
        {"etiqueta": "Frecuencia de respuesta", "valor": "1000"}, {"etiqueta": "Agarre claw grip", "valor": "1"}]}, "Mouse G502", "mouses")
    assert m["dpi_max"]["v"] == 25600 and m["botones"]["v"] == 11 and m["peso_g"]["v"] == 121 and m["claw"]["v"] is True
    assert "vida_util_clicks" in miss, "lo que la tienda no publica queda como faltante, no se inventa"
    m, _ = specs.normalize({"caracteristicas": [{"etiqueta": "Peso", "valor": "900", "unidades": "gr"}]}, "Mouse X", "mouses")
    assert m["peso_g"]["l"] == "pend", "un mouse de 900 g es un error de la ficha: queda pendiente"
    k, _ = specs.normalize({"caracteristicas": [{"etiqueta": "Tipo de switch", "valor": "Outemu Red"},
        {"etiqueta": "Tipo de mecanismo", "valor": "Mecánico"}, {"etiqueta": "N-key rollover", "valor": "1"}]}, "Teclado", "teclados")
    assert k["switch"]["v"] == "Outemu Red" and k["mecanismo"]["v"] == "Mecánico" and k["nkro"]["v"] is True
    a, _ = specs.normalize({"caracteristicas": [{"etiqueta": "Impedancia", "valor": "32", "unidades": "Ω"},
        {"etiqueta": "Respuesta mínima", "valor": "20"}, {"etiqueta": "Respuesta máxima", "valor": "20000"},
        {"etiqueta": "Tamaño de los parlantes", "valor": "53"}]}, "Auriculares", "auriculares")
    assert a["impedancia"]["v"] == 32 and a["f_max"]["v"] == 20000 and a["driver_mm"]["v"] == 53
    # las fichas se ligan a periféricos de Compragamer por su categoría corregida
    items = specs.build_items([{"id_producto": 5, "caracteristicas": [{"etiqueta": "DPI máximos", "valor": "16000"}]}],
        [{"store": "Compragamer", "category": "perifericos", "name": "Mouse Logitech G305", "pid": 5, "sku": "910-005281", "url": "u"}], "2026-10-26")
    assert list(items.values())[0]["f"]["dpi_max"]["v"] == 16000


def test_fichas_placas_madre():
    """Ficha oficial de ASRock/MSI: solo con modelo exacto, Wi-Fi 'No' solo si la ficha se leyó completa, y con caché."""
    import tempfile
    from scrapers import mbspecs as mb
    rd = lambda f: open("tests/fixtures/" + f).read()
    a = mb.parse_asrock(rd("mb_asrock_wifi.html"), "B760M PG Riptide WiFi")
    assert (a["socket"], a["chipset"], a["ddr"], a["form"], a["wifi"]) == ("LGA1700", "B760", "DDR5", "Micro-ATX", True)
    b = mb.parse_asrock(rd("mb_asrock_nowifi.html"), "B450M-HDV R4.0")
    assert (b["socket"], b["ddr"], b["wifi"]) == ("AM4", "DDR4", False)
    assert mb.parse_asrock(rd("mb_asrock_nowifi.html"), "B450M-HDV") is None        # modelo parecido NO alcanza
    m = mb.parse_msi(rd("mb_msi.html"), "B550M-A PRO")
    assert (m["socket"], m["chipset"], m["ddr"], m["form"]) == ("AM4", "B550", "DDR4", "Micro-ATX")
    assert mb.parse_msi(rd("mb_msi.html"), "B550M-A") is None
    assert mb.model_candidates("Mother MSI MAG B650 TOMAHAWK WIFI AM5 DDR5", "MSI")[0] == "MAG B650 TOMAHAWK WIFI"
    calls = []
    def fake(u):
        calls.append(u)
        if "B450M-HDV%20R4.0" in u and "/AMD/" in u:
            return rd("mb_asrock_nowifi.html")
        raise RuntimeError("404")
    groups = [{"name": "Mother ASRock B450M-HDV R4.0 AM4", "category": "motherboards"},
              {"name": "Mother Gigabyte B450M DS3H", "category": "motherboards"}]
    with tempfile.TemporaryDirectory() as d:
        items, st = mb.refresh(groups, d, fetch=fake, today="2026-10-27")
        assert len(items) == 1 and groups[0]["spec"].startswith("mb:asrock:") and "spec" not in groups[1]
        it = next(iter(items.values()))
        assert it["f"]["wifi"]["v"] is False and "no lista Wi-Fi" in it["f"]["wifi"]["n"] and it["url"].startswith("https://www.asrock.com/")
        n = len(calls)
        mb.refresh([dict(g) for g in groups], d, fetch=fake, today="2026-10-28")
        assert len(calls) == n                                                          # segunda corrida: todo sale de la caché


def test_fichas_placas_madre_gigabyte_asus():
    from scrapers import mbspecs as mb
    import tempfile
    rd = lambda f: open("tests/fixtures/" + f).read()
    g = mb.parse_gigabyte(rd("mb_gigabyte_nowifi.html"), "B550M DS3H")
    assert (g["socket"], g["chipset"], g["ddr"], g["form"], g["wifi"]) == ("AM4", "B550", "DDR4", "Micro-ATX", False)
    w = mb.parse_gigabyte(rd("mb_gigabyte_wifi.html"), "B650 EAGLE AX")
    assert (w["socket"], w["ddr"], w["form"], w["wifi"]) == ("AM5", "DDR5", "ATX", True)
    assert mb.parse_gigabyte(rd("mb_gigabyte_wifi.html"), "B650 EAGLE") is None
    assert mb.gigabyte_rev_slug(rd("mb_gigabyte_base.html"), "B550M-DS3H") == "B550M-DS3H-rev-10-11-12-13"
    a = mb.parse_asus(rd("mb_asus.html"), "PRIME B550M-K")
    assert (a["socket"], a["chipset"], a["ddr"], a["form"], a["wifi"]) == ("AM4", "B550", "DDR4", "Micro-ATX", False)
    assert mb.parse_asus(rd("mb_asus.html"), "PRIME B550M") is None
    assert mb.parse_asus("<html><body><div id='app'></div></body></html>", "PRIME B550M-K") is None   # página sin armar: no inventa nada
    assert mb.asus_urls("TUF GAMING B550M-PLUS WIFI II").endswith("/tuf-gaming/tuf-gaming-b550m-plus-wifi-ii/techspec/")
    def fake(u):
        if u.endswith("/Motherboard/B550M-DS3H"):
            return rd("mb_gigabyte_base.html")
        if u.endswith("/sp"):
            return rd("mb_gigabyte_nowifi.html")
        raise RuntimeError("404")
    gr = [{"name": "Mother Gigabyte B550M DS3H AM4", "category": "motherboards"}]
    with tempfile.TemporaryDirectory() as d:
        items, st = mb.refresh(gr, d, fetch=fake, today="2026-10-27")
        it = next(iter(items.values()))
        assert it["url"].endswith("B550M-DS3H-rev-10-11-12-13/sp") and "Rev. 1.0/1.1/1.2/1.3" in it["sku"]


def test_categoria_por_tipo_al_inicio():
    """El tipo con el que EMPIEZA el título manda: un procesador «Sin Cooler» no es refrigeración, un gabinete no es fuente."""
    f = fix_category
    assert f("Procesador Amd Ryzen 7 9800X3D 5.2 Ghz - AM5 (Sin Cooler)", "refrigeracion") == "procesadores"
    assert f("Micro AMD Ryzen 5 5600 Sin Cooler", "refrigeracion") == "procesadores"
    assert f("Memoria RAM DDR4 HIKSEMI 8GB 3200MHz Armor C/ Disipador Black", "refrigeracion") == "memorias-ram"
    assert f("Disco SSD NVMe 1TB WD Black SN850X Sin Disipador", "refrigeracion") == "almacenamiento"
    assert f("Micro SDXC Lexar 633x 64GB", "almacenamiento") == "almacenamiento"
    assert f("Auricular Gamer Cooler Master CH351 Black", "refrigeracion") == "auriculares"
    assert f("SILLA GAMER COOLERMASTER CALIBER R2C BLACK", "refrigeracion") == "perifericos"
    assert f("Gabinete Corsair AIR 5400 LX LINK Mid-Tower TG Black", "fuentes") == "gabinetes"
    assert f("GAB MSI MAG FORGE M100A FAN RGB SIN FUENTE", "fuentes") == "gabinetes"
    assert f("Fan Gamemax 120 Rainbow Infinity C9 ARGB", "gabinetes") == "refrigeracion"
    assert f("Cooler Gabinete Sentey F70 120 Argb", "gabinetes") == "refrigeracion"
    assert f("Combo Placa De Video Rtx 3050 6gb + Fuente Certificada 600w", "fuentes") == "otros"
    assert f("Kit Gabinete Sentey TM10 Mesh Fuente 600W Teclado Mouse", "fuentes") == "otros"
    assert f("Conectores CORSAIR ICHUE LINK Juego de x5", "fuentes") == "accesorios"
    assert f("Proyector Epson PowerLite X49", "monitores") == "otros"
    # lo que sí es de la categoría no se toca
    assert f("Fuente ASUS TUF Gaming 750W 80 Plus Gold", "fuentes") == "fuentes"
    assert f("Gamemax Gx-1050 Pro - Fuente 1050W 80 Plus Platinum", "fuentes") == "fuentes"
    assert f("Cooler Master Hyper 212 Black Edition", "refrigeracion") == "refrigeracion"
    assert f("Water Cooler Corsair H100", "refrigeracion") == "refrigeracion"


def test_fichas_desde_descripcion_de_tienda():
    """Mouses/teclados/auriculares sin ficha: datos de la descripción de la tienda, marcados 'según la tienda', sin pisar nada."""
    from scrapers import descspecs as ds
    m196 = "Intro\nEspecificaciones Técnicas:\nConectividad: Bluetooth\nTecnología del sensor: Óptica\nNúmero de botones: 3\nPeso: 83 g"
    f = ds.parse_desc(m196, "mouses")
    assert f["botones"]["v"] == 3 and f["peso_g"] == {"v": 83, "u": "g"} and f["sensor"]["v"] == "Óptico"
    assert ds.parse_desc("DPI: 800/1600/3200 polling 1000 Hz", "mouses")["dpi_max"]["v"] == 3200      # los Hz no se confunden con DPI
    assert ds.parse_desc("Resolución 26K DPI", "mouses")["dpi_max"]["v"] == 26000
    assert ds.parse_desc("Peso: 0,1 kg", "mouses")["peso_g"]["v"] == 100
    assert ds.parse_desc("Driver 50 mm, impedancia 32 Ohm, 20Hz-20kHz, micrófono", "auriculares")["f_max"]["v"] == 20000
    assert ds.parse_desc("Nada técnico acá", "mouses") == {}
    assert "dpi_max" not in ds.parse_desc("DPI 100000", "mouses")                                       # fuera de rango no entra
    g = lambda i, spec=None: {"id": i, "name": "Mouse Logitech M196", "category": "mouses", "spec": spec,
                              "offers": [{"store": "Click Gaming", "url": "u1"}, {"store": "Try", "url": "u2"}]}
    items = [{"url": "u1", "desc": m196}, {"url": "u2", "desc": "Mouse con 3 botones y 83 gramos. Peso: 83 g"}]
    groups = [g("a"), g("b", "cg1"), {"id": "c", "name": "Fuente", "category": "fuentes", "offers": [{"url": "u1"}]}]
    out, st = ds.refresh(groups, items, today="2026-10-27")
    assert groups[0]["spec"] == "ds:a" and groups[1]["spec"] == "cg1" and "spec" not in groups[2]          # no pisa a Compragamer
    it = out["ds:a"]
    assert it["sheet"] is False and it["f"]["botones"]["l"] == "pend" and "no es del fabricante" in it["f"]["botones"]["n"]
    # contradicción entre tiendas: se descarta ese dato
    items2 = [{"url": "u1", "desc": "Peso: 83 g\n3 botones\nsensor óptico"}, {"url": "u2", "desc": "Peso: 99 g\n3 botones"}]
    out2, _ = ds.refresh([g("x")], items2, today="2026-10-27")
    assert "peso_g" not in out2["ds:x"]["f"] and out2["ds:x"]["f"]["botones"]["v"] == 3
    # con menos de 2 datos no se guarda ninguna ficha
    out3, _ = ds.refresh([g("y")], [{"url": "u1", "desc": "Peso: 83 g"}], today="2026-10-27")
    assert out3 == {}


def test_goldentech_guarda_descripcion_de_perifericos():
    from scrapers import goldentech
    it = {"name": "Mouse Bluetooth Logitech M196 Rosa", "permalink": "x", "type": "simple", "is_in_stock": True, "images": [],
          "prices": {"price": "20000", "regular_price": "20000", "currency_code": "ARS", "currency_minor_unit": 0},
          "categories": [{"name": "Inalambrico"}], "description": "<ul><li>Peso: 83 g</li><li>Número de botones: 3</li></ul>"}
    p = goldentech.parse([it], "Click Gaming")[0]
    assert "Peso: 83 g" in p["desc"] and "\n" in p["desc"]
    it2 = dict(it, name="Placa de video RTX 4060", categories=[{"name": "Placas"}])
    assert "desc" not in goldentech.parse([it2], "Click Gaming")[0]       # solo periféricos: no engorda los datos del resto


def test_icecat():
    """Open Icecat: categoría y capacidad deben coincidir; pago/no está se registran; caché; sin usuario no consulta nada."""
    import tempfile
    from scrapers import icecat as ic
    fx = json.load(open("tests/fixtures/icecat.json"))
    f, info = ic.parse(fx["27GP850-B"], "monitores")
    assert (f["inch"]["v"], f["hz"]["v"], f["panel"]["v"], f["freesync"]["v"], f["hdmi"]["v"]) == (27, 165, "IPS", "FreeSync Premium", 2)
    assert info["id"] == 89731591
    assert ic.parse(fx["AP-750G"], "monitores")[0] is None                                   # categoría distinta: no se usa
    r, _ = ic.parse(fx["KF432C16BB/8"], "memorias-ram")
    assert (r["gb"]["v"], r["ddr"]["v"], r["mhz"]["v"], r["cl"]["v"], r["mods"]["v"]) == (8, "DDR4", 3200, 16, 1)
    p, _ = ic.parse(fx["AP-750G"], "fuentes")
    assert (p["w"]["v"], p["cert"]["v"], p["modular"]["v"], p["atx"]["v"]) == (750, "80 PLUS Gold", "Totalmente modular", "ATX 3.0")
    h, _ = ic.parse(fx["ST1000DM010"], "almacenamiento")
    assert (h["gb"]["v"], h["rpm"]["v"]) == (1000, 7200)
    assert ic.consistent("Memoria Kingston 8GB DDR4", "memorias-ram", r) and not ic.consistent("Memoria Kingston 16GB DDR4", "memorias-ram", r)
    assert not ic.consistent("Monitor LG 32\" 27GP850-B", "monitores", f) and not ic.consistent("Fuente ASUS 850W AP-750G", "fuentes", p)
    assert ic.codes("MONITOR 27 ASUS VA27EHF-J BLACK IPS 100HZ HDMI") == ["VA27EHF-J", "VA27EHF"]
    assert "2x16GB" not in ic.codes("Memoria Team DDR4 32GB (2x16GB) 3200MHz T-Create")
    calls = []
    def fake(brand, code):
        calls.append(code)
        return {"27GP850-B": ("ok", fx["27GP850-B"]), "KF432C16BB/8": ("ok", fx["KF432C16BB/8"]), "G203-PAGO": ("pago", None)}.get(code, ("no", None))
    groups = [{"id": "a", "name": "Monitor Gamer LG UltraGear 27GP850-B 27\" QHD 165Hz", "category": "monitores", "offers": [1, 2]},
              {"id": "b", "name": "Memoria Kingston Fury Beast 16GB DDR4 KF432C16BB/8", "category": "memorias-ram", "offers": [1]},   # 16 ≠ 8: se rechaza
              {"id": "c", "name": "Monitor Samsung LS24C310 24\"", "category": "monitores", "offers": [1]},
              {"id": "d", "name": "Fuente Seasonic 650W", "category": "fuentes", "offers": [1], "spec": "cg1"}]
    with tempfile.TemporaryDirectory() as d:
        assert ic.refresh(groups, d, user="") == ({}, {"ok": True, "apagado": "falta el secreto ICECAT_USER"})
        items, st = ic.refresh(groups, d, fetch=fake, today="2026-10-27")
        assert groups[0]["spec"] == "ic:89731591" and "spec" not in groups[1] and "spec" not in groups[2] and groups[3]["spec"] == "cg1"
        it = items["ic:89731591"]
        assert it["s"] == "Icecat" and it["url"] is None and "Specs Icecat" in it["f"]["hz"]["n"] and "l" not in it["f"]["hz"]
        assert st["vinculadas"] == 1 and st["rechazadas"] == 1 and st["sin_ficha"] == 2
        n = len(calls)
        g2 = [dict(g, spec=None) if g["id"] != "d" else g for g in groups]
        items2, st2 = ic.refresh(g2, d, fetch=fake, today="2026-10-28")
        assert len(calls) == n and st2["consultas"] == 0 and g2[0]["spec"] == "ic:89731591"           # todo sale de la caché
    def stop(brand, code):
        raise ic._Stop("Icecat respondió 429")
    with tempfile.TemporaryDirectory() as d:
        items, st = ic.refresh([dict(groups[0], spec=None)], d, fetch=stop, today="2026-10-27")
        assert items == {} and st["ok"] is False and "429" in st["error"]


def test_limpieza_actualizacion_27():
    """Procesadores que las tiendas ponen en refrigeración («Micro Procesador … S/Cooler», «Proces. …»), coolers en
    procesadores («CPU Cooler …») y productos que no son hardware (sobres, lámparas, heladeras)."""
    from scrapers.common import fix_category as f
    assert f("Micro Procesador AMD Ryzen 5 8500G 5.0 GHz Turbo (OEM) S/Cooler – AM5", "refrigeracion") == "procesadores"
    assert f("Proces. AMD Ryzen 9 7900 AM5 CON VIDEO SIN COOLER", "refrigeracion") == "procesadores"
    assert f("CPU INTEL CORE I3-12100 ALDERLAKE S1700 TRAY (I)", "procesadores") == "procesadores"
    assert f("CPU Cooler MASTER Hyper 212 3DHP Black", "procesadores") == "refrigeracion"
    assert f("Controladora Gamemax Fan Led Rainbow", "refrigeracion") == "accesorios"
    assert f("Controlador de Juegos CORSAIR Novablade Pro", "otros") != "accesorios"
    assert f("Alfombra Gamer Coolermaster Fm510 Halo", "refrigeracion") == "perifericos"
    assert f("DELL Standar fan cuskit - R550 (2 FAN X CPU) X 2", "refrigeracion") == "otros"
    for junk in ("Sobres De Papel Para Cd S/Ventana", "Lampara Velador De Silicona Pera Usb", "HELADERA PORTÁTIL ECOFLOW GLACIER (7950)", "Fee- Derecho A Dropshipping"):
        assert f(junk, "otros") is None, junk
    assert f("Water Cooler CORSAIR NAUTILUS 240 RS ARGB", "refrigeracion") == "refrigeracion"


def test_resumen_portada():
    """home.json: la portada ya no descarga el catálogo entero (17 MB); solo cuentas, una foto por categoría y las bajas."""
    import build_data
    g = lambda i, name, cat, n=1, stock=True, img="https://x/a.jpg", chg=None: {"id": i, "name": name, "category": cat, "image": img,
        "offers": [{"store": f"T{k}", "price_cash": 100 + k, "stock": stock} for k in range(n)], **({"chg": chg} if chg else {})}
    P = [g("a", "Procesador AMD Ryzen 5 5600", "procesadores", 3), g("b", "Procesador Intel i5", "procesadores", 1),
         g("c", "Pasta térmica", "refrigeracion", 5), g("d", "Mouse Logitech", "mouses", 2, stock=False),
         g("e", "Monitor LG 24", "monitores", 2, chg={"prev": 200, "pct": -20.0})]
    # mejoras 27/12 · 2: la baja de «e» ahora necesita 2 tiendas y 14 días de historial para ir a la portada (antes
    # esta prueba daba por buena una baja de una sola tienda y sin historial, que era justamente el error)
    P[-1]["offers"][0]["k"] = "ke"
    h = build_data.home_summary(P, hist={"ke": [["2026-11-01", 200], ["2026-12-10", 160]]}, today="2026-12-11")
    assert h["products"] == 5 and h["stores"] == 5 and h["cats"]["procesadores"] == 2
    assert h["photo"]["procesadores"]["id"] == "a"                  # la más comparada
    assert "refrigeracion" not in h["photo"]                         # el título no empieza con el tipo de producto
    assert "mouses" not in h["photo"]                                # sin stock no se usa de foto
    assert h["dropped"] == 1 and h["drops"][0]["id"] == "e" and len(json.dumps(h)) < 5000


def test_mejoras_27_12_bajas_de_la_portada():
    """mejoras 27/12 · 2 (jueces 07, 09 y 10): la portada no muestra bajas de una sola tienda, con menos de 14 días de
    historial o cuyo precio de antes fue una sola lectura (caso real: Spectrix 8 GB de Acuario, 269.663 → 137.491)."""
    import build_data as bd
    def g(i, n_tiendas, k, pct=-20.0, prev=200, cat="memorias-ram"):
        return {"id": i, "name": f"Memoria {i}", "category": cat, "image": "x",
                "chg": {"prev": prev, "pct": pct, "date": "2026-12-24"},
                "offers": [{"k": k if t == 0 else f"{k}{t}", "store": f"T{t}", "price_cash": 160 + t * 10, "stock": True}
                           for t in range(n_tiendas)]}
    hoy = "2026-12-26"
    largo = [["2026-11-01", 200], ["2026-12-24", 160]]          # 55 días de historial, el «antes» duró 53 días
    hist = {"a": largo, "b": largo,
            "c": [["2026-12-18", 200], ["2026-12-24", 160]],      # como la Spectrix: 8 días de historial
            "d": [["2026-11-01", 170], ["2026-12-23", 200], ["2026-12-24", 160]],   # el «antes» duró 1 día
            "e": [["2026-11-01", 210], ["2026-12-10", 190], ["2026-12-24", 160]]}   # el «antes» es la mediana (no es un punto)
    P = [g("a", 3, "a"), g("b", 1, "b"), g("c", 4, "c"), g("d", 2, "d"), g("e", 2, "e", pct=-15.0, prev=200)]
    ok = {x["id"] for x in P if bd.home_drop_ok(x, hist, hoy)}
    assert ok == {"a", "e"}, ok
    h = bd.home_summary(P, hist=hist, today=hoy)
    assert [d["id"] for d in h["drops"]] == ["a", "e"], h["drops"]
    assert h["dropped"] == 5, "la cuenta de la pestaña «Bajaron» no cambia"
    # una segunda tienda sin stock no cuenta: sigue siendo una sola tienda que lo vende
    x = g("f", 2, "a"); x["offers"][1]["stock"] = False
    assert not bd.home_drop_ok(x, hist, hoy)
    # sin historial (llamada vieja) no va ninguna baja a la portada
    assert not bd.home_summary(P)["drops"]
    print("mejoras 27/12 · 2 (bajas de la portada): OK")


def test_mejoras_27_12_orden_y_mismo_chip():
    """mejoras 27/12 · 9 (jueces 09 y 10): «Más relevante» desempata por cantidad de tiendas (no por precio) y cada placa de
    video sabe qué fichas del mismo chip y la misma memoria salen más baratas (caso real: ASUS Dual RTX 3050 a $494.892 y
    Palit RTX 3050 6 GB a $400.000 en Logg)."""
    import build_data as bd
    o = lambda s, p, st=True, **k: dict({"store": s, "price_cash": p, "stock": st}, **k)
    g = lambda i, name, offs, cat="placas-de-video": {"id": i, "name": name, "category": cat, "image": "x", "offers": offs}
    # orden de la primera página de Productos (_inicio.json): mismo puntaje → más tiendas primero, después el más barato
    tiendas = lambda n, p: [o(f"T{k}", p + k) for k in range(n)]
    P = [g("gt710", "Placa GT 710 2GB", tiendas(4, 100)), g("rtx5060", "Placa RTX 5060 8GB", tiendas(9, 900)),
         g("rtx3050", "Placa RTX 3050 6GB", tiendas(6, 500)), g("gt1030", "Placa GT 1030 2GB", tiendas(4, 150))]
    assert [x["id"] for x in bd.inicio_file(P, {}, {})["g"]] == ["rtx5060", "rtx3050", "gt710", "gt1030"]
    # mismo chip más barato
    asus = g("asus", "Placa de video Asus Dual RTX 3050 6GB OC", [o("Acuario", 494892), o("MEXX", 544919)])
    palit = g("palit", "Placa de Video Palit GeForce RTX 3050 StormX 6GB", [o("Logg", 400000, None)])
    gz = g("gz", "Placa de Video Palit RTX 3050 STORMX 6GB", [o("Gezatek", 540000)])
    ocho = g("ocho", "Video Geforce Msi Ventus 2X RTX 3050 8GB OC", [o("Dino", 300000)])          # otra memoria
    sinst = g("sinst", "Video Geforce Gigabyte Windforce RTX 3050 6GB OC", [o("Dino", 383658, False)])   # sin stock
    outlet = g("outlet", "ASUS | RTX 3050 DUAL OC 6GB (OUTLET)", [o("Quantum", 380000)])          # outlet: no
    raro = g("raro", "Placa de Video MSI RTX 3050 Ventus 6G", [o("X", 834733)])                   # 400.000 es < 60 %
    pc = g("pc", "Asus Computer AI / Ryzen 9 / RTX 3050 6GB", [o("Y", 450000)])                   # un equipo, no una placa
    G = [asus, palit, gz, ocho, sinst, outlet, raro, pc]
    n = bd.mark_cheaper_chip(G)
    assert asus["chip"]["t"] == "GeForce RTX 3050 de 6 GB" and asus["chip"]["n"] == 1, asus.get("chip")
    assert asus["chip"]["o"] == [{"id": "palit", "name": palit["name"], "p": 400000, "s": "Logg", "c": False}]
    assert gz["chip"]["n"] == 2 and [x["id"] for x in gz["chip"]["o"]] == ["palit", "asus"] and gz["chip"]["o"][1]["c"]
    assert "chip" not in palit, "la más barata no tiene a quién recomendar"
    assert "chip" not in ocho and "chip" not in outlet and "chip" not in pc and bd._chip_key(pc) is None
    assert raro["chip"]["o"][0]["id"] == "gz", "una más de 40 % más barata (posible error) no se recomienda: " + str(raro["chip"])
    assert n == 3, n
    bd.mark_cheaper_chip(G)   # se puede volver a correr: no acumula
    assert asus["chip"]["n"] == 1
    parts = bd.category_files(G)
    assert all("chip" not in x for x in parts["placas-de-video"]["g"]) and "chip" in asus, "el listado no baja el aviso; la ficha sí"
    assert "chip" in bd.product_shards(G, {})[bd.shard_of("asus")]["g"]["asus"]
    # modelos repetidos: la memoria y el «OC» también salen del código de fabricante de ASUS (2GD5, O8G, O12G)
    k = bd.gpu_key
    assert k("Placa de Video ASUS GT710-SL 2GD5 BRK EVO") == k("Placa de Video ASUS GT 710 SL BRK EVO 2GB") is not None
    assert k("Placa de Video ASUS AMD Radeon DUAL RX9050 O8G") == k("Placa de Video ASUS Dual RX 9050 OC 8GB") is not None
    assert k("Placa de Video ASUS AMD Radeon DUAL RX9050 O8G") != k("Placa de Video ASUS Dual RX 9050 8GB"), "O8G es OC"
    assert k("Placa de Video ASUS DUAL RTX 3050 O6G") != k("Placa de Video ASUS Dual RTX 3050 OC 8GB"), "otra memoria"
    assert k("Placa de Video MSI GT 710 2GD3 LP DDR3") == k("VGA MSI GeForce GT 710 2G LP DDR3") is not None
    assert k("PLACA DE VIDEO ASUS DUAL RTX 3050 O6GB") == k("Placa de Video ASUS NVIDIA GeForce DUAL RTX 3050 O6G") == k("Placa de Video ASUS DUAL GeForce RTX 3050 6GB GDDR6 OC") is not None
    items = [{"name": n, "store": s, "category": "placas-de-video", "price_cash": p, "url": f"https://{s}/x"} for n, s, p in (
        ("Placa de Video ASUS GT710-SL 2GD5 BRK EVO", "GoldenTech", 128067), ("Placa de Video ASUS GT710-SL 2GD5 BRK EVO", "Quantum", 129362),
        ("Placa de Video ASUS GeForce GT710 2GB D5 Evo SL", "SCP", 122490), ("Placa de Video ASUS GT 710 SL BRK EVO 2GB", "Click", 144000))]
    out, n = bd.merge_gpu_dupes([items[:2], items[2:]])
    assert n == 1 and len(out) == 1 and len(out[0]) == 4, "la GT 710 de ASUS ya no queda partida en dos fichas"
    bd.MERGED_FROM.clear()
    print("mejoras 27/12 · 9 (orden y mismo chip): OK")

def test_catalogo_armar():
    """armar.json: «Armalo vos» descarga solo las categorías de piezas, con las ofertas recortadas."""
    import build_data
    P = [{"id": "a", "name": "Procesador AMD Ryzen 5 7600", "category": "procesadores", "image": "x", "offers": [{"store": "T", "price_cash": 1, "stock": True, "url": "u", "rating": 4, "k": "z"}]},
         {"id": "b", "name": "Mouse", "category": "mouses", "offers": [{"store": "T", "price_cash": 1}]},
         {"id": "c", "name": "Fuente 650W", "category": "fuentes", "offers": []}]
    r = build_data.armar_catalog(P)
    assert [g["id"] for g in r] == ["a"]
    assert set(r[0]["offers"][0]) == {"store", "price_cash", "stock", "url"}
    rp = build_data.armar_catalog(P, build_data.ARMAR_PER_CATS)          # actualización 35: periféricos aparte
    assert [g["id"] for g in rp] == ["b"]


def test_armalo_vos_actualizacion_29():
    """La ficha rápida se abre por encima del selector, el catálogo liviano y el desplazamiento sin repintar todo."""
    from pathlib import Path
    import re
    root = Path(__file__).resolve().parent.parent / "site"
    qv = (root / "js" / "quickview.js").read_text(encoding="utf-8")
    ar = (root / "armar.html").read_text(encoding="utf-8")
    z = lambda txt, sel: int(re.search(re.escape(sel) + r"\{[^}]*z-index:(\d+)", txt).group(1))
    assert z(qv, "#qv-modal") > z(ar, "#pick")
    assert 'data/armar.json' in ar and 'data/products.json' in ar          # catálogo liviano, con respaldo
    assert ".slice(0,10)" not in ar and "FX.defs(slot.cat).slice" not in ar   # todas las opciones y todos los filtros
    for css in ("shared.css", "layout.css"):
        assert "background-attachment:fixed" not in (root / "css" / css).read_text(encoding="utf-8")
    assert "ct-scrolling" in (root / "js" / "layout.js").read_text(encoding="utf-8")


def test_actualizacion_30():
    """Tiendas ocultas, fin de categoría en las tiendas «card-ecommerce», descripciones contradictorias y categorías."""
    import tempfile, build_data
    from pathlib import Path
    from scrapers import cardeco, common, descspecs
    from scrapers.common import fix_category as f
    # 1. tienda oculta en config.json: no se publica (sus datos quedan en raw/)
    with tempfile.TemporaryDirectory() as d:
        cfg = Path(d) / "config.json"
        cfg.write_text('{"stores": {"Try": {"ocultar": true}, "Venex": {}}}')
        assert build_data.hidden_stores(cfg) == {"Try"}
        cfg.write_text("roto")
        assert build_data.hidden_stores(cfg) == set()
    assert "Try" in build_data.hidden_stores()
    # 2. «página no existe» (404) al pasar la última página = fin de esa categoría, no falla de la tienda
    html = ('<div class="card-ecommerce"><div class="card-title"><a href="https://x/p-1.html">Mouse Logitech G203</a></div>'
            '<h4 class="pecio_final" data-precio="$ 20.000"></h4><div class="card-category"><span class="pull-right">En stock</span></div></div>')
    pages = {"https://x/sitemap.xml": "<loc>https://x/perifericos/</loc><loc>https://x/vieja/</loc>", "https://x/perifericos/": html}
    def fake(url, **k):
        if url in pages:
            return pages[url]
        common.LOG.append(f"{url} -> HTTP 404"); raise RuntimeError(f"No se pudo leer {url}: HTTP 404")
    old = cardeco.get; cardeco.get = fake
    try:
        common.LOG.clear()
        r = cardeco.scrape_store("Rocket Hard", "https://x")
        assert len(r) == 1 and r[0]["price_cash"] == 20000 and common.LOG == []
    finally:
        cardeco.get = old
    # 3. dos tiendas se contradicen y una tercera repite el dato: se descarta sin romper el paso
    g = [{"id": "m1", "name": "Mouse Logitech G305", "category": "mouses", "offers": [{"store": s, "url": s} for s in "ABC"]}]
    items = [{"url": "A", "desc": "Mouse inalámbrico. DPI máximo 12000. 6 botones. Peso 99 g"},
             {"url": "B", "desc": "Mouse inalámbrico. DPI máximo 8000. 6 botones. Peso 99 g"},
             {"url": "C", "desc": "Mouse inalámbrico DPI máximo 12000, 6 botones"}]
    out, st = descspecs.refresh(g, items)
    f1 = list(out.values())[0]["f"]
    assert st["ok"] and "dpi_max" not in f1 and f1["botones"]["v"] == 6
    # 4. categorías
    assert f("LILIANA PROCESADORA MANUAL TWISTMIX 450W ROJO", "procesadores") is None
    assert f("NB ASUS 15.6 R7-170 16GB 512GB RTX3050", "placas-de-video") == "notebooks"
    assert f("Mother GIGABYTE X870E Eagle WIFI 7 DDR5 – AM5", "placas-de-video") == "motherboards"
    assert f("Combo Ecovision Intel I3 12100F + RTX3050 + 8Gb + 240Gb", "placas-de-video") == "pcs-armadas"
    assert f("Funda para Macbook Air 13", "perifericos") == "perifericos"
    assert f("Monitor HP Omen 27 165Hz", "monitores") == "monitores"
    assert f("Procesador AMD Ryzen 5 5600GT", "procesadores") == "procesadores"


def test_actualizacion_31_paginas():
    """Páginas legales y de ayuda, pie con enlaces, robots/sitemap y publicidad apagada por defecto."""
    import re
    from pathlib import Path
    site = Path(__file__).resolve().parent.parent / "site"
    for f in ("privacidad.html", "terminos.html", "preguntas.html", "contacto.html", "historial.html"):
        h = (site / f).read_text(encoding="utf-8")
        assert 'js/layout.js' in h and "<h1>" in h, f
    priv = (site / "privacidad.html").read_text(encoding="utf-8")
    assert "25.326" in priv and "AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA" in priv and 'data-st="ads"' in priv
    lay = (site / "js" / "layout.js").read_text(encoding="utf-8")
    for link in ("privacidad.html", "terminos.html", "contacto.html", "preguntas.html", "tiendas.html", "historial.html"):
        assert link in lay, link
    cfg = json.loads((site / "data" / "config.json").read_text(encoding="utf-8"))
    assert cfg["ads"]["client"] is None and cfg["ads"]["analytics_id"] is None      # publicidad apagada hasta que se configure
    sm = (site / "sitemap-paginas.xml").read_text(encoding="utf-8")       # act. 39: sitemap.xml pasó a ser un índice
    assert "historial.html" not in sm and sm.count("<loc>") >= 10
    assert "sitemap-paginas.xml" in (site / "sitemap.xml").read_text(encoding="utf-8")
    assert "Sitemap:" in (site / "robots.txt").read_text(encoding="utf-8")
    t = (site / "tiendas.html").read_text(encoding="utf-8")
    assert "js/layout.js" in t and "<header>" not in t                                 # mismo encabezado que el resto


def test_actualizacion_32_cuentas():
    """Cuentas con Supabase y avisos por Brevo: apagado por defecto, sin claves en el sitio y lógica de avisos."""
    import importlib.util, re, urllib.error
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent
    site = root / "site"
    cfg = json.loads((site / "data" / "config.json").read_text(encoding="utf-8"))
    acc = cfg["accounts"]
    if acc.get("supabase_url") is None and acc.get("supabase_publishable_key") is None:
        pass                                                                          # apagado: el sitio funciona igual que antes
    else:                                                                             # encendido: datos con el formato correcto
        url, key = str(acc.get("supabase_url") or ""), str(acc.get("supabase_publishable_key") or "")
        assert not key.startswith("sb_secret_"), "config.json tiene la clave SECRETA de Supabase: borrala ya y rotala en Supabase"
        assert re.match(r"^https://[a-z0-9-]+\.supabase\.co/?$", url), (
            "config.json → accounts.supabase_url tiene que ser solo https://xxxx.supabase.co (sin /rest/v1 ni nada más). Ahora dice: " + url)
        assert re.match(r"^(sb_publishable_[A-Za-z0-9_-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)$", key), "accounts.supabase_publishable_key no parece una clave publishable"
    # ninguna clave secreta en nada que se publique
    for f in site.rglob("*"):
        if f.is_file() and f.suffix in (".js", ".html", ".json") and "vendor" not in f.parts:
            txt = f.read_text(encoding="utf-8", errors="ignore")
            assert not re.search(r"sb_secret_[A-Za-z0-9]{8,}", txt), f
    assert (site / "js" / "vendor" / "supabase-2.117.3.js").stat().st_size > 100000
    cu = (site / "cuenta.html").read_text(encoding="utf-8")
    assert "js/account.js" in cu and "noindex" in cu and "privacidad.html#cuentas" in cu and "Eliminar mi cuenta" in cu
    sql = (root / "data_src" / "supabase.sql").read_text(encoding="utf-8")
    for tb in ("profiles", "follows", "history", "notifications_log"):
        assert f"alter table public.{tb} enable row level security" in sql, tb
    assert "revoke all on function public.notify_targets() from public, anon, authenticated" in sql
    priv = (site / "privacidad.html").read_text(encoding="utf-8")
    assert 'id="cuentas"' in priv and "Supabase" in priv and "Brevo" in priv
    wf = (root / ".github" / "workflows" / "actualizar.yml").read_text(encoding="utf-8")
    assert "scripts/notify.py" in wf and "continue-on-error: true" in wf and "secrets.SUPABASE_SECRET_KEY" in wf

    spec = importlib.util.spec_from_file_location("notify", root / "scripts" / "notify.py")
    N = importlib.util.module_from_spec(spec); spec.loader.exec_module(N)
    of = lambda store, p, **k: dict({"store": store, "price_cash": p, "url": "https://t/" + store, "stock": True}, **k)
    prods = [{"id": "g1", "name": "RTX 5060", "offers": [of("A", 90000), of("B", 95000)]},
             {"id": "g2", "name": "Ryzen 5", "offers": [of("A", 105000)]},
             {"id": "g3", "name": "SSD", "offers": [of("A", 50000, cuotas="6 cuotas sin interés de $8.333")]},
             {"id": "g4", "name": "Raro", "offers": [of("A", 1000, anom=True)]},
             {"id": "g5", "name": "Lento", "offers": [of("A", 99000)]}]
    base = dict(user_id="u1", email="a@b.com", notify_down=True, notify_up=False, notify_cuotas=True, last_cuotas=False)
    rows = [dict(base, product_id="g1", name="RTX", price_ref=100000, last_price=100000),   # bajó 10 %
            dict(base, product_id="g2", name="R5", price_ref=100000, last_price=100000),    # subió 5 %, pero no pidió subas
            dict(base, product_id="g3", name="SSD", price_ref=50000, last_price=50000),     # aparecieron cuotas sin interés
            dict(base, product_id="g4", name="Raro", price_ref=5000, last_price=5000),      # precio sospechoso: nunca se avisa
            dict(base, product_id="g5", name="Lento", price_ref=100000, last_price=100000)] # bajó 1 %: no alcanza
    mails, upd = N.evaluate(rows, prods, {})
    items = mails["a@b.com"]["items"]
    assert [i["id"] for i in items] == ["g1", "g3"], items
    assert items[0]["changes"][0]["type"] == "baja" and round(items[0]["changes"][0]["pct"]) == -10
    assert items[1]["changes"][0]["type"] == "cuotas"
    u = {(x[1]): x for x in upd}
    assert u["g1"][2] == 90000 and u["g2"][2] == 105000 and "g5" not in u and "g4" not in u   # la referencia solo se mueve con cambios reales
    subj, body = N.render(items, "https://x/")
    assert "cuenta.html#avisos" in body and "RTX 5060" in body and "bancos" not in subj
    # la configuración verificada de la tienda también cuenta como cuotas sin interés
    mails2, _ = N.evaluate([dict(base, product_id="g2", price_ref=105000, last_price=105000)],
                           [{"id": "g2", "name": "R5", "offers": [of("Z", 105000, price_list=120000)]}], {"Z": {"cuotas": {"n": 6, "sin_interes": True}}})
    assert mails2["a@b.com"]["items"][0]["changes"][0]["type"] == "cuotas"
    # sin secretos no hace nada (y no llama a nadie)
    calls = []
    assert N.main([], env={}, call=lambda *a, **k: calls.append(a)) == 0 and not calls
    # corrida completa con servicios simulados: 1 mail, registro y referencias
    env = {"SUPABASE_URL": "https://abcdefghijkl.supabase.co", "SUPABASE_SECRET_KEY": "sb_secret_x", "BREVO_API_KEY": "k", "NOTIFY_FROM": "avisos@ejemplo.com"}
    log = []
    def fake(method, url, headers, payload=None):
        log.append((method, url, headers, payload))
        return [dict(base, product_id="g1", name="x", price_ref=None, last_price=None)] if url.endswith("/rpc/notify_targets") else None
    N.main([], env=env, call=fake, products=prods, cfg={})
    assert log[0][2]["apikey"] == "sb_secret_x"
    assert not any("api.brevo.com" in l[1] for l in log)          # sin precio de referencia todavía no hay aviso, solo se guarda
    assert any(l[0] == "PATCH" and "product_id=eq.g1" in l[1] for l in log)
    log.clear()
    def fake2(method, url, headers, payload=None):
        log.append((method, url, headers, payload))
        if url.endswith("/rpc/notify_targets"):
            return [dict(base, product_id="g1", name="x", price_ref=100000, last_price=100000)]
        if "brevo" in url:
            raise urllib.error.HTTPError(url, 500, "x", {}, None)
    N.main([], env=env, call=fake2, products=prods, cfg={})
    br = [l for l in log if "api.brevo.com" in l[1]]
    assert len(br) == 1 and br[0][2]["api-key"] == "k" and br[0][3]["to"] == [{"email": "a@b.com"}]
    assert not any(l[0] == "PATCH" for l in log)                 # falló el envío: se reintenta en la próxima corrida


def test_actualizacion_35_fotos_y_armado():
    """Fotos en Comparar, ¿Qué actualizar? y Encontrá tu equipo; varias memorias/discos y periféricos en «Armalo vos»."""
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent / "site"
    rd = lambda f: (root / f).read_text(encoding="utf-8")
    ic = rd("js/icons.js")
    assert "ICONS.thumb" in ic and "ICONS.imgErr" in ic and "^https:" in ic        # solo imágenes https, con respaldo
    for page in ("comparar.html", "encontra.html", "actualizar.html", "armar.html"):
        h = rd(page)
        assert 'src="js/icons.js"' in h and "ICONS.thumb(" in h, page
    assert 'src="js/combo.js"' in rd("actualizar.html")
    ar = rd("armar.html")
    assert "data/armar_per.json" in ar and "compact()" in ar and "totalPer" in ar and "BLD.MAIN()" in ar
    css = rd("css/shared.css")
    assert ".ct-th" in css and ".cb-dd" in css and ".shopc" in css


def test_actualizacion_36_buscador_y_armado():
    """Índice liviano del autocompletado, tarjetas de bajas a la ficha, búsqueda visible en Productos y armado por procesador."""
    import build_data
    from pathlib import Path
    G = [{"id": "a", "name": "Placa de Video RTX 5060", "category": "placas-de-video", "image": "https://x/a.jpg",
          "offers": [{"store": "T1", "price_cash": 900, "stock": True}, {"store": "T2", "price_cash": 800, "stock": False}, {"store": "T3", "price_cash": 850, "stock": True}]},
         {"id": "b", "name": "Mouse", "category": "mouses", "image": "http://inseguro/b.jpg", "image_fb": "https://ok/b.jpg", "offers": [{"store": "T1", "price_cash": 10, "anom": True}]},
         {"id": "c", "name": "Teclado", "category": "teclados", "image": "http://x", "offers": [{"store": "T1", "price_list": 50}]}]
    r = build_data.search_index(G)["rows"]
    assert r[0] == ["a", "Placa de Video RTX 5060", "placas-de-video", 1, 850, 3]   # el más barato CON stock (id «a» ≠ nombre)
    assert [x[0] for x in r] == ["a", "c"] and r[1][3] == 0                         # sin precios raros ni fotos http
    # act. 56: las fotos van aparte, repartidas en partes chicas que el buscador baja solo para lo que muestra
    imgs = build_data.search_images(G)
    assert len(imgs) == build_data.SEARCH_IMG_PARTS and imgs[build_data.search_img_part("a")] == {"a": "https://x/a.jpg"}
    assert sum(len(p) for p in imgs) == 1                                             # «b» (precio raro) y «c» (http) no
    root = Path(__file__).resolve().parent.parent / "site"
    rd = lambda f: (root / f).read_text(encoding="utf-8")
    assert "js/search.js" in rd("js/layout.js") and "SRCH.mount" in rd("js/layout.js")
    assert 'producto.html?id="+encodeURIComponent(g.id)' in rd("index.html")
    assert 'id="qclear"' in rd("productos.html")
    ar = rd("armado.html")
    assert "data-gsel" in ar and "C.parts(g,c,false,\"min\"" in ar and 'p.set("placa",S.gid)' in ar
    assert '"buscar.json"' in (Path(build_data.__file__).read_text(encoding="utf-8"))


def test_actualizacion_37_paginado_y_nickhard():
    """Act. 37: la API de WooCommerce se recorre entera aunque la tienda entregue menos por página (The Gamer Shop: 20)
    o tenga más de una página (GoldenTech: antes se cortaba en la primera); si la tienda repite la misma página
    (Hardloots ignora ?page=) se corta. Nickhard se lee por categorías de Tiendanube, sin repetir productos."""
    from scrapers import goldentech as gt, woo, tiendanube as tn, SCRAPERS
    item = lambda i: {"id": i, "type": "simple", "name": f"Mouse Logitech G{i}", "permalink": f"https://x/{i}",
                      "prices": {"currency_code": "ARS", "currency_minor_unit": 2, "price": "1000000", "regular_price": "1000000"},
                      "is_in_stock": True, "images": [], "categories": []}
    def fake_api(total, cap=100, repeat=False, end400=False):
        """Simula la API: devuelve como mucho `cap` por página y avanza según el per_page PEDIDO (como The Gamer Shop)."""
        calls = []
        def get(url, as_json=False):
            calls.append(url)
            per = int(url.split("per_page=")[1].split("&")[0]); n = int(url.rsplit("page=", 1)[1])
            start = 0 if repeat else (n - 1) * per
            if end400 and start >= total:
                raise RuntimeError(f"No se pudo leer {url}: HTTP 400")
            return [item(i) for i in range(start, min(start + min(per, cap), total))]
        return get, calls
    orig = gt.get
    try:
        # 1) The Gamer Shop: entrega 20 aunque se pidan 100 y responde 400 pasado el final -> se leen los 45, sin huecos
        gt.get, calls = fake_api(45, cap=20, end400=True)
        r = woo.scrape_store("T", "https://t")
        assert len(r) == 45 and len({p["url"] for p in r}) == 45, len(r)
        assert "per_page=20&page=2" in calls[1] and "per_page=20&page=3" in calls[2]
        # 2) GoldenTech con 250 productos de a 100: se leen las 3 páginas (antes solo 100)
        gt.get, calls = fake_api(250)
        assert len(gt.scrape()) == 250 and len(calls) == 3
        # 3) servidor que ignora ?page= y repite siempre lo mismo (Hardloots): se corta en la segunda página
        gt.get, calls = fake_api(20, repeat=True)
        assert len(woo.scrape_store("T", "https://t")) == 20 and len(calls) == 2
        # 4) catálogo vacío; 5) tienda chica (30 productos): una consulta de más y listo
        gt.get, calls = fake_api(0)
        assert woo.scrape_store("T", "https://t") == [] and len(calls) == 1
        gt.get, calls = fake_api(30)
        assert len(woo.scrape_store("T", "https://t")) == 30 and len(calls) == 2
        # 6) un 400 en la primera página sí es un error de la tienda
        gt.get, calls = fake_api(0, end400=True)
        try:
            woo.scrape_store("T", "https://t"); assert False
        except RuntimeError:
            pass
    finally:
        gt.get = orig
    # Nickhard: alta completa y lectura por varias categorías
    assert "Nickhard" in SCRAPERS and isinstance(tn.TN_STORES["Nickhard"][1], tuple)
    st = json.load(open("site/data/stores.json"))["stores"]["Nickhard"]
    assert st["site"] == "https://nickhard.com.ar" and st["integration"] == "completa"
    ld = lambda u, n: ('<div><span data-priceraw-without-shipping="%d"></span><script type="application/ld+json">' % (n * 65) +
                       json.dumps({"@type": "Product", "name": "Placa " + u, "offers": {"price": str(n), "priceCurrency": "ARS",
                                   "url": "https://nickhard.com.ar/productos/" + u, "availability": "https://schema.org/InStock"}}) + "</script></div>")
    pages = {"/a/": [ld("p1", 1000) + ld("p2", 2000), ld("p3", 3000)], "/b/": [ld("p2", 2000) + ld("p4", 4000)]}
    def tget(url):
        path, _, q = url.partition("?page=")
        path = path.replace("https://n", "")
        n = int(q or 1)
        return pages[path][n - 1] if n <= len(pages[path]) else "<html></html>"
    o = tn.get
    try:
        tn.get = tget
        r = tn.scrape_store("Nickhard", "https://n", ("/a/", "/b/"))
    finally:
        tn.get = o
    assert [p["url"].rsplit("/", 1)[1] for p in r] == ["p1", "p2", "p3", "p4"]        # p2 está en las dos: una sola vez
    assert r[0]["price_cash"] == 650 and r[0]["price_list"] == 1000 and r[0]["stock"] is True   # 35% menos por transferencia


def test_actualizacion_38_fichas_fotos_cuotas_marcas():
    """Act. 38: catálogo partido para la ficha de producto, fotos pesadas al final, cuotas de Tiendanube,
    marcas A-Z, limpieza segura de la raíz y resumen semanal en su lugar."""
    import re, tempfile
    from pathlib import Path
    from scrapers import tiendanube as tn
    # 1) partes del catálogo: cada producto en una sola parte, con el historial de sus ofertas
    groups = [{"id": f"id{i}", "name": f"P{i}", "offers": [{"k": f"k{i}", "store": "A"}]} for i in range(300)]
    hist = {f"k{i}": [["2026-11-01", 100.0]] for i in range(300)}
    hist["_v"] = 2
    parts = bd.product_shards(groups, hist)
    assert len(parts) == bd.SHARDS and sum(len(p["g"]) for p in parts) == 300
    p = parts[bd.shard_of("id7")]
    assert p["g"]["id7"]["name"] == "P7" and p["h"]["k7"] == [["2026-11-01", 100.0]] and "_v" not in p["h"]
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "p").mkdir(); (Path(d) / "p" / "99.json").write_text("{}")      # parte vieja (carpeta de antes): se borra
        (Path(d) / bd.SHARD_DIR).mkdir(); (Path(d) / bd.SHARD_DIR / "9999.json").write_text("{}")
        bd.write_shards(groups, hist, d)
        assert sorted(x.name for x in (Path(d) / bd.SHARD_DIR).glob("*.json")) == sorted(f"{i:02d}.json" for i in range(bd.SHARDS))
        assert not list((Path(d) / "p").glob("*.json"))
    html = open("site/producto.html", encoding="utf-8").read() + open("site/js/producto.js", encoding="utf-8").read()   # etapa 12: el script pasó a js/producto.js
    det = open("site/js/detail.js", encoding="utf-8").read()   # act. 55: la cuenta de la parte vive en detail.js (ficha y Productos)
    assert f"DET.SHARDS = {bd.SHARDS};" in det and "h = (h * 31 + ch.codePointAt(0)) >>> 0" in det and 'DET.shardUrl = id => "data/p" + DET.SHARDS + "/"' in det
    assert "DET.shardUrl(id)" in html and 'j("data/products.json",[])' in html               # con respaldo al catálogo completo
    assert bd.SHARDS == 512 and bd.SHARD_DIR == "p512"
    # 2) fotos: la original pesada (static.nb.com.ar) solo si no hay otra
    offs = [{"store": "Compragamer", "image": "https://static.nb.com.ar/i/x.png"}, {"store": "Armytech", "image": "https://armytech.com.ar/a.jpg"}]
    assert bd.pick_image(offs)[0] == "https://armytech.com.ar/a.jpg"
    assert bd.pick_image(offs[:1])[0] == "https://static.nb.com.ar/i/x.png"
    assert bd.pick_image([{"store": "BitHard", "image": "https://i3.wp.com/static.nb.com.ar/i/x.png?resize=300,300"}])[0].startswith("https://i3.wp.com/")
    # 3) cuotas de Tiendanube
    card = ("<div class=\"js-max-installments product-installments installment-no-interest\"> <span class='js-installment-amount product-installment-amount'>18</span>"
            " <span> <span class=\"installment-short-separator\"> x </span> </span> <span class='js-installment-price product-installment-value'>$19.555,56</span> <span> sin interés </span> </div>")
    assert tn.cuotas_of(card) == "18 cuotas sin interés de $ 19.556"
    assert tn.cuotas_of(card.replace(" installment-no-interest", "").replace("sin interés", "")) == "18 cuotas de $ 19.556"
    assert tn.cuotas_of("<div>sin cuotas</div>") is None
    # 4) marcas de la A a la Z
    prod = open("site/productos.html", encoding="utf-8").read()
    assert 'localeCompare(b[0],"es"' in prod and "bl.sort(az)" in prod
    assert '"chip", l: "Chip", get: g => gpuBrand(g.name), alpha: true' in open("site/js/facets.js", encoding="utf-8").read()
    assert 'gpu:["AMD","Intel","NVIDIA"]' in open("site/armar.html", encoding="utf-8").read()
    # 5) flujos automáticos: el resumen semanal en su carpeta; la limpieza nunca mueve archivos, solo borra copias
    wf = open(".github/workflows/ordenar.yml", encoding="utf-8").read()
    assert "borrar_si" in wf and not re.search(r"\bmv -f\b|\bmover\(", wf)
    assert "scripts/enviar_resumen.py" in open(".github/workflows/resumen.yml", encoding="utf-8").read()
    # 6) Nickhard con reputación verificada y aviso de muestra chica
    nh = json.load(open("site/data/stores.json"))["stores"]["Nickhard"]
    assert nh["reputation"][0]["count"] == 15 and any("Pocas opiniones" in n for n in nh["notes"])


def test_actualizacion_41_vistas_y_guia():
    """Act. 41: tiendas A-Z en Productos; vistas íconos grandes / chicos / lista (15 / 35 / 50 por página, se recuerda);
    banner de la portada con accesos directos (sin buscador ni números); guía rápida con Driver.js sección por sección."""
    import re, subprocess
    from pathlib import Path
    site = Path("site")
    pr = (site / "productos.html").read_text(encoding="utf-8")
    assert '.sort((a,b)=>a.localeCompare(b,"es",{sensitivity:"base",numeric:true}))' in pr, "tiendas en orden alfabético"
    assert 'm:{t:"Íconos grandes",d:"3 columnas",i:"▦",per:15}' in pr and 's:{t:"Íconos chicos",d:"5 columnas",i:"▪",per:35}' in pr and 'l:{t:"Lista",d:"50 por página",i:"☰",per:50}' in pr
    assert 'localStorage.getItem("kn_vista")' in pr and 'S.vista="m"' in pr, "vista inicial: íconos grandes, y se recuerda"
    assert 'closest("[data-f],[data-l],[data-cmp]")' in pr, "los botones con texto adentro siguen funcionando"
    assert "const PER=32" not in pr and "function lrow(g)" in pr
    for k in ("lista", "seg"):
        assert f'localStorage.getItem("{k}")' in pr, "claves de siempre intactas"
    ix = (site / "index.html").read_text(encoding="utf-8")
    assert 'id="stats"' not in ix and 'id="quick"' not in ix and 'class="tiles"' not in ix
    # auditoría 18/12 (KY-A2-05, maqueta ky-m1-inicio): la portada vuelve a tener UN buscador, grande, en el cartel (el del
    # encabezado no se repite ahí) y 3 tareas; Productos y Comparar pasan a enlaces debajo de las tareas
    assert ix.count('id="hq"') == 1 and '<form class="hbig" action="productos.html" method="get"' in ix
    for h in ("armado.html", "actualizar.html", "encontra.html"):
        assert f'<a class="ha" href="{h}">' in ix
    for h in ("productos.html", "comparar.html"):
        assert f'<p class="hmore">' in ix and f'<a href="{h}">' in ix.split('<p class="hmore">')[1].split("</p>")[0]
    assert 'data-guia="inicio"' in ix and 'id="pc3d"' in ix
    lay = (site / "js" / "layout.js").read_text(encoding="utf-8")
    assert 'g.src = "js/guia.js"' in lay and 'href="#guia" data-guia="inicio"' in lay
    g = (site / "js" / "guia.js").read_text(encoding="utf-8")
    assert 'const VER = "1.10.2"' in g and (site / "js" / "vendor" / "driver-1.10.2.js").is_file() and (site / "js" / "vendor" / "driver-1.10.2.css").is_file()
    assert "MIT" in (site / "js" / "vendor" / "driver.LICENSE.txt").read_text(encoding="utf-8")
    ids = re.findall(r'\{ id: "([a-z]+)", u: "([a-z]+)\.html"', g)
    assert [i for i, _ in ids] == ["index", "productos", "armado", "actualizar", "encontra", "comparar"] and all(i == u for i, u in ids)
    assert "navigator.webdriver" in g and "kn_guia_visto" in g, "la invitación aparece una sola vez y nunca arranca sola"
    asst = (site / "js" / "assistant.js").read_text(encoding="utf-8")
    assert 'href: "#guia"' in asst
    css = (site / "css" / "layout.css").read_text(encoding="utf-8")
    assert "#kn-guia{" in css and ".driver-popover.kn-tour" in css
    # las fichas del recorrido existen en cada página (los que se dibujan con JS están en el código de la página)
    need = {"productos.html": ["id=\"side\"", "id=\"tabs\"", "id=\"grid\""], "armado.html": ["id=\"mode\"", "id=\"sel\"", "id=\"ven\"", "id=\"res\"", "id=\"out\""],
            "actualizar.html": ["id=\"slots\"", "id=\"txt\"", "id=\"fps\"", "id=\"go\""], "encontra.html": ["id=\"app\""], "comparar.html": ["id=\"cats\"", "id=\"q\"", "id=\"out\""]}
    for f, keys in need.items():
        src = (site / f).read_text(encoding="utf-8")
        for k in keys:
            assert k in src, (f, k)
    subprocess.run(["node", "--check", str(site / "js" / "guia.js")], check=True)


def test_actualizacion_40_velocidad_e_interfaz():
    """Act. 40: Armado agrupa el catálogo y recuerda cálculos; Productos no baja el catálogo entero si no hace falta
    (totales precalculados); JS/CSS achicados con esbuild al publicar; asistente diferido; precarga y transiciones;
    búsqueda tolerante a errores con uFuzzy."""
    import json, subprocess
    from pathlib import Path
    import build_data as bd
    site = Path("site")
    lib = (site / "js" / "lib.js").read_text(encoding="utf-8")
    assert "const BYCAT = new Map()" in lib and "C.findGpu = memo(" in lib and "C.verCase = memo(" in lib
    # el contexto sigue funcionando en Node y los resultados no dependen de la memoria
    js = r"""
    const CT=require('./site/js/lib.js');const HW=require('./site/data/hardware.json');
    const PR=[{id:'a',name:'Fuente 650w 80 Plus Bronze',category:'fuentes',offers:[{store:'X',price_cash:100}]},
              {id:'b',name:'Fuente 700w 80 Plus Gold',category:'fuentes',offers:[{store:'Y',price_cash:90}]}];
    const C=CT.create(HW,PR,{});const x=C.findPsu(650),y=C.findPsu(650);
    const ic=C.inCat('fuentes');ic.push(1);
    console.log(JSON.stringify([x.map(z=>z.g.id),y.map(z=>z.g.id),C.inCat('fuentes').length]));"""
    out = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout.strip()
    assert json.loads(out) == [["b", "a"], ["b", "a"], 2]
    # totales de todo el catálogo en cada archivo por categoría
    G = [{"id": "1", "category": "fuentes", "chg": {"pct": -5}, "offers": [{"store": "A"}]},
         {"id": "2", "category": "fuentes", "chg": {"pct": 3}, "offers": [{"store": "A", "anom": True}]},
         {"id": "3", "category": "mouses", "chg": {"pct": 0}, "offers": [{"store": "B"}, {"store": "A"}]}]
    cf = bd.category_files(G, {})
    assert cf["fuentes"]["t"] == cf["mouses"]["t"] == {"todos": 3, "bajaron": 1, "subieron": 1, "sc": {"A": 3, "B": 1}, "cc": {"fuentes": 2, "mouses": 1}}
    pr = (site / "productos.html").read_text(encoding="utf-8")
    # act. 55: sin categoría, el catálogo liviano se baja después solo si hace falta (búsqueda vieja: !TOT); con seguidos,
    # solo las partes de esos productos
    assert "TOT=p.t&&typeof p.t.todos===" in pr and "if(!FULL&&!TOT)idle(()=>loadFull()" in pr and "else if(!FULL&&Object.keys(FOLLOW).length)idle(()=>loadFollowed()" in pr and "fuzzyQ();" in pr
    # asistente diferido en todas las páginas que lo usan (act. 55: lo baja js/asistente-carga.js al tocar el botón)
    for f in site.glob("*.html"):
        h = f.read_text(encoding="utf-8")
        assert "js/assistant.js" not in h, f
        if "js/asistente-carga.js" in h:
            assert '<script src="js/asistente-carga.js" defer></script>' in h and 'addEventListener("DOMContentLoaded",()=>{CT.CTAssistant' in h, f
    lay = (site / "js" / "layout.js").read_text(encoding="utf-8")
    assert 'sr.type = "speculationrules"' in lay and "a.stretch, [data-open]" in lay
    assert "@view-transition{navigation:auto}" in (site / "css" / "layout.css").read_text(encoding="utf-8")
    # búsqueda tolerante: librería con licencia y carga solo cuando hace falta
    assert (site / "js" / "vendor" / "ufuzzy-1.0.19.min.js").exists() and "MIT" in (site / "js" / "vendor" / "ufuzzy.LICENSE.txt").read_text()
    fz = (site / "js" / "fuzzy.js").read_text(encoding="utf-8")
    assert "js/vendor/ufuzzy-1.0.19.min.js" in fz
    srch = (site / "js" / "search.js").read_text(encoding="utf-8")
    assert "needFuzzy" in srch and 'src = "js/fuzzy.js"' in srch
    # normalización: letras y números separados
    js2 = "require('./site/js/fuzzy.js');console.log(globalThis.FZY.norm('RTX4060Ti 8GB (OC)'))"
    assert subprocess.run(["node", "-e", js2], capture_output=True, text=True, check=True).stdout.strip() == "rtx 4060 ti 8 gb oc"
    # compresión al publicar: solo la copia, con esbuild fijado y sin frenar la publicación si falla
    wf = Path(".github/workflows/actualizar.yml").read_text(encoding="utf-8")
    assert "esbuild@0.28.2" in wf and 'minificar.mjs" "$RUNNER_TEMP/site_publicar"' in wf
    assert wf.index("site_publicar\"\n") < wf.index("minificar.mjs") < wf.index("upload-pages-artifact")
    mj = Path("scripts/minificar.mjs").read_text(encoding="utf-8")
    assert '"vendor"' in mj and '"data"' in mj and "speculationrules" in mj


def test_actualizacion_39_kyranohard():
    """Act. 39: nombre KyraNoHard, logo e íconos, app instalable, etiquetas para compartir y buscadores, carga por
    categoría en Productos, catálogo de piezas en Armado, mapa con todas las fichas y control de calidad."""
    import re, subprocess, tempfile, xml.dom.minidom
    from pathlib import Path
    site = Path("site")
    # 1) el nombre viejo no queda en ningún texto del sitio ni de los correos
    for p in list(site.glob("*.html")) + list(site.glob("js/*.js")) + list(site.glob("css/*.css")) + list(Path("scripts").glob("*.py")) + [site / "robots.txt"]:
        t = p.read_text(encoding="utf-8")
        assert "ComparáTech" not in t and "Compará<span>Tech" not in t, p
    lay = (site / "js" / "layout.js").read_text(encoding="utf-8")
    assert 'aria-label="KyraNoHard, ir al inicio"><img src="img/logo.svg"' in lay and "<b>Kyra<i>No</i><span>Hard</span></b>" in lay
    assert 'x.fillText("KyraNo"' in (site / "js" / "hero3d.js").read_text(encoding="utf-8")
    # 2) archivos de marca y app instalable
    for f in ("favicon.ico", "img/logo.svg", "img/icon-192.png", "img/icon-512.png", "img/maskable-512.png", "img/apple-touch-icon.png",
              "img/og.jpg", "fonts/inter-latin.woff2", "fonts/Inter-OFL.txt", "sw.js", "manifest.webmanifest"):
        assert (site / f).exists() and (site / f).stat().st_size > 0, f
    man = json.loads((site / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert man["short_name"] == "KyraNoHard" and man["start_url"] == "./" and man["display"] == "standalone"
    assert all((site / i["src"]).exists() for i in man["icons"]) and any(i.get("purpose") == "maskable" for i in man["icons"])
    sw = (site / "sw.js").read_text(encoding="utf-8")
    assert "networkFirst" in sw and "u.origin !== self.location.origin" in sw       # precios siempre frescos; nada de otros sitios
    assert 'navigator.serviceWorker.register("sw.js")' in lay
    # 3) etiquetas del <head> en las 15 páginas (y el programa no duplica al volver a correrlo)
    for p in site.glob("*.html"):
        t = p.read_text(encoding="utf-8")
        if p.name == "404.html":   # act. 50: página de error: sin canónica, noindex y rutas absolutas (sirve en cualquier carpeta)
            assert '<meta name="robots" content="noindex">' in t and 'href="/css/layout.css"' in t and "canonical" not in t
            continue
        assert t.count("<!-- head:kyranohard -->") == 1, p
        assert '<link rel="manifest" href="manifest.webmanifest">' in t and 'og:image" content="https://' in t and '<meta name="description"' in t, p
        assert ('<link rel="canonical"' in t) == (p.name != "producto.html"), p
    assert '<meta name="robots" content="noindex">' in (site / "historial.html").read_text(encoding="utf-8")
    # 4) tipografía Inter alojada en el sitio
    css = (site / "css" / "layout.css").read_text(encoding="utf-8")
    assert "@font-face{font-family:Inter" in css and "--font:Inter," in css and "fonts.googleapis" not in css
    # 5) archivos por categoría y mapa de fichas
    groups = [{"id": f"x{i}", "category": ("placas-de-video", "procesadores")[i % 2], "offers": [{"k": f"k{i}", "store": "A", "price_cash": 10}]} for i in range(10)]
    groups.append({"id": "sinprecio", "category": "otros", "offers": [{"k": "kz", "store": "A"}]})
    hist = {f"k{i}": [["2026-11-01", 10]] for i in range(10)}
    parts = bd.category_files(groups, hist)
    # act. 55: las categorías ya no llevan el historial (la vista rápida lo trae de la parte del producto)
    assert sorted(parts) == ["otros", "placas-de-video", "procesadores"] and len(parts["procesadores"]["g"]) == 5 and "h" not in parts["procesadores"]
    with tempfile.TemporaryDirectory() as d:
        bd.write_categories(groups, hist, d)
        assert (Path(d) / "cat" / ".gitignore").read_text() == "*.json\n" and len([f for f in (Path(d) / "cat").glob("*.json") if not f.name.startswith("_")]) == 3
        n = bd.write_sitemap(groups, "2026-11-14T03:00", d)
        x = (Path(d) / "sitemap-productos.xml").read_text(encoding="utf-8")
        xml.dom.minidom.parseString(x)
        assert n == 10 and "producto.html?id=x3</loc><lastmod>2026-11-14</lastmod>" in x and "sinprecio" not in x
    assert "sitemap-productos.xml" in (site / "sitemap.xml").read_text(encoding="utf-8")
    # 6) Productos en dos etapas, Armado con el catálogo de piezas, ficha con datos estructurados
    pr = (site / "productos.html").read_text(encoding="utf-8")
    assert "data/cat/${cat0}.json" in pr and "function loadFull()" in pr and "loadFull().then(openList)" in pr
    assert 'j("data/armar.json",null).then(d=>CT.unpack(d)||j("data/products.json",[]))' in (site / "armado.html").read_text(encoding="utf-8")
    po = (site / "producto.html").read_text(encoding="utf-8") + (site / "js" / "producto.js").read_text(encoding="utf-8")
    assert '"@type":"AggregateOffer",priceCurrency:"ARS"' in po and "seo(g)" in po
    # 7) portada: decide antes de dibujar si va el 3D (sin saltos y sin 3D por software)
    ix = (site / "index.html").read_text(encoding="utf-8")
    assert "window.__pc3dOk=ok" in ix and "swiftshader|llvmpipe" in ix and 'role="group"' in ix
    # 8) accesibilidad: nombres en selectores, enlaces subrayados en textos, tablas enfocables
    assert '<select id="sort" aria-label="Ordenar productos">' in pr and 'aria-labelledby="lsel"' in (site / "armado.html").read_text(encoding="utf-8")
    assert "WCAG 1.4.1" in css and 'tabindex="0" role="region" aria-label="Precios por tienda"' in (site / "js" / "detail.js").read_text(encoding="utf-8")
    # 9) control de calidad: versiones fijas y flujo aparte que no frena la publicación
    pk = json.loads(Path("calidad/package.json").read_text(encoding="utf-8"))
    assert all(re.fullmatch(r"\d+\.\d+\.\d+", v) for v in pk["devDependencies"].values())
    assert Path("calidad/package-lock.json").exists()
    wf = Path(".github/workflows/calidad.yml").read_text(encoding="utf-8")
    assert "node revisar.js" in wf and "ruff check" in wf and "schedule" not in wf
    assert subprocess.run(["node", "--check", "site/sw.js"]).returncode == 0


def test_actualizacion_42_tiendas():
    """Act. 42 (2): Hardloots por su página «Tienda» (la API repite siempre 20); The Gamer Shop categoría por categoría
    (como pide la tienda), con su tope de 10 páginas por consulta y sin repetir productos; Vertex Retail ya no se lee."""
    from scrapers import SCRAPERS, woo, woohtml, tiendanube, goldentech as gt
    # Hardloots: tema Astra, el enlace de la foto trae carteles («3 CUOTAS SIN INTERÉS»): el nombre sale del título
    h = open("tests/fixtures/hardloots.html", encoding="utf-8").read()
    hl = woohtml.parse(h, "Hardloots")
    assert [i["name"] for i in hl] == ["Altavoz Bluetooth Flotante de Levitación 360° con LED y Rotación", "AOC MONITOR LED 24 24G42E"]
    assert (hl[0]["price_cash"], hl[0]["price_list"]) == (385528, 593120) and (hl[1]["price_cash"], hl[1]["price_list"]) == (388900, None)
    assert hl[1]["category"] == "monitores" and hl[1]["store_sku"] == "NB_24G42E" and hl[1]["image"].startswith("https://i0.wp.com/")
    assert hl[0]["image"].startswith("https://hardloots.com.ar/wp-content/"), "la foto real (data-src), no la de carga"
    assert woohtml.last_page(h) == 86 and woohtml.MAX_PAGES["Hardloots"] >= 86
    assert "Hardloots" in woohtml.HTML_STORES and "Hardloots" not in woo.WOO_STORES and "Hardloots" in SCRAPERS
    # The Gamer Shop: categorías de las ramas elegidas (con subcategorías, sin las vacías ni las de otras ramas)
    cats = [{"id": 16, "slug": "componentes-de-pc", "parent": 0, "count": 300}, {"id": 25, "slug": "motherboards", "parent": 16, "count": 30},
            {"id": 27, "slug": "placas-de-video", "parent": 16, "count": 250}, {"id": 99, "slug": "vacia", "parent": 16, "count": 0},
            {"id": 12444, "slug": "tintas-y-toners", "parent": 12431, "count": 249}, {"id": 12431, "slug": "impresion-y-oficina", "parent": 0, "count": 318}]
    assert woo.category_ids(cats, ("componentes-de-pc",)) == [16, 25, 27]
    item = lambda i: {"id": i, "type": "simple", "name": f"Placa de video Gigabyte RTX {i}", "permalink": f"https://t/{i}",
                      "prices": {"currency_code": "ARS", "currency_minor_unit": 0, "price": "1000", "regular_price": "1000"},
                      "is_in_stock": True, "images": [], "categories": []}
    data = {16: list(range(0, 300)), 25: list(range(0, 30)), 27: list(range(100, 350))}   # se superponen como en la tienda
    calls = []
    def fake_get(url, as_json=False):
        calls.append(url)
        if "/categories" in url:
            return cats if "page=1" in url else []
        cid = int(url.split("category=")[1].split("&")[0]); n = int(url.rsplit("page=", 1)[1])
        if n > 10:
            raise RuntimeError(f"No se pudo leer {url}: HTTP 400")
        ids = data[cid][(n - 1) * 20: n * 20]          # la tienda entrega 20 aunque se pidan 100
        return [item(i) for i in ids]
    og, ow = gt.get, woo.get
    try:
        gt.get = woo.get = fake_get
        r = SCRAPERS["The Gamer Shop"]()
    finally:
        gt.get, woo.get = og, ow
    ids = sorted(int(p["url"].rsplit("/", 1)[1]) for p in r)
    assert ids == sorted(set(range(0, 200)) | set(range(100, 300))), "tope de 200 por categoría y sin repetidos"
    assert not any("page=11" in u for u in calls) and not any("category=99" in u or "category=12444" in u for u in calls)
    assert all(p["store"] == "The Gamer Shop" for p in r)
    # Vertex Retail: su sección de computación ya no existe -> fuera del comparador (queda explicada en stores.json)
    st = json.load(open("site/data/stores.json"))["stores"]
    assert "Vertex Retail" not in SCRAPERS and "Vertex Retail" not in tiendanube.TN_STORES
    assert st["Vertex Retail"]["integration"] == "no disponible" and not st["Vertex Retail"]["reputation"]
    print("tiendas act. 42: OK")


def test_actualizacion_42_tiendas_en_paralelo():
    """Act. 42: las tiendas se leen de a varias a la vez. Cada una conserva sus errores (sin mezclarse), las que
    comparten plataforma (Tiendanube, Cardeco) nunca se leen al mismo tiempo, y el resultado es idéntico a leerlas
    de a una (mismo orden, mismos estados)."""
    import threading, time, tempfile, pathlib
    import build_data as B
    from scrapers import common, tiendanube, cardeco
    tn, ce = list(tiendanube.TN_STORES)[:3], list(cardeco.CE_STORES)[:2]
    activos, lock, pico = {"tn": 0, "ce": 0}, threading.Lock(), {"tn": 0, "ce": 0}

    def fake(name, ok=True, grupo=None):
        def fn():
            if grupo:
                with lock:
                    activos[grupo] += 1; pico[grupo] = max(pico[grupo], activos[grupo])
            time.sleep(0.05)
            common.LOG.append(f"https://{name}/x -> HTTP 500")
            time.sleep(0.05)
            if grupo:
                with lock:
                    activos[grupo] -= 1
            if not ok:
                raise RuntimeError("falló")
            return [{"store": name, "name": f"prod {name}", "price_cash": 1000}]
        return fn
    scr = {"A": fake("A"), "B": fake("B", ok=False), **{s: fake(s, grupo="tn") for s in tn}, "C": fake("C"),
           **{s: fake(s, grupo="ce") for s in ce}, "D": fake("D", ok=False)}
    lanes = B.store_lanes(list(scr))
    assert lanes[0] == ["A"] and tn in lanes and ce in lanes and ["D"] in lanes, lanes
    old = B.RAW
    with tempfile.TemporaryDirectory() as d:
        B.RAW = pathlib.Path(d)
        try:
            par = B.read_stores(list(scr), scr, time.monotonic(), workers=6)
            uno = B.read_stores(list(scr), scr, time.monotonic(), workers=1)
            assert pico["tn"] == 1 and pico["ce"] == 1, f"misma plataforma al mismo tiempo: {pico}"
            assert par == uno, "en paralelo da lo mismo que de a una"
            assert par["B"][1]["ok"] is False and par["B"][1]["error"] == "https://B/x -> HTTP 500", "cada tienda con sus propios errores"
            assert par["D"][1]["error"] == "https://D/x -> HTTP 500"
            assert par["A"][1] == {"ok": True, "count": 1} and (pathlib.Path(d) / "A.json").exists()
            # sin tiempo: se usa la lectura anterior y se marca para ir primero la próxima vez
            vieja = B.read_stores(["A"], scr, time.monotonic() - (B.BUDGET_MIN + 1) * 60, workers=6)
            assert vieja["A"][1]["skipped"] is True and vieja["A"][1]["stale"] is True and vieja["A"][0][0]["store"] == "A"
        finally:
            B.RAW = old
    # el registro de errores es por hilo: lo de otro hilo no aparece en este
    common.LOG.clear(); common.LOG.append("principal")
    t = threading.Thread(target=lambda: (common.LOG.append("otro"), common.LOG.pop())); t.start(); t.join()
    assert common.LOG == ["principal"] and len(common.LOG) == 1 and common.LOG[-1] == "principal"; common.LOG.clear()
    assert common.session() is common._session
    s2 = []
    t = threading.Thread(target=lambda: s2.append(common.session())); t.start(); t.join()
    assert s2[0] is not common._session and s2[0].headers["User-Agent"].startswith("ComparadorARBot")
    print("tiendas en paralelo: OK")


def test_actualizacion_42_dolar_y_cruces():
    """Act. 42 (4): cotización del dólar (DolarApi.com) validada antes de guardarse; informe de posibles repetidos
    entre tiendas que no confunde modelos con números distintos ni junta productos de la misma tienda."""
    import datetime as dt
    from scripts import dolar
    ok = [{"moneda": "USD", "casa": "oficial", "nombre": "Oficial", "venta": 1565, "fechaActualizacion": "2026-11-14T18:00:00.000Z"},
          {"moneda": "USD", "casa": "blue", "nombre": "Blue", "venta": 1585}, {"moneda": "USD", "casa": "tarjeta", "venta": 2034.5},
          {"moneda": "USD", "casa": "cripto", "venta": 1600}, {"moneda": "EUR", "casa": "oficial", "venta": 1}]
    o = dolar.build(ok, now=dt.datetime(2026, 11, 14, 21, 0, tzinfo=dt.timezone.utc))
    assert o["fuente"] == "DolarApi.com" and o["leido"] == "2026-11-14T21:00Z" and set(o["casas"]) == {"oficial", "blue", "tarjeta"}
    assert o["casas"]["oficial"]["venta"] == 1565.0
    assert dolar.build([{"moneda": "USD", "casa": "blue", "venta": 1585}]) is None, "sin el oficial no se guarda"
    assert dolar.build([{"moneda": "USD", "casa": "oficial", "venta": 0}]) is None and dolar.build({"error": 1}) is None
    from scripts import cruces_dudosos as C
    g = lambda i, n, cat, *stores: {"id": i, "name": n, "category": cat, "brand": None, "offers": [{"store": s} for s in stores]}
    P = C.pares([g("a", "Disco SSD M.2 NVMe 1TB Kingston NV3 Gen4", "almacenamiento", "NET Gaming"),
                 g("b", "Disco SSD Kingston NV3 1TB M.2 NVMe Gen4", "almacenamiento", "Click Gaming"),
                 g("c", "Disco SSD Kingston NV3 2TB M.2 NVMe Gen4", "almacenamiento", "Venex"),          # otro número
                 g("d", "Disco SSD Kingston NV3 1 TB M.2 NVMe Gen4", "almacenamiento", "NET Gaming"),    # misma tienda que «a»
                 g("e", "Placa de video RTX 4060", "placas-de-video", "MEXX"), g("f", "Placa de video RTX 4060 Ti", "placas-de-video", "Venex")])
    got = {(a["id"], b["id"]): s for s, _, a, b in P}
    assert got.get(("a", "b")) == 100 and not any("c" in p for p in got) and ("a", "d") not in got, got
    assert got.get(("e", "f"), 0) < 100, "«4060» y «4060 Ti» pueden aparecer como dudosos, nunca como iguales"
    assert C.norm("Memoria 16 GB Gamer") == "memoria 16gb"
    print("dólar y cruces: OK")


def test_actualizacion_42_mismas_palabras():
    """Act. 42 (5): se unen las ofertas con exactamente las mismas palabras en otro orden (misma categoría, con algún
    número, 4+ palabras). No se unen si cambia una palabra («sin», «Ti», color), si falta un número o si es usado."""
    import build_data as B
    it = lambda n, s, cat="fuentes", p=1000: {"name": n, "store": s, "category": cat, "url": f"https://{s}/{n}", "price_cash": p}
    def same(a, b):
        return len(B.group([a, b])) == 1
    assert same(it("Fuente 550W Thermaltake Litepower", "A"), it("FUENTE THERMALTAKE LITEPOWER 550W", "B"))
    assert same(it("Memoria Ddr5 Sodimm 32 Gb 5600mhz Adata", "A", "memorias-ram"), it("Memoria Adata DDR5 32GB 5600MHz SODIMM", "B", "memorias-ram"))
    assert same(it("Mouse Gamer Trust Qudos RGB GXT900", "A", "mouses"), it("MOUSE TRUST QUDOS RGB GXT900", "B", "mouses")), "«gamer» no cambia el producto"
    assert not same(it("Cooler Raptor 120 sin RGB", "A", "refrigeracion"), it("Cooler Raptor 120 RGB", "B", "refrigeracion")), "«sin» sí cambia"
    assert not same(it("Placa de video Zotac RTX 4060 Ti 8GB", "A", "placas-de-video"), it("Placa de video Zotac RTX 4060 8GB", "B", "placas-de-video"))
    assert not same(it("Mouse Logitech G Pro Superlight Blanco", "A", "mouses"), it("Mouse Logitech G Pro Superlight Black", "B", "mouses"))
    assert not same(it("Teclado Redragon Kumara Rojo", "A", "teclados"), it("Kumara Teclado Redragon Rojo", "B", "teclados")), "sin números no alcanza"
    assert not same(it("Fuente 550W Thermaltake Litepower", "A"), it("FUENTE THERMALTAKE LITEPOWER 550W", "B", "otros")), "otra categoría"
    assert not same(it("Fuente 550W Thermaltake Litepower Usado", "A"), it("FUENTE THERMALTAKE LITEPOWER 550W", "B")), "usado nunca con nuevo"
    assert B.words_key("Memoria 16 GB DDR4 de Kingston") == B.words_key("Kingston DDR4 16GB memoria")
    print("mismas palabras: OK")


def test_actualizacion_43_precio_objetivo():
    """Act. 43: aviso por precio objetivo. Se avisa una vez al llegar al objetivo (aunque los avisos de baja estén
    apagados), no se repite en la corrida siguiente y no se avisa si todavía está por encima."""
    from scripts import notify
    prod = lambda p: [{"id": "p1", "name": "Placa X", "category": "placas-de-video", "offers": [{"store": "S", "price_cash": p, "url": "https://s/x"}]}]
    row = lambda last, tgt, down=False: {"user_id": "u", "email": "a@b.com", "product_id": "p1", "name": "Placa X", "price_ref": 1000,
                                         "last_price": last, "last_cuotas": False, "notify_down": down, "notify_up": False, "notify_cuotas": False, "target_price": tgt}
    m, u = notify.evaluate([row(1000, 900)], prod(890), {})
    ch = m["a@b.com"]["items"][0]["changes"]
    assert [c["type"] for c in ch] == ["objetivo"] and ch[0]["target"] == 900.0 and u == [("u", "p1", 890, False)]
    subj, body = notify.render(m["a@b.com"]["items"], "https://x/")
    assert subj.startswith("Llegó a tu precio objetivo") and "pediste aviso por debajo de $900" in body
    m, u = notify.evaluate([row(890, 900)], prod(890), {})
    assert not m, "ya avisado: no se repite"
    m, u = notify.evaluate([row(1000, 900)], prod(950), {})
    assert not m, "todavía por encima del objetivo (y sin aviso general de bajas)"
    m, u = notify.evaluate([row(1000, 900, down=True)], prod(880), {})
    assert [c["type"] for c in m["a@b.com"]["items"][0]["changes"]] == ["objetivo"], "no se duplica con el aviso de baja"
    m, u = notify.evaluate([row(1000, None, down=True)], prod(880), {})
    assert [c["type"] for c in m["a@b.com"]["items"][0]["changes"]] == ["baja"], "sin objetivo: como siempre"
    r = row(1000, 900); del r["target_price"]
    assert not notify.evaluate([r], prod(890), {})[0], "cuenta sin la columna nueva: no rompe"
    sql = open("data_src/supabase_43_precio_objetivo.sql", encoding="utf-8").read()
    assert "add column if not exists target_price" in sql and "f.target_price" in sql and "to service_role" in sql
    p = open("site/productos.html", encoding="utf-8").read(); f = open("site/producto.html", encoding="utf-8").read() + open("site/js/producto.js", encoding="utf-8").read()
    assert 'id="csi"' in p and "hasCsi" in p and "tgHit" in p and 'id="tg"' in f and "reportLink" in f
    print("precio objetivo: OK")


def test_actualizacion_43_guias_de_precios():
    """Act. 43 (3): páginas de precios por categoría para buscadores. Solo con datos reales: sin stock o con precio
    inusual no cuentan, una categoría con pocos productos no genera página y los nombres se escapan."""
    import tempfile, pathlib, importlib.util
    spec = importlib.util.spec_from_file_location("guias", "scripts/guias.py"); G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)
    def g(i, cat, offers, chg=None):
        d = {"id": f"p{i}", "name": f"Producto <{i}> & co", "category": cat, "offers": offers}
        if chg: d["chg"] = chg
        return d
    o = lambda s, p, **k: dict({"store": s, "price_cash": p, "url": "https://s/x"}, **k)
    groups = [g(i, "fuentes", [o("A", 1000 + i), o("B", 1200 + i)]) for i in range(12)]
    groups += [g(50, "fuentes", [o("A", 1, stock=False), o("B", 5000)]), g(51, "fuentes", [o("C", 2, anom=True)]),
               g(52, "fuentes", [o("A", 900)], chg={"pct": -10.5, "prev": 1005})]
    groups += [g(100 + i, "mouses", [o("A", 10)]) for i in range(3)]          # pocos: sin página
    with tempfile.TemporaryDirectory() as d:
        site = pathlib.Path(d); (site / "data").mkdir()
        (site / "data/products.json").write_text(json.dumps(groups)); (site / "data/meta.json").write_text(json.dumps({"updated": "2026-11-15T03:00:00Z"}))
        (site / "precios-vieja.html").write_text("x")
        G.main(site)
        files = sorted(p.name for p in site.glob("precios-*.html"))
        assert files == ["precios-fuentes.html"], files
        h = (site / "precios-fuentes.html").read_text(encoding="utf-8")
        assert "Precios de fuentes de alimentación en Argentina" in h and "15 de noviembre de 2026" in h
        assert "<b>14</b> fuentes" in h, "13 con precio válido + 1 con baja; el de precio inusual no cuenta"
        assert ">Producto &lt;1&gt; &amp; co</a>" in h and "<1></a>" not in h and "</script><" not in h.split("ld+json")[1].split("</head>")[0][:-10].replace("</script>\n", ""), "nombres escapados"
        assert "arrancan en <b>$900</b>" in h and "▼ 10,5%" in h and 'href="producto-p52.html"' in h
        assert ">$1<" not in h and ">$2<" not in h, "sin stock o precio inusual no se muestran como mejor precio"
        assert 'rel="canonical" href="https://kyranohard.com.ar/precios-fuentes.html"' in h and "application/ld+json" in h
        sm = (site / "sitemap-guias.xml").read_text()
        assert sm.count("<url>") == 1 and "precios-fuentes.html" in sm and "<lastmod>2026-11-15</lastmod>" in sm
    assert "sitemap-guias.xml" in open("site/sitemap.xml").read() and "site/precios-*.html" in open(".gitignore").read()
    assert "scripts/guias.py" in open(".github/workflows/actualizar.yml").read()
    print("guías de precios: OK")


def test_actualizacion_44_celular():
    """Act. 44: versión para celular. Primera página rápida de Productos (_inicio.json) en el mismo orden que la página,
    números por categoría para Comparar, y lo básico de celular en todas las páginas sin cambiar la PC."""
    import re, pathlib, tempfile
    o = lambda s, p, **k: dict({"store": s, "price_cash": p}, **k)
    g = lambda i, cat, offs, **k: dict({"id": f"p{i}", "name": f"P{i}", "category": cat, "offers": offs}, **k)
    groups = [g(1, "mouses", [o("A", 500)]),
              g(2, "placas-de-video", [o("A", 900, stock=True, k="a2"), o("B", 950)], image="x.jpg"),
              g(3, "placas-de-video", [o("A", 800, stock=True), o("C", 990)], image="x.jpg"),           # mismo puntaje que 2 pero más barata
              g(4, "placas-de-video", [o("A", 700, anom=True, stock=True)], image="x.jpg"),  # precio inusual: baja 30
              g(5, "procesadores", [o("A", 100, stock=True)], chg={"pct": -5}, image="x.jpg"),
              g(6, "mouses", [])]                                                          # sin ofertas: no cuenta
    hist = {"a2": [[1, 2]]}
    ini = bd.inicio_file(groups, hist, {"todos": 6})
    assert set(ini) == {"v", "t", "n", "cc", "g"} and ini["n"] == 5 and ini["t"] == {"todos": 6}   # act. 55: sin "h"
    assert ini["cc"] == {"mouses": 1, "placas-de-video": 3, "procesadores": 1}
    ids = [x["id"] for x in ini["g"]]
    assert ids.index("p3") < ids.index("p2"), "con el mismo puntaje va primero el más barato"
    assert ids.index("p2") < ids.index("p4") and "p6" not in ids, ids
    assert len(bd.inicio_file([g(i, "mouses", [o("A", i + 1)]) for i in range(80)], {}, {})["g"]) == bd.INICIO_N
    parts = bd.category_files(groups, hist)
    assert parts["placas-de-video"]["t"]["cc"]["placas-de-video"] == 3 and parts["mouses"]["t"]["cc"]["mouses"] == 2
    with tempfile.TemporaryDirectory() as d:
        bd.write_categories(groups, hist, d)
        assert (pathlib.Path(d) / "cat/_inicio.json").exists() and (pathlib.Path(d) / "cat/.gitignore").read_text() == "*.json\n"
    # mismos pesos que la página
    w = re.search(r"const W=\{([^}]*)\}", open("site/productos.html", encoding="utf-8").read())
    if w:
        js = dict((k.strip().strip('"'), int(v)) for k, v in (x.split(":") for x in w.group(1).split(",")))
        assert js == bd.REL_W, (js, bd.REL_W)
    # todas las páginas: viewport para celular sin bloquear el zoom, colores de la barra del celular
    pages = list(pathlib.Path("site").glob("*.html"))
    for p in pages:
        s = p.read_text(encoding="utf-8")
        if p.name.startswith("precios-"):
            continue
        assert "viewport-fit=cover" in s and "user-scalable" not in s and "maximum-scale" not in s, p.name
    css = "".join(p.read_text(encoding="utf-8") for p in pathlib.Path("site/css").glob("*.css"))
    assert "-webkit-tap-highlight-color:transparent" in css and "touch-action:manipulation" in css
    assert re.search(r"@media \(pointer:coarse\)\{input[^}]*font-size:16px", css), "sin zoom al escribir en iPhone"
    assert "env(safe-area-inset-bottom" in css
    # ningún :hover suelto (en celular queda «pegado»): todos dentro de @media (hover:hover) and (pointer:fine)
    def loose_hover(src):
        src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
        out, stack, pre = [], [], ""
        for ch in src:
            if ch == "{":
                if pre.strip().startswith("@media"):
                    stack.append("hover:hover" in pre.replace(" ", ""))
                else:
                    if ":hover" in pre and not any(stack):
                        out.append(pre.strip()[:60])
                    stack.append(False)
                pre = ""
            elif ch == "}":
                stack and stack.pop(); pre = ""
            else:
                pre += ch
        return out
    for p in list(pathlib.Path("site/css").glob("*.css")) + pages:
        s = p.read_text(encoding="utf-8")
        blocks = re.findall(r"<style[^>]*>(.*?)</style>", s, re.S) if p.suffix == ".html" else [s]
        for b in blocks:
            assert not loose_hover(b), (p.name, loose_hover(b)[:3])
    pr = open("site/productos.html", encoding="utf-8").read()
    assert 'id="fdone"' in pr and 'id="fbg"' in pr and "data/cat/_inicio.json" in pr and "iniOk()" in pr
    cm = open("site/comparar.html", encoding="utf-8").read()
    assert "data/cat/${encodeURIComponent(cat)}.json" in cm and "loadFull()" in cm
    print("celular: OK")


def test_actualizacion_45_auditoria():
    """Act. 45: fotos rotas de Venex, precios de tiendas que no responden, categorías, tema claro/oscuro, lista
    compartida, vigilancia diaria y escáner de seguridad."""
    import datetime as dt, re, pathlib
    from scrapers.common import fix_category, is_service
    # fotos: las de Venex sin extensión (rotas en la tienda) se descartan; las demás siguen
    assert bd.good_image("https://www.venex.com.ar/products_images/thumb/1787685744_motherboard_asus_prime_b840m-r_am5_ddr5_1png") is None
    assert bd.good_image("https://www.venex.com.ar/products_images/thumb/1646325485_asas.jpg")
    assert bd.good_image("https://s3-sa-east-1.amazonaws.com/saasargentina/uKWkiykuobcr4dpGDfh9/miniatura"), "otras tiendas sin extensión sí andan"
    offs = [{"store": "Venex", "image": "https://www.venex.com.ar/x/abcpng"}, {"store": "Maximus", "image": "https://www.maximus.com.ar/a.jpg"}]
    assert bd.pick_image(offs)[0] == "https://www.maximus.com.ar/a.jpg"
    # categorías
    assert fix_category("Cámara Web Logitech C920s Pro Full HD", "otros") == "perifericos"
    assert fix_category("Video Pny Quadro RTX A1000 8GB", "otros") == "placas-de-video"
    assert fix_category("VGA PNY QUADRO RTX PRO 4000 Blackwell 24Gb GDDR7", "otros") == "placas-de-video"
    assert fix_category("Usb 128g Ki Dt Exodia 3.0 Red", "otros") == "almacenamiento"
    assert fix_category("Usb Hub 4 puertos", "otros") != "almacenamiento"
    assert is_service("ASESORAMIENTO TECNICO") and not is_service("Asus Prime B840M")
    # antigüedad de las tiendas que no responden
    now = dt.datetime(2026, 11, 22, 12, tzinfo=dt.timezone.utc)
    st = {"ok": True}; assert bd.staleness(st, None, now) is None and st["last_ok"].startswith("2026-11-22T12:00")
    st = {"ok": False, "count": 5}; assert bd.staleness(st, "2026-11-21T12:00+00:00", now) is None and st["dias"] == 1.0
    st = {"ok": False, "count": 5}; assert bd.staleness(st, "2026-11-18T19:36+00:00", now) == "vieja" and st["last_ok"] == "2026-11-18T19:36+00:00"
    st = {"ok": False, "count": 5}; assert bd.staleness(st, "2026-11-10T00:00+00:00", now) == "ocultar" and st["oculta_por_antiguedad"]
    # act. 50: sin ninguna lectura buena registrada, el precio no cuenta como mejor precio (no se oculta: no hay fecha)
    st = {"ok": False, "count": 0}; assert bd.staleness(st, None, now) == "vieja" and "last_ok" not in st and st["sin_fecha"]
    G = [{"offers": [{"store": "A", "price_cash": 50}, {"store": "B", "price_cash": 60}]},
         {"offers": [{"store": "A", "price_cash": 70}]}]
    assert bd.demote_stale(G, {"A"}) == 1
    assert [o["store"] for o in G[0]["offers"]] == ["B"] and G[0]["old_offers"][0]["store"] == "A"
    assert G[1]["offers"][0]["store"] == "A" and "old_offers" not in G[1], "si es la única tienda, se mantiene (con su antigüedad)"
    seed = json.loads(open("data_src/ultima_lectura.json", encoding="utf-8").read())
    assert all(re.match(r"\d{4}-\d\d-\d\dT", v) for k, v in seed.items() if not k.startswith("_"))
    lo = bd.load_last_ok(meta_path="/no/existe", seed_path="data_src/ultima_lectura.json")
    assert "_nota" not in lo and "Venex" in lo
    # tema claro / oscuro: cada bloque oscuro vale también con el botón
    for f in ["site/css/layout.css", "site/css/shared.css", "site/tiendas.html", "site/armar.html"]:
        s = open(f, encoding="utf-8").read()
        for m in re.finditer(r"@media\s*\(prefers-color-scheme:\s*dark\)\s*\{", s):
            assert s[m.end():m.end() + 8] == "/*tema*/", f
        assert ":root[data-theme=dark]" in s, f
    pages = [p for p in pathlib.Path("site").glob("*.html")]
    for p in pages:
        assert 'localStorage.getItem("tema")' in p.read_text(encoding="utf-8"), p.name
    lay = open("site/js/layout.js", encoding="utf-8").read()
    assert 'id="thbtn"' in lay and 'localStorage.setItem("tema"' in lay and '"salida-" + h' in lay
    pr = open("site/productos.html", encoding="utf-8").read()
    assert "function bestPair(" in pr and 'u.get("compartida")' in pr and "https://wa.me/?text=" in pr
    # procesos de GitHub
    vg = open(".github/workflows/vigilancia.yml", encoding="utf-8").read()
    assert "node vigilar.js" in vg and "issues: write" in vg and pathlib.Path("calidad/vigilar.js").exists()
    sg = open(".github/workflows/seguridad.yml", encoding="utf-8").read()
    assert "google/osv-scanner-action/.github/workflows/osv-scanner-reusable.yml@v2.7.1" in sg and "security-events: write" in sg
    print("auditoría 45: OK")


def test_actualizacion_46_confiabilidad():
    """Act. 46, etapa 0: placa madre publicada como RAM, despertador de la actualización."""
    from scrapers.common import fix_category
    assert fix_category("Board Asus Prime A520m-k / Am4 / DDR4 64 GB 90mb0tvq-mcaayo Negro", "memorias-ram") == "motherboards"
    assert fix_category("Memoria Kingston Fury 16GB DDR4", "memorias-ram") == "memorias-ram"
    d = open(".github/workflows/despertador.yml", encoding="utf-8").read()
    # act. 47: la lógica pasó a scripts/despertador.sh (umbral configurable, 6 h por defecto, y modo simulación)
    sh = open("scripts/despertador.sh", encoding="utf-8").read()
    assert "actions: write" in d and "scripts/despertador.sh" in d
    assert "gh workflow run actualizar.yml" in sh and "UMBRAL_HORAS:-6" in sh and "SIMULAR" in sh
    a = open(".github/workflows/actualizar.yml", encoding="utf-8").read()
    assert "workflow_dispatch" in a, "el despertador necesita poder arrancar la actualización"
    for f in ["site/encontra.html", "site/armado.html"]:
        assert 'id="usedc"' in open(f, encoding="utf-8").read(), f
    print("confiabilidad 46: OK")


def test_actualizacion_46_conectadas():
    """Act. 46, etapa 1: pregunta rápida del inicio, recomendaciones por enlace, armados conectados."""
    idx = open("site/index.html", encoding="utf-8").read()
    assert 'action="encontra.html"' in idx and 'name="uso"' in idx and 'name="res"' in idx and 'name="b"' in idx and 'name="ver" value="1"' in idx
    en = open("site/encontra.html", encoding="utf-8").read()
    assert 'q.get("uso")' in en and "function shareUrl()" in en and "BT.actionsH(c.parts" in en and "BT.cmpH(pt)" in en and "js/buildtools.js" in en
    ar = open("site/armado.html", encoding="utf-8").read()
    assert "BT.actionsH([...A.shared,...own]" in ar and "BT.cmpH(p)" in ar and "js/buildtools.js" in ar
    am = open("site/armar.html", encoding="utf-8").read()
    assert 'localStorage.setItem("armar_anterior"' in am and "Volver a mi armado anterior" in am
    print("herramientas conectadas 46: OK")


def test_actualizacion_46_celular():
    """Act. 46, etapa 2: celular a la par (tarjetas en Comparar y en precios, «Ver más»), paridad, reintento de publicación."""
    cm = open("site/comparar.html", encoding="utf-8").read()
    assert "function cards(cmp,rows)" in cm and "${cards(cmp,rows)}" in cm and ".tw{display:none}.ctm{display:block}" in cm
    det = open("site/js/detail.js", encoding="utf-8").read()
    assert 'class="tw2 offt"' in det and 'data-l="Efectivo / transf."' in det and 'class="go"' in det
    css = open("site/css/layout.css", encoding="utf-8").read()
    assert ".offt tr{display:grid" in css and ".mcol:not(.open)>.mhide{display:none!important}" in css and ".mmore-btn{display:none}" in css
    assert 'class="qtw offt"' in open("site/productos.html", encoding="utf-8").read()
    ar = open("site/armado.html", encoding="utf-8").read()
    assert 'class="shop shopi mcol"' in ar and ".shopi>div:not(.mhide),.shopi>.mhide>div{" in ar
    assert 'class="st mcol"' in open("site/tiendas.html", encoding="utf-8").read()
    assert "[data-mmore]" in open("site/js/layout.js", encoding="utf-8").read()
    par = open("calidad/paridad.js", encoding="utf-8").read()
    for s in ["[360, 800", "[390, 844", "[430, 932", "[768, 1024", "[1366, 768", "[1920, 1080", "[2560, 1440"]:
        assert s in par, s
    assert "node paridad.js" in open(".github/workflows/calidad.yml", encoding="utf-8").read()
    act = open(".github/workflows/actualizar.yml", encoding="utf-8").read()
    assert "id: deploy2" in act and "steps.deploy.outcome == 'failure'" in act
    print("celular 46: OK")


def test_actualizacion_47_quantum():
    """Quantum Hardstore (Tiendanube): solo listados que su robots.txt permite, ficha cargada y OUTLET separado."""
    import build_data
    from scrapers import tiendanube as tn
    base, paths = tn.TN_STORES["Quantum Hardstore"]
    assert base == "https://quantumhardstore.com" and isinstance(paths, tuple) and "/componentes/" in paths
    prohibidos = ("/admin/", "/account/", "/checkout/", "/comprar/", "/search/", "/envio/")
    assert not any(p.startswith(x) for p in paths for x in prohibidos)
    st = json.load(open("site/data/stores.json"))["stores"]["Quantum Hardstore"]
    assert st["site"] == base and st["integration"] == "completa" and [r["source"] for r in st["reputation"]] == ["Google Maps"]   # 21/12: ficha verificada
    chunk = ('<div><span data-priceraw-without-shipping="7500000"></span><script type="application/ld+json">' +
             json.dumps({"@type": "Product", "name": "MSI | RTX 3070 VENTUS 3X 8GB (OUTLET)", "sku": "Q1",
                         "offers": {"price": "100000", "priceCurrency": "ARS", "availability": "https://schema.org/InStock",
                                    "url": base + "/productos/msi-rtx-3070/"}}) + "</script></div>")
    p = tn.parse(chunk, "Quantum Hardstore")[0]
    assert p["price_cash"] == 75000 and p["price_list"] == 100000 and p["stock"] is True
    assert build_data._USED.search(p["name"])
    from scrapers.common import canon_category as cc
    assert cc("Gigabyte | P650B 650W 80 Plus Bronze (OUTLET)") == cc("EVGA | 1000W GQ 80+ GOLD") == "fuentes"
    assert cc("Kingston 4GB 2666Mhz KVR 4 (OUTLET)") == "memorias-ram"
    assert cc("Gabinete Kolink con fuente 600W 80 Plus") in ("fuentes", "gabinetes")      # sin cambios: reglas previas
    assert cc("Monitor 27 165Hz") == "monitores" and cc("Soporte GPU estándar (72mm-120mm)") == "otros"


def test_actualizacion_47_mercadolibre_sin_secretos():
    """Mercado Libre (etapa 4): sin secretos no hace ningún pedido; con secretos usa la API oficial y no lo publica aún."""
    from scrapers import mercadolibre as ml, SCRAPERS
    assert "Mercado Libre" not in SCRAPERS, "no se conecta al comparador hasta que el dueño lo autorice"
    class NoRed:
        def __getattr__(self, k):
            raise AssertionError("sin secretos no debe haber red")
    r = ml.leer(["Ryzen 5 7600"], env={}, http=NoRed())
    assert r["productos"] == [] and "ML_CLIENT_ID" in r["motivo"] and "ML_REFRESH_TOKEN" in r["motivo"]
    class Resp:
        def __init__(self, code, d): self.status_code, self._d = code, d
        def json(self): return self._d
    pedidos = []
    class Falso:
        def post(self, url, data, timeout):
            pedidos.append(url); assert data["grant_type"] == "refresh_token"
            return Resp(200, {"access_token": "A", "refresh_token": "R2"})
        def get(self, url, params=None, headers=None, timeout=None):
            pedidos.append(url); assert headers == {"Authorization": "Bearer A"}
            if url.endswith("/products/search"):
                return Resp(200, {"results": [{"id": "MLA123", "name": "Procesador AMD Ryzen 5 7600"}]})
            return Resp(200, {"results": [{"item_id": "MLA9", "price": 300000, "currency_id": "ARS", "condition": "new"},
                                          {"item_id": "MLA8", "price": 250000, "currency_id": "ARS", "condition": "used"},
                                          {"item_id": "MLA7", "price": 280000, "currency_id": "ARS", "condition": "new"}]})
    env = {"ML_CLIENT_ID": "1", "ML_CLIENT_SECRET": "s", "ML_REFRESH_TOKEN": "R1"}
    r = ml.leer(["Ryzen 5 7600"], env=env, http=Falso(), dormir=lambda s: None)
    p = r["productos"][0]
    assert p["item_id"] == "MLA7" and p["price_list"] == 280000 and r["nuevo_refresh"] == "R2" and r["motivo"] is None
    assert p["url"] == "https://www.mercadolibre.com.ar/p/MLA123" and len(pedidos) == 3
    # ninguna clave en archivos del repositorio ni de la web
    import pathlib, re
    for f in list(pathlib.Path("site").rglob("*.js")) + list(pathlib.Path("site").rglob("*.html")) + [pathlib.Path("scrapers/mercadolibre.py")]:
        assert not re.search(r"APP_USR-\d|TG-[0-9a-f]{20}", f.read_text(encoding="utf-8", errors="ignore")), f


def test_actualizacion_47_notebooks_peso_y_bateria():
    """Etapa 5: peso y batería de notebooks desde la descripción de la tienda, marcados como dato de la tienda."""
    from scrapers import descspecs as ds
    t = "Procesador Ryzen 7\nPeso: 1,65 kg\nPeso del cargador: 0,4 kg\nBatería: 3 celdas, 54 Wh\nAutonomía: hasta 10 horas"
    f = ds.parse_desc(t, "notebooks")
    assert f["peso"] == {"v": 1.65, "u": "kg"} and f["bateria_wh"] == {"v": 54, "u": "Wh"} and f["bateria_celdas"] == {"v": 3}
    assert "autonomia_h" not in f                                         # la autonomía de marketing no se toma
    assert ds.parse_desc("Peso aproximado 1800 g\nBateria 4 cell 70Whr", "notebooks")["peso"]["v"] == 1.8
    assert ds.parse_desc("Peso con embalaje: 3 kg", "notebooks") == {}    # peso de la caja, no de la notebook
    assert ds.parse_desc("Batería 5000 mAh", "notebooks") == {}           # mAh no es comparable: no se convierte
    assert ds.parse_desc("Peso: 25 kg", "notebooks") == {}                # fuera de rango
    # 1) notebook SIN ficha: se arma una con lo que dice la tienda (aunque sea un solo dato)
    g1 = {"id": "nb1", "name": "Notebook X", "category": "notebooks", "offers": [{"store": "Dinobyte", "url": "u1"}]}
    # 2) notebook CON ficha de Compragamer: solo se completa lo que falta, sin pisar el peso de la ficha
    g2 = {"id": "nb2", "name": "Notebook Y", "category": "notebooks", "spec": "PN2",
          "offers": [{"store": "Compragamer", "url": "c2"}, {"store": "Max Tecno", "url": "u2"}]}
    base = {"PN2": {"n": "Notebook Y", "s": "Compragamer", "f": {"peso": {"v": 1.7, "u": "kg"}}, "miss": ["bateria_wh", "autonomia_h"]}}
    items = [{"url": "u1", "desc": "Peso: 2,1 kg"}, {"url": "u2", "desc": "Peso: 1,9 kg\nBatería 60 Wh"}]
    out, st = ds.refresh([g1, g2], items, today="2026-11-23", specs_by_key=base)
    assert g1["spec"] == "ds:nb1" and out["ds:nb1"]["f"]["peso"]["v"] == 2.1 and out["ds:nb1"]["f"]["peso"]["l"] == "pend"
    assert out["ds:nb1"]["miss"] == ["bateria_wh"]
    f2 = base["PN2"]["f"]
    assert f2["peso"] == {"v": 1.7, "u": "kg"}, "nunca se pisa la ficha de Compragamer"
    assert f2["bateria_wh"]["v"] == 60 and f2["bateria_wh"]["s"] == "Max Tecno" and "no es del fabricante" in f2["bateria_wh"]["n"]
    assert base["PN2"]["miss"] == ["autonomia_h"] and st["notebooks_completadas"] == 1 and st["vinculadas"] == 1
    # las tiendas guardan la descripción de notebooks (antes solo de periféricos)
    from scrapers import goldentech
    it = {"type": "simple", "name": "Notebook Lenovo IdeaPad 15", "permalink": "https://x/nb", "is_in_stock": True,
          "prices": {"price": "100000000", "regular_price": "100000000", "currency_minor_unit": 2},
          "categories": [{"name": "Notebooks"}], "description": "<ul><li>Peso: 1,6 kg</li></ul>"}
    p = goldentech.parse([it], "Max Tecno")[0]
    assert p["category"] == "notebooks" and "Peso: 1,6 kg" in p["desc"]
    js = open("site/js/compare.js", encoding="utf-8").read()
    assert 'C.sf(it.g, "bateria_wh")' in js and "get: () => ND }," not in js.split('id: "bat"')[1][:400]


def test_actualizacion_47_cuotas_tiendanube_datos():
    """Tiendanube sin cuotas dibujadas en la tarjeta (Quantum): se leen de installments_data; gana sin interés."""
    from scrapers import tiendanube as tn
    inst = {"Pagos Personalizados": {"1": {"installment_value": 1000, "interest": 0, "without_interests": True}},
            "Mercado Pago": {"3": {"installment_value": 333.33, "interest": 0, "without_interests": True},
                             "12": {"installment_value": 83.33, "interest": 0, "without_interests": True},
                             "18": {"installment_value": 100.5, "interest": 0.8, "without_interests": False}}}
    esc = json.dumps(inst).replace('"', '\\"')                       # así viene: JSON dentro de un texto JSON
    chunk = '<div data-variants="[{&quot;installments_data&quot;:&quot;' + esc.replace('"', "&quot;") + '&quot;}]">'
    assert tn.cuotas_of(chunk) == "12 cuotas sin interés de $ 83"
    solo_con_interes = {"MP": {"6": {"installment_value": 200, "interest": 0.3, "without_interests": False}}}
    esc = json.dumps(solo_con_interes).replace('"', '\\"').replace('"', "&quot;")
    assert tn.cuotas_of('installments_data&quot;:&quot;' + esc + '&quot;') == "6 cuotas de $ 200"
    assert tn.cuotas_of("<div>sin datos</div>") is None


def test_actualizacion_47_armytech_raiz():
    """Armytech: se lee la categoría raíz (todo el catálogo); si da poco, se vuelve a los listados por categoría."""
    from scrapers import armytech as at
    pedidos = []
    def falso(n_raiz):
        def get(url):
            pedidos.append(url)
            return url
        def parse(url):
            if "/2-productos" in url:
                pg = int(url.split("page=")[1]) if "page=" in url else 1
                return [{"store_id": f"r{pg}-{i}"} for i in range(n_raiz)] if pg <= 2 else []
            return [{"store_id": url}] if "page=" not in url else []
        return get, parse
    g0, p0 = at.get, at.parse
    try:
        at.get, at.parse = falso(60)
        out = at.scrape()
        assert len(out) == 120 and all("/2-productos" in u for u in pedidos), "con la raíz alcanza"
        pedidos.clear(); at.get, at.parse = falso(5)
        out = at.scrape()
        assert len(out) == 10 + len(at.LISTINGS) and any("/405-hardware" in u for u in pedidos), "respaldo por categoría"
    finally:
        at.get, at.parse = g0, p0


def test_actualizacion_47_icecat_notebooks():
    """Icecat también para notebooks: peso (kg) y batería (Wh) del fabricante; categoría de Icecat obligatoria."""
    from scrapers import icecat as ic
    def resp(cat, peso, peso_u, wh):
        return {"data": {"GeneralInfo": {"Category": {"Name": {"Value": cat}}, "Title": "Lenovo ThinkPad E14 Gen 7",
                                         "IcecatId": 1, "BrandPartCode": "21SY002UAC", "Brand": "Lenovo"},
                         "FeaturesGroups": [{"Features": [
                             {"Feature": {"ID": "94", "Measure": {"Signs": {"_": peso_u}}}, "Value": peso},
                             {"Feature": {"ID": "8519", "Measure": {"Signs": {"_": "Wh"}}}, "Value": wh}]}]}}
    f, info = ic.parse(resp("Ordenadores portátiles", "1.34", "kg", "48"), "notebooks")
    assert f == {"peso": {"v": 1.34, "u": "kg"}, "bateria_wh": {"v": 48, "u": "Wh"}} and info["pn"] == "21SY002UAC"
    f, _ = ic.parse(resp("Ordenadores portátiles", "1630", "g", "48"), "notebooks")
    assert f["peso"] == {"v": 1.63, "u": "kg"}
    f, _ = ic.parse(resp("Ordenadores portátiles", "40", "kg", "999"), "notebooks")
    assert f == {}                                                    # fuera de rango: no se usa
    assert ic.parse(resp("Monitores", "1.3", "kg", "48"), "notebooks")[0] is None   # otra categoría en Icecat
    assert "21SY002UAC" in ic.codes("Notebook Lenovo Thinkpad E14 Gen 7 21SY002UAC 16 GB")
    assert ic.WANTED["notebooks"] == ("peso", "bateria_wh")


def test_actualizacion_47_icecat_corte_de_red():
    """Un corte de red en Icecat termina la corrida de Icecat sin perder lo ya vinculado (antes rompía toda la etapa)."""
    import tempfile
    from scrapers import icecat as ic, common
    class S:
        def get(self, url, timeout):
            raise TimeoutError("read timed out")
    s0 = common._session
    try:
        common._session = S()
        f = ic._http_fetch("u")
        ic.DELAY, d0 = 0, ic.DELAY
        try:
            f("Lenovo", "21SY002UAC")
            assert False, "debía cortar"
        except ic._Stop as e:
            assert "no respondió" in str(e)
        finally:
            ic.DELAY = d0
    finally:
        common._session = s0
    calls = []
    def fetch(brand, code):
        calls.append(code)
        if len(calls) == 1:
            return "ok", {"data": {"GeneralInfo": {"Category": {"Name": {"Value": "Ordenadores portátiles"}}, "IcecatId": 7},
                                   "FeaturesGroups": [{"Features": [{"Feature": {"ID": "94", "Measure": {"Signs": {"_": "kg"}}}, "Value": "1.5"}]}]}}
        raise ic._Stop("Icecat no respondió: ReadTimeout")
    gs = [{"name": "Notebook Lenovo 21SY002UAC", "category": "notebooks", "offers": [1, 2]},
          {"name": "Notebook HP 9X8Y7Z6A", "category": "notebooks", "offers": [1]}]
    with tempfile.TemporaryDirectory() as d:
        items, st = ic.refresh(gs, d, fetch=fetch, today="2026-11-24")
    assert gs[0]["spec"] == "ic:7" and items["ic:7"]["f"]["peso"]["v"] == 1.5 and st["ok"] is False


def test_actualizacion_49_mym():
    """MyM Computación: ItemList JSON-LD del listado (precio contado, stock, código de barras) y categoría de la tienda."""
    from scrapers import mym, SCRAPERS
    h = open("tests/fixtures/mym.html", encoding="utf-8").read()
    it = mym.parse(h, "almacenamiento")
    assert len(it) == 2 and mym.total_of(h) == 12
    a, b = it
    assert a["store"] == "MyM Computación" and a["price_cash"] == 54650 and a["price_list"] is None and a["stock"] is True
    assert a["store_sku"] == "6974202725693" and a["category"] == "almacenamiento" and a["url"].startswith("https://mymcomputacion.com/")
    assert b["stock"] is False
    assert mym.parse(h.replace("54650.00", "x"), "almacenamiento")[0]["name"] != a["name"], "sin precio válido no entra"
    cpu = h.replace("Almacenamiento Disco Solido SSD NVMe Hiksemi 128GB", "Procesador Amd Ryzen 5 3500X Sin Video - Sin Cooler")
    assert mym.parse(cpu, "procesador")[0]["category"] == "procesadores", "«Sin Cooler» no lo manda a refrigeración"
    assert "MyM Computación" in SCRAPERS
    st = json.load(open("site/data/stores.json"))["stores"]["MyM Computación"]
    assert st["site"] == "https://mymcomputacion.com" and st["integration"] == "completa"
    prohib = ("?filter=", "?search=", "?orden=")
    assert not any(x in c for c in mym.CATS for x in prohib)


def test_actualizacion_50_agrupacion():
    """Jueces: DDR4 y DDR5 / 8 y 16 GB / variantes de mother no se mezclan; la misma placa de video no se reparte en fichas."""
    import build_data as bd
    def it(store, name, price, cat, pn=None):
        return {"store": store, "name": name, "url": f"https://{store.lower().replace(' ', '')}.ar/{abs(hash(name)) % 10**8}",
                "price_cash": price, "price_list": None, "stock": True, "sku": None, "pn": pn, "image": None, "category": cat,
                "cuotas": None, "rating": None, "prev_cash": None}
    items = [
        it("A", "Motherboard Gigabyte B760M D3HP DDR4 LGA1700", 160000, "motherboards", "B760MD3HPDDR4X"),
        it("B", "Mother Gigabyte B760M D3HP", 200000, "motherboards", "B760MD3HPDDR4X"),           # puente sin DDR
        it("C", "Motherboard Gigabyte B760M D3HP DDR5 LGA1700", 230000, "motherboards", "B760MD3HPDDR4X"),
        it("D", "MOTHER GIGABYTE (LGA1700) B760M D2H DDR4", 170000, "motherboards", "B760MD3HPDDR4X"),
        it("A", "Memoria RAM Hiksemi Sword RGB 8GB DDR4 3200MHz", 30000, "memorias-ram", "HSCSWORD8"),
        it("B", "Memoria RAM Hiksemi Sword RGB 16GB DDR4 3200MHz", 55000, "memorias-ram", "HSCSWORD8"),
        it("A", "Placa de Video MSI GeForce RTX 5070 Ti 16G SHADOW 3X OC GDDR7", 2400000, "placas-de-video"),
        it("B", "Placa de Video MSI RTX 5070 Ti Shadow 3X OC 16GB", 2350000, "placas-de-video"),
        it("C", "MSI Shadow 3X OC GeForce RTX 5070 Ti 16 GB GDDR7 Placa de video", 2390000, "placas-de-video"),
        it("D", "Placa de Video MSI RTX 5070 Ti Ventus 3X OC 16GB", 2300000, "placas-de-video"),      # otra línea: aparte
        it("E", "Placa de Video MSI RTX 5070 Ti Shadow 3X 16GB", 2310000, "placas-de-video"),         # sin «OC»: aparte
    ]
    gs = bd.build(items)
    def group_of(store, frag):
        return next(g for g in gs if any(o["store"] == store and frag in o["url"] or False for o in g["offers"]) or
                    any(o["store"] == store for o in g["offers"]) and frag.lower() in g["name"].lower())
    mobos = [g for g in gs if g["category"] == "motherboards"]
    for g in mobos:
        stores = {o["store"] for o in g["offers"]}
        assert not ({"A", "C"} <= stores), "DDR4 y DDR5 nunca en la misma ficha"
        assert not ({"A", "D"} <= stores), "D3HP y D2H nunca en la misma ficha"
    rams = [g for g in gs if g["category"] == "memorias-ram"]
    assert len(rams) == 2 and all(len(g["offers"]) == 1 for g in rams), "8 GB y 16 GB separadas"
    gpus = sorted((g for g in gs if g["category"] == "placas-de-video"), key=lambda g: -len(g["offers"]))
    assert len(gpus[0]["offers"]) == 3 and {o["store"] for o in gpus[0]["offers"]} == {"A", "B", "C"}, [g["name"] for g in gpus]
    assert len(gpus) == 3
    assert bd.ddr_of("Motherboard LGA1700 Msi Pro H610M-G D5") == "ddr5" and bd.ram_total_gb("Kit 2x16GB DDR5") == 32
    assert bd.mobo_variant("MOTHER ASUS (LGA1700) PRIME B760M-A D4") == bd.mobo_variant("Mother ASUS PRIME B760M-A DDR5") == "b760m|a"
    # los ids viejos de las fichas unidas quedan como alias del nuevo
    assert set(bd.ALIASES.values()) <= {g["id"] for g in gs} and not (set(bd.ALIASES) & {g["id"] for g in gs})
    out, n = bd.merge_gpu_dupes([[items[6]], [items[7]], [items[9]]])
    assert n == 1 and len(out) == 2 and len(out[0]) == 2, "dos fichas del mismo modelo exacto se unen; la Ventus no"


def test_actualizacion_50_datos():
    """Jueces: batería genérica 99,9 Wh, accesorios fuera de notebooks/monitores/procesadores, Logg al peso,
    cambios < 1 % no se anuncian, tienda sin fecha de lectura deja de ser mejor precio, orden por stock confirmado."""
    import build_data as bd
    from scrapers import descspecs as ds, logg
    from scrapers.common import fix_category as fc
    assert "bateria_wh" not in ds.parse_desc("Batería: 4 celdas 99,9 Wh", "notebooks")
    assert ds.parse_desc("Batería: 4 celdas 90 Wh", "notebooks")["bateria_wh"]["v"] == 90
    assert fc("BASE COOLER TRUST CYCLONE STAND NOTEBOOK", "notebooks") == "accesorios"
    assert fc("Grasa Siliconada Pastermax Para CPU", "procesadores") == "accesorios"
    assert fc("Soporte Monitor Brazo Gas 17-32", "monitores") == "accesorios"
    assert fc("Notebook Lenovo IdeaPad Slim 3 Ryzen 5 7520U 8GB 512GB", "notebooks") == "notebooks"
    assert fc("Funda para Macbook Air 13", "perifericos") == "perifericos"
    assert logg._peso(109999.01045) == 109999.0
    g = {"offers": [{"k": "a", "store": "A", "price_cash": 1000, "stock": True}, {"k": "b", "store": "B", "price_cash": 900, "stock": None}]}
    hist = {"a": [["2026-11-20", 1003], ["2026-11-26", 1000]], "b": [["2026-11-20", 1000], ["2026-11-26", 900]]}
    bd.annotate_changes([g], hist, "2026-11-27")
    assert g["offers"][0]["store"] == "A", "primero la de stock confirmado aunque sea más cara"
    assert "chg" not in g["offers"][0] and g["offers"][1]["chg"]["pct"] == -10.0, "0,3 % no se anuncia; 10 % sí"


def test_actualizacion_51_cambios_reales():
    import build_data as bd
    # pico de un día: 188.000 durante semanas, 345.620 un día, vuelve a 188.810 → no es «bajó 45 %»
    s = [["2026-10-20", 188000], ["2026-11-10", 188000], ["2026-11-20", 345620], ["2026-11-21", 188810]]
    assert not bd.real_change(s)
    # vaivén: 131.000 semanas, 234.747 unos días, 138.493 → vuelta al precio habitual
    s = [["2026-11-01", 131000], ["2026-11-08", 131500], ["2026-11-15", 234747], ["2026-11-19", 138493]]
    assert not bd.real_change(s)
    # serie que alterna (Nickhard): 154.704 / 182.000 / 118.300 / 119.600 / 102.443 / 184.000 / 102.128 → no se anuncia
    s = [["2026-11-24", 154704], ["2026-11-24", 182000], ["2026-11-24", 118300], ["2026-11-25", 119600],
         ["2026-11-26", 102443], ["2026-11-26", 119600], ["2026-11-27", 184000], ["2026-11-28", 102128]]
    assert not bd.real_change(s)
    # una suba al día siguiente de otro cambio sí cuenta
    assert bd.real_change([["2026-10-22", 120000], ["2026-10-22", 100000], ["2026-10-23", 110000]])
    # baja genuina que se sostiene: sí se anuncia
    s = [["2026-10-25", 200000], ["2026-11-05", 200000], ["2026-11-19", 170000]]
    assert bd.real_change(s)
    # suba genuina
    assert bd.real_change([["2026-11-01", 100000], ["2026-11-10", 112000]])
    # en annotate_changes el pico no deja «chg»
    g = {"id": "x", "offers": [{"k": "a", "store": "t", "price_cash": 188810, "stock": True}]}
    hist = {"a": [["2026-10-20", 188000], ["2026-11-20", 345620], ["2026-11-21", 188810]]}
    bd.annotate_changes([g], hist, "2026-11-22")
    assert not g.get("chg")


def test_actualizacion_51_ids_estables():
    import build_data as bd
    prev = [{"id": "rtx-viejo", "offers": [{"url": "https://a.com/p/1?utm=x"}, {"url": "https://b.com/p/9"}]},
            {"id": "se-fue", "offers": [{"url": "https://c.com/p/5"}]},
            {"id": "solo-uno", "offers": [{"url": "https://d.com/p/7"}]}]
    groups = [{"id": "rtx-nuevo", "offers": [{"url": "https://a.com/p/1"}, {"url": "https://b.com/p/9/"}]},
              {"id": "otro", "offers": [{"url": "https://c.com/p/5"}, {"url": "https://e.com/x"}, {"url": "https://f.com/y"}]},
              {"id": "solo-uno", "offers": [{"url": "https://z.com/q"}]}]
    alias = bd.stabilize_ids(groups, prev, {"muy-viejo": "rtx-viejo"})
    assert groups[0]["id"] == "rtx-viejo"          # hereda el id por compartir publicaciones
    assert groups[1]["id"] == "se-fue"             # el único producto con una publicación de «se-fue»
    assert groups[2]["id"] == "solo-uno"           # no comparte nada, conserva el suyo (nadie lo reclamó)
    assert alias.get("muy-viejo") == "rtx-viejo"   # los alias anteriores siguen andando
    assert len({g["id"] for g in groups}) == 3
    assert bd.stabilize_ids(groups, None) == {}


def test_actualizacion_51_categorias():
    from scrapers.common import fix_category as f
    casos = [("Cámara de Seguridad TP-Link Tapo C245D | Doble Lente 2K y Monitoreo Inteligente 360°", "monitores", "otros"),
             ("CAMARA WEBCAM LOGITECH C922 PRO STREAM HD C/TRIP", "perifericos", "perifericos"),
             ("Pantalla Inteligente Amazon Echo Show 5 5.5\" (3ra Gen) Alexa Charcoal", "monitores", None),
             ("PROTECTOR DE PANTALLA DE CRISTAL TEMPLADO TRUST PARA NINTENDO SWITCH GXT1245", "monitores", None),
             ("OXXEN CL-T3040UM-B CONTADORA Y CLASIFICADORA DE BILLETES", "monitores", None),
             ("Volante Thermaltake XRW-G1 GT con Pantalla Táctil de 5 Pulgadas", "monitores", "perifericos"),
             ("PANTALLA INTELAID PROYECTOR 86 PULGADAS COLGANTE IT-SPS86", "monitores", "otros"),
             ("Water Cooling Tryx Holo 360 Argb White Pantalla Holográfica 3.5 280w", "monitores", "refrigeracion"),
             ("Fuente Tramontina Rectangular Honda 28Cm", "fuentes", None),
             ("UPS LYONN CTB-2000-AP LCD Display 2000VA 50Hz 4x Salidas", "fuentes", "otros"),
             ("ROUTER Mikrotik RB4011iGS+5HACQ2HND S/FT 1733 MB WIFI 4 CON FUENTE INCLUIDA", "fuentes", "redes"),
             ("Fuente 12V 1A switching netquality Certificada", "fuentes", "accesorios"),
             ("Lector De Memoria 2 En 1 Noganet", "memorias-ram", "accesorios"),
             ("Tarjeta Madre Msi B650m Gaming Wifi Lga Am5 2x Ddr5 2x M.2", "memorias-ram", "motherboards"),
             ("Switch kit Ducky Kailh Midnight Pro", "perifericos", "perifericos"),
             ("HD 8TB SEAGATE SKYHAWK SATA3 256MB CCTV 7200 RPM", "almacenamiento", "almacenamiento"),
             ("Fuente Asus Rog Thor 1200W 80 Plus Platinum III Oled White Edition", "fuentes", "fuentes"),
             ("Monitor Gamer Gigabyte MO34WQC2 34\" Curvo QD-OLED 240Hz", "monitores", "monitores")]
    for n, c, want in casos:
        assert f(n, c) == want, (n, f(n, c), want)


def test_actualizacion_51_monitores_y_fuentes():
    import build_data as bd
    k = lambda n, c="monitores": bd.model_key(n, c)
    assert k('Monitor Solarmax SX24F2 24" FHD 75Hz 5ms HDMI') == k('Monitor Solarmax 24" Hdmi Vga Fhd Sx24f2') is not None
    assert k("Monitor Gamer IPS 24.5\" Gigabyte GS25F2 FHD 200Hz") != k("Monitor Gamer IPS 24.5\" Gigabyte GS25F2A FHD 240Hz")
    assert k("Monitor LG 27GP750-B 240Hz") == k("MONITOR LG 27 ULTRAGEAR 27GP750B FULL HD 240")
    assert k("Monitor Gigabyte 27\" Gs27fa 180hz 1ms OUTLET") != k("MONITOR 27 GIGABYTE GS27FA GAMING IPS 180HZ")
    assert k("Combo MiniPC Underwood VOT 5095 + Monitor 19\" Hikvision DS-D5019QE-B") is None
    f = lambda n: bd.model_key(n, "fuentes")
    assert f("Fuente 650W Gigabyte 80 Plus Silver GP-P650SS") == f("Fuente GIGABYTE P650SS 650W 80 PLUS Silver") is not None
    assert f("FUENTE GAMER GIGABYTE P650SS ICE 650W 80 PLUS SILVER") != f("Fuente GIGABYTE P650SS 650W 80 PLUS Silver")   # blanca
    assert f("Fuente Corsair Rm750x Shift 750w 80 Plus Gold") != f("Fuente Corsair RM750x 750w 80 Plus Gold")
    assert f("Fuente Corsair RM1000e 1000W Cybenetics Gold") != f("Fuente CORSAIR RM1000e 1000W Cybenetics Platinum")
    assert bd.model_key("Placa de video RTX 5060", "placas-de-video") is None


def test_actualizacion_51_combo_no_se_une_al_procesador():
    import build_data as bd
    mk = lambda st, n: {"store": st, "name": n, "url": "https://" + st + "/" + n.replace(" ", "-"), "price_cash": 60000,
                        "price_list": 60000, "stock": True, "category": "procesadores", "pn": None, "sku": None, "image": None}
    gs = bd.build([mk("a.com", "Micro AMD Athlon 3000G Vega 3 DualCore AM4 BOX"), mk("b.com", "MICRO AMD ATHLON 3000G VEGA 3 BOX AM4"),
                   mk("c.com", "Procesador Amd Athlon 3000g Cooler Asus Prime A520m-k 8gb")])
    combo = [g for g in gs if "A520" in g["name"]]
    assert combo and all(len(g["offers"]) == 1 for g in combo), [(g["name"], len(g["offers"])) for g in gs]


def test_actualizacion_54_backup_transferencia():
    from scrapers import woo
    it = [{"type": "simple", "name": "Mouse Genius DX-110 USB Black", "permalink": "https://backupcomputacion.com.ar/p",
           "prices": {"currency_code": "ARS", "price": "2300000", "regular_price": "2300000", "currency_minor_unit": 2},
           "is_in_stock": True, "categories": [{"name": "Mouses"}]}]
    p = woo.parse(it, "Backup Computación")[0]
    assert (p["price_cash"], p["price_list"]) == (20700.0, 23000.0)   # «$ 20.700 pagando por transferencia (10% de ahorro)»
    q = woo.parse(it, "BitHard")[0]
    assert q["price_cash"] == 23000.0 and not q.get("price_list")


def test_actualizacion_54_categorias():
    from scrapers.common import fix_category as f
    casos = [("Placa de Video PNY GeForce RTX 5060 8GB GDDR7 Dual Fan OC", "refrigeracion", "placas-de-video"),
             ("Video Radeon Sapphire Pulse Dual Fan RX 6600 8GB Lite", "refrigeracion", "placas-de-video"),
             ("Ryzen 7 9800X3D | B850 | DDR5 32GB (2x16) | RTX 5070 Ti 16GB | M.2 1TB | 1000W | Water Cooler 3", "refrigeracion", "pcs-armadas"),
             ("Fuente MSI MAG A650GN II 650W 80 Plus Gold ATX Cable USA", "accesorios", "fuentes"),
             ("FUENTE PERFORMANCE CARGADOR 42V 1.7A", "accesorios", "accesorios"),
             ("BICICLETA KANY ROD 29 - BK-AL2902 RED - TALLE M 17 21 SPEED ALUM FRENOS DISCO 29 210", "almacenamiento", None),
             ("HP TONER C3104A ROJO LASERJET COLOR", "almacenamiento", None),
             ("Impresora Laser Multifuncion Brother DCP-L2540DW Mono Wifi +Toner", "otros", "otros"),
             ("Cctv Dvr Movil 4 Canales Hikvision", "monitores", "otros"),
             ("Epson Proyector Lifestudio Flex Full Hd, Ef-71 Blanco", "monitores", "otros"),
             ("Disco SSD 2TB Hiksemi V300X para nvr-dvr", "almacenamiento", "almacenamiento"),
             ("BATERIA EM903N P/ECS (USAR 50197)", "notebooks", "accesorios"),
             ("Not Hp 240 I7 16G 512 14\" Dos", "otros", "notebooks"),
             ("Cooler Master Hyper 212 Black Edition Fan 120mm", "refrigeracion", "refrigeracion")]
    for n, c, want in casos:
        assert f(n, c) == want, (n, f(n, c), want)


def test_etapa_12_paginas_fijas_de_producto():
    from pathlib import Path
    """Etapa 12: una página fija por producto (producto-<id>.html) con título, descripción, canónica, datos
    estructurados y contenido inicial; sitemap con las fijas; la ficha dinámica queda noindex. Sin inventar datos."""
    import importlib, json, shutil, tempfile
    fichas = importlib.import_module("scripts.fichas")
    with tempfile.TemporaryDirectory() as d:
        site = Path(d) / "site"
        shutil.copytree("site", site, ignore=shutil.ignore_patterns("data"))
        (site / "data").mkdir()
        groups = [
            {"id": "gpu-1", "name": 'Placa <b>"X"</b> & co', "category": "placas-de-video", "brand": "ASUS", "image": "https://a.com/i.jpg", "offers": [
                {"store": "A", "price_cash": 900, "price_list": 1000, "stock": None}, {"store": "B", "price_cash": 950, "stock": True},
                {"store": "C", "price_cash": 500, "stock": False}, {"store": "D", "price_cash": 10, "stock": True, "anom": True}]},
            {"id": "sin-stock", "name": "Viejo", "category": "otros", "offers": [{"store": "A", "price_cash": 300, "stock": False}]},
            {"id": "sinprecio", "name": "Nada", "category": "otros", "offers": [{"store": "A", "stock": True}]},
            {"id": "Raro/../x", "name": "Id raro", "category": "otros", "offers": [{"store": "A", "price_cash": 5, "stock": True}]},
        ]
        (site / "data" / "products.json").write_text(json.dumps(groups), encoding="utf-8")
        (site / "data" / "meta.json").write_text(json.dumps({"updated": "2026-12-08T10:00:00+00:00"}), encoding="utf-8")
        assert fichas.main(site) == 0
        assert sorted(p.name for p in site.glob("producto-*.html")) == ["producto-gpu-1.html", "producto-sin-stock.html"]
        h = (site / "producto-gpu-1.html").read_text(encoding="utf-8")
        assert '<link rel="canonical" href="https://kyranohard.com.ar/producto-gpu-1.html">' in h and 'og:url" content="https://kyranohard.com.ar/producto-gpu-1.html"' in h
        assert "<title>Placa &lt;b&gt;&quot;X&quot;&lt;/b&gt; &amp; co: precio desde $900 · KyraNoHard</title>" in h, "escapado y desde el más barato con stock"
        assert "desde $900 en A y 2 tiendas más" in h and "6 de diciembre" not in h and "8 de diciembre de 2026" in h
        assert 'window.KN_PID="gpu-1"' in h and 'name="robots"' not in h and "<b>\"X\"</b>" not in h
        ld = json.loads(h.split('id="ld-product">')[1].split("</script>")[0])
        assert ld["offers"]["lowPrice"] == 900 and ld["offers"]["highPrice"] == 950 and ld["offers"]["offerCount"] == 2 and ld["offers"]["availability"].endswith("InStock")
        assert ld["brand"]["name"] == "ASUS" and ld["image"] == ["https://a.com/i.jpg"], "precio inusual y sin stock no cuentan"
        tabla = h.split("Dónde comprarlo")[1]
        assert tabla.index(">B<") < tabla.index(">A<") < tabla.index(">C<") and ">D<" not in tabla, "con stock, sin confirmar, sin stock; sin el inusual"
        s2 = (site / "producto-sin-stock.html").read_text(encoding="utf-8")
        assert "hoy figura sin stock" in s2 and "OutOfStock" in s2
        # act. 55: la foto ya viene en la página fija (se ve antes de que cargue el script), con prioridad; sin foto, nada
        assert '<div class="ph1"><div class="im"><img src="https://a.com/i.jpg"' in h and 'fetchpriority="high"' in h
        assert '<div class="ph1">' not in s2 and "fetchpriority" not in s2
        sm = (site / "sitemap-productos.xml").read_text()
        assert sm.count("<url>") == 2 and "producto-gpu-1.html</loc><lastmod>2026-12-08</lastmod>" in sm and "producto.html?id" not in sm
        assert json.loads((site / "data" / "meta.json").read_text())["fichas"] == 2
        po = (site / "producto.html").read_text(encoding="utf-8")
        assert po.count('<meta name="robots" content="noindex, follow">') == 1
        assert fichas.main(site) == 0 and (site / "producto.html").read_text(encoding="utf-8").count("noindex") == 1, "se puede volver a correr"
        # si la plantilla cambia y no encaja, no se toca nada
        (site / "producto.html").write_text(po.replace('<span id="bc"></span>', ""), encoding="utf-8")
        try:
            fichas.main(site); assert False
        except ValueError:
            pass
    js = open("site/js/producto.js", encoding="utf-8").read()
    assert "window.KN_PID||" in js and "history.replaceState" in js and '"producto-"+g.id+".html"' in js and "KN_FICHAS" in js
    assert "/producto-([a-z0-9][a-z0-9._-]*)\\.html$/" in open("site/404.html", encoding="utf-8").read()
    wf = open(".github/workflows/actualizar.yml", encoding="utf-8").read()
    assert wf.index("python scripts/fichas.py") > wf.index('cp -r site "$RUNNER_TEMP/site_publicar"') and wf.index("python scripts/fichas.py") < wf.index("minificar.mjs")
    print("etapa 12 páginas fijas: OK")


def test_actualizacion_55_agrupado():
    """Juez de datos (act. 55): variantes distintas no comparten ficha (2X/3X, «8 GB», LCD, Flow/3DHP, V2, pack, MHz,
    notebooks con otra RAM, kits con procesador); el título es el de la oferta que se muestra primero; el id viejo no queda
    pegado a la variante equivocada. Y no se separa de más (una tienda que agrega «3X» o escribe «3-Pack»)."""
    import build_data as bd
    def it(store, name, price, cat, pn=None, stock=True):
        return {"store": store, "name": name, "url": f"https://{store.lower().replace(' ', '')}.ar/{abs(hash(name)) % 10**8}",
                "price_cash": price, "price_list": None, "stock": stock, "sku": None, "pn": pn, "image": None, "category": cat,
                "cuotas": None, "rating": None, "prev_cash": None}
    def groups_of(items):
        gs = bd.build(items)
        return gs, {o["url"]: g for g in gs for o in g["offers"]}
    V = "placas-de-video"
    items = [it("MEXX", "Placa De Video GeForce RTX 5060 8Gb Msi Ventus 2X Oc", 967979, V),
             it("Slot One", "Placa De Video MSI RTX 5060 VENTUS 2X OC 8GB", 1077167, V),
             it("Maximus", "Placa de Video Msi Nvidia Geforce RTX 5060 Ventus 2X 8GB OC GDDR7", 1154040, V),
             it("Dinobyte", "Video Geforce Msi Ventus 3X RTX 5060 8GB OC", 983100, V, stock=None),
             it("Gezatek", "Placa de Video MSI NVIDIA GeForce RTX 5060 VENTUS 3X OC 8Gb GDDR7", 1049990, V)]
    gs, of = groups_of(items)
    g2, g3 = of[items[0]["url"]], of[items[3]["url"]]
    assert g2 is not g3 and len(g2["offers"]) == 3 and len(g3["offers"]) == 2, [(g["name"], len(g["offers"])) for g in gs]
    assert of[items[2]["url"]] is g2, "«Msi Nvidia» es MSI: la misma 2X no queda aparte"
    assert "2X" in g2["name"] and "3X" in g3["name"]
    # una tienda que agrega «3X» a un modelo que las otras escriben sin cantidad no se separa…
    a = it("A", "Placa de Video GIGABYTE GeForce RTX 5060 Eagle MAX OC 8GB", 950000, V)
    b = it("XT-PC", "PLACA DE VIDEO GeForce RTX 5060 8GB GIGABYTE EAGLE MAX OC 3X", 1031965, V)
    assert len(bd.build([a, b])) == 1
    # …pero «Windforce OC V2» y «Windforce OC» sí (y la unión de placas de video no las vuelve a juntar)
    assert len(bd.build([it("A", "Placa de Video Gigabyte RTX 3050 Windforce OC V2 6G", 600000, V),
                         it("B", "Placa de Video Gigabyte RTX 3050 Windforce OC 6G", 380000, V)])) == 2
    # notebooks: «8 GB» con espacio y otra RAM / otra pantalla
    N = "notebooks"
    nb = [it("Max Tecno", 'Notebook Lenovo ThinkBook Core 5 210H 8 GB 512 GB SSD 16" FREEDOS', 1785095, N),
          it("Nickhard", 'Notebook Lenovo ThinkBook Core 5 210H 24 GB 512 GB SSD 16" FREEDOS', 2368600, N),
          it("MEXX", 'Notebook Lenovo ThinkBook Core 5 210H 32GB 512GB SSD 16" FREEDOS', 2262629, N),
          it("Click Gaming", 'Notebook Lenovo ThinkBook 16″ Core 5 210H 8GB 512GB', 1663000, N)]
    gs, of = groups_of(nb)
    assert len(gs) == 3 and of[nb[0]["url"]] is of[nb[3]["url"]] and "8" in of[nb[0]["url"]]["name"]
    assert bd._ram_storage("PC Ecovision AMD Athlon 3000G + 8 GB + 240 GB + 1 TB") == (8, frozenset({240, 1024}))
    assert bd._screen("Notebook Acer Travelmate P2 14\" Intel Core I5 16 GB RAM 512 GB SSD Windows 11 Pro", "notebooks") == 14
    assert bd._screen("Monitor Samsung LED 22 D300") == 22 and bd._screen("Monitor LG 27GP750-B 240Hz 12 meses") is None
    # refrigeración: LCD, Flow/3DHP, pack
    R = "refrigeracion"
    rf = [it("A", "Water Cooler COOLER MASTER ML 240 Atmos II LCD ARGB 240MM", 369753, R),
          it("B", "WATER COOLER MASTER MASTERLIQUID 240 ATMOS II LCD ARGB", 367997, R),
          it("C", "Watercooler Cooler Master MasterLiquid Atmos II 240 ARGB", 301400, R),
          it("D", "CPU Cooler COOLER MASTER Hyper 212 Flow ARGB", 40966, R),
          it("E", "CPU Cooler Cooler Master Hyper 212 3DHP Black ARGB", 63450, R),
          it("F", "Fan Cooler Master MF120 Lite ARGB 3-Pack", 51485, R),
          it("G", "Cooler fan Cooler Master MF120 Lite ARGB Pack x3", 35000, R),
          it("H", "Fan Cooler Master MF120 Lite ARGB", 15000, R)]
    gs, of = groups_of(rf)
    assert of[rf[0]["url"]] is of[rf[1]["url"]] and of[rf[2]["url"]] is not of[rf[0]["url"]], "LCD aparte"
    assert of[rf[3]["url"]] is not of[rf[4]["url"]], "Flow y 3DHP aparte"
    assert of[rf[5]["url"]] is of[rf[6]["url"]] and of[rf[7]["url"]] is not of[rf[5]["url"]], "«3-Pack» = «Pack x3»; suelto aparte"
    # memorias: MHz distintos (aunque compartan código) y MHz sin «MHz» no separa
    M = "memorias-ram"
    rm = [it("A", "Memoria RAM DDR5 PATRIOT 32GB 2x16GB 7400MHz Viper Venom CL36", 2453649, M, "PVV532G740C36K"),
          it("Compragamer", "Memoria Patriot DDR5 32GB (2x16GB) 6400MHz Viper Venom CL32", 1043650, M, "PVV532G740C36K"),
          it("B", "Memoria RAM DDR4 KINGSTON 32GB 3600MHz Fury Renegade RGB", 1116122, M, "KF436C16RB2A32"),
          it("XT-PC", "MEMORIA 32GB DDR4 3600 KINGSTON FURY RENEGADE RGB", 1146285, M, "KF436C16RB2A32")]
    gs, of = groups_of(rm)
    assert of[rm[0]["url"]] is not of[rm[1]["url"]] and of[rm[2]["url"]] is of[rm[3]["url"]]
    # procesadores: kit con water cooler de otra marca aparte; «c/cooler» y «s/cooler» del mismo modelo aparte
    P = "procesadores"
    cp = [it("A", "Procesador AMD Ryzen 7 7700X 5.4GHz AM5", 626346, P), it("B", "Procesador Amd Ryzen 7 7700x Am5", 632015, P),
          it("Compragamer", "Procesador AMD Ryzen 7 7700X 5.4GHz Turbo + Corsair NAUTILUS 240 RS LCD Water Cooler", 709409, P),
          it("XT-PC", "MICRO AMD 3000G ATHLON C/VIDEO C/COOLER CPU AM4", 57940, P),
          it("Y", "Micro Procesador AMD Athlon 3000G 3.5 GHz C/Cooler AM4", 71636, P),
          it("Z", "MICRO AMD ATHLON 3000G C/VIDEO S/COOLER CPU AM4", 48800, P)]
    gs, of = groups_of(cp)
    assert of[cp[0]["url"]] is of[cp[1]["url"]] and of[cp[2]["url"]] is not of[cp[0]["url"]]
    assert of[cp[3]["url"]] is of[cp[4]["url"]] and of[cp[5]["url"]] is not of[cp[3]["url"]]
    assert bd._cpu_cooler("Procesador AMD Ryzen 7 5700X - No incluye Cooler") is None, "en un 5700X «sin cooler» es lo normal"
    # título: el de la oferta que se muestra primero (stock confirmado, más barata), no el más largo
    t = [dict(store="A", name="Water Cooler X Atmos II 240", price_cash=200, stock=True),
         dict(store="B", name="Water Cooler X Atmos II 240 Edición Especial Larga", price_cash=300, stock=True),
         dict(store="C", name="Water Cooler X Atmos II 240 LCD ARGB Mucho Más Largo Todavía", price_cash=150, stock=None)]
    assert bd.pick_title(t) == "Water Cooler X Atmos II 240 Edición Especial Larga", "mismo producto, título más completo"
    assert bd.pick_title(t[:1] + t[2:]) == "Water Cooler X Atmos II 240"
    g = {"id": "x", "offers": [{"k": "a", "store": "A", "price_cash": 100, "stock": True}, {"k": "b", "store": "B", "price_cash": 90, "stock": None}],
         "_titles": {"a": "Placa MSI RTX 5060 Ventus 2X OC 8GB", "b": "Placa MSI RTX 5060 Ventus 3X OC 8GB Muy Larga"}, "name": "?"}
    bd.annotate_changes([g], {}, "2026-12-12")
    assert g["name"] == "Placa MSI RTX 5060 Ventus 2X OC 8GB" and "_titles" not in g
    # id estable: «…-ventus-3x-…» no queda en la ficha de la 2X
    prev = [{"id": "video-geforce-msi-ventus-3x-rtx-5060-8gb-oc", "offers": [{"url": "https://a/1"}, {"url": "https://b/2"}, {"url": "https://c/3"}]}]
    new = [{"id": "nuevo-2x", "name": "Placa MSI RTX 5060 Ventus 2X OC 8GB", "category": V, "offers": [{"url": "https://a/1"}, {"url": "https://b/2"}]},
           {"id": "nuevo-3x", "name": "Placa MSI RTX 5060 Ventus 3X OC 8GB", "category": V, "offers": [{"url": "https://c/3"}]}]
    alias = bd.stabilize_ids(new, prev)
    assert new[0]["id"] == "nuevo-2x" and new[1]["id"] == "video-geforce-msi-ventus-3x-rtx-5060-8gb-oc", [x["id"] for x in new]
    assert bd.id_contradicts("water-cooler-atmos-ii-lcd-240", {"name": "Water Cooler Atmos II 240", "category": R})
    assert not bd.id_contradicts("pn912v535027", {"name": "Placa MSI Ventus 2X", "category": V})
    print("act. 55 agrupado: OK")


def test_actualizacion_55_fotos():
    """act. 55: carteles de «no disponible», banners y fotos repetidas en muchos modelos no se muestran."""
    assert not bd.good_image("https://www.gamingcity.com.ar/imagenes/img-no-disponible.jpg")
    assert not bd.good_image("https://www.compufanstore.com.ar/Temp/App_WebSite/App_PictureFiles/cyberdays.png")
    assert not bd.good_image("https://ejemplo.com/banner-navidad.webp")
    assert bd.good_image("https://ejemplo.com/rtx-5060-ventus-2x.webp")
    V = "placas-de-video"
    gz = "https://cdn.gezatek.com.ar/geza-navidad.webp"
    items = [{"name": f"Placa de Video MSI GeForce RTX 50{n}0 Ventus 2X 8GB", "category": V, "store": "Gezatek",
              "image": gz} for n in (5, 6, 7, 8, 9)]
    items.append({"name": "Placa de Video MSI GeForce RTX 5060 Ventus 2X 8GB", "category": V, "store": "Nickhard",
                  "image": "https://nickhard.com/ventus-2x.webp"})
    banned = bd.shared_images(items)
    assert banned == {gz}, banned
    # con otra tienda: se usa su foto; sola: queda el ícono de la categoría
    assert bd.pick_image([items[1], items[5]], banned)[0] == "https://nickhard.com/ventus-2x.webp"
    assert bd.pick_image([items[0]], banned) == (None, None)
    # la misma foto en 4 modelos (o en 5 publicaciones del mismo modelo) no se descarta
    assert not bd.shared_images(items[:4])
    same = [dict(items[1], store=f"T{k}") for k in range(6)]
    assert not bd.shared_images(same)
    print("act. 55 fotos: OK")


def test_actualizacion_55_bajas():
    """act. 55 (juez de datos): las bajas se miden contra el precio habitual, no cuentan el paso de lista a contado
    y no se anuncian si antes el precio estaba fuera de mercado."""
    # Killblade: 108.990 → 152.379 (suba) → 89.999: es −17 %, no −41 %
    g = {"id": "kb", "category": "memorias-ram", "name": "Memoria Sodimm DDR4 8GB Killblade",
         "offers": [{"k": "a", "store": "I", "price_cash": 89999, "stock": True}]}
    hist = {"a": [["2026-10-27", 108990], ["2026-11-05", 152379], ["2026-12-08", 89999]]}
    bd.annotate_changes([g], hist, "2026-12-10")
    assert g["chg"]["prev"] == 108990 and g["chg"]["pct"] == -17.4, g["chg"]
    # Vulcan Z: el «precio anterior» es el de lista de hoy → no bajó, la tienda mostró el contado
    g = {"id": "vz", "category": "memorias-ram", "name": "Memoria Vulcan Z 8GB DDR4",
         "offers": [{"k": "b", "store": "N", "price_cash": 114985, "price_list": 176900, "stock": True}]}
    bd.annotate_changes([g], {"b": [["2026-12-02", 176900], ["2026-12-03", 114985]]}, "2026-12-04")
    assert not g.get("chg")
    # baja que solo deshace parte de una suba reciente: no se anuncia
    g = {"id": "x", "offers": [{"k": "c", "store": "T", "price_cash": 189990, "stock": True}]}
    bd.annotate_changes([g], {"c": [["2026-10-30", 187990], ["2026-11-25", 194990], ["2026-12-12", 189990]]}, "2026-12-12")
    assert not g.get("chg")
    # precio habitual: mediana del precio vigente en los 30 días anteriores
    assert bd.usual_price([["2026-11-01", 100], ["2026-12-01", 200]], "2026-12-11") == 100
    assert bd.usual_price([["2026-12-09", 100]], "2026-12-11") is None, "con menos de 7 días no se opina"
    # baja genuina después de semanas estable: igual que antes
    g = {"id": "y", "offers": [{"k": "d", "store": "T", "price_cash": 170000, "stock": True}]}
    bd.annotate_changes([g], {"d": [["2026-10-25", 200000], ["2026-11-05", 200000], ["2026-11-19", 170000]]}, "2026-11-20")
    assert g["chg"]["pct"] == -15.0
    # Patriot: antes costaba más que 9 de cada 10 memorias DDR5 de 32 GB → baja marcada «hi» y fuera de la portada
    others = [{"id": f"m{i}", "category": "memorias-ram", "name": f"Memoria Kingston Fury DDR5 32GB 2x16GB 60{i:02d}MHz",
               "offers": [{"k": f"o{i}", "store": "S", "price_cash": 1_200_000 + i * 40_000, "stock": True}]} for i in range(12)]
    server = {"id": "srv", "category": "memorias-ram", "name": "Memoria DDR5 HPE 32GB 2Rx8 PC5-4800B-R Smart Kit",
              "offers": [{"k": "srv", "store": "S", "price_cash": 5_000_000, "stock": True}]}
    pat = {"id": "pat", "category": "memorias-ram", "name": "Memoria RAM Patriot Viper Elite 5 32GB (2x16GB) DDR5 6600MHz",
           "image": "x", "offers": [{"k": "p", "store": "Acuario", "price_cash": 1_100_676, "stock": True}]}
    hist = {"p": [["2026-11-17", 1_809_619], ["2026-11-24", 1_855_144], ["2026-12-02", 1_877_907], ["2026-12-10", 1_100_676]]}
    bd.annotate_changes(others + [server, pat], hist, "2026-12-11")
    assert pat["chg"].get("hi") and pat["offers"][0]["chg"].get("hi"), pat["chg"]
    assert not bd.market_key(server["name"], "memorias-ram"), "la memoria de servidor no es del mismo mercado"
    home = bd.home_summary(others + [server, pat])
    assert not home["drops"], "una baja desde un precio fuera de mercado no va a la portada"
    # mismo producto: antes costaba más del 5 % por encima de todas las demás tiendas
    g = {"id": "z", "category": "fuentes", "name": "Fuente 650W",
         "offers": [{"k": "e", "store": "A", "price_cash": 86750, "stock": True},
                    {"k": "f", "store": "B", "price_cash": 86900, "stock": True}]}
    bd.annotate_changes([g], {"e": [["2026-11-01", 100600], ["2026-12-11", 86750]]}, "2026-12-12")
    assert g["chg"]["pct"] == -13.8 and g["chg"].get("hi")
    print("act. 55 bajas: OK")

def test_actualizacion_55_rendimiento():
    """Act. 55 (juez de rendimiento): datos más livianos para Productos y la ficha, partes de 512, el servicio offline no
    guarda archivos grandes, cuentas y asistente bajo demanda, 3D solo en equipos que lo aguantan, informe de pesos."""
    import os, re, shutil, subprocess, tempfile
    from pathlib import Path
    site = Path("site")
    # 1) catálogo liviano para las listas: sin enlaces, claves de historial, puntajes ni ofertas viejas; precios siempre
    G = [{"id": "a", "name": "A", "category": "mouses", "brand": "", "image": "https://x/a.jpg", "chg": None, "low": False, "spec": "s1",
          "old_offers": [{"store": "Z"}], "offers": [{"store": "S", "url": "https://s/a", "k": "S|a", "price_cash": 10, "price_list": None, "stock": None,
          "cuotas": None, "rating": {"score": 5}, "low": True, "chg": {"pct": -3}}]},
         {"id": "b", "name": "B", "category": "otros", "offers": [{"store": "T", "url": "u", "k": "T|b", "price_cash": None, "price_list": 7, "stock": False, "anom": True}]}]
    L = bd.lista_file(G)
    assert L["v"] == 1 and [g["id"] for g in L["g"]] == ["a", "b"]
    a, b = L["g"]
    assert a == {"id": "a", "name": "A", "category": "mouses", "image": "https://x/a.jpg", "spec": "s1",
                 "offers": [{"store": "S", "price_cash": 10, "price_list": None, "chg": {"pct": -3}, "low": True}]}, a
    assert b["offers"] == [{"store": "T", "price_cash": None, "price_list": 7, "stock": False, "anom": True}]
    with tempfile.TemporaryDirectory() as d:
        bd.write_categories(G, {}, d)
        assert json.loads((Path(d) / "cat" / "_lista.json").read_text())["g"] == L["g"]
        ini = json.loads((Path(d) / "cat" / "_inicio.json").read_text())
        assert "h" not in ini and "h" not in json.loads((Path(d) / "cat" / "mouses.json").read_text())
    # 2) la parte de cada producto: la misma cuenta en Python y en JavaScript (si no, la ficha abriría la parte equivocada)
    ids = ["tca1200nv", "id7", "Raro/../x", "ñandú-ü", "😀x", "a" * 300, "", "0"] + [f"p{i}" for i in range(200)]
    if shutil.which("node"):
        js = "const DET={};" + re.search(r"DET\.SHARDS = .*?\n.*?\n.*?\n", open("site/js/detail.js", encoding="utf-8").read()).group(0)
        out = subprocess.run(["node", "-e", js + "const ids=JSON.parse(process.argv[1]);console.log(JSON.stringify(ids.map(i=>[DET.shardOf(i),DET.shardUrl(i)])))", json.dumps(ids)],
                             capture_output=True, text=True, check=True).stdout
        for i, (n, u) in zip(ids, json.loads(out)):
            assert n == bd.shard_of(i) and u == f"data/{bd.SHARD_DIR}/{bd.shard_of(i):02d}.json", (i, n, u)
    # 3) el servicio offline no guarda los archivos grandes de datos (sí los chicos y el inicio de Productos)
    sw = (site / "sw.js").read_text(encoding="utf-8")
    assert 'VER = "kyra-v10"' in sw   # mejoras 27/12 · 10: versión nueva por el tiempo límite de la red (antes kyra-v9)
    rx = re.compile(re.search(r"NO_CACHE = /(.*)/;", sw).group(1).replace("\\/", "/"))
    for u in ("products", "history", "armar", "armar_per", "encontra", "buscar", "specs", "cat/placas-de-video", "cat/_lista", "p512/443", "p/03"):
        assert rx.search(f"https://kyranohard.com.ar/data/{u}.json"), u
    for u in ("meta", "config", "stores", "home", "hardware", "dolar", "cat/_inicio"):
        assert not rx.search(f"https://kyranohard.com.ar/data/{u}.json"), u
    # 4) Productos: buscar o abrir una vista rápida no baja history.json; la PC no baja el catálogo completo de fondo
    pr = (site / "productos.html").read_text(encoding="utf-8")
    assert 'j("data/cat/_lista.json",null)' in pr and "data/history.json" in pr.split("function oldFull")[1].split("}")[0]
    scripts = lambda h: "".join(re.findall(r"<script[^>]*>(.*?)</script>", h, re.S))
    assert pr.count("data/history.json") == 1 and 'pointer:fine)").matches' not in scripts(pr)
    assert 'pointer:fine)").matches' not in scripts((site / "comparar.html").read_text(encoding="utf-8"))
    # 5) la ficha: specs.json solo si el producto tiene ficha técnica; foto principal con prioridad
    po = (site / "js" / "producto.js").read_text(encoding="utf-8")
    # mejoras 27/12 · 10: la ficha técnica viene primero en la parte del catálogo (SH.s); specs.json queda de respaldo
    assert 'g.spec?(SH&&SH.s&&SH.s[g.spec]?{items:{[g.spec]:SH.s[g.spec]}}:j("data/specs.json",null)):null' in po and 'fetchpriority="high"' in po
    # 6) cuentas (Supabase) solo con sesión guardada o en «Mi cuenta»; config.json y meta.json una sola vez
    lay = (site / "js" / "layout.js").read_text(encoding="utf-8")
    assert "/^sb-[a-z0-9-]+-auth-token/" in lay and "hasSession()" in lay and 'ab.hidden = false' in lay
    assert lay.count('fetch("data/config.json"') == 0 and lay.count('fetch("data/meta.json"') == 0 and "window.knData" in lay
    assert "root.knData" in (site / "js" / "account.js").read_text(encoding="utf-8")
    assert "scan(document, true)" in lay and "scan(document, false)" not in lay
    # 7) asistente: el botón es el mismo (mismas reglas de estilo que js/assistant.js) y baja el asistente al tocarlo
    carga = (site / "js" / "asistente-carga.js").read_text(encoding="utf-8")
    asst = (site / "js" / "assistant.js").read_text(encoding="utf-8")
    regla = re.search(r"\n(#ctas-btn\{position:fixed[^\n]*\})\n", carga).group(1)
    assert regla in asst, "el botón del cargador tiene que verse igual que el del asistente"
    for frag in ("#ctas-btn{right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:48px;height:48px;padding:0;justify-content:center}#ctas-btn .lb{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}#ctas-btn svg{width:22px;height:22px}",
                 "#ctas-btn:active{transform:scale(.96)}", "outline:3px solid var(--acc,#2556d9);outline-offset:2px"):
        assert frag in carga and frag in asst, frag
    ico = re.search(r"const ICON = '([^']*)'", carga).group(1)
    assert ico in asst and 's.src = "js/assistant.js"' in carga
    # 8) portada: sin 3D en celulares (pantalla táctil) ni en equipos con 4 GB o menos
    ix = (site / "index.html").read_text(encoding="utf-8")
    assert "(pointer:coarse)" in ix and "m<=4" in ix and "window.__pc3dOk=ok" in ix
    # 9) buscador: en el celular el índice se baja con la primera letra, no al tocar la caja
    se = (site / "js" / "search.js").read_text(encoding="utf-8")
    assert "if (!lazyIdx) load();" in se and "(pointer:coarse)" in se
    # 10) informe de pesos: solo informa (siempre termina bien) y marca lo que pasa los límites
    pesos = __import__("importlib").import_module("scripts.pesos")
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "data" / "cat").mkdir(parents=True); (Path(d) / "data" / "p512").mkdir()
        (Path(d) / "data" / "cat" / "_inicio.json").write_text(json.dumps({"g": [os.urandom(8).hex() for _ in range(12000)]}))
        (Path(d) / "data" / "p512" / "00.json").write_text("{}")
        (Path(d) / "data" / "buscar.json").write_text("[]")
        resumen = Path(d) / "resumen.md"
        os.environ["GITHUB_STEP_SUMMARY"] = str(resumen)
        try:
            assert pesos.main(["pesos.py", d]) == 0
            assert pesos.main(["pesos.py", str(Path(d) / "no-existe")]) == 0
        finally:
            del os.environ["GITHUB_STEP_SUMMARY"]
        txt = resumen.read_text(encoding="utf-8")
        assert "cat/_inicio.json" in txt and "⚠" in txt and "buscar.json" in txt and "Para revisar" in txt
    wf = open(".github/workflows/actualizar.yml", encoding="utf-8").read()
    paso = wf.split("python scripts/pesos.py")[0].rsplit("- name:", 1)[1]
    assert "continue-on-error: true" in paso and wf.index("python scripts/pesos.py") > wf.index("minificar.mjs")
    print("act. 55 rendimiento: OK")


def test_fichas_sin_404():
    """Avisos de Search Console (29/11 y 3/12/2026, 404): una página fija de producto no desaparece de un día para otro."""
    import os, shutil, tempfile, importlib.util
    spec = importlib.util.spec_from_file_location("fichas_t", "scripts/fichas.py")
    fi = importlib.util.module_from_spec(spec); spec.loader.exec_module(fi)
    viejo = os.environ.pop("FICHAS_PREV", None)
    try:
        with tempfile.TemporaryDirectory() as d:
            site = os.path.join(d, "site")
            os.makedirs(os.path.join(site, "data")); os.makedirs(os.path.join(site, "js"))
            shutil.copy("site/producto.html", site); shutil.copy("site/js/producto.js", os.path.join(site, "js"))
            open(os.path.join(site, "precios-placas-de-video.html"), "w").write("x")
            of = lambda p: {"store": "Mexx", "price_cash": p, "stock": True, "url": "https://x"}
            groups = [{"id": "rtx-a", "name": "Placa A", "category": "placas-de-video", "offers": [of(100)]},
                      {"id": "sin-precio", "name": "Sin precio", "category": "fuentes", "offers": [{"store": "Mexx", "price_cash": 5, "anom": True}]}]
            json.dump(groups, open(os.path.join(site, "data", "products.json"), "w"))
            json.dump({"updated": "2026-12-12T10:00:00"}, open(os.path.join(site, "data", "meta.json"), "w"))
            json.dump({"rtx-viejo": "rtx-a"}, open(os.path.join(site, "data", "alias.json"), "w"))
            prev = os.path.join(d, "prev.json")
            json.dump({"ids": {"rtx-a": ["2026-12-11", "Placa A"], "se-fue": ["2026-12-10", "Placa que ya no está"],
                               "muy-viejo": ["2026-09-01", "X"], "../malo": ["2026-12-10", "X"]}}, open(prev, "w"))
            os.environ["FICHAS_PREV"] = prev
            assert fi.main(site) == 0
            rd = lambda n: open(os.path.join(site, n), encoding="utf-8").read()
            a = rd("producto-rtx-a.html")
            assert 'rel="canonical" href="https://kyranohard.com.ar/producto-rtx-a.html"' in a and "noindex" not in a
            assert "precios-placas-de-video.html" in a and "productos.html?cat=placas-de-video" not in a   # migas de pan indexables
            s = rd("producto-sin-precio.html")
            assert 'content="noindex, follow"' in s and 'window.KN_PID="sin-precio"' in s
            al = rd("producto-rtx-viejo.html")
            assert 'rel="canonical" href="https://kyranohard.com.ar/producto-rtx-a.html"' in al and 'url=producto-rtx-a.html' in al
            r = rd("producto-se-fue.html")
            assert 'content="noindex, follow"' in r and "Placa que ya no está" in r
            assert not os.path.exists(os.path.join(site, "producto-muy-viejo.html"))     # pasaron más de 60 días
            sm = rd("sitemap-productos.xml")
            assert "producto-rtx-a.html" in sm and "sin-precio" not in sm and "se-fue" not in sm and "rtx-viejo" not in sm
            idx = json.load(open(os.path.join(site, "fichas-indice.json")))["ids"]
            assert idx["rtx-a"][0] == "2026-12-12" and idx["se-fue"][0] == "2026-12-10" and "muy-viejo" not in idx and "../malo" not in idx
            # primera vez sin índice publicado: se toman las fichas del sitemap publicado
            os.environ.pop("FICHAS_PREV")
            def falsa(u, timeout=30):
                if u.endswith("fichas-indice.json"):
                    raise OSError("no existe")
                return "<urlset><url><loc>https://kyranohard.com.ar/producto-abc.html</loc></url></urlset>"
            orig, fi.leer_web = fi.leer_web, falsa
            try:
                assert fi.indice_anterior("2026-12-12") == {"abc": ["2026-12-12", ""]}
            finally:
                fi.leer_web = orig
    finally:
        os.environ.pop("FICHAS_PREV", None)
        if viejo is not None:
            os.environ["FICHAS_PREV"] = viejo
    print("fichas sin 404: OK")


def test_actualizacion_57_versiones_y_fotos():
    """Act. 57: la ROG Strix B850-A Gaming WiFi7 «Neo» no comparte ficha con la B850-A Gaming WiFi; las Palit Infinity 2
    y 3 (2 y 3 ventiladores) van aparte, y «Infinity 2oc» es la misma que «Infinity 2 OC». Compufan: un cartel puesto en
    «src» (cyberdays.png) no tapa la foto real de «data-src»."""
    import build_data as bd
    from scrapers import compufan
    def it(store, name, price, cat):
        return {"store": store, "name": name, "url": f"https://{store.lower().replace(' ', '')}.ar/{abs(hash(name)) % 10**8}",
                "price_cash": price, "price_list": None, "stock": True, "sku": None, "pn": None, "image": None, "category": cat,
                "cuotas": None, "rating": None, "prev_cash": None}
    M, V = "motherboards", "placas-de-video"
    items = [it("Try", "Mother Asus ROG Strix B850-A Gaming WIFI AM5", 500000, M),
             it("Max Tecno", "Motherboard ASUS ROG STRIX B850-A GAMING WIFI", 510000, M),
             it("SCP Hardstore", "Mother ASUS ROG STRIX B850-A Gaming WIFI 7 NEO DDR5 – AM5", 520000, M),
             it("BitHard", "MOTHER ASUS (AM5) ROG STRIX B850-A GAMING WIFI7 NEO", 530000, M),
             it("Gezatek", "Placa de Video Palit NVIDIA GeForce RTX 5070 INFINITY 3 OC 12GB GDDR7", 900000, V),
             it("Logg", "Placa de Video Palit GeForce RTX 5070 Infinity 2 OC 12GB GDDR7", 880000, V),
             it("Noxie Store", "Palit Vga Rtx 5060 Infinity 2oc 8gb Gddr7", 600000, V),
             it("Gezatek", "Placa de Video Palit NVIDIA GeForce RTX 5060 INFINITY 2 OC 8GB GDDR7", 610000, V)]
    gs = bd.build(items)
    of = {o["url"]: g for g in gs for o in g["offers"]}
    u = [i["url"] for i in items]
    assert of[u[0]] is of[u[1]] and of[u[0]] is not of[u[2]], [(g["name"], len(g["offers"])) for g in gs]
    assert of[u[2]] is of[u[3]] or "neo" in of[u[3]]["name"].lower()
    assert of[u[4]] is not of[u[5]], "Infinity 3 e Infinity 2 son placas distintas"
    assert of[u[6]] is of[u[7]], "«Infinity 2oc» = «Infinity 2 OC»"
    promo = "https://www.compufanstore.com.ar/Temp/App_WebSite/App_PictureFiles/cyberdays.png"
    h = ('<div class="product"><div class="image"><a href="/x"><img src="%s" data-src="http://http2.mlstatic.com/D_1-F.jpg">'
         '</a></div><a class="titprod" href="/DETALLE/x">Mouse Logitech G203</a><div class="price">$ 20.000</div></div>') % promo
    assert compufan.parse(h)[0]["image"] == "https://http2.mlstatic.com/D_1-F.jpg"
    h2 = h.replace(' data-src="http://http2.mlstatic.com/D_1-F.jpg"', "").replace("</a></div>", '<img src="https://x.ar/real.jpg"></a></div>', 1)
    assert compufan.parse(h2)[0]["image"] == "https://x.ar/real.jpg"
    assert compufan.parse(h.replace(' data-src="http://http2.mlstatic.com/D_1-F.jpg"', ""))[0]["image"] is None
    # achicar buscar.json y armar.json: el id que es el nombre en minúsculas y guiones no viaja; el navegador lo rearma
    assert bd.search_slug("Mother ASUS B850-A Gaming WiFi") == "mother-asus-b850-a-gaming-wifi" and bd.search_slug("Ñandú") is None
    G = [{"id": "procesador-amd-ryzen-5-7600", "name": "Procesador AMD Ryzen 5 7600", "category": "procesadores", "chg": 3, "low": 1,
          "offers": [{"store": "T", "price_cash": 100, "stock": True, "url": "u", "cuotas": 6}]},
         {"id": "ean123", "name": "Fuente 650W", "category": "fuentes", "offers": [{"store": "T", "price_cash": 50, "stock": True, "url": "v"}]}]
    rows = bd.search_index(G)["rows"]
    assert [r[0] for r in rows] == ["", "ean123"]
    pk = bd.armar_pack(bd.armar_catalog(G))
    assert pk["v"] == 2 and "id" not in pk["items"][0] and pk["items"][1]["id"] == "ean123"
    assert not {"chg", "low"} & set(pk["items"][0]) and "cuotas" not in pk["items"][0]["offers"][0]
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent / "site"
    for f in ("armar.html", "armado.html", "actualizar.html"):
        assert 'CT.unpack(' in (root / f).read_text(encoding="utf-8"), f
    print("act. 57 versiones y fotos: OK")


def test_actualizacion_58_diseno():
    """Act. 58 (jueces de diseño): un solo acento en botones y pestañas (sin violeta fuera del logo), portada azul noche
    que le gana al estilo propio del inicio, números de ancho fijo, categorías más anchas, contadores con separador de
    miles y botón «Comparar» corto en la ficha."""
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent / "site"
    css = (root / "css" / "layout.css").read_text(encoding="utf-8")
    blk = css[css.index("act. 58"):]
    # el violeta queda solo en el logo: el bloque del nombre en tres colores (18/12) es justamente el logo
    assert "#7c3aed" not in blk.split("Nombre de la marca en tres colores")[0] and "--grad:linear-gradient(180deg" in blk
    assert "--ink:" not in css   # rep.js usa var(--ink,inherit) para el texto de reputación: no hay que definirla
    assert "html .hero{" in blk and "font-variant-numeric:tabular-nums" in blk and "minmax(196px" in blk
    pr = (root / "productos.html").read_text(encoding="utf-8")
    assert 'const nf=' in pr and '${nf(t[k])}' in pr and 'class="c">${n}' not in pr
    assert pr.index("const nf=") < pr.index("function render(")
    assert "⚖ Comparar" in (root / "js" / "producto.js").read_text(encoding="utf-8")
    print("act. 58 diseño: OK")


def test_actualizacion_58_minimo_historico():
    """act. 58: la etiqueta «mínimo histórico» del listado dice lo mismo que el cartel de la ficha. El Ryzen 7 7700X
    salía «mínimo histórico» en la lista y «Oferta inflada» en su ficha."""
    import datetime as dt, shutil, subprocess, tempfile
    from pathlib import Path
    today = "2026-11-15"
    day = lambda n: (dt.date(2026, 11, 15) - dt.timedelta(days=n)).isoformat()
    casos = {   # nombre: (historial de A, historial de B, precio de hoy de A, ¿mínimo histórico?)
        "baja real": ([[day(40), 1000], [day(20), 980], [day(0), 900]], [[day(40), 1500]], 900, True),
        "oferta inflada": ([[day(40), 1000], [day(5), 1300], [day(0), 1000]], [[day(40), 1500]], 1000, False),
        "precio normal": ([[day(40), 1010], [day(20), 1005], [day(0), 1000]], [[day(40), 1500]], 1000, False),
        "otra tienda más barata antes": ([[day(40), 1200], [day(20), 1150], [day(0), 1100]], [[day(40), 1000], [day(0), 1500]], 1100, False),
        "poco historial y bajó": ([[day(9), 1000], [day(4), 950], [day(0), 800]], [[day(9), 1500]], 800, True),
        "poco historial sin bajar": ([[day(9), 800], [day(4), 800], [day(0), 800]], [[day(9), 1500]], 800, False),
        # revisión 16/12/2026: con una sola tienda o sin stock no se muestra
        "una sola tienda": ([[day(9), 1000], [day(4), 950], [day(0), 800]], [], 800, False),
        "sin stock": ([[day(40), 1000], [day(20), 980], [day(0), 900]], [[day(40), 1500]], 900, False),
        "mismo día: vale el último": ([[day(40), 1000], [day(20), 1200], [day(20), 980], [day(0), 900]], [[day(40), 1500]], 900, True),
    }
    out = {}
    for n, (ha, hb, cur, want) in casos.items():
        offs = [{"k": "a", "store": "A", "price_cash": cur, "stock": n != "sin stock"}]
        hist = {"a": ha}
        if hb:
            offs.append({"k": "b", "store": "B", "price_cash": hb[-1][1], "stock": True})
            hist["b"] = hb
        g = {"id": n, "category": "procesadores", "name": "Procesador " + n, "offers": offs}
        bd.annotate_changes([g], hist, today)
        assert bool(g["low"]) is want, (n, g["low"], bd.price_verdict(g, hist, today))
        out[n] = {"g": g, "h": hist, "v": bd.price_verdict(g, hist, today)}
    # la ficha (site/js/detail.js) tiene que llegar al mismo cartel con los mismos datos
    if shutil.which("node"):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "casos.json"
            f.write_text(json.dumps(out))
            js = ("const DET=require(process.argv[1]+'/site/js/detail.js'),C=require(process.argv[2]);"
                  "const W={'Oferta dudosa':'dudosa','Baja real':'baja','Buen precio':'buen','Más caro que lo habitual':'caro',"
                  "'Oferta inflada':'inflada','Precio normal':'normal'};const r={};"
                  "for(const[n,c]of Object.entries(C)){const t=DET.verdict(c.g,{HIST:c.h,META:{updated:'" + today + "T12:00:00Z'}});"
                  "const m=t.match(/<b>\\W*\\s*([^:]+):/);r[n]=m?W[m[1]]:null}console.log(JSON.stringify(r))")
            res = json.loads(subprocess.run(["node", "-e", js, str(Path.cwd()), str(f)], check=True,
                                            capture_output=True, text=True).stdout)
        for n, c in out.items():
            assert res[n] == c["v"], (n, "ficha:", res[n], "datos:", c["v"])


def test_revision_16_12_bajas_que_la_ficha_no_llama_oferta():
    """Revisión del 16/12/2026: la flecha verde del listado y «Bajaron» no muestran una baja que la ficha llama
    «Oferta dudosa», «Oferta inflada» o «Más caro que lo habitual» (Fury 8 GB, RTX 3050 LP)."""
    import datetime as dt
    today = "2026-11-15"
    dias = [(dt.date(2026, 11, 15) - dt.timedelta(days=n)).isoformat() for n in range(30, 0, -1)]
    serie = lambda antes, hoy: [[d, antes] for d in dias] + [[today, hoy]]
    casos = {   # nombre: (historial de A, historial de B, ¿se anuncia la baja?, cartel de la ficha)
        "baja real": (serie(1500, 1300), serie(1600, 1600), True, "baja"),
        "oferta inflada": (serie(1100, 1000), serie(1000, 1050), False, "inflada"),   # B siempre costó eso
        "oferta dudosa": (serie(1500, 1000), serie(1000, 1050), False, "dudosa"),     # A estaba fuera de mercado
        "más caro que lo habitual": (serie(1450, 1300), serie(1000, 1400), False, "caro"),
    }
    for n, (ha, hb, want, cartel) in casos.items():
        g = {"id": n, "category": "procesadores", "name": "Procesador " + n,
             "offers": [{"k": "a", "store": "A", "price_cash": ha[-1][1], "stock": True},
                        {"k": "b", "store": "B", "price_cash": hb[-1][1], "stock": True}]}
        hist = {"a": ha, "b": hb}
        bd.annotate_changes([g], hist, today)
        assert g.get("chg") and g["chg"]["pct"] < 0, (n, g.get("chg"))
        assert bd.price_verdict(g, hist, today) == cartel, (n, bd.price_verdict(g, hist, today))
        assert bd.cambio_ok(g) is want, (n, g["chg"])
        assert bool(g["chg"].get("nof") or g["chg"].get("hi")) is (not want), n
    for f in ("site/index.html", "site/productos.html"):
        assert "g.chg.nof" in open(f, encoding="utf-8").read(), f

def test_aviso_precios_congelados():
    """19/12/2026: correo cuando los precios publicados tienen más de 12 horas, sin repetirse y con aviso de resuelto."""
    import datetime as _dt
    from scripts import aviso_precios as ap
    ya = _dt.datetime(2026, 12, 19, 15, 0, tzinfo=_dt.timezone.utc)
    hace = lambda h: {"number": 1, "updated_at": (ya - _dt.timedelta(hours=h)).isoformat()}
    assert ap.decidir(3, None, ya) == "nada" and ap.decidir(12, None, ya) == "nada"
    assert ap.decidir(16.6, None, ya) == "avisar"          # el caso real del 19/12
    assert ap.decidir(18, hace(2), ya) == "nada"           # ya avisado: no se repite
    assert ap.decidir(40, hace(25), ya) == "recordar"
    assert ap.decidir(1, hace(5), ya) == "resuelto"
    assert ap.decidir(None, None, ya) == "nada" and ap.decidir(None, hace(5), ya) == "nada"   # la web no respondió
    mal, bien, curso = ({"status": "completed", "conclusion": "failure"}, {"status": "completed", "conclusion": "success"}, {"status": "in_progress"})
    assert "últimas 2 actualizaciones fallaron" in ap.causa([mal, mal, bien, mal], ["Probar lectores"]) and "«Probar lectores»" in ap.causa([mal], ["Probar lectores"])
    assert "en curso" in ap.causa([curso, bien], []) and "demorando" in ap.causa([bien], [])
    asunto, html = ap.correo("avisar", 16.6, "18/12 a las 19:23", "La última <b>falló</b>.", "https://x/1")
    assert "17 horas" in asunto and "&lt;b&gt;" in html
    wf = open(".github/workflows/aviso-precios.yml", encoding="utf-8").read()
    assert "workflow_run" in wf and "actions: read" in wf and "gh workflow run" not in open("scripts/aviso_precios.py", encoding="utf-8").read()
    print("aviso de precios congelados: OK")


def test_velocidad_categorias_19_12():
    """19/12/2026: la categoría se pide antes que el resto del código y las fichas técnicas no vuelven a bajar las fotos."""
    pr = open("site/productos.html", encoding="utf-8").read()
    assert pr.index("window.knPre={}") < pr.index('rel="stylesheet"') and "const p=window.knPre&&knPre[u]" in pr
    assert "keep===true&&html===GRIDH" in pr and "render(true)" in pr and "fotosListas()" in pr
    assert "write_categories" in open(".github/workflows/calidad.yml", encoding="utf-8").read()
    print("velocidad de categorías: OK")


def test_telegram_bajas():
    """Canal de Telegram (16/12/2026): solo «bajas reales» con el mismo criterio de la ficha (DET.usual), sin ofertas
    dudosas ni tiendas caídas, primero lo que se vende en varias tiendas, sin repetir, y sin mandar nada si falta el bot,
    el canal o la variable TELEGRAM_ENVIAR=1."""
    import importlib.util, tempfile as _tf
    from pathlib import Path as _P
    spec = importlib.util.spec_from_file_location("telegram_bajas", "scripts/telegram_bajas.py")
    tg = importlib.util.module_from_spec(spec); spec.loader.exec_module(tg)
    hoy = "2026-12-15"
    dias = [(_dt.date(2026, 12, 15) - _dt.timedelta(days=k)).isoformat() for k in range(25, 0, -1)]
    def g(gid, name, precios, chg, **x):   # precios: [(tienda, k, precio de hoy, precio de antes)]
        offers = [{"store": s, "k": k, "price_cash": hoy_p, "stock": True, "url": "https://t/" + k} for s, k, hoy_p, _ in precios]
        offers.sort(key=lambda o: o["price_cash"])
        return dict({"id": gid, "name": name, "offers": offers, "chg": chg}, **x)
    hist = {}
    for k, antes, ahora in (("a1", 1000, 800), ("a2", 1000, 1000), ("b1", 1000, 800), ("c1", 1000, 300), ("d1", 1000, 900), ("e1", 1000, 800)):
        hist[k] = [[d, antes] for d in dias] + [[hoy, ahora]]
    chg = {"prev": 1000, "pct": -20, "date": hoy}
    groups = [g("a", "Placa A", [("Compragamer", "a1", 800, 1000), ("MEXX", "a2", 1000, 1000)], chg),
              g("b", "Placa B dudosa", [("MEXX", "b1", 800, 1000)], dict(chg, hi=True)),        # oferta dudosa: no
              g("c", "Error de tienda", [("Maximus", "c1", 300, 1000)], dict(chg, pct=-70)),   # una tienda y −70 %: no
              g("d", "Una tienda", [("Gezatek", "d1", 900, 1000)], dict(chg, pct=-10)),        # entra, después de las de varias tiendas
              g("e", "Tienda caída", [("Fullh4rd", "e1", 800, 1000)], chg)]                    # la tienda no se pudo leer: no
    meta = {"updated": hoy + "T14:26+00:00", "stores": {"Fullh4rd": {"ok": False}, "Compragamer": {"ok": True}}}
    rows = tg.candidatos(groups, hist, meta, hoy)
    assert [r["id"] for r in rows] == ["a", "d"], rows
    assert rows[0]["tiendas"] == 2 and round(rows[0]["bajo"], 2) == -0.2 and rows[0]["dias"] == 25
    m = tg.mensaje(rows, hoy)
    assert "$800 en efectivo en Compragamer (antes $1.000)" in m and "20% menos" in m and "comparado en 2 tiendas" in m
    assert "https://kyranohard.com.ar/producto-a.html" in m and "15/12" in m
    assert tg.filtrar_repetidos(rows, {"enviados": {"a": ["2026-12-13", 800]}}, hoy)[0]["id"] == "d"
    with _tf.TemporaryDirectory() as tmp:
        dd = _P(tmp)
        ahora = _dt.datetime.now(tg.ZoneInfo("America/Argentina/Buenos_Aires")).date().isoformat()
        (dd / "meta.json").write_text(json.dumps(dict(meta, updated=ahora)))
        # 19/12/2026: las fechas de ejemplo se corren al día de hoy (con la fecha fija, la prueba vencía a los 3 días y frenaba la actualización)
        corre = (_dt.date.fromisoformat(ahora) - _dt.date.fromisoformat(hoy)).days
        f = lambda d: (_dt.date.fromisoformat(d) + _dt.timedelta(days=corre)).isoformat()
        groups2 = [dict(x, chg=dict(x["chg"], date=f(x["chg"]["date"]))) for x in groups]
        hist2 = {k: [[f(d), v] for d, v in h] for k, h in hist.items()}
        (dd / "products.json").write_text(json.dumps(groups2)); (dd / "history.json").write_text(json.dumps(hist2))
        enviados = []
        viejo, tg.enviar = tg.enviar, lambda *a, **k: enviados.append(a)
        try:
            env = {"TELEGRAM_BOT_TOKEN": "x", "TELEGRAM_CHAT_ID": "@c"}
            args = ["--enviar", "--datos", tmp, "--estado", str(dd / "e.json")]
            assert tg.main(args, env=env) == 0 and not enviados                                   # sin TELEGRAM_ENVIAR=1: nada
            assert tg.main(["--datos", tmp, "--estado", str(dd / "e.json")], env=dict(env, TELEGRAM_ENVIAR="1")) == 0 and not enviados   # vista previa
            assert tg.main(args, env=dict(env, TELEGRAM_ENVIAR="1")) == 0 and len(enviados) == 1
            assert tg.main(args, env=dict(env, TELEGRAM_ENVIAR="1")) == 0 and len(enviados) == 1  # una vez por día
        finally:
            tg.enviar = viejo


def test_revision_16_12_tanda2_costo_real_y_catalogo():
    """Revisión 16/12/2026, tanda 2: cuotas con su total (nunca «sin interés» si salen más que el efectivo), «Más barata con
    stock», aviso de precio raro, combos con cooler aparte, bajas repetidas una sola vez y el robot de coherencia."""
    import subprocess, tempfile
    from pathlib import Path
    js = r"""
    const CT=require('./site/js/lib.js'),DET=require('./site/js/detail.js');
    const a=CT.cuotas({cuotas:'6 cuotas sin interés de $ 49.900',price_cash:251500});
    const b=CT.cuotas({cuotas:'6 cuotas sin interés de $ 41.900',price_cash:251400});
    const c=CT.cuotas({price_cash:100000,price_list:133000},{cuotas:{n:12,sin_interes:true}});
    const g={offers:[{store:'Max',price_cash:948125,stock:true},{store:'XT',price_cash:796998},{store:'Dino',price_cash:754800,stock:false}]};
    const rows=DET.offerRows(g,{CFG:{stores:{}},REP:{badge:()=>''},stale:()=>'',META:{}});
    console.log(JSON.stringify({a,b,c,rows,raro:DET.raro({offers:[{store:'A',price_cash:803272},{store:'B',price_cash:1663935}]}),
      normal:DET.raro({offers:[{store:'A',price_cash:900},{store:'B',price_cash:1000}]})}));"""
    r = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    assert r["a"]["txt"] == "6 cuotas de $49.900" and "19% más que en efectivo" in r["a"]["extra"], r["a"]
    assert r["b"]["txt"].startswith("6 cuotas sin interés") and not r["b"]["extra"], r["b"]
    assert "sin interés" not in r["c"]["txt"] and r["c"]["rec"] == 33, r["c"]
    assert r["rows"].count("Más barata con stock") == 1 and r["rows"].count(" nost") == 2, r["rows"]
    assert "más barato que en las demás tiendas" in r["raro"] and r["normal"] == ""
    assert bd.CPU_COMBO.search("Micro Intel Core I5 14400F 4.7Ghz LGA1700 + Cooler Raptor Cryo")
    assert not bd.CPU_COMBO.search("Procesador Intel Core i5-10400T + Cooler BXTS10A")
    # robot de coherencia: la portada y la ficha cuentan lo mismo; si no, no se publica
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
    import check_data as cd
    with tempfile.TemporaryDirectory() as t:
        sd = Path(t) / "site/data"; sd.mkdir(parents=True)
        prods = [{"id": f"p{k}", "name": f"P {k}", "category": k, "offers": [{"store": "A", "price_cash": 100, "stock": True}], "chg": None, "low": False}
                 for k in cd.PRINCIPALES]
        prods[0]["low"] = True   # una sola tienda: no puede decir mínimo histórico
        (sd / "products.json").write_text(json.dumps(prods))
        (sd / "home.json").write_text(json.dumps({"cats": {"teclados": 5}, "drops": []}))
        (sd / "meta.json").write_text(json.dumps({"updated": "2026-12-16T12:00"}))
        e = cd.coherencia(Path(t))
        assert any("mínimo histórico" in x for x in e) and any("la portada dice 5" in x for x in e), e
        (sd / "products.json").write_text(json.dumps([g for g in prods[1:]]))
        assert any("quedó con 0 productos" in x for x in cd.coherencia(Path(t)))


def test_revision_16_12_tanda3_letra_y_flotantes():
    """Revisión 16/12/2026, tanda 3: botón «Aa» de tamaño de letra en todas las páginas (se aplica antes de dibujar),
    una palabra debajo de cada ícono del encabezado y un solo botón flotante que se corre al bajar."""
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent
    lay = (root / "site/js/layout.js").read_text(encoding="utf-8")
    assert 'id="fszbtn"' in lay and 'localStorage.setItem("letra"' in lay
    for w in ("Letra", "Oscuro", "Historial", "Cuenta", "Lista"):
        assert f'<span class="hlb" aria-hidden="true">{w}</span>' in lay, w
    assert 'H.classList.add("baja")' in lay
    for p in sorted((root / "site").glob("*.html")):
        if p.name.startswith("precios-"):
            continue
        assert 'localStorage.getItem("letra")' in p.read_text(encoding="utf-8"), p.name
    css = (root / "site/css/layout.css").read_text(encoding="utf-8")
    assert "html.fs2 :is(main,footer.site){zoom:1.25}" in css
    assert "body:has(#ctas-btn) #totop{display:none!important}" in css and "html.baja #ctas-btn" in css
    assert 'getItem("letra")' in (root / "scripts/guias.py").read_text(encoding="utf-8")


def test_revision_16_12_tanda3_portada_con_bajas():
    """Revisión 16/12/2026, tanda 3: la primera pantalla de la portada muestra hasta 3 bajas con foto y precio
    (en el lado del cartel que quedaba vacío) y la sección de abajo no las repite."""
    from pathlib import Path
    s = (Path(__file__).resolve().parent.parent / "site/index.html").read_text(encoding="utf-8")
    assert 'id="hbajas"' in s and 'id="hbl"' in s and "Bajas de hoy" in s
    assert "drops.filter(g=>g.offers&&g.offers[0]&&price(g.offers[0])).slice(0,3)" in s
    # auditoría 18/12 (KY-A2-05): «Bajas» se ve una sola vez. En PC sin 3D van en el cartel y la sección de abajo se oculta;
    # en el celular, la tablet o con 3D el cartel no las lleva y la sección (justo debajo de las tareas) muestra las primeras.
    assert "const top=drops.slice(0,4)" in s and ".hero.hb-on:not(.has3d)~#dropsec{display:none}" in s
    assert "@media(max-width:1100px){.hbajas{display:none!important}}" in s and ".hero.has3d .hbajas{display:none!important}" in s
    assert s.index('id="dropsec"') < s.index('class="qpc"'), "la sección de bajas va debajo de las tareas, no al final"
    # se arma con las bajas ya filtradas por chgOk (las mismas que la ficha llama oferta)
    assert "chgOk(g)&&g.chg.pct<0" in s


def test_revision_16_12_tanda3_compartir_por_whatsapp():
    """Revisión 16/12/2026, tanda 3: la ficha y «Armalo vos» se mandan por WhatsApp con el texto armado
    (nombre, precio y tienda; en el armado, cada pieza y el total) y con la dirección fija de la ficha."""
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent
    pr = (root / "site/js/producto.js").read_text(encoding="utf-8")
    assert 'id="fwa"' in pr and "https://wa.me/?text=" in pr and "Lo vi en KyraNoHard" in pr
    assert "link[rel=\"canonical\"]" in pr and "const url=shareUrl()" in pr
    ar = (root / "site/armar.html").read_text(encoding="utf-8")
    assert 'id="wa"' in ar and "function waHref(S)" in ar and "Mi armado de PC en KyraNoHard" in ar


def test_revision_16_12_tanda3_guias_pc_gamer_y_temporada():
    """Revisión 16/12, punto 11: «PC gamer con $X hoy» sale del mismo motor que Encontrá y el asistente, y la página de
    temporada existe solo durante su temporada. Se agregan al mapa de guías sin borrar las de categorías."""
    import tempfile, pathlib, shutil, subprocess
    if not shutil.which("node"):
        print("guías de PC: sin node, se saltea"); return
    with tempfile.TemporaryDirectory() as d:
        site = pathlib.Path(d)
        shutil.copytree("site/js", site / "js"); (site / "data").mkdir()
        for f in ["hardware.json"]: shutil.copy(f"site/data/{f}", site / "data" / f)
        shutil.copy("tests/fixtures/catalog.json", site / "data/products.json")
        shutil.copy("tests/fixtures/specs_out.json", site / "data/specs.json") if pathlib.Path("tests/fixtures/specs_out.json").exists() else None
        (site / "sitemap-guias.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://kyranohard.com.ar/precios-fuentes.html</loc></url>\n</urlset>\n')
        def correr(fecha):
            (site / "data/meta.json").write_text(json.dumps({"updated": fecha}))
            return subprocess.run(["node", "scripts/guias_pc.js", str(site)], capture_output=True, text=True, timeout=120).stdout
        out = correr("2026-12-16T15:00:00Z")
        assert "Guías de PC y temporada" in out and "no se pudieron" not in out, out
        pcs = sorted(p.name for p in site.glob("pc-gamer-*.html"))
        assert pcs, out
        h = (site / pcs[0]).read_text(encoding="utf-8")
        assert 'rel="canonical" href="https://kyranohard.com.ar/' + pcs[0] + '"' in h and "encontra.html?uso=gaming_pesado" in h and "<li>" in h
        assert "Encontrá tu equipo" in h and "16 de diciembre de 2026" in h
        assert (site / "regalos-reyes.html").exists() or "regalos-reyes" not in out
        sm = (site / "sitemap-guias.xml").read_text()
        assert "precios-fuentes.html" in sm and pcs[0] in sm and sm.count("</urlset>") == 1
        correr("2026-07-10T15:00:00Z")   # julio: sin temporada
        assert not any((site / f).exists() for f in ["regalos-reyes.html", "vuelta-al-cole.html", "hot-sale.html"])
        assert "regalos-reyes" not in (site / "sitemap-guias.xml").read_text()
    assert "node scripts/guias_pc.js" in open(".github/workflows/actualizar.yml").read() and "site/pc-gamer-*.html" in open(".gitignore").read()


# ---------- auditoría 18/12/2026 (correcciones de datos) ----------

def test_auditoria_18_12_k2_numero_de_parte_no_cruza_categorias():
    """K2: Compragamer carga sus PC armadas con el número de parte de una pieza. La PC con el de la placa B450M-HDV y la
    PC con el del Ryzen 3 3200G hacían de puente y el procesador terminaba en la misma ficha que la placa madre."""
    cpu = _it("Compragamer", "Procesador AMD Ryzen 3 3200G 4.0GHz Turbo + Radeon Vega 8 AM4 + Wraith Stealth Cooler", "procesadores",
              price=111859, pn="YD3200C5M4MFH")
    cpu2 = _it("Megasoft", "Micro Procesador Cpu Amd Ryzen 3 3200g Socket Am4", "procesadores", price=88908, pn="YD3200C5M4MFH")
    mobo = _it("Compragamer", "Mother Asrock B450M-HDV 4.0 AM4 HDMI M.2", "motherboards", price=82373, pn="90-MXB9N0-A0UAYZ")
    pc1 = _it("Compragamer", "PC AMD Ryzen 3 3200G 8GB 256GB SSD WIFI + Mouse y Teclado de Regalo", "pcs-armadas", price=420000, pn="YD3200C5M4MFH")
    pc2 = _it("Compragamer", "PC Con Monitor AMD Ryzen 3 3200G 16GB 512GB SSD Wifi + Mouse y Teclado de regalo", "pcs-armadas",
              price=690000, pn="90-MXB9N0-A0UAYZ")
    pc2["sku"] = pc1["sku"] = "YD3200C5M4MFH"   # mismo código en las dos PC: antes las unía a ellas también
    gs = bd.group([cpu, cpu2, mobo, pc1, pc2])
    assert all(len({o["category"] for o in g}) == 1 for g in gs), [[(o["store"], o["category"]) for o in g] for g in gs]
    cpus = [g for g in gs if g[0]["category"] == "procesadores"]
    assert len(cpus) == 1 and len(cpus[0]) == 2, "los dos procesadores con el mismo número de parte siguen juntos"
    # dos kits de la misma placa con distinto procesador no se unen por el número de parte de la placa
    k1 = _it("Compragamer", "Kit Mother Asrock Z890 PRO RS + Procesador Intel Core Ultra 5 225", "pcs-armadas", price=619605, pn="90-MXBPC0-A0UAYZ")
    k2 = _it("Compragamer", "Kit Mother Asrock Z890 PRO RS + Procesador Intel Core Ultra 7 265K", "pcs-armadas", price=666206, pn="90-MXBPC0-A0UAYZ")
    assert len(bd.build([k1, k2])) == 2


def test_auditoria_18_12_k9_subida_de_datos_visible():
    """K9: «git push || true» dejaba en verde una corrida cuyos datos no quedaron guardados en el repositorio."""
    txt = open(".github/workflows/actualizar.yml", encoding="utf-8").read()
    cmds = [l.strip() for l in txt.splitlines() if not l.strip().startswith("#")]
    assert "git push || true" not in cmds and "if git push; then exit 0; fi" in cmds
    i = txt.index("id: guardar")
    paso = txt[i:txt.index("- uses: actions/configure-pages", i)]
    assert "continue-on-error: true" in paso and "for intento in 1 2 3; do" in paso and "exit 1" in paso and "-X ours" in paso
    fin = txt[txt.rindex("- name:"):]
    assert "steps.guardar.outcome == 'failure'" in fin and "exit 1" in fin
    # la publicación sigue después de guardar: una falla de la subida no deja la web sin actualizar
    assert txt.index("id: guardar") < txt.index("id: deploy") < txt.rindex("steps.guardar.outcome")


def test_auditoria_18_12_k1_lecturas_incompletas_y_tiendas_sin_leer():
    """K1: una lectura que cae fuerte respecto de la anterior (The Gamer Shop 2.618 → 838 el 18/11) no pisa la lista
    buena; se mantiene la anterior con su fecha y la tienda queda en meta.json → sin_leer."""
    import tempfile, pathlib, time
    import build_data as B
    from scrapers import common
    def lector(n, bloqueos=0):
        def fn():
            for i in range(bloqueos):
                common.LOG.append(f"https://t/p{i} -> HTTP 403")
            return [{"store": "T", "name": f"prod {i}", "price_cash": 1000 + i, "url": f"https://t/{i}"} for i in range(n)]
        return fn
    old = B.RAW
    with tempfile.TemporaryDirectory() as d:
        B.RAW = pathlib.Path(d)
        try:
            items, st = B.read_one("T", lector(2618), time.monotonic())
            assert st == {"ok": True, "count": 2618}
            items, st = B.read_one("T", lector(838, bloqueos=5), time.monotonic())
            assert st["ok"] is False and st["parcial"] == {"leidos": 838, "anterior": 2618, "veces": 1, "bloqueos": 5}
            assert len(items) == 2618 and len(B.read_raw(pathlib.Path(d) / "T.json")) == 2618, "raw/ conserva la lista buena"
            assert "838" in st["error"] and "rechazó 5" in st["error"] and st["stale"] is True
            # una baja chica (o una suba) se acepta como siempre, y si hubo rechazos queda anotado
            items, st = B.read_one("T", lector(2500, bloqueos=2), time.monotonic())
            assert st == {"ok": True, "count": 2500, "pedidos_rechazados": 2}
            # la tienda achicó su catálogo de verdad: la misma cantidad tres corridas seguidas, sin bloqueos → se acepta
            prev = None
            for vez in (1, 2):
                items, st = B.read_one("T", lector(1200), time.monotonic(), prev)
                assert st["ok"] is False and st["parcial"]["veces"] == vez and len(items) == 2500
                prev = st
            items, st = B.read_one("T", lector(1180), time.monotonic(), prev)
            assert st == {"ok": True, "count": 1180}
            # con bloqueos nunca se acepta una lectura chica, por más que se repita
            B.read_one("T", lector(5000), time.monotonic())
            prev = None
            for _ in range(4):
                items, st = B.read_one("T", lector(900, bloqueos=1), time.monotonic(), prev)
                assert st["ok"] is False and st["parcial"]["veces"] == 1 and len(items) == 5000
                prev = st
            # tiendas muy chicas: no se compara
            B.read_one("C", lector(10), time.monotonic())
            assert B.read_one("C", lector(2), time.monotonic())[1]["ok"] is True
        finally:
            B.RAW = old
    import datetime as dt
    now = dt.datetime(2026, 12, 18, 13, tzinfo=dt.timezone.utc)
    status = {
        "Venex": {"ok": False, "count": 1467, "error": "https://www.venex.com.ar/ -> HTTP 403", "stale": True},
        "Katech": {"ok": False, "count": 0, "error": "https://katech.com.ar/x -> HTTP 403", "stale": False},
        "Try": {"ok": False, "count": 3068, "error": "https://try.com.ar/x -> HTTP 403", "stale": True, "hidden": True},
        "The Gamer Shop": {"ok": False, "count": 2618, "stale": True, "error": "Lectura incompleta…",
                           "parcial": {"leidos": 838, "anterior": 2618, "veces": 1, "bloqueos": 0}},
        "Backup Computación": {"ok": False, "count": 1228, "error": "https://b/x -> HTTPSConnectionPool timeout", "stale": True},
        "Logg": {"ok": True, "count": 226},
    }
    last = {"Venex": "2026-11-18T19:36+00:00", "The Gamer Shop": "2026-12-14T10:00+00:00", "Backup Computación": "2026-12-18T05:48+00:00"}
    old_stores = {s for s, st in status.items() if bd.staleness(st, last.get(s), now) == "vieja"}
    sl = bd.stores_sin_leer(status, old_stores)
    assert [x["tienda"] for x in sl] == ["Backup Computación", "Katech", "The Gamer Shop", "Venex"], sl
    by = {x["tienda"]: x for x in sl}
    assert by["Venex"] == {"tienda": "Venex", "motivo": "bloqueo", "ultima_lectura_buena": "2026-11-18T19:36+00:00",
                           "dias": 29.7, "estado": "oculta"}
    assert by["Katech"]["motivo"] == "bloqueo" and by["Katech"]["estado"] == "sin_datos" and by["Katech"]["ultima_lectura_buena"] is None
    assert by["The Gamer Shop"]["motivo"] == "lectura_incompleta" and by["The Gamer Shop"]["estado"] == "no_compite"
    assert by["Backup Computación"]["motivo"] == "error" and by["Backup Computación"]["estado"] == "precios_anteriores"
    assert all(set(x) == {"tienda", "motivo", "ultima_lectura_buena", "dias", "estado"} for x in sl)
    src = open("build_data.py", encoding="utf-8").read()
    assert '"sin_leer": stores_sin_leer(status, old_stores)' in src and "prev=prev_status" in src


def test_auditoria_18_12_k3_precios_de_lista_transferencia_y_raros():
    """K3: (a) en Click Gaming el precio tachado no es el precio con tarjeta; (b) a las ofertas de Nickhard sin precio por
    transferencia se les aplica el descuento parejo de la tienda (marcadas cash_calc); (c) un precio aislado más de 40 %
    por debajo de las demás tiendas no cuenta como mejor precio y queda registrado."""
    from scrapers import woo, tiendanube
    it = {"type": "simple", "name": "Auricular Xtech XTS-220", "permalink": "https://clickgaming.com.ar/p",
          "prices": {"currency_code": "ARS", "price": "2000", "regular_price": "12000", "currency_minor_unit": 0},
          "is_in_stock": True, "categories": [{"name": "Auriculares"}]}
    p = woo.parse([it], "Click Gaming")[0]
    assert p["price_cash"] == 2000 and p["price_list"] is None, p
    assert woo.parse([it], "SCP Hardstore")[0]["price_list"] == 12000, "las demás tiendas WooCommerce no cambian"
    # (b) Nickhard: 35 % por transferencia en todas sus ofertas menos algunas que el listado trae sin ese precio
    mk = lambda i, cash, lst: {"store": "Nickhard", "name": f"p{i}", "url": f"u{i}", "price_cash": cash, "price_list": lst}
    items = [mk(i, 65000.0, 100000.0) for i in range(120)] + [mk(500, 181262.55, None), mk(501, 220890.60, None)]
    assert tiendanube.fill_transfer(items) == 2
    g305, a620 = items[-2:]
    assert (g305["price_cash"], g305["price_list"], g305["cash_calc"]) == (117820.66, 181262.55, True)   # lo que cobra la tienda
    assert a620["price_cash"] == 143578.89
    assert "cash_calc" not in items[0] and items[0]["price_cash"] == 65000.0
    # sin un descuento parejo (o con pocas ofertas) no se inventa nada
    mixto = [mk(i, 65000.0 if i % 2 else 80000.0, 100000.0) for i in range(120)] + [mk(9, 5000.0, None)]
    assert tiendanube.fill_transfer(mixto) == 0 and mixto[-1]["price_cash"] == 5000.0
    assert tiendanube.fill_transfer([mk(1, 65.0, 100.0), mk(2, 50.0, None)]) == 0
    # pasa a la oferta publicada para que la web pueda decirlo
    off = dict(_it("Nickhard", "Mouse Logitech G305 Lightspeed Blanco 910-005289", "mouses", price=117820.66), price_list=181262.55, cash_calc=True)
    assert bd.build([off])[0]["offers"][0]["cash_calc"] is True
    assert "cash_calc" not in bd.build([_it("X", "Mouse Logitech G305 Lightspeed Blanco 910-005289", "mouses")])[0]["offers"][0]
    # (c) precio raro: Compragamer a $82.373 con las otras tiendas cerca de $110.000 (más de 40 % abajo y aislado)
    G = [{"id": "a", "name": "A", "offers": [{"store": s, "price_cash": p, "stock": True, "url": s}
                                           for s, p in [("Compragamer", 52373), ("B", 110000), ("C", 115000), ("D", 120000)]]}]
    log = bd.mark_rare_prices(G)
    o = G[0]["offers"][0]
    assert o["anom"] is True and o["raro"] == 115000 and [r["tienda"] for r in log] == ["Compragamer"] and log[0]["tipo"] == "barato"
    assert bd.offer_rank(o) > bd.offer_rank(G[0]["offers"][1]), "deja de ser el mejor precio"
    # dos tiendas con el mismo precio bajo no son un error aislado; con dos ofertas no se sabe cuál es la rara
    G2 = [{"id": "b", "offers": [{"store": s, "price_cash": p} for s, p in [("A", 50000), ("B", 52000), ("C", 110000), ("D", 115000), ("E", 120000)]]},
          {"id": "c", "offers": [{"store": s, "price_cash": p} for s, p in [("A", 10000), ("B", 50000)]]}]
    assert not [r for r in bd.mark_rare_prices(G2) if r["tipo"] == "barato"] and not any(o.get("anom") for g in G2 for o in g["offers"])
    # uno muy caro solo se registra (no cambia el mejor precio)
    G3 = [{"id": "d", "offers": [{"store": s, "price_cash": p} for s, p in [("A", 100000), ("B", 105000), ("C", 181262)]]}]
    log = bd.mark_rare_prices(G3)
    assert [r["tipo"] for r in log] == ["caro"] and not any(o.get("anom") for o in G3[0]["offers"])
    src = open("build_data.py", encoding="utf-8").read()
    assert src.index("raros = mark_rare_prices(groups)") < src.index("    annotate_changes(groups, hist, today)\n    (DATA")


def test_auditoria_18_12_k8_cooler_y_fichas_duplicadas():
    """K8: el Ryzen 5 5600X «C/cooler» y el «en blister sin cooler» estaban en la misma ficha (el 5600X sí trae cooler en
    caja), y el Logitech G305 negro 910-005281 estaba en varias fichas porque el código venía solo en el título."""
    cpu = lambda st, n, p: _it(st, n, "procesadores", price=p)
    gs = bd.build([cpu("GoldenTech", "PROCESADOR AMD RYZEN 5 5600X AM4 EN BLISTER SIN COOLER", 253251),
                   cpu("Noxie Store", "Procesador Amd 5600x 6 Nucleos Am4 S-cooler Y S-video", 264999),
                   cpu("Rocket Hard", "Procesador Amd Ryzen 5 5600x S/video Integrado C/cooler Am4", 372889),
                   cpu("XT-PC", "MICRO AMD RYZEN 5 5600X S/VIDEO C/COOLER AM4", 379520)])
    for g in gs:
        tit = " ".join(o["url"] for o in g["offers"]).lower()
        assert not ("sin-cooler" in tit or "s-cooler" in tit) or not ("c-cooler" in tit or "c/cooler" in tit), [(x["name"], [o["store"] for o in x["offers"]]) for x in gs]
    by = {frozenset(o["store"] for o in g["offers"]) for g in gs}
    assert frozenset({"GoldenTech", "Noxie Store"}) in by and frozenset({"Rocket Hard", "XT-PC"}) in by, by
    assert bd.cpu_key("Procesador Amd 5600x 6 Nucleos Am4 S-cooler Y S-video")[2] == "tray"   # antes «box»
    assert bd._cpu_cooler("Procesador AMD Ryzen 7 5800X C/cooler") is None, "el 5800X no trae cooler: no separa"
    # código de fabricante escrito en el título
    m = lambda st, n: _it(st, n, "mouses", price=45000)
    gs = bd.build([m("SCP Hardstore", "Mouse LOGITECH G305 Black 910-005281"),
                   m("Max Tecno", "Mouse Logitech G305 Lightspeed Wireless Black 910-005281"),
                   m("MyM Computación", "Perifericos Mouse Inalambrico Logitech G305 Black Lightspeed Gamer 910-005281"),
                   m("Backup Computación", "Mouse Logitech G305 Lightspeed Wireless White 910-005290"),
                   _it("MEXX", "Kit Gamer Logitech G413 TKL SE + Mouse G305 910-005281", "perifericos", price=99000)])
    sizes = sorted(len(g["offers"]) for g in gs)
    assert sizes == [1, 1, 3], [(g["name"], [o["store"] for o in g["offers"]]) for g in gs]
    assert bd.name_pn_tokens("MICRO INTEL (1700) CORE I5-14400 (BX8071514400)") == {"bx8071514400"}
    assert bd.name_pn_tokens("Fuente 650W 80 Plus Bronze 120-mm") == set() and bd.name_pn_tokens("Kit placa + 910-005281") == set()


def test_auditoria_18_12_reputacion_vieja_avisa_sin_frenar():
    """Reputación del 14/11: se carga a mano con su fecha; check_data avisa (sin frenar la publicación) cuando pasó un mes."""
    import importlib.util, datetime as dt, tempfile, pathlib
    spec = importlib.util.spec_from_file_location("check_data", "scripts/check_data.py")
    cd = importlib.util.module_from_spec(spec); spec.loader.exec_module(cd)
    with tempfile.TemporaryDirectory() as d:
        root = pathlib.Path(d); (root / "site/data").mkdir(parents=True)
        (root / "site/data/stores.json").write_text(json.dumps({"stores": {
            "A": {"reputation": [{"source": "Google Maps", "date": "2026-11-14"}]},
            "B": {"reputation": [{"source": "Google Maps", "date": "2026-12-10"}]}, "C": {"reputation": []}}}))
        av = cd.avisos(root, dt.date(2026, 12, 18))
        assert len(av) == 1 and "1 tiendas" in av[0] and "2026-11-14" in av[0], av
        assert cd.avisos(root, dt.date(2026, 12, 1)) == []
    src = open("scripts/check_data.py", encoding="utf-8").read()
    assert 'print(f"::warning::{x}")' in src and src.index("avisos()") < src.index("e = check()")

def test_auditoria_18_12_diseno_celular_accesibilidad():
    """Auditoría 18/12/2026 (K10, K12, K1 y fondo del inicio): encabezado del celular en dos filas, un solo buscador y
    «Bajas» una sola vez en el inicio, categorías sin palabras cortadas, nada se sale a 320 px, el Asistente no tapa
    enlaces, «Saltar al contenido», nombres accesibles que empiezan con el texto visible, fondo animado con transform y
    lista de «Tiendas que hoy no pudimos leer» que tolera datos faltantes."""
    import re as _re, subprocess as _sp, shutil as _sh
    from pathlib import Path as _P
    root = _P(__file__).resolve().parent.parent / "site"
    lay = (root / "js/layout.js").read_text(encoding="utf-8")
    css = (root / "css/layout.css").read_text(encoding="utf-8")
    ix = (root / "index.html").read_text(encoding="utf-8")
    # K12: «Saltar al contenido» primero en el orden del teclado, apuntando al <main>
    assert '<a class="kn-skip" href="#main">Saltar al contenido</a>' in lay and 'm.id = "main"' in lay and 'm.setAttribute("tabindex", "-1")' in lay
    assert ".kn-skip:focus{" in css
    # K12 (WCAG 2.5.3): cada botón del encabezado se llama empezando por la palabra que se ve debajo del ícono
    for lab, word in _re.findall(r'aria-label="([^"]+)"[^>]*>(?:<i class="hic"[^>]*>.*?</i>)<span class="hlb" aria-hidden="true">([^<]+)</span>', lay):
        assert lab.startswith(word), (lab, word)
    assert 'aria-label="Letra: tamaño normal' in lay and '<i class="hic" aria-hidden="true" data-t="Aa"></i>' in lay and 'content:attr(data-t)' in css
    assert '<button type="button" id="kn-tab-ai">' in lay, "el texto «Asistente» ya es su nombre"
    pr = (root / "productos.html").read_text(encoding="utf-8")
    assert pr.count('"Comparar: agregar a la comparación"') == 2 and '"Agregar a la comparación"}">' not in pr
    assert '"Cuenta: " + t.charAt(0)' in (root / "js/account.js").read_text(encoding="utf-8")
    # K10: encabezado del celular sin el menú de secciones (está la barra de abajo) y un solo buscador en el inicio
    assert "@media (max-width:760px){\n  header.site nav{display:none}" in css
    assert "body:has(#hq) header.site .hsearch{display:none}" in css and "html.hq-vis header.site .hsearch{visibility:hidden}" in css
    assert ix.count('id="hq"') == 1 and 'classList.toggle("hq-vis"' in ix
    # K10: barra de abajo que entra a 320 px y precio anterior que baja de renglón
    assert "#kn-tab{grid-template-columns:repeat(5,minmax(0,1fr))}" in css and "flex-wrap:wrap;align-items:baseline" in ix
    # K10: categorías con un solo dibujo y el nombre a todo el ancho (sin la columna del ícono chico)
    assert 'class="bi"' not in ix and '<span class="cn">${CATS[k]}</span>' in ix and "hyphens:manual" in ix
    # K10: el Asistente se corre cuando debajo de su lugar hay un enlace o un botón
    assert "document.elementsFromPoint(x, y)" in lay and 'H.classList.toggle("tapa", hit)' in lay
    assert "html.tapa #ctas-btn:not(:focus-visible):not([aria-expanded=true]){transform:translateX(calc(100% + 24px))}" in css
    # fondo del inicio: la animación mueve una capa con transform (nada de background-position)
    kf = css[css.index("@keyframes ct-hero"):]
    kf = kf[:kf.index("}}") + 2]
    assert "transform:translate(" in kf and "background-position" not in kf
    assert '<div class="hfx" aria-hidden="true"></div>' in ix and "isolation:isolate" in ix
    # K1: lista de tiendas no leídas, tolerante a datos faltantes
    ti = (root / "tiendas.html").read_text(encoding="utf-8")
    assert 'id="no-leidas" hidden' in ti and "tiendas.html#no-leidas" in (root / "js/detail.js").read_text(encoding="utf-8")
    if _sh.which("node"):
        fn = ti[ti.index("function fechaLectura"):ti.index("function showNoLeidas")]
        js = fn + """
const r=[noLeidas({}),noLeidas({stores:{A:{ok:true},B:{ok:false,last_ok:"2026-11-18T19:36+00:00",stale:true},T:{ok:false,hidden:true}}}),
  noLeidas({no_leidas:[{tienda:"Z",ultima_lectura_buena:"2026-12-01"},"Y",null,{}],stores:{Y:{ok:false,last_ok:"2026-12-10"}}}),noLeidas({no_leidas:"x",stores:null})];
console.log(JSON.stringify(r.map(l=>l.map(x=>[x.n,x.last]))));"""
        out = _sp.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout.strip()
        assert json.loads(out) == [[], [["B", "2026-11-18T19:36+00:00"]], [["Z", "2026-12-01"], ["Y", "2026-12-10"]], []], out
    print("auditoría 18/12 diseño, celular y accesibilidad: OK")


def test_mejoras_27_12_k2():
    """Mejoras del 27/12/2026 (ayudante k2): letra de la navegación, ficha y listado en el celular, textos que se cumplen,
    fondo de espera de las fotos, enlaces a las páginas fijas, menos datos por búsqueda y por ficha, textos del juez 06,
    «¿Precio mal?» con confirmación, privacidad, ventana de detalle con teclado y encabezado fijo a 1366 px."""
    import shutil, subprocess, tempfile, importlib
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent
    site = root / "site"
    rd = lambda f: (site / f).read_text(encoding="utf-8")
    css, lay, pcss = rd("css/layout.css"), rd("js/layout.js"), rd("css/producto.css")
    # 3) rótulos del encabezado 13 px y barra de abajo 13,5 px (antes 11–12,5); «Aa» los sigue agrandando
    blk = css[css.index("/* mejoras 27/12 · 3"):]
    assert "header.site .hlb{font-size:13px}" in blk and "html.fs2 header.site .hlb{font-size:15px}" in blk
    assert "#kn-tab a,#kn-tab button{font-size:13.5px}" in blk and "html.fs2 #kn-tab :is(a,button){font-size:14.5px}" in blk
    # 12) encabezado fijo entre 761 y 1400 px, sin saltos (fixed + relleno medido)
    assert "html.hfix header.site{position:fixed" in css and "html.hfix body{padding-top:var(--hpad" in css and "html.hfix.baja header.site nav{display:none}" in css
    assert 'matchMedia("(min-width:761px) and (max-width:1400px)")' in lay and 'H.style.setProperty("--hh", h + "px")' in lay
    # 6) fondo de espera de las fotos
    assert ":has(> img:not(.ld))" in css and "@keyframes kn-ph" in css and 'document.addEventListener("load", imgLd, true)' in lay
    # 4) ficha: «Ir a la tienda» y 4 botones en un renglón; WhatsApp sigue (en el menú Compartir)
    pj = rd("js/producto.js")
    assert '<div class="acts2">' in pj and 'id="shm"' in pj and 'id="fs"' in pj and 'id="fwa"' in pj and "⚖ Comparar" in pj
    assert ".acts2{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))" in pcss and ".pd>.acts{order:3}" in pcss
    pr = rd("productos.html")
    assert '`<div class="tabsr">`+Object.keys(names)' in pr and ".tabsr{display:contents}" in pr
    # 5) la portada y las fichas no prometen cuotas; el armado dice que el precio es de la PC completa
    for f in ("index.html", "producto.html", "productos.html", "js/layout.js"):
        assert "stock y cuotas" not in rd(f) and "contado y en cuotas" not in rd(f) and "técnicos verificados" not in rd(f), f
    ar = rd("armado.html")
    assert "la PC completa" in ar and "PC mínima:" in ar and "checklist" not in ar and "qué hardware acompañarlo" not in ar
    # 11) textos: «Con tarjeta» (la palabra «Lista» queda para «Mi lista»), veredicto sin «habitual» repetido,
    #     lista vacía con salida, cuenta sin errores técnicos, «Gforce» → «GeForce»
    det = rd("js/detail.js")
    assert "Lista / tarjeta" not in det + pr and '<th class="n">Con tarjeta</th>' in det and "precio del medio de su historial" in det
    assert 'id="ereset"' in pr and "No encontramos «" in pr and '"No se pudo completar: "+m' not in rd("cuenta.html")
    bd = importlib.import_module("build_data")
    bd._MINUS = None   # acá se prueba solo «Gforce» y las palabras repetidas; las MAYÚSCULAS tienen su prueba (mayusculas_a_letra_normal)
    assert bd.clean_name("PLACA DE VIDEO ASUS NVIDIA GFORCE DUAL RTX 5060 8GB") == "PLACA DE VIDEO ASUS NVIDIA GeForce DUAL RTX 5060 8GB"
    assert bd.clean_name("Placa Gforce Gt 1030 2GB") == "Placa GeForce Gt 1030 2GB" and bd.clean_name("Joystick G-Force Pro") == "Joystick G-Force Pro"
    assert bd.clean_name("GEFORCE RTX 4060 GEFORCE") == "GEFORCE RTX 4060"   # lo de antes (palabras repetidas) sigue igual
    # 10) la parte del catálogo lleva la ficha técnica de sus productos
    of = {"store": "A", "price_cash": 100, "stock": True, "k": "k1"}
    groups = [{"id": "x1", "name": "Teclado", "category": "teclados", "spec": "sp1", "offers": [of]}, {"id": "x2", "name": "Mouse", "category": "mouses", "offers": []}]
    parts = bd.product_shards(groups, {"k1": [["2026-12-01", 100]]}, {"sp1": {"n": "ficha"}, "otra": {"n": "no"}})
    p1 = parts[bd.shard_of("x1")]
    assert p1["s"] == {"sp1": {"n": "ficha"}} and all("otra" not in (p.get("s") or {}) for p in parts)
    assert "s" not in bd.product_shards(groups, {})[bd.shard_of("x1")], "sin fichas, las partes quedan como antes"
    with tempfile.TemporaryDirectory() as d:
        bd.write_shards(groups, {}, d, specs={"sp1": {"n": "ficha"}})
        assert json.loads((Path(d) / bd.SHARD_DIR / f"{bd.shard_of('x1'):02d}.json").read_text())["s"]["sp1"] == {"n": "ficha"}
    # 12) «¿Precio mal?» y privacidad; ventana de detalle con nombre en la «×» y foco atrapado
    pv = rd("privacidad.html")
    assert "planilla privada de Google" in pv and "27 de diciembre de 2026" in pv
    assert '<button class="x" id="cx" aria-label="Cerrar">×</button><div class="mh">' in pr and "modalKeys($(\"#modal\"),$(\"#box\"));" in pr
    # 8) enlaces internos a la página fija
    assert 'window.knFicha = id =>' in lay and "DET.url = id => (typeof window" in det
    if shutil.which("node"):
        subprocess.run(["node", str(root / "tests" / "test_mejoras_27_12.js")], check=True)
    print("mejoras 27/12 (k2): OK")


def test_mejoras_27_12_mayusculas_a_letra_normal():
    """mejoras 27/12 · 2 (Bruno eligió hacerlo): los nombres escritos todo en MAYÚSCULAS pasan a letra normal, aprendiendo de
    los nombres que las tiendas ya escriben bien. Siglas y marcas quedan (MSI, RGB), se ponen tildes («Mecánico») y lo que
    lleva números no se toca. Un nombre ya bien escrito no cambia."""
    from scripts.minusculas import Minusculas
    bien = ["Teclado Mecánico Redragon Kumara RGB", "Teclado Mecánico HyperX Alloy RGB", "Placa de Video MSI Ventus RTX 4060",
            "Monitor MSI Pro 24", "Cámara Web Logitech C920", "Cámara IP Hikvision Domo", "Mouse Logitech G203 RGB Negro",
            "Mouse Redragon Cobra RGB Negro", "Auricular Redragon Zeus RGB Negro"] * 3
    m = Minusculas(bien)
    assert m.nombre("TECLADO MECANICO REDRAGON KUMARA K552 RGB NEGRO") == "Teclado Mecánico Redragon Kumara K552 RGB Negro"
    assert m.nombre("PLACA DE VIDEO MSI RTX 4060 VENTUS 2X 8GB") == "Placa de Video MSI RTX 4060 Ventus 2X 8GB"
    assert m.nombre("CAMARA WEB LOGITECH C920 USB A+C") == "Cámara Web Logitech C920 USB A+C"
    assert m.nombre("Teclado Mecánico Redragon Kumara RGB") == "Teclado Mecánico Redragon Kumara RGB"   # ya bien: igual
    assert m.nombre("SSD 1TB") == "SSD 1TB"   # pocas letras: no se toca
    for n in ("MOTHER ASUS TUF GAMING B850M-E WIFI AM5 DDR5", "CABLE UTP CAT.5E 305MTS GLC EXTERIOR NEGRO"):
        r = m.nombre(n)
        assert r.lower().replace("á", "a").replace("é", "e") == n.lower(), r   # solo cambian mayúsculas y tildes
        assert [w for w in r.split() if any(c.isdigit() for c in w)] == [w for w in n.split() if any(c.isdigit() for c in w)]
    import build_data as bd
    viejo, bd._MINUS = bd._MINUS, m
    try:
        assert bd.clean_name("MOUSE LOGITECH G203 RGB NEGRO NEGRO") == "Mouse Logitech G203 RGB Negro"
    finally:
        bd._MINUS = viejo
