"""Canal de Telegram con las bajas reales del día de KyraNoHard.

  python scripts/telegram_bajas.py              vista previa: muestra el mensaje y no manda nada
  python scripts/telegram_bajas.py --enviar     lo manda al canal, SOLO si están las tres cosas:
                                                secreto TELEGRAM_BOT_TOKEN, secreto TELEGRAM_CHAT_ID y variable TELEGRAM_ENVIAR=1

Qué es una «baja real»: el mismo criterio del cartel «¿Es buen momento para comprar?» de la ficha (DET.usual y
DET.verdict en site/js/detail.js). Precio habitual = mediana del mejor precio de cada día en los últimos 30 días, sin
contar hoy, con el historial de las ofertas actuales; hacen falta 14 días con datos. Entra al canal solo si:
  - el producto bajó de precio en los últimos 3 días (al menos 3 %), y
  - hoy está al menos 5 % por debajo de su precio habitual (lo que la ficha llama «Baja real»), y
  - no es una «oferta dudosa» (antes estaba más caro que las demás tiendas), ni un precio inusual, ni sin stock,
    ni de una tienda que no se pudo leer en la última actualización, ni un producto con precios muy distintos entre tiendas.
Para no repetir: un producto que ya salió en los últimos 7 días solo vuelve si bajó otro 3 % más.
Lo que ya se mandó se guarda en el archivo que se pasa con --estado (en GitHub lo conserva la caché de Actions).
Solo usa la biblioteca estándar de Python.
"""
import argparse
import datetime as dt
import html
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
SITE_URL = os.environ.get("SITE_URL", "https://kyranohard.com.ar/")
MAX_ITEMS = 8              # productos por mensaje
MIN_BAJO_HABITUAL = 0.05   # al menos 5 % por debajo del precio habitual (igual que «Baja real» en la ficha)
MIN_DIAS = 14              # días con datos para poder opinar (igual que la ficha)
VENTANA = 30               # días para el precio habitual (igual que la ficha)
DIAS_BAJA = 3              # la baja tiene que haber pasado en los últimos 3 días
MIN_BAJA = 3.0             # y ser de al menos 3 %
NO_REPETIR = 7             # días sin repetir un producto
REBAJA_EXTRA = 0.03        # salvo que haya bajado otro 3 %
MAX_UNA_TIENDA = 0.45      # con una sola tienda, una baja de más de 45 % puede ser un error de la tienda: no entra
DIA = 86400


def ars(n):
    return "$" + f"{round(n):,}".replace(",", ".")


def precio(o):
    return o.get("price_cash") if o.get("price_cash") is not None else o.get("price_list")


def ts(fecha):
    return dt.datetime.fromisoformat(str(fecha)[:10]).replace(tzinfo=dt.timezone.utc).timestamp()


def habitual(g, hist, hoy):
    """Lo mismo que DET.usual: → (mediana, días con datos, precio de hoy) o None."""
    t1 = ts(hoy)
    ofertas = [o for o in g.get("offers") or [] if not o.get("anom") and o.get("stock") is not False]
    series = []
    for o in ofertas:
        s = sorted(((ts(x[0]), x[1]) for x in hist.get(o.get("k"), []) if x and x[0] and x[1] and x[1] > 0), key=lambda x: x[0])   # estable, como en JS
        if s:
            series.append(s)
    vals = []
    for d in range(1, VENTANA + 1):
        t, best = t1 - d * DIA, None
        for s in series:
            v = None
            for x in s:
                if x[0] <= t:
                    v = x[1]
                else:
                    break
            if v is not None and (best is None or v < best):
                best = v
        if best is not None:
            vals.append(best)
    cur = precio(ofertas[0]) if ofertas else None
    if len(vals) < MIN_DIAS or not cur or cur <= 0:
        return None
    vals.sort()
    m = len(vals) // 2
    med = vals[m] if len(vals) % 2 else (vals[m - 1] + vals[m]) / 2
    return med, len(vals), cur


def candidatos(groups, hist, meta, hoy):
    tiendas = (meta or {}).get("stores") or {}
    desde = (dt.date.fromisoformat(hoy[:10]) - dt.timedelta(days=DIAS_BAJA)).isoformat()
    out = []
    for g in groups:
        c = g.get("chg")
        if not c or c.get("pct", 0) > -MIN_BAJA or c.get("hi") or g.get("dif") or str(c.get("date", "")) < desde:
            continue
        top = next((o for o in g.get("offers") or [] if not o.get("anom") and o.get("stock") is not False), None)
        if not top or top is not g["offers"][0]:
            continue
        if (tiendas.get(top.get("store")) or {}).get("ok") is False:
            continue
        u = habitual(g, hist, hoy)
        if not u:
            continue
        med, dias, cur = u
        bajo = (cur - med) / med
        n = len({o.get("store") for o in g["offers"] if o.get("stock") is not False})
        if bajo > -MIN_BAJO_HABITUAL or (n < 2 and bajo < -MAX_UNA_TIENDA):
            continue
        out.append({"id": g["id"], "name": g["name"], "precio": cur, "antes": c.get("prev"), "habitual": med, "bajo": bajo,
                    "dias": dias, "tienda": top.get("store"), "efectivo": top.get("price_cash") is not None, "tiendas": n})
    # primero los que se venden en dos o más tiendas (ahí la comparación dice más), de la baja más grande a la más chica
    out.sort(key=lambda r: (r["tiendas"] < 2, r["bajo"]))
    vistos, unicos = set(), []
    for r in out:   # variantes de color del mismo producto (misma tienda y mismo precio): una sola vez
        clave = (r["tienda"], round(r["precio"]), " ".join(r["name"].lower().split()[:3]))
        if clave not in vistos:
            vistos.add(clave)
            unicos.append(r)
    return unicos


def filtrar_repetidos(rows, estado, hoy):
    enviados, out = estado.get("enviados", {}), []
    for r in rows:
        e = enviados.get(r["id"])
        if e and (dt.date.fromisoformat(hoy) - dt.date.fromisoformat(e[0])).days < NO_REPETIR and r["precio"] > e[1] * (1 - REBAJA_EXTRA):
            continue
        out.append(r)
    return out


def corto(nombre, n=80):
    nombre = " ".join(str(nombre).split())
    return nombre if len(nombre) <= n else nombre[:n - 1].rsplit(" ", 1)[0] + "…"


def link(gid):
    return f"{SITE_URL}producto-{urllib.parse.quote(str(gid))}.html"


def mensaje(rows, fecha):
    d = dt.date.fromisoformat(fecha[:10])
    t = [f"📉 <b>Bajas reales de hardware · {d.day}/{d.month}</b>",
         "Productos que hoy están más baratos que lo que costaron el último mes.", ""]
    for k, r in enumerate(rows, 1):
        antes = f" (antes {ars(r['antes'])})" if r.get("antes") and r["antes"] > r["precio"] else ""
        forma = " en efectivo" if r["efectivo"] else ""
        tiendas = f" · comparado en {r['tiendas']} tiendas" if r.get("tiendas", 0) >= 2 else ""
        t += [f"{k}. <b>{html.escape(corto(r['name']))}</b>",
              f"{ars(r['precio'])}{forma} en {html.escape(r['tienda'])}{antes}",
              f"{round(-r['bajo'] * 100)}% menos que su precio habitual de {r['dias']} días{tiendas} · <a href=\"{html.escape(link(r['id']))}\">comparar en KyraNoHard</a>",
              ""]
    t += ["Los precios cambian rápido y pueden agotarse: confirmalos en la tienda antes de comprar.",
          f"Todos los precios: {SITE_URL}"]
    return "\n".join(t)


def enviar(texto, token, chat, abrir=urllib.request.urlopen):
    datos = urllib.parse.urlencode({"chat_id": chat, "text": texto, "parse_mode": "HTML", "disable_web_page_preview": "true"}).encode()
    try:
        with abrir(urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", data=datos), timeout=30) as r:
            res = json.loads(r.read())
    except urllib.error.HTTPError as e:   # p. ej. el bot no es administrador del canal, o el canal está mal escrito
        try:
            motivo = json.loads(e.read()).get("description")
        except Exception:
            motivo = f"error {e.code}"
        raise SystemExit(f"Telegram no aceptó el mensaje: {motivo}. Revisá que el bot sea administrador del canal y el nombre del canal.")
    if not res.get("ok"):
        raise RuntimeError("Telegram no aceptó el mensaje: " + str(res.get("description")))
    return res


def main(argv=None, env=os.environ):
    ap = argparse.ArgumentParser()
    ap.add_argument("--enviar", action="store_true")
    ap.add_argument("--datos", default=str(ROOT / "site" / "data"))
    ap.add_argument("--estado", default=str(ROOT / "telegram_estado.json"))
    a = ap.parse_args(argv)
    dirdata, pe = Path(a.datos), Path(a.estado)
    hoy = dt.datetime.now(ZoneInfo("America/Argentina/Buenos_Aires")).date().isoformat()
    estado = json.loads(pe.read_text(encoding="utf-8")) if pe.exists() else {}
    if estado.get("ultimo") == hoy and a.enviar:
        print("Hoy ya salió el mensaje del día: no se manda otro.")
        return 0
    meta = json.loads((dirdata / "meta.json").read_text(encoding="utf-8"))
    fecha = str(meta.get("updated", ""))[:10]
    if not fecha or (dt.date.fromisoformat(hoy) - dt.date.fromisoformat(fecha)).days > 1:
        print("Los precios no son de hoy ni de ayer (¿falló la actualización?): no se manda nada.")
        return 0
    groups = json.loads((dirdata / "products.json").read_text(encoding="utf-8"))
    hist = json.loads((dirdata / "history.json").read_text(encoding="utf-8"))
    rows = filtrar_repetidos(candidatos(groups, hist, meta, fecha), estado, hoy)[:MAX_ITEMS]
    resumen = env.get("GITHUB_STEP_SUMMARY")
    if not rows:
        print("Hoy no hay bajas reales para contar: no se manda nada.")
        if resumen:
            Path(resumen).write_text("Hoy no hay bajas reales para el canal de Telegram.\n", encoding="utf-8")
        return 0
    while len(rows) > 1 and len(mensaje(rows, fecha)) > 4000:   # Telegram acepta hasta 4096 caracteres
        rows = rows[:-1]
    texto = mensaje(rows, fecha)
    print(texto)
    if resumen:
        Path(resumen).write_text("### Mensaje del canal de Telegram\n\n```\n" + texto + "\n```\n", encoding="utf-8")
    token, chat = env.get("TELEGRAM_BOT_TOKEN"), env.get("TELEGRAM_CHAT_ID")
    if not a.enviar:
        print("\n(Vista previa: no se mandó nada.)")
        return 0
    if not (token and chat and env.get("TELEGRAM_ENVIAR") == "1"):
        print("\n(No se mandó: falta el bot, el canal o la variable TELEGRAM_ENVIAR=1.)")
        return 0
    enviar(texto, token, chat)
    env_ = estado.setdefault("enviados", {})
    for r in rows:
        env_[r["id"]] = [hoy, r["precio"]]
    limite = (dt.date.fromisoformat(hoy) - dt.timedelta(days=30)).isoformat()
    estado["enviados"] = {k: v for k, v in env_.items() if v[0] >= limite}
    estado["ultimo"] = hoy
    pe.write_text(json.dumps(estado, ensure_ascii=False), encoding="utf-8")
    print("\nMandado al canal.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
