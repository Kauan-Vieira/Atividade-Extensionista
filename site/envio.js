// Envio das sugestões para a planilha, pelo script em planilha/Codigo.gs.

/**
 * Endereço do script, que termina em /exec. É público, não é senha.
 * Vazio, o formulário avisa que o envio ainda não está ligado.
 */
export const ENVIO = "https://script.google.com/macros/s/AKfycbzn6vQzbV26-jGWsCx0IH13oK4hZpIMKc11oOZK7mveQ0epVQa7M5hlSt3bf3Jh7L0Rmg/exec";

const RECADOS = {
  limite: "Recebemos sugestões demais na última hora. Seu texto continua aqui: tente de novo mais tarde.",
  desligado: "O envio por este site ainda não está ligado. Sua sugestão não foi enviada.",
  offline: "Você está sem internet. Seu texto continua aqui: tente de novo quando a conexão voltar.",
  falha: "Não foi possível enviar agora. Seu texto continua aqui: tente de novo em alguns minutos.",
};

/** Só termina sem erro se a planilha confirmou a gravação. O erro traz o texto para mostrar à pessoa. */
export async function enviar(sugestao) {
  if (!ENVIO) throw new Error(RECADOS.desligado);
  let resposta;
  try {
    // Texto simples, sem cabeçalhos: o Apps Script não responde à consulta prévia (CORS) que o JSON exigiria
    const r = await fetch(ENVIO, { method: "POST", body: JSON.stringify(sugestao), signal: AbortSignal.timeout(25000) });
    resposta = await r.json();
  } catch (erro) {
    console.error(erro);
    throw new Error(navigator.onLine ? RECADOS.falha : RECADOS.offline);
  }
  if (!resposta.ok) throw new Error(RECADOS[resposta.erro] ?? RECADOS.falha);
}
