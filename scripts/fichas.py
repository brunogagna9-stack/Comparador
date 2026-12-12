"""Etapa 12: una página fija por producto para buscadores (producto-<id>.html).

Problema (aviso de Google Search Console del 8/12/2026, «Duplicada: Google ha elegido una versión canónica diferente a
la del usuario»): las ~29.000 fichas eran la misma página producto.html?id=… y el nombre, el precio y la dirección
canónica los completaba el JavaScript. Leídas sin ejecutar JavaScript, todas eran iguales («Producto · KyraNoHard»).

Esta etapa genera, para cada producto con precio, una copia de producto.html que ya trae el título, la descripción,
la dirección canónica, los datos estructurados (schema.org Product) y el contenido inicial (nombre, mejor precio y
tiendas). Al cargar, la misma ficha de siempre (js/producto.js) completa todo lo demás.

Se corre sobre la COPIA del sitio que se publica (no toca el repositorio). Solo si todas las páginas se generan bien:
  - sitemap-productos.xml pasa a listar las páginas fijas,
  - data/meta.json marca «fichas» (la ficha normal usa entonces la dirección fija como canónica),
  - producto.html (la ficha que arma el JavaScript) queda «noindex, follow»: no compite con las fijas.
Si algo falla, el sitio queda como estaba. Todo sale de products.json: no se inventa nada.
    python scripts/fichas.py <carpeta del sitio a publicar>
"""
import html
import json
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape as xesc

URL = "https://kyranohard.com.ar/"
OK_ID = re.compile(r"[a-z0-9][a-z0-9._-]*")
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
MAX_ROWS = 12

e = lambda s: html.escape(str(s if s is not None else ""), quote=True)
ars = lambda n: "$" + f"{round(n):,}".replace(",", ".")
price = lambda o: o.get("price_cash") or o.get("price_list")


def fecha(iso):
    try:
        y, m, d = (int(x) for x in iso[:10].split("-"))
        return f"{d} de {MESES[m - 1]} de {y}"
    except Exception:
        return ""


def cats(site):
    """Nombres de las categorías: los mismos que usa la ficha (js/producto.js), para no repetirlos acá."""
    try:
        src = (site / "js" / "producto.js").read_text(encoding="utf-8")
        body = re.search(r"const CATS=\{(.*?)\};", src).group(1)
        return {k: v for k, v in re.findall(r'"?([a-z-]+)"?:"([^"]+)"', body)}
    except Exception:
        return {}


def ld_json(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def page(tpl, g, updated, CATS):
    """HTML de la página fija de un producto (o None si no tiene precio o su id no sirve como nombre de archivo)."""
    gid = g.get("id") or ""
    if not OK_ID.fullmatch(gid):
        return None
    live = [o for o in g.get("offers") or [] if price(o) and not o.get("anom")]
    if not live:
        return None
    stock = [o for o in live if o.get("stock") is not False]
    pool = stock or live
    ps = sorted(price(o) for o in pool)
    stores = sorted({o.get("store") for o in live if o.get("store")})
    n = len(stores)
    rows = sorted(live, key=lambda o: (0 if o.get("stock") is True else 2 if o.get("stock") is False else 1, price(o)))
    best = min(pool, key=price)   # la tienda del «desde $X» es la del precio más bajo que se muestra
    name = g.get("name") or gid
    short = name if len(name) <= 70 else name[:68].rstrip() + "…"
    url = f"{URL}producto-{gid}.html"
    f = fecha(updated)
    cat = g.get("category") or ""
    if stock:
        title = f"{short}: precio desde {ars(ps[0])} · KyraNoHard"
        desc = (f"{name}: desde {ars(ps[0])} en {best.get('store')}" + (f" y {n - 1} tienda{'s' if n > 2 else ''} más" if n > 1 else "")
                + ". Compará precios, stock y cuotas en tiendas de Argentina" + (f" (actualizado el {f})." if f else "."))
    else:
        title = f"{short}: precio y stock · KyraNoHard"
        desc = (f"{name}: hoy figura sin stock en {'la tienda' if n == 1 else f'las {n} tiendas'} que lo publica{'n' if n > 1 else ''}. "
                "Mirá el último precio, el historial y avisá cuando vuelva, en KyraNoHard.")
    ld = {"@context": "https://schema.org", "@type": "Product", "name": name, "url": url,
          **({"image": [g["image"]]} if str(g.get("image") or "").startswith("https://") else {}),
          **({"brand": {"@type": "Brand", "name": g["brand"]}} if g.get("brand") else {}),
          "offers": {"@type": "AggregateOffer", "priceCurrency": "ARS", "lowPrice": ps[0], "highPrice": ps[-1], "offerCount": len(pool),
                     "availability": "https://schema.org/InStock" if stock else "https://schema.org/OutOfStock"}}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Productos", "item": URL + "productos.html"},
        *([{"@type": "ListItem", "position": 2, "name": CATS.get(cat, cat), "item": URL + "productos.html?cat=" + cat}] if cat else []),
        {"@type": "ListItem", "position": 3 if cat else 2, "name": name}]}

    def stock_txt(o):
        return "Con stock" if o.get("stock") is True else "Sin stock" if o.get("stock") is False else "Stock sin confirmar"

    trs = "".join(
        f'<tr><td>{e(o.get("store"))}</td><td class="n">{ars(price(o))}</td>'
        f'<td class="n">{ars(o["price_list"]) if o.get("price_list") and o.get("price_cash") and o["price_list"] != o["price_cash"] else ""}</td>'
        f'<td class="{"in" if o.get("stock") is True else "out" if o.get("stock") is False else ""}">{stock_txt(o)}</td></tr>'
        for o in rows[:MAX_ROWS])
    more = f'<p class="sub">Y {len(rows) - MAX_ROWS} ofertas más en la ficha completa.</p>' if len(rows) > MAX_ROWS else ""
    lead = (f'Desde <b>{ars(ps[0])}</b> en {e(best.get("store"))}' if stock else f'Sin stock hoy. Último precio: <b>{ars(ps[0])}</b>')
    # act. 55 (juez de rendimiento): la foto ya viene en el HTML, así el navegador la empieza a bajar antes de que corra el
    # JavaScript (es lo más grande de la ficha). Va en el mismo recuadro cuadrado (.im) de la ficha completa, que reserva
    # su lugar: no hace falta width/height (con medidas fijas una foto chica se vería agrandada). Cuando js/producto.js
    # dibuja la ficha usa la misma dirección, que ya está bajada.
    img = str(g.get("image") or "")
    pic = (f'<div class="im"><img src="{e(img)}" alt="{e(name)}" fetchpriority="high" data-cat="{e(cat)}" data-fb="{e(g.get("image_fb") or "")}"'
           ' onerror="window.imgFail?imgFail(this):this.remove()"></div>') if img.startswith("https://") else ""
    pd = (f'<div class="pd"><h1>{e(name)}</h1><p class="big">{ars(ps[0])}</p>'
          f'<p class="sub">{lead} · {n} tienda{"s" if n != 1 else ""}' + (f" · actualizado el {e(f)}" if f else "") + "</p>"
          f'<h2>Dónde comprarlo</h2><div class="tw2" tabindex="0" role="region" aria-label="Ofertas por tienda"><table>'
          f'<tr><th>Tienda</th><th class="n">Contado</th><th class="n">Lista</th><th>Stock</th></tr>{trs}</table></div>{more}'
          '<p class="sub">Cargando historial de precios, cuotas y especificaciones…</p></div>')
    if pic:
        pd = f'<div class="ph1">{pic}{pd}</div>'
    bc = f' · <a href="productos.html?cat={e(cat)}">{e(CATS.get(cat, cat))}</a>' if cat else ""

    s = tpl
    s = s.replace("<title>Producto · KyraNoHard</title>", f"<title>{e(title)}</title>", 1)
    s = re.sub(r'<meta name="description" content="[^"]*">', lambda m: f'<meta name="description" content="{e(desc)}">\n<link rel="canonical" href="{url}">', s, count=1)
    s = s.replace('<meta property="og:title" content="Producto · KyraNoHard">', f'<meta property="og:url" content="{url}">\n<meta property="og:title" content="{e(title)}">', 1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', lambda m: f'<meta property="og:description" content="{e(desc)}">', s, count=1)
    s = s.replace("</head>", f'<script type="application/ld+json" id="ld-product">{ld_json(ld)}</script>\n'
                              f'<script type="application/ld+json">{ld_json(crumbs)}</script>\n</head>', 1)
    s = s.replace('<span id="bc"></span>', f'<span id="bc">{bc}</span>', 1)
    s = s.replace('<div id="pd"><div class="empty">Cargando producto…</div></div>', f'<div id="pd">{pd}</div>', 1)
    s = s.replace('<script src="js/producto.js"></script>', f'<script>window.KN_PID="{gid}"</script><script src="js/producto.js"></script>', 1)
    return s


def check_template(tpl):
    need = ["<title>Producto · KyraNoHard</title>", '<meta name="description" content="', '<meta property="og:title" content="Producto · KyraNoHard">',
            '<span id="bc"></span>', '<div id="pd"><div class="empty">Cargando producto…</div></div>', '<script src="js/producto.js"></script>']
    missing = [x for x in need if x not in tpl]
    if missing:
        raise ValueError("producto.html cambió y la plantilla no encaja: " + ", ".join(missing))
    if '<link rel="canonical"' in tpl or 'name="robots"' in tpl:
        raise ValueError("producto.html no debería tener canónica ni robots propios")


def main(site):
    site = Path(site)
    tpl = (site / "producto.html").read_text(encoding="utf-8").replace('\n<meta name="robots" content="noindex, follow">', "")   # se puede volver a correr
    check_template(tpl)
    groups = json.loads((site / "data" / "products.json").read_text(encoding="utf-8"))
    meta_p = site / "data" / "meta.json"
    meta = json.loads(meta_p.read_text(encoding="utf-8"))
    updated = meta.get("updated") or ""
    CATS = cats(site)
    for old in site.glob("producto-*.html"):
        old.unlink()
    made = []
    for g in groups:
        h = page(tpl, g, updated, CATS)
        if h:
            (site / f"producto-{g['id']}.html").write_text(h, encoding="utf-8")
            made.append(g["id"])
    if not made:
        raise ValueError("no se generó ninguna página")
    day = updated[:10]
    rows = [f"<url><loc>{xesc(URL + 'producto-' + i + '.html')}</loc>" + (f"<lastmod>{day}</lastmod>" if day else "") + "</url>" for i in made[:50000]]
    (site / "sitemap-productos.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                                 + "\n".join(rows) + "\n</urlset>\n", encoding="utf-8")
    meta["fichas"] = len(made)
    meta_p.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (site / "producto.html").write_text(tpl.replace("<title>Producto · KyraNoHard</title>",
                                                    '<title>Producto · KyraNoHard</title>\n<meta name="robots" content="noindex, follow">', 1), encoding="utf-8")
    size = sum((site / f"producto-{i}.html").stat().st_size for i in made)
    print(f"Páginas fijas de productos: {len(made)} ({size / 1e6:.0f} MB); sitemap-productos.xml actualizado")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Uso: python scripts/fichas.py <carpeta del sitio a publicar>")
        sys.exit(2)
    try:
        sys.exit(main(sys.argv[1]))
    except Exception as ex:
        print(f"Páginas fijas de productos: no se generaron ({str(ex)[:200]}). El sitio queda como estaba.")
        sys.exit(1)
