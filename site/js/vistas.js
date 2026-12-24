// As quatro formas de ver os mesmos 75 contornos. O mapa é a posição original;
// nas outras, cada bairro vai para um ponto do palco. Tudo em pixels do palco.
import { mudanca, pct } from "./ficha.js";

/** Espalha os pontos na vertical, sem mexer no x, até ninguém encostar em ninguém. */
function enxame(pontos, raio) {
  const postos = [];
  for (const p of [...pontos].sort((a, b) => a.x - b.x)) {
    const perto = postos.filter((q) => p.x - q.x < 2 * raio);
    const livre = (y) => perto.every((q) => Math.hypot(p.x - q.x, y - q.y) >= 2 * raio - 0.01);
    // Encostar em cima ou embaixo de cada vizinho; vale a posição mais perto do meio
    p.y = [0, ...perto.flatMap((q) => {
      const dy = Math.sqrt(4 * raio * raio - (p.x - q.x) ** 2);
      return [q.y - dy, q.y + dy];
    })].sort((a, b) => Math.abs(a) - Math.abs(b)).find(livre);
    postos.push(p);
  }
}

/** Enxame centralizado entre `topo` e `base`, com as maiores formas que couberem. */
function enxameNoEspaco(xs, tamMaximo, topo, base) {
  for (let tam = tamMaximo; ; tam--) {
    const pontos = xs.map(({ i, x }) => ({ i, x, tam }));
    enxame(pontos, tam * 0.56);
    const ys = pontos.map((p) => p.y), min = Math.min(...ys), max = Math.max(...ys);
    if (max - min + tam * 1.25 > base - topo && tam > 10) continue;
    pontos.forEach((p) => { p.y += (topo + base - min - max) / 2; });
    return pontos;
  }
}

const traco = (x, texto, classe = "") => `<div class="traco ${classe}" style="left:${x}px"><span>${texto}</span></div>`;
const escalaX = (W, min, max, margem) => (v) => margem + (v - min) / (max - min) * (W - 2 * margem);
const tracosDeCobertura = (px, meta) =>
  [0, 15, 45, 60].map((v) => traco(px(v), v + "%")).join("") + traco(px(meta), `meta ${meta}%`, "forte");

function ranking({ bairros, meta, W, H, estreito }) {
  const px = escalaX(W, 0, 73, estreito ? 22 : 48);
  const pontos = enxameNoEspaco(bairros.map((b, i) => ({ i, x: px(b.cobertura) })), estreito ? 25 : 36, 28, H);
  return { pontos, eixo: tracosDeCobertura(px, meta) };
}

function porRegional({ bairros, regionais, meta, W, H, estreito }) {
  const px = escalaX(W, 0, 73, estreito ? 22 : 48), topo = 30, rotulo = 18, folga = 4;
  // Regional com muitos bairros parecidos precisa de uma faixa mais alta. Usa as
  // maiores formas que ainda cabem no palco sem se encostar.
  let faixas;
  for (let tam = estreito ? 24 : 30; tam >= 10; tam--) {
    faixas = regionais.map((r) => {
      const pontos = bairros.flatMap((b, i) => (b.regional === r.nome ? [{ i, x: px(b.cobertura), tam }] : []));
      enxame(pontos, tam * 0.46); // as formas são mais magras que um círculo
      const ys = pontos.map((p) => p.y), min = Math.min(...ys) - tam / 2;
      return { r, pontos, min, alto: Math.max(...ys) + tam / 2 - min + rotulo + folga };
    });
    if (faixas.reduce((s, f) => s + f.alto, 0) <= H - topo) break;
  }
  const sobra = Math.max(0, H - topo - faixas.reduce((s, f) => s + f.alto, 0)) / faixas.length;
  let y = topo, eixo = tracosDeCobertura(px, meta);
  for (const { r, pontos, min, alto } of faixas) {
    pontos.forEach((p) => { p.y += y + rotulo + sobra / 2 - min; });
    eixo += `<div class="faixa" style="top:${y}px"><span><b>${r.nome}</b> ${pct(r.cobertura)}</span></div>
      <i class="media" style="left:${px(r.cobertura)}px;top:${y + rotulo}px;height:${alto + sobra - rotulo - 2}px"></i>`;
    y += alto + sobra;
  }
  return { pontos: faixas.flatMap((f) => f.pontos), eixo };
}

function desde({ bairros, W, H, estreito }) {
  const tam = estreito ? 25 : 34, margem = estreito ? 24 : 48;
  const valores = bairros.map(mudanca), medidos = valores.filter((v) => v !== null);
  const px = escalaX(W, Math.floor(Math.min(...medidos)), Math.max(1, Math.ceil(Math.max(...medidos))), margem);
  const semDado = bairros.map((_, i) => i).filter((i) => valores[i] === null);
  // Os bairros sem medição ficam à parte, no pé do palco
  const porLinha = Math.max(1, Math.floor((W - 2 * margem) / (tam * 1.15)));
  const altoPe = Math.ceil(semDado.length / porLinha) * tam * 1.2 + 52;
  const pontos = enxameNoEspaco(valores.flatMap((v, i) => (v === null ? [] : [{ i, x: px(v) }])), tam, 28, H - altoPe);
  semDado.forEach((i, n) => pontos.push({
    i, tam: tam * 0.9, x: margem + (n % porLinha + 0.5) * tam * 1.15,
    y: H - altoPe + 52 + (Math.floor(n / porLinha) + 0.5) * tam * 1.2,
  }));
  const passos = estreito ? [-4, -2] : [-4, -3, -2, -1];
  return {
    pontos,
    eixo: `<div class="tracos" style="height:${H - altoPe}px">${passos.map((v) => traco(px(v), `−${-v} ${v === -1 ? "ponto" : "pontos"}`)).join("")}${traco(px(0), "sem mudança", "forte")}</div>
      <p class="pe" style="top:${H - altoPe + 6}px;left:${margem}px;right:${margem}px">${semDado.length} bairros sem medição: para o MapBiomas, são quase só área urbanizada</p>`,
  };
}

/** Posição de cada bairro e desenho do eixo de uma vista; null para o mapa. */
export function dispor(vista, opcoes) {
  const montar = { ranking, regionais: porRegional, desde }[vista];
  if (!montar) return null;
  const { pontos, eixo } = montar({ ...opcoes, estreito: opcoes.W < 560 });
  return { eixo, pontos: pontos.sort((a, b) => a.i - b.i) };
}

/** Uma frase com o que cada vista mostra, calculada dos dados. */
export function achado(vista, { bairros, regionais, meta, cidade, anos }) {
  if (vista === "ranking") {
    const abaixo = bairros.filter((b) => b.cobertura < meta).length;
    return `Cada forma é um bairro: quanto mais à direita, mais árvores. ${abaixo} ficam antes da meta, embora a cidade inteira chegue a ${pct(cidade)}.`;
  }
  if (vista === "regionais") {
    const abaixo = regionais.filter((r) => r.cobertura < meta).length;
    const [pior, melhor] = [regionais[0], regionais.at(-1)];
    return `${abaixo} das ${regionais.length} regionais não chegam à meta. A ${melhor.nome} tem ${pct(melhor.cobertura)}; a ${pior.nome}, ${pct(pior.cobertura)}. O traço curto é o total de cada uma.`;
  }
  if (vista === "desde") {
    const medidos = bairros.map(mudanca).filter((v) => v !== null);
    const perdeu = medidos.filter((v) => v <= -0.5).length, ganhou = medidos.filter((v) => v >= 0.5).length;
    return `De ${anos[0]} a ${anos.at(-1)}, ${perdeu} dos ${medidos.length} bairros medidos perderam meio ponto ou mais de vegetação. ${ganhou ? `${ganhou} ganharam` : "Nenhum ganhou"} isso.`;
  }
  return "O verde-escuro são as árvores, como o satélite as vê. Toque em um bairro para ver os dados.";
}
