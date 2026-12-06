/*
  E1261 PR 2 — a resposta do morador e a retirada do dono, EXECUTADAS (ESPEC-E1261 v18, secções 4.2 e 4.3; PRONTIDAO-E1261-PR2-
  v6, 3.3, 3.5, 3.8, 3.9 e 3.10). Correm no arnês e1248-harness, com a chave dos prazos ligada e o dia do corte; o banco falso
  tem o gémeo da função do envio (a t1815 prova a de verdade). As ações vivem em resposta-caucao-actions.ts.
  Casos I6, I8, I9, I10, I21, I22, I23, I24, I25, I29, I33, I34, I37, e o aviso 7.
  Roda: node --test src/lib/data/e1261-resposta-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
type Resp = { ok: boolean; error?: string; texto?: string };
const acoes = (await import("./resposta-caucao-actions.ts").catch(() => ({}))) as {
  responderDescontosDaCaucao?: (i: { contratoId: string; respostas: { id: string; resposta: string; motivo?: string | null }[] }) => Promise<Resp>;
  retirarDescontoDaCaucao?: (i: { contratoId: string; itemId: string }) => Promise<Resp>;
};
const R = (await import("../caucao/resposta.ts")) as unknown as Record<string, string & ((...a: never[]) => string)>;

type Linha = Record<string, unknown>;
type Envio = { event: string; userId?: string; textoAviso?: string | null };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const H = 3_600_000;
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const MOTIVO = "O sofá já estava rasgado na entrada.";

let db: ReturnType<typeof criarBanco>;
const como = (uid: string) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: uid } } }) } };
  g.__e1248EhEquipe = false;
};
const item = (id: string, valor: number, extra: Linha = {}): Linha => ({
  id, contrato_id: C, categoria: "dano", comodo: id === "d2" ? "Cozinha" : "Sala", descricao: "x", valor, status: "proposto", foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMP,
  contestacao_texto: null, contestado_em: null, retirado_em: null, status_antes_retirada: null, ...extra,
});
/** O parecer com dois descontos (R$ 300 e R$ 200), o aviso 5 enviado há `horas` horas. */
function semear(o: { horas?: number; itens?: Linha[]; linha?: Linha } = {}) {
  const aviso = new Date(Date.now() - (o.horas ?? 24) * H).toISOString();
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-25", status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-11-25", parecer_em: aviso, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, aviso_parecer_em: aviso, respostas_em: null, lembrete_resposta_em: null, aviso_fim_janela_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: o.itens ?? [item("d1", 300), item("d2", 200)],
    caucao_acertos: [],
    avisos: [
      { id: "a5", usuario_id: MORADOR, evento: "caucao_descontos_pedidos", ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: aviso },
      { id: "a6", usuario_id: MORADOR, evento: "caucao_resposta_lembrete", ref_id: C, prioridade: "critico", titulo: "x", lido_em: null, resolvido_em: null, criado_em: aviso },
    ],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  g.__e1248Envios = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
  g.__e1248FalhaNotifyPara = [];
  como(MORADOR);
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const responder = (respostas: { id: string; resposta: string; motivo?: string | null }[]) => {
  assert.equal(typeof acoes.responderDescontosDaCaucao, "function", "responderDescontosDaCaucao existe");
  return acoes.responderDescontosDaCaucao!({ contratoId: C, respostas });
};
const retirar = (itemId: string) => {
  assert.equal(typeof acoes.retirarDescontoDaCaucao, "function", "retirarDescontoDaCaucao existe");
  como(DONO);
  return acoes.retirarDescontoDaCaucao!({ contratoId: C, itemId });
};
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const it = (id: string) => db.banco.caucao_desconto_itens.find((i) => i.id === id)!;
const envios = (ev: string, uid?: string) => g.__e1248Envios.filter((e) => e.event === ev && (uid ? e.userId === uid : true));
const resolvido = (id: string) => !!db.banco.avisos.find((a) => a.id === id)?.resolvido_em;
const ACEITA = { id: "d1", resposta: "aceito" };
const CONTESTA = { id: "d2", resposta: "contestado", motivo: MOTIVO };
const nadaGravado = (nome: string) => {
  assert.equal(linha().respostas_em ?? null, null, `${nome}: sem a hora do envio`);
  for (const i of db.banco.caucao_desconto_itens) assert.equal(i.status, (i.id as string) && i.retirado_em ? "retirado" : "proposto", `${nome}: ${i.id}`);
};

test("I6. o morador aceita um e contesta outro: um aceito, um contestado (com o texto e a hora de chegada); o feito; o aviso 7 ao dono com a parte indiscutível; o aviso 5 e o lembrete saem de tudo", async () => {
  const r = await responder([ACEITA, CONTESTA]);
  assert.deepEqual(r, { ok: true, texto: R.TEXTO_RESPOSTAS_ENVIADAS });
  assert.equal(it("d1").status, "aceito");
  assert.equal(it("d2").status, "contestado");
  assert.equal(it("d2").contestacao_texto, MOTIVO);
  assert.equal(it("d2").contestado_em, linha().respostas_em, "a hora da contestação é a do envio");
  const [sete] = envios("caucao_respostas_do_morador", DONO);
  assert.ok(sete, "o aviso 7 ao dono");
  assert.equal(sete.textoAviso, R.textoRespostasDoMorador({ aceitos: 1, contestados: 1, contestado: 200, indiscutivel: 2700 } as never));
  assert.ok(resolvido("a5") && resolvido("a6"), "o aviso 5 e o lembrete do morador saem de tudo");
});

test("I9 e I21. contestar sem motivo, com 4 letras ou com 501: recusado com a recusa do lote 22, e nada é gravado", async () => {
  for (const motivo of [null, "", "abcd", "x".repeat(501)]) {
    semear();
    const r = await responder([ACEITA, { id: "d2", resposta: "contestado", motivo }]);
    assert.deepEqual(r, { ok: false, error: R.MSG_MOTIVO_DA_CONTESTACAO }, String(motivo).slice(0, 8));
    nadaGravado(`motivo ${String(motivo).length}`);
  }
});

test("I22 e I38. com um item por marcar, ou um item que não é do contrato: recusado com o texto 4, e nada é gravado", async () => {
  assert.deepEqual(await responder([ACEITA]), { ok: false, error: R.MSG_LISTA_MUDADA });
  nadaGravado("um por marcar");
  assert.deepEqual(await responder([ACEITA, CONTESTA, { id: "de-outro", resposta: "aceito" }]), { ok: false, error: R.MSG_LISTA_MUDADA });
  nadaGravado("de outro contrato");
});

test("I23. o segundo envio é recusado", async () => {
  assert.equal((await responder([ACEITA, CONTESTA])).ok, true);
  assert.deepEqual(await responder([{ ...ACEITA, id: "d2" }, { ...CONTESTA, id: "d1" }]), { ok: false, error: R.MSG_JA_RESPONDIDO });
});

test("I8. um instante depois das 5 × 24 horas do aviso: recusado com o texto 1, com o fim da janela", async () => {
  semear({ horas: 120 });
  const r = await responder([ACEITA, CONTESTA]);
  const aviso = linha().aviso_parecer_em as string;
  assert.deepEqual(r, { ok: false, error: (R.msgRespostaForaDoPrazo as unknown as (p: { contestarAte: Date }) => string)({ contestarAte: new Date(Date.parse(aviso) + 120 * H) }) });
  nadaGravado("fora");
});

test("I24 e I36. a lista perdeu um item enquanto o morador respondia: a resposta aos que restam grava-se (a contestação fica), o primeiro texto do lote 26, e o aviso 7 conta só os que restam", async () => {
  semear({ itens: [item("d1", 300), item("d2", 200), item("d3", 100, { status: "retirado", retirado_em: new Date().toISOString(), status_antes_retirada: "proposto" })] });
  const r = await responder([ACEITA, CONTESTA, { id: "d3", resposta: "aceito" }]);
  assert.deepEqual(r, { ok: true, texto: (R.textoRespostasComRetirados as unknown as (p: unknown) => string)({ retirados: [{ valor: 100, tipo: "Dano", comodo: "Sala" }] }) });
  assert.equal(it("d2").status, "contestado", "I36: a contestação fica e não vira aceite");
  assert.equal(it("d3").status, "retirado");
  assert.equal(envios("caucao_respostas_do_morador", DONO)[0]?.textoAviso, R.textoRespostasDoMorador({ aceitos: 1, contestados: 1, contestado: 200, indiscutivel: 2700 } as never));
});

test("I37. todos os itens retirados durante a resposta: nada se grava, e o segundo texto do lote 26", async () => {
  const fora = { status: "retirado", retirado_em: new Date().toISOString(), status_antes_retirada: "proposto" };
  semear({ itens: [item("d1", 300, fora), item("d2", 200, fora)] });
  const r = await responder([ACEITA, CONTESTA]);
  assert.deepEqual(r, { ok: true, texto: (R.textoTodosRetiradosNaResposta as unknown as (p: unknown) => string)({ caucao: 3200 }) });
  assert.equal(linha().respostas_em ?? null, null);
  assert.equal(envios("caucao_respostas_do_morador").length, 0, "o aviso 7 não sai");
});

test("só o morador do contrato responde", async () => {
  como(DONO);
  assert.deepEqual(await acoes.responderDescontosDaCaucao!({ contratoId: C, respostas: [ACEITA, CONTESTA] }), { ok: false, error: R.MSG_SO_O_MORADOR });
  nadaGravado("o dono");
});

test("I10. o dono retira um item proposto com outro a ficar: retirado, com a hora e a resposta anterior; sai da soma; o aviso 15 ao morador com o que resta", async () => {
  const r = await retirar("d1");
  assert.deepEqual(r, { ok: true, texto: R.TEXTO_DESCONTO_RETIRADO });
  assert.equal(it("d1").status, "retirado");
  assert.ok(it("d1").retirado_em);
  assert.equal(it("d1").status_antes_retirada, "proposto");
  const [q] = envios("caucao_desconto_retirado", MORADOR);
  assert.equal(q?.textoAviso, R.textoDescontoRetirado({ valor: 300, tipo: "Dano", comodo: "Sala", pleiteado: 200 } as never));
  assert.equal(linha().liberacao_integral_em ?? null, null, "ainda há desconto");
});

test("I29. retirar um item já aceito: permitido; a resposta do morador fica guardada", async () => {
  semear({ itens: [item("d1", 300, { status: "aceito" }), item("d2", 200)] });
  assert.equal((await retirar("d1")).ok, true);
  assert.equal(it("d1").status, "retirado");
  assert.equal(it("d1").status_antes_retirada, "aceito");
});

test("I25 e I34. o dono retira o último item: liberação integral com descontos_retirados; o aviso 16 aos dois (com prova, a hora); o 15 não sai; o aviso 5 e o lembrete do morador saem de tudo", async () => {
  semear({ itens: [item("d1", 300, { status: "retirado", retirado_em: new Date(Date.now() - H).toISOString(), status_antes_retirada: "aceito" }), item("d2", 200)] });
  assert.deepEqual(await retirar("d2"), { ok: true, texto: R.TEXTO_DESCONTO_RETIRADO });
  const l = linha();
  assert.ok(l.liberacao_integral_em);
  assert.equal(l.liberacao_motivo, "descontos_retirados");
  const texto16 = (R.textoLiberacaoRetirados as unknown as (p: unknown) => string)({ caucao: 3200, devolverAte: "2026-12-25" });
  for (const uid of [DONO, MORADOR]) assert.equal(envios("caucao_devolucao_devida", uid)[0]?.textoAviso, texto16, uid);
  assert.ok(l.avisou_liberacao_em, "com a prova dos dois, a hora");
  assert.equal(envios("caucao_desconto_retirado").length, 0, "o aviso 15 não sai no último");
  assert.ok(resolvido("a5") && resolvido("a6"));
});

test("I33. retirar um item já retirado, com a caução devolvida, ou por quem não é o dono: recusado", async () => {
  semear({ itens: [item("d1", 300, { status: "retirado", retirado_em: new Date().toISOString(), status_antes_retirada: "proposto" }), item("d2", 200)] });
  assert.deepEqual(await retirar("d1"), { ok: false, error: R.MSG_JA_RETIRADO });
  semear({ linha: { devolvida_em: new Date().toISOString() } });
  assert.deepEqual(await retirar("d1"), { ok: false, error: R.MSG_RETIRADA_INDISPONIVEL });
  assert.equal(it("d1").status, "proposto");
  semear();
  como(MORADOR);
  assert.deepEqual(await acoes.retirarDescontoDaCaucao!({ contratoId: C, itemId: "d1" }), { ok: false, error: R.MSG_SO_O_DONO_RETIRA });
  assert.equal(it("d1").status, "proposto");
});

test("a corrida: o item foi respondido entre a leitura e a retirada — a resposta guardada é a que estava lá na hora", async () => {
  db.antesDe("caucao_desconto_itens", "update", (banco) => {
    (banco.caucao_desconto_itens as Linha[]).find((i) => i.id === "d1")!.status = "aceito";
  });
  const r = await retirar("d1");
  assert.equal(r.ok, true, r.error);
  assert.equal(it("d1").status_antes_retirada, "aceito");
});
