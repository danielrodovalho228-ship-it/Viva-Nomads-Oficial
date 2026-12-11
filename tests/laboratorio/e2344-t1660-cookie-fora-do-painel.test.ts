/*
  ORDEM-DUET-2344, item 1: a t1660 força o cookie da largura FORA do painel. Com o painel aberto, a casca
  (GravarLarguraDaTela, src/components/account/largura-e-ancora.tsx) pode montar de novo e regravar a largura certa por
  cima do valor forçado — 3 noites vermelhas no laboratório da Conta ("gravou larga, leu estreita"). A trava prende a
  ordem: o domínio sai da página aberta, a página vai a about:blank, e só depois o cookie é trocado e conferido.
  Roda: node --test tests/laboratorio/e2344-t1660-cookie-fora-do-painel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const spec = readFileSync("tests/e2e/specs/t1660-e744-conta-enderecos.spec.ts", "utf8");
const corpo = (() => {
  const i = spec.indexOf("async function forcarCookieDaTela(");
  assert.ok(i > 0, "a função forcarCookieDaTela existe");
  return spec.slice(i, spec.indexOf("\n}\n", i));
})();

test("forcarCookieDaTela sai do painel antes de trocar o cookie", () => {
  const iDominio = corpo.indexOf("new URL(page.url()).hostname");
  const iBlank = corpo.indexOf('page.goto("about:blank")');
  const iLimpa = corpo.indexOf("clearCookies({ name: COOKIE_TELA })");
  const iGrava = corpo.indexOf("addCookies(");
  assert.ok(iDominio > 0 && iBlank > iDominio, "o domínio vem da página aberta, antes de sair dela");
  assert.ok(iLimpa > iBlank && iGrava > iBlank, "o cookie só é trocado depois de sair do painel");
  assert.match(corpo, /domain: dominio/);
});

test("a força da asserção fica igual: o cookie é conferido como o teste pediu", () => {
  assert.match(corpo, /expect\(await cookieDaTela\(page\), "o cookie ficou como o teste pediu"\)\.toBe\(valor \?\? undefined\)/);
});

test("os casos que forçam o cookie continuam a ir ao endereço depois de forçar", () => {
  const usos = spec.match(/await forcarCookieDaTela\(page, [^)]+\);\n\s+await page\.goto\("\/dashboard\/conta[^"]*"/g) ?? [];
  assert.equal(usos.length, 5, "os 5 casos do cookie (1ª visita ×2, desatualizado ×2, Perfil direto)");
});
