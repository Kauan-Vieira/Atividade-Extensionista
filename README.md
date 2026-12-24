# Curitiba Verde

[![Testes](https://github.com/Kauan-Vieira/curitiba.verde/actions/workflows/testes.yml/badge.svg)](https://github.com/Kauan-Vieira/curitiba.verde/actions/workflows/testes.yml)

Mapa da cobertura de árvores dos 75 bairros de Curitiba, calculada a partir de imagens de satélite. Cada bairro é comparado com a meta de 30% de copa da regra 3-30-300, e qualquer pessoa pode sugerir um lugar para plantar.

**[Abrir o site](https://kauan-vieira.github.io/curitiba.verde/)**

[![Página inicial: o mapa de Curitiba com os bairros coloridos conforme a cobertura de árvores](docs/site.jpg)](https://kauan-vieira.github.io/curitiba.verde/)

O projeto é uma atividade extensionista. Os dados sobre a vegetação da cidade são públicos, mas estão em arquivos de satélite difíceis de abrir e de interpretar. O site traduz esses arquivos em uma resposta simples para quem mora em Curitiba: quanto do meu bairro é coberto por árvores? Em 48 dos 75 bairros, menos do que o recomendado.

## Funcionalidades

- Mapa com zoom e busca por bairro, com a copa das árvores desenhada sobre cada um
- Ranking dos bairros, cobertura por regional e variação da vegetação desde 2017
- Comparação entre dois bairros, com link próprio para compartilhar
- Formulário de sugestão de plantio, gravado em uma planilha do Google
- Navegação por teclado, suporte a leitor de tela e temas claro e escuro

## Como funciona

O site é estático, em HTML, CSS e JavaScript, sem framework nem etapa de build. Scripts em Python calculam a cobertura de cada bairro e geram o arquivo `site/dados.json`, que o navegador usa para desenhar o mapa.

As sugestões vão para a planilha por meio de um Google Apps Script. O código do site não contém senhas, e o formulário não pede dados pessoais.

## Executando localmente

O site precisa apenas de um servidor de arquivos. Com o Python instalado:

```bash
git clone https://github.com/Kauan-Vieira/curitiba.verde.git
cd curitiba.verde
python -m http.server 8000 --directory site
```

Depois, abra <http://localhost:8000>. O formulário local também grava na planilha real.

## Testes

Os testes cobrem os cálculos, o site no navegador (com verificação de acessibilidade) e o script da planilha. Este último precisa do Node.js.

```bash
pip install -r requirements-dev.txt
playwright install chromium
pytest
node --test tests/planilha/planilha.test.mjs
```

Eles também rodam no GitHub Actions a cada pull request e a cada push na `main`.

## Dados

| Informação | Fonte | Período |
|---|---|---|
| Cobertura de árvores | [ESA WorldCover](https://esa-worldcover.org/), resolução de 10 m | 2021 |
| Evolução da vegetação | [MapBiomas](https://brasil.mapbiomas.org/), coleção de 10 m | 2017 a 2025 |
| Bairros e regionais | [GeoCuritiba](https://geocuritiba.ippuc.org.br/), do IPPUC | Decreto 844/2018 |

Um bairro é classificado como crítico abaixo de 15% de cobertura, em alerta entre 15% e 30% e bom a partir de 30%. A meta vem da regra 3-30-300 (Konijnendijk, 2023).

Os números são estimativas. O WorldCover classifica como árvores os pontos dominados por elas, a partir de 10% de cobertura, o que é uma aproximação da copa. Seu acerto geral é de [76,7%](https://pure.iiasa.ac.at/18983/1/WorldCover_PUM_V2.0.pdf), medido no mundo todo e somando todas as classes. Cada ponto da imagem cobre 10 m por 10 m, então árvores pequenas e isoladas podem não aparecer, e plantios ou cortes posteriores a 2021 não entram na cobertura. As duas fontes também medem coisas diferentes: o MapBiomas inclui campos, áreas úmidas, silvicultura, pastagens e áreas que misturam agricultura e pastagem, e serve para acompanhar a tendência, não para comparar com o WorldCover.

O Campo Comprido é dividido entre duas regionais. Ele é contado inteiro na Portão, critério adotado pelo IPPUC, que abriga 83% da sua área.

O histórico do MapBiomas foi medido com contornos antigos, deslocados cerca de 70 m dos oficiais, porque estavam em outro sistema de coordenadas (SAD69). A cobertura de árvores já usa os contornos corrigidos. A série histórica será recalculada pelo workflow mensal quando o download dos mapas for reaberto.

As classes usadas e a data de cada cálculo estão em `dados/fontes.json`.

### Atualização

No dia 3 de cada mês, um workflow verifica se o MapBiomas publicou um ano novo. Quando há, ele calcula a vegetação dos bairros naquele ano, valida os resultados, roda os testes e abre um pull request para revisão.

O download dos mapas do MapBiomas está suspenso, e a coleta não encontra os arquivos desde novembro de 2026. Enquanto isso durar, a execução termina com um aviso e os dados atuais são mantidos.

Para refazer os cálculos manualmente:

```bash
pip install -r requirements.txt
python -m scripts.coletar_contornos                # só se a divisão dos bairros mudar
python -m scripts.coletar_cobertura                # anos novos do MapBiomas
python -m scripts.coletar_cobertura --worldcover   # inclui a cobertura de árvores
python -m scripts.gerar_site                       # atualiza site/dados.json
```

## Publicação

O site fica no GitHub Pages. O merge na `main` não publica sozinho: é preciso executar o workflow **Publicar site** na aba Actions.

Para hospedar em outro lugar, o comando abaixo monta a pasta pronta para envio, já com o endereço definitivo nas páginas:

```bash
python -m scripts.preparar_publicacao https://endereco-do-site/ pasta-de-saida
```

## Estrutura

```
.github/workflows/   Testes, publicação do site e atualização mensal dos dados
dados/               Cobertura, histórico e contornos dos bairros, com as fontes
docs/                Documentação e imagens
planilha/            Apps Script que recebe as sugestões
scripts/             Coleta e processamento dos dados
  config.py            Caminhos e fontes, compartilhados pelos demais
  coletar_contornos.py Baixa os contornos oficiais e as regionais
  coletar_cobertura.py Calcula a vegetação a partir das imagens de satélite
  gerar_site.py        Gera site/dados.json e as imagens da copa
  gerar_capa.py        Gera a imagem de compartilhamento e o ícone
  preparar_publicacao.py
site/                Tudo o que vai ao ar
  index.html, sobre.html
  css/, js/, img/, fontes/
  dados.json           Gerado por scripts/gerar_site.py
tests/               Testes dos dados, dos scripts, do site e da planilha
```

As partes dependem umas das outras em um só sentido: `dados/` alimenta `scripts/`, que gera arquivos em `site/`. O site não depende do Python para funcionar, e o que é gerado não deve ser editado à mão.

No JavaScript, `app.js` coordena a página e cada módulo cuida de uma parte: `busca.js`, `zoom.js`, `vistas.js` (ranking, regionais e variação), `ficha.js` (textos de cada bairro), `sugestao.js` (formulário) e `envio.js` (comunicação com a planilha).

Documentação complementar:

- [Configurar o formulário de sugestões](docs/formulario.md)
- [Decisões de design do site](docs/design.md)

## Autor

Desenvolvido por [Kauan Vieira](https://github.com/Kauan-Vieira) como atividade extensionista.
