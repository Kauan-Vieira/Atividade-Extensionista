// Formulário de sugestão de plantio: bairro, erros por campo, envio e confirmação.
import { criarBusca } from "./busca.js";
import { ENVIO, enviar } from "./envio.js";

const RASCUNHO = "curitiba-verde-sugestao";

/** `lugar` é a seção do formulário; `aoEscolher` avisa que a pessoa trocou o bairro no campo. */
export function criarFormulario({ lugar, itens, aoEscolher }) {
  const achar = (seletor) => lugar.querySelector(seletor);
  const form = achar("form"), registrada = achar("#registrada"), falha = achar("#falha"), botao = achar("[type=submit]");
  const campoBairro = achar("#bairro-plantio"), endereco = achar("#endereco"), motivo = achar("#motivo");
  const rotulo = botao.querySelector("span"), textoDoBotao = rotulo.textContent;
  let bairro = -1;
  let id = "";            // o mesmo enquanto o texto não muda: evita gravar duas vezes
  let enviando = false;

  achar("#desligado").hidden = !!ENVIO;

  const busca = criarBusca({
    campo: campoBairro, lista: achar("#opcoes-plantio"), limpar: achar("#limpar-plantio"), aviso: achar("#bairro-plantio-erro"),
    itens, aoEscolher,
  });

  // --- Erros, sempre ao lado do campo ---
  const REGRAS = [
    [campoBairro, () => bairro < 0 && "Escolha o bairro na lista ou toque nele no mapa."],
    [endereco, () => endereco.value.trim().length < 5 && "Escreva a rua e o número, ou um ponto de referência."],
  ];
  function marcar(campo, erro) {
    if (erro) campo.setAttribute("aria-invalid", "true"); else campo.removeAttribute("aria-invalid");
    achar(`#${campo.id}-erro`).textContent = erro || "";
  }
  /** Confere os campos; se `soMarcados`, só os que já estavam com erro, para não reclamar antes da hora. */
  function conferir(soMarcados) {
    const errados = REGRAS.filter(([campo, regra]) => {
      if (soMarcados && !campo.hasAttribute("aria-invalid")) return false;
      const erro = regra();
      marcar(campo, erro);
      return erro;
    });
    return errados[0]?.[0];
  }

  // --- Rascunho: sobrevive a recarregar a página ---
  function guardar() {
    try { sessionStorage.setItem(RASCUNHO, JSON.stringify([endereco.value, motivo.value])); } catch { /* sem armazenamento */ }
  }
  try { [endereco.value, motivo.value] = JSON.parse(sessionStorage.getItem(RASCUNHO)) ?? ["", ""]; } catch { /* idem */ }

  function contar() {
    const resta = motivo.maxLength - motivo.value.length;
    achar("#motivo-resta").textContent = resta > 150 ? "" : resta === 1 ? "Resta 1 caractere." : `Restam ${resta} caracteres.`;
  }
  contar();

  form.oninput = (e) => {
    id = "";
    falha.textContent = "";
    if (e.target === endereco) conferir(true);
    contar();
    guardar();
  };

  function ocupar(sim) {
    enviando = sim;
    endereco.readOnly = motivo.readOnly = sim;
    botao.setAttribute("aria-disabled", String(sim)); // e não disabled, para o foco não se perder
    rotulo.textContent = sim ? "Enviando…" : textoDoBotao;
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (enviando) return;
    falha.textContent = "";
    // Nome digitado inteiro, sem escolher na lista, também vale
    if (bairro < 0 && busca.exato() >= 0) aoEscolher(busca.exato());
    const errado = conferir();
    if (errado) return errado.focus();

    id ||= crypto.randomUUID?.() ?? String(Math.random());
    const sugestao = { id, bairro: itens[bairro].nome, endereco: endereco.value.trim(), motivo: motivo.value.trim() };
    ocupar(true);
    try {
      await enviar(sugestao);
      confirmar(sugestao);
    } catch (erro) {
      falha.textContent = erro.message;
    } finally {
      ocupar(false);
    }
  };

  function confirmar(sugestao) {
    for (const campo of ["bairro", "endereco", "motivo"]) {
      const linha = registrada.querySelector(`[data-campo=${campo}]`);
      linha.hidden = !sugestao[campo];
      linha.querySelector("dd").textContent = sugestao[campo]; // texto da pessoa: nunca como HTML
    }
    endereco.value = motivo.value = id = "";
    contar();
    guardar();
    form.hidden = true;
    registrada.hidden = false;
    if (!lugar.hidden) focar();
  }

  function recomecar() {
    registrada.hidden = true;
    form.hidden = false;
    falha.textContent = "";
    REGRAS.forEach(([campo]) => marcar(campo));
  }
  achar(".outra").onclick = () => { recomecar(); endereco.focus(); };

  /** Leva o foco e a tela para o título do que está à vista. */
  function focar() {
    scrollTo(0, 0);
    (form.hidden ? registrada : form).querySelector("h1").focus({ preventScroll: true });
  }

  return {
    focar,
    /** Marca o bairro escolhido (-1 para nenhum). `abrindo`: a pessoa acabou de chegar ao formulário. */
    mostrar(i, abrindo) {
      if (form.hidden && (abrindo || i !== bairro)) recomecar();
      if (i !== bairro) id = "";
      bairro = i;
      busca.mostrar(i);
      if (!abrindo) conferir(true);
    },
  };
}
