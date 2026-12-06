/*
  E1275 (ORDENS-DUET 1545 c, 1628 e 1629) — a porta da jornada de teste (/admin › Dados de teste) encerrava contratos
  sem a verificação da QA e por conta própria (um update solto: sem evento, sem ENC, sem fechar a conferência de saída,
  sem cancelamentos). Agora existe UMA função de encerramento (encerrarContrato, src/lib/estadia/encerramento-servidor.ts)
  e as duas portas — a conclusão do pedido pela Central e a jornada de teste — chamam-na.
    J1  a conta QA é recusada em "Encerrar jornadas de teste", sempre (regra estrita): nada muda;
    J2  a conta QA é recusada em "Nova jornada de teste", sempre: nem candidatura nova nem contrato encerrado;
    J3  a equipe encerra pela jornada: encerrado em acerto + a hora, o evento contrato_encerrado, o ENC ligado ao contrato
        com a linha "Encerrado pela equipe (jornada de teste)", a conferência de saída fechada, os serviços e as mensagens
        cancelados; o contrato de inquilino real no mesmo anúncio fica intocado;
    J4  a nova jornada encerra a anterior pela mesma função (o mesmo estado, o mesmo ENC);
    J5  encerrar duas vezes não dá segundo evento nem segundo ENC;
    F1  pela Central (com pedido): o ENC continua ligado ao pedido, com o motivo, como antes;
    F2  um contrato que já não está ativo não se encerra outra vez: nenhuma consequência;
    P1  os prazos da caução contam da hora do encerramento, igual nas duas portas (saidaDoContrato);
    S1  uma fonte só: nenhuma atualização da tabela de contratos para um estado encerrado fora da função única.
  Roda: node --test src/lib/estadia/e1275-encerramento-unico.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { criarBanco } from "../testes/banco-falso.ts";
import { saidaDoContrato, prazosDaSaida } from "../caucao/prazos.ts";
import { STATUS_CONTRATO_ENCERRADO } from "../fiscal/devolucao.ts";

register(pathToFileURL("src/lib/estadia/e1275-harness/loader.mjs"));
// ORDEM-DUET 1634: a guarda de QA de três marcas corre de verdade (o dublê da guarda saiu do harness); a frase é a dela.
const { MSG_QA_SEM_ENCERRAR: RECUSA_QA } = (await import("../qa/observador-regras.ts")) as unknown as { MSG_QA_SEM_ENCERRAR: string };

const EQUIPE = "22222222-2222-4222-8222-222222222222";
const QA = "99999999-9999-4999-8999-999999999999";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const REAL = "55555555-5555-4555-8555-555555555555";
const IMOVEL = "66666666-6666-4666-8666-666666666666";
const C_TESTE = "77777777-7777-4777-8777-777777777777";
const C_REAL = "88888888-8888-4888-8888-888888888888";
const CONF_SAIDA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PEDIDO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Linha = Record<string, unknown>;
const contrato = (id: string, tenant: string, extra: Linha = {}) => ({
  id,
  property_id: IMOVEL,
  tenant_id: tenant,
  status: "ativo",
  encerrado_em: null,
  assinado_proprietario_em: "2026-11-01T12:00:00.000Z",
  assinado_inquilino_em: "2026-11-01T12:00:00.000Z",
  properties: { owner_id: DONO },
  contrato_blocos: [{ inicio: "2026-11-10", fim: "2027-02-09" }],
  ...extra,
});

function montar(quem: string) {
  const db = criarBanco({
    profiles: [
      { id: DONO, is_teste: true, email: "dono@teste.invalid", full_name: "Dono QA", role: null },
      { id: MORADOR, is_teste: true, email: "morador@teste.invalid", full_name: "Morador QA", role: null },
      { id: REAL, is_teste: false, email: "real@x.com", full_name: "Pessoa Real", role: null },
      { id: EQUIPE, is_teste: false, role: "admin", qa_admin: false, qa_leitor: false },
      { id: QA, is_teste: false, role: "admin", qa_admin: true, qa_leitor: false },
    ],
    properties: [{ id: IMOVEL, title: "[TESTE QA] Apartamento", owner_id: DONO }],
    contratos: [contrato(C_TESTE, MORADOR), contrato(C_REAL, REAL)],
    contrato_eventos: [],
    conferencias: [{ id: CONF_SAIDA, contrato_id: C_TESTE, tipo: "saida", fechada_em: null }],
    leads: [],
    documentos_inquilino: [],
    contrato_encerramento_pedidos: [],
    qa_entradas: [],
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1275Admin = db.admin;
  g.__e1275Sessao = quem;
  g.__e1275Docs = [];
  g.__e1275Efeitos = [];
  return { db, g, b: db.banco as Record<string, Linha[]> };
}

type Jornada = {
  encerrarJornadasDeTeste: () => Promise<{ ok: boolean; encerrados?: number; error?: string }>;
  novaJornadaDeTeste: (i: { tenantId: string; propertyId: string }) => Promise<{ ok: boolean; error?: string; contratosEncerrados?: number }>;
};
type Unica = {
  encerrarContrato: (
    admin: unknown,
    e: { contratoId: string; adminId: string; pedido?: { id: string; contrato_id: string; papel: string; motivo: string; texto: string | null; criado_em: string } | null },
  ) => Promise<string>;
};
const jornada = async () => (await import("../data/jornada-teste-actions.ts")) as unknown as Jornada;
const unica = async () => (await import("./encerramento-servidor.ts")) as unknown as Unica;
const ct = (b: Record<string, Linha[]>, id: string) => b.contratos.find((c) => c.id === id)!;

test("J1 — a conta QA é recusada em 'Encerrar jornadas de teste': nada muda", async () => {
  const { b, g } = montar(QA);
  const r = await (await jornada()).encerrarJornadasDeTeste();
  assert.deepEqual(r, { ok: false, error: RECUSA_QA });
  assert.equal(ct(b, C_TESTE).status, "ativo");
  assert.equal(ct(b, C_TESTE).encerrado_em, null);
  assert.deepEqual(b.contrato_eventos, []);
  assert.deepEqual(g.__e1275Docs, []);
  assert.deepEqual(g.__e1275Efeitos, []);
});

test("J2 — a conta QA é recusada em 'Nova jornada de teste': nem candidatura nem encerramento", async () => {
  const { b, g } = montar(QA);
  const r = await (await jornada()).novaJornadaDeTeste({ tenantId: MORADOR, propertyId: IMOVEL });
  assert.deepEqual(r, { ok: false, error: RECUSA_QA });
  assert.deepEqual(b.leads, []);
  assert.equal(ct(b, C_TESTE).status, "ativo");
  assert.deepEqual(g.__e1275Docs, []);
});

function conferirEncerradoPelaJornada(b: Record<string, Linha[]>, g: Record<string, unknown>, antes: number) {
  const c = ct(b, C_TESTE);
  assert.equal(c.status, "encerrado_em_acerto", "o estado da porta normal");
  assert.ok(typeof c.encerrado_em === "string" && Date.parse(c.encerrado_em as string) >= antes, "a hora do encerramento");
  const ev = b.contrato_eventos.filter((e) => e.contrato_id === C_TESTE);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].tipo, "contrato_encerrado");
  assert.equal(ev[0].autor_id, EQUIPE);
  const docs = g.__e1275Docs as { prefixo: string; tipo: string; ref: { tabela: string; id: string }; partes: string[]; emitidoPor: string; conteudo: string }[];
  assert.equal(docs.length, 1);
  assert.equal(docs[0].prefixo, "ENC");
  assert.equal(docs[0].tipo, "encerramento");
  assert.deepEqual(docs[0].ref, { tabela: "contratos", id: C_TESTE }, "sem pedido, o ENC liga-se ao contrato — nada de requerente falso");
  assert.deepEqual(docs[0].partes, [DONO, MORADOR]);
  assert.equal(docs[0].emitidoPor, EQUIPE);
  assert.match(docs[0].conteudo, /^Encerramento ENC-2026-000001 · contrato /);
  assert.ok(docs[0].conteudo.split("\n").includes("Encerrado pela equipe (jornada de teste)"), docs[0].conteudo);
  assert.equal(b.contrato_encerramento_pedidos.length, 0, "nenhum pedido inventado");
  assert.deepEqual(g.__e1275Efeitos, [
    ["fecharConferencia", CONF_SAIDA, "encerramento_concluido"],
    ["aoEventoDaEstadia", C_TESTE, "contrato_encerrado"],
    ["cancelarProgramadas", C_TESTE, "contrato_encerrado"],
  ]);
  const real = ct(b, C_REAL);
  assert.equal(real.status, "ativo", "o contrato de inquilino real nunca é tocado");
  assert.equal(real.encerrado_em, null);
}

test("J3 — a equipe encerra pela jornada: estado, hora, evento, ENC, conferência e cancelamentos — pela função única", async () => {
  const { b, g } = montar(EQUIPE);
  const antes = Date.now();
  const r = await (await jornada()).encerrarJornadasDeTeste();
  assert.equal(r.ok, true);
  assert.equal(r.encerrados, 1);
  conferirEncerradoPelaJornada(b, g, antes);
});

test("J4 — a nova jornada encerra a anterior pela mesma função", async () => {
  const { b, g } = montar(EQUIPE);
  const antes = Date.now();
  const r = await (await jornada()).novaJornadaDeTeste({ tenantId: MORADOR, propertyId: IMOVEL });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.contratosEncerrados, 1);
  assert.equal(b.leads.length, 1);
  conferirEncerradoPelaJornada(b, g, antes);
});

test("J5 — encerrar duas vezes não dá segundo evento nem segundo ENC", async () => {
  const { b, g } = montar(EQUIPE);
  const { encerrarJornadasDeTeste } = await jornada();
  await encerrarJornadasDeTeste();
  const r2 = await encerrarJornadasDeTeste();
  assert.equal(r2.encerrados, 0);
  assert.equal(b.contrato_eventos.length, 1);
  assert.equal((g.__e1275Docs as unknown[]).length, 1);
});

test("F1 — pela Central, com pedido: o ENC continua ligado ao pedido e com o motivo", async () => {
  const { b, g, db } = montar(EQUIPE);
  const pedido = { id: PEDIDO, contrato_id: C_REAL, papel: "inquilino", motivo: "acordo_entre_partes", texto: null, criado_em: "2026-11-20T10:00:00.000Z" };
  // E1260 (declarado): o pedido existe no banco — a função do banco (0380) só conclui um pedido gravado, deste contrato.
  b.contrato_encerramento_pedidos.push({ ...pedido, status: "aberto" });
  assert.equal(await (await unica()).encerrarContrato(db.admin, { contratoId: C_REAL, adminId: EQUIPE, pedido }), "encerrado");
  assert.equal(ct(b, C_REAL).status, "encerrado_em_acerto");
  const docs = g.__e1275Docs as { ref: { tabela: string; id: string }; conteudo: string }[];
  assert.deepEqual(docs[0].ref, { tabela: "contrato_encerramento_pedidos", id: PEDIDO });
  assert.match(docs[0].conteudo, /\nPedido por: morador em 2026-11-20T10:00:00.000Z\nMotivo: /);
  assert.match(docs[0].conteudo, /\nConcluído pela equipe em .+; contrato em acerto de saída\.$/);
  const ev = b.contrato_eventos.filter((e) => e.contrato_id === C_REAL);
  assert.deepEqual(ev.map((e) => [e.tipo, (e.dados as Linha).pedido]), [["contrato_encerrado", PEDIDO]]);
});

test("F2 — um contrato que já não está ativo não se encerra outra vez: nenhuma consequência", async () => {
  const { b, g, db } = montar(EQUIPE);
  Object.assign(ct(b, C_TESTE), { status: "encerrado_sem_renovacao", encerrado_em: "2026-11-30T03:00:00.000Z" });
  // E1260 (declarado): o resultado nomeia o desfecho — sem efeito em vez de false.
  assert.equal(await (await unica()).encerrarContrato(db.admin, { contratoId: C_TESTE, adminId: EQUIPE }), "sem_efeito");
  assert.equal(ct(b, C_TESTE).status, "encerrado_sem_renovacao");
  assert.equal(ct(b, C_TESTE).encerrado_em, "2026-11-30T03:00:00.000Z");
  assert.deepEqual(b.contrato_eventos, []);
  assert.deepEqual(g.__e1275Docs, []);
  assert.deepEqual(g.__e1275Efeitos, []);
});

test("P1 — os prazos da caução contam da hora do encerramento, igual nas duas portas", async () => {
  const { b: b1 } = montar(EQUIPE);
  await (await jornada()).encerrarJornadasDeTeste();
  const pelaJornada = ct(b1, C_TESTE);
  const { b: b2, db } = montar(EQUIPE);
  const pedido = { id: PEDIDO, contrato_id: C_TESTE, papel: "proprietario", motivo: "acordo_entre_partes", texto: null, criado_em: "2026-11-20T10:00:00.000Z" };
  // E1260 (declarado): o pedido existe no banco — a função do banco (0380) só conclui um pedido gravado, deste contrato.
  b2.contrato_encerramento_pedidos.push({ ...pedido, status: "aberto" });
  await (await unica()).encerrarContrato(db.admin, { contratoId: C_TESTE, adminId: EQUIPE, pedido });
  const pelaCentral = ct(b2, C_TESTE);
  for (const c of [pelaJornada, pelaCentral]) {
    assert.ok((STATUS_CONTRATO_ENCERRADO as readonly string[]).includes(c.status as string), "o estado conta como encerrado para a caução");
    const fins = (c.contrato_blocos as { fim: string }[]).map((x) => x.fim);
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(c.encerrado_em as string));
    assert.equal(saidaDoContrato(fins, c.encerrado_em as string), dia, "a saída é o dia do encerramento (antes do fim do bloco)");
  }
  assert.deepEqual(prazosDaSaida(saidaDoContrato(["2027-02-09"], pelaJornada.encerrado_em as string)!), prazosDaSaida(saidaDoContrato(["2027-02-09"], pelaCentral.encerrado_em as string)!));
  const servidor = readFileSync("src/lib/caucao/prazos-servidor.ts", "utf8");
  assert.match(servidor, /\.in\("status", \[[^\]]*"encerrado_em_acerto"[^\]]*\]\)/, "a rotina dos prazos lê os encerrados em acerto");
});

function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx|mjs)$/.test(n) && !/\.test\.|harness/.test(p) ? [p] : [];
  });
}

test("S1 — uma fonte só: nenhuma atualização dos contratos para um estado encerrado fora da função única", () => {
  const fora = ficheiros("src").filter((f) => f !== join("src", "lib", "estadia", "encerramento-servidor.ts")).filter((f) => {
    const s = readFileSync(f, "utf8");
    return /\.from\("contratos"\)\s*\.update\(\{[^}]*status:\s*"(encerrado_em_acerto|encerrado_sem_renovacao|concluido)"/.test(s);
  });
  assert.deepEqual(fora, []);
  const jornadaSrc = readFileSync("src/lib/data/jornada-teste-actions.ts", "utf8");
  assert.match(jornadaSrc, /from "@\/lib\/estadia\/encerramento-servidor"/);
  assert.match(jornadaSrc, /encerrarContrato\(/);
  const estadia = readFileSync("src/lib/data/estadia-actions.ts", "utf8");
  const fn = estadia.slice(estadia.indexOf("export async function atualizarPedidoEncerramento"), estadia.indexOf("\n}\n", estadia.indexOf("export async function atualizarPedidoEncerramento")));
  assert.match(fn, /encerrarContrato\(admin, \{ contratoId: pedido\.contrato_id, adminId: user\.id, pedido \}\)/);
  assert.doesNotMatch(estadia, /async function registrarEncerramento/, "o registo do ENC vive só na função única");
});
