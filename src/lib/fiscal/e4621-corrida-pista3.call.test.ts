/*
  Pista 3 (#4621, ordem do Gerente 16/12): a emissão dos recibos à espera dos dados fiscais, lançada duas vezes — em
  sequência (gravar o nome e depois o documento) e em paralelo (duas abas) —, com o emitir.ts real e um banco falso que
  aplica as unicidades da 0074 (tipo + pagamento_id) e da 0175 (uma falha aberta por pagamento).
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarBanco } from "../testes/banco-falso.ts";
register("./e4621-corrida-harness/loader.mjs", import.meta.url);
const { emitirDoPagamentoComRegistro, emitirRecibosAEsperaDosDadosFiscais } = await import("./emitir.ts");
const { MOTIVO_SEM_DADOS_FISCAIS } = await import("./dados-fiscais.ts");

const DONO = "00000000-0000-4000-8000-0000000000d0", MORADOR = "00000000-0000-4000-8000-0000000000a1";
const PG = "00000000-0000-4000-8000-00000000009a", CT = "00000000-0000-4000-8000-0000000000c7";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function montar(atrasosRegistro: number[]) {
  const f = criarBanco({
    profiles: [
      { id: DONO, full_name: "", cpf: null, cnpj: null, email: "dono@exemplo.test", person_type: "pf", is_teste: false },
      { id: MORADOR, full_name: "Morador Teste", cpf: "52998224725", email: "morador@exemplo.test", person_type: "pf", is_teste: false },
    ],
    contratos: [{ id: CT, tenant_id: MORADOR, property_id: "p1", properties: { owner_id: DONO, title: "Casa", address: "Centro", exact_address: "Rua A, 1", city: "Belém", state: "PA" } }],
    pagamentos_bloco: [{ id: PG, contrato_id: CT, bloco_id: null, tipo: "aluguel", parte: null, valor: 1500, forma: "pix", data_pagamento: "2026-12-10", confirmado_pelo_inquilino: true, anulado_em: null, encargos: [], contrato_blocos: { numero_bloco: 1, meses: 1, inicio: "2026-12-01", fim: "2026-12-31" }, contratos: { aluguel_mensal: 1500, prazo_total_dias: 30, properties: { owner_id: DONO } } }],
    documentos_fiscais: [],
    documentos_falhas: [],
  });
  const de = f.admin.from;
  const unica: Record<string, (novo: Record<string, unknown>, todas: Record<string, unknown>[]) => boolean> = {
    documentos_fiscais: (n, t) => t.some((x) => x.tipo === n.tipo && n.pagamento_id != null && x.pagamento_id === n.pagamento_id),
    documentos_falhas: (n, t) => t.some((x) => n.pagamento_id != null && x.pagamento_id === n.pagamento_id && (x.resolvido_em ?? null) === null),
  };
  const from = (nome: string) => {
    const q = de(nome) as Record<string, (...a: unknown[]) => unknown>;
    const ins = q.insert;
    if (unica[nome]) q.insert = (v: unknown) => {
      const novas = (Array.isArray(v) ? v : [v]) as Record<string, unknown>[];
      if (novas.some((n) => unica[nome](n, f.banco[nome] ?? []))) {
        const erro = { data: null, error: { code: "23505", message: `duplicate key value violates unique constraint (${nome})` } };
        const r: Record<string, unknown> = { select: () => r, single: async () => erro, maybeSingle: async () => erro, then: (ok: (x: unknown) => unknown) => Promise.resolve(erro).then(ok) };
        return r;
      }
      return ins(v);
    };
    return q;
  };
  const rpc = async (n: string, a: Record<string, unknown>) => {
    if (n === "registrar_documento") await sleep(atrasosRegistro.shift() ?? 0);
    return (f.admin.rpc as (n: string, a: unknown) => Promise<unknown>)(n, a);
  };
  (globalThis as Record<string, unknown>).__p3Admin = { ...f.admin, from, rpc };
  (globalThis as Record<string, unknown>).__p3Emails = [];
  return f;
}

async function preparar(atrasos: number[], atrasoEmail: number) {
  const f = montar(atrasos);
  (globalThis as Record<string, unknown>).__p3AtrasoEmail = atrasoEmail;
  const r0 = await emitirDoPagamentoComRegistro(PG);
  assert.deepEqual(r0, { ok: false, motivo: MOTIVO_SEM_DADOS_FISCAIS });
  assert.equal(f.banco.documentos_falhas.filter((x) => x.resolvido_em == null).length, 1, "a linha da fila à espera dos dados");
  Object.assign(f.banco.profiles[0], { full_name: "Dona Teste", cpf: "11144477735" });
  return f;
}
const recibos = (f: ReturnType<typeof criarBanco>) => f.banco.documentos_fiscais.filter((d) => d.tipo === "recibo_aluguel" && d.pagamento_id === PG);
const abertas = (f: ReturnType<typeof criarBanco>) => f.banco.documentos_falhas.filter((x) => x.resolvido_em == null);

test("P3-C1: gravar o nome e depois o documento (duas emissões seguidas): um recibo, a linha da fila resolvida", async () => {
  const f = await preparar([], 0);
  await emitirRecibosAEsperaDosDadosFiscais(DONO);
  await emitirRecibosAEsperaDosDadosFiscais(DONO);
  assert.equal(recibos(f).length, 1);
  assert.deepEqual(abertas(f), []);
  assert.equal(((globalThis as Record<string, unknown>).__p3Emails as string[]).length, 2, "um e-mail a cada parte, uma vez");
  assert.equal(f.banco.documentos_registro.length, 1, "em sequência, a segunda nem chega a tirar número");
});

test("P3-C2: duas abas em paralelo, a segunda chega ao registro enquanto a primeira manda o e-mail: um recibo, linha resolvida", async () => {
  const f = await preparar([0, 5], 50);
  await Promise.all([emitirRecibosAEsperaDosDadosFiscais(DONO), emitirRecibosAEsperaDosDadosFiscais(DONO)]);
  assert.equal(recibos(f).length, 1);
  assert.deepEqual(abertas(f).map((x) => x.motivo), []);
  assert.equal(((globalThis as Record<string, unknown>).__p3Emails as string[]).length, 2, "um e-mail a cada parte, uma vez");
  assert.equal([...f.arquivos.keys()].length, 1, "um PDF guardado só");
  assert.equal(f.banco.documentos_registro.filter((x) => x.status === "valido").length, 1, "um número válido só (o outro fica anulado)");
});

test("P3-C3: duas abas em paralelo, a segunda chega ao registro depois de a primeira fechar a linha: um recibo, linha resolvida", async () => {
  const f = await preparar([0, 80], 5);
  await Promise.all([emitirRecibosAEsperaDosDadosFiscais(DONO), emitirRecibosAEsperaDosDadosFiscais(DONO)]);
  assert.equal(recibos(f).length, 1);
  assert.deepEqual(abertas(f).map((x) => x.motivo), []);
  assert.equal(((globalThis as Record<string, unknown>).__p3Emails as string[]).length, 2, "um e-mail a cada parte, uma vez");
  assert.equal([...f.arquivos.keys()].length, 1, "um PDF guardado só");
  assert.equal(f.banco.documentos_registro.filter((x) => x.status === "valido").length, 1, "um número válido só (o outro fica anulado)");
});

test("P3-C4: depois de emitido, a mesma origem emitida de novo (o \"Emitir de novo\" da fila) devolve o mesmo recibo, sem número novo", async () => {
  const f = await preparar([], 0);
  const r1 = await emitirRecibosAEsperaDosDadosFiscais(DONO);
  const r2 = await emitirDoPagamentoComRegistro(PG);
  assert.equal(r1, 1);
  assert.equal(r2.ok && r2.numero, recibos(f)[0].numero);
  assert.equal(recibos(f).length, 1);
  assert.equal(f.banco.documentos_registro.length, 1, "nenhum número tirado na segunda");
  assert.deepEqual(abertas(f), []);
});
