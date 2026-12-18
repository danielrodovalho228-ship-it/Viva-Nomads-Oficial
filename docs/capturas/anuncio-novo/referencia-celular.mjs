// Referência de 390 da página nova do anúncio, a partir do mockup pagina-anuncio-ube003-completa-celular-17-12.html
// (ramo mockups, commit 61b432542). Decisão do coordenador de 18/12, opção (A), com as quatro cercas:
//   1. é um script: faz só as quatro OPERACOES, e quem o voltar a correr obtém a mesma referência;
//   2. prova que só mexeu na moldura: lista o que alterou e falha se um texto, uma imagem, uma medida interna ou a ordem
//      do conteúdo mudar (verificarSoMoldura);
//   3. o alargamento de 356 para 390 reflui o texto; as medidas fixas não mudam, e o que tiver largura fixa fica como
//      está e é registado (ficaramFixas);
//   4. a referência de 1280 não passa por aqui.
// Os ecrãs juntados são os dois da página ("A página, parte 1" e "parte 2"). Os outros telefones do mockup são estados
// e variantes (o que abre, os cenários do perto, o pedido, o mapa, a pergunta, a isca deslogada, o logado) e não entram.
// Uso: a t9613 (tests/e2e/specs/t9613-anuncio-novo-referencias.spec.ts) chama gerarReferenciaCelular(page, ficheiro).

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

/**
 * A impressão do conteúdo dos ecrãs, pela ordem: cada elemento com o texto próprio, o estilo em linha, a imagem (o SVG
 * inteiro ou o src) e as medidas internas calculadas. A moldura (.island, .status, .hd, .bb) e as etiquetas (.tag) ficam
 * de fora do conteúdo; a moldura é conferida à parte. Corre no navegador.
 * @param {{ legendas: string[] | null }} arg legendas: os ecrãs pela legenda; null = o ecrã da referência (data-referencia).
 */
export function impressaoNoNavegador({ legendas }) {
  const MOLDURA = [".island", ".status", ".hd", ".bb"];
  const MEDIDAS = [
    "font-size", "font-weight", "line-height", "letter-spacing", "font-style",
    "padding-top", "padding-right", "padding-bottom", "padding-left",
    "margin-top", "margin-right", "margin-bottom", "margin-left",
    "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
    "border-top-width", "border-right-width", "border-bottom-width", "border-left-width",
    "row-gap", "column-gap", "color", "background-color", "text-align", "display", "flex-direction", "position",
  ];
  const ecrans = legendas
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
    for (const m of MEDIDAS) medidas[m] = String(cm.get(m) ?? "");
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
    moldura: { status: moldura(".status"), hd: moldura(".hd"), bb: moldura(".bb") },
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
export function verificarSoMoldura(antes, depois) {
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
  const fora = (depois.estilosAcrescentados ?? []).filter((c) => !CSS_PERMITIDO.includes(c));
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

/**
 * Gera a referência de 390: abre o mockup, tira a impressão, transforma, tira a impressão outra vez e verifica.
 * Falha (lança) se mexeu em mais do que a moldura. Devolve o que alterou, as peças fixas e o recorte do ecrã juntado.
 * @param {import("@playwright/test").Page} page
 * @param {string} ficheiro caminho absoluto do mockup do celular
 * @param {{ cssDaCaptura?: string }} [opcoes] cssDaCaptura: condição da captura, fora das quatro operações (ver o LEIA-ME)
 */
export async function gerarReferenciaCelular(page, ficheiro, opcoes = {}) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`file://${ficheiro}`);
  if (opcoes.cssDaCaptura) await page.addStyleTag({ content: opcoes.cssDaCaptura });
  await page.evaluate(() => document.fonts.ready);
  const antes = await page.evaluate(impressaoNoNavegador, { legendas: TELAS_DA_PAGINA });
  if (opcoes.cssDaCaptura) {
    // A condição da captura entra como <style> sem data-referencia: tira-se da lista das folhas do mockup dos dois lados.
    antes.folhas = antes.folhas.filter((f) => f !== opcoes.cssDaCaptura);
  }
  const alterados = await page.evaluate(transformarNoNavegador, { legendas: TELAS_DA_PAGINA, css: CSS_PERMITIDO });
  await page.evaluate(() => document.fonts.ready);
  const depois = await page.evaluate(impressaoNoNavegador, { legendas: null });
  if (opcoes.cssDaCaptura) depois.folhas = depois.folhas.filter((f) => f !== opcoes.cssDaCaptura);
  const r = verificarSoMoldura(antes, depois);
  if (!r.ok) throw new Error(`a referência mexeu em mais do que a moldura:\n${r.problemas.join("\n")}`);
  const recorte = await page.evaluate(() => {
    const s = document.querySelector(".phone[data-referencia] > .scr").getBoundingClientRect();
    return { x: s.x + scrollX, y: s.y + scrollY, width: s.width, height: s.height };
  });
  return { alterados, fixas: ficaramFixas(antes, depois), recorte, elementos: depois.conteudo.length };
}
