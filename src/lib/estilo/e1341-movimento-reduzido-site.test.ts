/*
  E1341 (julgamento do Gerente sobre a dúvida 2 do H22, 05/12): o resto do site passa a parar os MOVIMENTOS para quem tem o
  movimento reduzido ligado no sistema — escala, deslocação, rotação e giradores. As transições só de cor ou de opacidade
  ficam fora (não são deslocação). Os giradores param também (a preferência explícita da pessoa ganha à regra geral de
  02/11; o estado continua dito pelo ícone visível e pelo botão desativado).
  A regra, em todo o src/components e src/app: toda a animação de movimento (animate-spin, -bounce, -ping, ou arbitrária),
  toda a transition-transform, toda a transição genérica (transition, transition-all) num elemento que também muda de
  posição/escala/rotação, e toda a mudança de escala/posição/rotação num estado (hover:, group-hover:, active:, focus:…)
  tem motion-safe: entre as variantes — ou o mesmo elemento tem motion-reduce:animate-none / motion-reduce:transition-none.
  Os dois ficheiros do H22 (#4385: institucional/video-institucional.tsx e account/foto-perfil.tsx) ficam com a trava dele.
  Roda: node --test src/lib/estilo/e1341-movimento-reduzido-site.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../", import.meta.url);
const DO_H22 = new Set(["components/institucional/video-institucional.tsx", "components/account/foto-perfil.tsx"]);
const ESTADOS = /^(hover|group-hover|peer-hover|focus|focus-visible|focus-within|group-focus|group-focus-visible|active|group-active)$/;
const MOVE = /^-?(scale|translate|rotate|skew)(-[xyz])?-/;

/** As classes de movimento sem guarda de movimento reduzido. */
export function movimentoSemGuarda(src: string): string[] {
  const achados: string[] = [];
  for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g)) {
    const tokens = m[2].split(/\s+/).filter(Boolean);
    const base = (t: string) => t.split(":").pop()!.replace(/^!/, "");
    for (const t of tokens) {
      const partes = t.split(":");
      const b = base(t);
      const variantes = partes.slice(0, -1);
      if (variantes.includes("motion-safe")) continue;
      const animacao = /^animate-(spin|bounce|ping)$/.test(b) || /^animate-\[/.test(b);
      const transicaoDeMovimento = b === "transition-transform" || (/^transition(-all)?$/.test(b) && tokens.some((x) => MOVE.test(base(x))));
      const mudancaNoEstado = MOVE.test(b) && variantes.some((v) => ESTADOS.test(v));
      if (animacao && !tokens.includes("motion-reduce:animate-none")) achados.push(t);
      else if (transicaoDeMovimento && !tokens.includes("motion-reduce:transition-none")) achados.push(t);
      else if (mudancaNoEstado && !tokens.some((x) => /^motion-reduce:/.test(x) && MOVE.test(base(x)))) achados.push(t);
    }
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
