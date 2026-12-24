"""Caminhos dos arquivos e fontes dos dados, usados por todos os scripts."""
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# Dados de origem
PASTA_DADOS = RAIZ / "dados"
ARQ_BAIRROS = PASTA_DADOS / "bairros_curitiba.csv"
ARQ_HISTORICO = PASTA_DADOS / "historico_vegetacao.csv"
ARQ_CONTORNOS = PASTA_DADOS / "bairros_curitiba.geojson"
ARQ_FONTES = PASTA_DADOS / "fontes.json"

# Site e os arquivos dele que são gerados
SITE = RAIZ / "site"
ARQ_DADOS = SITE / "dados.json"
ARQ_COPA = SITE / "img" / "copa.webp"
ARQ_COPA_DETALHE = SITE / "img" / "copa-detalhe.webp"  # carregada só quando alguém aproxima o mapa
ARQ_CAPA = SITE / "img" / "capa.jpg"
ARQ_ICONE = SITE / "img" / "icone.png"

# Contornos oficiais dos bairros, em WGS 84 (outSR=4326), o mesmo sistema dos mapas de satélite
CONTORNOS_URL = ("https://geocuritiba.ippuc.org.br/server/rest/services/GeoCuritiba/"
                 "Publico_GeoCuritiba_MapaCadastral/MapServer/2/query"
                 "?where=1%3D1&outFields=nome,nm_regional&outSR=4326&geometryPrecision=6&f=geojson")

# MapBiomas, coleção de 10 m (imagens Sentinel-2)
MAPBIOMAS_BUCKET = "https://storage.googleapis.com/mapbiomas-public"
MAPBIOMAS_PASTA = "initiatives/brasil/lulc_10m/collection4/coverage/brazil_coverage/"
# Classes de vegetação da legenda do MapBiomas: formações florestais, savânicas,
# campestres e áreas úmidas, silvicultura, pastagem e mosaico de usos
MAPBIOMAS_VEGETACAO = [3, 4, 5, 6, 9, 11, 12, 15, 21, 49, 50]

# ESA WorldCover 10 m, versão 2021 (classe 10 = cobertura de árvores)
WORLDCOVER_URL = ("https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
                  "ESA_WorldCover_10m_2021_v200_S27W051_Map.tif")
WORLDCOVER_ARVORES = [10]

# Leitura remota: baixa só o pedaço de Curitiba de cada mapa
GDAL = dict(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
            GDAL_HTTP_MULTIRANGE="YES", GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES",
            GDAL_HTTP_MAX_RETRY="5", GDAL_HTTP_RETRY_DELAY="2")
