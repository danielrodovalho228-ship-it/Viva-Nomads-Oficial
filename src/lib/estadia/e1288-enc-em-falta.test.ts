/*
  E1288 (ESPEC-E1288-v2; ORDENS-DUET 1650, 1665 e 1690) — nunca um encerramento sem ENC.
  A função de registo do encerramento passa a ter dois passos tentados em separado na fonte única: emitir o ENC e fechar
  a conferência de saída. A conferência fecha mesmo que o ENC falhe, e a leitura das partes confere o erro e lança (um ENC
  nunca nasce com uma parte vazia). A Central ganha a linha calculada "Contrato encerrado sem ENC", e o botão "Emitir o
  ENC" corre os dois passos em separado, de forma idempotente (lê antes de emitir).
    E1  o ENC falha ao encerrar: o contrato fica encerrado, a conferência de saída fecha e a linha diz "ENC não emitido";
    E2  a leitura das partes falha: nenhum ENC com as partes vazias, e a linha aparece;
    E3  "Emitir o ENC" emite com a referência certa (o pedido; o contrato na jornada); a linha some; outro clique não emite;
    E4  a conferência ficou aberta e o ENC já existe: o botão só fecha a conferência;
    E5  a conta de QA, pelas três marcas: recusa e nada muda;
    E6  o contrato que não está encerrado_em_acerto nunca aparece e o botão recusa;
    E7  o ENC anulado não conta como válido;
    E8  uma leitura que falha tira só esta fila do ar, nunca a Central;
    S1  fonte estática: dois passos separados e a leitura das partes confere o erro;
    Y1  um ENC válido com a referência errada não conta;
    Y2  os passos são independentes nos dois sentidos (no encerramento e no botão);
    Y3  o ENC do botão leva "Pedido por" e "Motivo" do pedido concluído; nunca o texto da jornada num contrato real;
    Y4  o botão não repete o encerramento (eventos, programadas, avisos);
    Y5  com o morador nulo, também lança.
  Corre as ações REAIS sobre o banco falso (harness e1288-harness).
  Roda: node --test src/lib/estadia/e1288-enc-em-falta.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/estadia/e1288-harness/loader.mjs"));
const { MSG_QA_SEM_ENCERRAR } = (await import("../qa/observador-regras.ts")) as unknown as { MSG_QA_SEM_ENCERRAR: string };

// Os textos decididos (ORDEM-DUET 1690), à letra.
const ROTULO = "Contrato encerrado sem ENC";
const SEM_ENC = "ENC não emitido";
// ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): a linha da Central diz vistoria de saída aberta.
const SAIDA_ABERTA = "vistoria de saída aberta";
const MSG_FALHA = "Não foi possível atualizar o pedido agora. Tente de novo em instantes.";
// D1 (ORDEM-DUET 1691): as duas recusas permanentes do botão (real sem pedido concluído; mais de um) dizem o mesmo.
const MSG_SEM_PEDIDO_UNICO = "O ENC deste contrato não pode ser emitido por aqui: falta um pedido de encerramento concluído, ou há mais de um. Trate este caso à mão.";
const JORNADA = "Encerrado pela equipe (jornada de teste)";

const EQUIPE = "22222222-2222-4222-8222-222222222222";
const LEITOR = "99999999-9999-4999-8999-999999999991";
const PORTA = "99999999-9999-4999-8999-999999999992";
const QA_ADMIN = "99999999-9999-4999-8999-999999999993";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const DONO_T = "33333333-3333-4333-8333-000000000001";
const MORADOR_T = "44444444-4444-4444-8444-000000000001";
const IMOVEL = "66666666-6666-4666-8666-666666666666";
const C = "77777777-7777-4777-8777-777777777777";
const C2 = "77777777-7777-4777-8777-000000000002";
const CT = "77777777-7777-4777-8777-000000000003";
const P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const P_OUTRO = "bbbbbbbb-bbbb-4bbb-8bbb-000000000002";
const P_VELHO = "bbbbbbbb-bbbb-4bbb-8bbb-000000000003";
const CONF = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONF_T = "aaaaaaaa-aaaa-4aaa-8aaa-000000000003";
const ASSINADO = "2026-11-01T12:00:00.000Z";
const ENCERRADO = "2026-12-01T12:00:00.000Z";
type Linha = Record<string, unknown>;

function contrato(id: string, o: { status?: string; dono?: string | null; tenant?: string | null; titulo?: string } = {}): Linha {
  const status = o.status ?? "ativo";
  return {
    id,
    property_id: IMOVEL,
    tenant_id: o.tenant === undefined ? MORADOR : o.tenant,
    status,
    encerrado_em: status === "encerrado_em_acerto" ? ENCERRADO : null,
    assinado_proprietario_em: ASSINADO,
    assinado_inquilino_em: ASSINADO,
    properties: { owner_id: o.dono === undefined ? DONO : o.dono, title: o.titulo ?? "Apartamento no Centro" },
    contrato_blocos: [{ inicio: "2026-11-10", fim: "2027-02-09" }],
  };
}
const pedido = (id: string, contratoId: string, status: string): Linha => ({
  id,
  contrato_id: contratoId,
  status,
  papel: "proprietario",
  motivo: "venda_imovel",
  texto: "vou vender o apartamento",
  criado_em: "2026-11-20T10:00:00.000Z",
});
const enc = (ref_tabela: string, ref_id: string, status = "valido"): Linha => ({ id: globalThis.crypto.randomUUID(), prefixo: "ENC", tipo: "encerramento", numero: "ENC-2026-000900", versao: 1, ref_tabela, ref_id, status });

function montar(quem: string, b: { contratos: Linha[]; pedidos?: Linha[]; docs?: Linha[]; conferencias?: Linha[] }) {
  const db = criarBanco({
    profiles: [
      { id: DONO, is_teste: false, email: "dono@x.com", full_name: "Dono Real", role: null },
      { id: MORADOR, is_teste: false, email: "morador@x.com", full_name: "Morador Real", role: null },
      { id: DONO_T, is_teste: true, email: "dono@teste.invalid", full_name: "Dono QA", role: null },
      { id: MORADOR_T, is_teste: true, email: "morador@teste.invalid", full_name: "Morador QA", role: null },
      { id: EQUIPE, is_teste: false, role: "admin", qa_admin: false, qa_leitor: false },
      { id: LEITOR, is_teste: false, role: "admin", qa_admin: false, qa_leitor: true },
      { id: PORTA, is_teste: false, role: "admin", qa_admin: false, qa_leitor: false },
      { id: QA_ADMIN, is_teste: false, role: "admin", qa_admin: true, qa_leitor: false },
    ],
    contratos: b.contratos,
    contrato_eventos: [],
    contrato_encerramento_pedidos: b.pedidos ?? [],
    documentos_registro: b.docs ?? [],
    conferencias: b.conferencias ?? [],
    qa_entradas: [{ id: "q1", usuario_id: PORTA }],
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1275Admin = db.admin;
  g.__e1275Sessao = quem;
  g.__e1275Docs = [];
  g.__e1275Efeitos = [];
  g.__e1275Avisos = [];
  g.__e1275Log = [];
  g.__e1288FalhaFecho = false;
  return { db, g, bd: db.banco as Record<string, Linha[]> };
}

type Pedido = { id: string; contrato_id: string; papel: string; motivo: string; texto: string | null; criado_em: string };
type Servidor = {
  encerrarContrato: (admin: unknown, e: { contratoId: string; adminId: string; pedido?: Pedido | null }) => Promise<string>;
  emitirEncDoEncerramento: (admin: unknown, contratoId: string, pedido: Pedido | null, adminId: string) => Promise<string>;
  lerEncerradosSemEnc: (admin: unknown) => Promise<{ id: string; imovel: string; desde: string; donoId: string | null; semEnc: boolean; saidaAberta: boolean }[]>;
};
type Puro = { linhaEncerradoSemEnc: (c: { id: string; imovel: string; desde: string; semEnc: boolean; saidaAberta: boolean; teste: boolean }) => { filtro: string; titulo: string; detalhe: string | null; teste: boolean; ref?: Record<string, string> } };
type Acoes = { emitirEncPendente: (contratoId: string) => Promise<{ ok: boolean; erro?: string }> };
type Central = { linhasDaCentral: (admin: unknown, agora?: Date) => Promise<{ filtro: string; id: string; detalhe: string | null }[]> };
const servidor = async () => (await import("./encerramento-servidor.ts")) as unknown as Servidor;
const puro = async () => (await import("./encerramento.ts")) as unknown as Puro;
const acoes = async () => (await import("../data/estadia-actions.ts")) as unknown as Acoes;
const central = async () => (await import("../data/central-pendencias.ts")) as unknown as Central;
const comoPedido = (p: Linha): Pedido => p as unknown as Pedido;

/** A linha da Central para este contrato (pela leitura nova e a linha pura), ou null. */
async function linhaDe(db: ReturnType<typeof criarBanco>, id: string) {
  const lidos = await (await servidor()).lerEncerradosSemEnc(db.admin);
  const c = lidos.find((x) => x.id === id);
  return c ? (await puro()).linhaEncerradoSemEnc({ ...c, teste: false }) : null;
}
const docsDe = (g: Record<string, unknown>) => g.__e1275Docs as { ref: { tabela: string; id: string }; partes: (string | null | undefined)[]; conteudo: string }[];
const encValidos = (bd: Record<string, Linha[]>) => bd.documentos_registro.filter((d) => d.prefixo === "ENC" && d.status === "valido");
const saidaFechada = (bd: Record<string, Linha[]>, id = CONF) => bd.conferencias.find((x) => x.id === id)!.fechada_em != null;

// ———————————————————————————— a fonte única: dois passos ————————————————————————————

test("E1 — o ENC falha ao encerrar: o contrato fica encerrado, a conferência fecha e a linha diz 'ENC não emitido'", async () => {
  const p = pedido(P, C, "aberto");
  const { db, g, bd } = montar(EQUIPE, { contratos: [contrato(C)], pedidos: [p], conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }] });
  db.falhas.add("documentos_registro:insert");
  const r = await (await servidor()).encerrarContrato(db.admin, { contratoId: C, adminId: EQUIPE, pedido: comoPedido(p) });
  assert.equal(r, "encerrado");
  assert.equal(bd.contratos[0].status, "encerrado_em_acerto");
  assert.equal(docsDe(g).length, 0, "o ENC falhou");
  assert.ok(saidaFechada(bd), "a conferência de saída fecha mesmo que o ENC falhe");
  db.falhas.delete("documentos_registro:insert");
  const l = await linhaDe(db, C);
  assert.ok(l, "a linha aparece");
  assert.equal(l!.filtro, "contrato_encerrado_sem_enc");
  assert.equal(l!.titulo, ROTULO);
  assert.ok(l!.detalhe!.includes(SEM_ENC), l!.detalhe!);
  assert.ok(!l!.detalhe!.includes(SAIDA_ABERTA), "a conferência fechou");
});

test("E2 — a leitura das partes falha: nenhum ENC com as partes vazias, a conferência fecha e a linha aparece", async () => {
  const p = pedido(P, C, "aberto");
  const { db, g, bd } = montar(EQUIPE, { contratos: [contrato(C)], pedidos: [p], conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }] });
  db.falhas.add("contratos:select");
  await (await servidor()).encerrarContrato(db.admin, { contratoId: C, adminId: EQUIPE, pedido: comoPedido(p) });
  db.falhas.delete("contratos:select");
  assert.equal(bd.contratos[0].status, "encerrado_em_acerto");
  assert.equal(docsDe(g).length, 0, "sem as partes, nenhum ENC");
  assert.equal(bd.documentos_registro.length, 0);
  assert.ok(saidaFechada(bd));
  const l = await linhaDe(db, C);
  assert.ok(l && l.detalhe!.includes(SEM_ENC));
});

for (const [nome, o] of [
  ["Y5 — o morador nulo", { tenant: null }],
  ["Y5 — o dono nulo", { dono: null }],
] as const) {
  test(`${nome}: emitirEncDoEncerramento lança, nenhum ENC nasce com uma parte vazia, e a linha aparece`, async () => {
    const p = pedido(P, C, "concluido");
    const { db, g, bd } = montar(EQUIPE, { contratos: [contrato(C, { status: "encerrado_em_acerto", ...o })], pedidos: [p] });
    await assert.rejects((await servidor()).emitirEncDoEncerramento(db.admin, C, comoPedido(p), EQUIPE));
    assert.equal(docsDe(g).length, 0);
    assert.equal(bd.documentos_registro.length, 0);
    const l = await linhaDe(db, C);
    assert.ok(l && l.detalhe!.includes(SEM_ENC));
  });
}

test("Y2 (encerramento) — o fecho falha: o ENC fica emitido, não é anulado nem repetido, e a linha diz 'conferência de saída aberta'", async () => {
  const p = pedido(P, C, "aberto");
  const { db, g, bd } = montar(EQUIPE, { contratos: [contrato(C)], pedidos: [p], conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }] });
  g.__e1288FalhaFecho = true;
  await (await servidor()).encerrarContrato(db.admin, { contratoId: C, adminId: EQUIPE, pedido: comoPedido(p) });
  assert.equal(docsDe(g).length, 1, "o ENC saiu");
  assert.deepEqual(docsDe(g)[0].ref, { tabela: "contrato_encerramento_pedidos", id: P });
  assert.equal(encValidos(bd).length, 1, "e continua válido");
  assert.ok(!saidaFechada(bd));
  const l = await linhaDe(db, C);
  assert.ok(l, "a linha aparece");
  assert.ok(l!.detalhe!.includes(SAIDA_ABERTA), l!.detalhe!);
  assert.ok(!l!.detalhe!.includes(SEM_ENC), "o ENC existe");
});

test("S1 — fonte estática: registrarEncerramento tem dois passos em try separados e a leitura das partes confere o erro", () => {
  const src = readFileSync("src/lib/estadia/encerramento-servidor.ts", "utf8");
  const ini = src.indexOf("async function registrarEncerramento");
  assert.ok(ini > 0);
  const corpo = src.slice(ini, src.indexOf("\n}\n", ini));
  assert.equal((corpo.match(/\btry\s*\{/g) ?? []).length, 2, "dois try: um por passo");
  assert.ok(/emitirEncDoEncerramento\(/.test(corpo) && /fecharSaidaDoEncerramento\(/.test(corpo), corpo);
  assert.ok(corpo.indexOf("emitirEncDoEncerramento(") < corpo.indexOf("} catch"), "o ENC no primeiro try");
  assert.ok(corpo.lastIndexOf("fecharSaidaDoEncerramento(") > corpo.indexOf("} catch"), "o fecho depois do primeiro catch");
  const emitir = src.slice(src.indexOf("export async function emitirEncDoEncerramento"));
  const leitura = emitir.slice(0, emitir.indexOf("registrarDocumento("));
  assert.match(leitura, /if \(error\) throw /, "a leitura das partes confere o erro e lança (não só pela parte nula)");
});

// ———————————————————————————— a linha calculada ————————————————————————————

test("E6 — o contrato que não está encerrado_em_acerto nunca aparece, e o botão recusa sem escrever", async () => {
  // O cancelado pela equipe (E1289) tem o pedido concluído (D-A): mesmo assim, nunca recebe um ENC.
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "cancelado" }), contrato(C2, { status: "ativo" })],
    pedidos: [pedido(P, C, "concluido")],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  assert.deepEqual(await (await servidor()).lerEncerradosSemEnc(db.admin), []);
  for (const id of [C, C2]) {
    const r = await (await acoes()).emitirEncPendente(id);
    assert.deepEqual(r, { ok: false, erro: MSG_FALHA });
  }
  assert.equal(docsDe(g).length, 0);
  assert.ok(!saidaFechada(bd));
  assert.deepEqual(g.__e1275Log, []);
});

test("E7 — o ENC anulado não conta: a linha aparece e o botão emite um novo, válido", async () => {
  const p = pedido(P, C, "concluido");
  const { db, g, bd } = montar(EQUIPE, { contratos: [contrato(C, { status: "encerrado_em_acerto" })], pedidos: [p], docs: [enc("contrato_encerramento_pedidos", P, "anulado")] });
  const l = await linhaDe(db, C);
  assert.ok(l && l.detalhe!.includes(SEM_ENC));
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: true });
  assert.equal(docsDe(g).length, 1);
  assert.equal(encValidos(bd).length, 1);
  assert.equal(await linhaDe(db, C), null);
});

for (const [nome, docs] of [
  ["o ENC aponta para o contrato quando há um pedido concluído", [enc("contratos", C)]],
  ["o ENC aponta para o pedido de outro contrato", [enc("contrato_encerramento_pedidos", P_OUTRO)]],
  ["o ENC aponta para um pedido que não é o concluído", [enc("contrato_encerramento_pedidos", P_VELHO)]],
] as const) {
  test(`Y1 — ${nome}: não conta, a linha aparece e o botão emite com a referência certa`, async () => {
    const pedidos = [pedido(P, C, "concluido"), pedido(P_OUTRO, C2, "concluido"), pedido(P_VELHO, C, "sem_efeito")];
    const { db, g } = montar(EQUIPE, { contratos: [contrato(C, { status: "encerrado_em_acerto" }), contrato(C2, { status: "encerrado_em_acerto" })], pedidos, docs: [...docs] });
    const l = await linhaDe(db, C);
    assert.ok(l && l.detalhe!.includes(SEM_ENC), "a linha aparece");
    assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: true });
    assert.equal(docsDe(g).length, 1);
    assert.deepEqual(docsDe(g)[0].ref, { tabela: "contrato_encerramento_pedidos", id: P });
    assert.equal(await linhaDe(db, C), null, "a linha some");
  });
}

test("E8 — a leitura falha: lerEncerradosSemEnc lança, e a Central fica de pé sem esta fila", async () => {
  const { db } = montar(EQUIPE, { contratos: [contrato(C, { status: "encerrado_em_acerto" })], pedidos: [pedido(P, C, "concluido")] });
  const antes = await (await central()).linhasDaCentral(db.admin);
  assert.ok(antes.some((l) => l.filtro === "contrato_encerrado_sem_enc" && l.id.includes(C)), "sem falha, a linha está na Central");
  db.falhas.add("documentos_registro:select");
  await assert.rejects((await servidor()).lerEncerradosSemEnc(db.admin), "uma leitura que falha lança, nunca vira 'nada pendente'");
  const depois = await (await central()).linhasDaCentral(db.admin);
  assert.ok(Array.isArray(depois), "a Central não cai");
  assert.ok(!depois.some((l) => l.filtro === "contrato_encerrado_sem_enc"), "só esta fila sai do ar");
});

// ———————————————————————————— o botão "Emitir o ENC" ————————————————————————————

test("E3 + Y3 + Y4 — o botão emite com a referência do pedido, o texto do pedido, sem repetir o encerramento; outro clique não emite", async () => {
  const p = pedido(P, C, "concluido");
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "encerrado_em_acerto" })],
    pedidos: [p],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  const eventosAntes = bd.contrato_eventos.length;
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: true });
  const d = docsDe(g);
  assert.equal(d.length, 1);
  assert.deepEqual(d[0].ref, { tabela: "contrato_encerramento_pedidos", id: P });
  assert.deepEqual(d[0].partes, [DONO, MORADOR]);
  const linhas = d[0].conteudo.split("\n");
  assert.ok(linhas.some((x) => x.startsWith("Pedido por: proprietário em 2026-11-20T10:00:00.000Z")), d[0].conteudo);
  assert.ok(linhas.some((x) => x.startsWith("Motivo: ") && x.includes("vou vender o apartamento")), d[0].conteudo);
  assert.ok(!linhas.includes(JORNADA), "num contrato real, nunca a linha da jornada");
  assert.ok(saidaFechada(bd));
  // Y4: o botão não repete o encerramento.
  assert.equal(bd.contrato_eventos.length, eventosAntes, "nenhum contrato_encerrado novo");
  assert.deepEqual((g.__e1275Efeitos as unknown[][]).filter((e) => e[0] !== "fecharConferencia"), [], "nem a automação nem as programadas");
  assert.deepEqual(g.__e1275Avisos, [], "nenhum aviso às partes");
  assert.deepEqual((g.__e1275Log as { acao: string; alvoId: string }[]).map((x) => [x.acao, x.alvoId]), [["emitir_enc_pendente", C]]);
  assert.equal(await linhaDe(db, C), null, "a linha some");
  // Outro clique: não emite um segundo ENC.
  await (await acoes()).emitirEncPendente(C);
  assert.equal(docsDe(g).length, 1);
  assert.equal(encValidos(bd).length, 1);
});

test("E3 (jornada) — sem pedido, no contrato de teste, o ENC liga-se ao contrato e leva o texto da jornada", async () => {
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(CT, { status: "encerrado_em_acerto", dono: DONO_T, tenant: MORADOR_T, titulo: "[TESTE QA] Apartamento" })],
    conferencias: [{ id: CONF_T, contrato_id: CT, tipo: "saida", fechada_em: null }],
  });
  assert.ok(await linhaDe(db, CT), "a linha aparece");
  assert.deepEqual(await (await acoes()).emitirEncPendente(CT), { ok: true });
  assert.equal(docsDe(g).length, 1);
  assert.deepEqual(docsDe(g)[0].ref, { tabela: "contratos", id: CT });
  assert.ok(docsDe(g)[0].conteudo.split("\n").includes(JORNADA));
  assert.ok(saidaFechada(bd, CONF_T));
  assert.equal(await linhaDe(db, CT), null, "a linha some");
});

test("Y3 — um contrato real sem pedido concluído não recebe o texto da jornada: o botão recusa sem emitir", async () => {
  const { db, g } = montar(EQUIPE, { contratos: [contrato(C, { status: "encerrado_em_acerto" })] });
  assert.ok(await linhaDe(db, C), "a linha aparece");
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: MSG_SEM_PEDIDO_UNICO });
  assert.equal(docsDe(g).length, 0);
});

// ORDEM-DUET 1692: um só critério de contrato de teste — o contratoDeTeste do E1289, partilhado. O dono de teste não basta.
test("T1 — o dono é de teste, o morador é real: o botão recusa com a frase das recusas permanentes e não emite", async () => {
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "encerrado_em_acerto", dono: DONO_T, tenant: MORADOR, titulo: "[TESTE QA] Apartamento" })],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  assert.ok(await linhaDe(db, C), "a linha aparece");
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: MSG_SEM_PEDIDO_UNICO });
  assert.equal(docsDe(g).length, 0);
  assert.equal(bd.documentos_registro.length, 0);
  assert.ok(!saidaFechada(bd));
  assert.deepEqual(g.__e1275Log, []);
});

// Fecho da Pista 3 (ORDEM-DUET 1692): o critério partilhado lê os DOIS lados. Com o morador de teste mas o anúncio real, o
// contrato não é de teste — a função que ignorasse o anúncio daria a linha da jornada a um ENC de um anúncio real.
test("T1 (fecho da Pista 3) — o morador é de teste, o anúncio é real: o botão recusa com a frase das recusas permanentes e não emite", async () => {
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "encerrado_em_acerto", dono: DONO_T, tenant: MORADOR_T, titulo: "Apartamento no Centro" })],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  assert.ok(await linhaDe(db, C), "a linha aparece");
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: MSG_SEM_PEDIDO_UNICO });
  assert.equal(docsDe(g).length, 0);
  assert.equal(bd.documentos_registro.length, 0);
  assert.ok(!saidaFechada(bd));
  assert.deepEqual(g.__e1275Log, []);
});

test("T1 (estático) — o botão usa a função partilhada contratoDeTeste e não lê o dono para decidir", () => {
  const fonte = readFileSync("src/lib/data/estadia-actions.ts", "utf8");
  const corpo = fonte.slice(fonte.indexOf("export async function emitirEncPendente"), fonte.indexOf("export async function atualizarPedidoEncerramento"));
  assert.ok(/contratoDeTeste\(admin, contratoId\)/.test(corpo), corpo);
  assert.ok(!/owner_id/.test(corpo) && !/is_teste/.test(corpo), corpo);
  assert.equal(fonte.match(/function contratoDeTeste\(/g)?.length, 1, "uma só definição");
});

// D1 (ORDEM-DUET 1691): cada recusa do botão mostra a frase certa, e nenhuma escreve.
// Transitórias (a leitura falha; o estado mudou) → a frase de hoje. Permanentes (real sem pedido; mais de um) → a nova.
type Falhar = (db: ReturnType<typeof criarBanco>, g: Record<string, unknown>) => void;
/** Só a leitura do dono pelo botão (select "is_teste" em profiles) falha; as guardas de QA leem como sempre. */
const falharLeituraDoDono: Falhar = (db, g) => {
  const admin = db.admin as unknown as { from: (t: string) => Record<string, unknown> };
  g.__e1275Admin = {
    ...admin,
    from: (t: string) => {
      const q = admin.from(t);
      if (t !== "profiles") return q;
      const select = q.select as (c: string) => unknown;
      return { ...q, select: (c: string) => { if (c === "is_teste") db.falhas.add("profiles:select"); return select.call(q, c); } };
    },
  };
};
const casosD1: [string, string, Falhar, Linha[], Linha[]][] = [
  ["a leitura do contrato falha", MSG_FALHA, (db) => db.falhas.add("contratos:select"), [contrato(C, { status: "encerrado_em_acerto" })], [pedido(P, C, "concluido")]],
  ["a leitura do pedido falha", MSG_FALHA, (db) => db.falhas.add("contrato_encerramento_pedidos:select"), [contrato(C, { status: "encerrado_em_acerto" })], [pedido(P, C, "concluido")]],
  // ORDEM-DUET 1692: o critério é o contratoDeTeste do E1289 (morador de teste + anúncio de teste); a leitura que falha é a do morador.
  ["a leitura do morador falha (sem pedido concluído, anúncio de teste)", MSG_FALHA, falharLeituraDoDono, [contrato(C, { status: "encerrado_em_acerto", dono: DONO_T, tenant: MORADOR_T, titulo: "[TESTE QA] Apartamento" })], []],
  ["o estado mudou (o contrato já não está encerrado em acerto)", MSG_FALHA, () => {}, [contrato(C, { status: "ativo" })], [pedido(P, C, "concluido")]],
  ["o contrato real sem pedido concluído", MSG_SEM_PEDIDO_UNICO, () => {}, [contrato(C, { status: "encerrado_em_acerto" })], [pedido(P, C, "aberto")]],
  ["mais de um pedido concluído", MSG_SEM_PEDIDO_UNICO, () => {}, [contrato(C, { status: "encerrado_em_acerto" })], [pedido(P, C, "concluido"), pedido(P_OUTRO, C, "concluido")]],
];
for (const [nome, msg, falhar, contratos, pedidos] of casosD1) {
  test(`D1 — ${nome}: o botão recusa com a frase certa e não escreve`, async () => {
    const { db, g, bd } = montar(EQUIPE, { contratos, pedidos, conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }] });
    falhar(db, g);
    assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: msg });
    assert.equal(docsDe(g).length, 0);
    assert.equal(bd.documentos_registro.length, 0);
    assert.ok(!saidaFechada(bd));
    assert.deepEqual(g.__e1275Log, []);
  });
}

test("D1 — a frase nova vive no módulo puro, à letra, e o botão usa-a nas duas recusas permanentes", async () => {
  const m = (await puro()) as unknown as { MSG_ENC_SEM_PEDIDO_UNICO: string };
  assert.equal(m.MSG_ENC_SEM_PEDIDO_UNICO, MSG_SEM_PEDIDO_UNICO);
  const fonte = readFileSync("src/lib/data/estadia-actions.ts", "utf8");
  const corpo = fonte.slice(fonte.indexOf("export async function emitirEncPendente"), fonte.indexOf("export async function atualizarPedidoEncerramento"));
  assert.equal(corpo.match(/MSG_ENC_SEM_PEDIDO_UNICO/g)?.length, 2, corpo);
});

test("E4 — o ENC já existe e a conferência ficou aberta: o botão só fecha a conferência", async () => {
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "encerrado_em_acerto" })],
    pedidos: [pedido(P, C, "concluido")],
    docs: [enc("contrato_encerramento_pedidos", P)],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  const l = await linhaDe(db, C);
  assert.ok(l && l.detalhe!.includes(SAIDA_ABERTA) && !l.detalhe!.includes(SEM_ENC));
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: true });
  assert.equal(docsDe(g).length, 0, "nada emitido");
  assert.equal(encValidos(bd).length, 1);
  assert.ok(saidaFechada(bd));
  assert.equal(await linhaDe(db, C), null);
});

test("Y2 (botão) — o fecho falha: o ENC fica emitido; outro clique só tenta o fecho", async () => {
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "encerrado_em_acerto" })],
    pedidos: [pedido(P, C, "concluido")],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  g.__e1288FalhaFecho = true;
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: MSG_FALHA });
  assert.equal(docsDe(g).length, 1, "o ENC saiu mesmo com o fecho a falhar");
  assert.equal(encValidos(bd).length, 1);
  const l = await linhaDe(db, C);
  assert.ok(l && l.detalhe!.includes(SAIDA_ABERTA) && !l.detalhe!.includes(SEM_ENC));
  g.__e1288FalhaFecho = false;
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: true });
  assert.equal(docsDe(g).length, 1, "o segundo clique não emite");
  assert.ok(saidaFechada(bd));
});

test("Y2 (botão, o outro sentido) — o ENC falha: a conferência fecha na mesma", async () => {
  const { db, g, bd } = montar(EQUIPE, {
    contratos: [contrato(C, { status: "encerrado_em_acerto" })],
    pedidos: [pedido(P, C, "concluido")],
    conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
  });
  db.falhas.add("documentos_registro:insert");
  assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: MSG_FALHA });
  assert.equal(docsDe(g).length, 0);
  assert.ok(saidaFechada(bd));
});

for (const [nome, quem] of [
  ["qa_leitor", LEITOR],
  ["a porta de QA", PORTA],
  ["qa_admin", QA_ADMIN],
] as const) {
  test(`E5 — a conta de QA (${nome}) é recusada antes de qualquer escrita: nada muda`, async () => {
    const { db, g, bd } = montar(quem, {
      contratos: [contrato(C, { status: "encerrado_em_acerto" })],
      pedidos: [pedido(P, C, "concluido")],
      conferencias: [{ id: CONF, contrato_id: C, tipo: "saida", fechada_em: null }],
    });
    assert.deepEqual(await (await acoes()).emitirEncPendente(C), { ok: false, erro: MSG_QA_SEM_ENCERRAR });
    assert.equal(docsDe(g).length, 0);
    assert.equal(bd.documentos_registro.length, 0);
    assert.ok(!saidaFechada(bd));
    assert.deepEqual(g.__e1275Log, []);
    assert.ok(await linhaDe(db, C));
  });
}
