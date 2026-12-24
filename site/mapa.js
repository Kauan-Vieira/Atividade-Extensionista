// Mapa dos bairros: chão colorido pelo status, copa real das árvores por cima.

const STATUS = {
  critico: { nome: "Crítico", faixa: "menos de 15% de árvores" },
  alerta: { nome: "Alerta", faixa: "entre 15% e 30%" },
  bom: { nome: "Bom", faixa: "30% ou mais" },
};
const FORMULARIO = "https://curitiba-verde.streamlit.app/sugestoes";
const REGUA_MAX = 75; // a régua da ficha vai até 75%: o bairro mais arborizado tem 69,9%

const $ = (id) => document.getElementById(id);
const pct = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const pontos = (v) => {
  const n = Math.abs(Math.round(v * 10) / 10);
  return `${n.toLocaleString("pt-BR")} ${n < 2 ? "ponto" : "pontos"}`;
};
const cor = (b) => `--cor:var(--${b.status})`;

const palco = $("palco"), menu = $("bairro"), ficha = $("ficha"), destaques = $("destaques"), legenda = $("legenda");
let dados;

try {
  const resposta = await fetch("dados.json");
  if (!resposta.ok) throw new Error(resposta.status);
  dados = await resposta.json();
} catch (erro) {
  console.error(erro);
  palco.innerHTML = "<p>Não foi possível carregar o mapa. Verifique sua conexão e recarregue a página.</p>";
}
if (dados) iniciar(dados);

function iniciar({ largura, altura, meta, anos_vegetacao: anos, bairros }) {
  legenda.innerHTML = Object.entries(STATUS).map(([id, s]) => {
    const total = bairros.filter((b) => b.status === id).length;
    return `<li style="--cor:var(--${id})"><i></i><b>${total} em ${id === "bom" ? "bom estado" : id === "critico" ? "estado crítico" : "alerta"}</b> <span>${s.faixa}</span></li>`;
  }).join("") + `<li style="--cor:var(--copa)"><i></i><b>Copa das árvores</b></li>`;

  menu.insertAdjacentHTML("beforeend", bairros.map((b, i) => `<option value="${i}">${b.nome}</option>`).join(""));

  const caixa = `viewBox="0 0 ${largura} ${altura}" aria-hidden="true"`;
  palco.innerHTML = `<div class="cidade" style="--proporcao:${largura}/${altura}">
    <svg class="chao" ${caixa}>${bairros.map((b) => `<path style="${cor(b)}" d="${b.contorno}"/>`).join("")}</svg>
    <div class="copa"></div>
    <svg class="divisas" ${caixa}>${bairros.map((b, i) => `<path data-i="${i}" d="${b.contorno}"/>`).join("")}</svg>
    <svg class="notas" ${caixa}>${notas(bairros, largura)}</svg>
  </div>`;

  // Os cinco bairros com menos árvores servem de porta de entrada
  const piores = bairros.map((b, i) => [b, i]).sort(([a], [b]) => a.cobertura - b.cobertura).slice(0, 5);
  destaques.querySelector("ol").innerHTML = piores.map(([b, i]) =>
    `<li><button data-i="${i}"><span>${b.nome}</span>${regua(b, meta)}<strong>${pct(b.cobertura)}</strong></button></li>`).join("");
  destaques.insertAdjacentHTML("beforeend", `<p>O traço marca a meta de ${meta}%.</p>`);
  destaques.hidden = false;

  const divisas = palco.querySelector(".divisas");
  const formas = [...divisas.children];
  const dica = Object.assign(document.createElement("div"), { id: "dica", hidden: true });
  document.body.append(dica);

  function escolher(i) {
    formas.forEach((f) => f.classList.remove("atual"));
    const b = bairros[i];
    menu.value = b ? i : "";
    divisas.classList.toggle("focado", !!b);
    document.body.classList.toggle("com-ficha", !!b);
    ficha.hidden = !b;
    destaques.hidden = !!b;
    if (!b) return;
    formas[i].classList.add("atual");
    divisas.append(formas[i]); // desenha a divisa do escolhido por cima das vizinhas
    ficha.innerHTML = textoFicha(b, meta, anos, bairros.length);
    ficha.querySelector(".fechar").onclick = () => { escolher(-1); menu.focus({ preventScroll: true }); };
    if (matchMedia("(max-width: 860px)").matches) mostrarAcimaDaGaveta(formas[i]);
  }

  // No celular a ficha é uma gaveta: rola a página se ela cobrir o bairro escolhido
  function mostrarAcimaDaGaveta(forma) {
    const r = forma.getBoundingClientRect(), livre = innerHeight - ficha.offsetHeight;
    if (r.top >= 8 && r.bottom <= livre - 8) return;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollBy({ top: (r.top + r.bottom - livre) / 2, behavior: calmo ? "auto" : "smooth" });
  }

  menu.onchange = () => escolher(menu.value === "" ? -1 : +menu.value);
  destaques.onclick = (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;
    escolher(+botao.dataset.i);
    ficha.querySelector("h2").focus({ preventScroll: true }); // o botão some; o foco segue para a ficha
  };
  divisas.onclick = (e) => {
    const i = e.target.dataset.i;
    if (i !== undefined) escolher(+i);
  };
  divisas.onpointermove = (e) => {
    const b = bairros[e.target.dataset.i];
    dica.hidden = !b || e.pointerType !== "mouse";
    if (dica.hidden) return;
    dica.innerHTML = `<b>${b.nome}</b>${pct(b.cobertura)} de árvores`;
    const x = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8);
    dica.style.transform = `translate(${x}px, ${e.clientY + 18}px)`;
  };
  divisas.onpointerleave = () => { dica.hidden = true; };
}

/** Anota no próprio mapa o bairro com mais e o com menos árvores. */
function notas(bairros, largura) {
  const ordem = [...bairros].sort((a, b) => b.cobertura - a.cobertura);
  const nota = (b, texto, lado) => {
    const [x, y] = b.centro;
    const fim = lado < 0 ? 40 : largura + 20;
    const ancora = lado < 0 ? "end" : "start";
    return `<circle cx="${x}" cy="${y}" r="9"/>${["halo", ""].map((c) => `<line class="${c}" x1="${x + lado * 8}" y1="${y}" x2="${fim}" y2="${y}"/>`).join("")}
      <text x="${fim + lado * 12}" y="${y - 2}" font-size="32" text-anchor="${ancora}"><tspan>${b.nome}, ${pct(b.cobertura)}</tspan><tspan x="${fim + lado * 12}" dy="34" font-size="28">${texto}</tspan></text>`;
  };
  return nota(ordem[0], "o mais arborizado", -1) + nota(ordem.at(-1), "o menos arborizado", 1);
}

function regua(b, meta) {
  return `<div class="regua" aria-hidden="true"><i style="width:${b.cobertura / REGUA_MAX * 100}%;background:var(--${b.status})"></i><b style="left:${meta / REGUA_MAX * 100}%"></b></div>`;
}

function textoFicha(b, meta, anos, total) {
  const dif = b.cobertura - meta;
  const [antes, depois] = [b.vegetacao[0], b.vegetacao.at(-1)];
  const mudou = Math.round((depois - antes) * 10) / 10;
  let tempo;
  if (Math.max(antes, depois) < 1) {
    tempo = "Sem histórico: o MapBiomas classifica o bairro inteiro como área urbanizada.";
  } else if (Math.abs(mudou) < 0.5) {
    tempo = `A vegetação ficou estável de ${anos[0]} a ${anos.at(-1)}, segundo o MapBiomas.`;
  } else {
    tempo = `De ${anos[0]} a ${anos.at(-1)}, a vegetação ${mudou < 0 ? "encolheu" : "cresceu"} ${pontos(mudou)} percentuais, segundo o MapBiomas.`
      .replace("ponto percentuais", "ponto percentual");
  }
  return `
    <button class="fechar" aria-label="Fechar ${b.nome}"><svg class="icone" aria-hidden="true"><use href="#i-fechar"/></svg></button>
    <h2 tabindex="-1">${b.nome}</h2>
    <p class="regional">Regional ${b.regional}</p>
    <p class="numero">${pct(b.cobertura)}<small>da área coberta por árvores</small></p>
    ${regua(b, meta)}
    <p class="situacao">${STATUS[b.status].nome}: ${dif < 0 ? `faltam ${pontos(dif)} para a meta` : dif === 0 ? "na meta" : `${pontos(dif)} acima da meta`}</p>
    <p>${b.posicao}º lugar entre os ${total} bairros</p>
    <p class="tempo">${tempo}</p>
    <a class="acao" href="${FORMULARIO}"><svg class="icone" aria-hidden="true"><use href="#i-muda"/></svg>Sugerir plantio em ${b.nome}</a>`;
}
