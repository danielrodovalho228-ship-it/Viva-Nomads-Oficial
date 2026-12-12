/*
  Pista 3 (ORDEM: morder o PR 4592, ponto 7a). Fecha os sobreviventes da recuperação dos valores antigos:
  o filtro tipo=comissao na escrita, o id do fornecedor inteiro (não só o prefixo), o texto em branco não vira 0,
  os erros de leitura e de escrita param tudo, e o script só grava com --gravar e só fala com a produção com ASAAS_ENV=production.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("P3-1: a escrita só toca a cobrança da taxa — um contrato com o mesmo externo_id fica nulo", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const banco = criarBanco({
    cobrancas_fechamento: [
      { lead_id: "l1", proposta_id: "p1", tipo: "comissao", externo_id: "pay_a", valor: null, valor_origem: null },
      { lead_id: "l2", proposta_id: "p2", tipo: "contrato", externo_id: "pay_a", valor: null, valor_origem: null },
    ],
  });
  const r = await recuperarValoresDasCobrancas(banco.admin as never, async () => 384.5, { gravar: true });
  assert.equal(r.gravadas, 1);
  const [c, k] = banco.banco.cobrancas_fechamento;
  assert.equal(c.valor, 384.5);
  assert.equal(k.valor, null);
  assert.equal(k.valor_origem, null);
});

test("P3-2: só um id inteiro do fornecedor é lido — 'pay_' seguido de outra coisa conta como sem fornecedor", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const ids = ["pay_x-y", "pay_a/../b", "pay_", "pay_ok"];
  const banco = criarBanco({ cobrancas_fechamento: ids.map((externo_id, i) => ({ lead_id: `l${i}`, proposta_id: `p${i}`, tipo: "comissao", externo_id, valor: null, valor_origem: null })) });
  const lidos: string[] = [];
  const r = await recuperarValoresDasCobrancas(banco.admin as never, async (id) => (lidos.push(id), 10), { gravar: false });
  assert.deepEqual(lidos, ["pay_ok"]);
  assert.equal(r.semFornecedor, 3);
  assert.equal(r.lidasNoFornecedor, 1);
});

test("P3-3: um valor em branco do fornecedor não vira zero", async () => {
  const { valorDoPagamento } = await import("./recuperar-valores.ts");
  for (const v of ["", "  ", "\t"]) assert.equal(valorDoPagamento({ value: v }), null, JSON.stringify(v));
});

test("P3-4: um erro de leitura do banco para tudo e não escreve nada", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const banco = criarBanco({ cobrancas_fechamento: [{ lead_id: "l1", proposta_id: "p1", tipo: "comissao", externo_id: "pay_a", valor: null, valor_origem: null }] });
  banco.falhas.add("cobrancas_fechamento:select");
  let lidas = 0;
  await assert.rejects(recuperarValoresDasCobrancas(banco.admin as never, async () => (lidas++, 1), { gravar: true }), /leitura das cobranças/);
  assert.equal(lidas, 0);
});

test("P3-5: um erro de escrita para tudo (não se conta como feita nem se segue em silêncio)", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const banco = criarBanco({ cobrancas_fechamento: [{ lead_id: "l1", proposta_id: "p1", tipo: "comissao", externo_id: "pay_a", valor: null, valor_origem: null }] });
  banco.falhas.add("cobrancas_fechamento:update");
  await assert.rejects(recuperarValoresDasCobrancas(banco.admin as never, async () => 1, { gravar: true }), /gravação de uma cobrança/);
  assert.equal(banco.banco.cobrancas_fechamento[0].valor, null);
});

test("P3-6: o script só grava com --gravar e só fala com a produção com ASAAS_ENV=production", () => {
  const s = ler("scripts/cobrancas/recuperar-valores.ts").replace(/^\s*\/\/.*$/gm, "");
  assert.match(s, /const gravar = process\.argv\.includes\("--gravar"\);/);
  assert.doesNotMatch(s, /!\s*process\.argv\.includes/);
  assert.match(s, /process\.env\.ASAAS_ENV === "production" \? "https:\/\/api\.asaas\.com\/v3" : "https:\/\/sandbox\.asaas\.com\/api\/v3"/);
  assert.doesNotMatch(s, /method:\s*"(POST|PUT|PATCH|DELETE)"/i);
});
