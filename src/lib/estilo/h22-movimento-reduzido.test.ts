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

/** As classes de movimento sem guarda de movimento reduzido, em cada lista de classes do ficheiro. */
function movimentoSemGuarda(src: string): string[] {
  const achados: string[] = [];
  // Cada texto entre aspas ou crases (as listas de classes de className, cn(…) e afins).
  for (const m of src.matchAll(/(["'`])((?:(?!\1)[^\\]|\\.)*)\1/g)) {
    const tokens = m[2].split(/\s+/).filter(Boolean);
    for (const t of tokens) {
      const partes = t.split(":");
      const base = partes.pop()!.replace(/^!/, "");
      const variantes = partes;
      const guardado = variantes.includes("motion-safe");
      const ehTransicao = /^transition(?:-(?!none\b)[\w-]+)?$/.test(base);
      const ehAnimacao = /^animate-(?!none\b)[\w-[\]]+$/.test(base);
      const ehMudancaNoEstado = /^-?(scale|translate|rotate|skew)(-[xyz])?-/.test(base) && variantes.some((v) => ESTADOS.test(v));
      if (!ehTransicao && !ehAnimacao && !ehMudancaNoEstado) continue;
      if (guardado) continue;
      if (ehTransicao && tokens.includes("motion-reduce:transition-none")) continue;
      if (ehAnimacao && tokens.includes("motion-reduce:animate-none")) continue;
      if (ehMudancaNoEstado && tokens.some((x) => /^motion-reduce:.*(scale|translate|rotate|skew)/.test(x))) continue;
      achados.push(t);
    }
  }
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
  for (const c of ['"transition"', '"transition-colors"', '"duration-200 transition-transform"', '"animate-spin"', '"group-hover:scale-105"', '"hover:-translate-y-1"', '"focus:rotate-3"', "`animate-[giro_1s_linear_infinite]`"])
    assert.equal(movimentoSemGuarda(c).length, 1, c);
  for (const c of ['"motion-safe:transition"', '"transition motion-reduce:transition-none"', '"motion-safe:animate-spin"', '"animate-spin motion-reduce:animate-none"',
    '"motion-safe:group-hover:scale-105"', '"transition-none"', '"animate-none"', '"scale-100"', '"rotate-180"'])
    assert.equal(movimentoSemGuarda(c).length, 0, c);
});
