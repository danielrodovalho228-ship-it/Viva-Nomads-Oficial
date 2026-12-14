/*
  Pista 3, mordida do #4604 (Proposta e contrato, fatia 2: o contrato). O C1–C9 cobria as regras puras e as telas; a
  leitura do servidor e o lembrete só por texto. Aqui correm de verdade sobre o banco falso (e4604-harness/loader.mjs
  troca só a sessão, o cliente de serviço, o envio da mensagem e o detalhe do contrato):
    S1  a leitura: o papel, os nomes, a caução do 1.º BLOCO (não do primeiro da lista nem a soma), o 1.º pagamento com o
        preparo, e o tipo de pessoa de QUEM RECEBE (o proprietário), também quando quem vê é a moradora;
    S2  quem não é parte não lê nada; nome com "@" não aparece;
    S3  o último lembrete é o MEU, nesta conversa: o texto com o prefixo escrito pela outra parte, ou o meu lembrete
        noutra conversa, não contam;
    S4  a falha da leitura do contrato ou do lembrete lança (a tela mostra "não carregou");
    L1  lembrar: quem não pode não envia; o de hoje já foi, não envia; a falha da leitura não envia; a mensagem vai à
        OUTRA parte, com o nome dela, e a falha do envio volta como erro;
    T1  as telas: contrato não ativo ou assinatura fechada = sem prazo e sem "se o prazo passar"; sem âncora, sem a frase;
        o pagamento anulado não pede nota; sem caução, sem a frase da caução; a data ilegível = vazio;
    T2  a ligação: os documentos que falharam aparecem como falha, não como "ainda sem pagamento".
  Roda: node --test src/lib/contrato/e4604-contrato-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { conversationId } from "../messages/conversation-id.ts";

register(pathToFileURL("src/lib/contrato/e4604-harness/loader.mjs"));
const V = await import("../data/contrato-telas-servidor.ts");
const L = await import("../data/lembrete-assinatura-actions.ts");
const R = await import("./telas-contrato.ts");
const h = await import("./f2-tela-harness/telas.ts");
const { CAUCAO_FRASE } = await import("../../config/textos-regulados.ts");

const DONO = "aaaaaaaa-0000-4000-8000-000000000001";
const INQ = "bbbbbbbb-0000-4000-8000-000000000002";
const ALHEIO = "99999999-0000-4000-8000-000000000009";
const IM = "dddddddd-0000-4000-8000-000000000004";
const OUTRO_IM = "dddddddd-0000-4000-8000-000000000005";
const C = "cccccccc-0000-4000-8000-000000000003";
const CONVERSA = conversationId(INQ, DONO, IM);
const OUTRA_CONVERSA = conversationId(INQ, DONO, OUTRO_IM);

type G = { user?: { id: string }; sessao?: unknown; admin?: unknown; contrato?: unknown; enviadas?: { receiverId: string; propertyId?: string; body: string }[]; resposta?: unknown };
const g = globalThis as unknown as { __e4604: G };

/** O banco falso não tem `like`: o prefixo ("abc%") vira o intervalo [abc, abc￿). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const comLike = (a: any) => ({ ...a, from: (t: string) => { const q = a.from(t); q.like = (c: string, p: string) => q.gte(c, p.slice(0, -1)).lt(c, p.slice(0, -1) + "￿"); return q; } });

function banco(o: { user?: string; mensagens?: Record<string, unknown>[]; perfis?: Record<string, unknown>[] } = {}) {
  const db = criarBanco({
    contratos: [{ id: C, tenant_id: INQ, property_id: IM, prazo_total_dias: 60, lead_id: null, proposta_id: null, pets_regras_congeladas: null, properties: { owner_id: DONO },
      contrato_blocos: [
        { numero_bloco: 2, meses: 1, inicio: "2027-02-01", fim: "2027-02-28", valor: 3000, caucao: 700, status: "pendente" },
        { numero_bloco: 1, meses: 1, inicio: "2027-01-02", fim: "2027-01-31", valor: 3000, caucao: 800, status: "pendente" },
      ] }],
    properties: [{ id: IM, owner_id: DONO, prep_fee: 250, condo_fee: 0 }],
    profiles: o.perfis ?? [{ id: DONO, full_name: "Daniel Dono", person_type: "pj" }, { id: INQ, full_name: "Ana Souza", person_type: "pf" }],
    messages: o.mensagens ?? [],
  });
  g.__e4604 = { user: { id: o.user ?? DONO }, sessao: comLike(db.admin), admin: comLike(db.admin), enviadas: [] };
  return db;
}

test("S1 a leitura: o papel, os nomes, o 1.º bloco (caução e 1.º pagamento com o preparo) e o tipo de quem recebe", async () => {
  banco();
  const t = await V.lerTelasDoContrato(C);
  assert.ok(t);
  assert.equal(t.papel, "proprietario");
  assert.deepEqual(t.nomes, { proprietario: "Daniel Dono", inquilino: "Ana Souza" });
  assert.equal(t.caucaoPrimeiroBloco, 800, "o bloco 1, não o primeiro da lista (700) nem a soma (1.500)");
  assert.equal(t.primeiroPagamento, 3250, "3.000 + preparo 250");
  assert.equal(t.tipoPessoaDeQuemRecebe, "pj");
  assert.equal(t.conversaUrl, `/dashboard/mensagens?conversa=${CONVERSA}`);
  banco({ user: INQ });
  const m = await V.lerTelasDoContrato(C);
  assert.equal(m?.papel, "inquilino");
  assert.equal(m?.tipoPessoaDeQuemRecebe, "pj", "quem recebe é o proprietário, também quando quem vê é a moradora");
});

test("S2 quem não é parte não lê nada; nome com '@' não aparece", async () => {
  banco({ user: ALHEIO });
  assert.equal(await V.lerTelasDoContrato(C), null);
  banco({ perfis: [{ id: DONO, full_name: "dono@x.com", person_type: "pf" }, { id: INQ, full_name: "ana@x.com", person_type: "pf" }] });
  assert.deepEqual((await V.lerTelasDoContrato(C))?.nomes, { proprietario: "Proprietário", inquilino: "Morador" });
});

test("S3 o último lembrete é o meu, nesta conversa", async () => {
  const lembrete = (o: Record<string, unknown>) => ({ id: String(Math.random()), body: `${R.PREFIXO_LEMBRETE} Ana, falta a sua assinatura.`, ...o });
  banco({
    mensagens: [
      lembrete({ conversation_id: CONVERSA, sender_id: INQ, receiver_id: DONO, created_at: "2026-12-12T11:00:00Z" }),
      lembrete({ conversation_id: OUTRA_CONVERSA, sender_id: DONO, receiver_id: INQ, created_at: "2026-12-12T10:00:00Z" }),
      { id: "m3", conversation_id: CONVERSA, sender_id: DONO, receiver_id: INQ, body: "Olá, tudo bem?", created_at: "2026-12-12T09:00:00Z" },
      lembrete({ conversation_id: CONVERSA, sender_id: DONO, receiver_id: INQ, created_at: "2026-12-10T08:00:00Z" }),
    ],
  });
  assert.equal((await V.lerTelasDoContrato(C))?.ultimoLembreteEm, "2026-12-10T08:00:00Z");
  banco({ mensagens: [lembrete({ conversation_id: CONVERSA, sender_id: INQ, receiver_id: DONO, created_at: "2026-12-12T11:00:00Z" })] });
  assert.equal((await V.lerTelasDoContrato(C))?.ultimoLembreteEm, null, "o texto da outra parte não conta como meu");
});

test("S4 a falha da leitura do contrato ou do lembrete lança", async () => {
  banco().falhas.add("contratos:select");
  await assert.rejects(() => V.lerTelasDoContrato(C), new RegExp(V.MSG_TELAS_CONTRATO_SEM_LEITURA.slice(0, 30)));
  banco().falhas.add("messages:select");
  await assert.rejects(() => V.lerTelasDoContrato(C), new RegExp(V.MSG_TELAS_CONTRATO_SEM_LEITURA.slice(0, 30)));
});

const contrato = (o: Record<string, unknown> = {}) => ({ papel: "proprietario", assinadoProprietarioEm: "2026-12-12T09:00:00Z", assinadoInquilinoEm: null, assinaturaFechada: false, status: "ativo", ...o });

test("L1 lembrar: só quem pode, um por dia, à OUTRA parte com o nome dela; as falhas voltam como erro e nada se envia", async () => {
  banco();
  g.__e4604.contrato = contrato({ assinadoProprietarioEm: null });
  assert.deepEqual(await L.lembrarAssinatura(C), { ok: false, error: R.MSG_LEMBRETE_NAO_CABE });
  assert.equal(g.__e4604.enviadas?.length, 0);

  banco({ mensagens: [{ id: "m", conversation_id: CONVERSA, sender_id: DONO, receiver_id: INQ, body: `${R.PREFIXO_LEMBRETE} Ana`, created_at: new Date(Date.now() - 3_600_000).toISOString() }] });
  g.__e4604.contrato = contrato();
  assert.deepEqual(await L.lembrarAssinatura(C), { ok: false, error: R.MSG_LEMBRETE_JA_ENVIADO });
  assert.equal(g.__e4604.enviadas?.length, 0);

  banco().falhas.add("messages:select");
  g.__e4604.contrato = contrato();
  assert.deepEqual(await L.lembrarAssinatura(C), { ok: false, error: "Não foi possível enviar o lembrete agora. Tente de novo em instantes." }, "falha de leitura não é 'contrato não encontrado'");
  assert.equal(g.__e4604.enviadas?.length, 0);

  banco();
  g.__e4604.contrato = contrato();
  assert.deepEqual(await L.lembrarAssinatura(C), { ok: true });
  assert.deepEqual(g.__e4604.enviadas, [{ receiverId: INQ, propertyId: IM, body: R.textoDoLembrete("Ana") }]);

  banco({ user: INQ });
  g.__e4604.contrato = contrato({ papel: "inquilino", assinadoProprietarioEm: null, assinadoInquilinoEm: "2026-12-12T09:00:00Z" });
  assert.deepEqual(await L.lembrarAssinatura(C), { ok: true });
  assert.deepEqual(g.__e4604.enviadas, [{ receiverId: DONO, propertyId: IM, body: R.textoDoLembrete("Daniel") }]);

  banco();
  g.__e4604.contrato = contrato();
  g.__e4604.resposta = { ok: false, error: "caiu" };
  assert.deepEqual(await L.lembrarAssinatura(C), { ok: false, error: "caiu" });
});

test("T1 as telas: sem prazo fora do contrato ativo e aberto; sem âncora, sem a frase; anulado não pede nota; sem caução, sem a frase", () => {
  for (const o of [{ status: "cancelado" }, { fechada: true, ancoraAssinaturaEm: "2026-12-11T21:00:00Z" }]) {
    const html = h.assinaturas(o);
    assert.doesNotMatch(html, /contrato-prazo-assinatura|contrato-se-o-prazo-passar/, JSON.stringify(o));
  }
  assert.doesNotMatch(h.assinaturas({ ancoraAssinaturaEm: null }), /contrato-se-o-prazo-passar/);
  const anulado = { pagamentoId: "p", tipo: "Aluguel", total: 3650, documentoId: null, anulada: true };
  assert.doesNotMatch(h.documentos({ tipoPessoaDeQuemRecebe: "pj" }, { documentos: [], recibos: [anulado] }), /contrato-nota-a-anexar/);
  const semCaucao = h.textoDe(h.entrada({ assinadoInquilinoEm: "2026-12-12T10:00:00Z", caucaoPrimeiroBloco: 0 }));
  assert.ok(!semCaucao.includes(CAUCAO_FRASE), semCaucao);
  assert.equal(R.dataHoraBR("lixo"), "");
  assert.equal(R.entradaDoContrato({ assinadoPelasDuas: true, primeiroPagamento: 0, caucao: 500 }), null, "sem 1.º pagamento, sem tela da entrada");
  assert.deepEqual(R.entradaDoContrato({ assinadoPelasDuas: true, primeiroPagamento: 100.1, caucao: 200.2 }), { primeiroPagamento: 100.1, caucao: 200.2, total: 300.3 });
  assert.equal(R.entradaDoContrato({ assinadoPelasDuas: true, primeiroPagamento: 100, caucao: -5 })?.caucao, null);
  assert.equal(R.prazoDaAssinatura("2026-12-12T12:00:00Z", Date.parse("2026-12-12T12:00:00Z")), null, "no instante do prazo, já passou");
  assert.equal(R.prazoDaAssinatura("2026-12-12T12:30:00Z", Date.parse("2026-12-12T12:00:00Z")), "Falta 1 hora para o prazo fechar");
  assert.equal(R.lembreteCabe({ papel: "proprietario", assinadoProprietarioEm: "x", assinadoInquilinoEm: null, fechada: false, status: "cancelado" }), false);
});

test("T2 a ligação: os documentos que falharam chegam à tela como falha", () => {
  const det = fonteSemComentarios(readFileSync("src/components/contrato/contrato-detalhe.tsx", "utf8"));
  assert.match(det, /\.then\(\(r\) => \(r\[c\.id\] && !r\[c\.id\]\.falhou \? r\[c\.id\] : \("falhou" as const\)\)\)/);
});
