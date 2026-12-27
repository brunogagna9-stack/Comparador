"""Pasa a letra normal los nombres escritos casi todo en MAYÚSCULAS.

Aprende de los nombres que las tiendas ya escriben bien (mayúsculas y minúsculas mezcladas):
- las palabras que ahí aparecen en MAYÚSCULAS (MSI, RGB, SSD, HDMI) se dejan en MAYÚSCULAS;
- las demás toman la forma más común en esos nombres, con tilde si la tiene («Cámara», «Kingston», «GeForce»);
- lo que lleva números (16GB, B850M-E, 5600MHZ, CP-9020310-AR) no se toca.
Solo cambia mayúsculas y minúsculas (y tildes): nunca agrega, quita ni reordena palabras."""
import re
import unicodedata
from collections import Counter, defaultdict

STOP = {"de", "del", "la", "las", "el", "los", "con", "sin", "y", "e", "en", "para", "por", "a", "al", "o", "u"}
# palabras con tilde que cambian de sentido sin ella: no se les pone tilde aprendida
_SIN_TILDE = {"esta", "este", "estas", "estos", "solo", "mas", "como", "que", "cual", "donde", "cuando", "si", "tu", "mi", "el", "se", "te", "de", "video", "videos"}
# tildes que el castellano siempre lleva y que las tiendas en MAYÚSCULAS suelen omitir
TILDES = {k: v for v in """Cámara Térmica Térmico Mecánico Mecánica Batería Baterías Inalámbrico Inalámbrica Ergonómico Ergonómica
    Gráfica Gráficas Máximo Máxima Energía Línea Eléctrico Eléctrica Electrónico Electrónica Económico Automático Automática
    Óptico Óptica Magnético Magnética Metálico Metálica Plástico Acústico Estéreo Micrófono Micrófonos Teléfono Bluetooth
    Neón Módulo Módulos Señal Diseño Pequeño Compañía Cerámica Silicón Protección Edición Función Conexión Extensión
    Adaptación Ventilación Refrigeración Iluminación Lámpara Cámaras Básico Básica Clásico Clásica Rápido Rápida
    Tecnología Mágico Dinámico Portátil Fotográfica Híbrido Pequeña Rústico Público Único Única Música Pantalla
    Analógico Digital Teclado Mouse Auricular Auriculares""".split() for k in ["".join(c for c in unicodedata.normalize("NFD", v.lower()) if unicodedata.category(c) != "Mn")]}
_ALFA = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+")


def _key(w):
    return "".join(c for c in unicodedata.normalize("NFD", w.lower()) if unicodedata.category(c) != "Mn")


def proporcion(n):
    """Qué parte de las letras del nombre está en MAYÚSCULAS (0 si tiene menos de 6 letras)."""
    letras = [c for c in n if c.isalpha()]
    return sum(c.isupper() for c in letras) / len(letras) if len(letras) >= 6 else 0.0


class Minusculas:
    def __init__(self, nombres, umbral=0.8):
        self.umbral = umbral
        self.mayus, self.otras, formas = Counter(), Counter(), defaultdict(Counter)
        for n in nombres:
            if not 0 < proporcion(n) < 0.6:
                continue
            for trozo in n.split():
                if any(c.isdigit() for c in trozo):
                    continue
                for w in _ALFA.findall(trozo):
                    k = _key(w)
                    if len(w) >= 2 and w.isupper():
                        self.mayus[k] += 1
                    elif len(w) >= 2:
                        self.otras[k] += 1
                        formas[k][w] += 1
        self.forma = {}
        for k, cnt in formas.items():
            f, c = cnt.most_common(1)[0]
            con_tilde = [(x, y) for x, y in cnt.items() if _key(x) != x.lower() and y >= 2]
            if con_tilde and k not in _SIN_TILDE and len(k) > 3:
                f = max(con_tilde, key=lambda t: t[1])[0]
            elif c < 2:
                continue
            self.forma[k] = f

    def _sigla(self, k, largo):
        m, o = self.mayus[k], self.otras[k]
        if largo <= 4:   # palabras cortas en MAYÚSCULAS suelen ser siglas o marcas (MSI, LG, HDMI, TUF)
            return not (o >= 3 * max(m, 1) and o >= 3)
        return m >= 3 and m >= o

    def _palabra(self, w, primera, solo):
        if not w.isupper() or (len(w) < 2 and not solo):
            return w
        k = _key(w)
        if k in STOP and (len(w) > 1 or solo):
            return w.capitalize() if primera else w.lower()
        if self._sigla(k, len(w)):
            return w
        f = TILDES.get(k) or self.forma.get(k) or w.capitalize()
        if f.islower():
            f = f.capitalize()
        if primera and f[:1].islower():
            f = f[:1].upper() + f[1:]
        return f

    def nombre(self, n):
        """El nombre en letra normal, o tal cual si no está casi todo en MAYÚSCULAS."""
        if not n or proporcion(n) < self.umbral:
            return n
        partes, primera = re.split(r"(\s+)", n), True
        for i, trozo in enumerate(partes):
            if not trozo or trozo.isspace():
                continue
            if any(c.isdigit() for c in trozo):
                primera = False
                continue

            def rep(m):
                nonlocal primera
                w = self._palabra(m.group(0), primera, m.group(0) == trozo)
                primera = False
                return w
            partes[i] = _ALFA.sub(rep, trozo)
        return "".join(partes)
