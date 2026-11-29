/*
  E1261 PR 2 — as rotinas da resposta do morador, EXECUTADAS no arnês e1248-harness (ESPEC-E1261 v18, 4.2 e 10.4;
  PRONTIDAO-E1261-PR2-v6, 3.2, 3.5, 3.8 e 3.9). A rotina de hora a hora envia o lembrete ao morador (aviso 6, crítico, nas
  últimas 24 horas) e o aviso do fim da janela sem envio (aviso 8, aos dois), cada um uma vez só e com a hora só com prova
  (lotes 27 e 29: a prova é por pessoa, e o sino conta). A rotina diária repara a liberação da retirada do último item (I35).
  Casos I19, I20, I26, I34, I35, e os eventos novos no catálogo.
  Roda: node --test src/lib/caucao/e1261-rotinas-da-resposta.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ liberacoes: number }> };
const { rodarDevolucaoCaucao } = (await import("./devolucao-servidor.ts")) as unknown as { rodarDevolucaoCaucao: (admin: unknown, agora: Date) => Promise<unknown> };
const R = (await import("./resposta.ts")) as unknown as Record<string, unknown>;
const { TEMPLATES } = await import("../notifications/eventos-email.ts");
const { MATRIZ_NOTIFICACOES } = await import("../../config/matriz-notificacoes.ts");
const { TEMA_POR_EVENTO } = await import("../notifications/imagens-email.ts");
const { prioridadeDoAviso } = await import("../notifications/avisos.ts");
const { acaoDaFaixa } = await import("../notifications/sino.ts");
const { URL_DO_MORADOR, urlDoDono } = await import("./devolucao-maquina.ts");

type Linha = Record<string, unknown>;
type Envio = { event: string; userId?: string; textoAviso?: string | null; pushUrl?: string };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const H = 3_600_000;
const AVISO = "2026-11-10T12:00:00.000Z";
const FIM = new Date(Date.parse(AVISO) + 120 * H);
const em = (horas: number) => new Date(Date.parse(AVISO) + horas * H);
const LEMBRETE = "caucao_resposta_lembrete";
const VALENDO = "caucao_descontos_valendo";
const DEVIDA = "caucao_devolucao_devida";
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const fn = <A>(n: string) => R[n] as (a: A) => string;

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
const hora = (horas: number) => rodarDevolucaoCaucao(db.admin, em(horas));
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const envios = (ev: string, uid?: string) => g.__e1248Envios.filter((e) => e.event === ev && (uid ? e.userId === uid : true));
const avisos = (ev: string, uid?: string) => db.banco.avisos.filter((a) => a.evento === ev && (uid ? a.usuario_id === uid : true));

test("os quatro eventos novos no catálogo, na matriz, na imagem e na prioridade; o lembrete é crítico e a faixa diz \"Ver os descontos\"", () => {
  const T = TEMPLATES as unknown as Record<string, { subject: string } | undefined>;
  const A = R.ASSUNTOS_DA_RESPOSTA as Record<string, string>;
  assert.equal(T[LEMBRETE]?.subject, A.lembreteResposta);
  assert.equal(T.caucao_respostas_do_morador?.subject, A.respostasDoMorador);
  assert.equal(T[VALENDO]?.subject, A.descontosValendo);
  assert.equal(T.caucao_desconto_retirado?.subject, A.descontoRetirado);
  for (const ev of [LEMBRETE, "caucao_respostas_do_morador", VALENDO, "caucao_desconto_retirado"]) {
    assert.ok((MATRIZ_NOTIFICACOES as Record<string, unknown>)[ev], `${ev}: a matriz`);
    assert.equal((TEMA_POR_EVENTO as Record<string, string>)[ev], "contrato", `${ev}: a imagem`);
  }
  assert.equal(prioridadeDoAviso(LEMBRETE as never, "morador"), "critico");
  assert.equal(prioridadeDoAviso(VALENDO as never, "dono"), "normal");
  assert.equal(acaoDaFaixa(LEMBRETE, null), "Ver os descontos");
});

test("I19. o lembrete ao morador: crítico, nas últimas 24 horas, uma vez só, com {contestarAte}; antes e depois, nada", async () => {
  await hora(95);
  assert.equal(envios(LEMBRETE).length, 0, "antes das últimas 24 horas");
  await hora(100);
  const [e] = envios(LEMBRETE, MORADOR);
  assert.ok(e, "saiu");
  assert.equal(e.textoAviso, fn<{ contestarAte: Date }>("textoLembreteResposta")({ contestarAte: FIM }));
  assert.equal(e.pushUrl, URL_DO_MORADOR);
  assert.equal(avisos(LEMBRETE, MORADOR)[0]?.prioridade, "critico");
  assert.equal(linha().lembrete_resposta_em, em(100).toISOString());
  await hora(101);
  assert.equal(envios(LEMBRETE).length, 1, "uma vez só");
  semear();
  await hora(121);
  assert.equal(envios(LEMBRETE).length, 0, "depois do fim");
});

test("I20. com as respostas enviadas, o lembrete não sai", async () => {
  semear({ linha: { respostas_em: em(50).toISOString() } });
  await hora(100);
  assert.equal(envios(LEMBRETE).length, 0);
});

test("o lembrete com o envio falhado: a hora fica vazia; a hora seguinte, ainda nas 24 horas, envia e grava", async () => {
  g.__e1248FalhaNotify = true;
  await hora(100);
  assert.equal(linha().lembrete_resposta_em ?? null, null);
  g.__e1248FalhaNotify = false;
  await hora(101);
  assert.equal(envios(LEMBRETE, MORADOR).length, 2);
  assert.equal(linha().lembrete_resposta_em, em(101).toISOString());
});

test("I26. o prazo acaba sem envio: o aviso 8 aos dois, uma vez só, com a devolução e {devolverAte}; o aviso 5 e o lembrete saem de tudo", async () => {
  await hora(120);
  const texto = fn<{ devolver: number; devolverAte: string }>("textoDescontosValendo")({ devolver: 2700, devolverAte: "2026-12-08" });
  for (const uid of [DONO, MORADOR]) assert.equal(envios(VALENDO, uid)[0]?.textoAviso, texto, uid);
  assert.equal(envios(VALENDO, DONO)[0]?.pushUrl, urlDoDono(C));
  assert.equal(linha().aviso_fim_janela_em, em(120).toISOString());
  assert.ok(db.banco.avisos.find((a) => a.id === "a5")?.resolvido_em, "o aviso 5 sai de tudo");
  await hora(121);
  assert.equal(envios(VALENDO).length, 2, "uma vez só");
});

test("o aviso 8 não sai antes do fim, nem com as respostas enviadas", async () => {
  await hora(119);
  assert.equal(envios(VALENDO).length, 0, "antes do fim");
  semear({ linha: { respostas_em: em(50).toISOString() } });
  await hora(121);
  assert.equal(envios(VALENDO).length, 0, "com o envio feito, sai só o aviso 7 (na ação)");
});

test("o aviso 8 com a prova por pessoa: falha ao morador → a hora fica vazia; a hora seguinte envia só a ele e grava", async () => {
  g.__e1248FalhaNotifyPara = [MORADOR];
  await hora(120);
  assert.equal(linha().aviso_fim_janela_em ?? null, null);
  g.__e1248FalhaNotifyPara = [];
  await hora(121);
  assert.equal(envios(VALENDO, DONO).length, 1, "o dono não recebe de novo");
  assert.equal(envios(VALENDO, MORADOR).length, 2);
  assert.equal(linha().aviso_fim_janela_em, em(121).toISOString());
});

test("I34. com todos os itens retirados, nem o lembrete nem o aviso 8 saem", async () => {
  const fora = { status: "retirado", retirado_em: em(10).toISOString(), status_antes_retirada: "proposto" };
  semear({ itens: [item("d1", 300, fora), item("d2", 200, fora)], linha: { liberacao_integral_em: em(10).toISOString(), liberacao_motivo: "descontos_retirados", avisou_liberacao_em: em(10).toISOString() } });
  await hora(100);
  await hora(121);
  assert.equal(envios(LEMBRETE).length + envios(VALENDO).length, 0);
});

test("I35. a rotina diária depois da retirada do último item: com a liberação e o aviso gravados, não repete; sem eles, grava-os com o terceiro motivo e o texto do aviso 16", async () => {
  const fora = { status: "retirado", retirado_em: em(10).toISOString(), status_antes_retirada: "proposto" };
  semear({ itens: [item("d1", 300, fora), item("d2", 200, fora)], linha: { liberacao_integral_em: em(10).toISOString(), liberacao_motivo: "descontos_retirados", avisou_liberacao_em: em(10).toISOString() } });
  assert.equal((await rodarCaucaoPrazos(db.admin, em(30))).liberacoes, 0);
  assert.equal(envios(DEVIDA).length, 0, "não repete");
  semear({ itens: [item("d1", 300, fora), item("d2", 200, fora)] });
  assert.equal((await rodarCaucaoPrazos(db.admin, em(30))).liberacoes, 1);
  assert.equal(linha().liberacao_motivo, "descontos_retirados");
  const texto = fn<{ caucao: number; devolverAte: string }>("textoLiberacaoRetirados")({ caucao: 3200, devolverAte: "2026-12-08" });
  for (const uid of [DONO, MORADOR]) assert.equal(envios(DEVIDA, uid)[0]?.textoAviso, texto, uid);
  assert.ok(linha().avisou_liberacao_em);
  assert.ok(db.banco.avisos.find((a) => a.id === "a5")?.resolvido_em, "I34: na reparação, o aviso 5 sai de tudo");
});

test("a corrida: o morador envia entre o lembrete e a marca — a hora do lembrete não se grava por cima do envio", async () => {
  db.antesDe("caucao_prazos", "update", (banco) => {
    (banco.caucao_prazos as Linha[]).find((l) => l.contrato_id === C)!.respostas_em = em(99.9).toISOString();
  });
  await hora(100);
  assert.equal(linha().lembrete_resposta_em ?? null, null);
});

test("PRONTIDAO-E1261-PR2-v7, 2-A (2): o aviso 5 reenviado depois de uma retirada conta só os itens que restam; com todos retirados, não sai", async () => {
  const P = (await import("./parecer.ts")) as unknown as Record<string, unknown>;
  const fora = { status: "retirado", retirado_em: em(1).toISOString(), status_antes_retirada: "proposto" };
  semear({ itens: [item("d1", 300), item("d2", 200, fora)], linha: { aviso_parecer_em: null } });
  const agora = em(2);
  await rodarDevolucaoCaucao(db.admin, agora);
  const [e] = envios("caucao_descontos_pedidos", MORADOR);
  assert.equal(e?.textoAviso, (P.textoDescontosPedidos as (p: unknown) => string)({ n: 1, pleiteado: 300, contestarAte: new Date(agora.getTime() + 120 * H) }));
  semear({ itens: [item("d1", 300, fora), item("d2", 200, fora)], linha: { aviso_parecer_em: null } });
  await rodarDevolucaoCaucao(db.admin, agora);
  assert.equal(envios("caucao_descontos_pedidos").length, 0, "nada a responder");
});

test("U22 (ORDEM-DUET 1422): um item retirado e um que conta, o fim da janela sem envio — o aviso 8 diz a devolução de (caução − o que conta)", async () => {
  const fora = { status: "retirado", retirado_em: em(10).toISOString(), status_antes_retirada: "proposto" };
  semear({ itens: [item("d1", 300), item("d2", 200, fora)] });
  await hora(120);
  const texto = fn<{ devolver: number; devolverAte: string }>("textoDescontosValendo")({ devolver: 2900, devolverAte: "2026-12-08" });
  for (const uid of [DONO, MORADOR]) assert.equal(envios(VALENDO, uid)[0]?.textoAviso, texto, uid);
});
