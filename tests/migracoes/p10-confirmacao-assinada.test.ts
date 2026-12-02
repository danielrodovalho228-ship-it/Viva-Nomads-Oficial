/*
  P10 (E1284; ORDENS-DUET 1608, 1609 e 1625) — a metade estática da trava (a executada é a t1833): o estado das políticas
  no repositório que sustenta a garantia "não existe pagamento por confirmar num contrato sem as duas assinaturas".
    Q1  a última definição da política de inserção do dono exige as duas assinaturas;
    Q2  contratos só tem a política de leitura das partes: nenhuma parte atualiza o contrato (uma assinatura não se desfaz);
    Q3  pagamentos_bloco tem só as três políticas conhecidas (ler, o dono regista, o morador confirma) — uma política nova
        que deixe inserir ou confirmar por outro caminho obriga a rever esta garantia (e a t1833).
  Roda: node --test tests/migracoes/p10-confirmacao-assinada.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { estadoDoRepositorio } from "../../scripts/migracoes/base-declarada.mjs";
import { ultimaDefinicao } from "../e2e/fixtures/prova-p10.ts";

const politicas = [...(estadoDoRepositorio({ extras: ["supabase/lab/alinhar-producao.sql"] }).politicas as Map<string, unknown>).keys()];

test("Q1 — a última definição da política do dono exige as duas assinaturas", () => {
  const d = ultimaDefinicao("proprietário registra recebimento");
  assert.match(d.sql, /c\.assinado_proprietario_em is not null/);
  assert.match(d.sql, /c\.assinado_inquilino_em is not null/);
  assert.ok(d.arquivo >= "0379", `a última definição é a da 0379 ou mais nova (${d.arquivo})`);
});

test("Q2 — contratos só tem a política de leitura das partes: ninguém autenticado muda as assinaturas", () => {
  assert.deepEqual(politicas.filter((p) => p.startsWith("politica:contratos.")), ['politica:contratos."contrato visível às partes"']);
  assert.match(ultimaDefinicao("contrato visível às partes").sql, /for select/);
});

test("Q3 — pagamentos_bloco tem só as três políticas conhecidas", () => {
  assert.deepEqual(politicas.filter((p) => p.startsWith("politica:pagamentos_bloco.")).sort(), [
    'politica:pagamentos_bloco."inquilino confirma pagamento"',
    'politica:pagamentos_bloco."pagamento visível às partes"',
    'politica:pagamentos_bloco."proprietário registra recebimento"',
  ]);
  assert.match(ultimaDefinicao("inquilino confirma pagamento").sql, /for update/);
});
