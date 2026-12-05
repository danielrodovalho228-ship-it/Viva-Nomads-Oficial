/*
  Auditoria Hallmark das páginas públicas (05/12, ordem do Gerente): achados da casa no globals.css.
  (a) H23 / Hallmark 48: as cores escritas à mão no .skip-link, no .photo-treat e no realce (#fde68a) passam a tokens do
      tema, com EXATAMENTE a mesma cor (a aparência não muda; provado no navegador no PR).
  (b) H24 / Hallmark 2b: a classe .text-gradient-brand (texto em gradiente), que nada usa, sai.
  Roda: node --test src/lib/estilo/globals-sem-cor-a-mao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const css = fonteSemComentarios(readFileSync(join(RAIZ, "app/globals.css"), "utf8"));
const token = (nome: string) => new RegExp(`--color-${nome}:\\s*([^;]+);`).exec(css)?.[1]?.trim();

/** O corpo de uma regra ou de um @keyframes pelo seletor (o primeiro bloco com esse cabeçalho). */
function bloco(cabecalho: string): string {
  const i = css.indexOf(cabecalho);
  assert.ok(i >= 0, `não achei ${cabecalho}`);
  let prof = 0;
  let inicio = -1;
  for (let k = i; k < css.length; k++) {
    if (css[k] === "{") {
      if (prof === 0) inicio = k;
      prof++;
    } else if (css[k] === "}") {
      prof--;
      if (prof === 0) return css.slice(inicio + 1, k);
    }
  }
  return "";
}

const COR_A_MAO = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;

test("(a) os tokens novos têm exatamente as cores que estavam à mão", () => {
  assert.equal(token("veu-foto"), "rgba(11, 42, 102, 0.25)");
  assert.equal(token("realce"), "#fde68a");
});

test("(a) .skip-link, .photo-treat e o realce usam os tokens; nenhuma cor à mão nesses blocos", () => {
  const skip = bloco(".skip-link {");
  const skipFoco = bloco(".skip-link:focus {");
  const foto = bloco(".photo-treat::after {");
  const realce = bloco("@keyframes flash-bg {");
  for (const [nome, b] of Object.entries({ skip, skipFoco, foto, realce })) assert.doesNotMatch(b, COR_A_MAO, nome);
  // O fundo do skip-link sempre pintou o forest (o #123b26 era só o valor de reserva do var()): fica o token, sem reserva.
  assert.match(skip, /background:\s*var\(--color-forest\);/);
  assert.match(skip, /color:\s*var\(--color-white\);/);
  assert.match(skipFoco, /outline:\s*2px solid var\(--color-white\);/);
  assert.match(foto, /linear-gradient\(180deg, transparent 40%, var\(--color-veu-foto\)\)/);
  assert.match(realce, /from \{ background-color: var\(--color-realce\); outline: 4px solid var\(--color-realce\); \}/);
});

const fontes = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fontes(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });

test("(b) .text-gradient-brand saiu do CSS e ninguém a usa", () => {
  assert.doesNotMatch(css, /\.text-gradient-brand\b/);
  const usos = fontes(RAIZ).filter((p) => /(?<![\w-])text-gradient-brand(?![\w-])/.test(readFileSync(p, "utf8")));
  assert.deepEqual(usos, []);
});
