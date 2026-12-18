"""Verifica que los datos generados sean válidos ANTES de publicar la web.
Si algo está dañado (JSON roto, marcas de conflicto de Git, catálogo vacío) sale con error y no se publica:
así la web nunca queda sin productos por un archivo roto. Uso: python scripts/check_data.py"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MARK = re.compile(r"^(<<<<<<<|=======|>>>>>>>)", re.M)


def check(root=ROOT):
    errs = []
    for folder in ("site/data", "raw"):
        for f in sorted((root / folder).glob("*.json")) if (root / folder).exists() else []:
            txt = f.read_text(encoding="utf-8")
            if MARK.search(txt):
                errs.append(f"{f.relative_to(root)}: tiene marcas de conflicto de Git (<<<<<<< / >>>>>>>)")
                continue
            try:
                json.loads(txt)
            except Exception as e:
                errs.append(f"{f.relative_to(root)}: JSON inválido ({e})")
    p = root / "site/data/products.json"
    if p.exists() and not errs:
        d = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(d, list) or len(d) < 50:
            errs.append(f"products.json tiene {len(d) if isinstance(d, list) else '?'} productos (se esperan cientos): no se publica")
    elif not p.exists():
        errs.append("falta site/data/products.json")
    # actualización 38: si están las partes del catálogo (site/data/p512/NN.json), tienen que estar todas y tener
    # todos los productos; si no existen, las fichas usan el catálogo completo y no es un error.
    # act. 55: la carpeta y la cantidad de partes salen de build_data.py (SHARD_DIR y SHARDS), así no se desfasan.
    try:
        sys.path.insert(0, str(ROOT))
        import build_data as _bd
        n_sh, sh_dir = _bd.SHARDS, _bd.SHARD_DIR
    except Exception:
        n_sh, sh_dir = 512, "p512"
    sh = root / "site/data" / sh_dir
    if sh.exists() and p.exists() and not errs:
        files = sorted(sh.glob("*.json"))
        try:
            ids = set()
            for f in files:
                ids.update(json.loads(f.read_text(encoding="utf-8")).get("g", {}))
            want = {g["id"] for g in json.loads(p.read_text(encoding="utf-8"))}
            if files and (len(files) != n_sh or ids != want):
                errs.append(f"site/data/{sh_dir}: {len(files)} partes con {len(ids)} productos (se esperan {n_sh} con {len(want)}): no se publica")
        except Exception as e:
            errs.append(f"site/data/{sh_dir}: parte ilegible ({e})")
    # actualización 39: archivos por categoría (site/data/cat/<cat>.json): si están, entre todos tienen todo el catálogo
    cd = root / "site/data/cat"
    if cd.exists() and p.exists() and not errs:
        try:
            ids = set()
            for f in cd.glob("*.json"):
                if f.name == "_lista.json":   # act. 55: el catálogo liviano se revisa aparte (tiene todo, taparía un faltante)
                    continue
                ids.update(g["id"] for g in json.loads(f.read_text(encoding="utf-8")).get("g", []))
            want = {g["id"] for g in json.loads(p.read_text(encoding="utf-8"))}
            if ids and ids != want:
                errs.append(f"site/data/cat: {len(ids)} productos (se esperan {len(want)}): no se publica")
            li = cd / "_lista.json"
            if li.exists():
                lg = json.loads(li.read_text(encoding="utf-8")).get("g")
                if not isinstance(lg, list) or {g["id"] for g in lg} != want or len(lg) != len(want):
                    errs.append(f"site/data/cat/_lista.json: no tiene los {len(want)} productos del catálogo: no se publica")
        except Exception as e:
            errs.append(f"site/data/cat: archivo ilegible ({e})")
    return errs



# las categorías del menú: si alguna queda en 0 (una tienda que no se pudo leer, un cambio de nombres), no se publica
PRINCIPALES = ("placas-de-video", "procesadores", "motherboards", "memorias-ram", "almacenamiento", "fuentes", "gabinetes",
               "refrigeracion", "monitores", "notebooks", "pcs-armadas", "mouses", "teclados", "auriculares")


def coherencia(root=ROOT):
    """Revisión 16/12/2026 · robot de coherencia y regla «nunca 0»: la portada, la lista y la ficha tienen que decir lo
    mismo con los mismos datos. Si algo no cierra, no se publica y la web sigue con los datos anteriores."""
    errs = []
    sd = root / "site/data"
    if not (sd / "products.json").exists() or not (sd / "home.json").exists():
        return errs
    sys.path.insert(0, str(root))
    import build_data as bd
    prods = json.loads((sd / "products.json").read_text(encoding="utf-8"))
    home = json.loads((sd / "home.json").read_text(encoding="utf-8"))
    hp = sd / "history.json"
    hist = json.loads(hp.read_text(encoding="utf-8")) if hp.exists() else {}
    hoy = str((json.loads((sd / "meta.json").read_text(encoding="utf-8")) if (sd / "meta.json").exists() else {}).get("updated", ""))[:10]
    by = {g["id"]: g for g in prods}
    cnt = {}
    for g in prods:
        cnt[g.get("category")] = cnt.get(g.get("category"), 0) + 1
    for k in PRINCIPALES:
        if not cnt.get(k):
            errs.append(f"la categoría {k} quedó con 0 productos")
    for k, n in (home.get("cats") or {}).items():
        if n != cnt.get(k, 0):
            errs.append(f"la portada dice {n} productos en {k} y el catálogo tiene {cnt.get(k, 0)}")
    for d in home.get("drops") or []:
        g = by.get(d["id"])
        if not g or not bd.cambio_ok(g) or (g.get("chg") or {}).get("pct") != d["chg"]["pct"]:
            errs.append(f"la baja de la portada «{d['name']}» no coincide con su ficha")
    malos = 0
    for g in prods:
        if g.get("low"):
            o = g.get("offers") or []
            v = bd.price_verdict(g, hist, hoy) if hoy else None
            if not o or o[0].get("stock") is False or len({x["store"] for x in o}) < 2 or v not in ("buen", "baja", None):
                malos += 1
                if malos <= 5:
                    errs.append(f"«{g['name']}» dice mínimo histórico en la lista pero la ficha no (o no tiene stock)")
    return errs


REPUTACION_MAX_DIAS = 30   # el auditor recomienda actualizarla cada mes


def avisos(root=ROOT, hoy=None):
    """auditoría 18/12 · «reputación del 14/11»: la reputación de las tiendas (stores.json) se carga a mano, con su fecha
    de consulta (Google Maps no permite leerla con programas). Este aviso NO frena la publicación: solo deja a la vista,
    en el registro de cada corrida, cuándo hace falta volver a consultarla."""
    import datetime as dt
    out = []
    try:
        st = json.loads((root / "site/data/stores.json").read_text(encoding="utf-8")).get("stores") or {}
    except Exception:
        return out
    hoy = hoy or dt.date.today()
    viejas = {}
    for name, s in st.items():
        for r in (s or {}).get("reputation") or []:
            try:
                d = dt.date.fromisoformat(str(r.get("date"))[:10])
            except ValueError:
                continue
            if (hoy - d).days > REPUTACION_MAX_DIAS:
                viejas.setdefault(d.isoformat(), []).append(name)
    for d, names in sorted(viejas.items()):
        out.append(f"la reputación de {len(names)} tiendas se consultó el {d} (más de {REPUTACION_MAX_DIAS} días): "
                   f"conviene volver a consultarla y actualizar stores.json")
    return out


if __name__ == "__main__":
    for x in avisos():
        print(f"::warning::{x}")
    e = check()
    if not e:
        e = coherencia()
    for x in e:
        print("ERROR:", x)
    if e:
        sys.exit(1)
    print("Datos válidos.")
