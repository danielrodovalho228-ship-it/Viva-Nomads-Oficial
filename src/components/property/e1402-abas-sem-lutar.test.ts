/*
  E1402 (Pista 3, 11/12) — a conferência do E781 (rolar de novo até a seção tocada, para o layout que muda ao carregar)
  não pode lutar com a rolagem de quem usa a página: se a pessoa rolou depois do toque (roda, toque, teclado, ou a página
  já não está onde a aba a deixou), as conferências que faltam são canceladas. Trava E2E: t88 "E1402".
  Roda: node --experimental-strip-types --test src/components/property/e1402-abas-sem-lutar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aPessoaRolou } from "../../lib/imovel/abas-conferencia.ts";

test("a página onde a aba a deixou: a conferência segue", () => {
  assert.equal(aPessoaRolou({ deixadaEm: 4576, agora: 4576 }), false);
  assert.equal(aPessoaRolou({ deixadaEm: 4576, agora: 4578 }), false, "2 px de arredondamento não contam");
});

test("a página saiu de onde a aba a deixou (para cima ou para baixo): a pessoa rolou, a conferência para", () => {
  assert.equal(aPessoaRolou({ deixadaEm: 4576, agora: 3676 }), true);
  assert.equal(aPessoaRolou({ deixadaEm: 4576, agora: 5000 }), true);
  assert.equal(aPessoaRolou({ deixadaEm: 4576, agora: 4580 }), true);
});

const f = readFileSync(new URL("./nav-secoes.tsx", import.meta.url), "utf8");
test("a conferência confere a regra antes de rolar e guarda onde deixou a página", () => {
  const conferir = f.slice(f.indexOf("const conferir = () =>"), f.indexOf("trava.current = window.setTimeout(conferir, 350);\n  }"));
  assert.match(conferir, /aPessoaRolou\(\{ deixadaEm: deixada\.current, agora: window\.scrollY \}\)/);
  assert.ok(conferir.indexOf("aPessoaRolou") < conferir.indexOf("ir()"), "confere antes de rolar de novo");
  assert.match(f, /deixada\.current = window\.scrollY/);
});

test("roda, toque e teclado da pessoa cancelam as conferências que faltam", () => {
  for (const ev of ["wheel", "touchstart", "keydown"]) assert.match(f, new RegExp(`addEventListener\\("${ev}", pararConferencia`), ev);
});
