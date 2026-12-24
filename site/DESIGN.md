# Identidade do Curitiba Verde

**Direção:** um atlas da cidade. O mapa é o protagonista, a página diz logo o que ele mostra e o resto fica quieto.

**Situação:** identidade aprovada em 24/12/2026. Fases 0 a 5 prontas.

## Mapa
Três camadas, todas servidas pelo próprio site:
1. **Chão:** cada bairro na cor do status.
2. **Copa:** as árvores reais, vistas do satélite (ESA WorldCover 2021, 10 m), em `copa.webp`. Ao aproximar, entra `copa-detalhe.webp`, com um pixel para cada 10 m.
3. **Divisas:** contornos dos bairros, que recebem o clique.

### Comportamento
- **Busca, lista de destaques e link:** o mapa voa até o bairro. **Clique no mapa:** só destaca, sem mudar o zoom, porque a pessoa já está vendo o bairro.
- **Comparação:** a ficha recebe um segundo bairro. O link é `#fanny-e-sao-joao`. Esc desfaz um passo por vez.
- **Zoom:** botões, dois dedos ou Ctrl + rolagem. A rolagem comum sempre rola a página.
- **Sugestão de plantio:** o formulário toma o lugar do painel e o mapa continua ao lado, para escolher o bairro. Links: `#sugerir` e `#sugerir-batel`.
- **Link:** cada bairro tem o seu, como `#agua-verde`, e o botão voltar do navegador funciona.
- **Fechar** (X ou Esc) volta para a cidade inteira.

## Vistas
Os mesmos contornos em quatro posições, com uma frase que diz o achado, calculada dos dados:
- **Mapa:** posição real.
- **Ranking:** a posição horizontal é a cobertura; a linha dos 30% cruza o palco.
- **Regionais:** o mesmo eixo, uma faixa por regional. O total da regional pesa a área de cada bairro.
- **Desde 2017:** a posição horizontal é a mudança da vegetação. Os 17 bairros que o MapBiomas não mede ficam à parte e não entram nas contas.

A cor é sempre a do status. Fora do mapa, as formas têm tamanho parecido, porque o que conta é a posição. A tabela no fim da página traz os mesmos dados para quem não usa o gráfico.

## Formulário
- Pede só o necessário: bairro, endereço e, se a pessoa quiser, o motivo. Nunca nome, telefone ou e-mail.
- O erro aparece embaixo do campo, ao enviar, e some quando a pessoa corrige. O texto nunca se perde: nem com erro de envio, nem ao recarregar.
- "Sugestão registrada" só aparece quando a planilha confirma. A confirmação repete o que foi gravado.
- Diz que o projeto não faz o plantio e aponta a Central 156, o canal da prefeitura.

## Cores
| Nome | Valor | Uso |
|---|---|---|
| Calcário | `#F7F8F5` (escuro: `#0F1613`) | Fundo |
| Basalto | `#17201C` (escuro: `#E7ECE7`) | Texto |
| Araucária | `#17422F` (escuro: `#143626`) | Topo e painel |
| Terra | `#C9512E` | Crítico: menos de 15% |
| Ipê | `#DDA02B` | Alerta: de 15% a 30%; botão principal |
| Mata | `#35A688` | Bom: 30% ou mais |
| Copa | `#0D3B29` | Árvores no mapa |
| Terra clara | `#FFC3AD` | Erros do formulário, só sobre o painel |

Terra, ipê e mata foram conferidas em simulação de daltonismo. Ipê e mata têm contraste baixo com o fundo claro, então o status sempre aparece também em texto.

## Tipografia
**Archivo** (licença OFL, servida pelo site), uma família só. Títulos em peso 750 e largura 108% a 112%; texto em 400. Corpo de 16 px, nada abaixo de 13 px.

## Forma e movimento
- Raio de 10 px. Ícones de traço 1,75 em grade de 24, sem emojis. A marca é a araucária em candelabro.
- Movimento curto (até 0,5 s), exceto a copa, que surge em 1,2 s. Tudo desliga com `prefers-reduced-motion`.
- **Momento marcante:** ao trocar de vista, os 75 contornos saem do mapa em onda, do menos ao mais arborizado, em 1,4 s. É o único movimento longo.

## Texto
- Nomes de bairros com inicial maiúscula, nunca em caixa alta.
- Diferença entre porcentagens é em pontos: "faltam 27 pontos para a meta".
- WorldCover (árvores) e MapBiomas (vegetação) medem coisas diferentes: os percentuais das duas fontes nunca ficam lado a lado.

## Celular (até 860 px)
O mapa vem logo abaixo da busca, e a ficha do bairro abre numa gaveta inferior.

## Para todo mundo
- **Leitor de tela:** o desenho do mapa é ignorado; a busca e a tabela trazem os mesmos números. Ao escolher um bairro, uma frase curta é anunciada (`#anuncio`), não a ficha inteira.
- **Teclado:** tudo funciona sem mouse. O foco é sempre visível e segue para o que acabou de abrir.
- **Alto contraste do Windows:** o que dependia de cor de fundo ganha borda.
- **Navegadores anteriores a 2024:** ficam no tema claro. **Sem JavaScript:** a página explica.
- **Rede lenta:** a página pede todos os arquivos de uma vez. A copa em detalhe só vem quando alguém aproxima o mapa.
- **Compartilhamento:** `capa.jpg` não traz números, para não ficar desatualizada (`scripts/gerar_capa.py`).
