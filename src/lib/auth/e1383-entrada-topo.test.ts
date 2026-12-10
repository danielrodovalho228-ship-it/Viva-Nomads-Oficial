/*
  E1383 (classe C, observação do Daniel no uso real): na entrada por código, a 499×760, o logo ficava em y=100 e o título
  em y=197 — um vão branco por cima. Causa: abaixo do lg, a coluna do formulário centrava o conteúdo na vertical; o
  passo do código é curto, e o centramento empurrava tudo para baixo. O mockup aprovado (MOCKUP-E1311-login-02-codigo-
  mobile) tem o conteúdo ancorado em cima (logo a ~52–58 px do topo; do logo ao título ~65 px, como a tela real): é
  desvio de fidelidade, e a tela corrige-se para o mockup.
  Regra da família de entrada (/auth: e-mail, código, senha, cadastro; /auth/reset; /auth/pronto), abaixo do lg: o vão
  de cima é o acolchoamento + no MÁXIMO a sobra que leva o logo a 56 px do topo (ESPACO_TOPO_*); o resto da folga vai
  para baixo. Sem folga (o passo do e-mail que enche a tela, E1314), nada muda. No computador (lg), como antes.
  Roda: node --test src/lib/auth/e1383-entrada-topo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ESPACO_BASE_ENTRADA, ESPACO_TOPO_PORTA, ESPACO_TOPO_TELA_SIMPLES, LOGO_TOPO_ENTRADA } from "./porta-visual.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const PORTA = ler("src/app/auth/page.tsx");
const RESET = ler("src/app/auth/reset/page.tsx");
const PRONTO = ler("src/app/auth/pronto/page.tsx");

const px = (cls: string, prefixo: string) => {
  const m = cls.split(/\s+/).find((c) => c.startsWith(prefixo));
  return m ? Number(m.slice(prefixo.length)) * 4 : null;
};

test("T1: o logo para a 56 px do topo — acolchoamento + teto do vão, em cada largura", () => {
  assert.equal(LOGO_TOPO_ENTRADA, 56);
  // /auth: py-2 (8) abaixo do sm, sm:p-12 (48) do sm ao lg.
  assert.equal(8 + px(ESPACO_TOPO_PORTA, "max-h-")!, LOGO_TOPO_ENTRADA);
  assert.equal(48 + px(ESPACO_TOPO_PORTA, "sm:max-h-")!, LOGO_TOPO_ENTRADA);
  // /auth/reset e /auth/pronto: p-6 (24) em toda largura abaixo do lg.
  assert.equal(24 + px(ESPACO_TOPO_TELA_SIMPLES, "max-h-")!, LOGO_TOPO_ENTRADA);
  for (const c of [ESPACO_TOPO_PORTA, ESPACO_TOPO_TELA_SIMPLES, ESPACO_BASE_ENTRADA]) {
    const k = c.split(/\s+/);
    assert.ok(k.includes("grow"), `${c}: cresce só na folga`);
    assert.ok(k.includes("lg:hidden"), `${c}: o computador fica como antes`);
  }
  assert.ok(!ESPACO_BASE_ENTRADA.includes("max-h"), "o resto da folga vai para baixo, sem teto");
});

test("T2: /auth — a coluna empilha vão de cima, formulário e vão de baixo; centrada só no lg", () => {
  assert.match(
    PORTA,
    /className=\{`flex min-w-0 flex-col items-center px-4 py-2 sm:p-12 lg:justify-center \$\{FUNDO_FORMULARIO_PORTA\} \$\{FUNDO_FORMULARIO_PORTA_COMPUTADOR\}`\} data-testid="porta-formulario">\s*<div aria-hidden className=\{ESPACO_TOPO_PORTA\} \/>\s*<div className="w-full max-w-md">/,
  );
  assert.match(PORTA, /<div aria-hidden className=\{ESPACO_BASE_ENTRADA\} \/>\s*<\/div>\s*<\/div>\s*\);\s*\}/);
  assert.doesNotMatch(PORTA, /data-testid="porta-formulario"[^>]*items-center justify-center/);
});

test("T3: /auth/reset e /auth/pronto — a mesma regra, com o acolchoamento delas", () => {
  for (const [nome, s] of [["reset", RESET], ["pronto", PRONTO]] as const) {
    assert.match(s, /<div className="flex min-h-screen flex-col items-center p-6 lg:justify-center">\s*<div aria-hidden className=\{ESPACO_TOPO_TELA_SIMPLES\} \/>\s*<div className="w-full max-w-md/, nome);
    assert.match(s, /<div aria-hidden className=\{ESPACO_BASE_ENTRADA\} \/>\s*<\/div>\s*\);/, nome);
    assert.doesNotMatch(s, /min-h-screen items-center justify-center/, nome);
  }
});
