// Textos e números da ficha de um bairro e da comparação entre dois.

export const STATUS = {
  critico: { nome: "Crítico", plural: "críticos", faixa: "menos de 15%" },
  alerta: { nome: "Alerta", plural: "em alerta", faixa: "15% a 30%" },
  bom: { nome: "Bom", plural: "bons", faixa: "30% ou mais" },
};
const FORMULARIO = "https://curitiba-verde.streamlit.app/sugestoes";
const REGUA_MAX = 75; // a régua vai até 75%: o bairro mais arborizado tem 69,9%

export const pct = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const numero = (v) => Math.abs(Math.round(v * 10) / 10).toLocaleString("pt-BR");
const pontos = (v) => `${numero(v)} ${Math.abs(v) < 2 ? "ponto" : "pontos"}`;

/** Mudança da vegetação no período, em pontos percentuais, ou null se o MapBiomas não mede o bairro. */
export function mudanca(b) {
  const antes = b.vegetacao[0], depois = b.vegetacao.at(-1);
  // Menos de 1% nos dois anos: o bairro inteiro foi classificado como área urbanizada
  return Math.max(antes, depois) < 1 ? null : Math.round((depois - antes) * 10) / 10;
}

/** "encolheu 1,2 ponto", "ficou estável" ou "sem medição" */
export function textoMudanca(b) {
  const v = mudanca(b);
  if (v === null) return "sem medição";
  // Menos de meio ponto fica dentro da margem de erro
  if (Math.abs(v) < 0.5) return "ficou estável";
  return `${v < 0 ? "encolheu" : "cresceu"} ${pontos(v)}`;
}

export const regua = (b, meta) =>
  `<div class="regua" aria-hidden="true"><i style="width:${b.cobertura / REGUA_MAX * 100}%;background:var(--${b.status})"></i><b style="left:${meta / REGUA_MAX * 100}%"></b></div>`;

const icone = (id) => `<svg class="icone" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const fechar = (rotulo) => `<button type="button" class="fechar" aria-label="${rotulo}">${icone("fechar")}</button>`;
const botaoCompartilhar = `<button type="button" class="compartilhar" aria-label="Compartilhar" title="Compartilhar">${icone("elo")}</button>`;

export function textoFicha(b, { meta, anos, total }) {
  const dif = b.cobertura - meta;
  const tempo = mudanca(b) === null
    ? "Sem histórico: o MapBiomas classifica o bairro inteiro como área urbanizada."
    : `De ${anos[0]} a ${anos.at(-1)}, a vegetação ${textoMudanca(b)}, segundo o MapBiomas.`;
  return `
    ${fechar("Fechar " + b.nome)}
    <h2 tabindex="-1">${b.nome}</h2>
    <p class="regional">Regional ${b.regional}</p>
    <p class="numero">${pct(b.cobertura)}<small>da área coberta por árvores</small></p>
    ${regua(b, meta)}
    <p class="situacao">${STATUS[b.status].nome}: ${dif < 0 ? `faltam ${pontos(dif)} para a meta` : dif === 0 ? "na meta" : `${pontos(dif)} acima da meta`}</p>
    <p>${b.posicao}º lugar entre os ${total} bairros</p>
    <p class="tempo">${tempo}</p>
    <div class="acoes">
      <a class="acao" href="${FORMULARIO}">${icone("muda")}Sugerir plantio</a>
      <button type="button" class="comparar">${icone("comparar")}Comparar</button>
      ${botaoCompartilhar}
    </div>
    <p class="link" role="status"></p>`;
}

/** Pedido do segundo bairro: toma o lugar dos botões da ficha. */
export const textoEscolha = (b) => `
    <label for="busca-par">Comparar ${b.nome} com</label>
    <div class="busca para-cima">
      ${icone("lupa")}
      <input id="busca-par" type="text" role="combobox" placeholder="Digite o nome ou toque no mapa" autocomplete="off" spellcheck="false" aria-autocomplete="list" aria-expanded="false" aria-controls="opcoes-par" aria-describedby="aviso-par">
      <button id="limpar-par" type="button" aria-label="Limpar" hidden>${icone("fechar")}</button>
      <ul id="opcoes-par" role="listbox" aria-label="Bairros" hidden></ul>
    </div>
    <p id="aviso-par" class="aviso" role="status"></p>
    <button type="button" class="cancelar">Cancelar comparação</button>`;

export function textoComparacao(a, b, { meta, anos }) {
  const dif = Math.round((a.cobertura - b.cobertura) * 10) / 10;
  const [mais, menos] = dif > 0 ? [a, b] : [b, a];
  const linha = (x) => `
    <li>
      <p class="nome"><b>${x.nome}</b><strong>${pct(x.cobertura)}</strong></p>
      ${regua(x, meta)}
      <p class="tempo">${STATUS[x.status].nome}, ${x.posicao}º lugar. Vegetação desde ${anos[0]}: ${textoMudanca(x)}.</p>
    </li>`;
  return `
    ${fechar("Encerrar comparação")}
    <h2 tabindex="-1">${a.nome} e ${b.nome}</h2>
    <p class="situacao">${dif === 0 ? "Os dois têm a mesma cobertura de árvores" : `${mais.nome} tem ${pontos(dif)} a mais de cobertura que ${menos.nome}`}</p>
    <ul class="par">${linha(a)}${linha(b)}</ul>
    <div class="acoes">
      <button type="button" class="encerrar">Encerrar comparação</button>
      ${botaoCompartilhar}
    </div>
    <p class="link" role="status"></p>`;
}
