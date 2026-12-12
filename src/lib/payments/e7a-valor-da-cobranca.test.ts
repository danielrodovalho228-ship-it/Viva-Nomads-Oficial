/*
  Ponto 7a do coordenador (ordem do Gerente): o valor de cada cobrança da taxa regista-se à CRIAÇÃO, em
  cobrancas_fechamento.valor (0394). Os valores antigos recuperam-se SÓ DE LEITURA junto do fornecedor (Asaas, GET
  /payments/{id}): nada se cria nem se muda lá fora, e cá dentro só se preenche o valor que falta (nunca se troca um).
  É a fonte que destrava a linha da taxa no cartão do dinheiro do proprietário (o cartão não se constrói aqui).
  Roda: node --test src/lib/payments/e7a-valor-da-cobranca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const existe = (p: string) => existsSync(new URL(`../../../${p}`, import.meta.url));
const semComentario = (s: string) => s.replace(/--.*$/gm, "");
const MIG = "supabase/migrations/0394_valor_da_cobranca_e7a.sql";

test("V1: a 0394 dá à cobrança o valor e a origem dele, não negativo, e o valor gravado não muda", () => {
  assert.ok(existe(MIG), MIG);
  const sql = semComentario(ler(MIG));
  assert.match(sql, /alter table public\.cobrancas_fechamento add column if not exists valor numeric\(12,2\)/);
  assert.match(sql, /alter table public\.cobrancas_fechamento add column if not exists valor_origem text/);
  assert.match(sql, /check \(valor is null or valor >= 0\)/);
  assert.match(sql, /check \(valor_origem is null or valor_origem in \('criacao', 'fornecedor'\)\)/);
  assert.match(sql, /check \(\(valor is null\) = \(valor_origem is null\)\)/);
  assert.match(sql, /if old\.valor is not null and new\.valor is distinct from old\.valor then/);
  assert.match(sql, /before update of valor, valor_origem on public\.cobrancas_fechamento/);
});

test("V2: aplicar-0394 idempotente, regista-se; o rollback tira o gatilho, a função e as colunas", () => {
  const ap = ler("supabase/producao/aplicar-0394.sql");
  assert.match(ap, /^begin;$/m);
  assert.match(ap, /^commit;$/m);
  assert.ok(ap.includes(semComentario(ler(MIG)).trim()), "o aplicar contém a migração");
  assert.match(ap, /select '20261212000394', '0394_valor_da_cobranca_e7a'\s+where not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000394'\);/);
  const rb = ler("supabase/producao/rollback/0394_rollback.sql");
  assert.match(rb, /drop trigger if exists cobranca_valor_imutavel on public\.cobrancas_fechamento;/);
  assert.match(rb, /drop function if exists public\.cobranca_valor_imutavel\(\);/);
  assert.match(rb, /drop column if exists valor_origem/);
  assert.match(rb, /drop column if exists valor\b/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261212000394'/);
});

test("V3: a conclusão da cobrança grava o valor com a origem 'criacao'; a do contrato e a falha não levam valor", async () => {
  const { dadosDaConclusao } = await import("../data/fechamento-conclusao.ts");
  assert.deepEqual(dadosDaConclusao("comissao", "pay_123", 384), { externo_id: "pay_123", valor: 384, valor_origem: "criacao" });
  assert.deepEqual(dadosDaConclusao("comissao", "sem_comissao", 0), { externo_id: "sem_comissao", valor: 0, valor_origem: "criacao" });
  assert.deepEqual(dadosDaConclusao("contrato", "doc_1", 999), { externo_id: "doc_1" });
  // Valor desconhecido ou inválido não se inventa: fica por recuperar.
  for (const v of [undefined, null, Number.NaN, -1]) assert.deepEqual(dadosDaConclusao("comissao", "pay_9", v as never), { externo_id: "pay_9" });
});

test("V4: a rota da taxa passa o valor cobrado nas duas conclusões (simulada de teste e Asaas)", () => {
  const r = ler("src/app/api/comissao/route.ts");
  assert.match(r, /await concluirFechamento\(f\.leadId, "comissao", chave, simulada\.chargeId, simulada\.platformCommission\);/);
  assert.match(r, /await concluirFechamento\(f\.leadId, "comissao", chave, result\.chargeId, result\.platformCommission\);/);
  const s = ler("src/lib/data/fechamento-servidor.ts");
  assert.match(s, /\.update\(dadosDaConclusao\(tipo, externoId, valor\)\)/);
});

// ─── Recuperação dos valores antigos, só de leitura junto do fornecedor ─────────────────────────────────────────────
const linhas = () => [
  { lead_id: "l1", tipo: "comissao", externo_id: "pay_a", valor: null, valor_origem: null },
  { lead_id: "l2", tipo: "comissao", externo_id: "pay_b", valor: 250, valor_origem: "criacao" },
  { lead_id: "l3", tipo: "comissao", externo_id: "sem_comissao", valor: null, valor_origem: null },
  { lead_id: "l4", tipo: "comissao", externo_id: "teste_x1", valor: null, valor_origem: null },
  { lead_id: "l5", tipo: "comissao", externo_id: "demo_x2", valor: null, valor_origem: null },
  { lead_id: "l6", tipo: "comissao", externo_id: null, valor: null, valor_origem: null },
  { lead_id: "l7", tipo: "contrato", externo_id: "doc_1", valor: null, valor_origem: null },
  { lead_id: "l8", tipo: "comissao", externo_id: "pay_c", valor: null, valor_origem: null },
];

test("V5: sem --gravar não escreve nada e conta o que faria; o fornecedor só é LIDO", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const banco = criarBanco({ cobrancas_fechamento: linhas() });
  const lidos: string[] = [];
  const r = await recuperarValoresDasCobrancas(banco.admin as never, async (id) => (lidos.push(id), id === "pay_a" ? 384.5 : null), { gravar: false });
  assert.deepEqual(lidos, ["pay_a", "pay_c"], "só as cobranças reais do Asaas sem valor");
  assert.deepEqual(r, { semValor: 6, lidasNoFornecedor: 2, recuperadas: 1, semResposta: 1, semFornecedor: 3, gravadas: 0 });
  assert.equal(banco.banco.cobrancas_fechamento.find((l) => l.lead_id === "l1")!.valor, null, "simulação: nada muda");
});

test("V6: com --gravar preenche só o que falta, com a origem 'fornecedor'; nunca troca um valor já registado", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const banco = criarBanco({ cobrancas_fechamento: linhas() });
  const r = await recuperarValoresDasCobrancas(banco.admin as never, async (id) => (id === "pay_a" ? 384.5 : id === "pay_b" ? 999 : null), { gravar: true });
  assert.equal(r.gravadas, 1);
  const t = banco.banco.cobrancas_fechamento;
  assert.deepEqual(t.find((l) => l.lead_id === "l1"), { lead_id: "l1", tipo: "comissao", externo_id: "pay_a", valor: 384.5, valor_origem: "fornecedor" });
  assert.equal(t.find((l) => l.lead_id === "l2")!.valor, 250, "o valor registado à criação fica");
  for (const id of ["l3", "l4", "l5", "l6", "l7", "l8"]) assert.equal(t.find((l) => l.lead_id === id)!.valor, null, id);
});

test("V7: a leitura do fornecedor é um GET, e o valor só vale se for número não negativo", async () => {
  const { valorDoPagamento } = await import("./recuperar-valores.ts");
  assert.equal(valorDoPagamento({ value: 384.5 }), 384.5);
  assert.equal(valorDoPagamento({ value: "120.00" }), 120);
  for (const v of [{}, { value: -3 }, { value: "x" }, null, { value: Number.POSITIVE_INFINITY }]) assert.equal(valorDoPagamento(v), null, JSON.stringify(v));
  const s = ler("scripts/cobrancas/recuperar-valores.ts");
  assert.match(s, /fetch\(`\$\{base\}\/payments\/\$\{encodeURIComponent\(id\)\}`, \{ method: "GET"/);
  assert.doesNotMatch(s, /method: "(POST|PUT|DELETE|PATCH)"/);
  assert.doesNotMatch(s, /console\.log\([^)]*(externo_id|valor\b|lead_id)/, "o script só imprime contagens");
});

test("V8: corrida — o valor registado entre a leitura e a escrita fica (a escrita só preenche o que ainda falta)", async () => {
  const { recuperarValoresDasCobrancas } = await import("./recuperar-valores.ts");
  const banco = criarBanco({ cobrancas_fechamento: [{ lead_id: "l1", tipo: "comissao", externo_id: "pay_a", valor: null, valor_origem: null }] });
  banco.antesDe("cobrancas_fechamento", "update", (b) => Object.assign(b.cobrancas_fechamento[0], { valor: 400, valor_origem: "criacao" }));
  const r = await recuperarValoresDasCobrancas(banco.admin as never, async () => 384.5, { gravar: true });
  assert.equal(r.gravadas, 0);
  assert.deepEqual(banco.banco.cobrancas_fechamento[0], { lead_id: "l1", tipo: "comissao", externo_id: "pay_a", valor: 400, valor_origem: "criacao" });
});
