/*
  H22, parte nova (auditoria Hallmark das páginas públicas, 05/12; fila do Gerente): as transições e animações que a
  auditoria listou sem respeito pelo movimento reduzido passam a parar para quem tem o movimento reduzido ligado no
  sistema (prefers-reduced-motion: reduce).
  - home/atalhos-categoria.tsx: a transição com zoom na foto do atalho já saiu no #4357 (imagens quietas); a trava
    prende que não volta nenhum movimento sem guarda.
  - institucional/video-institucional.tsx: o escurecer da camada (transition-colors) e o zoom do botão de play
    (transition-transform + group-hover:scale-105) só existem com motion-safe:.
  - account/foto-perfil.tsx: o girador do "Salvar foto" (animate-spin) só gira com motion-safe:. Ordem do Gerente,
    que vale por cima da regra geral de 02/11 (os giradores seguem a girar) neste girador.
  A regra, nos três ficheiros: toda a classe de transição (transition, transition-*), de animação (animate-*) ou de
  mudança de escala/posição/rotação num estado (hover:, group-hover:, focus:…: scale-*, translate-*, rotate-*) tem
  motion-safe: entre as variantes — ou o mesmo elemento tem motion-reduce:transition-none / motion-reduce:animate-none.
  Roda: node --test src/lib/estilo/h22-movimento-reduzido.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const FICHEIROS = ["home/atalhos-categoria.tsx", "institucional/video-institucional.tsx", "account/foto-perfil.tsx"];
const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(`../../components/${f}`, import.meta.url), "utf8"));

const ESTADOS = /^(hover|group-hover|peer-hover|focus|focus-visible|focus-within|group-focus|group-focus-visible|active|group-active)$/;

/** Parte "md:hover:[transition:transform_1s]" nas variantes e na classe: só nos ":" fora de [] e de (). */
function partirVariantes(t: string): string[] {
  const partes: string[] = [];
  let prof = 0, atual = "";
  for (const c of t) {
    if (c === "[" || c === "(") prof++;
    else if (c === "]" || c === ")") prof--;
    if (c === ":" && prof === 0) { partes.push(atual); atual = ""; } else atual += c;
  }
  partes.push(atual);
  return partes;
}

/** As classes de movimento sem guarda de movimento reduzido, em cada lista de classes do ficheiro. */
function movimentoSemGuarda(src: string): string[] {
  const achados: string[] = [];
  // Cada texto entre aspas ou crases (as listas de classes de className, cn(…) e afins).
  for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g)) {
    const tokens = m[2].split(/\s+/).filter(Boolean);
    for (const t of tokens) {
      const partes = partirVariantes(t);
      const base = partes.pop()!.replace(/^!/, "");
      const variantes = partes;
      const guardado = variantes.includes("motion-safe");
      // A1/A2 (mordida da Pista 3, 05/12): também as formas arbitrárias — transition-[…], transition-(--x), animate-(--x)
      // e as propriedades arbitrárias [transition:…], [transition-property:…], [animation:…].
      const ehTransicao =
        /^transition(?:-(?!none\b)(?:[\w-]+|\[[^\]]+\]|\([^)]+\)))?$/.test(base) || /^\[(?:transition(?:-property|-duration)?|will-change)\s*:(?!\s*none\])/.test(base);
      const ehAnimacao = /^animate-(?!none\b)(?:[\w-]+|\[[^\]]+\]|\([^)]+\))$/.test(base) || /^\[animation(?:-name)?\s*:(?!\s*none\])/.test(base);
      const ehMudancaNoEstado = /^-?(scale|translate|rotate|skew)(-[xyz])?-/.test(base) && variantes.some((v) => ESTADOS.test(v));
      if (!ehTransicao && !ehAnimacao && !ehMudancaNoEstado) continue;
      if (guardado) continue;
      if (ehTransicao && tokens.includes("motion-reduce:transition-none")) continue;
      if (ehAnimacao && tokens.includes("motion-reduce:animate-none")) continue;
      if (ehMudancaNoEstado && tokens.some((x) => /^motion-reduce:.*(scale|translate|rotate|skew)/.test(x))) continue;
      achados.push(t);
    }
  }
  // A3 (mordida da Pista 3, 05/12): a transição ou animação no ESTILO EM LINHA (style={{ transition: … }}, transitionProperty,
  // animation, animationName, ou "transition:" numa string de estilo) não tem guarda de movimento reduzido possível — fica
  // proibida nos três ficheiros (o valor "none" passa).
  for (const m of src.matchAll(/\b(transition|transitionProperty|transitionDuration|animation|animationName)\s*:\s*(["'`])((?:(?!\2).)*)\2/g))
    if (!/^\s*none\s*$/.test(m[3])) achados.push(`estilo em linha: ${m[1]}: ${m[3]}`);
  for (const m of src.matchAll(/style=["'`][^"'`]*\b(transition|animation)(?:-[\w-]+)?\s*:\s*(?!none)[^;"'`]+/g)) achados.push(`estilo em linha: ${m[0]}`);
  return achados;
}

test("nenhuma transição, animação ou mudança no estado sem guarda de movimento reduzido nos três ficheiros da auditoria", () => {
  const achados = FICHEIROS.flatMap((f) => movimentoSemGuarda(ler(f)).map((t) => `${f}: ${t}`));
  assert.deepEqual(achados, []);
});

test("o botão de play do vídeo institucional só escurece e cresce com motion-safe", () => {
  const v = ler("institucional/video-institucional.tsx");
  assert.match(v, /bg-night\/20 motion-safe:transition-colors hover:bg-night\/10/);
  assert.match(v, /ring-white motion-safe:transition-transform motion-safe:group-hover:scale-105/);
});

test("o girador do Salvar foto só gira com motion-safe (fica parado para quem pediu menos movimento)", () => {
  assert.match(ler("account/foto-perfil.tsx"), /<Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden \/>/);
});

test("o detector apanha o movimento sem guarda e deixa passar o guardado", () => {
  for (const c of ['"transition"', '"transition-colors"', '"duration-200 transition-transform"', '"animate-spin"', '"group-hover:scale-105"', '"hover:-translate-y-1"', '"focus:rotate-3"', "`animate-[giro_1s_linear_infinite]`",
    // A1: as transições em valor arbitrário; A2: as propriedades arbitrárias; A3: o estilo em linha.
    '"transition-[transform]"', '"transition-[transform,opacity]"', '"transition-(--minha-transicao)"', '"animate-(--meu-giro)"',
    '"[transition:transform_200ms]"', '"[transition-property:transform]"', '"[animation:giro_1s_linear_infinite]"', '"[will-change:transform]"',
    'style={{ transition: "transform 200ms" }}', "style={{ transitionProperty: 'transform' }}", 'style={{ animation: "giro 1s linear infinite" }}', '<div style="transition: transform 1s" />'])
    assert.equal(movimentoSemGuarda(c).length, 1, c);
  for (const c of ['"motion-safe:transition"', '"transition motion-reduce:transition-none"', '"motion-safe:animate-spin"', '"animate-spin motion-reduce:animate-none"',
    '"motion-safe:group-hover:scale-105"', '"transition-none"', '"animate-none"', '"scale-100"', '"rotate-180"',
    '"motion-safe:transition-[transform]"', '"motion-safe:[transition:transform_200ms]"', 'style={{ transition: "none" }}', '"[transition:none]"'])
    assert.equal(movimentoSemGuarda(c).length, 0, c);
});
