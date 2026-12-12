"""Informe de pesos de lo que se publica (act. 55, juez de rendimiento).

Solo INFORMA: nunca frena la publicación (en el workflow corre con continue-on-error y este script siempre termina
con código 0). Mide cuánto pesa comprimido (gzip -9, parecido a lo que manda GitHub Pages) cada archivo de datos que
bajan las páginas, y marca con ⚠ los que pasan los límites que propuso el juez de rendimiento:

    inicio de Productos (data/cat/_inicio.json)  > 80 KB      una parte de fichas (data/p512/NNN.json) > 40 KB
    una categoría (data/cat/<cat>.json)          > 300 KB     armar.json > 700 KB      buscar.json > 1 MB

Uso:  python scripts/pesos.py [carpeta del sitio]      (por omisión, site/)
Si existe la variable GITHUB_STEP_SUMMARY (GitHub Actions), el informe se agrega al resumen de la ejecución.
"""
import gzip
import os
import re
import sys
from pathlib import Path

KB = 1024
LIMITES = {"inicio": 80 * KB, "parte": 40 * KB, "categoria": 300 * KB, "armar": 700 * KB, "buscar": 1024 * KB}


def gz(path):
    try:
        b = Path(path).read_bytes()
    except OSError:
        return None, None
    return len(b), len(gzip.compress(b, 9))


def kb(n):
    return "—" if n is None else f"{n / KB:,.0f} KB".replace(",", ".")


def medir(site):
    data = Path(site) / "data"
    if not data.is_dir():
        raise FileNotFoundError(f"no está la carpeta {data}")
    filas, avisos = [], []

    def fila(nombre, path, limite=None):
        raw, comp = gz(path)
        if raw is None:
            return None
        malo = limite is not None and comp > limite
        filas.append((nombre, raw, comp, limite, malo))
        if malo:
            avisos.append(f"{nombre}: {kb(comp)} comprimido (límite {kb(limite)})")
        return comp

    for nombre in ("products.json", "history.json", "buscar.json", "armar.json", "armar_per.json", "encontra.json",
                   "specs.json", "hardware.json", "home.json", "meta.json", "config.json"):
        fila(nombre, data / nombre, LIMITES.get(nombre.split(".")[0]))
    cat = data / "cat"
    if cat.is_dir():
        fila("cat/_inicio.json", cat / "_inicio.json", LIMITES["inicio"])
        fila("cat/_lista.json", cat / "_lista.json")
        cats = sorted(p for p in cat.glob("*.json") if not p.name.startswith("_"))
        mayor = None
        for p in cats:
            raw, comp = gz(p)
            if comp is not None and (mayor is None or comp > mayor[2]):
                mayor = (p.name, raw, comp)
            if comp is not None and comp > LIMITES["categoria"]:
                avisos.append(f"cat/{p.name}: {kb(comp)} comprimido (límite {kb(LIMITES['categoria'])})")
        if mayor:
            filas.append((f"categoría más pesada (cat/{mayor[0]}, de {len(cats)})", mayor[1], mayor[2], LIMITES["categoria"], mayor[2] > LIMITES["categoria"]))
    partes = [p for d in data.iterdir() if d.is_dir() and re.fullmatch(r"p\d*", d.name) for p in d.glob("*.json")]
    if partes:
        medidas = sorted((gz(p)[1] or 0, p) for p in partes)
        n_malas = sum(1 for c, _ in medidas if c > LIMITES["parte"])
        c, p = medidas[-1]
        filas.append((f"parte de fichas más pesada ({p.parent.name}/{p.name}, de {len(partes)})", p.stat().st_size, c, LIMITES["parte"], c > LIMITES["parte"]))
        filas.append((f"parte de fichas típica (mediana)", None, medidas[len(medidas) // 2][0], None, False))
        if n_malas:
            avisos.append(f"{n_malas} partes de fichas pasan {kb(LIMITES['parte'])} (la mayor: {kb(c)})")
    return filas, avisos


def informe(site):
    filas, avisos = medir(site)
    out = ["### Pesos de los datos publicados (solo informa; no frena nada)", "",
           "| Archivo | Sin comprimir | Comprimido (gzip) | Límite | |", "|---|---:|---:|---:|---|"]
    for nombre, raw, comp, lim, malo in filas:
        out.append(f"| {nombre} | {kb(raw)} | {kb(comp)} | {kb(lim) if lim else ''} | {'⚠' if malo else ''} |")
    out.append("")
    out.append("**Para revisar:** " + "; ".join(avisos) if avisos else "Todo dentro de los límites del juez de rendimiento.")
    return "\n".join(out) + "\n"


def main(argv):
    site = argv[1] if len(argv) > 1 else str(Path(__file__).resolve().parent.parent / "site")
    try:
        txt = informe(site)
    except Exception as e:  # nunca frena: es solo un informe
        txt = f"No se pudieron medir los pesos: {e}\n"
    print(txt)
    resumen = os.environ.get("GITHUB_STEP_SUMMARY")
    if resumen:
        try:
            with open(resumen, "a", encoding="utf-8") as f:
                f.write(txt)
        except OSError:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
