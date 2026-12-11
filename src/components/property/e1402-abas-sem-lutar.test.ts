/*
  E1402 (Pista 3, 11/12) — a conferência do E781 (rolar de novo até a seção tocada, para o layout que muda ao carregar)
  não pode lutar com a rolagem de quem usa a página: se a pessoa rolou depois do toque (roda, toque, teclado, ou a página
  já não está onde a aba a deixou), as conferências que faltam são canceladas. Trava E2E: t88 "E1402".
  Roda: node --experimental-strip-types --test src/components/property/e1402-abas-sem-lutar.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aPessoaRolou, alvoDaRolagem } from "../../lib/imovel/abas-conferencia.ts";

test("a página no caminho da rolagem da aba (deslizando, ou já no alvo): a conferência segue", () => {
  const deixada = { de: 0, alvo: 4576 };
  assert.equal(aPessoaRolou({ deixada, agora: 4576 }), false, "no alvo");
  assert.equal(aPessoaRolou({ deixada, agora: 2300 }), false, "a meio do deslize suave");
  assert.equal(aPessoaRolou({ deixada, agora: 4578 }), false, "2 px de arredondamento não contam");
  // Pista 3 (re-mordida do #4545): a folga é de 2 px para os DOIS lados — 2 px aquém da partida também é arredondamento.
  assert.equal(aPessoaRolou({ deixada: { de: 4576, alvo: 4576 }, agora: 4574 }), false, "2 px aquém não contam");
  assert.equal(aPessoaRolou({ deixada: null, agora: 900 }), false, "sem toque na aba, nada a conferir");
});

test("a página fora do caminho (para lá do alvo ou para trás de onde estava): a pessoa rolou, a conferência para", () => {
  assert.equal(aPessoaRolou({ deixada: { de: 4576, alvo: 4576 }, agora: 3676 }), true);
  assert.equal(aPessoaRolou({ deixada: { de: 0, alvo: 4576 }, agora: 6000 }), true);
  assert.equal(aPessoaRolou({ deixada: { de: 4000, alvo: 4576 }, agora: 3990 }), true);
  // Pista 3 (mordida do #4545): a folga é só a do arredondamento (2 px) — 3 px além do alvo, ou aquém da partida, já é a pessoa.
  assert.equal(aPessoaRolou({ deixada: { de: 4576, alvo: 4576 }, agora: 4579 }), true);
  assert.equal(aPessoaRolou({ deixada: { de: 4576, alvo: 4576 }, agora: 4573 }), true);
  assert.equal(aPessoaRolou({ deixada: { de: 0, alvo: 4576 }, agora: 4579 }), true);
});

test("o alvo fica dentro do que a página deixa rolar", () => {
  assert.equal(alvoDaRolagem(100, 500, 9000), 600);
  assert.equal(alvoDaRolagem(8800, 900, 9000), 9000);
  assert.equal(alvoDaRolagem(100, -500, 9000), 0);
});

const f = readFileSync(new URL("./nav-secoes.tsx", import.meta.url), "utf8");
test("a conferência confere a regra antes de rolar e guarda o caminho da rolagem", () => {
  const conferir = f.slice(f.indexOf("const conferir = () =>"), f.indexOf("trava.current = window.setTimeout(conferir, 350);\n  }"));
  assert.match(conferir, /aPessoaRolou\(\{ deixada: deixada\.current, agora: window\.scrollY \}\)/);
  assert.ok(conferir.indexOf("aPessoaRolou") < conferir.indexOf("ir()"), "confere antes de rolar de novo");
  assert.match(f, /deixada\.current = \{ de: window\.scrollY, alvo: window\.scrollY \}/);
});

test("Pista 3: a rolagem da aba é instantânea e a página é guardada DEPOIS de rolar (sem deslize que anule outra rolagem)", () => {
  const ir = f.slice(f.indexOf("const ir = () =>"), f.indexOf("    ir();\n"));
  assert.match(ir, /behavior: "instant"/);
  assert.doesNotMatch(ir, /behavior: "(auto|smooth)"/);
  assert.ok(ir.indexOf("window.scrollTo(") < ir.indexOf("deixada.current ="), "guarda onde ficou depois de rolar");
});

test("roda, toque e teclado da pessoa cancelam as conferências que faltam", () => {
  for (const ev of ["wheel", "touchstart", "keydown"]) assert.match(f, new RegExp(`addEventListener\\("${ev}", pararConferencia`), ev);
});
