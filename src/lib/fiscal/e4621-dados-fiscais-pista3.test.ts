/*
  Pista 3 (mordida do #4621, E1460 fatia 2, 12/12): travas para os mutantes que os testes do PR deixavam vivos.
   P3-E1 com os dados gravados, TODOS os recibos à espera saem pela porta com registo (a linha da fila fecha e a
         pendência volta a zero) — não só o primeiro, nem pela porta sem registo;
   P3-E2 sem nenhum recibo à espera, a contagem é 0 (null fica só para a leitura que falha);
   P3-S1 a fiação: a conta não cai se a contagem lançar; o dono com documento também vê a contagem; a tela mostra a
         pendência.
  Corre o módulo REAL da emissão no arnês e1460-harness (banco falso).
  Roda: node --test src/lib/fiscal/e4621-dados-fiscais-pista3.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1460-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const emitirMod = (await import("./emitir.ts")) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
const emitirDoPagamentoComRegistro = emitirMod.emitirDoPagamentoComRegistro as (id: string) => Promise<{ ok: boolean; motivo?: string }>;
const emitirRecibosAEspera = emitirMod.emitirRecibosAEsperaDosDadosFiscais as (dono: string) => Promise<number>;
const contar = emitirMod.recibosAEsperaDosDadosFiscais as unknown as (admin: unknown, dono: string) => Promise<number | null>;

type Linha = Record<string, unknown>;
const g = globalThis as unknown as { __e1460Admin?: unknown; __e1460Conteudos?: unknown[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const PG = "e0e0e0e0-0000-4000-8000-000000000001";
const PG_CAUCAO = "e0e0e0e0-0000-4000-8000-000000000002";
const CPF_OK = "52998224725";

let db: ReturnType<typeof criarBanco>;
beforeEach(() => {
  const imovel = { owner_id: DONO, title: "Apto Centro", address: "Centro", exact_address: "Rua A, 1", city: "Recife", state: "PE" };
  const pg = (id: string, tipo: string) => ({
    id, contrato_id: C, bloco_id: null, tipo, parte: 1, valor: 2000, forma: "pix", data_pagamento: "2026-12-01", confirmado_pelo_inquilino: true, anulado_em: null, encargos: [],
    contrato_blocos: { numero_bloco: 1, meses: 1, inicio: "2026-12-01", fim: "2026-12-31" },
    contratos: { aluguel_mensal: 2000, prazo_total_dias: 30, properties: imovel },
  });
  db = criarBanco({
    contratos: [{ id: C, tenant_id: MORADOR, property_id: "im1", properties: imovel }],
    profiles: [
      { id: DONO, full_name: "Dono Teste", cpf: null, cnpj: null, person_type: "pf", company_name: null, cpf_representante: null, email: "dono@teste.invalid" },
      { id: MORADOR, full_name: "Morador Teste", cpf: CPF_OK, cnpj: null, person_type: "pf", email: "morador@teste.invalid" },
    ],
    pagamentos_bloco: [pg(PG, "aluguel"), pg(PG_CAUCAO, "caucao")],
    documentos_fiscais: [],
    documentos_falhas: [],
  });
  g.__e1460Admin = db.admin;
  g.__e1460Conteudos = [];
});

test("P3-E1 com os dados gravados, os DOIS recibos à espera saem e as linhas da fila fecham", async () => {
  await emitirDoPagamentoComRegistro(PG);
  await emitirDoPagamentoComRegistro(PG_CAUCAO);
  assert.equal(await contar(db.admin, DONO), 2);
  (db.banco.profiles.find((p) => p.id === DONO) as Linha).cpf = CPF_OK;
  assert.equal(await emitirRecibosAEspera(DONO), 2);
  assert.ok((db.banco.documentos_falhas as Linha[]).every((f) => f.resolvido_em), "as duas linhas fecham");
  assert.equal(await contar(db.admin, DONO), 0, "a pendência volta a zero");
});

test("P3-E2 sem nenhum recibo à espera, a contagem é 0 (null só quando a leitura falha)", async () => {
  assert.equal(await contar(db.admin, DONO), 0);
});

test("P3-S1 a conta não cai se a contagem lançar; com documento também conta; a tela mostra a pendência", () => {
  const acoes = readFileSync("src/lib/data/perfil-actions.ts", "utf8");
  const ler = acoes.slice(acoes.indexOf("export async function getMeuDocumento"));
  const corpo = ler.slice(0, ler.indexOf("\n}\n"));
  assert.match(corpo, /recibosAEsperaDosDadosFiscais\(admin, user\.id\)\.catch\(\(\) => null\)/);
  assert.match(corpo, /\n    recibosAEsperaDosDados,\n  \};/);
  const tela = readFileSync("src/components/account/conta-secoes.tsx", "utf8");
  assert.match(tela, /\{textoPendenciaDadosFiscais\(doc\.recibosAEsperaDosDados\) && \(\s*<p[^>]*data-testid="dados-fiscais-pendencia"/);
});
