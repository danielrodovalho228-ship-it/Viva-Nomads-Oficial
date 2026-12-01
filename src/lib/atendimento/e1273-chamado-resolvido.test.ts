/*
  E1273 — o chamado ficava "Aguardando" depois de a Central decidir: a resposta da Central grava sempre
  aguardando_usuario, mesmo quando a resposta É a decisão. resolverChamadoPelaDecisao deixa-o resolvido (data + evento),
  sem mensagem nem aviso novos; as decisões (anulação, devolução — "vale" e "não vale" — e a denúncia de nota) chamam-na
  depois da resposta. A resposta normal da equipe continua a deixar o chamado a aguardar a pessoa.
  Roda: node --test src/lib/atendimento/e1273-chamado-resolvido.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { resolverChamadoPelaDecisao } from "./resolver-chamado.ts";

const CH = "11111111-1111-4111-8111-111111111111";
const EQUIPE = "22222222-2222-4222-8222-222222222222";

test("resolverChamadoPelaDecisao: resolvido, com a data e um evento de estado; nenhuma mensagem nem aviso", async () => {
  const db = criarBanco({ chamados: [{ id: CH, status: "aguardando_usuario", resolvido_em: null }], chamado_eventos: [], chamado_mensagens: [], avisos: [] });
  await resolverChamadoPelaDecisao(db.admin, { chamadoId: CH, autorId: EQUIPE, detalhe: "decisão da Central" });
  const ch = db.banco.chamados[0];
  assert.equal(ch.status, "resolvido");
  assert.ok(ch.resolvido_em);
  assert.deepEqual(
    db.banco.chamado_eventos.map((e) => [e.chamado_id, e.ator_tipo, e.ator_id, e.acao, e.de, e.para]),
    [[CH, "admin", EQUIPE, "status", "aguardando_usuario", "resolvido"]],
  );
  assert.equal(db.banco.chamado_mensagens.length, 0);
  assert.equal(db.banco.avisos.length, 0);
});

test("resolverChamadoPelaDecisao: um chamado já resolvido ou encerrado fica como está (sem segundo evento)", async () => {
  for (const status of ["resolvido", "encerrado"]) {
    const db = criarBanco({ chamados: [{ id: CH, status, resolvido_em: "2026-11-30T10:00:00.000Z" }], chamado_eventos: [] });
    await resolverChamadoPelaDecisao(db.admin, { chamadoId: CH, autorId: EQUIPE, detalhe: "x" });
    assert.equal(db.banco.chamados[0].status, status);
    assert.equal(db.banco.chamados[0].resolvido_em, "2026-11-30T10:00:00.000Z");
    assert.equal(db.banco.chamado_eventos.length, 0, status);
  }
});

const fonte = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));
const corpoDe = (src: string, nome: string) => {
  const i = src.indexOf(`export async function ${nome}(`);
  assert.ok(i >= 0, nome);
  const j = src.indexOf("\nexport ", i + 10);
  return src.slice(i, j < 0 ? undefined : j);
};

test("a resposta normal da equipe (não-decisão) continua a deixar o chamado a aguardar a pessoa", () => {
  const r = corpoDe(fonte("src/lib/data/atendimento-actions.ts"), "responderComoAdmin");
  assert.match(r, /status: "aguardando_usuario"/);
  assert.doesNotMatch(r, /resolverChamadoPelaDecisao|"resolvido"/);
});

test("as três decisões resolvem o chamado, depois da resposta da decisão (anulação, devolução, denúncia de nota)", () => {
  const anul = corpoDe(fonte("src/lib/data/anulacao-actions.ts"), "anularRegistroPelaCentral");
  const dev = corpoDe(fonte("src/lib/data/devolucao-caucao-actions.ts"), "decidirDevolucaoPelaCentral");
  const den = corpoDe(fonte("src/lib/parceiros/admin-actions.ts"), "denunciaNotaProcedente");
  // ORDEM-DUET 1579: a denúncia segue o mesmo molde (apertado depois da leitura do coordenador).
  for (const [nome, c] of [["anulação", anul], ["devolução", dev], ["denúncia de nota", den]] as const) {
    const resp = c.indexOf("responderComoAdmin(");
    const res = c.indexOf("resolverChamadoPelaDecisao(");
    assert.ok(resp >= 0 && res > resp, `${nome}: resolve depois de responder`);
  }
});

// ORDEM-DUET 1583: "resolve só se a resposta gravou" precisa que responderComoAdmin DIGA quando a mensagem não gravou —
// a falha do insert devolve ok: false antes de mexer no estado do chamado (antes, o erro do insert era ignorado).
test("responderComoAdmin devolve ok: false quando a mensagem não grava, antes de mexer no chamado", () => {
  const r = corpoDe(fonte("src/lib/data/atendimento-actions.ts"), "responderComoAdmin");
  const ins = r.search(/const \{ error: erroDaMensagem \} = await ctx\.admin\.from\("chamado_mensagens"\)\.insert\(/);
  const ret = r.search(/if \(erroDaMensagem\) return \{ ok: false, error: [^}]+\};/);
  const upd = r.indexOf('status: "aguardando_usuario"');
  assert.ok(ins >= 0 && ret > ins && upd > ret, "o erro do insert é conferido e devolvido antes de o chamado mudar");
});

test("as três decisões só resolvem quando a resposta deu ok", () => {
  const anul = corpoDe(fonte("src/lib/data/anulacao-actions.ts"), "anularRegistroPelaCentral");
  const dev = corpoDe(fonte("src/lib/data/devolucao-caucao-actions.ts"), "decidirDevolucaoPelaCentral");
  const den = fonte("src/lib/parceiros/admin-actions.ts");
  for (const [nome, c] of [["anulação", anul], ["devolução", dev], ["denúncia de nota", den]] as const)
    assert.match(c, /if \(resposta\.ok\) await resolverChamadoPelaDecisao\(/, nome);
});
