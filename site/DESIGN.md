# Identidade do Curitiba Verde

**Direção:** um atlas da cidade. O mapa é o protagonista, a página diz logo o que ele mostra e o resto fica quieto.

**Situação:** identidade aprovada em 24/12/2026. Fases 0, 1 e 2 prontas (busca, zoom e link por bairro).

## Mapa
Três camadas, todas servidas pelo próprio site:
1. **Chão:** cada bairro na cor do status.
2. **Copa:** as árvores reais, vistas do satélite (ESA WorldCover 2021, 10 m), em `copa.webp`. Ao aproximar, entra `copa-detalhe.webp`, com um pixel para cada 10 m.
3. **Divisas:** contornos dos bairros, que recebem o clique.

### Comportamento
- **Busca, lista de destaques e link:** o mapa voa até o bairro. **Clique no mapa:** só destaca, sem mudar o zoom, porque a pessoa já está vendo o bairro.
- **Zoom:** botões, dois dedos ou Ctrl + rolagem. A rolagem comum sempre rola a página.
- **Link:** cada bairro tem o seu, como `#agua-verde`, e o botão voltar do navegador funciona.
- **Fechar** (X ou Esc) volta para a cidade inteira.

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

Terra, ipê e mata foram conferidas em simulação de daltonismo. Ipê e mata têm contraste baixo com o fundo claro, então o status sempre aparece também em texto.

## Tipografia
**Archivo** (licença OFL, servida pelo site), uma família só. Títulos em peso 750 e largura 108% a 112%; texto em 400. Corpo de 16 px, nada abaixo de 13 px.

## Forma e movimento
- Raio de 10 px. Ícones de traço 1,75 em grade de 24, sem emojis. A marca é a araucária em candelabro.
- Movimento curto (até 0,5 s), exceto a copa, que surge em 1,2 s. Tudo desliga com `prefers-reduced-motion`.
- O momento marcante, os bairros saindo do mapa para virar ranking, fica para a fase 3.

## Texto
- Nomes de bairros com inicial maiúscula, nunca em caixa alta.
- Diferença entre porcentagens é em pontos: "faltam 27 pontos para a meta".
- WorldCover (árvores) e MapBiomas (vegetação) medem coisas diferentes: os percentuais das duas fontes nunca ficam lado a lado.

## Celular (até 860 px)
O mapa vem logo abaixo da busca, e a ficha do bairro abre numa gaveta inferior.
