// Página do mapa: chão colorido pelo status, copa real das árvores por cima.
import { criarBusca } from "./busca.js";
import { criarZoom } from "./zoom.js";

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
/** Água Verde -> agua-verde, usado no link de cada bairro (#agua-verde) */
const apelido = (nome) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replaceAll(" ", "-");
const estreita = matchMedia("(max-width: 860px)");
const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const TITULO = document.title;
const cor = (b) => `--cor:var(--${b.status})`;

const palco = $("palco"), ficha = $("ficha"), destaques = $("destaques"), legenda = $("legenda");
function iniciar({ largura, altura, meta, anos_vegetacao: anos, bairros }) {
  legenda.innerHTML = Object.entries(STATUS).map(([id, s]) => {
    const total = bairros.filter((b) => b.status === id).length;
    return `<li style="--cor:var(--${id})"><i></i><b>${total} em ${id === "bom" ? "bom estado" : id === "critico" ? "estado crítico" : "alerta"}</b> <span>${s.faixa}</span></li>`;
  }).join("") + `<li style="--cor:var(--copa)"><i></i><b>Copa das árvores</b></li>`;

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

  const cidade = palco.querySelector(".cidade");
  const apelidos = bairros.map((b) => apelido(b.nome));
  let atual = -1;

  // --- Zoom ---
  const zoom = criarZoom(palco, cidade, (k) => {
    // Desligados com aria-disabled, e não disabled, para o foco do teclado não se perder
    $("afastar").setAttribute("aria-disabled", String(k <= 1));
    $("inteiro").setAttribute("aria-disabled", String(k <= 1));
    $("aproximar").setAttribute("aria-disabled", String(k >= 5));
    if (k > 1.4) carregarDetalhe();
  });
  $("aproximar").onclick = () => zoom.passo(1.7);
  $("afastar").onclick = () => zoom.passo(1 / 1.7);
  $("inteiro").onclick = () => zoom.inteiro();
  $("afastar").setAttribute("aria-disabled", "true");
  $("inteiro").setAttribute("aria-disabled", "true");
  $("controles").hidden = false;

  // --- Bairro escolhido ---
  const busca = criarBusca({
    campo: $("busca"), lista: $("opcoes"), limpar: $("limpar"), aviso: $("busca-aviso"),
    itens: bairros.map((b) => ({ nome: b.nome, detalhe: pct(b.cobertura), cor: `var(--${b.status})` })),
    aoEscolher: (i) => escolher(i, { voar: true }),
  });

  /** Mostra um bairro (ou nenhum, com -1). `voar` aproxima o mapa até ele. */
  function escolher(i, { voar = false, guardar = true } = {}) {
    const b = bairros[i];
    formas.forEach((f) => f.classList.remove("atual"));
    divisas.classList.toggle("focado", !!b);
    document.body.classList.toggle("com-ficha", !!b);
    ficha.hidden = !b;
    destaques.hidden = !!b;
    busca.mostrar(b ? i : -1);
    document.title = b ? `${b.nome}: ${pct(b.cobertura)} de árvores | ${TITULO}` : TITULO;
    if (guardar && i !== atual) {
      history.pushState(null, "", b ? "#" + apelidos[i] : location.pathname + location.search);
    }
    atual = b ? i : -1;
    if (!b) return zoom.inteiro();

    formas[i].classList.add("atual");
    divisas.append(formas[i]); // desenha a divisa do escolhido por cima das vizinhas
    ficha.innerHTML = textoFicha(b, meta, anos, bairros.length);
    ficha.querySelector(".fechar").onclick = () => escolher(-1);
    ficha.querySelector(".compartilhar").onclick = (e) => compartilhar(b, apelidos[i], e.currentTarget);

    const c = formas[i].getBBox(), escala = cidade.offsetWidth / largura;
    const caixa = { x: c.x * escala, y: c.y * escala, width: c.width * escala, height: c.height * escala };
    if (voar) zoom.enquadrar(caixa);
    if (estreita.matches) mostrarAcimaDaGaveta(caixa);
  }

  // No celular a ficha é uma gaveta: rola a página se ela cobrir o bairro escolhido.
  // Usa a posição final do mapa, porque ele ainda pode estar em movimento.
  function mostrarAcimaDaGaveta(caixa) {
    const { x: _, y, k } = zoom.estado();
    const topo = palco.getBoundingClientRect().top + cidade.offsetTop + y + caixa.y * k;
    const base = topo + caixa.height * k, livre = innerHeight - ficha.offsetHeight;
    if (topo >= 8 && base <= livre - 8) return;
    scrollBy({ top: (topo + base - livre) / 2, behavior: calmo.matches ? "auto" : "smooth" });
  }

  // --- Link de cada bairro ---
  function abrirDoLink() {
    let pedido = "";
    try { pedido = apelido(decodeURIComponent(location.hash.slice(1))); } catch { /* link malformado */ }
    const i = apelidos.indexOf(pedido);
    if (i !== atual) escolher(i, { voar: true, guardar: false });
    if (pedido && i < 0) $("busca-aviso").textContent = "O bairro deste link não existe. Procure pelo nome.";
  }
  addEventListener("popstate", abrirDoLink);
  addEventListener("hashchange", abrirDoLink);
  abrirDoLink();

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || atual < 0) return;
    escolher(-1);
    $("busca").focus({ preventScroll: true });
  });

  destaques.onclick = (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;
    escolher(+botao.dataset.i, { voar: true });
    ficha.querySelector("h2").focus({ preventScroll: true }); // o botão some; o foco segue para a ficha
  };
  divisas.onclick = (e) => {
    const i = e.target.dataset.i;
    if (i !== undefined) escolher(+i);
  };
  divisas.onpointermove = (e) => {
    const b = bairros[e.target.dataset.i];
    dica.hidden = !b || e.pointerType !== "mouse" || palco.classList.contains("arrastando");
    if (dica.hidden) return;
    dica.innerHTML = `<b>${b.nome}</b>${pct(b.cobertura)} de árvores`;
    const x = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8);
    dica.style.transform = `translate(${x}px, ${e.clientY + 18}px)`;
  };
  divisas.onpointerleave = () => { dica.hidden = true; };
}

/** Troca a copa pela versão com todos os pixels do satélite, só quando alguém aproxima o mapa. */
let detalhe;
function carregarDetalhe() {
  detalhe ??= Object.assign(new Image(), {
    src: "copa-detalhe.webp",
    onload() {
      const copa = palco.querySelector(".copa");
      copa.style.webkitMaskImage = copa.style.maskImage = `url(${this.src})`;
    },
  });
}

async function compartilhar(b, apelido, botao) {
  const canonico = document.querySelector("link[rel=canonical]")?.href;
  const url = (canonico ?? location.origin + location.pathname) + "#" + apelido;
  const rotulo = botao.querySelector("span");
  try {
    // No celular abre o menu de compartilhar; no computador copia o link
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: `${b.nome} | ${TITULO}`, text: `${b.nome} tem ${pct(b.cobertura)} da área coberta por árvores.`, url });
      return;
    }
  } catch (erro) {
    if (erro.name === "AbortError") return; // a pessoa desistiu de compartilhar
  }
  try {
    await navigator.clipboard.writeText(url);
    rotulo.textContent = "Link copiado";
    setTimeout(() => { rotulo.textContent = "Compartilhar"; }, 2500);
  } catch {
    // Sem acesso à área de transferência: mostra o link para copiar à mão
    if (!ficha.querySelector(".link")) botao.parentElement.insertAdjacentHTML("afterend", `<p class="link">${url}</p>`);
  }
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
    <button type="button" class="fechar" aria-label="Fechar ${b.nome}"><svg class="icone" aria-hidden="true"><use href="#i-fechar"/></svg></button>
    <h2 tabindex="-1">${b.nome}</h2>
    <p class="regional">Regional ${b.regional}</p>
    <p class="numero">${pct(b.cobertura)}<small>da área coberta por árvores</small></p>
    ${regua(b, meta)}
    <p class="situacao">${STATUS[b.status].nome}: ${dif < 0 ? `faltam ${pontos(dif)} para a meta` : dif === 0 ? "na meta" : `${pontos(dif)} acima da meta`}</p>
    <p>${b.posicao}º lugar entre os ${total} bairros</p>
    <p class="tempo">${tempo}</p>
    <div class="acoes">
      <a class="acao" href="${FORMULARIO}"><svg class="icone" aria-hidden="true"><use href="#i-muda"/></svg>Sugerir plantio</a>
      <button type="button" class="compartilhar"><svg class="icone" aria-hidden="true"><use href="#i-elo"/></svg><span aria-live="polite">Compartilhar</span></button>
    </div>`;
}

// Fica no fim do arquivo: o link de um bairro já usa tudo o que está declarado acima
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
