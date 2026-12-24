"""O site num navegador de verdade: mapa, busca, comparação, formulário e acessibilidade.

Precisa do navegador dos testes: playwright install chromium
"""
import json
import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import pytest
from axe_playwright_python.sync_playwright import Axe
from playwright.sync_api import expect, sync_playwright

from scripts.config import SITE

SCRIPT = "https://script.google.com/macros/s/teste/exec"  # nunca é chamado: o teste responde no lugar
COMPUTADOR = {"viewport": {"width": 1440, "height": 900}}
CELULAR = {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True}


class Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@pytest.fixture(scope="module")
def endereco():
    servidor = ThreadingHTTPServer(("127.0.0.1", 0), partial(Silencioso, directory=SITE))
    Thread(target=servidor.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{servidor.server_port}/"
    servidor.shutdown()


@pytest.fixture(scope="module")
def navegador():
    with sync_playwright() as p:
        # CHROMIUM aponta para um navegador já instalado, se houver
        aberto = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        yield aberto
        aberto.close()


@pytest.fixture
def abrir(navegador, endereco):
    """Abre uma página do site e, no fim do teste, confere que nada falhou: nem script, nem arquivo."""
    contextos, erros = [], []

    def _abrir(caminho="", responder=None, **opcoes):
        contexto = navegador.new_context(**{**COMPUTADOR, "reduced_motion": "reduce", **opcoes})
        contexto.set_default_timeout(5000)
        contextos.append(contexto)
        pagina = contexto.new_page()
        pagina.on("pageerror", lambda erro: erros.append(str(erro)))
        pagina.on("response", lambda r: erros.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        # Nenhum teste pode escrever na planilha de verdade
        pagina.route("https://script.google.com/**", lambda r: r.abort())
        if responder:
            codigo = re.sub(r'ENVIO = ".*?"', f'ENVIO = "{SCRIPT}"', (SITE / "js" / "envio.js").read_text(encoding="utf-8"))
            pagina.route("**/envio.js", lambda r: r.fulfill(content_type="text/javascript", body=codigo))
            pagina.route(SCRIPT, responder)
        pagina.goto(endereco + caminho)
        if "sobre" not in caminho:
            pagina.wait_for_selector(".cidade")
        return pagina

    yield _abrir
    for contexto in contextos:
        contexto.close()
    assert erros == []


def aceitar(rota):
    rota.fulfill(json={"ok": True}, headers={"access-control-allow-origin": "*"})


# --- Mapa e ficha ---
def test_busca_pelo_teclado_abre_a_ficha_e_muda_o_link(abrir):
    p = abrir()
    p.locator("#busca").press_sequentially("agua")  # sem acento
    p.keyboard.press("Enter")
    expect(p.locator("#ficha h2")).to_have_text("Água Verde")
    assert p.url.endswith("#agua-verde")
    expect(p.locator("#anuncio")).to_contain_text("Água Verde: 13,6% da área coberta por árvores")
    p.keyboard.press("Escape")
    expect(p.locator("#ficha")).to_be_hidden()


def test_clique_no_mapa_mostra_o_bairro_e_o_botao_voltar_desfaz(abrir):
    p = abrir()
    caixa = p.locator("#palco").bounding_box()
    p.mouse.click(caixa["x"] + caixa["width"] / 2, caixa["y"] + caixa["height"] / 2)
    expect(p.locator("#ficha h2")).to_be_visible()
    p.go_back()
    expect(p.locator("#ficha")).to_be_hidden()


def test_comparacao_entre_dois_bairros(abrir):
    p = abrir("#fanny")
    p.click(".comparar")
    p.keyboard.type("sao joao")
    p.keyboard.press("Enter")
    expect(p.locator("#ficha h2")).to_have_text("Fanny e São João")
    assert p.url.endswith("#fanny-e-sao-joao")
    p.reload()
    expect(p.locator("#ficha .par li")).to_have_count(2)


def test_link_de_bairro_que_nao_existe_avisa(abrir):
    expect(abrir("#nao-existe").locator("#busca-aviso")).to_contain_text("não existe")


@pytest.mark.parametrize("vista", ["ranking", "regionais", "desde"])
@pytest.mark.parametrize("tela", [COMPUTADOR, CELULAR], ids=["computador", "celular"])
def test_vistas_mostram_os_75_bairros_dentro_do_palco(abrir, vista, tela):
    p = abrir(**tela)
    p.click(f"[data-vista={vista}]")
    dentro = p.evaluate("""() => {
        const c = document.querySelector("#palco").getBoundingClientRect();
        return [...document.querySelectorAll(".divisas path")].map((f) => f.getBoundingClientRect())
            .filter((r) => r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top && r.bottom <= c.bottom + 1).length;
    }""")
    assert dentro == 75


def test_atalho_do_teclado_leva_a_tabela(abrir):
    p = abrir()
    p.focus("#ir-tabela")
    p.keyboard.press("Enter")
    expect(p.locator("#linhas tr")).to_have_count(75)
    expect(p.locator("#linhas tr").last).to_be_visible()


# --- Formulário ---
def test_formulario_vem_com_o_bairro_e_grava(abrir):
    pedidos = []
    p = abrir("#batel", responder=lambda rota: (pedidos.append(rota.request), aceitar(rota)))
    p.click("#ficha .acao")
    expect(p.locator("#bairro-plantio")).to_have_value("Batel")
    p.fill("#endereco", " Rua <b>X</b>, 100 ")
    p.click("[type=submit]")
    expect(p.locator("#registrada")).to_be_visible()
    # O texto da pessoa aparece como texto, nunca como HTML
    expect(p.locator("[data-campo=endereco] dd")).to_have_text("Rua <b>X</b>, 100")
    enviado = json.loads(pedidos[0].post_data)
    assert (enviado["bairro"], enviado["endereco"], enviado["motivo"]) == ("Batel", "Rua <b>X</b>, 100", "")
    # O Apps Script não responde à consulta prévia que um envio como JSON exigiria
    assert pedidos[0].headers["content-type"].startswith("text/plain")


def test_formulario_vazio_mostra_o_erro_em_cada_campo(abrir):
    p = abrir("#sugerir", responder=lambda rota: pytest.fail("não podia enviar"))
    p.click("[type=submit]")
    expect(p.locator("#bairro-plantio-erro")).to_contain_text("Escolha o bairro")
    expect(p.locator("#endereco-erro")).to_contain_text("Escreva a rua")
    expect(p.locator("#bairro-plantio")).to_be_focused()


def test_falha_no_envio_mantem_o_texto_e_a_nova_tentativa_usa_o_mesmo_id(abrir):
    ids = []

    def falhar_e_depois_aceitar(rota):
        ids.append(json.loads(rota.request.post_data)["id"])
        rota.abort() if len(ids) == 1 else aceitar(rota)

    p = abrir("#sugerir-batel", responder=falhar_e_depois_aceitar)
    p.fill("#endereco", "Rua das Flores, 100")
    p.click("[type=submit]")
    expect(p.locator("#falha")).to_contain_text("Não foi possível enviar")
    expect(p.locator("#registrada")).to_be_hidden()
    expect(p.locator("#endereco")).to_have_value("Rua das Flores, 100")
    p.click("[type=submit]")
    expect(p.locator("#registrada")).to_be_visible()
    assert ids[0] == ids[1]


def test_rascunho_sobrevive_a_recarregar(abrir):
    p = abrir("#sugerir-batel")
    p.fill("#endereco", "Praça do Japão")
    p.reload()
    expect(p.locator("#endereco")).to_have_value("Praça do Japão")


def test_site_esta_ligado_a_planilha(abrir):
    p = abrir("#sugerir")
    expect(p.locator("#desligado")).to_be_hidden()
    endereco = re.search(r'ENVIO = "(.*?)"', (SITE / "js" / "envio.js").read_text(encoding="utf-8")).group(1)
    assert re.fullmatch(r"https://script\.google\.com/macros/s/[\w-]+/exec", endereco)


# --- Para todo mundo ---
TELAS = ["", "#batel", "#batel-e-fanny", "#sugerir-batel", "sobre.html"]


@pytest.mark.parametrize("tema", ["light", "dark"])
@pytest.mark.parametrize("caminho", TELAS)
def test_acessibilidade(abrir, caminho, tema):
    p = abrir(caminho, color_scheme=tema, **CELULAR)
    if "sugerir" in caminho:
        p.click("[type=submit]")  # com os erros à vista
    resultado = Axe().run(p)
    assert resultado.violations_count == 0, resultado.generate_report()


@pytest.mark.parametrize("largura", [320, 768, 1920])
def test_nenhuma_tela_rola_para_o_lado(abrir, largura):
    p = abrir(viewport={"width": largura, "height": 800})
    for caminho in TELAS:
        p.goto(p.url.split("#")[0].replace("sobre.html", "") + caminho)
        p.wait_for_timeout(100)
        assert p.evaluate("document.documentElement.scrollWidth") <= largura, caminho


def test_movimento_reduzido_muda_de_vista_sem_animar(abrir):
    p = abrir()
    posicao = "document.querySelector('.divisas path').getBoundingClientRect().x"
    p.click("[data-vista=ranking]")
    antes = p.evaluate(posicao)
    p.wait_for_timeout(400)
    assert p.evaluate(posicao) == antes


def test_alto_contraste_mostra_a_vista_escolhida_e_a_borda_dos_campos(abrir):
    p = abrir(forced_colors="active")
    fundo = "(s) => getComputedStyle(document.querySelector(s)).backgroundColor"
    assert p.evaluate(fundo, "[data-vista=mapa]") != p.evaluate(fundo, "[data-vista=ranking]")
    assert p.evaluate("getComputedStyle(document.querySelector('#busca')).borderTopWidth") == "1px"


def test_sem_javascript_explica_em_vez_de_carregar_para_sempre(navegador, endereco):
    contexto = navegador.new_context(java_script_enabled=False)
    p = contexto.new_page()
    p.goto(endereco)
    expect(p.locator("noscript p")).to_be_visible()
    expect(p.locator(".espera")).to_be_hidden()
    contexto.close()


def test_sem_os_dados_o_site_avisa(navegador, endereco):
    contexto = navegador.new_context()
    p = contexto.new_page()
    p.route("**/dados.json", lambda rota: rota.abort())
    p.goto(endereco)
    expect(p.locator("#palco")).to_contain_text("Não foi possível carregar o mapa")
    contexto.close()
