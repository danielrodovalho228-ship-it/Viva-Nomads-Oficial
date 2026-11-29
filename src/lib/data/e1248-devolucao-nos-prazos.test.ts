/*
  E1248 PR 2 — a devolução chega aos prazos (ESPEC-E1248 v13, secções 3.1 e 3.2; ORDENS-DUET 1365 e 1375). Corre no
  harness e1248-harness: as AÇÕES REAIS da resposta e da decisão da Central e a ROTINA REAL de hora a hora; o banco falso é
  fiel ao "gravar ou atualizar" (a linha que já existe atualiza-se, não fica em dobro).
  Uma função só faz a escrita; QUATRO caminhos chamam-na, cada um com a SUA hora (a que gravou no acerto):
   1. o morador confirma (a hora do clique);
   2. a rotina de hora a hora confirma por falta de resposta (a hora do fim do prazo);
   3. a resposta tardia do morador confirma por falta de resposta, pela mesma função (a hora do fim do prazo);
   4. a Central decide "vale" (a hora da decisão). "Não vale": nada é gravado.
  A chave (o dia do corte, variável só do servidor) vive DENTRO da função. A escrita espera-se (nada de after()).
  Casos: T2 (pelos dois caminhos), T4, T5, P1, P2, P6, P7, P8 e a chave do corte. O P9 (a chave desligada) está na trava
  da máquina (e1248-devolucao-maquina.test.ts), que corre com a chave desligada.
  Roda: node --test src/lib/data/e1248-devolucao-nos-prazos.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const docs = (await import("./documentos-actions.ts")) as unknown as {
  responderDevolucaoCaucao: (id: string, r: "confirmar" | "contestar", motivo?: string) => Promise<{ ok: boolean; error?: string }>;
};
const acoes = (await import("./devolucao-caucao-actions.ts")) as unknown as {
  anexarComprovanteDaDevolucao: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  decidirDevolucaoPelaCentral: (i: { chamadoId: string; decisao: "confirmada" | "nao_confirmada"; motivo?: string }) => Promise<{ ok: boolean; error?: string }>;
};
const servidor = (await import("../caucao/devolucao-servidor.ts")) as unknown as { rodarDevolucaoCaucao: (admin: unknown, agora: Date) => Promise<unknown> };
const prazos = (await import("../caucao/prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ contratos: number }> };
const escrita = (await import("../caucao/devolucao-nos-prazos.ts").catch(() => ({}))) as {
  gravarDevolucaoNosPrazos?: (admin: unknown, i: { contratoId: string; devolvidaEm: string }) => Promise<string>;
};
const gravar = (i: { contratoId: string; devolvidaEm: string }) => {
  assert.equal(typeof escrita.gravarDevolucaoNosPrazos, "function", "gravarDevolucaoNosPrazos existe");
  return escrita.gravarDevolucaoNosPrazos!(db.admin, i);
};

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const EQUIPE = "e0e0e0e0-0000-4000-8000-000000000003";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const H = 3_600_000;
const CORTE = "2026-10-01";

let db: ReturnType<typeof criarBanco>;
const como = (uid: string | null) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null } }) } };
  g.__e1248EhEquipe = uid === EQUIPE;
};
const contrato = (extra: Linha = {}): Linha => ({
  id: C, status: "concluido", tenant_id: MORADOR, garantia: "caucao", encerrado_em: null,
  properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ fim: "2026-10-31" }, { fim: "2026-11-15" }], ...extra,
});

beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = CORTE;
  db = criarBanco({
    contratos: [contrato()],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: [],
    caucao_desconto_itens: [],
    caucao_acertos: [],
    chamados: [],
    chamado_mensagens: [],
    avisos: [],
    profiles: [
      { id: DONO, is_teste: false, full_name: "Dono" },
      { id: MORADOR, is_teste: false, full_name: "Morador" },
    ],
  });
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

const linhas = () => db.banco.caucao_prazos;
const linha = () => linhas().find((l) => l.contrato_id === C);
const acerto = (id: string) => db.banco.caucao_acertos.find((a) => a.id === id)!;
/** A linha de prazos que a rotina diária já criou, à espera da devolução. */
const semearLinha = (extra: Linha = {}) => linhas().push({ contrato_id: C, saida_em: "2026-11-15", parecer_em: null, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, ...extra });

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

// ——————————————————————————————— os quatro caminhos ———————————————————————————————

test("caminho 1. o morador confirma: a linha fica devolvida com a hora do clique (a que ficou no acerto)", async () => {
  semearLinha();
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  const a = acerto(id);
  assert.ok(a.confirmado_em);
  assert.equal(linha()?.devolvida_em, a.confirmado_em, "a hora que o sítio gravou no acerto");
  assert.equal(linhas().length, 1);
});

test("T2, caminho 2. a rotina de hora a hora confirma por falta de resposta: a devolução nos prazos tem a hora do fim do prazo", async () => {
  semearLinha();
  const id = semearAcerto({ aviso_em: "2026-11-20T13:00:00.000Z" });
  await servidor.rodarDevolucaoCaucao(db.admin, new Date("2026-11-25T13:30:00.000Z"));
  assert.equal(acerto(id).confirmacao_via, "falta_de_resposta");
  assert.equal(linha()?.devolvida_em, "2026-11-25T13:00:00.000Z");
});

test("T2, caminho 3. a resposta tardia do morador confirma por falta de resposta e grava nos prazos, com a hora do fim do prazo", async () => {
  semearLinha();
  const aviso = new Date(Date.now() - 121 * H).toISOString();
  const id = semearAcerto({ aviso_em: aviso });
  como(MORADOR);
  const r = await docs.responderDevolucaoCaucao(id, "confirmar");
  assert.equal(r.ok, false, "a resposta tardia não vale");
  assert.equal(acerto(id).confirmacao_via, "falta_de_resposta");
  assert.equal(linha()?.devolvida_em, new Date(Date.parse(aviso) + 120 * H).toISOString());
});

test("T4, caminho 4. a Central decide \"vale\": a devolução é gravada nos prazos com a hora da decisão", async () => {
  semearLinha();
  const { id, chamadoId } = await disputa();
  assert.equal(linha()?.devolvida_em, null, "contestada: nada gravado ainda");
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "confirmada" })).ok, true);
  assert.equal(linha()?.devolvida_em, acerto(id).confirmado_em);
  assert.equal(acerto(id).confirmado_em, acerto(id).central_decidido_em);
});

test("T4. a Central decide \"não vale\": nada é gravado nos prazos", async () => {
  semearLinha();
  const { chamadoId } = await disputa();
  assert.equal((await acoes.decidirDevolucaoPelaCentral({ chamadoId, decisao: "nao_confirmada", motivo: "O comprovante mostra outro valor." })).ok, true);
  assert.equal(linha()?.devolvida_em, null);
});

// ——————————————————————————————— o que a escrita faz ———————————————————————————————

test("P1. a confirmação antes de a rotina criar a linha: a linha nasce já devolvida, com o dia da saída; a rotina seguinte não a toca", async () => {
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  assert.equal(linhas().length, 1);
  assert.equal(linha()?.saida_em, "2026-11-15", "a mesma conta da rotina: o fim do último bloco");
  assert.equal(linha()?.devolvida_em, acerto(id).confirmado_em);
  const antes = JSON.stringify(linha());
  const r = await prazos.rodarCaucaoPrazos(db.admin, new Date("2026-12-20T15:00:00.000Z"));
  assert.equal(linhas().length, 1, "o gravar-ou-atualizar da rotina não a duplica");
  assert.equal(JSON.stringify(linha()), antes, "a rotina não a toca");
  assert.equal(r.contratos, 0);
});

test("P2. a confirmação com a pendência já gravada: a pendência fica como histórico", async () => {
  semearLinha({ pendencia_em: "2026-12-17T03:00:00.000Z" });
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  assert.equal(linha()?.pendencia_em, "2026-12-17T03:00:00.000Z");
  assert.ok(linha()?.devolvida_em);
});

test("a escrita não reescreve uma devolução já gravada (a primeira hora fica)", async () => {
  semearLinha({ devolvida_em: "2026-11-30T10:00:00.000Z" });
  assert.equal(await gravar({ contratoId: C, devolvidaEm: "2026-12-01T10:00:00.000Z" }), "ja_devolvida");
  assert.equal(linha()?.devolvida_em, "2026-11-30T10:00:00.000Z");
  assert.equal(linhas().length, 1);
});

test("P7. o contrato encerrado antes do fim do último bloco: a linha nasce com o dia do encerramento (Brasília)", async () => {
  db.banco.contratos[0] = contrato({ encerrado_em: "2026-11-06T01:30:00.000Z" });
  assert.equal(await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" }), "criada");
  assert.equal(linha()?.saida_em, "2026-11-05", "01:30Z do dia 6 ainda é dia 5 em Brasília");
});

test("T5. o contrato que saiu no dia do corte, ou antes, não ganha linha (\"depois do dia\", à letra)", async () => {
  for (const fim of ["2026-10-01", "2026-09-20"]) {
    db.banco.contratos[0] = contrato({ contrato_blocos: [{ fim }] });
    await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" });
    assert.equal(linhas().length, 0, fim);
  }
  db.banco.contratos[0] = contrato({ contrato_blocos: [{ fim: "2026-10-02" }] });
  await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" });
  assert.equal(linha()?.saida_em, "2026-10-02", "o dia seguinte ao corte entra");
});

test("P6 e P8. sem caução recebida, ou com seguro-fiança: não ganha linha", async () => {
  db.banco.pagamentos_bloco = [
    { contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: false, anulado_em: null },
    { contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: "2026-11-01T00:00:00.000Z" },
    { contrato_id: C, tipo: "aluguel", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null },
  ];
  await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" });
  assert.equal(linhas().length, 0, "P6");
  db.banco.pagamentos_bloco = [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }];
  db.banco.contratos[0] = contrato({ garantia: "seguro_fianca" });
  await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" });
  assert.equal(linhas().length, 0, "P8");
});

test("a chave vive DENTRO da função: sem o dia do corte, nada é gravado — nem na linha que já existe", async () => {
  semearLinha();
  delete process.env.CAUCAO_PRAZOS_CORTE;
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true, "a máquina corre na mesma");
  assert.equal(linha()?.devolvida_em, null);
  process.env.CAUCAO_PRAZOS_CORTE = "01/10/2026";
  await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" });
  assert.equal(linha()?.devolvida_em, null, "um dia do corte mal escrito vale como nenhum");
});

test("a escrita que falha não derruba a confirmação (a rotina dos prazos repara-a: P11)", async () => {
  semearLinha();
  db.falhas.add("caucao_prazos:update");
  const id = semearAcerto();
  como(MORADOR);
  assert.equal((await docs.responderDevolucaoCaucao(id, "confirmar")).ok, true);
  assert.equal(acerto(id).confirmacao_via, "morador");
  assert.equal(linha()?.devolvida_em, null);
});

test("a escrita espera-se, nos três sítios (nada de after()), e recebe a hora do sítio", () => {
  const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  const sitios = { "./documentos-actions.ts": 1, "./devolucao-caucao-actions.ts": 1, "../caucao/devolucao-servidor.ts": 1 };
  for (const [p, n] of Object.entries(sitios)) {
    const s = ler(p);
    assert.equal((s.match(/await gravarDevolucaoNosPrazos\(admin, \{ contratoId: [^,]+, devolvidaEm: [^}]+\}\)/g) ?? []).length, n, p);
    assert.doesNotMatch(s, /after\([^)]*gravarDevolucaoNosPrazos/, p);
  }
  assert.doesNotMatch(ler("../caucao/devolucao-nos-prazos.ts"), /new Date\(\)|Date\.now\(\)/, "a função não lê o relógio");
});

test("a corrida: a rotina cria a linha (sem devolução) no mesmo instante em que a escrita a ia criar — a marca vale para ela", async () => {
  db.antesDe("caucao_prazos", "upsert", (banco) => {
    (banco.caucao_prazos as Linha[]).push({ contrato_id: C, saida_em: "2026-11-15", devolvida_em: null, pendencia_em: null });
  });
  assert.equal(await gravar({ contratoId: C, devolvidaEm: "2026-11-20T10:00:00.000Z" }), "gravada");
  assert.equal(linhas().length, 1);
  assert.equal(linha()?.devolvida_em, "2026-11-20T10:00:00.000Z");
});
