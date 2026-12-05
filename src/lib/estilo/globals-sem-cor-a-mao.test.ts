/*
  Auditoria Hallmark das páginas públicas (05/12, ordem do Gerente): achados da casa no globals.css.
  (a) H23 / Hallmark 48: as cores escritas à mão no .skip-link, no .photo-treat e no realce (#fde68a) passam a tokens do
      tema, com EXATAMENTE a mesma cor (a aparência não muda; provado no navegador no PR).
  (b) H24 / Hallmark 2b: a classe .text-gradient-brand (texto em gradiente), que nada usa, sai.
  Delta do Gerente (05/12): saem também as classes mortas .photo-treat, .flash-value e .bg-gradient-brand, os dois tokens
  que só elas usavam (--color-veu-foto, --color-realce) e a variável --gradient-brand, que ficou sem uso. Classe que nada
  usa não se mantém: sai, e a trava não a deixa voltar sem uso.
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

test("(a) o .skip-link usa os tokens do tema; nenhuma cor à mão nele", () => {
  const skip = bloco(".skip-link {");
  const skipFoco = bloco(".skip-link:focus {");
  for (const [nome, b] of Object.entries({ skip, skipFoco })) assert.doesNotMatch(b, COR_A_MAO, nome);
  // O fundo do skip-link sempre pintou o forest (o #123b26 era só o valor de reserva do var()): fica o token, sem reserva.
  assert.match(skip, /background:\s*var\(--color-forest\);/);
  assert.match(skip, /color:\s*var\(--color-white\);/);
  assert.match(skipFoco, /outline:\s*2px solid var\(--color-white\);/);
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

test("delta (05/12): as classes mortas e o que só elas usavam saíram do CSS, e nada em src/ as usa", () => {
  for (const nome of [".photo-treat", ".flash-value", ".bg-gradient-brand", "@keyframes flash-bg", "--color-veu-foto", "--color-realce", "--gradient-brand"]) {
    assert.ok(!css.includes(nome), `${nome} continua no globals.css`);
  }
  const usos = fontes(RAIZ).filter((p) => /(?<![\w-])(photo-treat|flash-value|bg-gradient-brand|veu-foto|gradient-brand)(?![\w-])/.test(fonteSemComentarios(readFileSync(p, "utf8"))));
  assert.deepEqual(usos, []);
});
