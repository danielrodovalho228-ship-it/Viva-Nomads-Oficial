// Referência de 390 da página nova do anúncio, a partir do mockup pagina-anuncio-ube003-completa-celular-17-12.html
// (ramo mockups, commit 61b432542). Decisão do coordenador de 18/12, opção (A), com as quatro cercas:
//   1. é um script: faz só as quatro OPERACOES, e quem o voltar a correr obtém a mesma referência;
//   2. prova que só mexeu na moldura: lista o que alterou e falha se um texto, uma imagem, uma medida interna ou a ordem
//      do conteúdo mudar (verificarSoMoldura);
//   3. o alargamento de 356 para 390 reflui o texto; as medidas fixas não mudam, e o que tiver largura fixa fica como
//      está e é registado (ficaramFixas);
//   4. (corrigida pelo coordenador às dúvidas, 18/12) a referência de 1280 passa pelo mesmo script, só com duas coisas:
//      tirar as anotações «melhoria» e a letra como condição da captura; não alarga nem junta (gerarReferenciaComputador).
// A letra (resposta à dúvida 2): a troca para a Inter da casa é condição da captura, como na tela 6. Troca-se SÓ a
// família (CSS_DA_LETRA); o tamanho, a altura da linha, o peso e o espaçamento das letras ficam, e o script falha se
// outra propriedade do texto mudar (linhaDaLetraValida e a comparação das medidas, que não inclui a família).
// Os ecrãs juntados são os dois da página ("A página, parte 1" e "parte 2"). Os outros telefones do mockup são estados
// e variantes (o que abre, os cenários do perto, o pedido, o mapa, a pergunta, a isca deslogada, o logado) e não entram.
// Uso: a t9613 (tests/e2e/specs/t9613-anuncio-novo-referencias.spec.ts) chama gerarReferenciaCelular e
// gerarReferenciaComputador.

export const LARGURA_DO_ECRA = 390;
const MOLDURA_DO_TELEFONE = 11; // o padding do .phone do mockup, de cada lado

export const TELAS_DA_PAGINA = ["A página, parte 1", "A página, parte 2"];

export const OPERACOES = [
  "alargar o ecrã para 390 px",
  "juntar os ecrãs da página numa só coluna",
  "deixar o cabeçalho e a barra de baixo uma vez cada",
  "tirar as etiquetas e os contornos «melhoria»",
];

/** O único CSS que o script acrescenta: a largura do telefone da referência, e esconder as etiquetas e os contornos. */
export const CSS_PERMITIDO = [
  `.phone[data-referencia]{width:${LARGURA_DO_ECRA + 2 * MOLDURA_DO_TELEFONE}px !important}`,
  ".tag{display:none !important}",
  ".mark{outline:none !important}",
];

export const OPERACOES_COMPUTADOR = ["tirar as etiquetas e os contornos «melhoria»"];
export const CSS_PERMITIDO_COMPUTADOR = [".tag{display:none !important}", ".mark{outline:none !important}"];

const PESOS = [400, 500, 600, 700, 800];
const LINHA_DA_FAMILIA = "body,body *{font-family:InterRef !important}";

/** A letra como condição da captura: a Inter da casa (src/app/fonts), peso a peso, e só a família no texto. */
export function CSS_DA_LETRA(pastaFontes) {
  return [
    ...PESOS.map((w) => `@font-face{font-family:InterRef;font-weight:${w};src:url("file://${pastaFontes}/inter-latin-${w}-normal.woff2") format("woff2")}`),
    LINHA_DA_FAMILIA,
  ];
}

/** Uma linha do CSS da letra só é válida se declarar a família e nada mais (cerca da dúvida 2). */
export function linhaDaLetraValida(linha) {
  if (linha === LINHA_DA_FAMILIA) return true;
  return /^@font-face\{font-family:InterRef;font-weight:(400|500|600|700|800);src:url\("file:\/\/[^"]+\/inter-latin-\1-normal\.woff2"\) format\("woff2"\)\}$/.test(linha);
}

/** O que a impressão mede em cada elemento do conteúdo; tudo o que é do texto, menos a família (a condição da captura). */
export const MEDIDAS = [
  // Tudo o que é do texto, menos a família (a condição da captura): se mudar, falha.
  "font-size", "font-weight", "line-height", "letter-spacing", "font-style", "font-stretch", "font-variant",
  "word-spacing", "text-transform", "text-decoration-line", "white-space",
  "padding-top", "padding-right", "padding-bottom", "padding-left",
  "margin-top", "margin-right", "margin-bottom", "margin-left",
  "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
  "border-top-width", "border-right-width", "border-bottom-width", "border-left-width",
  "row-gap", "column-gap", "color", "background-color", "text-align", "display", "flex-direction", "position",
];

/**
 * A impressão do conteúdo dos ecrãs, pela ordem: cada elemento com o texto próprio, o estilo em linha, a imagem (o SVG
 * inteiro ou o src) e as medidas internas calculadas. A moldura (.island, .status, .hd, .bb) e as etiquetas (.tag) ficam
 * de fora do conteúdo; a moldura é conferida à parte. Corre no navegador.
 * @param {{ legendas?: string[] | null, seletor?: string, medidas: string[] }} arg legendas: os ecrãs pela legenda;
 *   seletor: uma raiz (o .page do computador); nenhum dos dois = o ecrã da referência (data-referencia); medidas: a
 *   lista MEDIDAS, passada pelo chamador (a função corre no navegador e não vê o módulo).
 */
export function impressaoNoNavegador({ legendas = null, seletor = null, medidas: lista }) {
  // Defeito X9 da Pista 3: sem a lista, ou sem as medidas da letra, a impressão não corre (nada deixa de ser medido calado).
  const faltaDaLetra = ["font-size", "line-height", "font-weight", "letter-spacing"].filter((m) => !(lista ?? []).includes(m));
  if (faltaDaLetra.length) throw new Error(`a impressão precisa das medidas da letra; faltam: ${faltaDaLetra.join(", ")}`);
  // A moldura do telefone só existe no celular; a 1280 (seletor) o cabeçalho é conteúdo da página e é comparado.
  const MOLDURA = seletor ? [] : [".island", ".status", ".hd", ".bb"];

  const ecrans = seletor
    ? [document.querySelector(seletor)]
    : legendas
    ? legendas.map((l) => {
        const col = [...document.querySelectorAll(".col")].find((c) => c.querySelector(":scope > .cap")?.textContent?.startsWith(l));
        if (!col) throw new Error(`não achei o ecrã «${l}» no mockup`);
        return col.querySelector(".scr");
      })
    : [document.querySelector(".phone[data-referencia] > .scr")];
  // As alturas (e larguras) declaradas no CSS ou em linha: são medidas fixas e não podem mudar.
  const comAltura = new Set();
  const comLargura = new Set();
  for (const folha of document.styleSheets)
    for (const regra of folha.cssRules) {
      if (!(regra instanceof CSSStyleRule)) continue;
      for (const s of ecrans) {
        if (regra.style.height || regra.style.minHeight) s.querySelectorAll(regra.selectorText).forEach((el) => comAltura.add(el));
        if (regra.style.width) s.querySelectorAll(regra.selectorText).forEach((el) => comLargura.add(el));
      }
    }
  const conteudo = [];
  const fixas = [];
  const visitar = (el) => {
    if (MOLDURA.some((m) => el.matches(m)) || el.matches(".tag")) return;
    // O valor computado (CSS Typed OM), não o usado: «auto» fica «auto» e uma percentagem fica percentagem. Assim o
    // refluxo da largura (cerca 3) não conta como medida mudada, e uma medida fixa mexida conta.
    const cm = el.computedStyleMap();
    const medidas = {};
    for (const m of lista) medidas[m] = String(cm.get(m) ?? "");
    if (comAltura.has(el) || el.style.height || el.style.minHeight) medidas.height = `${el.getBoundingClientRect().height}px`;
    const fixa = comLargura.has(el) || /(^|;)\s*width\s*:/.test(el.getAttribute("style") ?? "");
    if (fixa) medidas.width = `${el.getBoundingClientRect().width}px`;
    const svg = el.tagName.toLowerCase() === "svg";
    conteudo.push({
      tag: el.tagName.toLowerCase(),
      classe: el.getAttribute("class") ?? "",
      texto: [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim(),
      estilo: el.getAttribute("style") ?? "",
      imagem: svg ? el.outerHTML : el.tagName.toLowerCase() === "img" ? el.getAttribute("src") ?? "" : "",
      medidas,
    });
    if (fixa) fixas.push(`${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").replace(/\s+/g, ".")} ${Math.round(el.getBoundingClientRect().width)} px`);
    if (!svg) for (const f of el.children) visitar(f);
  };
  for (const s of ecrans) for (const f of s.children) visitar(f);
  const moldura = (sel) => ecrans.flatMap((s) => [...s.querySelectorAll(`:scope > ${sel}`)].map((x) => x.outerHTML));
  return {
    conteudo,
    fixas,
    larguraDaRaiz: ecrans[0].getBoundingClientRect().width,
    moldura: seletor ? null : { status: moldura(".status"), hd: moldura(".hd"), bb: moldura(".bb") },
    folhas: [...document.querySelectorAll("style:not([data-referencia])")].map((s) => s.textContent),
    estilosAcrescentados: [...document.querySelectorAll("style[data-referencia]")].flatMap((s) => s.textContent.split("\n").filter(Boolean)),
  };
}

/**
 * As quatro operações. Corre no navegador. Devolve a lista do que alterou (cerca 2).
 * @param {{ legendas: string[], css: string[] }} arg
 */
export function transformarNoNavegador({ legendas, css }) {
  const alterados = [];
  const ecrans = legendas.map((l) => {
    const col = [...document.querySelectorAll(".col")].find((c) => c.querySelector(":scope > .cap")?.textContent?.startsWith(l));
    return { legenda: l, scr: col.querySelector(".scr"), phone: col.querySelector(".phone") };
  });
  const [primeiro, ...resto] = ecrans;
  // 1. alargar o ecrã para 390 px (a largura vem do CSS acrescentado, só no telefone marcado).
  primeiro.phone.setAttribute("data-referencia", "");
  alterados.push(`«${primeiro.legenda}»: o telefone marcado (data-referencia) e o ecrã alargado de 356 para 390 px`);
  // 2 e 3. juntar os ecrãs numa só coluna; o cabeçalho (estado + .hd) fica o do primeiro, a barra de baixo a do último.
  for (const { legenda, scr } of resto) {
    const levados = [...scr.children].filter((f) => !f.matches(".island, .status, .hd"));
    for (const f of levados) primeiro.scr.appendChild(f);
    alterados.push(`«${legenda}»: ${levados.length} elementos levados para o fim do ecrã «${primeiro.legenda}»; a barra de estado e o cabeçalho deste ecrã ficaram de fora`);
  }
  const barras = [...primeiro.scr.querySelectorAll(":scope > .bb")];
  for (const b of barras.slice(0, -1)) b.remove();
  if (barras.length > 1) alterados.push(`${barras.length - 1} barra(s) de baixo repetida(s) tirada(s); ficou a do último ecrã`);
  // 4. tirar as etiquetas e os contornos «melhoria» (escondidos pelo CSS acrescentado, sem mexer no HTML do conteúdo).
  const estilo = document.createElement("style");
  estilo.setAttribute("data-referencia", "");
  estilo.textContent = css.join("\n");
  document.head.appendChild(estilo);
  alterados.push(`CSS acrescentado: ${css.join(" ")}`);
  alterados.push(`${primeiro.scr.querySelectorAll(".tag").length} etiqueta(s) «melhoria» escondida(s); ${primeiro.scr.querySelectorAll(".mark").length} contorno(s) tirado(s)`);
  return alterados;
}

/**
 * Cerca 2: compara a impressão de antes (os ecrãs da página, pela ordem) com a de depois (o ecrã juntado).
 * Pura. Devolve { ok, problemas }.
 */
export function verificarSoMoldura(antes, depois, cssPermitido = CSS_PERMITIDO) {
  const problemas = [];
  const a = antes.conteudo;
  const d = depois.conteudo;
  if (a.length !== d.length) problemas.push(`quantidade de elementos do conteúdo: ${a.length} antes, ${d.length} depois`);
  for (let i = 0; i < Math.min(a.length, d.length); i++) {
    const x = a[i];
    const y = d[i];
    const onde = `#${i} <${x.tag} class="${x.classe}">`;
    if (x.tag !== y.tag || x.classe !== y.classe) problemas.push(`${onde}: ordem/elemento mudou para <${y.tag} class="${y.classe}">`);
    if (x.texto !== y.texto) problemas.push(`${onde}: texto «${x.texto}» → «${y.texto}»`);
    if (x.estilo !== y.estilo) problemas.push(`${onde}: estilo em linha «${x.estilo}» → «${y.estilo}»`);
    if (x.imagem !== y.imagem) problemas.push(`${onde}: imagem mudou`);
    const campos = new Set([...Object.keys(x.medidas), ...Object.keys(y.medidas)]);
    for (const c of campos) {
      if (c === "width") continue; // as larguras fixas são registadas (cerca 3), não comparadas: ver ficaramFixas
      if (x.medidas[c] !== y.medidas[c]) problemas.push(`${onde}: medida ${c} ${x.medidas[c]} → ${y.medidas[c]}`);
    }
  }
  const fa = antes.folhas ?? [];
  const fd = depois.folhas ?? [];
  if (fa.length !== fd.length || fa.some((f, i) => f !== fd[i])) problemas.push("a folha de estilo do mockup foi mexida");
  const fora = (depois.estilosAcrescentados ?? []).filter((c) => !cssPermitido.includes(c) && !linhaDaLetraValida(c));
  if (fora.length) problemas.push(`CSS acrescentado fora da lista: ${fora.join(" ")}`);
  if (antes.moldura && depois.moldura) {
    const { status, hd, bb } = depois.moldura;
    if (status.length !== 1 || hd.length !== 1) problemas.push(`cabeçalho: ${status.length} barra(s) de estado e ${hd.length} cabeçalho(s) no ecrã juntado (tem de ser 1)`);
    else if (status[0] !== antes.moldura.status[0] || hd[0] !== antes.moldura.hd[0]) problemas.push("cabeçalho: não é o do primeiro ecrã, tal e qual");
    if (bb.length !== 1) problemas.push(`barra de baixo: ${bb.length} no ecrã juntado (tem de ser 1)`);
    else if (bb[0] !== antes.moldura.bb.at(-1)) problemas.push("barra de baixo: não é a do último ecrã, tal e qual");
  }
  return { ok: problemas.length === 0, problemas };
}

/** Cerca 3: as peças de largura fixa que ficaram com a largura de antes (registadas no LEIA-ME). */
export function ficaramFixas(antes, depois) {
  return depois.fixas.filter((f) => antes.fixas.includes(f));
}

/** Acrescenta a letra (condição da captura) num <style data-referencia>, depois de tirada a impressão de antes. */
async function porALetra(page, pastaFontes) {
  if (!pastaFontes) return [];
  const css = CSS_DA_LETRA(pastaFontes);
  await page.evaluate((linhas) => {
    const e = document.createElement("style");
    e.setAttribute("data-referencia", "");
    e.textContent = linhas.join("\n");
    document.head.appendChild(e);
  }, css);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.fonts].filter((f) => f.family === "InterRef").map((f) => f.load())));
  return [`letra: a família trocada pela Inter da casa (condição da captura); nada mais do texto`];
}

/**
 * Gera a referência de 390: abre o mockup, tira a impressão, transforma, põe a letra, tira a impressão outra vez e
 * verifica. Falha (lança) se mexeu em mais do que a moldura. Devolve o que alterou, as peças fixas e o recorte.
 * @param {import("@playwright/test").Page} page
 * @param {string} ficheiro caminho absoluto do mockup do celular
 * @param {{ pastaFontes?: string }} [opcoes] pastaFontes: a pasta da Inter da casa (src/app/fonts), para a letra
 */
export async function gerarReferenciaCelular(page, ficheiro, opcoes = {}) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`file://${ficheiro}`);
  await page.evaluate(() => document.fonts.ready);
  const antes = await page.evaluate(impressaoNoNavegador, { legendas: TELAS_DA_PAGINA, medidas: MEDIDAS });
  const alterados = await page.evaluate(transformarNoNavegador, { legendas: TELAS_DA_PAGINA, css: CSS_PERMITIDO });
  alterados.push(...(await porALetra(page, opcoes.pastaFontes)));
  await page.evaluate(() => document.fonts.ready);
  const depois = await page.evaluate(impressaoNoNavegador, { medidas: MEDIDAS });
  const r = verificarSoMoldura(antes, depois);
  if (!r.ok) throw new Error(`a referência mexeu em mais do que a moldura:\n${r.problemas.join("\n")}`);
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".phone[data-referencia] > .scr").getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: s.height };
  });
  return { alterados, fixas: ficaramFixas(antes, depois), recorte, elementos: depois.conteudo.length };
}

/**
 * Gera a referência de 1280 (cerca 4 corrigida): o .page do mockup do computador, só sem as anotações «melhoria» e com
 * a letra como condição da captura. Não alarga nem junta. Falha se mexer em mais do que isso.
 * @param {import("@playwright/test").Page} page
 * @param {string} ficheiro caminho absoluto do mockup do computador
 * @param {{ pastaFontes?: string }} [opcoes]
 */
export async function gerarReferenciaComputador(page, ficheiro, opcoes = {}) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`file://${ficheiro}`);
  await page.evaluate(() => document.fonts.ready);
  const antes = await page.evaluate(impressaoNoNavegador, { seletor: ".page", medidas: MEDIDAS });
  const alterados = await page.evaluate((css) => {
    const e = document.createElement("style");
    e.setAttribute("data-referencia", "");
    e.textContent = css.join("\n");
    document.head.appendChild(e);
    return [
      `CSS acrescentado: ${css.join(" ")}`,
      `${document.querySelectorAll(".page .tag").length} etiqueta(s) «melhoria» escondida(s); ${document.querySelectorAll(".page .mark").length} contorno(s) tirado(s)`,
    ];
  }, CSS_PERMITIDO_COMPUTADOR);
  alterados.push(...(await porALetra(page, opcoes.pastaFontes)));
  const depois = await page.evaluate(impressaoNoNavegador, { seletor: ".page", medidas: MEDIDAS });
  const r = verificarSoMoldura(antes, depois, CSS_PERMITIDO_COMPUTADOR);
  // Não se alarga nada a 1280: a página de 1120 fica como está.
  if (antes.larguraDaRaiz !== depois.larguraDaRaiz) r.problemas.push(`a página de 1280 mudou de largura: ${antes.larguraDaRaiz} → ${depois.larguraDaRaiz}`);
  r.ok = r.problemas.length === 0;
  if (!r.ok) throw new Error(`a referência de 1280 mexeu em mais do que as anotações e a letra:\n${r.problemas.join("\n")}`);
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".page").getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: s.height };
  });
  return { alterados, recorte, elementos: depois.conteudo.length };
}

/*
  Medida por bloco (decisão do coordenador de 18/12): as caixas dos blocos, os textos de cada bloco (para a medida da
  estrutura) e as caixas das notas de desenho, em coordenadas da raiz recortada. SÓ LÊ: corre depois da captura e não
  mexe no DOM. Serve às duas pontas: a t9613 lê o mockup, a t9612 lê a página.
  blocos: [{ id, seletor } | { id, cartao }]. Um seletor pode achar vários elementos (o título, a nota e os factos da
  cabeça; na página, os elementos com o mesmo data-bloco): medem-se pela caixa que os junta. Um cartão é um só.
  notas: [{ bloco, trecho }], tapa-se o elemento de texto que contém o trecho.
  Falha se um bloco ou uma nota não se encontra: o mapa nunca fica com um bloco por medir. Na página (opcional: true),
  um bloco que falta não falha aqui: a t9612 relata-o no arranjo e a cobertura apanha o que ficar sem bloco.
*/
/**
 * @param {{ raiz: string, blocos: ({ id: string, seletor: string } | { id: string, cartao: string })[], notas?: { bloco: string, trecho: string }[], opcional?: boolean }} opcoes
 */
export function blocosNoNavegador({ raiz, blocos, notas = [], opcional = false }) {
  const r = document.querySelector(raiz);
  if (!r) throw new Error(`raiz ${raiz} não encontrada`);
  const o = r.getBoundingClientRect();
  const visivel = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  const caixaDe = (els) => {
    const bs = els.map((e) => e.getBoundingClientRect());
    const x0 = Math.min(...bs.map((b) => b.left));
    const y0 = Math.min(...bs.map((b) => b.top));
    const x1 = Math.max(...bs.map((b) => b.right));
    const y1 = Math.max(...bs.map((b) => b.bottom));
    return { x: Math.round(x0 - o.x), y: Math.round(y0 - o.y), largura: Math.round(x1 - x0), altura: Math.round(y1 - y0) };
  };
  const titulo = (el) => (el.querySelector(":scope > .sec")?.firstChild?.textContent ?? "").replace(/\s+/g, " ").trim();
  const proprio = (e) =>
    [...e.childNodes]
      .filter((c) => c.nodeType === 3)
      .map((c) => c.textContent)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  // Os textos do bloco, pela ordem do documento: o tamanho e o peso da letra e o espaço desde o texto anterior.
  const textos = (els) => {
    const itens = [];
    let fundoAnterior = null;
    for (const raizDoBloco of els)
      for (const e of [raizDoBloco, ...raizDoBloco.querySelectorAll("*")]) {
        if (!visivel(e) || e.closest(".tag")) continue;
        const texto = proprio(e);
        // Só conta texto com letra ou algarismo: os ícones de letra (♡, ★) são desenho, não texto (grupo 1).
        if (!/[\p{L}\p{N}]/u.test(texto)) continue;
        const b = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        itens.push({
          texto,
          tamanho: parseFloat(s.fontSize),
          peso: Number(s.fontWeight),
          espacoAntes: fundoAnterior === null ? 0 : Math.round(b.top - fundoAnterior),
          caixa: caixaDe([e]),
        });
        fundoAnterior = b.bottom;
      }
    return itens;
  };
  const faltam = [];
  const saida = [];
  const doBloco = new Map();
  for (const b of blocos) {
    const achados =
      "cartao" in b
        ? [...r.querySelectorAll(".card")].filter((c) => visivel(c) && titulo(c).startsWith(b.cartao))
        : [...r.querySelectorAll(b.seletor)].filter(visivel);
    if (achados.length === 0 && opcional) continue;
    if (achados.length === 0 || ("cartao" in b && achados.length !== 1)) faltam.push(`${b.id}: ${achados.length} elementos`);
    else {
      saida.push({ id: b.id, caixa: caixaDe(achados), textos: textos(achados) });
      doBloco.set(b.id, achados);
    }
  }
  // As zonas: o elemento cujo texto próprio contém o trecho, procurado dentro do seu bloco quando o bloco foi achado
  // (senão em toda a raiz); com linha: true tapa-se o pai (o rótulo e o valor). O tipo vem da definição (nota por omissão).
  const zonas = [];
  for (const n of notas) {
    const onde = doBloco.get(n.bloco) ?? [r];
    const els = onde
      .flatMap((raizDoBloco) => [raizDoBloco, ...raizDoBloco.querySelectorAll("*")])
      .filter((e) => visivel(e) && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.includes(n.trecho)));
    if (els.length !== 1) faltam.push(`zona «${n.trecho}»: ${els.length} elementos`);
    else zonas.push({ bloco: n.bloco, tipo: n.tipo ?? "nota", trecho: n.trecho, ...caixaDe([n.linha ? els[0].parentElement : els[0]]) });
  }
  if (faltam.length) throw new Error(`blocos ou notas por achar:\n${faltam.join("\n")}`);
  return { blocos: saida, zonas };
}
