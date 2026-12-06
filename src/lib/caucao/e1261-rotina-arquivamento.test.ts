/*
  E1261 PR 3 — o arquivamento da disputa na rotina diária (ESPEC-E1261 v21, secção 6, saída (c); PRONTIDAO-E1261-PR3-v7, 3.5 e
  3.8; secção 10.4, avisos 13 e 14). Aos 83 dias de calendário de Brasília sem movimento, o aviso 13 aos dois, uma vez por
  ciclo; aos 90, a disputa arquivada (a função da 0374) e o aviso 14 aos dois. As horas só com prova de cada pessoa (lotes
  27 e 29): o reenvio vai só a quem falta. Um movimento recomeça o relógio e limpa a marca do aviso. Casos F4, F5, F6, F37, F39.
  Roda: node --test src/lib/caucao/e1261-rotina-arquivamento.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ liberacoes: number }> };

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const AVISO = "2026-11-10T12:00:00.000Z";
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;

let db: ReturnType<typeof criarBanco>;
const item = (id: string, valor: number, extra: Linha = {}): Linha => ({
  id, contrato_id: C, categoria: "dano", comodo: "Sala", descricao: "x", valor, status: "proposto", foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMP, retirado_em: null, status_antes_retirada: null, ...extra,
});
function semear(o: { itens?: Linha[]; linha?: Linha } = {}) {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-08", status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-11-08", parecer_em: AVISO, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, aviso_saida_em: AVISO, lembrete_parecer_em: null, aviso_parecer_em: AVISO, respostas_em: null, lembrete_resposta_em: null, aviso_fim_janela_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: o.itens ?? [item("d1", 300), item("d2", 200)],
    caucao_acertos: [],
    contratos_checkin: [],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z", fechada_em: "2026-09-03T10:00:00.000Z", prazo_em: null }],
    conferencia_itens: [],
    avisos: [{ id: "a5", usuario_id: MORADOR, evento: "caucao_descontos_pedidos", ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: AVISO }],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Dono", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Morador", is_teste: false },
    ],
  });
  g.__e1248Admin = db.admin;
  g.__e1248Envios = [];
  g.__e1248FalhaNotify = false;
  g.__e1248SoSino = false;
  g.__e1248FalhaNotifyPara = [];
  g.__e1248Observador = null;
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const D = (await import("./disputa.ts")) as unknown as Record<string, unknown>;
const { TEMPLATES } = await import("../notifications/eventos-email.ts");
const { MATRIZ_NOTIFICACOES } = await import("../../config/matriz-notificacoes.ts");
const { TEMA_POR_EVENTO } = await import("../notifications/imagens-email.ts");
const { prioridadeDoAviso } = await import("../notifications/avisos.ts");
type Envio = { event: string; userId?: string; textoAviso?: string | null };
const envios = (ev: string, uid?: string) => (g.__e1248Envios as Envio[]).filter((e) => e.event === ev && (uid ? e.userId === uid : true));
const AVISO_13 = "caucao_arquivamento_aviso";
const AVISO_14 = "caucao_disputa_arquivada";
// O envio com contestação em 14/11, 9h de Brasília; d1 contestado, d2 aceito.
const ENVIO = "2026-11-14T12:00:00.000Z";
const emDisputa = (linhaExtra: Record<string, unknown> = {}) => {
  semear({ itens: [item("d1", 300, { status: "contestado" }), item("d2", 200, { status: "aceito" })], linha: { respostas_em: ENVIO, disputa_fim_em: null, disputa_movimento_em: null, aviso_arquivamento_em: null, ...linhaExtra } });
  db.banco.caucao_propostas_acordo = [];
  db.banco.caucao_disputa_arquivamentos = [];
};
/** O dia `n` depois do envio, às 15h de Greenwich (12h de Brasília). */
const dia = (n: number) => new Date(Date.parse("2026-11-14T15:00:00.000Z") + n * 86_400_000);
const arquivamentos = () => db.banco.caucao_disputa_arquivamentos ?? [];

test("os dois eventos no catálogo, na matriz e na imagem, normais; os assuntos do coordenador", () => {
  const T = TEMPLATES as unknown as Record<string, { subject: string } | undefined>;
  assert.equal(T[AVISO_13]?.subject, "A disputa será arquivada em 7 dias");
  assert.equal(T[AVISO_14]?.subject, "Disputa arquivada");
  for (const ev of [AVISO_13, AVISO_14]) {
    assert.ok((MATRIZ_NOTIFICACOES as Record<string, unknown>)[ev], `${ev}: a matriz`);
    assert.equal((TEMA_POR_EVENTO as Record<string, string>)[ev], "contrato", `${ev}: a imagem`);
    assert.equal(prioridadeDoAviso(ev as never, "dono"), "normal");
  }
});

test("os textos 13 e 14 (secção 10.4) e o estado arquivado", () => {
  assert.equal((D.textoAvisoArquivamento as (p: { arquivaEm: string }) => string)({ arquivaEm: "2027-02-12" }), "A disputa da caução está sem movimento há 83 dias. Se nada for registrado até 12/02/2027, ela será arquivada. Para mantê-la aberta, registre uma proposta de acordo ou o resultado externo.");
  assert.equal(D.TEXTO_DISPUTA_ARQUIVADA, "A disputa da caução foi arquivada depois de 90 dias sem movimento. A Viva não decidiu nada: os itens contestados ficam como estavam, e o dossiê continua disponível no contrato. Para retomá-la, registre um acordo ou o resultado externo.");
  assert.equal(D.TITULO_ESTADO_ARQUIVADO, "Disputa arquivada");
  assert.equal((D.textoEstadoArquivado as (p: { data: string }) => string)({ data: "2027-02-12T15:00:00.000Z" }), "Arquivada em 12/02/2027, depois de 90 dias sem movimento. A Viva não decidiu nada. Para retomá-la, registre um acordo ou o resultado externo.");
});

test("F4: no dia 82, nada; no dia 83, o aviso 13 aos dois, com o dia do arquivamento; no dia 84, não repete", async () => {
  emDisputa();
  await rodarCaucaoPrazos(db.admin, dia(82));
  assert.equal(envios(AVISO_13).length, 0);
  await rodarCaucaoPrazos(db.admin, dia(83));
  const texto = (D.textoAvisoArquivamento as (p: { arquivaEm: string }) => string)({ arquivaEm: "2027-02-12" });
  for (const uid of [DONO, MORADOR]) assert.equal(envios(AVISO_13, uid)[0]?.textoAviso, texto, uid);
  assert.ok(linha().aviso_arquivamento_em, "a hora, com a prova dos dois");
  await rodarCaucaoPrazos(db.admin, dia(84));
  assert.equal(envios(AVISO_13).length, 2, "uma vez por ciclo");
  assert.equal(arquivamentos().length, 0, "ainda não arquiva");
});

test("o aviso 13 com o envio falhado a um: a hora fica vazia; no dia seguinte, só a ele, e grava", async () => {
  emDisputa();
  g.__e1248FalhaNotifyPara = [MORADOR];
  await rodarCaucaoPrazos(db.admin, dia(83));
  assert.equal(linha().aviso_arquivamento_em, null);
  g.__e1248FalhaNotifyPara = [];
  const antes = envios(AVISO_13, DONO).length;
  await rodarCaucaoPrazos(db.admin, dia(84));
  assert.equal(envios(AVISO_13, DONO).length, antes, "o dono, que já tem no sino, não recebe de novo");
  assert.ok(envios(AVISO_13, MORADOR).length >= 1);
  assert.equal(envios(AVISO_13, MORADOR).at(-1)?.textoAviso, (D.textoAvisoArquivamento as (p: { arquivaEm: string }) => string)({ arquivaEm: "2027-02-12" }), "o reenvio do dia 84 diz o mesmo dia do arquivamento (a base + 90), não o de hoje + 7 (Y10)");
  assert.ok(linha().aviso_arquivamento_em);
});

test("com o aviso 13 dado no ciclo, ele não volta, mesmo que a pessoa o tire do sino (Y7)", async () => {
  emDisputa();
  await rodarCaucaoPrazos(db.admin, dia(83));
  for (const a of db.banco.avisos ?? []) a.resolvido_em = dia(83).toISOString();
  await rodarCaucaoPrazos(db.admin, dia(84));
  assert.equal(envios(AVISO_13).length, 2);
});

test("sem item contestado, nem o aviso 13 no dia 83 (Y5)", async () => {
  semear({ itens: [item("d1", 300, { status: "aceito" })], linha: { respostas_em: ENVIO, disputa_fim_em: null, disputa_movimento_em: null, aviso_arquivamento_em: null } });
  db.banco.caucao_disputa_arquivamentos = [];
  await rodarCaucaoPrazos(db.admin, dia(83));
  assert.equal(envios(AVISO_13).length, 0);
});

test("F5: no dia 89, não arquiva; no dia 90, arquiva, e o aviso 14 aos dois, com a hora do aviso no ciclo", async () => {
  emDisputa();
  await rodarCaucaoPrazos(db.admin, dia(89));
  assert.equal(arquivamentos().length, 0);
  await rodarCaucaoPrazos(db.admin, dia(90));
  assert.equal(arquivamentos().length, 1);
  assert.equal(arquivamentos()[0].retomada_em, null);
  for (const uid of [DONO, MORADOR]) assert.equal(envios(AVISO_14, uid)[0]?.textoAviso, D.TEXTO_DISPUTA_ARQUIVADA, uid);
  assert.ok(arquivamentos()[0].avisado_em);
  await rodarCaucaoPrazos(db.admin, dia(91));
  assert.equal(arquivamentos().length, 1, "não arquiva duas vezes");
  assert.equal(envios(AVISO_14).length, 2, "nem avisa duas vezes");
});

test("F6 e F37: um movimento no dia 85 recomeça o relógio; o aviso 13 volta a sair 83 dias depois dele, uma vez", async () => {
  emDisputa();
  await rodarCaucaoPrazos(db.admin, dia(83));
  // O movimento no dia 85: a função da proposta grava a hora e limpa a marca.
  Object.assign(linha(), { disputa_movimento_em: dia(85).toISOString(), aviso_arquivamento_em: null });
  await rodarCaucaoPrazos(db.admin, dia(90));
  assert.equal(arquivamentos().length, 0, "não arquiva: o relógio recomeçou");
  await rodarCaucaoPrazos(db.admin, dia(85 + 82));
  assert.equal(envios(AVISO_13).length, 2, "ainda o do primeiro ciclo");
  await rodarCaucaoPrazos(db.admin, dia(85 + 83));
  assert.equal(envios(AVISO_13).length, 4, "o do segundo ciclo, aos dois");
});

test("a disputa encerrada, ou sem contestação, não arquiva nem avisa; com a chave desligada (F39), a rotina não toca em nada", async () => {
  emDisputa({ disputa_fim_em: dia(10).toISOString(), disputa_saida: "acordo", disputa_valor: 700, disputa_registrado_papel: "dono" });
  await rodarCaucaoPrazos(db.admin, dia(95));
  assert.equal(envios(AVISO_13).length + envios(AVISO_14).length + arquivamentos().length, 0);
  semear({ itens: [item("d1", 300, { status: "aceito" })], linha: { respostas_em: ENVIO } });
  db.banco.caucao_disputa_arquivamentos = [];
  await rodarCaucaoPrazos(db.admin, dia(95));
  assert.equal(envios(AVISO_13).length + arquivamentos().length, 0);
  emDisputa();
  delete process.env.CAUCAO_PRAZOS_CORTE;
  await rodarCaucaoPrazos(db.admin, dia(95));
  assert.equal(envios(AVISO_13).length + arquivamentos().length, 0);
});

test("S7 (ORDEM-DUET 1436): o aviso 14 com o envio falhado a um — a hora do aviso fica vazia (a prova é por pessoa)", async () => {
  emDisputa();
  g.__e1248FalhaNotifyPara = [MORADOR];
  await rodarCaucaoPrazos(db.admin, dia(90));
  assert.equal(arquivamentos().length, 1, "arquiva");
  assert.equal(arquivamentos()[0].avisado_em, null, "sem a prova do morador, a hora não se grava");
  assert.ok(envios(AVISO_14, DONO).length >= 1);
});

test("S10 (ORDEM-DUET 1436): a disputa arquivada volta a avisar o 14 no dia seguinte, só a quem falta, e grava", async () => {
  emDisputa();
  // O relógio do banco falso na hora do cenário: o sino grava a hora do aviso como o banco (now()), depois do arquivamento.
  const noBanco = (d: Date) => void (db.relogio.atrasoMs = Date.now() - d.getTime());
  g.__e1248FalhaNotifyPara = [MORADOR];
  noBanco(dia(90));
  await rodarCaucaoPrazos(db.admin, dia(90));
  g.__e1248FalhaNotifyPara = [];
  const antesDono = envios(AVISO_14, DONO).length;
  noBanco(dia(91));
  await rodarCaucaoPrazos(db.admin, dia(91));
  assert.equal(envios(AVISO_14, DONO).length, antesDono, "o dono, que já o tem no sino, não recebe de novo");
  assert.equal(envios(AVISO_14, MORADOR).at(-1)?.textoAviso, D.TEXTO_DISPUTA_ARQUIVADA, "o morador recebe agora");
  assert.ok(arquivamentos()[0].avisado_em, "com a prova dos dois, a hora grava-se");
  assert.equal(arquivamentos().length, 1);
});

test("S6 (ORDEM-DUET 1436): os dias contam-se pelo calendário de Brasília — o movimento às 23:30 de 19/11 (02:30 de 20/11 em Greenwich) faz o dia 83 em 10/02", async () => {
  emDisputa({ disputa_movimento_em: "2026-11-20T02:30:00.000Z" });
  await rodarCaucaoPrazos(db.admin, new Date("2027-02-09T15:00:00.000Z"));
  assert.equal(envios(AVISO_13).length, 0, "no dia 82 de Brasília, nada");
  await rodarCaucaoPrazos(db.admin, new Date("2027-02-10T15:00:00.000Z"));
  assert.equal(envios(AVISO_13).length, 2, "no dia 83 de Brasília, o aviso aos dois");
  assert.equal(envios(AVISO_13, MORADOR)[0]?.textoAviso, (D.textoAvisoArquivamento as (p: { arquivaEm: string }) => string)({ arquivaEm: "2027-02-17" }), "o arquivamento em 19/11 + 90 dias de Brasília");
});

/*
  E1261 PR 4, peça 5 (lote 36, 4; lote 37, dúvida 5): a folga de um dia na limpeza do aviso 14 do ciclo anterior.
*/
test("F10, a folga: com o relógio do servidor adiantado (o sino grava 2 h antes do arquivamento), quem já tem o aviso 14 do ciclo não o recebe de novo", async () => {
  emDisputa();
  // O banco duas horas atrás do servidor: o aviso do dono nasce às 13h, e o arquivamento grava 15h.
  const noBanco = (d: Date) => void (db.relogio.atrasoMs = Date.now() - (d.getTime() - 2 * 3_600_000));
  g.__e1248FalhaNotifyPara = [MORADOR];
  noBanco(dia(90));
  await rodarCaucaoPrazos(db.admin, dia(90));
  g.__e1248FalhaNotifyPara = [];
  const antesDono = envios(AVISO_14, DONO).length;
  noBanco(dia(91));
  await rodarCaucaoPrazos(db.admin, dia(91));
  assert.equal(envios(AVISO_14, DONO).length, antesDono, "o dono não recebe o 14 outra vez");
  assert.ok(envios(AVISO_14, MORADOR).length >= 1, "o morador, que faltava, recebe");
  assert.ok(arquivamentos()[0].avisado_em);
});

test("F10, sem ciclo: sem disputa, ou com uma disputa que nunca foi arquivada, nenhum aviso 14 sai — a folga não inventa um ciclo", async () => {
  semear({ itens: [item("d1", 300, { status: "aceito" })], linha: { respostas_em: ENVIO, disputa_fim_em: null, disputa_movimento_em: null, aviso_arquivamento_em: null } });
  db.banco.caucao_propostas_acordo = [];
  db.banco.caucao_disputa_arquivamentos = [];
  for (const n of [89, 90, 91, 92]) await rodarCaucaoPrazos(db.admin, dia(n));
  assert.equal(envios(AVISO_14).length, 0, "sem disputa");
  emDisputa({ disputa_movimento_em: dia(60).toISOString() });
  for (const n of [89, 90, 91]) await rodarCaucaoPrazos(db.admin, dia(n));
  assert.equal(arquivamentos().length, 0, "a disputa com movimento no dia 60 não arquiva ainda");
  assert.equal(envios(AVISO_14).length, 0, "nunca arquivada: nenhum aviso 14");
});
