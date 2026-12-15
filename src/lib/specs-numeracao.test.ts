import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

// Cada spec E2E tem um número tN próprio (achado do Moacir: t107 repetido).
// Famílias antigas com sufixo (t1-a, t1-b…) ficam de fora: só vale a partir do t100.
test("nenhum número de spec E2E (t100+) se repete", () => {
  const dir = join(process.cwd(), "tests", "e2e", "specs");
  const vistos = new Map<string, string>();
  const repetidos: string[] = [];
  for (const nome of readdirSync(dir)) {
    const m = /^t(\d{3,})-/.exec(nome);
    if (!m) continue;
    const anterior = vistos.get(m[1]);
    if (anterior) repetidos.push(`t${m[1]}: ${anterior} e ${nome}`);
    else vistos.set(m[1], nome);
  }
  assert.deepEqual(repetidos, []);
});

// Uma spec renumerada fala de si com o número do arquivo (achado da Pista 3 no #4580: a t2432 ainda se
// apresentava como T2403 e criava contas `dono.t2403.…`, a etiqueta da t2403 da main). Vale a partir da
// t2400; as mais antigas ficam como estão.
test("spec t2400+ usa o número do arquivo no cabeçalho e nas contas do laboratório", () => {
  const dir = join(process.cwd(), "tests", "e2e", "specs");
  const trocados: string[] = [];
  for (const nome of readdirSync(dir)) {
    const m = /^t(\d{4,})-/.exec(nome);
    if (!m || Number(m[1]) < 2400) continue;
    const fonte = readFileSync(join(dir, nome), "utf8");
    const cabecalho = /\bT(\d{3,}) —/.exec(fonte.slice(0, 600));
    if (cabecalho && cabecalho[1] !== m[1]) trocados.push(`${nome}: cabeçalho T${cabecalho[1]}`);
    for (const [, n] of fonte.matchAll(/\.t(\d{3,})\.\$\{/g)) {
      if (n !== m[1]) trocados.push(`${nome}: conta .t${n}.`);
    }
  }
  assert.deepEqual(trocados, []);
});

// O título do `describe` também fala com o número do arquivo (achado da Pista 3 no #4796: o mutante que deixava só o
// `describe` da t2510 como "T2495 — …" passava, porque a trava acima olha o cabeçalho e as contas, não o título).
// Lê a fonte sem comentários: um `describe` comentado não conta.
test("spec t2400+ usa o número do arquivo no título de cada describe", () => {
  const dir = join(process.cwd(), "tests", "e2e", "specs");
  const trocados: string[] = [];
  for (const nome of readdirSync(dir)) {
    const m = /^t(\d{4,})-/.exec(nome);
    if (!m || Number(m[1]) < 2400) continue;
    const fonte = fonteSemComentarios(readFileSync(join(dir, nome), "utf8"));
    for (const [, n] of fonte.matchAll(/\bdescribe(?:\.\w+)*\(\s*["'`]T(\d{3,})\b/g)) {
      if (n !== m[1]) trocados.push(`${nome}: describe T${n}`);
    }
  }
  assert.deepEqual(trocados, []);
});
