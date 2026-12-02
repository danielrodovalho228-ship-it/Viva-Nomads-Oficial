/*
  Fecho da Pista 3 sobre o PR 4307 (E1275; ORDEM-DUET 1629 e 1631).
    F-QA    a conta QA recusada nas duas ações da jornada, SEMPRE, pela guarda VERDADEIRA (observador.ts e
            observador-regras.ts sobre o banco falso, profiles.qa_admin) — o teste do PR troca a guarda por um dublê que
            recusa a QA seja qual for o alvo, e por isso o mutante da opção (ii) sobrevivia: passar um alvo
            ("só recusa fora do teste": { imoveis: [o anúncio de teste] }) deixava a QA encerrar. A frase é a da casa
            (MSG_OBSERVADOR), e a conta da equipe segue a passar com a mesma guarda.
    F-HORA  a hora do encerramento é a de AGORA nas duas portas (entre o antes e o depois da chamada) — os prazos da
            caução contam dela; uma hora deslocada (40 dias à frente) sobrevivia ao J3 (só "≥ antes") e ao P1 (que
            compara a hora consigo mesma).
  Roda: node --test src/lib/estadia/fecho-4307.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
// ORDEM-DUET 1634 (declarado pela Code 2): a jornada passa à guarda de QA de três marcas, com a frase do encerramento.
import { MSG_QA_SEM_ENCERRAR as MSG_OBSERVADOR } from "../qa/observador-regras.ts";

register(pathToFileURL("src/lib/estadia/fecho-4307-harness/loader.mjs"));

const EQUIPE = "22222222-2222-4222-8222-222222222222";
const QA = "99999999-9999-4999-8999-999999999999";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const IMOVEL = "66666666-6666-4666-8666-666666666666";
const C_TESTE = "77777777-7777-4777-8777-777777777777";
const PEDIDO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
type Linha = Record<string, unknown>;

function montar(quem: string) {
  const db = criarBanco({
    profiles: [
      { id: DONO, is_teste: true, qa_admin: false, email: "dono@teste.invalid", full_name: "Dono QA", role: null },
      { id: MORADOR, is_teste: true, qa_admin: false, email: "morador@teste.invalid", full_name: "Morador QA", role: null },
      { id: EQUIPE, is_teste: false, qa_admin: false, role: "admin" },
      { id: QA, is_teste: false, qa_admin: true, role: "admin" },
    ],
    properties: [{ id: IMOVEL, title: "[TESTE QA] Apartamento", owner_id: DONO }],
    contratos: [
      {
        id: C_TESTE, property_id: IMOVEL, tenant_id: MORADOR, status: "ativo", encerrado_em: null,
        assinado_proprietario_em: "2026-11-01T12:00:00.000Z", assinado_inquilino_em: "2026-11-01T12:00:00.000Z",
        properties: { owner_id: DONO }, contrato_blocos: [{ inicio: "2026-11-10", fim: "2027-02-09" }],
      },
    ],
    contrato_eventos: [],
    conferencias: [],
    leads: [],
    documentos_inquilino: [],
    contrato_encerramento_pedidos: [],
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
  novaJornadaDeTeste: (i: { tenantId: string; propertyId: string }) => Promise<{ ok: boolean; error?: string }>;
};
const jornada = async () => (await import("../data/jornada-teste-actions.ts")) as unknown as Jornada;
const ct = (b: Record<string, Linha[]>) => b.contratos.find((c) => c.id === C_TESTE)!;

test("F-QA — a guarda verdadeira: a conta QA recusada nas duas ações da jornada, mesmo com tudo de teste; a equipe passa", async () => {
  {
    const { b, g } = montar(QA);
    assert.deepEqual(await (await jornada()).encerrarJornadasDeTeste(), { ok: false, error: MSG_OBSERVADOR });
    assert.equal(ct(b).status, "ativo");
    assert.deepEqual(b.contrato_eventos, []);
    assert.deepEqual(g.__e1275Docs, []);
  }
  {
    const { b, g } = montar(QA);
    assert.deepEqual(await (await jornada()).novaJornadaDeTeste({ tenantId: MORADOR, propertyId: IMOVEL }), { ok: false, error: MSG_OBSERVADOR });
    assert.deepEqual(b.leads, []);
    assert.equal(ct(b).status, "ativo");
    assert.deepEqual(g.__e1275Docs, []);
  }
  {
    const { b } = montar(EQUIPE);
    const r = await (await jornada()).encerrarJornadasDeTeste();
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(ct(b).status, "encerrado_em_acerto", "a conta da equipe passa pela mesma guarda");
  }
});

test("F-HORA — a hora do encerramento é a de agora, nas duas portas (os prazos da caução contam dela)", async () => {
  {
    const { b } = montar(EQUIPE);
    const antes = Date.now();
    await (await jornada()).encerrarJornadasDeTeste();
    const depois = Date.now();
    const h = Date.parse(ct(b).encerrado_em as string);
    assert.ok(h >= antes && h <= depois, `pela jornada: ${ct(b).encerrado_em}`);
  }
  {
    const { b, db } = montar(EQUIPE);
    const { encerrarContrato } = (await import("./encerramento-servidor.ts")) as unknown as {
      encerrarContrato: (a: unknown, e: { contratoId: string; adminId: string; pedido?: Linha | null }) => Promise<string>;
    };
    const pedido = { id: PEDIDO, contrato_id: C_TESTE, papel: "inquilino", motivo: "acordo_entre_partes", texto: null, criado_em: "2026-11-20T10:00:00.000Z" };
    const antes = Date.now();
    // E1260 (declarado pela Code 2): a função do banco (0380) só conclui um pedido gravado; o resultado é "encerrado".
    b.contrato_encerramento_pedidos.push({ ...pedido, status: "aberto" });
    assert.equal(await encerrarContrato(db.admin, { contratoId: C_TESTE, adminId: EQUIPE, pedido }), "encerrado");
    const depois = Date.now();
    const h = Date.parse(ct(b).encerrado_em as string);
    assert.ok(h >= antes && h <= depois, `pela Central: ${ct(b).encerrado_em} (nunca a hora do pedido)`);
  }
});
