/*
  E1261 PR 3 — as ações da disputa, EXECUTADAS (ESPEC-E1261 v21, secção 6; PRONTIDAO-E1261-PR3-v7, 3.3 e 3.4; lote 28,
  textos 1 a 5; secção 10.4, avisos 9 a 12). Correm no arnês e1248-harness, com a chave dos prazos ligada e o dia do corte;
  o banco falso tem os gémeos das funções da 0374 (a t1817 prova as de verdade). As ações vivem em disputa-caucao-actions.ts.
  Casos F1, F2, F3, F12, F13, F14, F19, F21, F22, F24, F25, F26, F27, F39, e os quatro eventos no catálogo.
  Roda: node --test src/lib/data/e1261-disputa-acoes.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("./e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
type Resp = { ok: boolean; error?: string; texto?: string };
const acoes = (await import("./disputa-caucao-actions.ts").catch(() => ({}))) as {
  proporAcordoDaCaucao?: (i: { contratoId: string; valor: number; recusar?: string | null }) => Promise<Resp>;
  aceitarAcordoDaCaucao?: (i: { contratoId: string; propostaId: string }) => Promise<Resp>;
  registrarResultadoDaCaucao?: (fd: FormData) => Promise<Resp>;
};
const { retirarDescontoDaCaucao } = (await import("./resposta-caucao-actions.ts")) as unknown as { retirarDescontoDaCaucao: (i: { contratoId: string; itemId: string }) => Promise<Resp> };
const D = (await import("../caucao/disputa.ts")) as unknown as Record<string, string & ((...a: never[]) => string)>;
const { addDias, prazosDaSaida } = await import("../caucao/prazos.ts");
const { TEMPLATES } = await import("../notifications/eventos-email.ts");
const { MATRIZ_NOTIFICACOES } = await import("../../config/matriz-notificacoes.ts");
const { TEMA_POR_EVENTO } = await import("../notifications/imagens-email.ts");
const { prioridadeDoAviso } = await import("../notifications/avisos.ts");

type Linha = Record<string, unknown>;
type Envio = { event: string; userId?: string; textoAviso?: string | null };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const OUTRO = "e0e0e0e0-0000-4000-8000-000000000003";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const DIA = 86_400_000;
const FOTO = `${DONO}/1764000000000-sala.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const SAIDA = "2026-11-25";
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);

let db: ReturnType<typeof criarBanco>;
const como = (uid: string) => {
  g.__e1248Sessao = { auth: { getUser: async () => ({ data: { user: { id: uid } } }) } };
  g.__e1248EhEquipe = false;
};
const item = (id: string, valor: number, status: string, extra: Linha = {}): Linha => ({
  id, contrato_id: C, categoria: "dano", comodo: "Sala", descricao: "x", valor, status, foto_entrada_path: FOTO, foto_saida_path: FOTO, comprovante_path: COMP,
  contestacao_texto: status === "contestado" ? "Já estava rasgado." : null, contestado_em: null, retirado_em: null, status_antes_retirada: null, ...extra,
});
/** A caução de R$ 1.000; d1 (R$ 300) contestado e d2 (R$ 200) aceito: a parte indiscutível é R$ 500. O envio, há 10 dias. */
const ENVIO = new Date(Date.now() - 10 * DIA).toISOString();
function semear(o: { itens?: Linha[]; linha?: Linha; propostas?: Linha[] } = {}) {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro" }, contrato_blocos: [{ inicio: "2026-09-01", fim: SAIDA, status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    caucao_prazos: [{ contrato_id: C, saida_em: SAIDA, parecer_em: ENVIO, aviso_parecer_em: ENVIO, respostas_em: ENVIO, liberacao_integral_em: null, liberacao_motivo: null, devolvida_em: null, pendencia_em: null, disputa_fim_em: null, disputa_saida: null, disputa_valor: null, disputa_documento_path: null, disputa_movimento_em: null, aviso_arquivamento_em: null, ...(o.linha ?? {}) }],
    caucao_desconto_itens: o.itens ?? [item("d1", 300, "contestado"), item("d2", 200, "aceito")],
    caucao_propostas_acordo: o.propostas ?? [],
    caucao_disputa_arquivamentos: [],
    caucao_acertos: [],
    avisos: [],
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
  como(DONO);
}
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  semear();
});
const propor = (valor: number, recusar: string | null = null) => {
  assert.equal(typeof acoes.proporAcordoDaCaucao, "function", "proporAcordoDaCaucao existe");
  return acoes.proporAcordoDaCaucao!({ contratoId: C, valor, recusar });
};
const aceitar = (propostaId: string) => {
  assert.equal(typeof acoes.aceitarAcordoDaCaucao, "function", "aceitarAcordoDaCaucao existe");
  return acoes.aceitarAcordoDaCaucao!({ contratoId: C, propostaId });
};
const resultado = (o: { saida?: string; valor?: number; arquivo?: Uint8Array | null } = {}) => {
  assert.equal(typeof acoes.registrarResultadoDaCaucao, "function", "registrarResultadoDaCaucao existe");
  const fd = new FormData();
  fd.set("contratoId", C);
  fd.set("saida", o.saida ?? "juizado");
  fd.set("valor", String(o.valor ?? 800));
  if (o.arquivo !== null) fd.set("arquivo", new File([(o.arquivo ?? PDF) as BlobPart], "laudo.pdf", { type: "application/pdf" }));
  return acoes.registrarResultadoDaCaucao!(fd);
};
const linha = () => db.banco.caucao_prazos.find((l) => l.contrato_id === C)!;
const propostas = () => db.banco.caucao_propostas_acordo ?? [];
const envios = (ev: string, uid?: string) => g.__e1248Envios.filter((e) => e.event === ev && (uid ? e.userId === uid : true));
const diaDeBrasilia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

test("os cinco eventos no catálogo, na matriz, na imagem e na prioridade (todos normais)", () => {
  const T = TEMPLATES as unknown as Record<string, { subject: string } | undefined>;
  const A = D.ASSUNTOS_DA_DISPUTA as unknown as Record<string, string>;
  for (const ev of Object.keys(A)) {
    assert.equal(T[ev]?.subject, A[ev], `${ev}: o assunto`);
    assert.ok((MATRIZ_NOTIFICACOES as Record<string, unknown>)[ev], `${ev}: a matriz`);
    assert.equal((TEMA_POR_EVENTO as Record<string, string>)[ev], "contrato", `${ev}: a imagem`);
    for (const papel of ["dono", "morador"] as const) assert.equal(prioridadeDoAviso(ev as never, papel), "normal", `${ev}: normal`);
  }
});

test("F1, F2 e o aviso 9: o dono propõe; a proposta fica aberta, a disputa continua, e o morador é avisado", async () => {
  const r = await propor(850);
  assert.deepEqual(r, { ok: true, texto: D.textoPropostaEnviada({ para: "morador" } as never) });
  assert.equal(propostas().length, 1);
  assert.deepEqual({ papel: propostas()[0].papel, valor: propostas()[0].valor, status: propostas()[0].status, autor: propostas()[0].autor_id }, { papel: "dono", valor: 850, status: "aberta", autor: DONO });
  assert.equal(linha().disputa_fim_em, null, "F2: a disputa continua");
  assert.ok(linha().disputa_movimento_em, "a proposta conta como movimento");
  assert.equal(envios("caucao_proposta_acordo", MORADOR)[0]?.textoAviso, D.textoAvisoProposta({ de: "dono", valor: 850 } as never));
  assert.equal(envios("caucao_proposta_acordo", DONO).length, 0, "só a outra parte");
});

test("F19: o valor da proposta da parte indiscutível (R$ 500) à caução inteira; fora, a recusa de cada limite, e nada se grava", async () => {
  assert.deepEqual(await propor(499.99), { ok: false, error: D.msgAbaixoDoPiso({ piso: 500 } as never) });
  assert.deepEqual(await propor(1000.01), { ok: false, error: D.msgAcimaDaCaucao({ caucao: 1000 } as never) });
  assert.equal(propostas().length, 0);
  assert.equal((await propor(500)).ok, true, "o piso entra");
  semear();
  assert.equal((await propor(1000)).ok, true, "a caução inteira entra");
});

test("F21: a segunda proposta, de qualquer das partes, é recusada com o texto do coordenador", async () => {
  await propor(850);
  assert.deepEqual(await propor(900), { ok: false, error: D.MSG_JA_HA_PROPOSTA });
  como(MORADOR);
  assert.deepEqual(await propor(600), { ok: false, error: D.MSG_JA_HA_PROPOSTA });
  assert.equal(propostas().length, 1);
});

test("F12: o morador recusa e propõe outro valor, num só passo; a antiga fica recusada; saem os avisos 11 e 9 ao dono", async () => {
  await propor(850);
  const antiga = String(propostas()[0].id);
  como(MORADOR);
  assert.deepEqual(await propor(600, antiga), { ok: true, texto: D.TEXTO_PROPOSTA_RECUSADA });
  assert.deepEqual(propostas().map((p) => [p.papel, p.valor, p.status]), [["dono", 850, "recusada"], ["morador", 600, "aberta"]]);
  assert.equal(envios("caucao_proposta_recusada", DONO)[0]?.textoAviso, D.textoAvisoRecusada({ valor: 850 } as never), "o aviso 11");
  assert.equal(envios("caucao_proposta_acordo", DONO)[0]?.textoAviso, D.textoAvisoProposta({ de: "morador", valor: 600 } as never), "o aviso 9");
  assert.equal(linha().disputa_fim_em, null, "a disputa continua");
});

test("F13 e a recusa da própria: quem propôs não aceita nem recusa a sua", async () => {
  await propor(850);
  const id = String(propostas()[0].id);
  assert.deepEqual(await aceitar(id), { ok: false, error: D.MSG_PROPRIA });
  assert.deepEqual(await propor(700, id), { ok: false, error: D.MSG_PROPRIA });
  assert.equal(propostas()[0].status, "aberta");
});

test("F22 e o aviso 10: o morador aceita; a disputa fecha por acordo; os dois leem o valor e o dia da devolução, já com a suspensão", async () => {
  await propor(850);
  const id = String(propostas()[0].id);
  como(MORADOR);
  assert.deepEqual(await aceitar(id), { ok: true, texto: D.TEXTO_ACORDO_ACEITO });
  assert.deepEqual({ saida: linha().disputa_saida, valor: linha().disputa_valor, papel: linha().disputa_registrado_papel }, { saida: "acordo", valor: 850, papel: "morador" });
  // F22 e F17: a suspensão fecha no dia do aceite — do dia do envio (há 10 dias) até hoje, em Brasília.
  const dias = Math.round((Date.parse(diaDeBrasilia(new Date()) + "T00:00:00Z") - Date.parse(diaDeBrasilia(new Date(ENVIO)) + "T00:00:00Z")) / DIA);
  const devolverAte = addDias(prazosDaSaida(SAIDA).devolucaoAte, dias);
  for (const uid of [DONO, MORADOR]) assert.equal(envios("caucao_acordo_registrado", uid)[0]?.textoAviso, D.textoAvisoAcordo({ valor: 850, devolverAte } as never), uid);
});

test("Z19 (mordida do PR 4): a disputa arquivada, retomada e fechada por acordo — o 'até' do aviso 10 e da tela sem os dias do arquivamento", async () => {
  // O envio há 10 dias; arquivada há 7 (a rotina dos 90 dias); retomada há 4; o acordo hoje. A suspensão conta só os dias
  // da disputa viva: do envio ao arquivamento, e da retomada ao aceite — nunca os 3 dias em que esteve arquivada.
  const arquivada = new Date(Date.now() - 7 * DIA).toISOString();
  const retomada = new Date(Date.now() - 4 * DIA).toISOString();
  db.banco.caucao_disputa_arquivamentos.push({ id: "arq1", contrato_id: C, arquivada_em: arquivada, avisado_em: arquivada, retomada_em: retomada, retomada_papel: "dono" });
  await propor(850);
  como(MORADOR);
  assert.deepEqual(await aceitar(String(propostas()[0].id)), { ok: true, texto: D.TEXTO_ACORDO_ACEITO });
  const dia = (d: string | Date) => Date.parse(diaDeBrasilia(new Date(d)) + "T00:00:00Z");
  const vivos = Math.round((dia(arquivada) - dia(ENVIO)) / DIA) + Math.round((dia(new Date()) - dia(retomada)) / DIA);
  const todos = Math.round((dia(new Date()) - dia(ENVIO)) / DIA);
  assert.ok(vivos < todos, "o caso só prova alguma coisa se os dias do arquivamento existirem");
  const devolverAte = addDias(prazosDaSaida(SAIDA).devolucaoAte, vivos);
  for (const uid of [DONO, MORADOR]) assert.equal(envios("caucao_acordo_registrado", uid)[0]?.textoAviso, D.textoAvisoAcordo({ valor: 850, devolverAte } as never), `o aviso 10 (${uid})`);
  // A tela da devolução lê o mesmo dia, pelo mesmo relógio.
  const { devolverAteDaDisputa } = (await import("../caucao/devolucao-nos-prazos.ts")) as unknown as { devolverAteDaDisputa: (a: unknown, c: string, agora: Date) => Promise<string | null> };
  assert.equal(await devolverAteDaDisputa(db.admin, C, new Date()), devolverAte, "a tela: o mesmo 'até'");
  assert.notEqual(devolverAte, addDias(prazosDaSaida(SAIDA).devolucaoAte, todos), "sem os dias do arquivamento");
});

test("F24 e F25: depois do aceite, tudo recusado com o texto do fim; a proposta já respondida tem o seu", async () => {
  await propor(850);
  const id = String(propostas()[0].id);
  como(MORADOR);
  await aceitar(id);
  assert.deepEqual(await aceitar(id), { ok: false, error: D.MSG_DISPUTA_ENCERRADA });
  assert.deepEqual(await propor(700), { ok: false, error: D.MSG_DISPUTA_ENCERRADA });
  assert.deepEqual(await resultado(), { ok: false, error: D.MSG_DISPUTA_ENCERRADA });
  // F25: com a disputa aberta, a proposta recusada já não se aceita.
  semear({ propostas: [{ id: "p-velha", contrato_id: C, papel: "dono", autor_id: DONO, valor: 900, status: "recusada", criada_em: ENVIO, respondida_em: ENVIO }] });
  como(MORADOR);
  assert.deepEqual(await aceitar("p-velha"), { ok: false, error: D.MSG_JA_RESPONDIDA });
});

test("F3, F26 e o aviso 12: o morador regista o resultado do Juizado com o documento; a proposta aberta fica sem efeito; o dono é avisado", async () => {
  await propor(850);
  como(MORADOR);
  assert.deepEqual(await resultado({ saida: "juizado", valor: 800 }), { ok: true, texto: D.TEXTO_RESULTADO_REGISTRADO });
  const caminho = String(linha().disputa_documento_path);
  assert.match(caminho, new RegExp(`^${MORADOR}/[0-9a-f-]{36}\\.pdf$`), "o documento na pasta de quem registou");
  assert.ok(db.arquivos.has(`conferencia/${caminho}`), "no cofre do comprovante (o molde do E1248)");
  assert.deepEqual({ saida: linha().disputa_saida, valor: linha().disputa_valor, papel: linha().disputa_registrado_papel }, { saida: "juizado", valor: 800, papel: "morador" });
  assert.equal(propostas()[0].status, "sem_efeito");
  assert.equal(envios("caucao_resultado_registrado", DONO)[0]?.textoAviso, D.textoAvisoResultado({ de: "morador", saida: "juizado", valor: 800 } as never));
  assert.equal(envios("caucao_resultado_registrado", MORADOR).length, 0, "só a outra parte");
});

test("F14 e F19 no resultado: sem documento, ou com o valor fora, recusado — e nada sobe ao cofre", async () => {
  como(MORADOR);
  assert.deepEqual(await resultado({ arquivo: null }), { ok: false, error: D.MSG_RESULTADO_SEM_DOCUMENTO });
  assert.deepEqual(await resultado({ valor: 400 }), { ok: false, error: D.msgAbaixoDoPiso({ piso: 500 } as never) });
  assert.deepEqual(await resultado({ arquivo: new Uint8Array([1, 2, 3, 4]) }), { ok: false, error: D.MSG_DOCUMENTO_DO_RESULTADO_INVALIDO }, "lote 35, dúvida 9: o arquivo errado tem o seu texto");
  assert.deepEqual(await resultado({ saida: "acordo" }), { ok: false, error: D.MSG_NAO_REGISTROU });
  assert.equal(db.arquivos.size, 0);
  assert.equal(linha().disputa_fim_em, null);
});

test("o resultado recusado pela função depois de o arquivo subir: o arquivo sai do cofre (nunca um documento solto)", async () => {
  como(MORADOR);
  db.antesDe("caucao_prazos", "rpc", (b) => void Object.assign(b.caucao_prazos[0], { disputa_fim_em: new Date().toISOString(), disputa_saida: "acordo", disputa_valor: 900, disputa_registrado_papel: "dono" }));
  assert.deepEqual(await resultado(), { ok: false, error: D.MSG_DISPUTA_ENCERRADA });
  assert.equal(db.arquivos.size, 0);
});

test("quem não é parte não age; com a chave desligada (F39), nenhuma ação responde e nada se grava", async () => {
  como(OUTRO);
  assert.deepEqual(await propor(850), { ok: false, error: D.MSG_SO_AS_PARTES });
  assert.deepEqual(await resultado(), { ok: false, error: D.MSG_SO_AS_PARTES });
  como(DONO);
  delete process.env.CAUCAO_PRAZOS_CORTE;
  // Lote 35, dúvida 9: com a chave desligada, o texto do coordenador (sem o "Tente de novo").
  assert.deepEqual(await propor(850), { ok: false, error: D.MSG_DISPUTA_INDISPONIVEL });
  assert.deepEqual(await aceitar("p1"), { ok: false, error: D.MSG_DISPUTA_INDISPONIVEL });
  assert.deepEqual(await resultado(), { ok: false, error: D.MSG_DISPUTA_INDISPONIVEL });
  assert.equal(propostas().length, 0);
});

test("F27: depois do acordo, o dono não retira um desconto — o banco recusa, e a ação diz o texto do coordenador", async () => {
  await propor(850);
  const id = String(propostas()[0].id);
  como(MORADOR);
  await aceitar(id);
  como(DONO);
  assert.deepEqual(await retirarDescontoDaCaucao({ contratoId: C, itemId: "d2" }), { ok: false, error: D.MSG_DESCONTOS_NAO_MUDAM });
  assert.equal(db.banco.caucao_desconto_itens.find((i) => i.id === "d2")?.status, "aceito");
});

test("F27, a corrida: o acordo entra entre a leitura e a escrita da retirada — a guarda do banco recusa, com o mesmo texto", async () => {
  db.antesDe("caucao_desconto_itens", "update", (b) => void Object.assign(b.caucao_prazos[0], { disputa_fim_em: new Date().toISOString(), disputa_saida: "acordo", disputa_valor: 850, disputa_registrado_papel: "morador" }));
  assert.deepEqual(await retirarDescontoDaCaucao({ contratoId: C, itemId: "d2" }), { ok: false, error: D.MSG_DESCONTOS_NAO_MUDAM });
  assert.equal(db.banco.caucao_desconto_itens.find((i) => i.id === "d2")?.status, "aceito");
});

test("o piso conta só os itens que contam: um retirado não baixa a parte indiscutível (X4)", async () => {
  semear({ itens: [item("d1", 300, "contestado"), item("d2", 200, "aceito"), item("d3", 250, "retirado", { retirado_em: ENVIO, status_antes_retirada: "aceito" })] });
  assert.deepEqual(await propor(499.99), { ok: false, error: D.msgAbaixoDoPiso({ piso: 500 } as never) }, "o piso é 1000 − 300 − 200, sem os 250 retirados");
  assert.equal((await propor(500)).ok, true);
});

test("o documento em PDF que não abre é recusado antes de subir, como o comprovante do E1248 (X18)", async () => {
  como(MORADOR);
  assert.deepEqual(await resultado({ arquivo: new TextEncoder().encode("%PDF-") }), { ok: false, error: D.MSG_DOCUMENTO_DO_RESULTADO_INVALIDO });
  assert.equal(db.arquivos.size, 0);
  assert.equal(linha().disputa_fim_em, null);
});

/*
  Lote 35, ponto B (ORDEM-DUET 1434): o piso só era conferido quando a proposta nascia. A caução de R$ 1.000; d1 (R$ 300)
  contestado e d2 (R$ 200) aceito: o piso é R$ 500; retirar d2 sobe-o a R$ 700, e a disputa continua (d1 fica contestado).
*/
const semEfeito = (uid?: string) => envios("caucao_proposta_sem_efeito", uid);

test("B1: a retirada que sobe o piso acima da proposta aberta deixa-a sem efeito e avisa os dois, com o texto do coordenador", async () => {
  await propor(600);
  const id = String(propostas()[0].id);
  assert.deepEqual(await retirarDescontoDaCaucao({ contratoId: C, itemId: "d2" }), { ok: true, texto: (await import("../caucao/resposta.ts")).TEXTO_DESCONTO_RETIRADO });
  assert.equal(propostas().find((p) => p.id === id)?.status, "sem_efeito");
  const texto = D.textoAvisoPropostaSemEfeito({ valor: 600, piso: 700 } as never);
  assert.equal(semEfeito(DONO)[0]?.textoAviso, texto, "o proprietário");
  assert.equal(semEfeito(MORADOR)[0]?.textoAviso, texto, "o morador");
  assert.equal(semEfeito().length, 2);
  assert.equal(linha().disputa_fim_em, null, "a disputa continua: d1 segue contestado");
  como(MORADOR);
  // E1261 PR 4 (lote 38, 5; asserção declarada): a sem efeito tem a sua recusa, sem a causa (o aviso da hora já a disse).
  assert.deepEqual(await aceitar(id), { ok: false, error: D.MSG_SEM_EFEITO_NAO_SE_ACEITA }, "a sem efeito não se aceita");
  assert.equal(linha().disputa_fim_em, null);
});

test("B2: a retirada que mantém a proposta acima do piso novo não mexe nela, e não há aviso de sem efeito", async () => {
  await propor(750);
  assert.equal((await retirarDescontoDaCaucao({ contratoId: C, itemId: "d2" })).ok, true);
  assert.equal(propostas()[0].status, "aberta");
  assert.equal(semEfeito().length, 0);
  como(MORADOR);
  assert.equal((await aceitar(String(propostas()[0].id))).ok, true, "a de R$ 750 continua a valer (piso R$ 700)");
});

test("B3: o aceite de uma proposta abaixo do piso é recusado no banco (sem passar pelo servidor); a proposta fica sem efeito e os dois são avisados (lote 36, 3); nada fecha", async () => {
  semear({ propostas: [{ id: "p1", contrato_id: C, papel: "dono", autor_id: DONO, valor: 450, status: "aberta", criada_em: ENVIO, respondida_em: null, respondida_por: null }] });
  como(MORADOR);
  // E1261 PR 4 (asserção declarada): o texto do lote 35 dá lugar ao do lote 36, e a proposta deixa de ficar aberta.
  assert.deepEqual(await aceitar("p1"), { ok: false, error: D.MSG_PROPOSTA_SEM_EFEITO });
  assert.equal(linha().disputa_fim_em, null);
  assert.equal(propostas()[0].status, "sem_efeito", "a proposta fora dos limites fica sem efeito");
  assert.equal(envios("caucao_acordo_registrado").length, 0);
  const aviso = D.textoAvisoPropostaSemEfeitoNoAceite({ valor: 450, piso: 500, caucao: 1000 } as never);
  assert.equal(semEfeito(DONO)[0]?.textoAviso, aviso, "o proprietário");
  assert.equal(semEfeito(MORADOR)[0]?.textoAviso, aviso, "o morador");
  assert.deepEqual(await aceitar("p1"), { ok: false, error: D.MSG_SEM_EFEITO_NAO_SE_ACEITA }, "depois, a sem efeito tem a sua recusa");
  semear({ propostas: [{ id: "p2", contrato_id: C, papel: "dono", autor_id: DONO, valor: 1000.01, status: "aberta", criada_em: ENVIO, respondida_em: null, respondida_por: null }] });
  como(MORADOR);
  assert.deepEqual(await aceitar("p2"), { ok: false, error: D.MSG_PROPOSTA_SEM_EFEITO }, "acima da caução, também");
  assert.equal(propostas()[0].status, "sem_efeito");
  assert.equal(linha().disputa_fim_em, null);
});

test("B4: o resultado e a proposta fora dos limites, na corrida (o piso sobe entre a conferência do servidor e a função): o banco recusa; a mensagem é a do limite de agora", async () => {
  const retirarD2 = (b: Record<string, Linha[]>) => void Object.assign(b.caucao_desconto_itens.find((i) => i.id === "d2")!, { status: "retirado", retirado_em: new Date().toISOString(), status_antes_retirada: "aceito" });
  db.antesDe("caucao_prazos", "rpc", retirarD2);
  assert.deepEqual(await propor(600), { ok: false, error: D.msgAbaixoDoPiso({ piso: 700 } as never) });
  assert.equal(propostas().length, 0);
  semear();
  como(MORADOR);
  db.antesDe("caucao_prazos", "rpc", retirarD2);
  assert.deepEqual(await resultado({ valor: 600 }), { ok: false, error: D.msgAbaixoDoPiso({ piso: 700 } as never) });
  assert.equal(linha().disputa_fim_em, null);
  assert.equal(db.arquivos.size, 0, "o documento sai do cofre");
});

test("B5: a retirada do último contestado (F38) acaba a disputa: a proposta fica sem efeito, mas não sai o aviso de nova proposta", async () => {
  await propor(600);
  assert.equal((await retirarDescontoDaCaucao({ contratoId: C, itemId: "d1" })).ok, true);
  assert.equal(propostas()[0].status, "sem_efeito");
  assert.equal(semEfeito().length, 0);
});

test("dúvida 9: a imagem que o servidor não consegue limpar é um arquivo que não serve — o texto do documento inválido, e nada sobe", async () => {
  como(MORADOR);
  g.__e1248LimpezaFalha = true;
  try {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    assert.deepEqual(await resultado({ arquivo: jpg }), { ok: false, error: D.MSG_DOCUMENTO_DO_RESULTADO_INVALIDO });
  } finally {
    g.__e1248LimpezaFalha = false;
  }
  assert.equal(db.arquivos.size, 0);
  assert.equal(linha().disputa_fim_em, null);
});

test("A10 (ORDEM-DUET 1436): o ficheiro vazio (0 bytes) diz 'Anexe o documento do resultado', e nada sobe", async () => {
  como(MORADOR);
  assert.deepEqual(await resultado({ arquivo: new Uint8Array(0) }), { ok: false, error: D.MSG_RESULTADO_SEM_DOCUMENTO });
  assert.equal(db.arquivos.size, 0);
  assert.equal(linha().disputa_fim_em, null);
});

test("A12 (ORDEM-DUET 1436): a imagem do resultado é guardada já limpa — o que vai ao cofre é o que sai da limpeza, nunca o original com EXIF", async () => {
  como(MORADOR);
  // Um JPEG com um bloco EXIF (APP1, "Exif\0\0") e o GPS dentro: a limpeza devolve outros bytes, sem ele.
  const comExif = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x47, 0x50, 0x53, 0xff, 0xd9]);
  const limpo = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0xff, 0xd9]);
  g.__e1248Limpeza = () => limpo;
  try {
    assert.equal((await resultado({ arquivo: comExif })).ok, true);
  } finally {
    delete g.__e1248Limpeza;
  }
  const guardados = [...db.arquivos.values()];
  assert.equal(guardados.length, 1);
  assert.deepEqual([...guardados[0]], [...limpo], "o guardado é o limpo");
  assert.ok(String(linha().disputa_documento_path).endsWith(".jpg"));
});

test("A3/A14 (ORDEM-DUET 1441): a fração de centavo (R$ 500,005) é recusada pela ação ANTES da função — na proposta e no resultado; nada se grava, nada sobe", async () => {
  let chamadas = 0;
  db.antesDe("caucao_prazos", "rpc", () => void chamadas++);
  const r1 = await propor(500.005);
  assert.equal(r1.ok, false);
  assert.equal(r1.error, D.msgAbaixoDoPiso({ piso: 500 } as never), "a recusa do valor");
  assert.equal(propostas().length, 0);
  como(MORADOR);
  db.antesDe("caucao_prazos", "rpc", () => void chamadas++);
  const r2 = await resultado({ valor: 500.005 });
  assert.equal(r2.ok, false);
  assert.equal(r2.error, D.msgAbaixoDoPiso({ piso: 500 } as never));
  assert.equal(chamadas, 0, "nenhuma das funções foi chamada");
  assert.equal(db.arquivos.size, 0, "o documento não subiu");
  assert.equal(linha().disputa_fim_em, null);
});

test("lote 38, 5: a recusa no aceite pelo estado da proposta — aceita ou recusada, 'já foi respondida'; sem efeito, a sua", async () => {
  semear({ propostas: [
    { id: "r1", contrato_id: C, papel: "dono", autor_id: DONO, valor: 700, status: "recusada", criada_em: ENVIO, respondida_em: ENVIO, respondida_por: MORADOR },
    { id: "s1", contrato_id: C, papel: "dono", autor_id: DONO, valor: 700, status: "sem_efeito", criada_em: ENVIO, respondida_em: ENVIO, respondida_por: null },
  ] });
  como(MORADOR);
  assert.deepEqual(await aceitar("r1"), { ok: false, error: D.MSG_JA_RESPONDIDA });
  assert.deepEqual(await aceitar("s1"), { ok: false, error: D.MSG_SEM_EFEITO_NAO_SE_ACEITA });
});
