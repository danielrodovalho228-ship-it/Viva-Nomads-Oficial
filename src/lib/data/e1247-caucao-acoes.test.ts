/*
  E1247, passo 2 — PR 3, a caução: onde os dois avisos se RESOLVEM (PRONTIDAO-E1247-PR3-v3, secções 3.2 e 3.3; ORDEM-DUET
  1372, decisões 2 e 3). Corre as AÇÕES REAIS do E1248 e a rotina de hora a hora no harness e1248-harness, com a chave
  dos prazos ligada e o dia do corte; o aviso grava-se pela gravarAviso real num banco falso fiel.
   - o dono regista a devolução: saem os avisos 1 e 2 DELE (o do morador fica);
   - o morador responde (confirma ou contesta): sai o aviso 1 dele;
   - a confirmação, por qualquer dos quatro caminhos ou pelo reparo do P11: saem os avisos 1 e 2 das duas partes;
   - a Central decide "não vale" com a pendência em vigor: o aviso 2 renasce, crítico, ao dono.
  Casos K2, K3, K5, K6, K10 e K11.
  Roda: node --test src/lib/data/e1247-caucao-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const docs = (await import("./documentos-actions.ts")) as unknown as {
  registrarDevolucaoCaucao: (i: { contratoId: string; valorDevolvido: number; dataDevolucao: string; meio: string }) => Promise<{ ok: boolean; error?: string; id?: string }>;
  responderDevolucaoCaucao: (id: string, r: "confirmar" | "contestar", motivo?: string) => Promise<{ ok: boolean; error?: string }>;
};
const acoes = (await import("./devolucao-caucao-actions.ts")) as unknown as {
  anexarComprovanteDaDevolucao: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  decidirDevolucaoPelaCentral: (i: { chamadoId: string; decisao: "confirmada" | "nao_confirmada"; motivo?: string }) => Promise<{ ok: boolean; error?: string }>;
};
const servidor = (await import("../caucao/devolucao-servidor.ts")) as unknown as { rodarDevolucaoCaucao: (admin: unknown, agora: Date) => Promise<unknown> };
const prazos = (await import("../caucao/prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<unknown> };

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const EQUIPE = "e0e0e0e0-0000-4000-8000-000000000003";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const H = 3_600_000;
const DEVIDA = "caucao_devolucao_devida";
const ATRASADA = "caucao_devolucao_atrasada";

let db: ReturnType<typeof criarBanco>;
const como = (uid: string | null) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null } }) } };
  g.__e1248EhEquipe = uid === EQUIPE;
};
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-10-01";
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ fim: "2026-10-15" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    // A linha de prazos, já com a pendência do dia 30 (a saída foi a 15/10).
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-10-15", parecer_em: null, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: "2026-11-15T03:00:00.000Z" }],
    caucao_desconto_itens: [],
    caucao_acertos: [],
    chamados: [],
    chamado_mensagens: [],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", is_teste: false, full_name: "Dono" },
      { id: MORADOR, email: "morador@teste.invalid", is_teste: false, full_name: "Morador" },
    ],
  });
  // Os dois avisos da rotina dos prazos, já gravados: o 1 aos dois, o 2 ao dono.
  for (const [id, evento, uid, prioridade] of [["dev-d", DEVIDA, DONO, "normal"], ["dev-m", DEVIDA, MORADOR, "normal"], ["atr-d", ATRASADA, DONO, "critico"]] as const) {
    db.banco.avisos.push({ id, usuario_id: uid, evento, ref_id: C, prioridade, titulo: "x", url: "/x", lido_em: null, resolvido_em: null, criado_em: "2026-11-15T03:00:00.000Z" });
  }
  // O aviso de assinar do mesmo contrato: nenhuma destas ações o toca.
  db.banco.avisos.push({ id: "assinar", usuario_id: DONO, evento: "contract_status", ref_id: C, prioridade: "critico", titulo: "Assinar", url: "/x", lido_em: null, resolvido_em: null, criado_em: "2026-10-01T10:00:00.000Z" });
  g.__e1248Admin = db.admin;
  g.__e1248Observador = null;
  g.__e1248Envios = [];
  g.__e1248FalhaNotify = false;
  g.__e1248Chamados = [];
  g.__e1248Respostas = [];
  g.__e1248Termos = [];
  g.__e1248FalhaChamado = false;
  g.__e1248SoSino = false;
  como(null);
});

const aviso = (id: string) => db.banco.avisos.find((a) => a.id === id)!;
const aberto = (id: string) => (aviso(id).resolvido_em ?? null) === null;
const acerto = (id: string) => db.banco.caucao_acertos.find((a) => a.id === id)!;
const atrasosAbertos = () => db.banco.avisos.filter((a) => a.evento === ATRASADA && a.usuario_id === DONO && (a.resolvido_em ?? null) === null);
function semearAcerto(extra: Linha = {}): string {
  const id = globalThis.crypto.randomUUID();
  db.banco.caucao_acertos.push({
    id, contrato_id: C, tipo: "devolucao_integral", caucao_total: 3200, valor_devolvido: 3200, data_devolucao: "2026-11-27", meio: "pix",
    status: "aguardando_confirmacao", registrado_por: DONO, confirmado_em: null, created_at: "2026-11-27T13:00:00.000Z", aviso_em: new Date(Date.now() - 2 * H).toISOString(),
    lembrete_em: null, confirmacao_via: null, contestacao_motivo: null, contestado_em: null, chamado_id: null, central_decisao: null, central_decidido_em: null,
    central_decidido_por: null, central_motivo: null, comprovante_path: null, comprovante_pedido_em: null, comprovante_anexado_em: null, comprovante_lembrete_em: null,
    ...extra,
  });
  return id;
}
const PDF = async () => {
  const { PDFDocument } = await import("pdf-lib");
  const d = await PDFDocument.create();
  d.addPage([200, 200]);
  return d.save();
};
async function disputa(): Promise<{ id: string; chamadoId: string }> {
  const id = semearAcerto({ aviso_em: new Date(Date.now() - 30 * H).toISOString() });
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "contestar", "Não recebi o valor.")).ok, true);
  como(DONO);
  const fd = new FormData();
  fd.set("acertoId", id);
  fd.set("arquivo", new File([(await PDF()) as BlobPart], "comprovante.pdf"));
  assert.equal((await acoes.anexarComprovanteDaDevolucao(fd)).ok, true);
  como(EQUIPE);
  return { id, chamadoId: String(acerto(id).chamado_id) };
}

test("K2 e K5. o dono regista a devolução (depois dos 30 dias): saem os avisos 1 e 2 DELE; o do morador fica; a pendência e o bloqueio ficam até à confirmação", async () => {
  como(DONO);
  const r = await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 3200, dataDevolucao: "2026-11-27", meio: "pix" });
  assert.equal(r.ok, true, r.error);
  assert.equal(aberto("dev-d"), false, "o aviso 1 do dono sai");
  assert.equal(aberto("atr-d"), false, "o aviso 2 sai no registo (decisão 2 da ORDEM-1372)");
  assert.equal(aberto("dev-m"), true, "o do morador fica: a vez é dele");
  assert.equal(aberto("assinar"), true, "o aviso de assinar não é tocado");
  const l = db.banco.caucao_prazos[0];
  assert.ok(l.pendencia_em, "a pendência fica");
  assert.equal(l.devolvida_em ?? null, null, "a devolução não está confirmada: o bloqueio fica");
});

test("K3. o morador confirma: sai o aviso 1 dele (e, pela confirmação, todos: K11)", async () => {
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  assert.equal(aberto("dev-m"), false);
});

test("K6. o morador contesta: sai o aviso 1 dele; o 2 do dono já saiu no registo e não renasce com a disputa aberta", async () => {
  como(DONO);
  assert.equal((await docs.registrarDevolucaoCaucao({ contratoId: C, valorDevolvido: 3200, dataDevolucao: "2026-11-27", meio: "pix" })).ok, true);
  const [a] = db.banco.caucao_acertos;
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(String(a.id), "contestar", "Não recebi o valor.")).ok, true);
  assert.equal(aberto("dev-m"), false, "o aviso 1 do morador sai");
  assert.equal(aberto("dev-d"), false);
  assert.equal(aberto("atr-d"), false);
  await prazos.rodarCaucaoPrazos(db.admin, new Date("2026-12-10T15:00:00.000Z"));
  assert.equal(atrasosAbertos().length, 0, "com a disputa aberta, a rotina não o faz renascer");
});

test("K10. a Central decide \"não vale\" com a pendência em vigor: o aviso 2 renasce, crítico, ao dono", async () => {
  aviso("atr-d").resolvido_em = "2026-11-27T13:00:00.000Z";
  const { chamadoId } = await disputa();
  assert.equal(atrasosAbertos().length, 0);
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "nao_confirmada", motivo: "O comprovante mostra outro valor." })).ok, true);
  const renascidos = atrasosAbertos();
  assert.equal(renascidos.length, 1, "renasce");
  assert.equal(renascidos[0].prioridade, "critico");
  assert.equal(renascidos[0].ref_id, C);
});

test("K10. o \"não vale\" sem pendência em vigor: o aviso 2 não renasce", async () => {
  aviso("atr-d").resolvido_em = "2026-11-27T13:00:00.000Z";
  db.banco.caucao_prazos[0].pendencia_em = null;
  const { chamadoId } = await disputa();
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "nao_confirmada", motivo: "O comprovante mostra outro valor." })).ok, true);
  assert.equal(atrasosAbertos().length, 0);
});

const todosFora = (nome: string) => {
  for (const id of ["dev-d", "dev-m", "atr-d"]) assert.equal(aberto(id), false, `${nome}: ${id} sai`);
  assert.equal(aberto("assinar"), true, `${nome}: o de assinar fica`);
};

test("K11, caminho 1. o morador confirma: saem os avisos 1 e 2 das duas partes", async () => {
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  todosFora("o morador confirma");
});

test("K11, caminho 2. a falta de resposta pela rotina de hora a hora", async () => {
  semearAcerto({ aviso_em: "2026-11-20T13:00:00.000Z" });
  await servidor.rodarDevolucaoCaucao(db.admin, new Date("2026-11-25T13:30:00.000Z"));
  todosFora("a rotina de hora a hora");
});

test("K11, caminho 3. a falta de resposta pela resposta tardia do morador", async () => {
  const id = semearAcerto({ aviso_em: new Date(Date.now() - 121 * H).toISOString() });
  como(MORADOR);
  await docs.responderDevolucaoCaucao(id, "confirmar");
  assert.equal(acerto(id).confirmacao_via, "falta_de_resposta");
  todosFora("a resposta tardia");
});

test("K11, caminho 4. a Central decide \"vale\"", async () => {
  const { chamadoId } = await disputa();
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "confirmada" })).ok, true);
  todosFora("a Central");
});

test("K11, o reparo do P11. o acerto confirmado com a linha sem devolução: a rotina dos prazos repara-a e os avisos saem", async () => {
  semearAcerto({ status: "devolvida_integral", confirmado_em: "2026-11-22T18:00:00.000Z", confirmacao_via: "morador" });
  await prazos.rodarCaucaoPrazos(db.admin, new Date("2026-12-10T15:00:00.000Z"));
  assert.equal(db.banco.caucao_prazos[0].devolvida_em, "2026-11-22T18:00:00.000Z");
  todosFora("o P11");
});

test("K10. a chave vive na função: sem o dia do corte, o \"não vale\" não faz renascer o aviso do atraso", async () => {
  aviso("atr-d").resolvido_em = "2026-11-27T13:00:00.000Z";
  const { chamadoId } = await disputa();
  delete process.env.CAUCAO_PRAZOS_CORTE;
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "nao_confirmada", motivo: "O comprovante mostra outro valor." })).ok, true, "a decisão grava na mesma");
  assert.equal(atrasosAbertos().length, 0);
});

test("A16 (ORDEM-1387). o \"não vale\" com a pendência gravada mas a devolução já feita nos prazos: o aviso 2 não renasce", async () => {
  aviso("atr-d").resolvido_em = "2026-11-27T13:00:00.000Z";
  db.banco.caucao_prazos[0].devolvida_em = "2026-11-26T10:00:00.000Z";
  const { chamadoId } = await disputa();
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "nao_confirmada", motivo: "O comprovante mostra outro valor." })).ok, true);
  assert.equal(atrasosAbertos().length, 0);
});

test("A11c (ORDEM-1387). a confirmação resolve os avisos também quando a escrita CRIA a linha (não havia linha de prazos)", async () => {
  db.banco.caucao_prazos = [];
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  assert.ok(db.banco.caucao_prazos[0]?.devolvida_em, "a linha nasceu já devolvida");
  todosFora("a escrita criada");
});

test("A11c (ORDEM-1387). a confirmação resolve os avisos também quando a linha JÁ estava devolvida", async () => {
  db.banco.caucao_prazos[0].devolvida_em = "2026-11-26T10:00:00.000Z";
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  assert.equal(db.banco.caucao_prazos[0].devolvida_em, "2026-11-26T10:00:00.000Z", "a primeira hora fica");
  todosFora("a linha já devolvida");
});
