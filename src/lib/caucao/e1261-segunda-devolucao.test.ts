/*
  E1261 PR 3 — a regra da segunda devolução, só no regime dos itens (ORDEM-1399, lote 28; ESPEC-E1261 v21, 5.2 e 5.4;
  PRONTIDAO-E1261-PR3-v7, 3.9 e 3.10). PURO.
   - O valor devido: com a disputa acabada (acordo ou resultado), o valor dela; com um item contestado (aberta ou arquivada),
     não há valor fechado; senão, a caução menos os descontos que contam.
   - Os prazos só ficam "devolvida" quando a soma das devoluções confirmadas atinge o valor devido (D10, D11, D12).
   - O dono regista outra devolução enquanto a soma não chega lá, uma de cada vez, e nunca acima do que falta da caução.
   - O regime antigo fica exatamente como está (D13): uma devolução fecha, e a segunda é recusada.
   - O termo de cada devolução e o termo do encerramento sem devolução nova (D22) leem a mesma conta.
  Roda: node --test src/lib/caucao/e1261-segunda-devolucao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { regraDevolucao } from "../fiscal/devolucao.ts";

const N = (await import("./devolucao-nos-itens.ts").catch(() => ({}))) as Record<string, unknown>;
type Item = { valor: number; status: string };
type Fim = { saida: "acordo" | "vistoriador" | "juizado"; valor: number } | null;
type Acerto = { id: string; status: string; valor_devolvido: number };
const devido = (p: { caucao: number; itens: Item[]; fim: Fim }) => (N.valorDevidoNosItens as (p: unknown) => number | null)(p);
const total = (a: Acerto[]) => (N.totalConfirmado as (a: Acerto[]) => number)(a);
const fecham = (p: { valorDevido: number | null; total: number }) => (N.prazosFicamDevolvidos as (p: unknown) => boolean)(p);
const it = (valor: number, status: string): Item => ({ valor, status });
const ac = (id: string, valor: number, status = "desconto_confirmado"): Acerto => ({ id, status, valor_devolvido: valor });

test("as funções existem", () => {
  for (const n of ["valorDevidoNosItens", "totalConfirmado", "prazosFicamDevolvidos", "termoDosItensDaDevolucao", "encerraSemDevolucaoNova", "origemDosDescontos"]) assert.equal(typeof N[n], "function", n);
});

test("o valor devido: o da disputa acabada; nenhum com um contestado; senão, a caução menos os descontos que contam", () => {
  assert.equal(devido({ caucao: 1000, itens: [it(300, "contestado"), it(200, "aceito")], fim: null }), null, "a disputa aberta (ou arquivada)");
  assert.equal(devido({ caucao: 1000, itens: [it(300, "contestado")], fim: { saida: "acordo", valor: 900 } }), 900, "o acordo");
  assert.equal(devido({ caucao: 1000, itens: [it(300, "contestado")], fim: { saida: "juizado", valor: 750 } }), 750, "o resultado");
  assert.equal(devido({ caucao: 1000, itens: [it(300, "aceito"), it(200, "proposto")], fim: null }), 500, "os descontos valendo (os sem resposta valem como aceitos)");
  assert.equal(devido({ caucao: 1000, itens: [it(300, "retirado"), it(200, "aceito")], fim: null }), 800, "o retirado não conta (I11: o contestado retirado)");
  assert.equal(devido({ caucao: 1000, itens: [], fim: null }), 1000, "a liberação integral");
  assert.equal(devido({ caucao: 1000, itens: [it(1200, "aceito")], fim: null }), 0, "nunca negativo");
});

test("o total confirmado: só as devoluções confirmadas (pelo morador, pela falta de resposta ou pela Central)", () => {
  assert.equal(total([ac("a", 700, "devolvida_integral"), ac("b", 200), ac("c", 100, "aguardando_confirmacao"), ac("d", 50, "desconto_contestado")]), 900);
  assert.equal(total([ac("a", 0.1), ac("b", 0.2)]), 0.3, "em centavos");
});

test("D10, D11 e D12: os prazos fecham só quando a soma atinge o valor devido fixado; com a disputa aberta, nunca", () => {
  assert.equal(fecham({ valorDevido: null, total: 700 }), false, "D12, a primeira: a disputa aberta");
  assert.equal(fecham({ valorDevido: null, total: 1000 }), false, "nem com a caução inteira, sem valor fixado");
  assert.equal(fecham({ valorDevido: 900, total: 700 }), false, "D10: falta valor");
  assert.equal(fecham({ valorDevido: 900, total: 900 }), true, "D11 e D12, a segunda");
  assert.equal(fecham({ valorDevido: 700, total: 900 }), true, "a soma acima do devido também fecha");
});

test("a segunda devolução, no regime dos itens: outra enquanto falta; uma de cada vez; nunca acima do que falta da caução", () => {
  const base = { statusContrato: "concluido", caucaoTotal: 1000, dataDevolucao: "2026-12-10", meio: "pix", jaTemAcerto: true } as const;
  // D10: com uma devolução confirmada e a caução por fechar, o dono regista outra.
  assert.equal(regraDevolucao({ ...base, valorDevolvido: 200, regimeDosItens: { total: 700, aguardando: false, devolvida: false } } as never).ok, true);
  // D7 (o texto do lote 30, 3): uma à espera do morador.
  assert.deepEqual(regraDevolucao({ ...base, valorDevolvido: 200, regimeDosItens: { total: 700, aguardando: true, devolvida: false } } as never), { ok: false, error: "Já há uma devolução à espera da confirmação do morador. Registre a próxima depois da resposta dele." });
  // A caução já devolvida nos prazos.
  assert.deepEqual(regraDevolucao({ ...base, valorDevolvido: 200, regimeDosItens: { total: 1000, aguardando: false, devolvida: true } } as never), { ok: false, error: "A devolução deste contrato já foi registrada." });
  // Nunca acima do que falta da caução: 700 confirmados, no máximo 300.
  assert.equal(regraDevolucao({ ...base, valorDevolvido: 300, regimeDosItens: { total: 700, aguardando: false, devolvida: false } } as never).ok, true);
  assert.equal(regraDevolucao({ ...base, valorDevolvido: 300.01, regimeDosItens: { total: 700, aguardando: false, devolvida: false } } as never).ok, false);
});

test("D13: o regime antigo fica exatamente como está — com um acerto, a segunda é recusada", () => {
  const r = regraDevolucao({ statusContrato: "concluido", caucaoTotal: 1000, valorDevolvido: 200, dataDevolucao: "2026-12-10", meio: "pix", jaTemAcerto: true });
  assert.deepEqual(r, { ok: false, error: "A devolução deste contrato já foi registrada." });
  assert.equal(regraDevolucao({ statusContrato: "concluido", caucaoTotal: 1000, valorDevolvido: 1000, dataDevolucao: "2026-12-10", meio: "pix", jaTemAcerto: false }).ok, true);
});

test("o termo de cada devolução lê a mesma conta: o já devolvido antes, o valor devido e a origem (D12, D20)", () => {
  const t = N.termoDosItensDaDevolucao as (p: unknown) => { devolvidoAntes: number; valorDevido: number | null; origem: string | null };
  // D12, a primeira: R$ 700 com a disputa aberta.
  assert.deepEqual(t({ acertoId: "a", caucao: 1000, itens: [it(300, "contestado")], fim: null, acertos: [ac("a", 700)] }), { devolvidoAntes: 0, valorDevido: null, origem: null });
  // D12, a segunda: depois do acordo de 900, R$ 200.
  assert.deepEqual(t({ acertoId: "b", caucao: 1000, itens: [it(300, "contestado")], fim: { saida: "acordo", valor: 900 }, acertos: [ac("a", 700), ac("b", 200)] }), { devolvidoAntes: 700, valorDevido: 900, origem: "acordo" });
  // D20: a devolução única com os descontos aceitos.
  assert.deepEqual(t({ acertoId: "a", caucao: 1000, itens: [it(300, "aceito")], fim: null, acertos: [ac("a", 700)] }), { devolvidoAntes: 0, valorDevido: 700, origem: "aceitos" });
  // Sem descontos: sem origem.
  assert.deepEqual(t({ acertoId: "a", caucao: 1000, itens: [], fim: null, acertos: [ac("a", 1000, "devolvida_integral")] }), { devolvidoAntes: 0, valorDevido: 1000, origem: null });
});

test("a origem dos descontos: o fim da disputa, ou os aceitos; sem descontos, nenhuma", () => {
  const o = N.origemDosDescontos as (p: { fim: Fim; temDescontos: boolean }) => string | null;
  assert.equal(o({ fim: { saida: "vistoriador", valor: 800 }, temDescontos: true }), "vistoriador");
  assert.equal(o({ fim: { saida: "juizado", valor: 800 }, temDescontos: true }), "juizado");
  assert.equal(o({ fim: { saida: "acordo", valor: 800 }, temDescontos: true }), "acordo");
  assert.equal(o({ fim: null, temDescontos: true }), "aceitos");
  assert.equal(o({ fim: null, temDescontos: false }), null);
});

test("D22: o valor devido fixa-se no que já foi devolvido — a caução encerra sem devolução nova; com falta, ou sem devolução nenhuma, não", () => {
  const e = N.encerraSemDevolucaoNova as (p: { valorDevido: number | null; total: number; n: number }) => boolean;
  assert.equal(e({ valorDevido: 700, total: 700, n: 1 }), true, "o acordo de 700 com 700 confirmados");
  assert.equal(e({ valorDevido: 900, total: 700, n: 1 }), false, "falta valor: a devolução que completa leva o termo final");
  assert.equal(e({ valorDevido: null, total: 700, n: 1 }), false);
  assert.equal(e({ valorDevido: 0, total: 0, n: 0 }), false, "sem devolução nenhuma não há termo sem devolução nova");
});

test("a fila das falhas conhece o termo do encerramento: a chave é o contrato, e duas falhas de contratos diferentes não se fundem", async () => {
  const F = (await import("../fiscal/fila-falhas.ts")) as unknown as { chaveDaFalha: (f: Record<string, unknown>) => string; tipoDaFalha: (p: Record<string, unknown>) => string };
  const a = F.chaveDaFalha({ documentoId: null, pagamentoId: null, acertoId: null, encerramentoContratoId: "c1" });
  const b = F.chaveDaFalha({ documentoId: null, pagamentoId: null, acertoId: null, encerramentoContratoId: "c2" });
  assert.equal(a, "enc:c1");
  assert.notEqual(a, b);
  assert.equal(F.tipoDaFalha({ encerramento: true }), "Termo de devolução da Caução");
  const s = (await import("node:fs")).readFileSync("src/lib/data/documentos-falhas-actions.ts", "utf8");
  assert.match(s, /encerramento_contrato_id/, "a fila lê a origem nova");
  assert.match(s, /emitirTermoDoEncerramentoComRegistro\(/, "e emite de novo o termo do encerramento");
});

test("a emissão lê a mesma conta: o termo de cada devolução leva termoDosItens no regime dos itens; o do encerramento é um por contrato", async () => {
  const s = (await import("node:fs")).readFileSync("src/lib/fiscal/emitir.ts", "utf8");
  const termo = s.slice(s.indexOf("export async function emitirTermoDevolucao("), s.indexOf("export async function emitirTermoDevolucao(") + 3000);
  assert.match(termo, /contaDaCaucaoNosItens\(admin, a\.contrato_id/, "a conta do contrato");
  assert.match(termo, /termoDosItensDaDevolucao\(\{ acertoId,/, "o termo da devolução");
  assert.match(termo, /termoDosItens,/, "vai ao documento");
  const enc = s.slice(s.indexOf("export async function emitirTermoDoEncerramento("));
  assert.match(enc, /\{ encerramentoContratoId: contratoId \}/, "a origem é o contrato (um por contrato, idempotente)");
  assert.match(enc, /encerraSemDevolucaoNova\(/, "só quando a caução fechou sem devolução nova");
  assert.match(enc, /linhaDoEncerramento\(/);
  assert.match(s, /encerramento_contrato_id: origem\.encerramentoContratoId/, "o documento grava a origem nova");
});
