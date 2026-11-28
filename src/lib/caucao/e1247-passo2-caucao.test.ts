/*
  E1247, passo 2 — PR 3, A CAUÇÃO (ESPEC-E1247-PASSO-2, secção 6; PRONTIDAO-E1247-PR3-v3; ORDENS-DUET 1316, 1372, 1379,
  1380 e 1383). Os dois avisos da rotina dos prazos deixam o evento do contrato e passam a eventos PRÓPRIOS, com o
  CONTRATO como referência:
   - "caucao_devolucao_devida" (1): a liberação integral — aos dois, normal; só no regime dos itens (o regime antigo não
     entra no silêncio do dia 7, ORDEM-1379; a marca nasce no E1261, aqui dá-se à rotina);
   - "caucao_devolucao_atrasada" (2): passou o dia 30 — ao dono, CRÍTICO, botão "Registrar a devolução" (ORDEM-1316).
  Os endereços são os do E1248 (decisão 1 da ORDEM-1372): o dono, a lista na âncora do contrato (onde está o formulário);
  o morador, Minhas locações.
  A ROTINA REAL (rodarCaucaoPrazos) corre no harness e1248-harness: o aviso grava-se pela gravarAviso real num banco falso
  fiel (a referência e a renovação entram de verdade).
  Casos: a tabela e o catálogo; K1, K4, K7, K8, K12 e K15. K2, K3, K5, K6, K10 e K11 estão na trava das ações
  (src/lib/data/e1247-caucao-acoes.test.ts); K13 na trava da máquina, que corre com a chave desligada; K9 e K14 na t1812.
  Roda: node --test src/lib/caucao/e1247-passo2-caucao.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { rodarCaucaoPrazos } = (await import("./prazos-servidor.ts")) as unknown as {
  rodarCaucaoPrazos: (admin: unknown, agora: Date, opcoes?: { marcaDoAvisoDaFoto?: (contratoId: string) => string | null }) => Promise<{ pendencias: number; liberacoes: number }>;
};
const { ASSUNTOS } = await import("../notifications/assuntos.ts");
const { prioridadeDoAviso } = await import("../notifications/avisos.ts");
const { acaoDaFaixa } = await import("../notifications/sino.ts");
const { MATRIZ_NOTIFICACOES } = await import("../../config/matriz-notificacoes.ts");
const { TEMPLATES } = await import("../notifications/eventos-email.ts");
const { TEMA_POR_EVENTO } = await import("../notifications/imagens-email.ts");
const rotinas = (await import("../notifications/avisos-rotinas-contrato.ts")) as unknown as {
  avisoDaRotina: (k: string, p: "proprietario" | "inquilino") => { titulo: string; prioridade: string; botao: string };
  EVENTO_DA_ROTINA: Record<string, string | undefined>;
};
const maquina = (await import("./devolucao-maquina.ts")) as unknown as { urlDoDono?: (id: string) => string; URL_DO_MORADOR?: string };

type Linha = Record<string, unknown>;
type Envio = { event: string; ctaLabel?: string; userId?: string; refId?: string | null; pushUrl?: string; papelAviso?: string | null; prioridadeAviso?: string | null; tituloAviso?: string | null };
const g = globalThis as unknown as Record<string, unknown> & { __e1248Envios: Envio[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const C2 = "c0c0c0c0-0000-4000-8000-0000000000c2";
const DEVIDA = "caucao_devolucao_devida";
const ATRASADA = "caucao_devolucao_atrasada";
const REGIME_DOS_ITENS = { marcaDoAvisoDaFoto: () => "2026-09-20T12:00:00.000Z" };

let db: ReturnType<typeof criarBanco>;
const contrato = (id: string, titulo: string): Linha => ({
  id, status: "concluido", tenant_id: MORADOR, property_id: `im-${id}`, garantia: "caucao", encerrado_em: null,
  properties: { owner_id: DONO, title: titulo }, contrato_blocos: [{ fim: "2026-11-01" }],
});
beforeEach(() => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-10-01";
  db = criarBanco({
    contratos: [contrato(C, "Apto Centro")],
    pagamentos_bloco: [
      { contrato_id: C, tipo: "caucao", valor: 3200, confirmado_pelo_inquilino: true, anulado_em: null },
      { contrato_id: C2, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null },
    ],
    caucao_prazos: [],
    caucao_desconto_itens: [],
    caucao_acertos: [],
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
});
const rodar = (dia: string, opcoes?: { marcaDoAvisoDaFoto?: (contratoId: string) => string | null }) => rodarCaucaoPrazos(db.admin, new Date(`${dia}T15:00:00.000Z`), opcoes);
const avisos = (evento: string, uid?: string) => db.banco.avisos.filter((a) => a.evento === evento && (uid ? a.usuario_id === uid : true));
const envios = (evento: string) => g.__e1248Envios.filter((e) => e.event === evento);

// ——————————————————————————————— a tabela e o catálogo ———————————————————————————————

test("a tabela das rotinas ganha os dois eventos da caução; o botão do atraso é \"Registrar a devolução\" (ORDEM-1316)", () => {
  assert.equal(rotinas.EVENTO_DA_ROTINA.caucaoLiberacaoIntegral, DEVIDA);
  assert.equal(rotinas.EVENTO_DA_ROTINA.caucaoDevolucaoAtraso, ATRASADA);
  assert.deepEqual(rotinas.avisoDaRotina("caucaoDevolucaoAtraso", "proprietario"), { titulo: ASSUNTOS.caucaoDevolucaoAtraso, prioridade: "critico", botao: "Registrar a devolução" });
  assert.equal(acaoDaFaixa(ATRASADA as never, "um título qualquer"), "Registrar a devolução", "a faixa lê o evento");
});

test("o catálogo, a matriz, a imagem e a prioridade conhecem os dois eventos; as duas fontes da prioridade concordam", () => {
  assert.equal((TEMPLATES as unknown as Record<string, { subject: string } | undefined>)[DEVIDA]?.subject, ASSUNTOS.caucaoLiberacaoIntegral);
  assert.equal((TEMPLATES as unknown as Record<string, { subject: string } | undefined>)[ATRASADA]?.subject, ASSUNTOS.caucaoDevolucaoAtraso);
  assert.ok(MATRIZ_NOTIFICACOES[DEVIDA as never], "a matriz: a devolução devida");
  assert.ok(MATRIZ_NOTIFICACOES[ATRASADA as never], "a matriz: a devolução em atraso");
  assert.equal(TEMA_POR_EVENTO[DEVIDA as never], "contrato");
  assert.equal(TEMA_POR_EVENTO[ATRASADA as never], "contrato");
  assert.equal(prioridadeDoAviso(ATRASADA as never, "dono"), "critico");
  assert.equal(prioridadeDoAviso(DEVIDA as never, "dono"), "normal");
  assert.equal(prioridadeDoAviso(DEVIDA as never, "morador"), "normal");
  for (const [rotina, evento] of [["caucaoLiberacaoIntegral", DEVIDA], ["caucaoDevolucaoAtraso", ATRASADA]] as const) {
    for (const [papel, papelAviso] of [["inquilino", "morador"], ["proprietario", "dono"]] as const) {
      assert.equal(prioridadeDoAviso(evento as never, papelAviso), rotinas.avisoDaRotina(rotina, papel).prioridade, `${evento} (${papelAviso})`);
    }
  }
});

// ——————————————————————————————— a rotina executada ———————————————————————————————

test("K1. a liberação integral (regime dos itens): nasce \"caucao_devolucao_devida\", normal, aos dois, com o contrato como referência e os endereços do E1248", async () => {
  await rodar("2026-11-05", REGIME_DOS_ITENS);
  await rodar("2026-11-09", REGIME_DOS_ITENS);
  for (const uid of [DONO, MORADOR]) {
    const [a] = avisos(DEVIDA, uid);
    assert.ok(a, `o aviso de ${uid}`);
    assert.equal(a.ref_id, C);
    assert.equal(a.prioridade, "normal");
    assert.equal(a.titulo, ASSUNTOS.caucaoLiberacaoIntegral);
  }
  assert.equal(typeof maquina.urlDoDono, "function", "os endereços vivem na fonte pura do E1248");
  const porQuem = Object.fromEntries(envios(DEVIDA).map((e) => [e.userId, e]));
  assert.equal(porQuem[DONO]?.pushUrl, maquina.urlDoDono!(C), "o dono: a lista, na âncora do contrato (onde está o formulário)");
  assert.equal(porQuem[MORADOR]?.pushUrl, maquina.URL_DO_MORADOR, "o morador: Minhas locações");
  assert.equal(porQuem[DONO]?.papelAviso, "dono");
  assert.equal(porQuem[MORADOR]?.papelAviso, "morador");
  assert.equal(avisos("contract_status").length, 0, "nada com o evento do contrato");
});

test("K15. o contrato do regime antigo passa pelo dia 7: nenhum dos dois eventos nasce; no dia 31 nasce o do atraso, só ao dono", async () => {
  await rodar("2026-11-05");
  await rodar("2026-11-09");
  await rodar("2026-12-01");
  assert.equal(avisos(DEVIDA).length + avisos(ATRASADA).length, 0);
  await rodar("2026-12-02");
  assert.equal(avisos(DEVIDA).length, 0);
  assert.equal(avisos(ATRASADA, DONO).length, 1);
  assert.equal(avisos(ATRASADA, MORADOR).length, 0);
});

test("K4. passam 30 dias sem devolução: nasce \"caucao_devolucao_atrasada\", CRÍTICO, ao dono, com o contrato e o endereço do formulário", async () => {
  await rodar("2026-11-05");
  await rodar("2026-12-02");
  const [a] = avisos(ATRASADA, DONO);
  assert.ok(a);
  assert.equal(a.ref_id, C);
  assert.equal(a.prioridade, "critico");
  assert.equal(a.titulo, ASSUNTOS.caucaoDevolucaoAtraso);
  const [e] = envios(ATRASADA);
  assert.equal(e.pushUrl, maquina.urlDoDono?.(C));
  assert.equal(e.papelAviso, "dono");
  assert.equal(e.refId, C);
  assert.equal(e.ctaLabel, "Registrar a devolução", "o botão do e-mail é o da faixa (ORDEM-DUET 1385, ponto 2)");
});

test("K7. dois contratos do mesmo dono em atraso: duas linhas (antes, uma só)", async () => {
  db.banco.contratos.push(contrato(C2, "Casa Praia"));
  await rodar("2026-11-05");
  await rodar("2026-12-02");
  assert.deepEqual(avisos(ATRASADA, DONO).map((a) => a.ref_id).sort(), [C, C2].sort());
});

test("K8. o aviso de assinar do mesmo contrato não é tocado", async () => {
  db.banco.avisos.push({ id: "assinar", usuario_id: DONO, evento: "contract_status", ref_id: C, prioridade: "critico", titulo: "Assinar o contrato — Apto", lido_em: null, resolvido_em: null, criado_em: "2026-10-01T10:00:00.000Z" });
  await rodar("2026-11-05");
  await rodar("2026-12-02");
  const assinar = db.banco.avisos.find((a) => a.id === "assinar")!;
  assert.equal(assinar.criado_em, "2026-10-01T10:00:00.000Z");
  assert.equal(assinar.titulo, "Assinar o contrato — Apto");
  assert.equal(assinar.resolvido_em, null);
  assert.equal(avisos(ATRASADA, DONO).length, 1, "o atraso é outra linha");
});

test("K12. a devolução registada, à espera do morador, passa o dia 30: o aviso 2 não nasce", async () => {
  await rodar("2026-11-05");
  db.banco.caucao_acertos.push({ id: "ac1", contrato_id: C, tipo: "devolucao_integral", status: "aguardando_confirmacao", created_at: "2026-11-28T13:00:00.000Z", confirmado_em: null, contestado_em: null, central_decisao: null, central_decidido_em: null });
  await rodar("2026-12-02");
  assert.equal(avisos(ATRASADA).length, 0);
});

test("KR2 (ORDEM-1387). dois contratos na mesma corrida: a marca vale só para o contrato dela — o com a marca dá liberação e aviso aos dois no dia 7; o sem a marca passa o dia 7 sem nada", async () => {
  db.banco.contratos.push(contrato(C2, "Casa Praia"));
  const pedidos: string[] = [];
  const soDoC = { marcaDoAvisoDaFoto: (id: string) => (pedidos.push(id), id === C ? "2026-09-20T12:00:00.000Z" : null) };
  await rodar("2026-11-05", soDoC);
  const r = await rodar("2026-11-09", soDoC);
  assert.equal(r.liberacoes, 1, "só o contrato com a marca");
  const linhaDe = (id: string) => db.banco.caucao_prazos.find((l) => l.contrato_id === id)!;
  assert.equal(linhaDe(C).liberacao_motivo, "silencio");
  assert.equal(linhaDe(C2).liberacao_integral_em ?? null, null, "o sem a marca não ganha liberação");
  assert.equal(linhaDe(C2).avisou_liberacao_em ?? null, null);
  assert.deepEqual(avisos(DEVIDA).map((a) => `${a.ref_id}|${a.usuario_id}`).sort(), [`${C}|${DONO}`, `${C}|${MORADOR}`].sort(), "o aviso aos dois, só do contrato com a marca");
  assert.ok(pedidos.includes(C) && pedidos.includes(C2), "a marca é pedida pelo id de cada contrato");
});

test("A19 (ORDEM-1387). os canais e a categoria dos dois eventos novos ficam presos aos do evento do contrato com que viajavam", () => {
  const M = MATRIZ_NOTIFICACOES as unknown as Record<string, { categoria: string; papeis: string[]; canais: string[] }>;
  for (const ev of [DEVIDA, ATRASADA]) {
    assert.equal(M[ev].categoria, M.contract_status.categoria, `${ev}: a categoria`);
    assert.deepEqual([...M[ev].canais].sort(), [...M.contract_status.canais].sort(), `${ev}: os canais`);
  }
  assert.deepEqual([...M[DEVIDA].papeis].sort(), [...M.contract_status.papeis].sort(), "a devolução devida: as duas partes");
  assert.deepEqual(M[ATRASADA].papeis, ["proprietario"], "o atraso: só o dono");
});
