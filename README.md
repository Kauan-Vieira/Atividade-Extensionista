# 🍃 Curitiba Verde - Mapa Interativo das Áreas Verdes de Curitiba

![Status](https://img.shields.io/badge/Status-Concluído-success)
![Python](https://img.shields.io/badge/Python-3.12-blue)
![Testes](https://github.com/Kauan-Vieira/Atividade-Extensionista/actions/workflows/testes.yml/badge.svg)
![Streamlit](https://img.shields.io/badge/Streamlit-Framework-FF4B4B)

![Mapa de Curitiba com os bairros coloridos conforme a quantidade de árvores](site/capa.jpg)

## 📌 Sobre o Projeto
O **Curitiba Verde** mostra quantas árvores tem cada um dos 75 bairros de Curitiba e recebe sugestões de onde plantar mais. É uma Atividade Extensionista: o objetivo é facilitar o acesso à informação sobre as árvores da cidade e ouvir a comunidade.

🌐 **Site:** https://kauan-vieira.github.io/Atividade-Extensionista/

O projeto tem duas versões:
- **`site/`**, a versão nova: um site estático, feito para substituir o app.
- **`app.py`**, a versão em Streamlit, que continua no ar até a troca: https://curitiba-verde.streamlit.app/

## ✨ O que o site faz
- **Mapa com as árvores de verdade:** cada bairro na cor do status e, por cima, a copa das árvores vista por satélite. Tem zoom e busca por nome.
- **Quatro formas de ver:** mapa, ranking, regionais e mudança desde 2017.
- **Comparação:** dois bairros lado a lado. Cada bairro e cada par têm um link próprio.
- **Sugestão de plantio:** formulário ligado a uma planilha do Google Sheets.
- **Acessível:** funciona só pelo teclado, com leitor de tela, em alto contraste e com daltonismo. Tem temas claro e escuro.

## 🛠️ Tecnologias Utilizadas
- **Site:** HTML, CSS e JavaScript, sem framework nem etapa de build.
- **Dados:** [Python](https://www.python.org/) e [Pandas](https://pandas.pydata.org/), a partir de imagens de satélite.
- **Sugestões:** Google Sheets e Apps Script.
- **Testes:** pytest, [Playwright](https://playwright.dev/python/) e axe.
- **App atual:** [Streamlit](https://streamlit.io/) e [Plotly Express](https://plotly.com/python/).

## 🚀 Como rodar o projeto localmente

Clone o repositório e entre na pasta:

```bash
git clone https://github.com/Kauan-Vieira/Atividade-extensionista.git
```
```bash
cd Atividade-extensionista
```

### 🗺️ Site

Não precisa instalar nada além do Python:

```bash
python -m http.server 8000 --directory site
```
Abra http://localhost:8000. Se os dados dos bairros mudarem, rode `python scripts/gerar_site.py` para atualizar o site.

### 📊 App em Streamlit

Crie e ative um ambiente virtual (Windows):

```bash
python -m venv .venv
```
```bash
.\.venv\Scripts\activate
```
Instale as dependências e execute:

```bash
pip install -r requirements.txt
```
```bash
streamlit run app.py
```

### 📝 Ligando o app em Streamlit à planilha

Sem esta configuração o app funciona normalmente, mas o formulário avisa que o envio ainda não está configurado.

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e ative a **Google Sheets API**.
2. Em **IAM e administrador > Contas de serviço**, crie uma conta de serviço. Na aba **Chaves**, adicione uma chave do tipo **JSON** e baixe o arquivo.
3. Crie uma planilha no Google Sheets e **compartilhe** com o e-mail da conta de serviço (o `client_email` do JSON), com permissão de **Editor**.
4. Copie `.streamlit/secrets.toml.example` para `.streamlit/secrets.toml` e preencha com o link da planilha e os dados do JSON.
5. No Streamlit Cloud, cole o mesmo conteúdo em **Manage app > Settings > Secrets**.

O arquivo `secrets.toml` está no `.gitignore`: **nunca** envie as credenciais para o GitHub.

### 🌱 Ligando o formulário do site à planilha

O site novo não guarda senha nenhuma. Quem grava é um script do Google (Apps Script) que fica dentro da planilha. Pode ser a mesma planilha do app: as sugestões ficam juntas, na primeira aba.

1. Abra a planilha e vá em **Extensões > Apps Script**.
2. Apague o que estiver no editor, cole todo o conteúdo de `planilha/Codigo.gs` e salve.
3. Clique em **Implantar > Nova implantação** e escolha o tipo **App da Web**.
4. Em **Executar como**, deixe **Eu**. Em **Quem pode acessar**, escolha **Qualquer pessoa**. Clique em **Implantar**.
5. Autorize o acesso. O Google avisa que o app não foi verificado, porque o script é seu: **Avançado > Acessar o projeto**.
6. Copie o **URL do app da Web**, que termina em `/exec`. Ao abrir no navegador, ele responde que o script está no ar.
7. Cole o endereço em `ENVIO`, no arquivo `site/envio.js`, e [publique o site](#-publicando-o-site) de novo.
8. Envie uma sugestão de teste pelo site e confira a linha na planilha.

O endereço é público e serve só para enviar: ninguém lê a planilha por ele. Se mudar o script depois, use **Implantar > Gerenciar implantações > Editar > Nova versão**, para o endereço continuar o mesmo.

### 🚢 Publicando o site

O GitHub Pages hospeda de graça, e nada vai ao ar sozinho:

1. Junte o código à branch `main`.
2. No repositório, vá em **Settings > Pages** e, em **Source**, escolha **GitHub Actions**. Só precisa uma vez.
3. Vá em **Actions > Publicar site > Run workflow**. O endereço aparece no fim da execução.

Para hospedar em outro lugar, gere a pasta pronta e envie o conteúdo dela:

```bash
python scripts/preparar_publicacao.py https://endereco-do-site/ pasta-pronta
```

Para o Google encontrar o site mais rápido, cadastre o endereço no [Search Console](https://search.google.com/search-console) e envie o `sitemap.xml`.

### 🧪 Rodando os testes

Na primeira vez, instale as bibliotecas e o navegador dos testes:

```bash
pip install -r requirements-dev.txt
```
```bash
playwright install chromium
```
Depois:

```bash
pytest
```
```bash
node --test tests/planilha.test.mjs
```
O segundo testa o script da planilha e precisa do Node.js. Tudo roda sozinho no GitHub Actions a cada push na `main` e em cada pull request.

## 📁 Estrutura de Arquivos

```
├── app.py                     # Entrada do app: configuração, CSS e navegação entre páginas
├── paginas/
│   ├── mapa.py                # Mapa dos bairros, seleção e cards de métricas
│   ├── sugestoes.py           # Formulário de sugestão de plantio
│   └── sobre.py               # Sobre o projeto, legenda das cores e fontes
├── src/
│   ├── dados.py               # Leitura dos dados, status e paleta de cores
│   ├── planilha.py            # Gravação das sugestões no Google Sheets
│   └── Dados-Bairros/
│       ├── bairros_curitiba.csv       # Cobertura de árvores por bairro (WorldCover)
│       ├── historico_vegetacao.csv    # Vegetação por bairro e ano (MapBiomas)
│       ├── fontes.json                # Fonte e data de cada cálculo
│       └── bairros_curitiba.geojson   # Contorno dos bairros (IPPUC)
├── site/                      # Site novo (HTML, CSS e JS)
│   ├── index.html, sobre.html, estilo.css
│   ├── app.js                 # Liga as partes: desenho, escolha de bairro, links
│   ├── vistas.js              # Ranking, regionais e mudança desde 2017
│   ├── ficha.js               # Textos da ficha e da comparação
│   ├── sugestao.js            # Formulário de plantio: erros, envio e confirmação
│   ├── envio.js               # Endereço do script da planilha
│   ├── busca.js, zoom.js      # Campo de busca e zoom do mapa
│   ├── dados.json, copa*.webp # Gerados por scripts/gerar_site.py
│   ├── capa.jpg, icone.png    # Gerados por scripts/gerar_capa.py
│   └── DESIGN.md              # Identidade visual e decisões de design
├── planilha/Codigo.gs         # Script do Google que grava as sugestões do site
├── scripts/coletar_cobertura.py  # Coleta dos dados de satélite
├── scripts/gerar_site.py      # Prepara os dados do site
├── scripts/gerar_capa.py      # Imagem de compartilhamento e ícone
├── scripts/preparar_publicacao.py  # Monta a pasta que vai ao ar
├── tests/                     # Testes do app, dos dados, do site e da planilha
├── style.css                  # Estilização visual da interface
├── .streamlit/config.toml     # Paletas dos temas claro e escuro
├── .streamlit/secrets.toml.example  # Modelo das credenciais da planilha
├── requirements.txt           # Bibliotecas do app (versões fixas)
├── requirements-dev.txt       # Bibliotecas para rodar os testes
└── requirements-coleta.txt    # Bibliotecas do robô de coleta
```

## 📊 Fontes dos Dados
- **Cobertura de árvores (mapa e status):** [ESA WorldCover](https://esa-worldcover.org/) 10 m, ano 2021. É a parte da área de cada bairro classificada como árvores.
- **Evolução da vegetação (2017 em diante):** [MapBiomas](https://brasil.mapbiomas.org/), coleção de 10 m. Inclui árvores, campos, áreas úmidas, silvicultura e pastagens.
- **Contornos dos bairros:** IPPUC, a partir do repositório [geo-curitiba](https://github.com/gustavokira/geo-curitiba). Os contornos foram simplificados para deixar o app mais leve (diferença de área menor que 0,05%).
- **Status:** segue a regra 3-30-300 (Konijnendijk, 2023), que recomenda pelo menos 30% de copa de árvores por bairro.

O arquivo `src/Dados-Bairros/fontes.json` guarda a fonte, as classes usadas e a data de cada cálculo.

### 🤖 Atualização automática dos dados

O workflow `Atualizar dados de vegetação` roda no dia 3 de cada mês e confere se o MapBiomas publicou um ano novo. Se publicou:

1. calcula a vegetação dos 75 bairros com `scripts/coletar_cobertura.py`;
2. confere os números (75 bairros, valores entre 0% e 100%, média plausível e nenhum salto absurdo de um ano para o outro);
3. roda os testes;
4. abre um pull request com os dados novos e um resumo do que mudou.

Nada vai para o ar sem alguém revisar e fazer o merge.

Se o MapBiomas estiver com o download fechado, como desde novembro de 2026, a execução termina com um aviso amarelo e tenta de novo no mês seguinte. Ela só falha quando um ano novo já deveria ter saído e não foi encontrado: aí é hora de conferir se os arquivos mudaram de endereço.

Para rodar na mão: aba **Actions > Atualizar dados de vegetação > Run workflow**, ou no computador:

```Bash
pip install -r requirements-coleta.txt
python scripts/coletar_cobertura.py              # anos novos do MapBiomas
python scripts/coletar_cobertura.py --worldcover # recalcula a cobertura de árvores
```

#### Desenvolvido por Kauan para a Atividade Extensionista Final.
