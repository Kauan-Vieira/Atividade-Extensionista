/**
 * Recebe as sugestões de plantio do site e grava na planilha onde este script está.
 * Como instalar: README, seção "Ligando o formulário do site à planilha".
 *
 * Só pede acesso a esta planilha, e a nenhuma outra:
 * @OnlyCurrentDoc
 */
const CABECALHO = ["Data e hora", "Bairro", "Endereço", "Motivo"]; // igual a src/planilha.py
const TAMANHO_MAXIMO = { bairro: 60, endereco: 200, motivo: 1000 };
const MAXIMO_POR_HORA = 300; // freio contra robôs: o endereço do script é público
const FUSO = "America/Sao_Paulo";

/** Abrir o endereço no navegador serve para conferir se o script está no ar. */
function doGet() {
  return responder({ ok: true, mensagem: "O script do Curitiba Verde está no ar." });
}

function doPost(e) {
  let dados;
  try {
    dados = JSON.parse(e.postData.contents) || {};
  } catch (erro) {
    return responder({ ok: false, erro: "formato" });
  }
  const ler = (campo) => String(dados[campo] || "").trim().slice(0, TAMANHO_MAXIMO[campo]);
  const bairro = ler("bairro").toUpperCase(); // o app antigo grava assim
  const endereco = ler("endereco");
  if (!bairro || !endereco) return responder({ ok: false, erro: "incompleto" });

  // Uma sugestão por vez, para duas pessoas não gravarem na mesma linha
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(10000)) return responder({ ok: false, erro: "ocupado" });
  try {
    const memoria = CacheService.getScriptCache();
    // Se a resposta se perdeu no caminho e a pessoa tentou de novo, não grava duas vezes
    const chave = "id-" + String(dados.id || "").slice(0, 60);
    if (dados.id && memoria.get(chave)) return responder({ ok: true });

    const agora = new Date();
    const hora = "hora-" + Utilities.formatDate(agora, FUSO, "yyyyMMddHH");
    const recebidas = Number(memoria.get(hora)) || 0;
    if (recebidas >= MAXIMO_POR_HORA) return responder({ ok: false, erro: "limite" });

    const aba = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (aba.getLastRow() === 0) aba.appendRow(CABECALHO);
    const linha = [Utilities.formatDate(agora, FUSO, "dd/MM/yyyy HH:mm"), bairro, endereco, ler("motivo")];
    // O apóstrofo na frente faz o Google guardar como texto: um "=" digitado não vira fórmula
    aba.appendRow(linha.map((texto) => texto && "'" + texto));
    SpreadsheetApp.flush();

    memoria.put(hora, String(recebidas + 1), 3600);
    if (dados.id) memoria.put(chave, "1", 21600);
    return responder({ ok: true });
  } catch (erro) {
    console.error(erro);
    return responder({ ok: false, erro: "falha" });
  } finally {
    trava.releaseLock();
  }
}

function responder(resposta) {
  return ContentService.createTextOutput(JSON.stringify(resposta)).setMimeType(ContentService.MimeType.JSON);
}
