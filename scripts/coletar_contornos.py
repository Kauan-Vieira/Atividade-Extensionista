"""Baixa do GeoCuritiba (IPPUC) os contornos oficiais dos bairros e a regional de cada um.

Só precisa rodar de novo se a prefeitura mudar a divisão dos bairros ou das regionais.
Depois dele, refaça a cobertura e os arquivos do site, que dependem dos contornos.

Uso:
    python -m scripts.coletar_contornos
"""
import json
import sys
from datetime import date
from urllib.request import urlopen

import shapely
from shapely.geometry import mapping, shape

from scripts.config import ARQ_CONTORNOS, ARQ_FONTES, CONTORNOS_URL

TOLERANCIA = 12 / 111_000  # cerca de 12 m, em graus: pouco mais que um ponto da imagem de satélite
# Bairro dividido entre duas regionais. O IPPUC conta o Campo Comprido inteiro na Portão,
# que fica com 83% da área dele (Diagnóstico Regional Portão, 2021)
REGIONAL_DO_DIVIDIDO = {"CAMPO COMPRIDO": "REGIONAL PORTÃO"}


def preparar(feats):
    """Simplifica os contornos em conjunto, para a divisa de dois vizinhos continuar a mesma."""
    feats = sorted(feats, key=lambda f: f["properties"]["nome"])
    formas = shapely.coverage_simplify([shape(f["geometry"]) for f in feats], TOLERANCIA)
    prontos = []
    for f, forma in zip(feats, formas):
        nome = f["properties"]["nome"]
        prontos.append({
            "type": "Feature",
            "properties": {"nome": nome, "regional": REGIONAL_DO_DIVIDIDO.get(nome, f["properties"]["nm_regional"])},
            "geometry": mapping(shapely.set_precision(forma, 0.00001)),
        })
    return prontos


def conferir(feats):
    problemas = []
    if len({f["properties"]["nome"] for f in feats}) != 75:
        problemas.append(f"esperava 75 bairros, vieram {len(feats)}")
    if len({f["properties"]["regional"] for f in feats}) != 10:
        problemas.append("esperava 10 regionais; veja se há outro bairro dividido entre duas")
    problemas += [f"{f['properties']['nome']}: contorno em mais de uma parte"
                  for f in feats if f["geometry"]["type"] != "Polygon"]
    return problemas


def main():
    with urlopen(CONTORNOS_URL, timeout=60) as resposta:
        feats = preparar(json.load(resposta)["features"])
    if problemas := conferir(feats):
        sys.exit("Contornos recusados:\n- " + "\n- ".join(problemas))
    # Um bairro por linha, para as mudanças ficarem legíveis no Git
    linhas = ",\n".join(json.dumps(f, ensure_ascii=False) for f in feats)
    ARQ_CONTORNOS.write_text('{"type": "FeatureCollection", "features": [\n' + linhas + "\n]}\n", encoding="utf-8")
    fontes = json.loads(ARQ_FONTES.read_text(encoding="utf-8"))
    fontes["contornos"] = {
        "fonte": "IPPUC, GeoCuritiba (bairros: Decreto 774/1975; regionais: Decreto 844/2018)",
        "url": CONTORNOS_URL,
        "coletado_em": date.today().isoformat(),
    }
    ARQ_FONTES.write_text(json.dumps(fontes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(feats)} bairros, {ARQ_CONTORNOS.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
