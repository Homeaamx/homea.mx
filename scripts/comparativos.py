"""Arma las tarjetas de /herramientas#comparativos desde data/comparativos.json.

Uso: python3 scripts/comparativos.py
Reemplaza lo que está entre <!-- comparativos:inicio --> y <!-- comparativos:fin -->
en preview/herramientas.html (y los conteos de los filtros). Para una edición nueva
de un comparativo: subir el PDF a Shopify Files, cambiar 'url' y 'paginas' en el JSON
y volver a correr este script. La foto de cada tarjeta es una imagen representativa de la
categoría (foto_origen en el JSON), recortada a 4:3 en public/ y preview/assets/comparativos.
"""
import html
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGINA = ROOT / "preview" / "herramientas.html"
DATOS = json.loads((ROOT / "data" / "comparativos.json").read_text(encoding="utf-8"))["comparativos"]

CATEGORIAS = [  # orden de los filtros
    ("coccion", "Cocción"),
    ("refrigeracion", "Refrigeración"),
    ("lavado", "Lavado y tarjas"),
    ("exterior", "Asadores"),
    ("cafe", "Café"),
]
NOMBRE = dict(CATEGORIAS)
FLECHA = ('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" '
          'stroke="currentColor" stroke-width="1.6"/></svg>')
e = lambda t: html.escape(str(t), quote=True)


def tarjeta(c: dict) -> str:
    img = c["imagen"]
    chica = img.replace(".webp", "-480.webp")
    return f"""    <a class="cmp-card" data-cat="{c['categoria']}" href="{e(c['url'])}" target="_blank" rel="noopener" data-track="comparativo_pdf" data-label="{e(c['slug'])}">
      <div class="cmp-portada"><img src="{e(img)}" srcset="{e(chica)} 480w, {e(img)} 900w" sizes="(max-width: 640px) 100vw, (max-width: 1180px) 50vw, 25vw" width="900" height="675" loading="lazy" decoding="async" alt="{e(c['titulo'])}: comparativo de marcas y modelos HOMEA"></div>
      <div class="cmp-info">
        <div class="cmp-top"><span class="cmp-cat">{e(NOMBRE[c['categoria']])}</span><span class="cmp-meta">PDF · <span class="figures">{c['paginas']}</span> págs.</span></div>
        <h3>{e(c['titulo'])}</h3>
        <p>{e(c['nota'])}</p>
        <div class="cmp-pie"><span class="cmp-ir">Ver comparativo {FLECHA}</span></div>
      </div>
    </a>"""


def filtros() -> str:
    n = Counter(c["categoria"] for c in DATOS)
    chips = [f'<button class="cmp-chip is-on" type="button" data-cmp-filtro="todos" aria-pressed="true">Todos <span class="figures">{len(DATOS)}</span></button>']
    for clave, nombre in CATEGORIAS:
        if n[clave]:
            chips.append(f'<button class="cmp-chip" type="button" data-cmp-filtro="{clave}" aria-pressed="false">{nombre} <span class="figures">{n[clave]}</span></button>')
    return "\n      ".join(chips)


def reemplazar(texto: str, inicio: str, fin: str, nuevo: str) -> str:
    i = texto.index(inicio) + len(inicio)
    j = texto.index(fin, i)
    return texto[:i] + "\n" + nuevo + "\n    " + texto[j:]


html_pag = PAGINA.read_text(encoding="utf-8")
orden = {c: i for i, (c, _) in enumerate(CATEGORIAS)}
datos = sorted(DATOS, key=lambda c: orden[c["categoria"]])
html_pag = reemplazar(html_pag, "<!-- comparativos:inicio -->", "<!-- comparativos:fin -->", "\n".join(tarjeta(c) for c in datos))
html_pag = reemplazar(html_pag, "<!-- comparativos-filtros:inicio -->", "<!-- comparativos-filtros:fin -->", "      " + filtros())
PAGINA.write_text(html_pag, encoding="utf-8")
print(f"{len(datos)} comparativos en preview/herramientas.html")
