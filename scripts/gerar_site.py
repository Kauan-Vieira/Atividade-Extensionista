"""Prepara os arquivos de dados do site (pasta site/) a partir dos dados dos bairros.

Uso:
    python scripts/gerar_site.py          # site/dados.json: contornos, cobertura e histórico
    python scripts/gerar_site.py --copa   # também refaz as imagens da copa das árvores vista
                                          # do satélite (precisa das bibliotecas de requirements-coleta.txt)
"""
import argparse
import json
import math
import sys
import unicodedata
from pathlib import Path

import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from scripts.coletar_cobertura import (  # noqa: E402
    ARQ_BAIRROS, ARQ_CONTORNOS, ARQ_FONTES, ARQ_HISTORICO, GDAL, WORLDCOVER_ARVORES, WORLDCOVER_URL,
)

ARQ_DADOS = RAIZ / "site" / "dados.json"
ARQ_COPA = RAIZ / "site" / "copa.webp"
ARQ_COPA_DETALHE = RAIZ / "site" / "copa-detalhe.webp"  # carregada só quando alguém aproxima o mapa

META = 30        # regra 3-30-300: pelo menos 30% de copa por bairro
LARGURA = 1000   # largura do desenho do mapa; a altura sai da proporção da cidade
LARGURA_COPA = 1100
SIGLAS = {"xv": "XV", "cic": "CIC"}
MINUSCULAS = {"de", "da", "do", "das", "dos", "e"}


def nome_legivel(nome):
    """JARDIM DAS AMÉRICAS -> Jardim das Américas"""
    palavras = nome.lower().split()
    return " ".join(SIGLAS.get(p) or (p if i and p in MINUSCULAS else p.capitalize())
                    for i, p in enumerate(palavras))


def sem_acento(texto):
    return unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()


def definir_status(cobertura):
    return "critico" if cobertura < META / 2 else "alerta" if cobertura < META else "bom"


def limites(feats):
    pontos = [p for f in feats for anel in f["geometry"]["coordinates"] for p in anel]
    lons, lats = [p[0] for p in pontos], [p[1] for p in pontos]
    return min(lons), min(lats), max(lons), max(lats)


def projecao(feats):
    """Longitude/latitude -> coordenadas do desenho, corrigindo a largura pela latitude da cidade."""
    oeste, sul, leste, norte = limites(feats)
    fator = math.cos(math.radians((sul + norte) / 2))
    escala = LARGURA / ((leste - oeste) * fator)
    altura = round((norte - sul) * escala)
    return (lambda lon, lat: ((lon - oeste) * fator * escala, (norte - lat) * escala)), altura


def area_e_centro(anel):
    """Área e centroide do polígono (fórmula do cadarço), nas unidades do desenho."""
    area = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(anel, anel[1:]):
        c = x0 * y1 - x1 * y0
        area += c
        cx += (x0 + x1) * c
        cy += (y0 + y1) * c
    return abs(area / 2), [round(cx / (3 * area)), round(cy / (3 * area))]


def cobertura_total(bairros, areas):
    """Cobertura de um conjunto de bairros. Pesa pela área: bairro grande conta mais que pequeno."""
    total = sum(areas[b["nome"]] for b in bairros)
    return round(sum(b["cobertura"] * areas[b["nome"]] for b in bairros) / total, 1)


def montar_dados():
    feats = json.loads(ARQ_CONTORNOS.read_text(encoding="utf-8"))["features"]
    fontes = json.loads(ARQ_FONTES.read_text(encoding="utf-8"))
    cobertura = pd.read_csv(ARQ_BAIRROS).set_index("NOME")["cobertura_arborea"]
    posicao = cobertura.rank(ascending=False, method="min").astype(int)
    historico = pd.read_csv(ARQ_HISTORICO).pivot(index="NOME", columns="ano", values="vegetacao")
    projetar, altura = projecao(feats)

    bairros, areas = [], {}
    for f in feats:
        nome = f["properties"]["nome"]
        aneis = [[projetar(*p) for p in anel] for anel in f["geometry"]["coordinates"]]
        area, meio = area_e_centro(aneis[0])
        areas[nome_legivel(nome)] = area
        bairros.append({
            "nome": nome_legivel(nome),
            "regional": nome_legivel(f["properties"]["regional"].removeprefix("REGIONAL ")),
            "cobertura": float(cobertura[nome]),
            "status": definir_status(cobertura[nome]),
            "posicao": int(posicao[nome]),
            "vegetacao": [float(v) for v in historico.loc[nome]],
            "centro": meio,
            "contorno": "".join("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in anel[:-1]) + "Z" for anel in aneis),
        })
    bairros.sort(key=lambda b: sem_acento(b["nome"]))
    regionais = [{"nome": r, "cobertura": cobertura_total([b for b in bairros if b["regional"] == r], areas)}
                 for r in sorted({b["regional"] for b in bairros})]
    return {
        "largura": LARGURA, "altura": altura, "meta": META,
        "ano_cobertura": fontes["cobertura_arborea"]["ano"],
        "anos_vegetacao": [int(a) for a in historico.columns],
        "cobertura_cidade": cobertura_total(bairros, areas),
        "regionais": sorted(regionais, key=lambda r: r["cobertura"]),
        "bairros": bairros,
    }


def texto_dados():
    dados = montar_dados()
    bairros = dados.pop("bairros")
    # Um bairro por linha, para as mudanças ficarem legíveis no Git
    linhas = ",\n".join(json.dumps(b, ensure_ascii=False) for b in bairros)
    return json.dumps(dados, ensure_ascii=False)[:-1] + ', "bairros": [\n' + linhas + "\n]}\n"


def gerar_copa():
    """Recorta o mapa de árvores do WorldCover no contorno da cidade e salva como transparência."""
    import numpy as np
    import rasterio
    from PIL import Image
    from rasterio.features import rasterize
    from rasterio.windows import from_bounds

    feats = json.loads(ARQ_CONTORNOS.read_text(encoding="utf-8"))["features"]
    with rasterio.Env(**GDAL), rasterio.open(f"/vsicurl/{WORLDCOVER_URL}") as r:
        janela = from_bounds(*limites(feats), transform=r.transform).round_offsets().round_lengths()
        mapa = r.read(1, window=janela)
        cidade = rasterize([f["geometry"] for f in feats], out_shape=mapa.shape,
                           transform=r.window_transform(janela), fill=0, default_value=1, dtype="uint8")
    arvores = (np.isin(mapa, WORLDCOVER_ARVORES) & (cidade == 1)).astype("uint8") * 255
    proporcao = projecao(feats)[1] / LARGURA
    # A versão de detalhe tem a largura original: um pixel para cada 10 m
    for arquivo, largura in ((ARQ_COPA, LARGURA_COPA), (ARQ_COPA_DETALHE, arvores.shape[1])):
        alfa = Image.fromarray(arvores).resize((largura, round(largura * proporcao)), Image.Resampling.BOX)
        imagem = Image.new("RGBA", alfa.size, (0, 0, 0, 0))
        imagem.putalpha(alfa)
        imagem.save(arquivo, "WEBP", quality=60, alpha_quality=60, method=6)
        print(f"{arquivo.name}: {alfa.size[0]}x{alfa.size[1]}, {arquivo.stat().st_size // 1024} KB")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--copa", action="store_true", help="refaz a imagem da copa das árvores")
    args = parser.parse_args()
    ARQ_DADOS.write_text(texto_dados(), encoding="utf-8")
    print(f"{ARQ_DADOS.name}: {ARQ_DADOS.stat().st_size // 1024} KB")
    if args.copa:
        gerar_copa()


if __name__ == "__main__":
    main()
