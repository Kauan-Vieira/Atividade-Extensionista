import json
import re

from scripts.gerar_site import ARQ_COPA, ARQ_COPA_DETALHE, ARQ_DADOS, cobertura_total, nome_legivel, texto_dados
from src.dados import carregar_bairros

SITE = ARQ_DADOS.parent


def test_dados_do_site_estao_em_dia_com_os_csv():
    # Se falhar, rode: python scripts/gerar_site.py
    assert ARQ_DADOS.read_text(encoding="utf-8") == texto_dados()


def test_site_tem_os_mesmos_bairros_e_status_do_app():
    chave = {"critico": "Crítico", "alerta": "Alerta", "bom": "Bom"}
    site = {b["nome"]: (b["cobertura"], chave[b["status"]]) for b in json.loads(texto_dados())["bairros"]}
    app = {nome_legivel(b.NOME): (b.cobertura_arborea, b.Status) for b in carregar_bairros().itertuples()}
    assert len(site) == 75
    assert site == app


def test_titulo_do_site_usa_o_numero_certo_de_bairros_abaixo_da_meta():
    dados = json.loads(texto_dados())
    abaixo = sum(b["cobertura"] < dados["meta"] for b in dados["bairros"])
    titulo = re.search(r"<h1>(\d+) dos (\d+) bairros", (SITE / "index.html").read_text(encoding="utf-8"))
    assert titulo.groups() == (str(abaixo), str(len(dados["bairros"])))


def test_texto_de_abertura_usa_os_numeros_dos_dados():
    dados = json.loads(texto_dados())
    pagina = (SITE / "index.html").read_text(encoding="utf-8")
    menor, *_, maior = sorted(dados["bairros"], key=lambda b: b["cobertura"])
    for trecho in (f"chega a {dados['cobertura_cidade']}%", f"{menor['cobertura']}% no {menor['nome']}",
                   f"{maior['cobertura']}% no {maior['nome']}"):
        assert trecho.replace(".", ",") in pagina


def test_total_de_um_conjunto_pesa_a_area_dos_bairros():
    bairros = [{"nome": "Grande", "cobertura": 40.0}, {"nome": "Pequeno", "cobertura": 0.0}]
    assert cobertura_total(bairros, {"Grande": 3, "Pequeno": 1}) == 30.0


def test_nome_legivel():
    assert nome_legivel("JARDIM DAS AMÉRICAS") == "Jardim das Américas"
    assert nome_legivel("ALTO DA RUA XV") == "Alto da Rua XV"
    assert nome_legivel("ÁGUA VERDE") == "Água Verde"


def test_site_nao_depende_de_servidor_externo_para_o_mapa():
    # O mapa não pode sumir porque um serviço de terceiros caiu
    assert ARQ_COPA.exists() and ARQ_COPA_DETALHE.exists()
    codigo = "".join(a.read_text(encoding="utf-8") for a in [*SITE.glob("*.js"), *SITE.glob("*.css")])
    assert not re.search(r"(fetch|import|url)\(\s*[\"']?https?:", codigo)
    assert not re.search(r"<(script|link|img)[^>]+(src|href)=\"https?:", (SITE / "index.html").read_text(encoding="utf-8"))
