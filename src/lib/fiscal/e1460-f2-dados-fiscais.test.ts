/*
  E1460 fatia 2 — sem os dados fiscais do proprietário, não sai recibo com campos em branco; aparece uma pendência.
  Corre o módulo REAL da emissão no arnês e1460-harness (banco falso; o PDF, o registo e o e-mail são dublês que guardam
  o conteúdo).
   D1 a regra pura: nome e documento completo (CPF válido; CNPJ + razão social + CPF do representante válidos);
   D2 dono sem CPF: o recibo de aluguel NÃO sai — nada se monta, nenhum documento, motivo próprio (antes saía com
      "Não informado" e sem documento);
   D3 dono sem nome: não sai; o comprovante da caução também não;
   D4 dono PF completo e dono PJ completo: sai, com os dados dele;
   D5 a emissão parada fica na fila "Documentos com falha" com o motivo, e sai quando os dados chegam (resolve a linha);
   D6 a pendência do proprietário: conta só os recibos dele à espera dos dados; leitura que falha não inventa zero
      escondido (devolve null);
   D7 a conta mostra a pendência e, ao gravar o documento, os recibos à espera emitem-se.
  Roda: node --test src/lib/fiscal/e1460-f2-dados-fiscais.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1460-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const emitirMod = (await import("./emitir.ts")) as unknown as Record<string, (...a: unknown[]) => Promise<{ ok: boolean; motivo?: string }>>;
const { emitirDoPagamento, emitirDoPagamentoComRegistro } = emitirMod;
// Novos nesta fatia: sem eles (o código de antes), D1, D6 falham.
const puro = (await import("./dados-fiscais.ts").catch(() => null)) as typeof import("./dados-fiscais.ts") | null;
const sem = () => assert.fail("a regra dos dados fiscais não existe");
const dadosFiscaisCompletos = puro?.dadosFiscaisCompletos ?? sem;
const textoPendenciaDadosFiscais = puro?.textoPendenciaDadosFiscais ?? sem;
const MOTIVO = puro?.MOTIVO_SEM_DADOS_FISCAIS ?? "faltam os dados fiscais do proprietário";
const recibosAEsperaDosDadosFiscais = (emitirMod.recibosAEsperaDosDadosFiscais ?? sem) as unknown as (admin: unknown, dono: string) => Promise<number | null>;

type Linha = Record<string, unknown>;
const g = globalThis as unknown as { __e1460Admin?: unknown; __e1460Conteudos?: unknown[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const OUTRO_DONO = "d0d0d0d0-0000-4000-8000-000000000009";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const C2 = "c0c0c0c0-0000-4000-8000-0000000000c2";
const PG = "e0e0e0e0-0000-4000-8000-000000000001";
const PG_CAUCAO = "e0e0e0e0-0000-4000-8000-000000000002";
const PG_OUTRO = "e0e0e0e0-0000-4000-8000-000000000003";
const CPF_OK = "52998224725";
const CNPJ_OK = "11222333000181";

let db: ReturnType<typeof criarBanco>;
function semear(dono: Linha) {
  const imovel = (owner: string) => ({ owner_id: owner, title: "Apto Centro", address: "Centro", exact_address: "Rua A, 1", city: "Recife", state: "PE" });
  const pg = (id: string, contrato: string, tipo: string) => ({
    id, contrato_id: contrato, bloco_id: null, tipo, parte: 1, valor: 2000, forma: "pix", data_pagamento: "2026-12-01", confirmado_pelo_inquilino: true, anulado_em: null, encargos: [],
    contrato_blocos: { numero_bloco: 1, meses: 1, inicio: "2026-12-01", fim: "2026-12-31" },
    contratos: { aluguel_mensal: 2000, prazo_total_dias: 30, properties: imovel(contrato === C ? DONO : OUTRO_DONO) },
  });
  db = criarBanco({
    contratos: [
      { id: C, tenant_id: MORADOR, property_id: "im1", properties: imovel(DONO) },
      { id: C2, tenant_id: MORADOR, property_id: "im2", properties: imovel(OUTRO_DONO) },
    ],
    profiles: [
      { id: DONO, full_name: "Dono Teste", cpf: null, cnpj: null, person_type: "pf", company_name: null, cpf_representante: null, email: "dono@teste.invalid", ...dono },
      { id: OUTRO_DONO, full_name: "Outro Dono", cpf: null, cnpj: null, person_type: "pf", email: "outro@teste.invalid" },
      { id: MORADOR, full_name: "Morador Teste", cpf: CPF_OK, cnpj: null, person_type: "pf", email: "morador@teste.invalid" },
    ],
    pagamentos_bloco: [pg(PG, C, "aluguel"), pg(PG_CAUCAO, C, "caucao"), pg(PG_OUTRO, C2, "aluguel")],
    documentos_fiscais: [],
    documentos_falhas: [],
  });
  g.__e1460Admin = db.admin;
  g.__e1460Conteudos = [];
}
beforeEach(() => semear({}));
const texto = () => JSON.stringify(g.__e1460Conteudos);

test("D1 a regra pura: nome e documento completo", () => {
  assert.equal(dadosFiscaisCompletos({ full_name: "Ana", person_type: "pf", cpf: CPF_OK }), true);
  assert.equal(dadosFiscaisCompletos({ full_name: "Ana", person_type: "pf", cpf: null }), false, "sem CPF");
  assert.equal(dadosFiscaisCompletos({ full_name: "Ana", person_type: "pf", cpf: "11111111111" }), false, "CPF inválido");
  assert.equal(dadosFiscaisCompletos({ full_name: "  ", person_type: "pf", cpf: CPF_OK }), false, "sem nome");
  assert.equal(dadosFiscaisCompletos({ full_name: "Empresa", person_type: "pj", cnpj: CNPJ_OK, company_name: "Empresa Ltda", cpf_representante: CPF_OK }), true);
  assert.equal(dadosFiscaisCompletos({ full_name: "Empresa", person_type: "pj", cnpj: CNPJ_OK, company_name: "", cpf_representante: CPF_OK }), false, "PJ sem razão social");
  assert.equal(dadosFiscaisCompletos(null), false);
  assert.equal(textoPendenciaDadosFiscais(0), null);
  // ASSERÇÃO ALTERADA (#4621, texto do coordenador em PT-BR): era "está/estão à espera … Sem eles o recibo não sai."
  assert.equal(textoPendenciaDadosFiscais(1), "Complete seu nome e seu documento (CPF ou CNPJ): 1 recibo de pagamento está aguardando esses dados. Sem eles, o recibo não é emitido.");
  assert.equal(textoPendenciaDadosFiscais(3), "Complete seu nome e seu documento (CPF ou CNPJ): 3 recibos de pagamento estão aguardando esses dados. Sem eles, o recibo não é emitido.");
  assert.equal(textoPendenciaDadosFiscais(-1), null);
});

test("D2 dono sem CPF: o recibo NÃO sai — nada se monta, nenhum documento, o motivo próprio", async () => {
  const r = await emitirDoPagamento(PG);
  assert.deepEqual(r, { ok: false, motivo: MOTIVO });
  assert.equal(g.__e1460Conteudos!.length, 0, "nenhum conteúdo montado");
  assert.equal((db.banco.documentos_fiscais ?? []).length, 0, "nenhum documento");
  assert.doesNotMatch(texto(), /Não informado/);
});

test("D3 dono sem nome: não sai; o comprovante da caução também não", async () => {
  semear({ full_name: "", cpf: CPF_OK });
  assert.deepEqual(await emitirDoPagamento(PG), { ok: false, motivo: MOTIVO });
  semear({});
  assert.deepEqual(await emitirDoPagamento(PG_CAUCAO), { ok: false, motivo: MOTIVO });
  assert.equal((db.banco.documentos_fiscais ?? []).length, 0);
});

test("D4 dono PF completo e dono PJ completo: o recibo sai com os dados dele", async () => {
  semear({ cpf: CPF_OK });
  const r = await emitirDoPagamento(PG);
  assert.equal(r.ok, true, String(r.motivo));
  assert.equal((db.banco.documentos_fiscais ?? []).length, 1);
  assert.equal(db.banco.documentos_fiscais[0].locador_nome, "Dono Teste");
  assert.equal(db.banco.documentos_fiscais[0].locador_doc, CPF_OK);
  semear({ person_type: "pj", cnpj: CNPJ_OK, company_name: "Dono Ltda", cpf_representante: CPF_OK });
  const r2 = await emitirDoPagamento(PG);
  assert.equal(r2.ok, true, String(r2.motivo));
  assert.equal(db.banco.documentos_fiscais[0].locador_doc, CNPJ_OK);
});

test("D5 a emissão parada fica na fila com o motivo; com os dados, sai e resolve a linha", async () => {
  await emitirDoPagamentoComRegistro(PG);
  const falhas = db.banco.documentos_falhas ?? [];
  assert.equal(falhas.length, 1);
  assert.equal(falhas[0].motivo, MOTIVO);
  assert.equal(falhas[0].resolvido_em ?? null, null);
  (db.banco.profiles.find((p) => p.id === DONO) as Linha).cpf = CPF_OK;
  const r = await emitirDoPagamentoComRegistro(PG);
  assert.equal(r.ok, true, String(r.motivo));
  assert.ok(db.banco.documentos_falhas[0].resolvido_em, "a linha da fila fecha");
});

test("D6 a pendência do proprietário: conta só os recibos DELE à espera dos dados; leitura que falha devolve null", async () => {
  await emitirDoPagamentoComRegistro(PG);
  await emitirDoPagamentoComRegistro(PG_CAUCAO);
  await emitirDoPagamentoComRegistro(PG_OUTRO);
  // Do mesmo dono, mas outro motivo (aberta) e o mesmo motivo já resolvido: nenhum conta.
  const PG4 = "e0e0e0e0-0000-4000-8000-000000000004";
  const PG5 = "e0e0e0e0-0000-4000-8000-000000000005";
  const doDono = db.banco.pagamentos_bloco.find((p) => p.id === PG) as Linha;
  db.banco.pagamentos_bloco.push({ ...doDono, id: PG4 }, { ...doDono, id: PG5 });
  db.banco.documentos_falhas.push({ id: "f-outra", pagamento_id: PG4, motivo: "upload: erro", resolvido_em: null });
  db.banco.documentos_falhas.push({ id: "f-resolvida", pagamento_id: PG5, motivo: MOTIVO, resolvido_em: "2026-12-01T00:00:00.000Z" });
  assert.equal(await recibosAEsperaDosDadosFiscais(db.admin, DONO), 2, "os dois do dono; nem o do outro dono, nem outra falha");
  assert.equal(await recibosAEsperaDosDadosFiscais(db.admin, OUTRO_DONO), 1);
  db.falhas.add("documentos_falhas:select");
  assert.equal(await recibosAEsperaDosDadosFiscais(db.admin, DONO), null);
  db.falhas.delete("documentos_falhas:select");
  db.falhas.add("pagamentos_bloco:select");
  assert.equal(await recibosAEsperaDosDadosFiscais(db.admin, DONO), null, "a leitura dos pagamentos também");
});

test("D7 a conta mostra a pendência; gravar o documento emite os recibos à espera", () => {
  const acoes = readFileSync("src/lib/data/perfil-actions.ts", "utf8");
  const ler = acoes.slice(acoes.indexOf("export async function getMeuDocumento"));
  assert.match(ler.slice(0, ler.indexOf("\n}\n")), /recibosAEsperaDosDadosFiscais\(admin, user\.id\)/);
  const salvar = acoes.slice(acoes.indexOf("export async function salvarMeuDocumento"));
  assert.match(salvar.slice(0, salvar.indexOf("\n}\n")), /after\(\(\) => emitirRecibosAEsperaDosDadosFiscais\(user\.id\)\)/);
  const dados = acoes.slice(acoes.indexOf("export async function salvarMeusDados"));
  assert.match(dados.slice(0, dados.indexOf("\n}\n")), /after\(\(\) => emitirRecibosAEsperaDosDadosFiscais\(user\.id\)\)/, "o nome também");
  const tela = readFileSync("src/components/account/conta-secoes.tsx", "utf8");
  assert.match(tela, /textoPendenciaDadosFiscais\(doc\.recibosAEsperaDosDados\)/);
  assert.match(tela, /data-testid="dados-fiscais-pendencia"/);
});
