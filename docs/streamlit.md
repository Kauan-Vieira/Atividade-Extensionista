# Primeira versão, em Streamlit

O projeto começou como um app em [Streamlit](https://streamlit.io/), substituído pelo site em dezembro de 2026. Ele não está mais publicado, mas o código continua no repositório e funciona localmente.

## Execução

```bash
python -m venv .venv
source .venv/bin/activate      # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
streamlit run app.py
```

## Envio de sugestões

O app funciona sem esta configuração, mas o formulário avisa que o envio não está disponível.

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto e ative a Google Sheets API.
2. Em **IAM e administrador > Contas de serviço**, crie uma conta de serviço e gere uma chave do tipo JSON na aba **Chaves**.
3. Compartilhe a planilha com o e-mail da conta de serviço (`client_email` no JSON), com permissão de editor.
4. Copie `.streamlit/secrets.toml.example` para `.streamlit/secrets.toml` e preencha com o link da planilha e os dados do JSON.

O arquivo `secrets.toml` contém credenciais e está no `.gitignore`. Não o envie para o repositório.
