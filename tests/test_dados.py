"""Os arquivos da pasta dados/, de onde sai tudo o que o site mostra."""
import json

import pandas as pd
import pytest

from scripts.coletar_cobertura import carregar_contornos, validar_ano
from scripts.config import ARQ_BAIRROS, ARQ_CONTORNOS, ARQ_FONTES, ARQ_HISTORICO

EXTREMOS = (-49.3893, -25.6449, -49.1844, -25.3467)  # oeste, sul, leste, norte


def test_cobertura_tem_os_75_bairros_sem_repeticao():
    bairros = pd.read_csv(ARQ_BAIRROS)
    assert len(bairros) == 75
    assert bairros["NOME"].is_unique
    assert bairros["cobertura_arborea"].between(0, 100).all()  # falso também para valor vazio


def test_todo_bairro_tem_contorno():
    assert set(pd.read_csv(ARQ_BAIRROS)["NOME"]) == set(carregar_contornos()[0])


def test_historico_tem_todos_os_bairros_em_todos_os_anos():
    historico = pd.read_csv(ARQ_HISTORICO)
    nomes = sorted(pd.read_csv(ARQ_BAIRROS)["NOME"])
    for ano, grupo in historico.groupby("ano"):
        assert sorted(grupo["NOME"]) == nomes, ano
    assert historico["vegetacao"].between(0, 100).all()
    fontes = json.loads(ARQ_FONTES.read_text(encoding="utf-8"))
    assert sorted(historico["ano"].unique()) == fontes["historico_vegetacao"]["anos"]


def test_ultimo_ano_passa_nas_conferencias_do_robo():
    historico = pd.read_csv(ARQ_HISTORICO)
    ultimo = historico[historico["ano"] == historico["ano"].max()].set_index("NOME")["vegetacao"]
    assert validar_ano(ultimo) == []


def test_regionais_seguem_o_decreto_de_2018():
    feats = json.loads(ARQ_CONTORNOS.read_text(encoding="utf-8"))["features"]
    regional = {f["properties"]["nome"]: f["properties"]["regional"] for f in feats}
    assert len(set(regional.values())) == 10
    assert regional["TARUMÃ"] == "REGIONAL CAJURU"
    assert regional["CAMPO COMPRIDO"] == "REGIONAL PORTÃO"


def test_contornos_estao_no_sistema_de_coordenadas_dos_mapas():
    # Os contornos antigos estavam em SAD69 e caíam 70 m a nordeste do lugar certo.
    # Extremos da cidade segundo a camada oficial do GeoCuritiba, com 25 m de folga
    pontos = [p for g in carregar_contornos()[1] for anel in g["coordinates"] for p in anel]
    lons, lats = zip(*pontos)
    assert (min(lons), min(lats), max(lons), max(lats)) == pytest.approx(EXTREMOS, abs=0.00025)
