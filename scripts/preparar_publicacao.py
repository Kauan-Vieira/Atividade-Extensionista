"""Copia o site para uma pasta pronta para ir ao ar, com o endereço definitivo nas páginas.

O endereço completo só existe na hora de publicar, e é dele que dependem a imagem de
compartilhamento, o endereço oficial de cada página e o mapa do site para os buscadores.

Uso: python scripts/preparar_publicacao.py https://endereco-do-site/ pasta-de-saida
"""
import shutil
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
PAGINAS = {"index.html": "", "sobre.html": "sobre.html"}


def preparar(endereco, destino):
    endereco = endereco.rstrip("/") + "/"
    destino = Path(destino)
    shutil.copytree(SITE, destino, ignore=shutil.ignore_patterns("*.md"))
    for arquivo, caminho in PAGINAS.items():
        pagina = destino / arquivo
        etiquetas = f"""<link rel="canonical" href="{endereco}{caminho}">
<meta property="og:url" content="{endereco}{caminho}">
<meta property="og:image" content="{endereco}capa.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Mapa de Curitiba com os bairros coloridos conforme a quantidade de árvores">
<meta name="twitter:card" content="summary_large_image">
</head>"""
        pagina.write_text(pagina.read_text(encoding="utf-8").replace("</head>", etiquetas, 1), encoding="utf-8")
    urls = "".join(f"<url><loc>{endereco}{caminho}</loc></url>" for caminho in PAGINAS.values())
    (destino / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n',
        encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    preparar(*sys.argv[1:])
