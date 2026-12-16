/*
  Pista 3, mordida do #4603 (Proposta e contrato, fatia 1), o servidor. Carrega o propostas-actions.ts REAL sobre o banco
  falso (e4603-harness/loader.mjs troca só a sessão, o cliente de serviço, o cache e os avisos) e mata os mutantes que o
  P9 (estático) deixava vivos:
    R1  reenviar a expirada abre com os termos da versão VIGENTE dela (não outra versão; todos os campos da linha);
    R2  a entrada que já passou troca pela da montagem; a que ainda vem fica;
    R3  só a expirada deste interessado e deste dono: outra candidatura, outro dono ou outro estado = o anúncio;
    R4  `de` que não é um id não chega ao banco (no banco real, o uuid inválido rebenta a página);
    R5  a falha na leitura da versão lança (error.tsx), nunca abre com o anúncio calado;
    R6  o pedido traz os ocupantes da candidatura.
  Roda: node --test src/lib/propostas/e4603-reenvio-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
import { hojeBR } from "../utils.ts";

register(pathToFileURL("src/lib/propostas/e4603-harness/loader.mjs"));
const A = await import("../data/propostas-actions.ts");

const DONO = "aaaaaaaa-0000-4000-8000-000000000001";
const OUTRO_DONO = "aaaaaaaa-0000-4000-8000-000000000009";
const INQ = "bbbbbbbb-0000-4000-8000-000000000002";
const LEAD = "cccccccc-0000-4000-8000-000000000003";
const OUTRO_LEAD = "cccccccc-0000-4000-8000-000000000008";
const IM = "dddddddd-0000-4000-8000-000000000004";
const P = "eeeeeeee-0000-4000-8000-000000000005";

const somaDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
const versao = (n: number, o: { valor: number; entrada: string; descontoPct?: number }) => ({
  id: `ffffffff-0000-4000-8000-00000000000${n}`, proposta_id: P, versao: n, autor: n % 2 ? "owner" : "tenant",
  valor_base: o.valor, desconto_pct: o.descontoPct ?? 0, desconto_valor: 0, motivo_desconto: null, desconto_estadia_pct: 0, valor_mensal: o.valor,
  meses: 3, dias: 90, data_entrada: o.entrada, condominio: 400, consumo: 150, limpezas_mes: 0, limpezas_pacote: null, valor_limpeza: 0,
  taxa_pet: 0, limpeza_unica: 220, pessoas: 2, total_mensal: 0, total_contrato: 0, mensagem: null, criada_em: "2026-12-01T10:00:00Z", forma_pagamento: null,
});

function banco(o: { proposta?: Record<string, unknown>; versoes?: unknown[] } = {}) {
  const db = criarBanco({
    leads: [{ id: LEAD, owner_id: DONO, tenant_id: INQ, property_id: IM, status: "new", inicio_desejado: null, fim_desejado: null, qtd_ocupantes: 2 }],
    properties: [{ id: IM, owner_id: DONO, status: "active", title: "Apto", monthly_price: 3000, min_period_days: 30, max_period_days: 180, max_guests: 3, condo_fee: 0, utilities_mode: "fixed", utilities_estimate: 0, prep_fee: 0, checkout_cleaning_enabled: false, checkout_cleaning_fee: 0, limpeza_estadia: null, negociacao: null, pets_allowed: false, pets_regras: null, detalhes_anuncio: null }],
    propostas: [{ id: P, lead_id: LEAD, owner_id: DONO, tenant_id: INQ, property_id: IM, status: "expirada", versao_atual: 2, ...(o.proposta ?? {}) }],
    proposta_versoes: (o.versoes as never) ?? [versao(1, { valor: 2600, entrada: somaDias(20) }), versao(2, { valor: 2800, entrada: somaDias(20), descontoPct: 5 })],
  });
  (globalThis as { __e4603?: unknown }).__e4603 = { user: { id: DONO }, admin: db.admin };
  return db;
}

test("R1 reenviar a expirada abre com os termos da versão vigente dela", async () => {
  banco();
  const d = await A.dadosNovaProposta(LEAD, P);
  assert.ok(d);
  assert.equal(d.termos.valorBase, 2800, "a versão 2 (vigente), não a 1");
  assert.equal(d.termos.descontoPct, 5);
  assert.equal(d.termos.dias, 90);
  assert.equal(d.termos.condominio, 400);
  assert.equal(d.termos.limpezaUnica, 220);
  assert.equal(d.termos.dataEntrada, somaDias(20), "a entrada que ainda vem fica");
});

test("R2 a entrada da expirada que já passou troca pela da montagem (amanhã, sem data pedida)", async () => {
  banco({ versoes: [versao(1, { valor: 2600, entrada: "2026-01-10" }), versao(2, { valor: 2800, entrada: "2026-01-10" })] });
  const d = await A.dadosNovaProposta(LEAD, P);
  assert.ok(d);
  assert.equal(d.termos.valorBase, 2800);
  assert.ok(d.termos.dataEntrada > hojeBR(), d.termos.dataEntrada);
});

test("R3 só a expirada deste interessado e deste dono: o resto abre com o anúncio", async () => {
  for (const proposta of [{ status: "enviada" }, { lead_id: OUTRO_LEAD }, { owner_id: OUTRO_DONO }]) {
    banco({ proposta });
    const d = await A.dadosNovaProposta(LEAD, P);
    assert.ok(d);
    assert.equal(d.termos.valorBase, 3000, JSON.stringify(proposta));
  }
  banco();
  assert.equal((await A.dadosNovaProposta(LEAD, null))?.termos.valorBase, 3000, "sem `de`, o anúncio");
});

test("R4 `de` que não é um id não chega ao banco", async () => {
  const db = banco();
  db.falhas.add("propostas:select");
  const d = await A.dadosNovaProposta(LEAD, "lixo");
  assert.equal(d?.termos.valorBase, 3000);
});

test("R5 a falha na leitura da versão lança, nunca abre com o anúncio calado", async () => {
  const db = banco();
  db.falhas.add("proposta_versoes:select");
  await assert.rejects(() => A.dadosNovaProposta(LEAD, P), /Não foi possível ler a proposta expirada/);
  const db2 = banco();
  db2.falhas.add("propostas:select");
  await assert.rejects(() => A.dadosNovaProposta(LEAD, P), /Não foi possível ler a proposta expirada/);
});

test("R6 o pedido traz os ocupantes da candidatura", async () => {
  banco();
  assert.deepEqual((await A.dadosNovaProposta(LEAD, null))?.pedido, { inicio: null, fim: null, ocupantes: 2 });
});
