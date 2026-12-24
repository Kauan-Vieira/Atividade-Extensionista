# Configurar o formulário de sugestões

O formulário do site envia as sugestões para um Google Apps Script instalado na própria planilha. O script grava cada uma como uma linha na primeira aba.

## Instalação

1. Na planilha, abra **Extensões > Apps Script**.
2. Substitua o conteúdo do editor pelo de [`planilha/Codigo.gs`](../planilha/Codigo.gs) e salve.
3. Clique em **Implantar > Nova implantação** e escolha o tipo **App da Web**.
4. Em **Executar como**, mantenha **Eu**. Em **Quem pode acessar**, escolha **Qualquer pessoa**. A opção "Qualquer pessoa com Conta do Google" bloquearia quem não está conectado.
5. Autorize o acesso. O Google avisa que o app não foi verificado, o que é esperado em um script próprio: clique em **Avançado** e depois em **Acessar o projeto**.
6. Copie o URL do app da Web, que termina em `/exec`. Aberto no navegador, ele responde que o script está no ar.
7. Cole o endereço na constante `ENVIO`, em `site/js/envio.js`, e publique o site.
8. Envie uma sugestão de teste e confira a linha na planilha.

O endereço é público, mas só permite enviar: não dá acesso de leitura à planilha.

## Alterações no script

Depois de editar o código, use **Implantar > Gerenciar implantações > Editar > Nova versão**. Uma implantação nova criaria outro endereço, e o site continuaria apontando para o antigo.

## Limites

O script aceita até 300 sugestões por hora, ignora reenvios repetidos da mesma sugestão e grava tudo como texto, para que nada digitado no formulário vire fórmula na planilha.
