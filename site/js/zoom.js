// Aproximar e arrastar o mapa: botões, dois dedos, Ctrl + rolagem e arraste.

const MAXIMO = 5;
const entre = (v, min, max) => Math.min(Math.max(v, min), max);

/** `palco` é a janela; `mapa` é o desenho que se move dentro dela. */
export function criarZoom(palco, mapa, aoMudar) {
  let x = 0, y = 0, k = 1;
  const dedos = new Map();
  let inicio = null;      // posição do mapa e dos dedos no começo do gesto
  let arrastou = false;
  let ligado = true;

  function aplicar(novoX, novoY, novoK, animar = false) {
    k = entre(novoK, 1, MAXIMO);
    const W = palco.clientWidth, H = palco.clientHeight;
    const w = mapa.offsetWidth * k, h = mapa.offsetHeight * k;
    // Folga de até um terço, para dar para centralizar os bairros da borda; perto
    // da escala 1 ela some, para o mapa não descolar do lugar
    const limitar = (v, base, tamanho, janela) => {
      const folga = janela / 3 * Math.min(1, k - 1);
      return entre(v, Math.min(janela - tamanho - folga, folga) - base, Math.max(janela - tamanho - folga, folga) - base);
    };
    x = k === 1 ? 0 : limitar(novoX, mapa.offsetLeft, w, W);
    y = k === 1 ? 0 : limitar(novoY, mapa.offsetTop, h, H);
    mapa.classList.toggle("voando", animar);
    mapa.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    mapa.style.setProperty("--zoom", k);
    palco.classList.toggle("ampliado", k > 1);
    aoMudar(k);
  }

  /** Muda a escala mantendo parado o ponto (px, py) da janela. */
  function escalar(novoK, px, py, animar) {
    novoK = entre(novoK, 1, MAXIMO);
    const mx = px - mapa.offsetLeft, my = py - mapa.offsetTop;
    aplicar(mx - (mx - x) * novoK / k, my - (my - y) * novoK / k, novoK, animar);
  }

  /** Centraliza um retângulo do desenho (em pixels do mapa sem zoom). */
  function enquadrar(r, animar = true) {
    const W = palco.clientWidth, H = palco.clientHeight;
    const novoK = entre(Math.min(W * 0.45 / r.width, H * 0.4 / r.height), 1, 3.5);
    aplicar(W / 2 - mapa.offsetLeft - (r.x + r.width / 2) * novoK,
            H / 2 - mapa.offsetTop - (r.y + r.height / 2) * novoK, novoK, animar);
  }

  const noPalco = (e) => {
    const r = palco.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const gesto = () => {
    const [a, b] = [...dedos.values()];
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 };
  };
  const comecar = () => { inicio = dedos.size ? { ...gesto(), mx: x, my: y, k } : null; };

  mapa.addEventListener("pointerdown", (e) => {
    if (e.button || !ligado) return;
    if (!dedos.size) arrastou = false;
    dedos.set(e.pointerId, noPalco(e));
    comecar();
  });
  addEventListener("pointermove", (e) => {
    if (!dedos.has(e.pointerId)) return;
    dedos.set(e.pointerId, noPalco(e));
    const g = gesto();
    // Tremida do dedo ao tocar não conta como arraste
    if (!arrastou && dedos.size === 1 && Math.hypot(g.x - inicio.x, g.y - inicio.y) < 6) return;
    if (dedos.size === 1 && k === 1) return;
    arrastou = true;
    palco.classList.add("arrastando");
    const novoK = inicio.d ? entre(inicio.k * g.d / inicio.d, 1, MAXIMO) : inicio.k;
    const ox = mapa.offsetLeft, oy = mapa.offsetTop, razao = novoK / inicio.k;
    aplicar(g.x - ox - (inicio.x - ox - inicio.mx) * razao, g.y - oy - (inicio.y - oy - inicio.my) * razao, novoK);
  });
  const soltar = (e) => {
    if (!dedos.delete(e.pointerId)) return;
    if (!dedos.size) palco.classList.remove("arrastando");
    comecar();
  };
  addEventListener("pointerup", soltar);
  addEventListener("pointercancel", soltar);
  // Terminar um arraste em cima de um bairro não o escolhe
  mapa.addEventListener("click", (e) => { if (arrastou) { arrastou = false; e.stopPropagation(); } }, true);

  // Só com Ctrl (ou pinça no touchpad): a rolagem comum continua rolando a página
  palco.addEventListener("wheel", (e) => {
    if (!ligado || (!e.ctrlKey && !e.metaKey)) return;
    e.preventDefault();
    const p = noPalco(e);
    escalar(k * Math.exp(-entre(e.deltaY, -50, 50) / 100), p.x, p.y);
  }, { passive: false });

  addEventListener("resize", () => aplicar(x, y, k));

  return {
    passo: (fator) => escalar(k * fator, palco.clientWidth / 2, palco.clientHeight / 2, true),
    inteiro: () => aplicar(0, 0, 1, true),
    enquadrar,
    ligar: (sim) => { ligado = sim; },
    estado: () => ({ x, y, k }),
  };
}
