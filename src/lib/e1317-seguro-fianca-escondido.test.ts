/* Roda: node --test src/lib/e1317-seguro-fianca-escondido.test.ts
  E1317 (decisão do coordenador de 04/12, ORDEM-DUET-1858): o cartão desativado "Em breve" do seguro-fiança é uma
  promessa por provar. Com a flag desligada (NEXT_PUBLIC_GARANTIDOR_DIGITAL_ATIVO ≠ "true") o cartão não se desenha em
  duração nenhuma; a etapa da garantia mostra a caução. Com a flag ligada, o cartão aparece escolhível, como hoje.
  A validação do servidor não muda.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { garantiaSelecionavel, garantiasNaEtapa, validarGarantia } from "./guarantees.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const ids = (d: number, flag: boolean) => garantiasNaEtapa(d, flag).map((g) => g.id);

test("flag desligada, 90–180 dias: nenhum seguro-fiança (nem desativado); a caução está e é escolhível", () => {
  for (const d of [90, 120, 180]) {
    const lista = garantiasNaEtapa(d, false);
    assert.deepEqual(lista.map((g) => g.id), ["caucao"], `${d} dias`);
    assert.ok(lista.every(garantiaSelecionavel), `${d} dias: tudo o que se mostra é escolhível`);
  }
});

test("flag desligada, abaixo de 90 dias: idem", () => {
  for (const d of [1, 30, 60, 89]) assert.deepEqual(ids(d, false), ["caucao"], `${d} dias`);
});

test("flag ligada, 90–180 dias: o seguro-fiança aparece escolhível (com a caução)", () => {
  for (const d of [90, 120, 180]) {
    const lista = garantiasNaEtapa(d, true);
    assert.deepEqual(lista.map((g) => g.id), ["caucao", "garantidor_digital"], `${d} dias`);
    const fianca = lista.find((g) => g.id === "garantidor_digital")!;
    assert.equal(fianca.status, "ativo");
    assert.equal(garantiaSelecionavel(fianca), true);
  }
});

test("flag ligada, fora da faixa: o seguro-fiança não aparece (a faixa de hoje manda)", () => {
  assert.deepEqual(ids(89, true), ["caucao"]);
  assert.deepEqual(ids(181, true), []);
});

test("nada do que a etapa mostra é desativado, com a flag desligada ou ligada", () => {
  for (const flag of [false, true]) for (const d of [30, 89, 90, 120, 180]) assert.ok(garantiasNaEtapa(d, flag).every(garantiaSelecionavel));
});

test("a validação do servidor não muda: seguro-fiança com a flag desligada continua recusado", () => {
  const faixa = { minDias: 90, maxDias: 180 };
  assert.equal(validarGarantia("seguro_fianca", 120, { fiancaAtiva: false, faixa }).ok, false);
  assert.equal(validarGarantia("seguro_fianca", 120, { fiancaAtiva: true, faixa }).ok, true);
  assert.equal(validarGarantia("caucao", 120, { fiancaAtiva: false, faixa }).ok, true);
});

test("a etapa da garantia lê garantiasNaEtapa e já não tem o cartão desativado", () => {
  const tela = ler("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx");
  assert.match(tela, /const ELEGIVEIS = useMemo\(\(\) => garantiasNaEtapa\(STAY_DAYS\), \[STAY_DAYS\]\);/);
  assert.doesNotMatch(tela, /garantiasElegiveis\(/);
  assert.doesNotMatch(tela, /Disponível em breve — via parceiro\. Por ora, escolha caução\./);
});

test("a flag lê-se como hoje: só \"true\" exato liga", () => {
  assert.match(ler("src/lib/guarantees.ts"), /process\.env\.NEXT_PUBLIC_GARANTIDOR_DIGITAL_ATIVO === "true"/);
  assert.match(ler("src/lib/guarantees.ts"), /export function garantiasNaEtapa\(duracaoDias: number, fiancaAtiva: boolean = GARANTIDOR_DIGITAL_ATIVO\)/);
});
