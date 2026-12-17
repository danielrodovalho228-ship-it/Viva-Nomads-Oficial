/*
  Grupo C do laboratório (t118, coordenador 16/12): a /para-proprietarios diz "Contrato digital e recibo de aluguel" e
  "cada pagamento confirmado gera o recibo de aluguel" — a regra do Gerente de 13/12 (o aluguel não é serviço; o
  documento de cada pagamento ao proprietário é o RECIBO DE ALUGUEL, o mesmo nome que o servidor emite, recibo_aluguel).
  A t118 proíbe "aluguel" e reprovava a página. Quem se adapta é a varredura: uma exceção NOMEADA e ESTREITA, só para o
  nome do documento ("recibo de aluguel"), como a da caução (E1119). "aluguel" em qualquer outro texto, e qualquer outro
  termo, continuam reprovados.
  Roda: node --test --experimental-strip-types src/lib/gc-t118-recibo-de-aluguel.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { achadosNoTexto, achadosNasMetas, NOME_RECIBO_DE_ALUGUEL } from "./varredura-texto.ts";

const aluguel = (achados: string[]) => achados.filter((a) => a.includes('"aluguel"'));

test("GC-T118-1: o nome do documento decidido (recibo de aluguel) não é achado de 'aluguel'", () => {
  assert.equal(NOME_RECIBO_DE_ALUGUEL, "recibo de aluguel");
  for (const t of ["Contrato digital e recibo de aluguel", "Assine tudo digitalmente; cada pagamento confirmado gera o recibo de aluguel", "O Recibo de aluguel"]) {
    assert.deepEqual(aluguel(achadosNoTexto(`Para proprietários. ${t}. Sem mensalidade.`)), [], t);
  }
  assert.deepEqual(aluguel(achadosNasMetas(["Contrato digital e recibo de aluguel."])), []);
});

test("GC-T118-2: fora do nome do documento, 'aluguel' continua reprovado — também ao lado dele", () => {
  assert.equal(aluguel(achadosNoTexto("Receba o aluguel todo mês.")).length, 1);
  assert.equal(aluguel(achadosNoTexto("Gera o recibo de aluguel e cobra o aluguel em dia.")).length, 1);
  assert.equal(aluguel(achadosNoTexto("O recibo do aluguel.")).length, 1, "outra redação não é o nome do documento");
  assert.equal(aluguel(achadosNoTexto("Aluguéis por temporada")).length, 1);
});

test("GC-T118-3: a exceção vale só para 'aluguel' — os outros termos seguem iguais", () => {
  assert.ok(achadosNoTexto("recibo de aluguel com comissão").some((a) => a.includes('"comissão"')));
});

test("GC-T118-4 (Pista 3): o nome do documento sai TODAS as vezes que aparece (a /para-proprietarios tem-no três vezes)", () => {
  const t = "Contrato digital e recibo de aluguel. Cada pagamento gera o recibo de aluguel; o Recibo de aluguel fica na conta.";
  assert.deepEqual(aluguel(achadosNoTexto(t)), []);
  assert.equal(aluguel(achadosNoTexto(`${t} Receba o aluguel.`)).length, 1, "e o 'aluguel' solto continua reprovado");
});
