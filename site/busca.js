// Campo de busca com sugestões (padrão combobox da WAI-ARIA).

const simples = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Liga o campo à lista. `itens` são { nome, detalhe, cor }; `aoEscolher` recebe
 * o índice do item, ou -1 quando a pessoa limpa o campo. `exceto` fica fora da lista.
 */
export function criarBusca({ campo, lista, limpar, aviso, itens, aoEscolher, exceto = -1 }) {
  const chaves = itens.map((item) => simples(item.nome));
  let achados = [], ativo = -1, escolhido = -1;

  lista.innerHTML = itens.map((item, i) =>
    `<li role="option" id="${lista.id}-${i}" data-i="${i}" aria-selected="false" style="--cor:${item.cor}"><i></i><span>${item.nome}</span><b>${item.detalhe}</b></li>`).join("");
  const opcoes = [...lista.children];

  function filtrar(texto) {
    const t = simples(texto);
    // Primeiro os nomes que começam com o texto, depois os que têm uma palavra assim, depois o resto
    const peso = (c) => (c.startsWith(t) ? 0 : c.includes(" " + t) ? 1 : c.includes(t) ? 2 : 3);
    achados = chaves.map((c, i) => [peso(c), i]).filter(([p, i]) => p < 3 && i !== exceto).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i);
    opcoes.forEach((o) => { o.hidden = true; });
    achados.forEach((i) => { opcoes[i].hidden = false; lista.append(opcoes[i]); });
    aviso.textContent = achados.length ? "" : `Nenhum bairro de Curitiba com “${texto.trim()}”. Confira a grafia.`;
  }

  function abrir(texto) {
    filtrar(texto);
    lista.hidden = !achados.length;
    campo.setAttribute("aria-expanded", String(!lista.hidden));
    marcar(texto && achados.length ? 0 : achados.indexOf(escolhido));
  }

  function fechar() {
    lista.hidden = true;
    campo.setAttribute("aria-expanded", "false");
    marcar(-1);
  }

  function marcar(posicao) {
    ativo = posicao;
    opcoes.forEach((o) => o.setAttribute("aria-selected", "false"));
    const opcao = opcoes[achados[posicao]];
    if (!opcao) return campo.removeAttribute("aria-activedescendant");
    opcao.setAttribute("aria-selected", "true");
    campo.setAttribute("aria-activedescendant", opcao.id);
    // Rola só a lista, nunca a página
    const alto = opcao.offsetTop, baixo = alto + opcao.offsetHeight;
    if (alto < lista.scrollTop) lista.scrollTop = alto;
    else if (baixo > lista.scrollTop + lista.clientHeight) lista.scrollTop = baixo - lista.clientHeight;
  }

  function mostrar(i) {
    escolhido = i;
    campo.value = itens[i]?.nome ?? "";
    limpar.hidden = !campo.value;
    aviso.textContent = "";
    fechar();
  }

  function confirmar(i) {
    mostrar(i);
    aoEscolher(i);
  }

  campo.onfocus = () => campo.select();
  campo.onclick = () => { if (lista.hidden) abrir(escolhido < 0 ? campo.value : ""); };
  campo.oninput = () => { limpar.hidden = !campo.value; abrir(campo.value); };
  campo.onkeydown = (e) => {
    const total = achados.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (lista.hidden) return abrir("");
      const passo = e.key === "ArrowDown" ? 1 : -1;
      marcar(ativo < 0 ? (passo > 0 ? 0 : total - 1) : (ativo + passo + total) % total);
    } else if (e.key === "Enter" && !lista.hidden && ativo >= 0) {
      e.preventDefault();
      confirmar(achados[ativo]);
    } else if (e.key === "Escape" && !lista.hidden) {
      e.stopPropagation(); // o Esc seguinte é que fecha a ficha
      fechar();
    }
  };
  // Ao sair sem escolher, volta o nome do bairro da ficha; sem ficha, o texto digitado fica
  campo.onblur = () => {
    if (!campo.value.trim() && escolhido >= 0) return confirmar(-1);
    if (escolhido >= 0) mostrar(escolhido); else fechar();
  };
  lista.onpointerdown = (e) => e.preventDefault(); // mantém o foco no campo
  lista.onclick = (e) => {
    const opcao = e.target.closest("li");
    if (opcao) confirmar(+opcao.dataset.i);
  };
  limpar.onclick = () => { confirmar(-1); campo.focus({ preventScroll: true }); };

  campo.disabled = false;
  return {
    mostrar,
    /** Índice do bairro com exatamente o nome digitado, ou -1. */
    exato: () => chaves.indexOf(simples(campo.value)),
  };
}
