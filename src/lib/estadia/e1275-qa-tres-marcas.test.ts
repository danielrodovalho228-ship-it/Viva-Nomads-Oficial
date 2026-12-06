/*
  E1275 — a correção do coordenador (ORDEM-DUET 1634): a conta de QA nunca encerra nada, em porta nenhuma, e conta de QA
  tem TRÊS marcas (lição do E1246): qa_admin, qa_leitor, ou ter entrado pela porta de QA (qa_entradas). As três portas
  que encerram contratos — "Encerrar jornadas de teste", "Nova jornada de teste" e a conclusão do pedido pela Central —
  usam a mesma guarda de três marcas (a do dinheiro, com a frase do encerramento).
    T0  a frase literal da recusa;
    T1  uma conta admin só com qa_leitor é recusada nas três portas: nada muda;
    T2  uma conta admin que entrou pela porta de QA (sem marca no perfil) é recusada nas três portas: nada muda;
    T3  a conta qa_admin é recusada nas três portas;
    T4  a conta da equipe (sem marca nenhuma) encerra pelas três portas;
    T5  uma só regra: o dinheiro e o encerramento leem as mesmas três marcas pela mesma função.
  Corre as ações REAIS sobre o banco falso; as guardas de QA correm de verdade (harness e1275-harness).
  Roda: node --test src/lib/estadia/e1275-qa-tres-marcas.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/estadia/e1275-harness/loader.mjs"));

const FRASE = "Esta é uma conta de QA: ela não encerra contratos. A decisão fica para alguém da equipe.";
const EQUIPE = "22222222-2222-4222-8222-222222222222";
const LEITOR = "99999999-9999-4999-8999-999999999991";
const PORTA = "99999999-9999-4999-8999-999999999992";
const QA_ADMIN = "99999999-9999-4999-8999-999999999993";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const IMOVEL = "66666666-6666-4666-8666-666666666666";
const C_TESTE = "77777777-7777-4777-8777-777777777777";
const PEDIDO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
type Linha = Record<string, unknown>;

function montar(quem: string) {
  const perfil = (id: string, qa_admin: boolean, qa_leitor: boolean) => ({ id, is_teste: false, role: "admin", qa_admin, qa_leitor });
  const db = criarBanco({
    profiles: [
      { id: DONO, is_teste: true, email: "dono@teste.invalid", full_name: "Dono QA", role: null, qa_admin: false, qa_leitor: false },
      { id: MORADOR, is_teste: true, email: "morador@teste.invalid", full_name: "Morador QA", role: null, qa_admin: false, qa_leitor: false },
      perfil(EQUIPE, false, false),
      perfil(LEITOR, false, true),
      perfil(PORTA, false, false),
      perfil(QA_ADMIN, true, false),
    ],
    qa_entradas: [{ id: "e1", usuario_id: PORTA, criado_em: "2026-12-01T10:00:00.000Z" }],
    properties: [{ id: IMOVEL, title: "[TESTE QA] Apartamento", owner_id: DONO }],
    contratos: [
      {
        id: C_TESTE, property_id: IMOVEL, tenant_id: MORADOR, status: "ativo", encerrado_em: null,
        assinado_proprietario_em: "2026-11-01T12:00:00.000Z", assinado_inquilino_em: "2026-11-01T12:00:00.000Z",
        properties: { owner_id: DONO }, contrato_blocos: [{ inicio: "2026-11-10", fim: "2027-02-09" }],
      },
    ],
    contrato_encerramento_pedidos: [
      { id: PEDIDO, contrato_id: C_TESTE, pedido_por: MORADOR, papel: "inquilino", motivo: "acordo_entre_partes", texto: null, status: "aberto", criado_em: "2026-11-20T10:00:00.000Z" },
    ],
    contrato_eventos: [],
    conferencias: [],
    leads: [],
    documentos_inquilino: [],
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1275Admin = db.admin;
  g.__e1275Sessao = quem;
  g.__e1275Docs = [];
  g.__e1275Efeitos = [];
  return { g, b: db.banco as Record<string, Linha[]> };
}

type Porta = (b: Record<string, Linha[]>) => Promise<{ ok: boolean; erro?: string; error?: string }>;
const PORTAS: [string, Porta][] = [
  ["Encerrar jornadas de teste", async () => ((await import("../data/jornada-teste-actions.ts")) as unknown as { encerrarJornadasDeTeste: () => Promise<{ ok: boolean; error?: string }> }).encerrarJornadasDeTeste()],
  [
    "Nova jornada de teste",
    async () =>
      ((await import("../data/jornada-teste-actions.ts")) as unknown as { novaJornadaDeTeste: (i: { tenantId: string; propertyId: string }) => Promise<{ ok: boolean; error?: string }> }).novaJornadaDeTeste({
        tenantId: MORADOR,
        propertyId: IMOVEL,
      }),
  ],
  [
    "Central: concluir o pedido",
    async () => ((await import("../data/estadia-actions.ts")) as unknown as { atualizarPedidoEncerramento: (id: string, s: "concluido") => Promise<{ ok: boolean; erro?: string }> }).atualizarPedidoEncerramento(PEDIDO, "concluido"),
  ],
];
const mensagem = (r: { erro?: string; error?: string }) => r.erro ?? r.error;
const ct = (b: Record<string, Linha[]>) => b.contratos.find((c) => c.id === C_TESTE)!;

test("T0 — a frase literal da recusa", async () => {
  const R = (await import("../qa/observador-regras.ts")) as unknown as Record<string, unknown>;
  assert.equal(R.MSG_QA_SEM_ENCERRAR, FRASE);
});

for (const [rotulo, conta] of [
  ["T1 — admin só com qa_leitor", LEITOR],
  ["T2 — admin que entrou pela porta de QA", PORTA],
  ["T3 — admin qa_admin", QA_ADMIN],
] as const) {
  test(`${rotulo}: recusada nas três portas, nada muda`, async () => {
    for (const [nome, porta] of PORTAS) {
      const { b, g } = montar(conta);
      const r = await porta(b);
      assert.equal(r.ok, false, `${nome}: ${JSON.stringify(r)}`);
      assert.equal(mensagem(r), FRASE, nome);
      assert.equal(ct(b).status, "ativo", nome);
      assert.equal(ct(b).encerrado_em, null, nome);
      assert.deepEqual(b.contrato_eventos, [], nome);
      assert.deepEqual(g.__e1275Docs, [], nome);
      assert.deepEqual(b.leads, [], nome);
      assert.equal(b.contrato_encerramento_pedidos[0].status, "aberto", `${nome}: o pedido fica como estava`);
    }
  });
}

test("T4 — a conta da equipe encerra pelas três portas", async () => {
  for (const [nome, porta] of PORTAS) {
    const { b } = montar(EQUIPE);
    const r = await porta(b);
    assert.equal(r.ok, true, `${nome}: ${JSON.stringify(r)}`);
    assert.equal(ct(b).status, "encerrado_em_acerto", nome);
    // E1260 (declarado): pelas portas da jornada, o pedido aberto do contrato fica sem efeito (o gatilho da 0380) — conta-se
    // o encerramento, não todos os eventos.
    assert.equal(b.contrato_eventos.filter((e) => e.tipo === "contrato_encerrado").length, 1, nome);
  }
});

test("T5 — uma só regra: o dinheiro e o encerramento leem as mesmas três marcas pela mesma função", () => {
  const dinheiro = readFileSync("src/lib/qa/dinheiro-central.ts", "utf8");
  assert.match(dinheiro, /recusaContaQa\(userId, MSG_QA_SEM_DINHEIRO\)/);
  const conta = readFileSync("src/lib/qa/conta-qa.ts", "utf8");
  assert.match(conta, /select\("qa_admin, qa_leitor"\)/);
  assert.match(conta, /from\("qa_entradas"\)/);
  assert.match(conta, /export async function recusaQaNoEncerramento\(userId: string \| null \| undefined\): Promise<string \| null> \{\s*return recusaContaQa\(userId, MSG_QA_SEM_ENCERRAR\);/);
});
