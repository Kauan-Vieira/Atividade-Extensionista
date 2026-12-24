import json
import re

import pandas as pd
import pytest

from scripts.config import ARQ_BAIRROS, ARQ_COPA, ARQ_COPA_DETALHE, ARQ_DADOS, RAIZ, SITE
from scripts.gerar_site import cobertura_total, definir_status, nome_legivel, texto_dados
from scripts.preparar_publicacao import preparar



def test_dados_do_site_estao_em_dia_com_os_csv():
    # Se falhar, rode: python -m scripts.gerar_site
    assert ARQ_DADOS.read_text(encoding="utf-8") == texto_dados()


def test_site_tem_os_75_bairros_com_a_cobertura_do_csv():
    site = {b["nome"]: b["cobertura"] for b in json.loads(texto_dados())["bairros"]}
    csv = pd.read_csv(ARQ_BAIRROS).set_index("NOME")["cobertura_arborea"]
    assert len(site) == 75
    assert site == {nome_legivel(nome): valor for nome, valor in csv.items()}


@pytest.mark.parametrize("cobertura, status", [
    (0, "critico"), (14.9, "critico"), (15, "alerta"), (29.9, "alerta"), (30, "bom"), (100, "bom"),
])
def test_faixas_de_status(cobertura, status):
    assert definir_status(cobertura) == status


def test_titulo_do_site_usa_o_numero_certo_de_bairros_abaixo_da_meta():
    dados = json.loads(texto_dados())
    abaixo = sum(b["cobertura"] < dados["meta"] for b in dados["bairros"])
    titulo = re.search(r"<h1>(\d+) dos (\d+) bairros", (SITE / "index.html").read_text(encoding="utf-8"))
    assert titulo.groups() == (str(abaixo), str(len(dados["bairros"])))


def test_texto_de_abertura_usa_os_numeros_dos_dados():
    dados = json.loads(texto_dados())
    pagina = (SITE / "index.html").read_text(encoding="utf-8")
    menor, *_, maior = sorted(dados["bairros"], key=lambda b: b["cobertura"])
    for trecho in (f"chega a {dados['cobertura_cidade']}%", f"{menor['cobertura']}% n[oa] {menor['nome']}",
                   f"{maior['cobertura']}% n[oa] {maior['nome']}"):
        assert re.search(trecho.replace(".", ","), pagina), trecho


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
    codigo = "".join(a.read_text(encoding="utf-8") for a in [*SITE.glob("js/*.js"), *SITE.glob("css/*.css")])
    assert not re.search(r"(fetch|import|url)\(\s*[\"']?https?:", codigo)
    assert not re.search(r"<(script|link|img)[^>]+(src|href)=\"https?:", (SITE / "index.html").read_text(encoding="utf-8"))


def test_limites_do_formulario_sao_os_mesmos_do_script_da_planilha():
    pagina = (SITE / "index.html").read_text(encoding="utf-8")
    script = (RAIZ / "planilha" / "Codigo.gs").read_text(encoding="utf-8")
    for campo in ("endereco", "motivo"):
        no_site = re.search(rf'id="{campo}"[^>]*maxlength="(\d+)"', pagina).group(1)
        no_script = re.search(rf"TAMANHO_MAXIMO = .*{campo}: (\d+)", script).group(1)
        assert no_site == no_script


def test_script_grava_as_colunas_que_a_planilha_ja_tem():
    # Mudar a ordem misturaria as sugestões novas com as antigas
    script = (RAIZ / "planilha" / "Codigo.gs").read_text(encoding="utf-8")
    assert json.loads(re.search(r"CABECALHO = (\[.*?\])", script).group(1)) == ["Data e hora", "Bairro", "Endereço", "Motivo"]


def test_endereco_de_envio_esta_vazio_ou_e_um_script_do_google():
    # Colar o link da planilha ou o de teste (/dev) no lugar errado quebraria o envio
    endereco = re.search(r'export const ENVIO = "(.*)";', (SITE / "js" / "envio.js").read_text(encoding="utf-8")).group(1)
    assert endereco == "" or re.fullmatch(r"https://script\.google\.com/macros/s/[\w-]+/exec", endereco)


def test_pagina_sobre_usa_os_numeros_dos_dados():
    dados = json.loads(texto_dados())
    pagina = (SITE / "sobre.html").read_text(encoding="utf-8")
    anos = dados["anos_vegetacao"]
    sem_medicao = sum(max(b["vegetacao"][0], b["vegetacao"][-1]) < 1 for b in dados["bairros"])
    assert f"de {anos[0]} a {anos[-1]}" in pagina
    assert f"Em {sem_medicao} bairros" in pagina


def test_todo_modulo_e_pedido_de_uma_vez():
    # Um módulo novo sem o modulepreload atrasaria o mapa em rede lenta
    pagina = (SITE / "index.html").read_text(encoding="utf-8")
    pedidos = set(re.findall(r'rel="modulepreload" href="(.+?)"', pagina))
    assert pedidos == {f"js/{a.name}" for a in SITE.glob("js/*.js")}


def test_publicacao_coloca_o_endereco_nas_paginas(tmp_path):
    destino = tmp_path / "saida"
    preparar("https://exemplo.org/arvores", destino)
    inicio, sobre = ((destino / a).read_text(encoding="utf-8") for a in ("index.html", "sobre.html"))
    assert '<link rel="canonical" href="https://exemplo.org/arvores/">' in inicio
    assert '<link rel="canonical" href="https://exemplo.org/arvores/sobre.html">' in sobre
    assert 'content="https://exemplo.org/arvores/img/capa.jpg"' in inicio
    assert "https://exemplo.org/arvores/sobre.html" in (destino / "sitemap.xml").read_text(encoding="utf-8")
    assert (destino / "img" / "capa.jpg").exists() and (destino / "dados.json").exists()
    assert not list(destino.rglob("*.md"))  # documentos internos não vão ao ar
