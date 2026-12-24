"""Desenha a imagem que aparece ao compartilhar o site e o ícone para celular.

Só precisa rodar de novo se a identidade ou o mapa mudar. Usa o navegador dos testes:
    pip install -r requirements-dev.txt && playwright install chromium
    python scripts/gerar_capa.py
"""
import base64
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent / "site"
CORES = {"critico": "#c9512e", "alerta": "#dda02b", "bom": "#35a688"}
ARAUCARIA = "M12 22V5M3 5.5c1.2 4 4.6 6 9 6s7.8-2 9-6M5.5 11.5c1 3 3.3 4.5 6.5 4.5s5.5-1.5 6.5-4.5M8.5 3.5c.6 1.7 1.8 2.5 3.5 2.5s2.9-.8 3.5-2.5"


def embutir(arquivo, tipo):
    return f"data:{tipo};base64," + base64.b64encode((SITE / arquivo).read_bytes()).decode()


def marca(lado):
    return (f'<svg width="{lado}" height="{lado}" viewBox="0 0 24 24" fill="none" stroke="#f7f8f5" stroke-width="1.75" '
            f'stroke-linecap="round" stroke-linejoin="round"><path d="{ARAUCARIA}"/></svg>')


def pagina_capa():
    # Sem números: a imagem não pode ficar desatualizada quando os dados mudarem
    dados = json.loads((SITE / "dados.json").read_text(encoding="utf-8"))
    contornos = "".join(f'<path fill="{CORES[b["status"]]}" d="{b["contorno"]}"/>' for b in dados["bairros"])
    divisas = "".join(f'<path fill="none" d="{b["contorno"]}"/>' for b in dados["bairros"])
    caixa = f'viewBox="0 0 {dados["largura"]} {dados["altura"]}" stroke="#f7f8f5" stroke-width="3"'
    return f"""<style>
      @font-face {{ font-family: Archivo; src: url({embutir("fontes/archivo.woff2", "font/woff2")}); font-weight: 100 900; font-stretch: 62% 125%; }}
      body {{ margin: 0; width: 1200px; height: 630px; display: grid; grid-template-columns: 700px 500px; font-family: Archivo; background: #f7f8f5; }}
      .texto {{ background: #17422f; color: #f7f8f5; padding: 64px; display: flex; flex-direction: column; justify-content: space-between; }}
      .marca {{ display: flex; align-items: center; gap: 16px; font-size: 34px; font-weight: 750; font-stretch: 112%; }}
      h1 {{ margin: 0; font-size: 82px; line-height: 1.04; font-weight: 750; font-stretch: 112%; letter-spacing: -.012em; }}
      .mapa {{ place-self: center; position: relative; height: 566px; aspect-ratio: {dados["largura"]}/{dados["altura"]}; }}
      .mapa > * {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
      .copa {{ background: #0d3b29; mask: url({embutir("copa.webp", "image/webp")}) 0 0 / 100% 100%; }}
    </style>
    <div class="texto"><div class="marca">{marca(56)}Curitiba Verde</div><h1>Quantas árvores tem o seu bairro?</h1></div>
    <div class="mapa"><svg {caixa}>{contornos}</svg><div class="copa"></div><svg {caixa}>{divisas}</svg></div>"""


def main():
    with sync_playwright() as p:
        navegador = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        for arquivo, conteudo, largura, altura in (
            ("capa.jpg", pagina_capa(), 1200, 630),
            ("icone.png", f'<body style="margin:0;height:180px;display:grid;place-items:center;background:#17422f">{marca(124)}', 180, 180),
        ):
            aba = navegador.new_page(viewport={"width": largura, "height": altura})
            aba.set_content(conteudo)
            aba.evaluate("document.fonts.ready")
            aba.screenshot(path=SITE / arquivo, **({"quality": 82} if arquivo.endswith("jpg") else {}))
            print(f"{arquivo}: {(SITE / arquivo).stat().st_size // 1024} KB")
        navegador.close()


if __name__ == "__main__":
    main()
