"""O robô de dados diante de cada situação do MapBiomas. Nenhum teste acessa a internet."""
from contextlib import nullcontext
from datetime import date
from urllib.error import HTTPError, URLError

import pandas as pd
import pytest

from scripts import coletar_cobertura as coleta


@pytest.fixture
def mapbiomas(monkeypatch, tmp_path):
    """Finge o servidor e o calendário: mapbiomas(abertos=[anos], hoje=ano)."""
    historico = tmp_path / "historico.csv"
    monkeypatch.setattr(coleta, "ARQ_HISTORICO", historico)

    def preparar(abertos=(), hoje=2026, coletados=range(2017, 2026), codigo=403, contornos_atuais=True):
        monkeypatch.setattr(coleta, "historico_usa_contornos_atuais", lambda: contornos_atuais)
        pd.DataFrame([{"NOME": f"B{i}", "ano": a, "vegetacao": 20.0} for a in coletados for i in range(75)],
                     columns=["NOME", "ano", "vegetacao"]).to_csv(historico, index=False)
        monkeypatch.setattr(coleta, "date", type("Hoje", (), {"today": staticmethod(lambda: date(hoje, 12, 3))}))

        def abrir(pedido, timeout):
            assert pedido.get_method() == "HEAD"  # só pergunta; o mapa do Brasil inteiro é enorme
            if int(pedido.full_url[-8:-4]) in abertos:
                return nullcontext()
            raise HTTPError(pedido.full_url, codigo, "", {}, None)

        monkeypatch.setattr(coleta, "urlopen", abrir)
        monkeypatch.setattr(coleta, "porcentagem_por_bairro",
                            lambda url, classes, nomes, geoms: pd.Series(21.0, index=nomes))
        return historico
    return preparar


def atualizar():
    return coleta.atualizar_historico([f"B{i}" for i in range(75)], None)


def test_download_fechado_avisa_sem_falhar_nem_mexer_nos_dados(mapbiomas, capsys):
    historico = mapbiomas(abertos=[])
    antes = historico.read_bytes()
    assert atualizar() == []
    assert "::warning" in capsys.readouterr().out
    assert historico.read_bytes() == antes


def test_aberto_e_sem_ano_novo_nao_avisa(mapbiomas, capsys):
    mapbiomas(abertos=range(2017, 2026))
    assert atualizar() == []
    assert "::warning" not in capsys.readouterr().out


def test_ano_novo_entra_no_historico(mapbiomas):
    historico = mapbiomas(abertos=range(2017, 2027), hoje=2027)
    assert atualizar() == [2026]
    assert len(pd.read_csv(historico).query("ano == 2026")) == 75


def test_historico_vazio_busca_todos_os_anos(mapbiomas):
    mapbiomas(abertos=range(2017, 2026), coletados=[])
    assert atualizar() == list(range(2017, 2026))


def test_contornos_novos_refazem_a_serie_inteira(mapbiomas):
    # Medir um ano novo em contornos diferentes dos anteriores criaria uma mudança que não existiu
    historico = mapbiomas(abertos=range(2017, 2027), hoje=2027, contornos_atuais=False)
    assert atualizar() == list(range(2017, 2027))
    serie = pd.read_csv(historico)
    assert len(serie) == 75 * 10 and (serie["vegetacao"] == 21.0).all()


def test_contornos_novos_esperam_o_mapbiomas_reabrir(mapbiomas):
    historico = mapbiomas(abertos=[], contornos_atuais=False)
    antes = historico.read_bytes()
    assert atualizar() == []
    assert historico.read_bytes() == antes


@pytest.mark.parametrize("abertos", [[], range(2017, 2026)], ids=["fechado", "mudou-de-endereco"])
def test_falha_quando_um_ano_novo_esta_atrasado(mapbiomas, abertos):
    mapbiomas(abertos=abertos, hoje=2027)
    assert atualizar() == []  # 2026 ainda pode sair
    mapbiomas(abertos=abertos, hoje=2028)
    with pytest.raises(SystemExit, match="mudaram de endereço"):
        atualizar()


def test_erro_do_servidor_continua_sendo_falha(mapbiomas, monkeypatch):
    mapbiomas(abertos=[], codigo=500)
    with pytest.raises(HTTPError):
        atualizar()

    def sem_rede(*_, **__):
        raise URLError("sem rede")
    monkeypatch.setattr(coleta, "urlopen", sem_rede)
    with pytest.raises(URLError):
        atualizar()


def test_validar_ano_recusa_bairro_faltando_e_salto_absurdo():
    anterior = pd.Series([20.0] * 75, index=[f"B{i}" for i in range(75)])
    assert coleta.validar_ano(anterior, anterior) == []
    assert coleta.validar_ano(anterior.iloc[:74])  # faltou um bairro
    salto = anterior.copy()
    salto["B0"] = 90.0
    assert any("variação" in p for p in coleta.validar_ano(salto, anterior))
    assert any("fora do intervalo" in p for p in coleta.validar_ano(anterior.replace(20.0, 120.0)))
