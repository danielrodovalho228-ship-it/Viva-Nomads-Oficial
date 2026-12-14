/*
  E1471 F6+, tela 17 do mockup (Garantia locatícia): a linha por contrato ("No contrato VN-…: R$ 4.100 guardados"). A
  caução diz a frase única, a da tela 16 ("Guardada na Viva"; decisão do Gerente, ronda de 14/12). A linha diz o número
  público do contrato, a soma da caução dos blocos e o estado real (estadoCaucao).
  Roda: node --test src/lib/ferramentas/f6-tela17-caucao-contrato.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { caucaoPorContrato } from "./garantia-tela.ts";
import { formatBRL } from "../utils.ts";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/garantias/garantias-client.tsx", import.meta.url), "utf8");
const l = (contratoId: string, valor: number, status: string) => ({ contratoId, valor, status });

test("G1: uma linha por contrato, com a soma dos blocos e o estado", () => {
  const r = caucaoPorContrato([l("abcdef12-0000", 2000, "A receber"), l("abcdef12-0000", 2100, "A receber"), l("99887766-1111", 1500, "Devolvida")]);
  assert.deepEqual(r.map((x) => x.contratoId), ["abcdef12-0000", "99887766-1111"]);
  // ASSERÇÃO ALTERADA (decisão do Gerente, ronda de 14/12: a frase única da caução é a da tela 16, "Guardada na Viva").
  assert.equal(r[0].texto, `No contrato VN-CT-ABCDEF12: ${formatBRL(4100)} de caução · Guardada na Viva (A receber).`);
  assert.equal(r[1].texto, `No contrato VN-CT-99887766: ${formatBRL(1500)} de caução · Guardada na Viva (Devolvida).`);
  for (const x of r) assert.doesNotMatch(x.texto, /paga direto/i);
  // O estado é o do 1º bloco (desde a 0182 a caução é do contrato; os blocos repetem o mesmo estado).
  assert.match(caucaoPorContrato([l("c1", 1, "A receber"), l("c1", 1, "Devolvida")])[0].texto, /\(A receber\)\.$/);
  assert.deepEqual(caucaoPorContrato([]), []);
});

test("G2: a tela mostra as linhas dentro do painel da caução", () => {
  assert.match(TELA, /caucaoPorContrato\(linhas\)/);
  assert.match(TELA, /data-testid="garantia-caucao-contrato"/);
});
