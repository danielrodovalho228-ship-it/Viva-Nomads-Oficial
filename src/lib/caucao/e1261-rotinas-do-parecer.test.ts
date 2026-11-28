/*
  E1261 PR 1 — os avisos do parecer nas rotinas e na ação (ESPEC-E1261 v11, secções 3.0, 3.1, 10.4 e 10-A; PRONTIDAO-E1261
  -PR1-v4, secções 2.6, 2.7 e 4-A). Corre a ROTINA DIÁRIA dos prazos, a ROTINA DE HORA A HORA do E1248 e a AÇÃO do parecer,
  reais, no harness e1248-harness, com a chave ligada e o dia do corte.
   - o regime lê-se da marca da conferência de ENTRADA do contrato, no banco (R19; o R15 já está provado na main);
   - aviso 1 ("Dê o parecer da saída") ao dono, uma vez só, no regime dos itens (R12);
   - aviso 2, o lembrete do parecer, crítico, nas últimas 24 horas antes do fim do dia 7, uma vez só (R10); sai de tudo
     com o parecer (R11) ou com o fim do prazo;
   - avisos 3 e 4: a liberação integral, com os textos do coordenador e o assunto novo (o evento da devolução devida);
   - aviso 5 ao morador, com prova de envio: sem ela, a hora fica vazia e a rotina de hora a hora repete (R18);
   - a hora do parecer conta pelo dia de Brasília (R20).
  Roda: node --test src/lib/caucao/e1261-rotinas-do-parecer.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as { rodarCaucaoPrazos: (admin: unknown, agora: Date) => Promise<{ liberacoes: number }> };
const { rodarDevolucaoCaucao } = (await import("./devolucao-servidor.ts")) as unknown as { rodarDevolucaoCaucao: (admin: unknown, agora: Date) => Promise<unknown> };
const acoes = (await import("../data/parecer-caucao-actions.ts")) as unknown as { darParecerDaCaucao: (i: { contratoId: string; semDesconto: boolean; itens: unknown[] }) => Promise<{ ok: boolean; error?: string }> };
const P = (await import("./parecer.ts")) as unknown as Record<string, unknown>;
const { ASSUNTOS } = await import("../notifications/assuntos.ts");
const { prioridadeDoAviso } = await import("../notifications/avisos.ts");
const { acaoDaFaixa } = await import("../notifications/sino.ts");
const { MATRIZ_NOTIFICACOES } = await import("../../config/matriz-notificacoes.ts");
const { TEMPLATES } = await import("../notifications/eventos-email.ts");
const { TEMA_POR_EVENTO } = await import("../notifications/imagens-email.ts");
const { urlDoDono, URL_DO_MORADOR } = await import("./devolucao-maquina.ts");

type Envio = { event: string; userId?: string; textoAviso?: string | null; pushUrl?: string; subject?: string; ctaLabel?: string; refId?: string | null; prioridadeAviso?: string | null; email?: string | null };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const MARCA = "2026-09-20T12:00:00.000Z";
const PEDIDO = "caucao_parecer_pedido";
const LEMBRETE = "caucao_parecer_lembrete";
const DESCONTOS = "caucao_descontos_pedidos";
const DEVIDA = "caucao_devolucao_devida";
const H = 3_600_000;
const diaBRT = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + n * 24 * H));
const FOTO_E = `${DONO}/1764000000000-sala.jpg`;
const FOTO_S = `${DONO}/1764999999999-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;

let db: ReturnType<typeof criarBanco>;
function semear(o: { fim?: string; marca?: string | null; linha?: Record<string, unknown> | null } = {}) {
  const fim = o.fim ?? "2026-11-01";
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim, status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: o.linha === null ? [] : [{ contrato_id: C, saida_em: fim, parecer_em: null, liberacao_integral_em: null, liberacao_motivo: null, avisou_liberacao_em: null, devolvida_em: null, pendencia_em: null, aviso_saida_em: null, lembrete_parecer_em: null, aviso_parecer_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: [],
    caucao_acertos: [],
    contratos_checkin: [],
    conferencias: [
      { id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: o.marca === undefined ? MARCA : o.marca, fechada_em: "2026-09-03T10:00:00.000Z", prazo_em: null },
      { id: "cs", contrato_id: C, tipo: "saida", aviso_foto_em: null, fechada_em: new Date(Date.now() - H).toISOString(), prazo_em: null },
    ],
    conferencia_itens: [
      { id: "ie1", conferencia_id: "ce", parte: "proprietario", comodo: "Sala", descricao: "Sofá inteiro", foto_path: FOTO_E },
      { id: "is1", conferencia_id: "cs", parte: "proprietario", comodo: "Sala", descricao: "Sofá rasgado", foto_path: FOTO_S },
    ],
    avisos: [],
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
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: DONO } } }) } };
  g.__e1248EhEquipe = false;
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const diario = (dia: string) => rodarCaucaoPrazos(db.admin, new Date(`${dia}T15:00:00.000Z`));
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const envios = (ev: string, uid?: string) => g.__e1248Envios.filter((e) => e.event === ev && (uid ? e.userId === uid : true));
const avisos = (ev: string, uid?: string) => db.banco.avisos.filter((a) => a.evento === ev && (uid ? a.usuario_id === uid : true));
const fn = <A>(n: string) => P[n] as (a: A) => string;

test("os três eventos novos no catálogo, na matriz, na imagem e na prioridade; o lembrete é crítico e a faixa diz \"Dar o parecer\"", () => {
  const T = TEMPLATES as unknown as Record<string, { subject: string } | undefined>;
  const A = P.ASSUNTOS_DO_PARECER as Record<string, string>;
  assert.equal(T[PEDIDO]?.subject, A.avisoSaida);
  assert.equal(T[LEMBRETE]?.subject, A.lembreteParecer);
  assert.equal(T[DESCONTOS]?.subject, A.descontosPedidos);
  for (const ev of [PEDIDO, LEMBRETE, DESCONTOS]) {
    assert.ok((MATRIZ_NOTIFICACOES as Record<string, unknown>)[ev], `${ev}: a matriz`);
    assert.equal((TEMA_POR_EVENTO as Record<string, string>)[ev], "contrato", `${ev}: a imagem`);
  }
  assert.equal(prioridadeDoAviso(LEMBRETE as never, "dono"), "critico");
  assert.equal(prioridadeDoAviso(PEDIDO as never, "dono"), "normal");
  assert.equal(prioridadeDoAviso(DESCONTOS as never, "morador"), "normal");
  assert.equal(acaoDaFaixa(LEMBRETE, null), "Dar o parecer");
  // Os avisos 3 e 4 são o evento da devolução devida, com o assunto novo do lote 20.
  assert.equal(ASSUNTOS.caucaoLiberacaoIntegral, A.liberacao);
  assert.equal(T[DEVIDA]?.subject, A.liberacao);
});

test("R12. a rotina diária, no regime dos itens: o aviso 1 ao dono, uma vez só, com o texto do coordenador e o endereço do cartão", async () => {
  semear({ linha: null });
  await diario("2026-11-02");
  const [e] = envios(PEDIDO, DONO);
  assert.ok(e, "o aviso 1 saiu");
  assert.equal(e.textoAviso, fn<{ parecerAte: string; caucao: number }>("textoAvisoSaida")({ parecerAte: "2026-11-08", caucao: 3200 }));
  assert.equal(e.pushUrl, urlDoDono(C));
  assert.ok(linha().aviso_saida_em);
  await diario("2026-11-03");
  assert.equal(envios(PEDIDO).length, 1, "uma vez só");
  assert.equal(envios(PEDIDO, MORADOR).length, 0);
});

test("R12. o contrato do regime antigo (sem a marca da conferência de entrada) não recebe o aviso 1", async () => {
  semear({ linha: null, marca: null });
  await diario("2026-11-02");
  assert.equal(envios(PEDIDO).length, 0);
});

test("R19. com a marca, sem parecer, passado o dia 7: a rotina regista a liberação por silêncio e avisa os dois com o texto 4", async () => {
  const r = await diario("2026-11-09");
  assert.equal(r.liberacoes, 1);
  assert.equal(linha().liberacao_motivo, "silencio");
  const texto = fn<{ parecerAte: string; caucao: number; devolverAte: string }>("textoLiberacaoSilencio")({ parecerAte: "2026-11-08", caucao: 3200, devolverAte: "2026-12-01" });
  for (const uid of [DONO, MORADOR]) {
    const [e] = envios(DEVIDA, uid);
    assert.equal(e?.textoAviso, texto, uid);
    assert.equal(e?.subject, (P.ASSUNTOS_DO_PARECER as Record<string, string>).liberacao, uid);
  }
  assert.ok(linha().avisou_liberacao_em);
});

test("o silêncio do dia 7 tira o aviso 1 e o lembrete do dono (o prazo acabou)", async () => {
  db.banco.avisos.push({ id: "p1", usuario_id: DONO, evento: PEDIDO, ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: "2026-11-02T10:00:00.000Z" });
  db.banco.avisos.push({ id: "l1", usuario_id: DONO, evento: LEMBRETE, ref_id: C, prioridade: "critico", titulo: "x", lido_em: null, resolvido_em: null, criado_em: "2026-11-08T10:00:00.000Z" });
  await diario("2026-11-09");
  for (const id of ["p1", "l1"]) assert.ok(db.banco.avisos.find((a) => a.id === id)?.resolvido_em, id);
});

test("R10. o lembrete do parecer: crítico, nas últimas 24 horas antes do fim do dia 7, uma vez só; antes e depois, nada; no regime antigo, nada", async () => {
  // O dia 7 é 08/11; o fim dele é 09/11 00:00 de Brasília (03:00Z). A janela: de 08/11 03:00Z a 09/11 03:00Z.
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T02:30:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 0, "antes das 24 horas");
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T15:00:00.000Z"));
  const [e] = envios(LEMBRETE, DONO);
  assert.ok(e, "saiu");
  assert.equal(e.textoAviso, fn<{ parecerAte: string; caucao: number }>("textoLembreteParecer")({ parecerAte: "2026-11-08", caucao: 3200 }));
  assert.equal(avisos(LEMBRETE, DONO)[0]?.prioridade, "critico");
  assert.ok(linha().lembrete_parecer_em);
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T20:00:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 1, "uma vez só");
  semear();
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-09T04:00:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 0, "depois do fim do prazo");
  semear({ marca: null });
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T15:00:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 0, "regime antigo");
  semear({ linha: { parecer_em: "2026-11-05T15:00:00.000Z" } });
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T15:00:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 0, "com o parecer dado");
});

test("R1 e R11. o parecer sem desconto: os dois avisados com o texto 3 (uma vez: a rotina não repete); o aviso 1 e o lembrete saem de tudo", async () => {
  semear({ fim: diaBRT(-3) });
  db.banco.avisos.push({ id: "p1", usuario_id: DONO, evento: PEDIDO, ref_id: C, prioridade: "normal", titulo: "x", lido_em: null, resolvido_em: null, criado_em: new Date().toISOString() });
  db.banco.avisos.push({ id: "l1", usuario_id: DONO, evento: LEMBRETE, ref_id: C, prioridade: "critico", titulo: "x", lido_em: null, resolvido_em: null, criado_em: new Date().toISOString() });
  const r = await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] });
  assert.equal(r.ok, true, r.error);
  const devolverAte = new Date(Date.parse(`${diaBRT(-3)}T00:00:00Z`) + 30 * 24 * H).toISOString().slice(0, 10);
  const texto = fn<{ caucao: number; devolverAte: string }>("textoLiberacaoSemDesconto")({ caucao: 3200, devolverAte });
  for (const uid of [DONO, MORADOR]) assert.equal(envios(DEVIDA, uid)[0]?.textoAviso, texto, uid);
  assert.ok(linha().avisou_liberacao_em);
  for (const id of ["p1", "l1"]) assert.ok(db.banco.avisos.find((a) => a.id === id)?.resolvido_em, id);
  await diario(diaBRT(0));
  assert.equal(envios(DEVIDA).length, 2, "a rotina não repete o aviso");
});

test("lote 27 (3). o envio da liberação FALHA na ação: a hora fica vazia; a rotina do dia seguinte envia aos dois e grava a hora, uma vez só", async () => {
  semear({ fim: diaBRT(-3) });
  g.__e1248FalhaNotify = true;
  const r = await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] });
  assert.equal(r.ok, true, r.error);
  assert.ok(linha().liberacao_integral_em, "a liberação fica registada");
  assert.equal(linha().avisou_liberacao_em ?? null, null, "sem prova de envio, a hora fica vazia");
  g.__e1248FalhaNotify = false;
  g.__e1248Envios = [];
  await diario(diaBRT(1));
  for (const uid of [DONO, MORADOR]) assert.equal(envios(DEVIDA, uid).length, 1, `a rotina envia a ${uid}`);
  assert.equal(linha().avisou_liberacao_em, new Date(`${diaBRT(1)}T15:00:00.000Z`).toISOString(), "a rotina grava a hora do que saiu");
  await diario(diaBRT(2));
  assert.equal(envios(DEVIDA).length, 2, "e não repete");
});

test("lote 27 (3). o e-mail falha mas o aviso do sino fica gravado: é prova de envio — a hora gravada, a rotina não reenvia", async () => {
  semear({ fim: diaBRT(-3) });
  g.__e1248SoSino = true;
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] })).ok, true);
  assert.ok(linha().avisou_liberacao_em, "o sino é prova");
  g.__e1248SoSino = false;
  await diario(diaBRT(0));
  assert.equal(envios(DEVIDA).length, 2, "a rotina não reenvia");
});

test("lote 29, ponto 2. o envio sai ao dono e falha ao morador: a hora fica vazia, e o reenvio da rotina vai SÓ ao morador (o dono já tem o aviso pendente no sino)", async () => {
  semear({ fim: diaBRT(-3) });
  g.__e1248FalhaNotifyPara = [MORADOR];
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] })).ok, true);
  assert.equal(envios(DEVIDA, DONO).length, 1);
  assert.equal(linha().avisou_liberacao_em ?? null, null, "falta a prova ao morador");
  g.__e1248FalhaNotifyPara = [];
  await diario(diaBRT(1));
  assert.equal(envios(DEVIDA, MORADOR).length, 2, "o morador recebe na rotina");
  assert.equal(envios(DEVIDA, DONO).length, 1, "e o dono não recebe de novo (nem o e-mail)");
  assert.ok(linha().avisou_liberacao_em, "com a prova dos dois, a hora grava-se");
  await diario(diaBRT(2));
  assert.equal(envios(DEVIDA).length, 3, "e a rotina não repete");
});

test("lote 27 (3). o e-mail entregou mas o sino não gravou: o canal é prova — a hora gravada", async () => {
  semear({ fim: diaBRT(-3) });
  db.falhas.add("avisos:insert");
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] })).ok, true);
  assert.equal(avisos(DEVIDA).length, 0, "o sino não gravou");
  assert.ok(linha().avisou_liberacao_em, "o e-mail entregou");
});

test("lote 29, ponto 2. a parte sem e-mail recebe no sino e conta como avisada: o notify sai com o userId, sem e-mail; a hora grava-se", async () => {
  semear({ fim: diaBRT(-3) });
  db.banco.profiles.find((p) => p.id === MORADOR)!.email = null;
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] })).ok, true);
  const [m] = envios(DEVIDA, MORADOR);
  assert.ok(m, "o morador sem e-mail também é avisado");
  assert.equal(m.email ?? null, null, "sem e-mail");
  assert.equal(avisos(DEVIDA, MORADOR).length, 1, "o aviso no sino");
  assert.ok(linha().avisou_liberacao_em, "o sino é a prova dele");
});

test("lote 29, ponto 2. ninguém com e-mail: os dois recebem no sino, e a hora grava-se; só sem o sino ela fica vazia", async () => {
  semear({ fim: diaBRT(-3) });
  for (const p of db.banco.profiles) p.email = null;
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] })).ok, true);
  assert.equal(avisos(DEVIDA).length, 2);
  assert.ok(linha().avisou_liberacao_em);
  semear({ fim: diaBRT(-3) });
  for (const p of db.banco.profiles) p.email = null;
  db.falhas.add("avisos:insert");
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: true, itens: [] })).ok, true);
  assert.equal(linha().avisou_liberacao_em ?? null, null, "nem o sino gravou: a hora fica vazia, e a tentativa diária segue");
});

test("lote 27 (3). a rotina com o envio a falhar também não grava a hora: tenta de novo no dia seguinte", async () => {
  semear({ fim: diaBRT(-9) });
  g.__e1248FalhaNotify = true;
  await diario(diaBRT(0));
  assert.ok(linha().liberacao_integral_em, "o silêncio libera");
  assert.equal(linha().avisou_liberacao_em ?? null, null, "sem prova, sem hora");
  g.__e1248FalhaNotify = false;
  g.__e1248Envios = [];
  await diario(diaBRT(1));
  assert.equal(envios(DEVIDA).length, 2, "no dia seguinte, aos dois");
  assert.ok(linha().avisou_liberacao_em);
});

test("R2 e R18. o parecer com desconto: o aviso 5 ao morador, com prova de envio; sem prova, a hora fica vazia e a rotina de hora a hora repete", async () => {
  semear({ fim: diaBRT(-3) });
  g.__e1248FalhaNotify = true;
  const item = { itemSaidaId: "is1", itemEntradaId: "ie1", categoria: "dano", valor: 300, comprovante: COMP };
  const r = await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: false, itens: [item] });
  assert.equal(r.ok, true, r.error);
  assert.equal(linha().aviso_parecer_em ?? null, null, "sem prova, a hora fica vazia");
  g.__e1248FalhaNotify = false;
  g.__e1248Envios = [];
  const agora = new Date(Date.now() + H);
  await rodarDevolucaoCaucao(db.admin, agora);
  const [e] = envios(DESCONTOS, MORADOR);
  assert.ok(e, "a rotina repete o envio");
  assert.equal(e.textoAviso, fn<{ n: number; pleiteado: number; contestarAte: Date }>("textoDescontosPedidos")({ n: 1, pleiteado: 300, contestarAte: new Date(agora.getTime() + 120 * H) }));
  assert.equal(e.pushUrl, URL_DO_MORADOR);
  assert.equal(linha().aviso_parecer_em, agora.toISOString(), "o relógio conta do que saiu");
  await rodarDevolucaoCaucao(db.admin, new Date(agora.getTime() + H));
  assert.equal(envios(DESCONTOS).length, 1, "uma vez só");
});

test("R2. com o envio a funcionar, o aviso 5 sai logo na ação e a hora fica gravada", async () => {
  semear({ fim: diaBRT(-3) });
  const item = { itemSaidaId: "is1", itemEntradaId: "ie1", categoria: "dano", valor: 300, comprovante: COMP };
  assert.equal((await acoes.darParecerDaCaucao({ contratoId: C, semDesconto: false, itens: [item] })).ok, true);
  assert.equal(envios(DESCONTOS, MORADOR).length, 1);
  assert.ok(linha().aviso_parecer_em);
  assert.equal(envios(DEVIDA).length, 0, "com desconto, sem o aviso da liberação");
});

test("R20. a hora do parecer conta pelo dia de Brasília (as 22:00 de Brasília são ainda o próprio dia)", () => {
  const d = P.diaDoParecer as (iso: string) => string;
  assert.equal(typeof d, "function");
  assert.equal(d("2026-11-02T01:00:00.000Z"), "2026-11-01");
  assert.equal(d("2026-11-01T15:00:00.000Z"), "2026-11-01");
  const s = readFileSync(new URL("./prazos-servidor.ts", import.meta.url), "utf8");
  assert.match(s, /parecerEm: l\.parecer_em \? diaDoParecer\(l\.parecer_em\) : null/);
  assert.doesNotMatch(s, /l\.parecer_em\.slice\(0, 10\)/);
});

test("R10. a corrida: outra rotina enviou e marcou o lembrete entre a leitura e o envio — este passo relê a linha e não o envia de novo", async () => {
  // Lote 29, ponto 3: a hora grava-se depois do envio, com prova; a corrida apanha-se na releitura antes de enviar.
  db.antesDe("conferencias", "select", (banco) => {
    const l = (banco.caucao_prazos as Record<string, unknown>[]).find((x) => x.contrato_id === C)!;
    l.lembrete_parecer_em = "2026-11-08T14:59:00.000Z";
  });
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T15:00:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 0);
  assert.equal(linha().lembrete_parecer_em, "2026-11-08T14:59:00.000Z");
});

test("lote 29, ponto 3. o aviso 1 com o envio falhado: a hora fica vazia; a rotina de hora a hora envia na hora seguinte e grava; depois, não repete", async () => {
  g.__e1248FalhaNotify = true;
  await diario("2026-11-02");
  assert.equal(envios(PEDIDO, DONO).length, 1, "tentou");
  assert.equal(linha().aviso_saida_em ?? null, null, "sem prova, a hora fica vazia");
  g.__e1248FalhaNotify = false;
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-02T16:00:00.000Z"));
  assert.equal(envios(PEDIDO, DONO).length, 2, "a hora seguinte envia");
  assert.equal(linha().aviso_saida_em, "2026-11-02T16:00:00.000Z", "e grava a hora do que saiu");
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-02T17:00:00.000Z"));
  await diario("2026-11-03");
  assert.equal(envios(PEDIDO).length, 2, "e não repete");
});

test("lote 29, ponto 3. a rotina de hora a hora não manda o aviso 1 com o parecer dado, no regime antigo, nem depois do dia 7", async () => {
  semear({ linha: { parecer_em: "2026-11-02T10:00:00.000Z" } });
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-02T16:00:00.000Z"));
  assert.equal(envios(PEDIDO).length, 0, "com o parecer dado");
  semear({ marca: null });
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-02T16:00:00.000Z"));
  assert.equal(envios(PEDIDO).length, 0, "regime antigo");
  semear();
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-09T16:00:00.000Z"));
  assert.equal(envios(PEDIDO).length, 0, "depois do dia 7 (Brasília)");
  semear();
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-09T02:30:00.000Z"));
  assert.equal(envios(PEDIDO, DONO).length, 1, "ainda no dia 7 de Brasília (23:30), sai");
});

test("lote 29, ponto 3. a corrida do aviso 1: o parecer entra entre a leitura e o envio — a rotina de hora a hora relê a linha e não envia", async () => {
  db.antesDe("conferencias", "select", (banco) => {
    (banco.caucao_prazos as Record<string, unknown>[]).find((x) => x.contrato_id === C)!.parecer_em = "2026-11-02T15:59:00.000Z";
  });
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-02T16:00:00.000Z"));
  assert.equal(envios(PEDIDO).length, 0);
  assert.equal(linha().aviso_saida_em ?? null, null);
});

test("lote 29, ponto 3. a rotina de hora a hora não manda o aviso 1 à saída do próprio dia do corte, ou antes", async () => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-11-01";
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-02T16:00:00.000Z"));
  assert.equal(envios(PEDIDO).length, 0);
});

test("lote 29, ponto 3. o lembrete com o envio falhado: a hora fica vazia; a hora seguinte, ainda nas 24 horas, envia e grava; depois, não repete", async () => {
  g.__e1248FalhaNotify = true;
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T15:00:00.000Z"));
  assert.equal(envios(LEMBRETE, DONO).length, 1, "tentou");
  assert.equal(linha().lembrete_parecer_em ?? null, null, "sem prova, a hora fica vazia");
  g.__e1248FalhaNotify = false;
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T16:00:00.000Z"));
  assert.equal(envios(LEMBRETE, DONO).length, 2, "a hora seguinte envia");
  assert.equal(linha().lembrete_parecer_em, "2026-11-08T16:00:00.000Z");
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-08T17:00:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 2, "e não repete");
});

test("lote 29, ponto 3. o lembrete que falhou na última hora não sai depois do fim do prazo (só dentro das 24 horas)", async () => {
  g.__e1248FalhaNotify = true;
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-09T02:30:00.000Z"));
  g.__e1248FalhaNotify = false;
  await rodarDevolucaoCaucao(db.admin, new Date("2026-11-09T03:30:00.000Z"));
  assert.equal(envios(LEMBRETE).length, 1, "só a tentativa falhada");
  assert.equal(linha().lembrete_parecer_em ?? null, null);
});

test("R19b (ORDEM-1396). as duas conferências com marcas diferentes: o regime lê-se da de ENTRADA", async () => {
  // A entrada sem a marca e a saída com uma: regime antigo — o dia 8 passa sem liberação e sem aviso.
  // A variante .limit(1) (ORDEM-DUET 1406): a saída semeada ANTES da entrada, para uma leitura sem o filtro do tipo não
  // acertar na entrada por sorte da ordem.
  const saidaPrimeiro = () => db.banco.conferencias.sort((a, b) => (a.tipo === "saida" ? -1 : 0) - (b.tipo === "saida" ? -1 : 0));
  semear({ marca: null });
  saidaPrimeiro();
  db.banco.conferencias.find((c) => c.tipo === "saida")!.aviso_foto_em = MARCA;
  assert.equal((await diario("2026-11-09")).liberacoes, 0, "a marca da saída não conta");
  assert.equal(envios(DEVIDA).length, 0);
  // A entrada com a marca e a saída sem: regime dos itens — o silêncio do dia 7 vale.
  semear();
  saidaPrimeiro();
  assert.equal(db.banco.conferencias[0].tipo, "saida", "a saída vem primeiro");
  assert.equal((await diario("2026-11-09")).liberacoes, 1, "a marca da entrada conta");
});

test("R19c (ORDEM-1396). a leitura da marca falha no dia 8: a rotina não libera nem avisa (sem marca lida, o regime antigo)", async () => {
  db.falhas.add("conferencias:select");
  const r = await diario("2026-11-09");
  assert.equal(r.liberacoes, 0);
  assert.equal(linha().liberacao_integral_em ?? null, null);
  assert.equal(envios(DEVIDA).length + envios(PEDIDO).length, 0, "aviso nenhum");
});

test("S2 (ORDEM-1396). o aviso 1 não sai com o parecer já dado", async () => {
  semear({ linha: { parecer_em: "2026-11-02T15:00:00.000Z" } });
  await diario("2026-11-03");
  assert.equal(envios(PEDIDO).length, 0);
});

test("S3 e S3b (ORDEM-1396). o aviso 1 sai no último dia do prazo (o dia 7); no dia seguinte, já não", async () => {
  await diario("2026-11-08");
  assert.equal(envios(PEDIDO, DONO).length, 1, "no dia 7 ainda sai");
  semear();
  await diario("2026-11-09");
  assert.equal(envios(PEDIDO).length, 0, "no dia 8 já não sai");
});
