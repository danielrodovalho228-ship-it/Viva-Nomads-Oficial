/*
  E1289 (ESPEC-E1289-v3; ORDENS-DUET 1646, 1658, 1665, 1668 e 1669) — o contrato que ainda não foi assinado pelas duas
  partes é CANCELADO pela equipe, nunca encerrado. A função do banco encerrar_contrato (0381) devolve 'nao_assinado' sem
  mexer em nada; o cancelamento vive nos chamadores (a conclusão na Central e a jornada de teste), pela função nova do
  banco cancelar_contrato_pela_equipe e pela função única cancelarContratoPelaEquipe.
    A1  Central, contrato real não assinado: o pedido conclui com MOTIVO (D-A), o contrato fica cancelado por 'admin',
        um aviso a cada parte com AVISO-EQUIPE; sem ENC, sem contrato_encerrado, sem encerramento_sem_efeito; as
        programadas são canceladas; o registo de moderação diz cancelar_contrato_nao_assinado;
    A2  Central, não assinado com dinheiro (os três tipos): R-DINHEIRO à letra; nada muda;
    A3  Central, alguém assina entre as duas chamadas: o contrato encerra (uma só nova tentativa de encerrar);
    A4  jornada: os assinados encerram, os não assinados são cancelados sem aviso, os com dinheiro ficam retidos; as
        contagens batem nas duas portas e na linha do registo;
    A5  QA (três marcas, três portas) com um contrato não assinado: recusa com a frase; nada muda;
    A6  contrato de teste cancelado pela Central: sem aviso;
    X1  (ação) a Central cancela e uma jornada nova no mesmo anúncio cria-se sem erro: nada fica 'ativo' para a 0176;
    X3  (D-B "aparecem") o cancelado pela equipe com taxa pendente aparece na linha "taxa em aberto de contrato
        cancelado"; a leitura não escreve na cobrança;
    S1  fonte estática: ninguém escreve o estado "cancelado" nos contratos à mão em src/; o cancelamento só passa pela rpc.
  Corre as ações REAIS sobre o banco falso (harness e1275-harness, com os gémeos da 0381 no banco falso).
  Roda: node --test src/lib/estadia/e1289-cancelar-pela-equipe.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/estadia/e1275-harness/loader.mjs"));
const { MSG_QA_SEM_ENCERRAR } = (await import("../qa/observador-regras.ts")) as unknown as { MSG_QA_SEM_ENCERRAR: string };

// As frases do coordenador (ORDEM-DUET 1646), à letra.
const R_DINHEIRO = "Este contrato ainda não foi assinado e tem dinheiro registrado: não pode ser cancelado aqui. Ele aparece na Central para a equipe tratar.";
const AVISO = (imovel: string) => `O contrato de ${imovel} foi cancelado pela equipe da Viva antes de ser assinado pelas duas partes.`;
const MOTIVO = "cancelado pela equipe antes das assinaturas";
const ASSUNTO = "Contrato cancelado";
// PROPOSTA DE TEXTO (vai ao coordenador no PR): a frase da tela para os contratos de teste retidos.
const RETIDOS = (n: number) => (n === 1 ? "1 contrato de teste ficou ativo: tem dinheiro registrado." : `${n} contratos de teste ficaram ativos: têm dinheiro registrado.`); // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.

const EQUIPE = "22222222-2222-4222-8222-222222222222";
const LEITOR = "99999999-9999-4999-8999-999999999991";
const PORTA = "99999999-9999-4999-8999-999999999992";
const QA_ADMIN = "99999999-9999-4999-8999-999999999993";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const DONO_T = "33333333-3333-4333-8333-000000000001";
const MORADOR_T = "44444444-4444-4444-8444-000000000001";
const IMOVEL = "66666666-6666-4666-8666-666666666666";
const IMOVEL_T = "66666666-6666-4666-8666-000000000001";
const C = "77777777-7777-4777-8777-777777777777";
const P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const LEAD = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PROPOSTA = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const ASSINADO = "2026-11-01T12:00:00.000Z";
type Linha = Record<string, unknown>;
type Assin = "nenhuma" | "so_dono" | "so_morador" | "duas";
type Dinheiro = "pagamento" | "acerto" | "taxa_paga" | "taxa_pendente";

function contrato(id: string, o: { assin?: Assin; teste?: boolean; titulo?: string | null; lead?: string; tenant?: string } = {}): Linha {
  const assin = o.assin ?? "nenhuma";
  return {
    id,
    property_id: o.teste ? IMOVEL_T : IMOVEL,
    tenant_id: o.tenant ?? (o.teste ? MORADOR_T : MORADOR),
    lead_id: o.lead ?? LEAD,
    proposta_id: PROPOSTA,
    status: "ativo",
    cancelado_por: null,
    encerrado_em: null,
    assinado_proprietario_em: assin === "duas" || assin === "so_dono" ? ASSINADO : null,
    assinado_inquilino_em: assin === "duas" || assin === "so_morador" ? ASSINADO : null,
    properties: { owner_id: o.teste ? DONO_T : DONO, title: o.titulo === undefined ? (o.teste ? "[TESTE QA] Apartamento" : "Apartamento no Centro") : o.titulo },
    contrato_blocos: [{ inicio: "2026-12-10", fim: "2027-03-09" }],
  };
}
const dinheiro = (d: Dinheiro | undefined, contratoId = C, lead = LEAD): Linha => ({
  pagamentos_bloco: d === "pagamento" ? [{ id: "pg1", contrato_id: contratoId, tipo: "aluguel", valor: 1000, anulado_em: null }] : [],
  caucao_acertos: d === "acerto" ? [{ id: "ac1", contrato_id: contratoId }] : [],
  cobrancas_fechamento: d === "taxa_paga" || d === "taxa_pendente" ? [{ id: "tx1", tipo: "comissao", status: d === "taxa_paga" ? "pago" : "pendente", lead_id: lead, proposta_id: PROPOSTA }] : [],
});

function montar(o: { quem?: string; contratos?: Linha[]; dinheiro?: Dinheiro; pedido?: boolean; extra?: Record<string, Linha[]> } = {}) {
  const contratos = o.contratos ?? [contrato(C)];
  const perfil = (id: string, qa_admin: boolean, qa_leitor: boolean) => ({ id, is_teste: false, role: "admin", qa_admin, qa_leitor });
  const d = dinheiro(o.dinheiro, contratos[0].id as string) as Record<string, Linha[]>;
  const db = criarBanco({
    profiles: [
      perfil(EQUIPE, false, false),
      perfil(LEITOR, false, true),
      perfil(PORTA, false, false),
      perfil(QA_ADMIN, true, false),
      { id: DONO, is_teste: false, email: "dono@x.com", full_name: "Dono Real", role: null, qa_admin: false, qa_leitor: false },
      { id: MORADOR, is_teste: false, email: "morador@x.com", full_name: "Morador Real", role: null, qa_admin: false, qa_leitor: false },
      { id: DONO_T, is_teste: true, email: "dono@teste.invalid", full_name: "Dono QA", role: null, qa_admin: false, qa_leitor: false },
      { id: MORADOR_T, is_teste: true, email: "morador@teste.invalid", full_name: "Morador QA", role: null, qa_admin: false, qa_leitor: false },
    ],
    qa_entradas: [{ id: "e1", usuario_id: PORTA, criado_em: "2026-12-01T10:00:00.000Z" }],
    properties: [
      { id: IMOVEL, title: "Apartamento no Centro", owner_id: DONO },
      { id: IMOVEL_T, title: "[TESTE QA] Apartamento", owner_id: DONO_T },
    ],
    contratos,
    contrato_encerramento_pedidos:
      o.pedido === false
        ? []
        : [{ id: P, contrato_id: contratos[0].id, pedido_por: contratos[0].tenant_id, papel: "inquilino", motivo: "acordo_entre_partes", texto: null, status: "aberto", criado_em: "2026-11-20T10:00:00.000Z", atualizado_em: "2026-11-20T10:00:00.000Z", resolvido_motivo: null, resolvido_em: null }],
    contrato_eventos: [],
    conferencias: [],
    leads: [],
    documentos_inquilino: [],
    ...d,
    ...(o.extra ?? {}),
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1275Admin = db.admin;
  g.__e1275Sessao = o.quem ?? EQUIPE;
  g.__e1275Docs = [];
  g.__e1275Efeitos = [];
  g.__e1275Avisos = [];
  g.__e1275Log = [];
  return { db, g, b: db.banco as Record<string, Linha[]> };
}

type Res = { ok: boolean; erro?: string; error?: string; valor?: unknown };
const central = async () => ((await import("../data/estadia-actions.ts")) as unknown as { atualizarPedidoEncerramento: (id: string, s: "concluido" | "em_conducao") => Promise<Res> }).atualizarPedidoEncerramento;
type Jornada = {
  encerrarJornadasDeTeste: () => Promise<{ ok: boolean; encerrados?: number; cancelados?: number; retidos?: number; anuncios?: number; error?: string }>;
  novaJornadaDeTeste: (i: { tenantId: string; propertyId: string }) => Promise<{ ok: boolean; error?: string; contratosEncerrados?: number; contratosCancelados?: number; contratosRetidos?: number }>;
};
const jornada = async () => (await import("../data/jornada-teste-actions.ts")) as unknown as Jornada;
const ct = (b: Record<string, Linha[]>, id = C) => b.contratos.find((x) => x.id === id)!;
const ped = (b: Record<string, Linha[]>) => b.contrato_encerramento_pedidos.find((x) => x.id === P)!;
type Aviso = { event: string; userId: string; textoAviso: string; subject: string; refId: string };
const avisos = (g: Record<string, unknown>) => (g.__e1275Avisos as Aviso[]).map((a) => ({ event: a.event, userId: a.userId, textoAviso: a.textoAviso, subject: a.subject, refId: a.refId }));
const tipos = (b: Record<string, Linha[]>, id = C) => b.contrato_eventos.filter((e) => e.contrato_id === id).map((e) => String(e.tipo)).sort();
const copia = (b: Record<string, Linha[]>) => JSON.parse(JSON.stringify(b)) as Record<string, Linha[]>;

test("T0 — as frases à letra vivem no código (R-DINHEIRO, AVISO-EQUIPE, MOTIVO; a PROPOSTA dos retidos)", async () => {
  const E = (await import("./encerramento.ts")) as unknown as Record<string, unknown>;
  assert.equal(E.MSG_CANCELAR_COM_DINHEIRO, R_DINHEIRO);
  assert.equal(E.MOTIVO_CANCELADO_PELA_EQUIPE, MOTIVO);
  assert.equal(typeof E.textoCanceladoPelaEquipe === "function" && (E.textoCanceladoPelaEquipe as (i: string) => string)("Casa Azul"), AVISO("Casa Azul"));
  assert.equal(typeof E.textoRetidos === "function" && (E.textoRetidos as (n: number) => string)(2), RETIDOS(2));
});

for (const assin of ["nenhuma", "so_dono", "so_morador"] as const) {
  test(`A1 — Central, contrato real (${assin}): o pedido conclui com MOTIVO, o contrato cancela por 'admin', um aviso a cada parte`, async () => {
    const { b, g } = montar({ contratos: [contrato(C, { assin })] });
    assert.deepEqual(await (await central())(P, "concluido"), { ok: true, valor: undefined });
    assert.equal(ct(b).status, "cancelado");
    assert.equal(ct(b).cancelado_por, "admin");
    assert.equal(ct(b).encerrado_em, null, "não é encerramento");
    assert.equal(ped(b).status, "concluido", "D-A: concluído, nunca sem efeito");
    assert.equal(ped(b).resolvido_motivo, MOTIVO);
    assert.ok(ped(b).resolvido_em);
    assert.deepEqual(tipos(b), ["contrato_cancelado"], "sem contrato_encerrado nem encerramento_sem_efeito");
    const ev = b.contrato_eventos.find((e) => e.tipo === "contrato_cancelado")!;
    assert.equal(ev.autor_id, EQUIPE);
    assert.deepEqual(ev.dados, { motivo: MOTIVO, pedido: P });
    assert.deepEqual(g.__e1275Docs, [], "sem ENC");
    // Ajustada depois do produto (declarado): o motivo é "contrato_encerrado" — o check da 0230 não aceita "contrato_cancelado".
    assert.deepEqual(g.__e1275Efeitos, [["cancelarProgramadas", C, "contrato_encerrado"]]);
    assert.deepEqual(
      avisos(g).sort((x, y) => x.userId.localeCompare(y.userId)),
      [DONO, MORADOR].sort().map((userId) => ({ event: "contrato_cancelado", userId, textoAviso: AVISO("Apartamento no Centro"), subject: ASSUNTO, refId: C })),
      "exatamente um aviso a cada parte",
    );
    assert.deepEqual((g.__e1275Log as { acao: string; alvoId: string }[]).map((l) => [l.acao, l.alvoId]), [["cancelar_contrato_nao_assinado", C]]);
  });
}

test("A1 — o imóvel sem título: o aviso diz 'o imóvel'", async () => {
  const { g } = montar({ contratos: [contrato(C, { titulo: "" })] });
  assert.equal((await (await central())(P, "concluido")).ok, true);
  assert.deepEqual([...new Set(avisos(g).map((a) => a.textoAviso))], [AVISO("o imóvel")]);
});

for (const d of ["pagamento", "acerto", "taxa_paga"] as const) {
  test(`A2 — Central, não assinado com dinheiro (${d}): R-DINHEIRO à letra; nada muda`, async () => {
    const { b, g } = montar({ dinheiro: d });
    const antes = copia(b);
    assert.deepEqual(await (await central())(P, "concluido"), { ok: false, erro: R_DINHEIRO });
    assert.deepEqual(copia(b), antes, "o contrato, o pedido, os eventos e o dinheiro ficam iguais");
    assert.deepEqual(g.__e1275Avisos, []);
    assert.deepEqual(g.__e1275Docs, []);
    assert.deepEqual(g.__e1275Efeitos, []);
  });
}

test("A2 — o dinheiro que não conta (taxa pendente): cancela", async () => {
  const { b } = montar({ dinheiro: "taxa_pendente" });
  assert.equal((await (await central())(P, "concluido")).ok, true);
  assert.equal(ct(b).status, "cancelado");
});

test("A3 — Central, alguém assina entre as duas chamadas: o contrato encerra, com uma só nova tentativa", async () => {
  const { b, g, db } = montar();
  const chamadas: string[] = [];
  const original = db.admin.rpc;
  (db.admin as { rpc: typeof original }).rpc = async (nome?: string, args?: Record<string, unknown>) => {
    if (nome) chamadas.push(nome);
    // A segunda assinatura chega depois do 'nao_assinado' e antes do cancelamento (espera pela tranca do contrato).
    if (nome === "cancelar_contrato_pela_equipe") Object.assign(ct(b), { assinado_proprietario_em: ASSINADO, assinado_inquilino_em: ASSINADO });
    return original(nome, args);
  };
  assert.deepEqual(await (await central())(P, "concluido"), { ok: true, valor: undefined });
  assert.deepEqual(chamadas.filter((n) => n === "encerrar_contrato" || n === "cancelar_contrato_pela_equipe"), ["encerrar_contrato", "cancelar_contrato_pela_equipe", "encerrar_contrato"]);
  assert.equal(ct(b).status, "encerrado_em_acerto");
  assert.equal(ped(b).status, "concluido");
  assert.equal(ped(b).resolvido_motivo ?? null, null, "concluído pelo encerramento, sem o MOTIVO do cancelamento");
  assert.deepEqual(tipos(b), ["contrato_encerrado"]);
  assert.equal((g.__e1275Docs as unknown[]).length, 1, "o ENC do encerramento");
  assert.deepEqual(g.__e1275Avisos, []);
});

function jornadaDeTres(o: { comReal?: boolean } = {}) {
  const C1 = "77777777-7777-4777-8777-000000000011"; // assinado → encerra
  const C2 = "77777777-7777-4777-8777-000000000012"; // não assinado, sem dinheiro → cancelado sem aviso
  const C3 = "77777777-7777-4777-8777-000000000013"; // não assinado, com dinheiro → retido
  const CR = "77777777-7777-4777-8777-000000000014"; // inquilino real no anúncio de teste → nunca tocado
  const L3 = "cccccccc-cccc-4ccc-8ccc-000000000013";
  const contratos = [contrato(C1, { teste: true, assin: "duas", lead: "cccccccc-cccc-4ccc-8ccc-000000000011" }), contrato(C2, { teste: true, lead: "cccccccc-cccc-4ccc-8ccc-000000000012" }), contrato(C3, { teste: true, lead: L3 })];
  if (o.comReal !== false) contratos.push(contrato(CR, { teste: true, tenant: MORADOR, lead: "cccccccc-cccc-4ccc-8ccc-000000000014" }));
  const m = montar({ contratos, pedido: false, extra: { cobrancas_fechamento: [{ id: "tx3", tipo: "comissao", status: "pago", lead_id: L3, proposta_id: PROPOSTA }], pagamentos_bloco: [], caucao_acertos: [] } });
  return { ...m, C1, C2, C3, CR };
}

test("A4 — jornada (Encerrar jornadas de teste): assinados encerram, não assinados cancelados sem aviso, com dinheiro retidos", async () => {
  const { b, g, C1, C2, C3, CR } = jornadaDeTres();
  const r = await (await jornada()).encerrarJornadasDeTeste();
  assert.deepEqual(r, { ok: true, encerrados: 1, cancelados: 1, retidos: 1, anuncios: 1 });
  assert.equal(ct(b, C1).status, "encerrado_em_acerto");
  assert.equal(ct(b, C2).status, "cancelado");
  assert.equal(ct(b, C2).cancelado_por, "admin");
  assert.deepEqual(tipos(b, C2), ["contrato_cancelado"]);
  assert.equal(ct(b, C3).status, "ativo", "com dinheiro: fica ativo (retido)");
  assert.deepEqual(tipos(b, C3), []);
  assert.equal(ct(b, CR).status, "ativo", "o contrato de inquilino real nunca é tocado");
  assert.deepEqual(g.__e1275Avisos, [], "a jornada nunca avisa");
  assert.equal((g.__e1275Docs as unknown[]).length, 1, "um ENC, só do encerrado");
  const log = (g.__e1275Log as { acao: string; detalhe: string }[]).at(-1)!;
  assert.match(log.detalhe, /^1 contrato de teste encerrado, 1 cancelado e 1 retido em 1 anúncio \[TESTE\]$/); // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
});

test("A4 — jornada (Nova jornada de teste): as mesmas contagens e a mesma regra", async () => {
  const { b, g, C1, C2, C3 } = jornadaDeTres({ comReal: false });
  const r = await (await jornada()).novaJornadaDeTeste({ tenantId: MORADOR_T, propertyId: IMOVEL_T });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.contratosEncerrados, r.contratosCancelados, r.contratosRetidos], [1, 1, 1]);
  assert.equal(ct(b, C1).status, "encerrado_em_acerto");
  assert.equal(ct(b, C2).status, "cancelado");
  assert.equal(ct(b, C3).status, "ativo");
  assert.deepEqual(g.__e1275Avisos, []);
  const log = (g.__e1275Log as { detalhe: string }[]).at(-1)!;
  assert.match(log.detalhe, / · 1 contrato de teste anterior encerrado, 1 cancelado e 1 retido$/); // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
});

test("A4 — a tela da jornada mostra os cancelados e, com retidos, a frase PROPOSTA", () => {
  const tela = readFileSync("src/app/(dashboard)/admin/dados-de-teste/encerrar-jornadas.tsx", "utf8");
  assert.match(tela, /r\.cancelados/);
  assert.match(tela, /r\.retidos \? ` \$\{textoRetidos\(r\.retidos\)\}` : ""/);
  assert.match(tela, /import \{ textoRetidos \} from "@\/lib\/estadia\/encerramento"/);
});

const PORTAS_QA: [string, () => Promise<Res>][] = [
  ["Encerrar jornadas de teste", async () => (await jornada()).encerrarJornadasDeTeste() as Promise<Res>],
  ["Nova jornada de teste", async () => (await jornada()).novaJornadaDeTeste({ tenantId: MORADOR_T, propertyId: IMOVEL_T }) as Promise<Res>],
  ["Central: concluir o pedido", async () => (await central())(P, "concluido")],
];
for (const [rotulo, conta] of [
  ["só com qa_leitor", LEITOR],
  ["que entrou pela porta de QA", PORTA],
  ["qa_admin", QA_ADMIN],
] as const) {
  test(`A5 — a conta QA (${rotulo}) com um contrato não assinado: recusada nas três portas, nada muda`, async () => {
    for (const [nome, porta] of PORTAS_QA) {
      const { b, g } = montar({ quem: conta, contratos: [contrato(C, { teste: true })] });
      const antes = copia(b);
      const r = await porta();
      assert.equal(r.ok, false, nome);
      assert.equal(r.erro ?? r.error, MSG_QA_SEM_ENCERRAR, nome);
      assert.deepEqual(copia(b), antes, nome);
      assert.deepEqual(g.__e1275Avisos, [], nome);
    }
  });
}

test("A6 — contrato de teste cancelado pela Central: sem aviso", async () => {
  const { b, g } = montar({ contratos: [contrato(C, { teste: true })] });
  assert.deepEqual(await (await central())(P, "concluido"), { ok: true, valor: undefined });
  assert.equal(ct(b).status, "cancelado");
  assert.equal(ped(b).status, "concluido");
  assert.deepEqual(g.__e1275Avisos, []);
});

test("X1 — (ação) a Central cancela e uma jornada nova no mesmo anúncio cria-se sem erro", async () => {
  const { b } = montar({ contratos: [contrato(C, { teste: true })] });
  assert.equal((await (await central())(P, "concluido")).ok, true);
  assert.equal(ct(b).status, "cancelado");
  assert.deepEqual(b.contratos.filter((x) => x.property_id === IMOVEL_T && x.status === "ativo"), [], "nada fica 'ativo' para a regra da 0176");
  const r = await (await jornada()).novaJornadaDeTeste({ tenantId: MORADOR_T, propertyId: IMOVEL_T });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(b.leads.length, 1, "a candidatura da jornada nova");
});

// ── Acréscimo T (ESPEC-E1289-v4, secção 8; ORDEM-DUET-1674): a taxa do contrato cancelado sem as duas assinaturas ──
// PROPOSTA DE TEXTO (vai ao coordenador no PR): o título da linha e as frases do resultado da ação da Central.
const TITULO_TAXA_A_CANCELAR = "Taxa a cancelar de um contrato cancelado";
const TXT_TAXA = { cancelada: "Cobrança da taxa cancelada.", ja_cancelada: "A cobrança da taxa já estava cancelada.", paga: "A taxa já foi paga: a cobrança não foi alterada. O caso aparece na Central.", erro: "Não foi possível cancelar a cobrança da taxa. Tente de novo." };
type Servidor = {
  lerTaxasACancelar: (a: unknown) => Promise<{ id: string; imovel: string; status: string }[]>;
};
const servidor = async () => (await import("../contrato/contrato-morto-servidor.ts")) as unknown as Servidor;
const acaoTaxa = async () => ((await import("../data/estadia-actions.ts")) as unknown as { cancelarTaxaPelaCentral: (id: string) => Promise<Res> }).cancelarTaxaPelaCentral;
const taxa = (b: Record<string, Linha[]>) => b.cobrancas_fechamento.find((x) => x.id === "tx1")!;
const eventosTaxa = (b: Record<string, Linha[]>) => b.contrato_eventos.filter((e) => e.tipo === "taxa_cancelada");

for (const st of ["pendente", "vencido"] as const) {
  test(`A7 — a Central cancela o contrato real não assinado com a taxa ${st}: a taxa cancela-se numa escrita, com o evento de origem 'equipe'`, async () => {
    const { b } = montar({ dinheiro: "taxa_pendente" });
    taxa(b).status = st;
    assert.equal((await (await central())(P, "concluido")).ok, true);
    assert.equal(ct(b).status, "cancelado");
    assert.equal(taxa(b).status, "cancelado");
    assert.equal(taxa(b).cancelada_de, st);
    assert.ok(taxa(b).cancelada_em);
    const ev = eventosTaxa(b);
    assert.equal(ev.length, 1);
    assert.equal(ev[0].contrato_id, C);
    assert.equal(ev[0].autor_id, EQUIPE);
    assert.deepEqual(ev[0].dados, { cobranca: "tx1", de: st, origem: "equipe" });
  });
}

test("A7 — a jornada de teste cancela o não assinado e a taxa dele, sem aviso", async () => {
  const { b, g } = montar({ contratos: [contrato(C, { teste: true })], dinheiro: "taxa_pendente", pedido: false });
  const r = await (await jornada()).encerrarJornadasDeTeste();
  assert.equal(r.cancelados, 1);
  assert.equal(taxa(b).status, "cancelado");
  assert.deepEqual(eventosTaxa(b).map((e) => (e.dados as { origem: string }).origem), ["equipe"]);
  assert.deepEqual(g.__e1275Avisos, []);
});

test("A9 — a taxa paga nunca é tocada: o contrato nem é cancelado (a regra do dinheiro) e a cobrança fica igual", async () => {
  const { b } = montar({ dinheiro: "taxa_paga" });
  const antes = copia(b).cobrancas_fechamento;
  await (await central())(P, "concluido");
  assert.deepEqual(copia(b).cobrancas_fechamento, antes);
  assert.deepEqual(eventosTaxa(b), []);
});

test("A7 — a falha ao cancelar a taxa não desfaz o cancelamento do contrato (a linha 'taxas a cancelar' apanha-o)", async () => {
  const { b, db } = montar({ dinheiro: "taxa_pendente" });
  db.falhas.add("rpc:cancelar_taxa_de_cancelado");
  assert.equal((await (await central())(P, "concluido")).ok, true);
  assert.equal(ct(b).status, "cancelado");
  assert.equal(taxa(b).status, "pendente");
});

test("X3 — 'taxas a cancelar': a linha mostra o cancelado com a taxa por cancelar; a leitura não escreve; a ação da Central é a escrita deliberada; depois a linha fica vazia; outra vez não escreve", async () => {
  const { b, db, g } = montar({ dinheiro: "taxa_pendente" });
  db.falhas.add("rpc:cancelar_taxa_de_cancelado");
  assert.equal((await (await central())(P, "concluido")).ok, true);
  db.falhas.delete("rpc:cancelar_taxa_de_cancelado");
  // 1–2: a linha e a leitura sem escrita.
  const antes = copia(b);
  const { lerTaxasACancelar } = await servidor();
  assert.deepEqual((await lerTaxasACancelar(db.admin)).map((l) => [l.id, l.imovel, l.status]), [[C, "Apartamento no Centro", "pendente"]]);
  assert.deepEqual(copia(b), antes, "a leitura não escreve nada");
  const { linhaTaxaACancelar } = (await import("../contrato/contrato-morto.ts")) as unknown as { linhaTaxaACancelar: (c: { id: string; imovel: string; status: string; desde: string; teste: boolean }) => { titulo: string; acao: { href: string } } };
  const linha = linhaTaxaACancelar({ id: C, imovel: "Apartamento no Centro", status: "pendente", desde: "2026-12-01T00:00:00Z", teste: false });
  assert.equal(linha.titulo, TITULO_TAXA_A_CANCELAR);
  assert.equal(linha.acao.href, `/admin/contratos/${C}`);
  // 3: a ação a partir da linha.
  assert.deepEqual(await (await acaoTaxa())(C), { ok: true, valor: TXT_TAXA.cancelada });
  assert.equal(taxa(b).status, "cancelado");
  assert.deepEqual(eventosTaxa(b).map((e) => [e.autor_id, (e.dados as { origem: string }).origem]), [[EQUIPE, "central"]]);
  assert.deepEqual((g.__e1275Log as { acao: string; alvoId: string }[]).map((l) => l.acao).filter((a) => a.includes("taxa")), ["cancelar_taxa_contrato_cancelado"]);
  // 4: a linha sai.
  assert.deepEqual(await lerTaxasACancelar(db.admin), []);
  // 5: outra vez não escreve.
  const depois = copia(b);
  assert.deepEqual(await (await acaoTaxa())(C), { ok: true, valor: TXT_TAXA.ja_cancelada });
  assert.deepEqual(copia(b).cobrancas_fechamento, depois.cobrancas_fechamento);
  assert.equal(eventosTaxa(b).length, 1);
});

test("X3 — a ação da Central sobre a taxa paga: não toca, e diz porquê; sobre um contrato ativo: não escreve", async () => {
  const { b } = montar({ dinheiro: "taxa_paga" });
  ct(b).status = "cancelado";
  const antes = copia(b).cobrancas_fechamento;
  assert.deepEqual(await (await acaoTaxa())(C), { ok: true, valor: TXT_TAXA.paga });
  assert.deepEqual(copia(b).cobrancas_fechamento, antes);
  const m = montar({ dinheiro: "taxa_pendente" });
  assert.deepEqual(await (await acaoTaxa())(C), { ok: false, erro: TXT_TAXA.erro });
  assert.equal(taxa(m.b).status, "pendente");
  assert.deepEqual(eventosTaxa(m.b), []);
});

test("X3 — o painel da página do contrato diz a regra com a frase do coordenador (ORDEM-DUET-1684), e só ela", () => {
  const painel = readFileSync("src/app/(dashboard)/admin/contratos/[id]/cancelar-taxa.tsx", "utf8");
  assert.ok(painel.includes("Pela regra da Viva, essa taxa não é cobrada."));
  assert.ok(!painel.includes("A taxa deste contrato não se cobra."));
  const acoes = readFileSync("src/lib/data/estadia-actions.ts", "utf8");
  assert.ok(acoes.includes('"A taxa já foi paga: a cobrança não foi alterada. O caso aparece na Central."'));
  assert.ok(!acoes.includes("a cobrança não foi tocada"));
});

test("X3 — a ação da Central recusa o id inválido e a conta observadora da QA", async () => {
  montar({ dinheiro: "taxa_pendente" });
  assert.equal((await (await acaoTaxa())("nao-e-uuid")).ok, false);
  const { b } = montar({ dinheiro: "taxa_pendente", quem: LEITOR });
  ct(b).status = "cancelado";
  assert.equal((await (await acaoTaxa())(C)).ok, false);
  assert.equal(taxa(b).status, "pendente");
});

test("X3 — a linha não mostra o cancelado com as duas assinaturas (fora da decisão do Daniel)", async () => {
  const { b, db } = montar({ contratos: [contrato(C, { assin: "duas" })], dinheiro: "taxa_pendente" });
  ct(b).status = "cancelado";
  b.contrato_eventos.push({ id: "e1", contrato_id: C, tipo: "contrato_cancelado", autor_id: null, dados: {}, criado_em: "2026-12-01T00:00:00Z" });
  assert.deepEqual(await (await servidor()).lerTaxasACancelar(db.admin), []);
});

test("W1 — o aviso de vencimento do Asaas não ressuscita uma taxa cancelada; o de pagamento entra sempre", async () => {
  const { atualizarCobrancaDoAviso } = (await import("../payments/cobranca-do-aviso.ts")) as unknown as { atualizarCobrancaDoAviso: (a: unknown, id: string, d: { status: "pago" | "vencido"; pago_em?: string | null }) => Promise<boolean> };
  const db = criarBanco({ cobrancas_fechamento: [{ id: "tx1", tipo: "comissao", status: "cancelado", externo_id: "pay_1", lead_id: LEAD, proposta_id: PROPOSTA }, { id: "tx2", tipo: "comissao", status: "pendente", externo_id: "pay_2", lead_id: "outro", proposta_id: PROPOSTA }] });
  const b = db.banco as Record<string, Linha[]>;
  assert.equal(await atualizarCobrancaDoAviso(db.admin, "pay_1", { status: "vencido" }), false);
  assert.equal(b.cobrancas_fechamento[0].status, "cancelado");
  assert.equal(await atualizarCobrancaDoAviso(db.admin, "pay_2", { status: "vencido" }), true);
  assert.equal(b.cobrancas_fechamento[1].status, "vencido");
  assert.equal(await atualizarCobrancaDoAviso(db.admin, "pay_1", { status: "pago", pago_em: "2026-12-03T12:00:00Z" }), true);
  assert.equal(b.cobrancas_fechamento[0].status, "pago");
  const rota = readFileSync("src/app/api/webhooks/asaas/route.ts", "utf8");
  assert.match(rota, /atualizarCobranca:\s*\(id, dados\) => atualizarCobrancaDoAviso\(admin, id, dados\)/);
});

function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx|mjs)$/.test(n) && !/\.test\.|harness/.test(p) ? [p] : [];
  });
}

test("S1 — ninguém escreve o estado 'cancelado' nos contratos à mão; o cancelamento só passa pela rpc", () => {
  const fora = ficheiros("src").filter((f) => /\.from\("contratos"\)\s*\.update\(\{[^}]*status:\s*["']cancelado["']/.test(readFileSync(f, "utf8")));
  assert.deepEqual(fora, []);
  const unica = readFileSync("src/lib/estadia/encerramento-servidor.ts", "utf8");
  assert.match(unica, /export async function cancelarContratoPelaEquipe\(/);
  assert.match(unica, /\.rpc\("cancelar_contrato_pela_equipe", \{ p_contrato: e\.contratoId, p_pedido: e\.pedido\?\.id \?\? null, p_autor: e\.adminId \}\)/);
  const leitura = readFileSync("src/lib/contrato/contrato-morto-servidor.ts", "utf8");
  assert.match(leitura, /cancelado pela rotina ou pela equipe/, "D-B: o comentário da linha 2 diz as duas origens");
});

test("S2 — ninguém escreve o estado 'cancelado' numa cobrança à mão; a taxa só se cancela pela rpc, a partir das três portas", () => {
  const fora = ficheiros("src").filter((f) => /\.from\("cobrancas_fechamento"\)[\s\S]{0,80}\.update\(\{[^}]*status:\s*["']cancelado["']/.test(readFileSync(f, "utf8")));
  assert.deepEqual(fora, []);
  const srv = readFileSync("src/lib/contrato/contrato-morto-servidor.ts", "utf8");
  assert.match(srv, /export async function cancelarTaxaDeCancelado\(/);
  assert.match(srv, /\.rpc\("cancelar_taxa_de_cancelado", \{ p_contrato: e\.contratoId, p_autor: e\.autorId, p_origem: e\.origem \}\)/);
  assert.doesNotMatch(srv, /A rotina nunca mexe na cobrança da taxa/);
  assert.match(readFileSync("src/lib/estadia/encerramento-servidor.ts", "utf8"), /cancelarTaxaDeCancelado\(admin, \{ contratoId: e\.contratoId, autorId: e\.adminId, origem: "equipe" \}\)/);
  assert.match(srv, /cancelarTaxaDeCancelado\(admin, \{ contratoId: c\.id, autorId: null, origem: "rotina" \}\)/);
  assert.match(readFileSync("src/lib/data/estadia-actions.ts", "utf8"), /cancelarTaxaDeCancelado\(admin, \{ contratoId, autorId: user\.id, origem: "central" \}\)/);
});
