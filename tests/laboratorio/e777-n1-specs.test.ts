import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// E744 (decisão do chat principal, E777): com 1 mês o total do período também é "R$ Y em 1 mês"; t262/t703 acompanham.
const ler = (f: string) => readFileSync(f, "utf8");
test("t262 espera o total em 1 mês na barra e no cartão lateral", () => {
  const s = ler("tests/e2e/specs/t262-detalhe-imovel-41.spec.ts");
  // Asserção alterada (I3 regra final, ORDEM-DUET-2004): o total de 1 mês é o "Total por 1 mês (estadia mínima)" do cartão
  // (antes: "R$ Y em 1 mês"), na barra e no cartão lateral.
  // Asserção alterada (A20, 16/12): a barra e a caixa do anúncio dizem "Valor por 1 mês" (o "Total" fica para o total da
  // estadia com as limpezas, logo por baixo).
  assert.match(s, /const TOTAL_1_MES = \/Valor por 1 mês: R/);
  assert.match(s, /barra-total-estadia"\)\)\.toHaveText\(TOTAL_1_MES\)/);
  assert.match(s, /cartao-lateral-estadia"\)\)\.toHaveText\(TOTAL_1_MES\)/);
  assert.doesNotMatch(s, /await expect\(estadia\)\.toHaveCount\(0\)/);
});
// Asserção alterada (4420 delta 2, ORDEM-DUET-2006): Meus anúncios diz o total da página ("Total por 1 mês (estadia mínima)").
test("t703 espera a linha 'Total por 1 mês (estadia mínima)'", () => {
  assert.match(ler("tests/e2e/specs/t703-e254-estadia-minima.spec.ts"), /Total por 1 mês \\\(estadia mínima\\\)\/\)\)\.toHaveCount\(1\)/);
});
test("t132 lê o aviso do anúncio de exemplo pelo texto atual", () => {
  assert.match(ler("tests/e2e/specs/t132-solicitar-reserva.spec.ts"), /anúncio é de exemplo/);
  assert.match(ler("src/app/(public)/imoveis/[id]/property-detail.tsx"), /Este anúncio é de exemplo/);
});
