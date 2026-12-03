/*
  E1283 (lotes 58, 60, 61 e 62) — a rotina do contrato que ninguém assinou, a correr sobre o banco falso (o módulo REAL
  contrato-morto-servidor.ts; só o aviso e o "server-only" são dublês, harness e1283-harness). A escrita do cancelamento é
  a função cancelar_contrato_morto da 0377 (provada executada na t1830); aqui o rpc do banco falso faz a MESMA regra.
    S1  o aviso das 24 h: uma vez por parte em falta, com o texto literal; o meio assinado avisa só a outra parte;
    S2  correr outra vez não repete o aviso (a marca assinatura_aviso_entrada, gravada só com prova de envio);
    S3  sem prova de envio (nenhum canal entregou e o sino não mudou), nada se grava — a hora seguinte tenta outra vez;
    S4  fora das 24 h (antes) e depois da âncora: nenhum aviso; assinado pelas duas partes: nenhum aviso;
    S5  depois da âncora, sem dinheiro: cancelado (cancelado_por vazio, o evento) e o aviso "Contrato cancelado" às DUAS
        partes (incluindo a que assinou); correr outra vez não repete nem o evento nem o aviso;
    S6  com dinheiro (pagamento, acerto, taxa paga): não é tocado e aparece na linha 1 da Central; a taxa pendente não
        impede, e o cancelado com a taxa pendente aparece na linha 2;
    S7  assinado pelas duas partes até à âncora: nunca cancelado;
    S8  a hora das instruções (o leitor único) entra na âncora: 15:00 de Brasília, não 23:59.
    S11 (ORDEM-DUET 1600) a âncora da rotina é a de ancoraDaEntrada: um bloco "nao_aceito" mais cedo não a antecipa.
  Roda: node --test src/lib/contrato/e1283-contrato-morto-servidor.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/contrato/e1283-harness/loader.mjs"));

const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADORA = "a0a0a0a0-0000-4000-8000-000000000002";
const LEAD = "1e1e1e1e-0000-4000-8000-000000000003";
const PROPOSTA = "9e9e9e9e-0000-4000-8000-000000000004";
const C = "c0c0c0c0-0000-4000-8000-000000000005";
const ENTRADA_ISO = "2026-12-10T18:00:00.000Z"; // 10/12 15:00 em Brasília
const H = 3_600_000;
const g = globalThis as Record<string, unknown>;

type Opc = { dono?: boolean; morador?: boolean; hora?: string | null; status?: string };
function montar(o: Opc = {}, extra: Record<string, Record<string, unknown>[]> = {}) {
  const db = criarBanco({
    contratos: [
      {
        id: C,
        status: o.status ?? "ativo",
        tenant_id: MORADORA,
        lead_id: LEAD,
        proposta_id: PROPOSTA,
        assinado_proprietario_em: o.dono ? "2026-12-01T10:00:00Z" : null,
        assinado_inquilino_em: o.morador ? "2026-12-01T10:00:00Z" : null,
        cancelado_por: null,
        properties: { title: "Casa do Lago", owner_id: DONO },
        contrato_blocos: [{ inicio: "2026-12-10", fim: "2027-02-07", status: "ativo" }],
      },
    ],
    contratos_checkin: o.hora === null ? [] : [{ contrato_id: C, horario: o.hora ?? "15:00" }],
    contrato_eventos: [],
    pagamentos_bloco: [],
    caucao_acertos: [],
    cobrancas_fechamento: [],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@x.test", full_name: "Paulo" },
      { id: MORADORA, email: "ana@x.test", full_name: "Ana" },
    ],
    ...extra,
  });
  // A mesma regra da 0377 (cancelar_contrato_morto), sobre o banco falso.
  const rpc = async (nome: string, a: Record<string, unknown> = {}) => {
    // E1289 (acréscimo T, declarado): as outras funções vão ao gémeo do banco falso (a 0382, cancelar_taxa_de_cancelado).
    if (nome !== "cancelar_contrato_morto") return db.admin.rpc(nome, a);
    const c = db.banco.contratos.find((x) => x.id === a.p_contrato)!;
    const dinheiro =
      db.banco.pagamentos_bloco.some((p) => p.contrato_id === c.id && !p.anulado_em) ||
      db.banco.caucao_acertos.some((x) => x.contrato_id === c.id) ||
      db.banco.cobrancas_fechamento.some((f) => f.tipo === "comissao" && f.status === "pago" && f.lead_id === c.lead_id && f.proposta_id === c.proposta_id);
    // O now() do banco: o relógio simulado do caso (a função real usa now(); provado executado na t1830).
    const ok = Number(g.__e1283Agora ?? Date.now()) >= Date.parse(String(a.p_ancora)) && c.status === "ativo" && (!c.assinado_proprietario_em || !c.assinado_inquilino_em) && !dinheiro;
    if (!ok) return { data: false, error: null };
    Object.assign(c, { status: "cancelado", cancelado_por: null });
    db.banco.contrato_eventos.push({ contrato_id: c.id, tipo: "contrato_cancelado", autor_id: null, dados: { motivo: "a entrada passou sem as duas assinaturas" } });
    return { data: true, error: null };
  };
  g.__e1283Avisos = [];
  delete g.__e1283Entrega;
  return { db, admin: { ...db.admin, rpc } };
}
const avisos = () => g.__e1283Avisos as { event: string; userId: string; textoAviso?: string; subject?: string }[];
const carregar = async () => (await import("./contrato-morto-servidor.ts")) as typeof import("./contrato-morto-servidor.ts");
const em = (ms: number) => {
  const d = new Date(Date.parse(ENTRADA_ISO) + ms);
  g.__e1283Agora = d.getTime();
  return d;
};
const TEXTO = "O contrato de Casa do Lago ainda não foi assinado e a entrada é em 10/12 15:00. Assine antes disso: depois da entrada, este contrato não pode mais ser assinado.";

test("S1/S2 — o aviso das 24 h: uma vez por parte em falta, com o texto literal; outra vez não repete", async () => {
  const { db, admin } = montar();
  const { avisarAssinaturaAntesDaEntrada } = await carregar();
  const r = await avisarAssinaturaAntesDaEntrada(admin, em(-10 * H));
  assert.equal(r.avisados, 2);
  assert.deepEqual(avisos().map((a) => [a.event, a.userId, a.textoAviso]).sort(), [
    ["contrato_assinar_antes_entrada", DONO, TEXTO],
    ["contrato_assinar_antes_entrada", MORADORA, TEXTO],
  ].sort());
  assert.deepEqual(db.banco.contrato_eventos.map((e) => [e.tipo, (e.dados as { papel: string }).papel]).sort(), [["assinatura_aviso_entrada", "inquilino"], ["assinatura_aviso_entrada", "proprietario"]]);
  const r2 = await avisarAssinaturaAntesDaEntrada(admin, em(-5 * H));
  assert.equal(r2.avisados, 0);
  assert.equal(avisos().length, 2, "não repete");
});

test("S1 — o meio assinado avisa só a outra parte", async () => {
  const { admin } = montar({ dono: true });
  const { avisarAssinaturaAntesDaEntrada } = await carregar();
  await avisarAssinaturaAntesDaEntrada(admin, em(-3 * H));
  assert.deepEqual(avisos().map((a) => a.userId), [MORADORA]);
});

test("S3 — sem prova de envio, nada se grava; a hora seguinte tenta outra vez", async () => {
  const { db, admin } = montar();
  const { avisarAssinaturaAntesDaEntrada } = await carregar();
  g.__e1283Entrega = { email: false };
  await avisarAssinaturaAntesDaEntrada(admin, em(-10 * H));
  assert.equal(db.banco.contrato_eventos.length, 0, "sem prova, sem marca");
  delete g.__e1283Entrega;
  const r = await avisarAssinaturaAntesDaEntrada(admin, em(-9 * H));
  assert.equal(r.avisados, 2, "tenta outra vez");
  assert.equal(db.banco.contrato_eventos.length, 2);
});

test("S4 — fora das 24 h, depois da âncora e com as duas assinaturas: nenhum aviso", async () => {
  const { avisarAssinaturaAntesDaEntrada } = await carregar();
  for (const [o, quando] of [[{}, em(-25 * H)], [{}, em(0)], [{}, em(2 * H)], [{ dono: true, morador: true }, em(-3 * H)]] as const) {
    const { admin } = montar(o);
    await avisarAssinaturaAntesDaEntrada(admin, quando);
    assert.equal(avisos().length, 0, JSON.stringify([o, quando]));
  }
});

test("S5 — depois da âncora, sem dinheiro: cancelado, o evento, e o aviso às DUAS partes (incluindo a que assinou); outra vez não repete", async () => {
  const { db, admin } = montar({ dono: true });
  const { cancelarContratosMortos } = await carregar();
  const r = await cancelarContratosMortos(admin, em(H));
  assert.equal(r.cancelados, 1);
  const c = db.banco.contratos[0];
  assert.equal(c.status, "cancelado");
  assert.equal(c.cancelado_por, null);
  assert.equal(db.banco.contrato_eventos.filter((e) => e.tipo === "contrato_cancelado").length, 1);
  assert.deepEqual(avisos().map((a) => [a.event, a.userId, a.subject]).sort(), [
    ["contrato_cancelado", DONO, "Contrato cancelado"],
    ["contrato_cancelado", MORADORA, "Contrato cancelado"],
  ].sort());
  assert.ok(avisos().every((a) => a.textoAviso === "O contrato de Casa do Lago foi cancelado porque a entrada passou sem as duas assinaturas. Para seguir, combinem uma nova data de entrada e façam um novo fechamento."));
  const r2 = await cancelarContratosMortos(admin, em(2 * H));
  assert.equal(r2.cancelados, 0);
  assert.equal(avisos().length, 2, "não repete o aviso");
  assert.equal(db.banco.contrato_eventos.filter((e) => e.tipo === "contrato_cancelado").length, 1, "nem o evento");
});

test("S5 — antes da âncora: não cancela", async () => {
  const { db, admin } = montar();
  const { cancelarContratosMortos } = await carregar();
  await cancelarContratosMortos(admin, em(-1));
  assert.equal(db.banco.contratos[0].status, "ativo");
});

test("S6 — com dinheiro: não é tocado, e aparece na linha 1 da Central", async () => {
  const casos: [string, Record<string, Record<string, unknown>[]>][] = [
    ["pagamento", { pagamentos_bloco: [{ contrato_id: C, anulado_em: null }] }],
    ["acerto", { caucao_acertos: [{ contrato_id: C }] }],
    ["taxa", { cobrancas_fechamento: [{ lead_id: LEAD, tipo: "comissao", proposta_id: PROPOSTA, status: "pago" }] }],
  ];
  const { cancelarContratosMortos, lerNaoAssinadosComDinheiro } = await carregar();
  for (const [motivo, extra] of casos) {
    const { db, admin } = montar({}, extra);
    await cancelarContratosMortos(admin, em(H));
    assert.equal(db.banco.contratos[0].status, "ativo", motivo);
    assert.equal(avisos().length, 0, motivo);
    const linhas = await lerNaoAssinadosComDinheiro(admin, em(H));
    assert.deepEqual(linhas.map((l) => [l.id, l.motivo]), [[C, motivo]], motivo);
  }
});

// E1289 (acréscimo T, ESPEC-E1289-v4 secção 8; ORDEM-DUET-1674) — reescrito e declarado: antes, o cancelado com a taxa
// pendente aparecia na linha 2 e a rotina nunca mexia na taxa; agora a rotina cancela a taxa em aberto (a decisão do
// Daniel) e a linha "taxas a cancelar" só mostra o que falhou ao cancelar.
test("S6 — a taxa pendente não impede; a rotina cancela o contrato E a taxa (origem 'rotina', autor vazio); a linha fica vazia", async () => {
  const { db, admin } = montar({}, { cobrancas_fechamento: [{ id: "tx1", lead_id: LEAD, tipo: "comissao", proposta_id: PROPOSTA, status: "pendente", criado_em: "2026-11-20T10:00:00Z" }] });
  const { cancelarContratosMortos, lerNaoAssinadosComDinheiro, lerTaxasACancelar } = (await carregar()) as unknown as Record<string, (...a: unknown[]) => Promise<{ id: string; status: string }[]>>;
  await cancelarContratosMortos(admin, em(H));
  assert.equal(db.banco.contratos[0].status, "cancelado");
  assert.deepEqual(await lerNaoAssinadosComDinheiro(admin, em(H)), []);
  assert.equal(db.banco.cobrancas_fechamento[0].status, "cancelado");
  const ev = db.banco.contrato_eventos.filter((e) => e.tipo === "taxa_cancelada");
  assert.deepEqual(ev.map((e) => [e.contrato_id, e.autor_id, e.dados]), [[C, null, { cobranca: "tx1", de: "pendente", origem: "rotina" }]]);
  assert.deepEqual(await lerTaxasACancelar(admin), []);
});

test("A8 — a rotina cancela a taxa vencida; a falha ao cancelar a taxa deixa o contrato cancelado e a taxa na linha 'taxas a cancelar'", async () => {
  const um = montar({}, { cobrancas_fechamento: [{ id: "tx1", lead_id: LEAD, tipo: "comissao", proposta_id: PROPOSTA, status: "vencido" }] });
  const { cancelarContratosMortos, lerTaxasACancelar } = (await carregar()) as unknown as Record<string, (...a: unknown[]) => Promise<{ id: string; status: string }[]>>;
  await cancelarContratosMortos(um.admin, em(H));
  assert.equal(um.db.banco.cobrancas_fechamento[0].status, "cancelado");
  assert.equal(um.db.banco.cobrancas_fechamento[0].cancelada_de, "vencido");
  const dois = montar({}, { cobrancas_fechamento: [{ id: "tx1", lead_id: LEAD, tipo: "comissao", proposta_id: PROPOSTA, status: "pendente" }] });
  dois.db.falhas.add("rpc:cancelar_taxa_de_cancelado");
  await cancelarContratosMortos(dois.admin, em(H));
  assert.equal(dois.db.banco.contratos[0].status, "cancelado");
  assert.equal(avisos().length, 2, "o aviso do cancelamento sai na mesma");
  assert.deepEqual((await lerTaxasACancelar(dois.admin)).map((l) => [l.id, l.status]), [[C, "pendente"]]);
});

test("S7 — assinado pelas duas partes até à âncora: nunca cancelado", async () => {
  const { db, admin } = montar({ dono: true, morador: true });
  const { cancelarContratosMortos } = await carregar();
  await cancelarContratosMortos(admin, em(48 * H));
  assert.equal(db.banco.contratos[0].status, "ativo");
});

test("S8 — a hora das instruções entra na âncora (15:00, não 23:59)", async () => {
  const { cancelarContratosMortos } = await carregar();
  const com = montar({ hora: "15:00" });
  await cancelarContratosMortos(com.admin, em(H)); // 16:00 de Brasília
  assert.equal(com.db.banco.contratos[0].status, "cancelado");
  const sem = montar({ hora: null });
  await cancelarContratosMortos(sem.admin, em(H)); // sem hora: a âncora é 23:59
  assert.equal(sem.db.banco.contratos[0].status, "ativo");
});

// ORDEM-DUET 1582: depois do cancelamento, uma proposta nova dentro do período antigo (05/12, 60 dias) passa no aceite e
// na criação — a mesma regra (conflitoNoImovel, que os dois chamam). Executado: o contrato morto antes e depois.
test("S9 — depois do cancelamento, o caso de 05/12 com 60 dias passa na regra do aceite e da criação", async () => {
  const IMOVEL = "f0f0f0f0-0000-4000-8000-000000000009";
  const { db, admin } = montar();
  Object.assign(db.banco.contratos[0], { property_id: IMOVEL, periodo: "[2026-11-28,2027-01-26]", contrato_blocos: [{ inicio: "2026-11-28", fim: "2027-01-26", status: "ativo" }] });
  const { conflitoNoImovel } = (await import("../data/periodo-servidor.ts")) as typeof import("../data/periodo-servidor.ts");
  const pedido = { inicio: "2026-12-05", fim: "2027-02-02" };
  assert.match(String(await conflitoNoImovel(admin as never, IMOVEL, pedido)), /já tem contrato/, "antes: o morto ocupa");
  const { cancelarContratosMortos } = await carregar();
  const depoisDaEntrada = new Date("2026-11-29T12:00:00.000Z");
  g.__e1283Agora = depoisDaEntrada.getTime();
  await cancelarContratosMortos(admin, depoisDaEntrada);
  assert.equal(db.banco.contratos[0].status, "cancelado");
  assert.equal(await conflitoNoImovel(admin as never, IMOVEL, pedido), null, "depois: o cancelado não ocupa");
});

// Apertado depois do produto (o mutante "linha 2 com a taxa paga" sobrevivia): lote 62 — se alguém pagar a taxa depois do
// cancelamento, o caso sai da linha 2 e passa para a linha 1. E1289 (acréscimo T, declarado): a rotina já cancelou a taxa;
// o pagamento que chega pelo Asaas depois disso entra por cima (dinheiro recebido) e o caso vai para a linha 1.
test("S10 — a taxa paga depois do cancelamento: sai da linha 2 e entra na linha 1", async () => {
  const { db, admin } = montar({}, { cobrancas_fechamento: [{ lead_id: LEAD, tipo: "comissao", proposta_id: PROPOSTA, status: "pendente" }] });
  const { cancelarContratosMortos, lerTaxasACancelar, lerCanceladosComTaxaPaga } = (await carregar()) as unknown as Record<string, (...a: unknown[]) => Promise<{ id: string; motivo?: string }[]>>;
  await cancelarContratosMortos(admin, em(H));
  assert.equal(db.banco.contratos[0].status, "cancelado");
  db.banco.cobrancas_fechamento[0].status = "pago";
  assert.deepEqual(await lerTaxasACancelar(admin), [], "a paga não está na linha 2");
  assert.deepEqual((await lerCanceladosComTaxaPaga(admin)).map((c) => [c.id, c.motivo]), [[C, "taxa"]], "e está na linha 1");
});

// ORDEM-DUET 1600 (a âncora única): a rotina lê a âncora pela mesma função da ação e da tela. Um bloco que caducou, mais
// cedo, não conta: às 16:00 de 05/12 nada se cancela; às 16:00 de 10/12 cancela. Verde à chegada (a rotina já filtrava).
test("S11 — um bloco \"nao_aceito\" mais cedo não antecipa a âncora da rotina", async () => {
  const { db, admin } = montar();
  db.banco.contratos[0].contrato_blocos = [
    { inicio: "2026-12-01", fim: "2026-12-05", status: "nao_aceito" },
    { inicio: "2026-12-10", fim: "2027-02-07", status: "ativo" },
  ];
  const { cancelarContratosMortos, lerContratosPorAssinar } = await carregar();
  const { ancoraDaEntrada } = (await import("../data/janela-conferencia.ts")) as typeof import("../data/janela-conferencia.ts");
  const lidos = await lerContratosPorAssinar(admin);
  assert.equal(lidos[0].ancora?.toISOString(), ENTRADA_ISO);
  assert.equal(lidos[0].ancora?.getTime(), ancoraDaEntrada(db.banco.contratos[0].contrato_blocos as never, "15:00")?.getTime());
  await cancelarContratosMortos(admin, em(-5 * 24 * H + H));
  assert.equal(db.banco.contratos[0].status, "ativo", "05/12: o bloco caducado não conta");
  await cancelarContratosMortos(admin, em(H));
  assert.equal(db.banco.contratos[0].status, "cancelado");
});
