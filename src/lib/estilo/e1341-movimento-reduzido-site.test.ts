/*
  E1341 (julgamento do Gerente sobre a dúvida 2 do H22, 05/12): o resto do site passa a parar os MOVIMENTOS para quem tem o
  movimento reduzido ligado no sistema — escala, deslocação, rotação e giradores. As transições só de cor ou de opacidade
  ficam fora (não são deslocação). Os giradores param também (a preferência explícita da pessoa ganha à regra geral de
  02/11; o estado continua dito pelo ícone visível e pelo botão desativado).
  A regra, em todo o src/components e src/app: toda a animação de movimento (animate-spin, -bounce, -ping, ou arbitrária),
  toda a transition-transform, toda a transição genérica (transition, transition-all) num elemento que também muda de
  posição/escala/rotação, e toda a mudança de escala/posição/rotação num estado (hover:, group-hover:, active:, focus:…)
  tem motion-safe: entre as variantes — ou o mesmo elemento tem motion-reduce:animate-none / motion-reduce:transition-none.
  Mordida da Pista 3 (05/12): também as formas arbitrárias (transition-[…transform…], transition-(--x), [transition:…],
  [animation:…], animate-[…]/animate-(…)), os estados com nome ou arbitrários (group-hover/nome:, [&:hover]:,
  hover:[transform:…]), a transição de movimento ou a animação no estilo em linha (sem guarda possível) e, nas folhas de
  estilos, toda a transição de movimento ou animação fora de @media (prefers-reduced-motion: no-preference). Fora do
  âmbito, nomeada pelo Gerente: a transição do .skip-link (link de saltar para o conteúdo), na folha global.
  Os dois ficheiros do H22 (#4385: institucional/video-institucional.tsx e account/foto-perfil.tsx) ficam com a trava dele.
  Roda: node --test src/lib/estilo/e1341-movimento-reduzido-site.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../", import.meta.url);
const DO_H22 = new Set(["components/institucional/video-institucional.tsx", "components/account/foto-perfil.tsx"]);
/** Os estados que mudam uma classe: hover:, focus:…, group-hover/nome:, peer-focus/nome:, [&:hover]:… */
const ESTADO = /^(?:(?:group|peer)-)?(?:hover|focus|focus-visible|focus-within|active)(?:\/[\w-]+)?$|^\[&:(?:hover|focus|focus-visible|focus-within|active)\]$/;
const MOVE = /^-?(scale|translate|rotate|skew)(-[xyz])?-/;
/** A propriedade transformada no valor de uma transição: transform, translate, scale, rotate, skew — ou all (W5: sem caixa). */
const PROP_MOVE = /\b(transform|translate|scale|rotate|skew|all)\b/i;
/** O prefixo do navegador (W1): -webkit-, -moz-, -ms-, -o- no CSS; Webkit, Moz, ms, O no estilo do React. */
const PREFIXO = "(?:-?(?:webkit|moz|ms|o)-?)?";
const NENHUM = /^\s*none\s*$/i;
/**
 * O valor de uma transição mexe na posição/escala/rotação? Sem propriedade nomeada, "300ms ease" = all; W3: uma variável
 * (var(--x), --x) pode levar qualquer coisa, por isso conta como movimento.
 */
const transicaoMexe = (v: string) => !NENHUM.test(v) && (PROP_MOVE.test(v) || /^\s*[\d.]/.test(v) || /(^|[\s(,])--/.test(v));

/** Parte "md:hover:[transition:transform_1s]" nas variantes e na classe: só nos ":" fora de [] e de () (o do #4385). */
function partirVariantes(t: string): string[] {
  const partes: string[] = [];
  let prof = 0;
  let atual = "";
  for (const c of t) {
    if (c === "[" || c === "(") prof++;
    else if (c === "]" || c === ")") prof--;
    if (c === ":" && prof === 0) {
      partes.push(atual);
      atual = "";
    } else atual += c;
  }
  partes.push(atual);
  return partes;
}

/** As classes (e os estilos em linha) de movimento sem guarda de movimento reduzido. */
export function movimentoSemGuarda(src: string): string[] {
  const achados: string[] = [];
  for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g)) {
    const tokens = m[2].split(/\s+/).filter(Boolean);
    const base = (t: string) => partirVariantes(t).pop()!.replace(/^!/, "");
    for (const t of tokens) {
      const partes = partirVariantes(t);
      const b = partes.pop()!.replace(/^!/, "");
      if (partes.includes("motion-safe")) continue;
      const arbitraria = b.match(new RegExp(`^\\[${PREFIXO}(transition|transition-property|animation|animation-name)\\s*:([^\\]]*)\\]$`, "i"));
      // Animação: os giradores e afins, e toda a animação arbitrária (M2b: animate-[…], animate-(…), [animation:…]).
      const animacao =
        /^animate-(spin|bounce|ping)$/.test(b) || /^animate-[[(]/.test(b) || (!!arbitraria && /^animation/i.test(arbitraria[1]) && !NENHUM.test(arbitraria[2]));
      // Transição de movimento: transition-transform; M1b/M2: transition-[…transform…], transition-(--var), [transition:transform_…];
      // e a transição genérica num elemento que também muda de posição/escala/rotação.
      const transicao =
        b === "transition-transform" ||
        /^transition-\(/.test(b) ||
        (/^transition-\[([^\]]*)\]$/.test(b) && (PROP_MOVE.test(b.slice(12, -1).replace(/_/g, " ")) || /(^|[(,])--/.test(b.slice(12, -1)))) ||
        (!!arbitraria && /^transition/i.test(arbitraria[1]) && transicaoMexe(arbitraria[2].replace(/_/g, " "))) ||
        (/^transition(-all)?$/.test(b) && tokens.some((x) => MOVE.test(base(x))));
      // M3: a mudança de posição/escala/rotação num estado, também em valor arbitrário ([transform:…], [translate:…]).
      const mexe = MOVE.test(b) || /^\[(transform|translate|scale|rotate)\s*:/.test(b);
      const mudancaNoEstado = mexe && partes.some((v) => ESTADO.test(v));
      if (animacao && !tokens.includes("motion-reduce:animate-none")) achados.push(t);
      else if (transicao && !tokens.includes("motion-reduce:transition-none")) achados.push(t);
      else if (mudancaNoEstado && !tokens.some((x) => /^motion-reduce:/.test(x) && MOVE.test(base(x)))) achados.push(t);
    }
  }
  // M3b: a transição de movimento ou a animação no ESTILO EM LINHA não tem guarda possível. W1: também com o prefixo do
  // navegador (WebkitTransition, "-webkit-transition"), com a chave entre aspas e em qualquer caixa.
  const chave = new RegExp(`(?<![\\w-])["']?${PREFIXO}(transition|transition-?property|animation|animation-?name)["']?\\s*:\\s*(["'\`])((?:(?!\\2).)*)\\2`, "gi");
  for (const m of src.matchAll(chave)) {
    const animacao = /^animation/i.test(m[1]);
    if (animacao ? !NENHUM.test(m[3]) : transicaoMexe(m[3])) achados.push(`estilo em linha: ${m[1]}: ${m[3]}`);
  }
  const atributo = new RegExp(`style=["'\`][^"'\`]*?(?<![\\w-])${PREFIXO}(transition|transition-property|animation|animation-name)\\s*:\\s*([^;"'\`]+)`, "gi");
  for (const m of src.matchAll(atributo)) {
    const animacao = /^animation/i.test(m[1]);
    if (animacao ? !NENHUM.test(m[2]) : transicaoMexe(m[2])) achados.push(`estilo em linha: ${m[0]}`);
  }
  return achados;
}

/**
 * M5: nas folhas de estilos, toda a transição de movimento (transform, translate, scale, rotate, all) e toda a animação
 * fora de @media (prefers-reduced-motion: no-preference). Fora do âmbito, nomeada pelo Gerente: o .skip-link.
 */
export function cssMovimentoSemGuarda(css: string): string[] {
  const achados: string[] = [];
  const pilha: string[] = [];
  let buf = "";
  const declaracao = (d: string) => {
    // W5: o CSS não distingue maiúsculas nas propriedades nem nas palavras-chave; W1: o prefixo do navegador.
    const m = d.trim().match(new RegExp(`^${PREFIXO}(transition|transition-property|animation|animation-name)\\s*:\\s*([\\s\\S]+)$`, "i"));
    // Só o bloco de quem NÃO pediu menos movimento guarda; dentro de (prefers-reduced-motion: reduce) o movimento é defeito.
    if (!m || pilha.some((p) => /prefers-reduced-motion\s*:\s*no-preference/i.test(p))) return;
    const seletor = [...pilha].reverse().find((p) => !p.startsWith("@")) ?? "";
    if (/^\.skip-link\b/.test(seletor)) return;
    const mexe = /^animation/i.test(m[1]) ? !NENHUM.test(m[2]) : transicaoMexe(m[2]);
    if (mexe) achados.push(`${seletor} { ${m[1]}: ${m[2].trim()} }`);
  };
  // Os comentários de CSS saem pelos marcadores (o ajudante da casa é para JS/TS).
  const semNotas = css
    .split("/*")
    .map((t, i) => (i === 0 ? t : t.slice(t.indexOf("*/") + 2)))
    .join("");
  for (const c of semNotas) {
    if (c === "{") {
      pilha.push(buf.trim());
      buf = "";
    } else if (c === "}") {
      declaracao(buf);
      buf = "";
      pilha.pop();
    } else if (c === ";") {
      declaracao(buf);
      buf = "";
    } else buf += c;
  }
  return achados;
}

function ficheiros(dir: string): string[] {
  return readdirSync(new URL(dir, RAIZ)).flatMap((n) => {
    const f = `${dir}${n}`;
    if (statSync(new URL(f, RAIZ)).isDirectory()) return ficheiros(`${f}/`);
    return /\.(tsx?|jsx?)$/.test(n) && !/\.test\./.test(n) ? [f] : [];
  });
}

test("nenhum movimento (escala, deslocação, rotação, giradores) sem guarda de movimento reduzido em src/components e src/app", () => {
  const achados = [...ficheiros("components/"), ...ficheiros("app/")]
    .filter((f) => !DO_H22.has(f))
    .flatMap((f) => movimentoSemGuarda(fonteSemComentarios(readFileSync(new URL(f, RAIZ), "utf8"))).map((t) => `${f}: ${t}`));
  assert.deepEqual(achados, []);
});

test("o detector apanha o movimento e deixa passar a cor, a opacidade e o guardado", () => {
  for (const c of ['"animate-spin"', '"h-4 w-4 animate-bounce"', '"animate-ping"', "`animate-[giro_1s_linear_infinite]`", '"transition-transform rotate-180"',
    '"transition translate-x-full"', '"transition-all hover:scale-105"', '"group-hover:translate-x-0.5"', '"active:translate-y-px"', '"focus:rotate-3"'])
    assert.ok(movimentoSemGuarda(c).length >= 1, c);
  for (const c of ['"motion-safe:animate-spin"', '"animate-spin motion-reduce:animate-none"', '"motion-safe:transition-transform rotate-180"', '"transition-colors hover:bg-white"',
    '"transition-opacity opacity-0 hover:opacity-100"', '"transition hover:text-ink"', '"animate-pulse"', '"motion-safe:group-hover:translate-x-0.5"', '"rotate-180"', '"-scale-x-100"'])
    assert.equal(movimentoSemGuarda(c).length, 0, c);
});

// Mordida da Pista 3 (05/12) sobre o #4395: os fugitivos M1b, M2, M2b, M3, M3b e M5 morrem aqui; e o DEFEITO das barras
// de progresso (transition-[transform,background-color] com escala horizontal) na tela de qualificar e nas Fotos.
test("as barras de progresso da qualificação e das Fotos só animam a escala com motion-safe", () => {
  const q = fonteSemComentarios(readFileSync(new URL("app/(dashboard)/qualificar/qualificar-client.tsx", RAIZ), "utf8"));
  const f = fonteSemComentarios(readFileSync(new URL("app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx", RAIZ), "utf8"));
  assert.match(q, /"h-full w-full origin-left rounded-full motion-safe:transition-\[transform,background-color\] motion-safe:duration-300"/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo): o cartão da contagem com a barra saiu (o contador é o
  // texto "N de 8 mínimas" da vista); no Passo 2 não há barra a animar.
  assert.doesNotMatch(f, /escalaDaBarra/);
});

test("M1b/M2/M2b/M3/M3b: o detector apanha as formas arbitrárias, os estados com nome e o estilo em linha", () => {
  for (const c of [
    // M1b: transição de transformação em valor arbitrário
    '"transition-[transform,background-color] duration-300"', '"transition-[transform]"', '"transition-[translate]"', '"transition-(--minha-transicao)"', '"[transition-property:transform]"',
    // M2: transição em colchetes; M2b: animação em colchetes
    '"[transition:transform_200ms]"', '"[transition:all_200ms]"', '"[animation:giro_1s_linear_infinite]"', '"[animation-name:giro]"', '"animate-(--meu-giro)"',
    // M3: transformação no passar do rato (formas que escapavam)
    '"hover:[transform:scale(1.05)]"', '"group-hover/cartao:scale-105"', '"peer-hover/campo:translate-x-1"', '"[&:hover]:scale-105"', '"hover:[translate:0_-2px]"', '"md:hover:-translate-y-1"',
    // M3b: transição ou animação no estilo em linha
    'style={{ transition: "transform 200ms" }}', "style={{ transitionProperty: 'transform' }}", 'style={{ transition: "all 1s" }}', 'style={{ transition: "300ms ease" }}',
    'style={{ animation: "giro 1s linear infinite" }}', 'style={{ animationName: "giro" }}', '<div style="transition: transform 1s" />', '<div style="animation: giro 1s" />',
  ])
    assert.ok(movimentoSemGuarda(c).length >= 1, c);
  for (const c of ['"transition-[color,background-color]"', '"transition-[opacity]"', '"transition-[width] duration-300"', '"[transition:color_200ms]"', '"motion-safe:transition-[transform]"',
    '"motion-safe:hover:[transform:scale(1.05)]"', '"motion-safe:group-hover/cartao:scale-105"', 'style={{ transition: "none" }}', 'style={{ transition: "opacity 200ms" }}', 'style={{ animation: "none" }}',
    '"transition-[transform] motion-reduce:transition-none"', '"[transition:none]"'])
    assert.equal(movimentoSemGuarda(c).length, 0, c);
});

test("M5: as classes da folha de estilos com movimento só valem dentro de @media (prefers-reduced-motion: no-preference)", () => {
  assert.deepEqual(cssMovimentoSemGuarda(readFileSync(new URL("app/globals.css", RAIZ), "utf8")), []);
  for (const c of [".a { transition: transform 0.2s ease; }", ".a { transition: all .2s; }", ".a { transition: .2s; }", ".a{transition-property:translate}", ".a { animation: giro 1s linear infinite; }",
    "@media (min-width: 768px) { .a:hover { animation-name: pulo; } }", "@layer utilities { .a { transition: scale 1s } }"])
    assert.equal(cssMovimentoSemGuarda(c).length, 1, c);
  for (const c of ["@media (prefers-reduced-motion: no-preference) { .a { animation: giro 1s; } .b { transition: transform .2s } }", ".a { transition: color .2s, background-color .2s; }",
    ".a { animation: none; }", ".a { transition: none }", "@media (prefers-reduced-motion: reduce) { .animate-pulse { animation: none; } }",
    // Fora do âmbito, nomeada pelo Gerente: a transição do link de saltar para o conteúdo.
    ".skip-link { transition: transform 0.18s ease; }"])
    assert.equal(cssMovimentoSemGuarda(c).length, 0, c);
});

/*
  Segunda mordida da Pista 3 (05/12) sobre o #4395: sobreviviam W1 (a transição com o prefixo do navegador no estilo em
  linha), W3 (a transição escondida numa variável de estilo) e W5 (a animação em maiúsculas numa folha de estilos — o CSS
  não distingue maiúsculas). Morrem aqui.
  LIMITE CONHECIDO, nomeado e aceite pelo Gerente (W2): a transição em linha com valor CALCULADO (uma expressão, um
  template com ${…}, uma constante) — uma busca no texto não sabe o que o valor vai ser; fica com a revisão humana.
*/
test("W1: a transição e a animação com o prefixo do navegador, no estilo em linha e nas classes", () => {
  for (const c of [
    'style={{ WebkitTransition: "transform 200ms" }}', 'style={{ MozTransition: "all 1s" }}', 'style={{ msTransition: "transform 1s" }}', 'style={{ OTransition: "transform 1s" }}',
    'style={{ WebkitTransitionProperty: "transform" }}', 'style={{ WebkitAnimation: "giro 1s linear infinite" }}', 'style={{ WebkitAnimationName: "giro" }}',
    'style={{ "-webkit-transition": "transform 1s" }}', 'style={{ "transition": "transform 1s" }}', 'style={{ Transition: "transform 1s" }}', 'style={{ transition: "TRANSFORM 1s" }}',
    '<div style="-webkit-transition: transform 1s" />', '<div style="color: red; -moz-animation: giro 1s" />', '<div style="TRANSITION: transform 1s" />',
    '"[-webkit-transition:transform_1s]"', '"[-webkit-animation:giro_1s]"', '"[TRANSITION:transform_1s]"', '"[-WEBKIT-ANIMATION:giro_1s]"',
  ])
    assert.ok(movimentoSemGuarda(c).length >= 1, c);
  for (const c of ['style={{ WebkitTransition: "opacity 200ms" }}', 'style={{ WebkitAnimation: "none" }}', '<div style="-webkit-transition: color 1s" />', '"[-webkit-transition:opacity_1s]"',
    'style={{ WebkitTransform: "scale(1.05)" }}', '"motion-safe:[-webkit-transition:transform_1s]"'])
    assert.equal(movimentoSemGuarda(c).length, 0, c);
});

test("W3: a transição escondida numa variável de estilo conta como movimento (não se sabe o que a variável leva)", () => {
  for (const c of ['style={{ transition: "var(--minha-transicao)" }}', 'style={{ transitionProperty: "var(--p)" }}', '<div style="transition: var(--t)" />',
    '"[transition:var(--t)]"', '"[transition-property:var(--p)]"', '"transition-[var(--p)]"', '"transition-[--p]"'])
    assert.ok(movimentoSemGuarda(c).length >= 1, c);
  for (const c of [".a { transition: var(--t); }", ".a { transition-property: var(--p) }", ".a { --t: transform 1s; transition: var(--t) }"])
    assert.ok(cssMovimentoSemGuarda(c).length >= 1, c);
  for (const c of ['"motion-safe:[transition:var(--t)]"', '"[transition:var(--t)] motion-reduce:transition-none"'])
    assert.equal(movimentoSemGuarda(c).length, 0, c);
  assert.equal(cssMovimentoSemGuarda("@media (prefers-reduced-motion: no-preference) { .a { transition: var(--t) } }").length, 0);
});

test("W5: a folha de estilos não distingue maiúsculas — nem o detector", () => {
  for (const c of [".a { ANIMATION: giro 1s; }", ".a { Animation-Name: pulo }", ".a { TRANSITION: TRANSFORM .2s }", ".a { transition: Transform .2s }", ".a { Transition-Property: SCALE }",
    ".a { -WEBKIT-ANIMATION: giro 1s }", ".a { -webkit-transition: transform .2s }", "@MEDIA (PREFERS-REDUCED-MOTION: REDUCE) { .a { transition: transform .2s } }"])
    assert.ok(cssMovimentoSemGuarda(c).length >= 1, c);
  for (const c of [".a { ANIMATION: NONE; }", ".a { TRANSITION: COLOR .2s }", "@MEDIA (PREFERS-REDUCED-MOTION: NO-PREFERENCE) { .a { ANIMATION: giro 1s } }", ".a { -webkit-transition: opacity .2s }"])
    assert.equal(cssMovimentoSemGuarda(c).length, 0, c);
});
