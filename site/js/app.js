// Página do mapa: chão colorido pelo status, copa real das árvores por cima.
import { criarBusca } from "./busca.js";
import { criarZoom } from "./zoom.js";
import { STATUS, mudanca, pct, regua, textoComparacao, textoEscolha, textoFicha, textoMudanca } from "./ficha.js";
import { criarFormulario } from "./sugestao.js";
import { achado, dispor } from "./vistas.js";

const $ = (id) => document.getElementById(id);
/** Água Verde -> agua-verde, usado no link de cada bairro (#agua-verde) */
const apelido = (nome) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replaceAll(" ", "-");
const estreita = matchMedia("(max-width: 860px)");
const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const TITULO = "Curitiba Verde", TITULO_INICIAL = document.title;

const palco = $("palco"), ficha = $("ficha"), destaques = $("destaques"), legenda = $("legenda"), sugerir = $("plantio");

function iniciar({ largura, altura, meta, anos_vegetacao: anos, cobertura_cidade: cidadeToda, regionais, bairros }) {
  const contexto = { bairros, regionais, meta, anos, cidade: cidadeToda, total: bairros.length };
  const doMenor = bairros.map((_, i) => i).sort((a, b) => bairros[a].cobertura - bairros[b].cobertura);
  const ordem = [];
  doMenor.forEach((i, n) => { ordem[i] = n; });

  // --- Desenho ---
  legenda.innerHTML = Object.entries(STATUS).map(([id, s]) =>
    `<li style="--cor:var(--${id})"><i></i><b>${bairros.filter((b) => b.status === id).length} ${s.plural}</b> <span>${s.faixa}</span></li>`).join("")
    + `<li class="so-mapa" style="--cor:var(--copa)"><i></i><b>Árvores</b></li>`;

  const caixa = `viewBox="0 0 ${largura} ${altura}" aria-hidden="true"`;
  const contornos = (estilo) => bairros.map((b, i) => `<path data-i="${i}" style="--ordem:${ordem[i]};${estilo(b)}" d="${b.contorno}"/>`).join("");
  palco.innerHTML = `<div class="eixo-lugar"></div><div class="cidade" style="--proporcao:${largura}/${altura}">
    <svg class="chao" ${caixa}>${contornos((b) => `--cor:var(--${b.status})`)}</svg>
    <div class="copa"></div>
    <svg class="divisas" ${caixa}>${contornos(() => "")}</svg>
    <svg class="notas" ${caixa}>${notas(bairros[doMenor.at(-1)], bairros[doMenor[0]], largura)}</svg>
  </div>`;

  // Os cinco bairros com menos árvores servem de porta de entrada
  destaques.querySelector("ol").innerHTML = doMenor.slice(0, 5).map((i) =>
    `<li><button type="button" data-i="${i}"><span>${bairros[i].nome}</span>${regua(bairros[i], meta)}<strong>${pct(bairros[i].cobertura)}</strong></button></li>`).join("");
  destaques.insertAdjacentHTML("beforeend", `<p>O traço marca a meta de ${meta}%.</p>`);
  destaques.hidden = false;

  $("linhas").innerHTML = doMenor.map((i) => {
    const b = bairros[i];
    return `<tr><td>${b.posicao}º</td><td><a href="#${apelido(b.nome)}">${b.nome}</a></td><td>${b.regional}</td>
      <td style="--cor:var(--${b.status})"><i></i>${pct(b.cobertura)}</td><td>${textoMudanca(b)}</td></tr>`;
  }).join("");

  const cidade = palco.querySelector(".cidade"), divisas = palco.querySelector(".divisas");
  const formas = [...divisas.children], chao = [...palco.querySelector(".chao").children];
  const caixas = formas.map((f) => f.getBBox());
  const apelidos = bairros.map((b) => apelido(b.nome));
  const dica = Object.assign(document.createElement("div"), { id: "dica", hidden: true });
  dica.setAttribute("aria-hidden", "true"); // só repete, para o mouse, o que está na ficha e na tabela
  document.body.append(dica);

  let atual = -1;          // bairro escolhido
  let par = -1;            // segundo bairro, na comparação
  let esperandoPar = false; // a pessoa pediu para comparar e ainda não escolheu o segundo
  let sugerindo = false;   // o painel mostra o formulário de plantio
  let vista = "mapa";
  let pontos = null;       // posição dos bairros fora do mapa

  // --- Zoom (só no mapa) ---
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

  // --- Vistas: os mesmos contornos no mapa, no ranking, por regional e desde 2017 ---
  let medida = "";
  function posicionar(emOnda) {
    medida = palco.clientWidth + "x" + palco.clientHeight;
    const disposicao = dispor(vista, { ...contexto, W: palco.clientWidth, H: palco.clientHeight });
    pontos = disposicao?.pontos ?? null;
    cidade.classList.toggle("sem-onda", !emOnda);
    const escala = cidade.offsetWidth / largura;
    caixas.forEach((c, i) => {
      let transform = "translate(0px, 0px) scale(1)";
      if (pontos) {
        const p = pontos[i];
        // Tamanho parecido para todos: o que conta aqui é a posição, não a área
        const lado = Math.min(p.tam * 0.92 / Math.sqrt(c.width * c.height), p.tam * 1.25 / Math.max(c.width, c.height));
        const s = lado / escala;
        const x = (p.x - cidade.offsetLeft) / escala - (c.x + c.width / 2) * s;
        const y = (p.y - cidade.offsetTop) / escala - (c.y + c.height / 2) * s;
        transform = `translate(${x}px, ${y}px) scale(${s})`;
      }
      formas[i].style.transform = chao[i].style.transform = transform;
    });
    palco.querySelector(".eixo-lugar").innerHTML = disposicao ? `<div class="eixo${emOnda ? " surge" : ""}">${disposicao.eixo}</div>` : "";
  }

  function verComo(nova) {
    if (nova === vista) return;
    vista = nova;
    const noMapa = vista === "mapa";
    $("vistas").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vista === vista)));
    $("achado").textContent = achado(vista, contexto);
    legenda.querySelector(".so-mapa").hidden = !noMapa;
    palco.classList.toggle("fora-do-mapa", !noMapa);
    zoom.inteiro();
    zoom.ligar(noMapa);
    posicionar(true);
  }

  $("achado").textContent = achado(vista, contexto);
  $("vistas").hidden = false;
  // O desenho não é lido por leitor de tela; a tabela traz os mesmos números
  $("ir-tabela").hidden = false;
  $("ir-tabela").onclick = (e) => {
    e.preventDefault();
    $("lista").open = true;
    $("lista").scrollIntoView();
    $("lista").querySelector("summary").focus();
  };
  $("vistas").onclick = (e) => {
    const botao = e.target.closest("button");
    if (botao) verComo(botao.dataset.vista);
  };
  // Só reposiciona se o tamanho mudou mesmo: trocar de vista já posiciona, com a onda
  new ResizeObserver(() => {
    if (vista !== "mapa" && medida !== palco.clientWidth + "x" + palco.clientHeight) posicionar(false);
  }).observe(palco);

  // --- Bairro escolhido ---
  const itens = bairros.map((b) => ({ nome: b.nome, detalhe: pct(b.cobertura), cor: `var(--${b.status})` }));
  const busca = criarBusca({
    campo: $("busca"), lista: $("opcoes"), limpar: $("limpar"), aviso: $("busca-aviso"), itens,
    aoEscolher: (i) => escolher(i, { voar: true }),
  });

  const linkDe = (i, j = -1) => (i < 0 ? "" : "#" + apelidos[i] + (j < 0 ? "" : "-e-" + apelidos[j]));
  const linkSugerir = (i) => "#sugerir" + (i < 0 ? "" : "-" + apelidos[i]);

  const formulario = criarFormulario({ lugar: sugerir, itens, aoEscolher: (i) => escolher(i, { plantio: true, voar: true }) });

  /**
   * Mostra um bairro, dois lado a lado (`com`) ou nenhum (-1). `voar` aproxima o mapa até eles.
   * Com `plantio`, o bairro vai para o formulário de sugestão em vez da ficha.
   */
  function escolher(i, { com = -1, plantio = false, voar = false, guardar = true } = {}) {
    const abrindo = plantio && !sugerindo;
    const mudou = i !== atual || com !== par || plantio !== sugerindo;
    const b = bairros[i], outro = bairros[com];
    atual = b ? i : -1;
    par = b && outro ? com : -1;
    esperandoPar = false;
    sugerindo = plantio;

    if (sugerindo) verComo("mapa");
    $("painel").hidden = $("vistas").hidden = sugerindo;
    sugerir.hidden = !sugerindo;
    $("achado").textContent = sugerindo ? "Toque no mapa para escolher o bairro do plantio." : achado(vista, contexto);
    document.querySelectorAll("nav a").forEach((a) => {
      if (a.hash === (sugerindo ? "#sugerir" : "#mapa")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });

    formas.forEach((f, n) => f.classList.toggle("atual", n === atual || n === par));
    divisas.classList.toggle("focado", !!b);
    document.body.classList.toggle("com-ficha", !!b && !sugerindo);
    ficha.hidden = !b || sugerindo;
    destaques.hidden = !!b || sugerindo;
    busca.mostrar(atual);
    document.title = sugerindo ? `Sugerir plantio${b ? " em " + b.nome : ""} | ${TITULO}` : !b ? TITULO_INICIAL : outro ? `${b.nome} e ${outro.nome} | ${TITULO}` : `${b.nome}: ${pct(b.cobertura)} de árvores | ${TITULO}`;
    if (guardar && mudou) {
      // Trocar o bairro dentro do formulário não enche o botão voltar
      const link = sugerindo ? linkSugerir(atual) : linkDe(atual, par) || location.pathname + location.search;
      history[sugerindo && !abrindo ? "replaceState" : "pushState"](null, "", link);
    }
    if (sugerindo) {
      $("voltar").href = linkDe(atual) || "#mapa";
      $("voltar").querySelector("span").textContent = b ? `Voltar para ${b.nome}` : "Voltar ao mapa";
      formulario.mostrar(atual, abrindo);
    }
    if (!b) return zoom.inteiro();

    // Desenha a divisa dos escolhidos por cima das vizinhas
    divisas.append(...[atual, par].filter((n) => n >= 0).map((n) => formas[n]));
    if (voar && vista === "mapa") zoom.enquadrar(unir([atual, par].filter((n) => n >= 0).map(caixaNaTela)));
    if (sugerindo) {
      if (mudou) $("anuncio").textContent = `Bairro do plantio: ${b.nome}`;
      return;
    }

    ficha.innerHTML = outro ? textoComparacao(b, outro, contexto) : textoFicha(b, { ...contexto, linkSugerir: linkSugerir(atual) });
    // Uma frase para o leitor de tela, em vez de ler a ficha inteira com os botões
    const situacao = ficha.querySelector(".situacao").textContent;
    if (mudou) $("anuncio").textContent = outro ? situacao : `${b.nome}: ${pct(b.cobertura)} da área coberta por árvores. ${situacao}`;
    ficha.querySelector(".fechar").onclick = () => (outro ? escolher(i) : escolher(-1));
    ficha.querySelector(".compartilhar").onclick = () => compartilhar(b, outro, linkDe(atual, par));
    if (outro) ficha.querySelector(".encerrar").onclick = () => { escolher(i); focarFicha(); };
    else ficha.querySelector(".comparar").onclick = pedirPar;

    if (estreita.matches) mostrarAcimaDaGaveta(unir([atual, par].filter((n) => n >= 0).map(caixaNaTela)));
  }

  const focarFicha = () => ficha.querySelector("h2").focus({ preventScroll: true });

  /** Troca os botões da ficha por um campo para escolher o segundo bairro. */
  function pedirPar() {
    esperandoPar = true;
    const lugar = ficha.querySelector(".acoes");
    lugar.className = "escolha";
    lugar.innerHTML = textoEscolha(bairros[atual]);
    ficha.querySelector(".cancelar").onclick = () => { escolher(atual); ficha.querySelector(".comparar").focus(); };
    criarBusca({
      campo: $("busca-par"), lista: $("opcoes-par"), limpar: $("limpar-par"), aviso: $("aviso-par"), itens, exceto: atual,
      aoEscolher: (j) => {
        if (j < 0) return;
        escolher(atual, { com: j, voar: true });
        focarFicha();
      },
    });
    $("busca-par").focus({ preventScroll: true });
  }

  /** Clique ou toque num bairro: preenche o formulário, completa a comparação ou troca o escolhido. */
  function tocar(i) {
    if (sugerindo) {
      escolher(i, { plantio: true });
      // No celular o campo fica acima do mapa: sobe para mostrar que o bairro entrou
      if (estreita.matches) $("bairro-plantio").scrollIntoView({ block: "center", behavior: calmo.matches ? "auto" : "smooth" });
      return;
    }
    if ((esperandoPar || par >= 0) && i !== atual) escolher(atual, { com: i });
    else if (!esperandoPar && par < 0) escolher(i);
  }

  /** Onde o bairro está, em pixels do mapa sem zoom. */
  function caixaNaTela(i) {
    if (pontos) {
      const { x, y, tam } = pontos[i];
      return { x: x - cidade.offsetLeft - tam / 2, y: y - cidade.offsetTop - tam / 2, width: tam, height: tam };
    }
    const c = caixas[i], e = cidade.offsetWidth / largura;
    return { x: c.x * e, y: c.y * e, width: c.width * e, height: c.height * e };
  }
  function unir(lista) {
    const x = Math.min(...lista.map((c) => c.x)), y = Math.min(...lista.map((c) => c.y));
    return {
      x, y,
      width: Math.max(...lista.map((c) => c.x + c.width)) - x,
      height: Math.max(...lista.map((c) => c.y + c.height)) - y,
    };
  }

  // A altura da gaveta varia com o texto; o CSS usa a medida para deixar espaço para ela
  new ResizeObserver(() => document.body.style.setProperty("--gaveta", ficha.offsetHeight + "px")).observe(ficha);

  // No celular a ficha é uma gaveta: rola a página se ela cobrir o bairro escolhido.
  // Usa a posição final do mapa, porque ele ainda pode estar em movimento.
  function mostrarAcimaDaGaveta(area) {
    const { y, k } = zoom.estado();
    const topo = palco.getBoundingClientRect().top + cidade.offsetTop + y + area.y * k;
    const base = topo + area.height * k, livre = innerHeight - ficha.offsetHeight;
    if (topo >= 8 && base <= livre - 8) return;
    scrollBy({ top: (topo + base - livre) / 2, behavior: calmo.matches ? "auto" : "smooth" });
  }

  // --- Links: bairro (#batel), comparação (#batel-e-fanny) e plantio (#sugerir, #sugerir-batel) ---
  function abrirDoLink(evento) {
    let pedido = "";
    try { pedido = apelido(decodeURIComponent(location.hash.slice(1))); } catch { /* link malformado */ }
    const plantio = /^sugerir(-|$)/.test(pedido), trocouPainel = plantio !== sugerindo;
    if (plantio) pedido = pedido.slice(8);
    if (pedido === "mapa") pedido = "";
    let i = apelidos.indexOf(pedido), j = -1;
    if (i < 0 && pedido.includes("-e-")) [i, j] = pedido.split("-e-").map((p) => apelidos.indexOf(p));
    if (j === i) j = -1;
    if (plantio) j = -1;
    if (evento && trocouPainel) scrollTo(0, 0);
    if (i !== atual || j !== par || trocouPainel) escolher(i, { com: j, plantio, voar: true, guardar: false });
    if (evento && trocouPainel) {
      if (plantio) formulario.focar();
      else if (i >= 0) focarFicha();
    }
    if (pedido && i < 0 && !plantio) $("busca-aviso").textContent = "O bairro deste link não existe. Procure pelo nome.";
    // Links da tabela, lá embaixo, trazem a pessoa de volta ao mapa
    if (i >= 0 && !plantio && !estreita.matches && palco.getBoundingClientRect().bottom < innerHeight / 2) {
      scrollTo({ top: 0, behavior: calmo.matches ? "auto" : "smooth" });
    }
  }
  addEventListener("popstate", abrirDoLink);
  addEventListener("hashchange", abrirDoLink);
  abrirDoLink();

  // Esc desfaz um passo por vez: a escolha do par, a comparação, o bairro
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || atual < 0 || sugerindo) return;
    if (esperandoPar || par >= 0) {
      escolher(atual);
      focarFicha();
    } else {
      escolher(-1);
      $("busca").focus({ preventScroll: true });
    }
  });

  destaques.onclick = (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;
    escolher(+botao.dataset.i, { voar: true });
    focarFicha(); // o botão some; o foco segue para a ficha
  };

  /** Bairro sob o ponteiro. Fora do mapa as formas são pequenas, então vale a mais próxima. */
  function bairroEm(e) {
    if (e.target.dataset.i !== undefined) return +e.target.dataset.i;
    if (!pontos) return -1;
    const r = palco.getBoundingClientRect();
    const perto = pontos.map((p) => [Math.hypot(p.x - e.clientX + r.left, p.y - e.clientY + r.top), p.i]).sort((a, b) => a[0] - b[0])[0];
    return perto[0] < 26 ? perto[1] : -1;
  }
  palco.addEventListener("click", (e) => {
    const i = bairroEm(e);
    if (i >= 0) tocar(i);
  });
  palco.onpointermove = (e) => {
    const b = bairros[bairroEm(e)];
    dica.hidden = !b || e.pointerType !== "mouse" || palco.classList.contains("arrastando");
    if (dica.hidden) return;
    const v = mudanca(b);
    dica.innerHTML = `<b>${b.nome}</b>` + (vista !== "desde" ? `${pct(b.cobertura)} de árvores`
      : v === null ? "sem medição" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-BR")} p.p. de vegetação`);
    const x = Math.min(e.clientX + 14, innerWidth - dica.offsetWidth - 8);
    dica.style.transform = `translate(${x}px, ${e.clientY + 18}px)`;
  };
  palco.onpointerleave = () => { dica.hidden = true; };
}

/** Troca a copa pela versão com todos os pixels do satélite, só quando alguém aproxima o mapa. */
let detalhe;
function carregarDetalhe() {
  detalhe ??= Object.assign(new Image(), {
    src: "img/copa-detalhe.webp",
    onload() {
      const copa = palco.querySelector(".copa");
      copa.style.webkitMaskImage = copa.style.maskImage = `url(${this.src})`;
    },
  });
}

async function compartilhar(b, outro, link) {
  const canonico = document.querySelector("link[rel=canonical]")?.href;
  const url = (canonico ?? location.origin + location.pathname) + link;
  const recado = ficha.querySelector(".link");
  try {
    // No celular abre o menu de compartilhar; no computador copia o link
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      const text = outro
        ? `${b.nome} tem ${pct(b.cobertura)} da área coberta por árvores; ${outro.nome}, ${pct(outro.cobertura)}.`
        : `${b.nome} tem ${pct(b.cobertura)} da área coberta por árvores.`;
      await navigator.share({ title: document.title, text, url });
      return;
    }
  } catch (erro) {
    if (erro.name === "AbortError") return; // a pessoa desistiu de compartilhar
  }
  try {
    await navigator.clipboard.writeText(url);
    recado.textContent = "Link copiado";
    setTimeout(() => { recado.textContent = ""; }, 2500);
  } catch {
    recado.textContent = url; // sem acesso à área de transferência: mostra o link para copiar à mão
  }
}

/** Anota no próprio mapa o bairro com mais e o com menos árvores. */
function notas(mais, menos, largura) {
  const nota = (b, texto, lado) => {
    const [x, y] = b.centro;
    const fim = lado < 0 ? 40 : largura + 20;
    const ancora = lado < 0 ? "end" : "start";
    return `<circle cx="${x}" cy="${y}" r="9"/>${["halo", ""].map((c) => `<line class="${c}" x1="${x + lado * 8}" y1="${y}" x2="${fim}" y2="${y}"/>`).join("")}
      <text x="${fim + lado * 12}" y="${y - 2}" font-size="36" text-anchor="${ancora}"><tspan>${b.nome}, ${pct(b.cobertura)}</tspan><tspan x="${fim + lado * 12}" dy="36" font-size="33">${texto}</tspan></text>`;
  };
  return nota(mais, "o mais arborizado", -1) + nota(menos, "o menos arborizado", 1);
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
