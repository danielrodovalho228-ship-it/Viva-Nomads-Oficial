/*
  E1261 PR 1 — a leitura do comprovante de cada item do desconto (PRONTIDAO-E1261-PR1-v4, secção 2.8: "a rota protegida do
  comprovante só conhece a devolução; o comprovante do item precisa da mesma regra de leitura: o dono, o morador do contrato
  e a equipe"). A mesma rota, a mesma regra (podeLerComprovante), o mesmo link assinado; o item lê-se pelo servidor, pelo
  caminho — nunca pelo RLS da tabela.
  Roda: node --test src/lib/caucao/e1261-comprovante-do-item.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");

test("a rota protegida do comprovante também entrega o comprovante de um item do desconto, pela mesma regra de leitura", () => {
  const r = ler("src/app/api/protegido/comprovante-devolucao/route.ts");
  assert.match(r, /admin\s*\.from\("caucao_desconto_itens"\)[\s\S]*\.eq\("comprovante_path", v\.caminho\)/, "o item lê-se pelo servidor, pelo caminho");
  const iAcerto = r.indexOf('from("caucao_acertos")');
  const iItem = r.indexOf('from("caucao_desconto_itens")');
  const iRegra = r.indexOf("podeLerComprovante(");
  assert.ok(iAcerto > 0 && iItem > iAcerto && iRegra > iItem, "o acerto primeiro, depois o item; a regra vale para os dois");
  assert.equal((r.match(/podeLerComprovante\(/g) ?? []).length, 1, "uma regra só");
});
