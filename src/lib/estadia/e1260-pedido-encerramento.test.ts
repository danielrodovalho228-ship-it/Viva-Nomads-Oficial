/*
  E1260 (ORDENS-DUET 1639 e 1641, D1–D5): o pedido de encerramento acaba sempre num estado que diz a verdade. A Central
  já não muda o pedido para "concluido" antes de encerrar: a função do banco encerrar_contrato (0380) faz as duas coisas
  numa transação só, ou deixa o pedido "sem efeito" quando o contrato já não está ativo. As consequências (evento, ENC,
  conferência, cancelamentos) correm SÓ quando houve encerramento, na fonte única do E1275.
    C1  concluir com o contrato ativo: encerra e conclui; as consequências correm uma vez;
    C2  concluir com o contrato já não ativo: o pedido fica sem efeito (com o estado), nada no contrato, nenhuma
        consequência; a Central lê a frase (PROPOSTA DE TEXTO);
    C3  a função do banco falha: a frase de falha de leitura; o pedido e o contrato ficam como estavam (pode tentar-se outra vez);
    C4  o pedido sem efeito ou arquivado não se conduz nem se conclui;
    C5  a jornada de teste chama a mesma função do banco, sem pedido;
    S1  uma fonte só: nem a função única nem a Central mudam o estado do contrato à mão; o "conduzir" só toca abertos;
    S2  o contador e a fila da Central contam só aberto e em condução; a tela das partes não mostra o pedido resolvido sem
        encerramento (sem texto novo); a rotina do atendimento arquiva os parados; os rótulos dos estados novos na Central.
  Corre as ações REAIS sobre o banco falso (harness e1275-harness, com o gémeo da 0380 no banco falso).
  Roda: node --test src/lib/estadia/e1260-pedido-encerramento.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/estadia/e1275-harness/loader.mjs"));

export const MSG_PEDIDO_SEM_EFEITO = "Este contrato já não estava ativo: o pedido ficou sem efeito.";
const MSG_SEM_LEITURA = "Não foi possível atualizar o pedido agora. Tente de novo em instantes.";
const MSG_JA = "Pedido não encontrado ou já concluído.";
const EQUIPE = "22222222-2222-4222-8222-222222222222";
const DONO = "33333333-3333-4333-8333-333333333333";
const MORADOR = "44444444-4444-4444-8444-444444444444";
const C = "77777777-7777-4777-8777-777777777777";
const P = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
type Linha = Record<string, unknown>;

function montar(o: { contrato?: string; pedido?: string } = {}) {
  const db = criarBanco({
    profiles: [
      { id: EQUIPE, is_teste: false, role: "admin", qa_admin: false, qa_leitor: false },
      { id: DONO, is_teste: false, role: null, qa_admin: false, qa_leitor: false },
      { id: MORADOR, is_teste: false, role: null, qa_admin: false, qa_leitor: false },
    ],
    qa_entradas: [],
    // E1289 (declarado): o contrato da massa nasce assinado pelas duas partes — sem as duas assinaturas, concluir cancela
    // (e1289-cancelar-pela-equipe.test.ts); aqui prova-se o encerramento.
    contratos: [{ id: C, tenant_id: MORADOR, status: o.contrato ?? "ativo", encerrado_em: null, assinado_proprietario_em: "2026-11-01T12:00:00.000Z", assinado_inquilino_em: "2026-11-01T12:00:00.000Z", properties: { owner_id: DONO }, contrato_blocos: [{ inicio: "2026-11-10", fim: "2027-02-09" }] }],
    contrato_encerramento_pedidos: [
      { id: P, contrato_id: C, pedido_por: MORADOR, papel: "inquilino", motivo: "acordo_entre_partes", texto: null, status: o.pedido ?? "aberto", criado_em: "2026-11-20T10:00:00.000Z", atualizado_em: "2026-11-20T10:00:00.000Z", resolvido_motivo: null, resolvido_em: null },
    ],
    contrato_eventos: [],
    conferencias: [],
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1275Admin = db.admin;
  g.__e1275Sessao = EQUIPE;
  g.__e1275Docs = [];
  g.__e1275Efeitos = [];
  return { db, g, b: db.banco as Record<string, Linha[]> };
}
type Acao = (id: string, s: "em_conducao" | "concluido") => Promise<{ ok: boolean; erro?: string }>;
const central = async () => ((await import("../data/estadia-actions.ts")) as unknown as { atualizarPedidoEncerramento: Acao }).atualizarPedidoEncerramento;
const ped = (b: Record<string, Linha[]>) => b.contrato_encerramento_pedidos.find((x) => x.id === P)!;
const ct = (b: Record<string, Linha[]>) => b.contratos.find((x) => x.id === C)!;

test("C1 — concluir com o contrato ativo: encerra e conclui numa transação; as consequências correm uma vez", async () => {
  const { b, g } = montar();
  assert.deepEqual(await (await central())(P, "concluido"), { ok: true, valor: undefined });
  assert.equal(ped(b).status, "concluido");
  assert.ok(ped(b).resolvido_em, "a hora da conclusão");
  assert.equal(ct(b).status, "encerrado_em_acerto");
  assert.ok(ct(b).encerrado_em);
  assert.deepEqual(b.contrato_eventos.map((e) => [e.tipo, (e.dados as Linha).pedido]), [["contrato_encerrado", P]]);
  assert.deepEqual((g.__e1275Docs as { ref: unknown }[]).map((d) => d.ref), [{ tabela: "contrato_encerramento_pedidos", id: P }]);
  assert.deepEqual((g.__e1275Efeitos as unknown[][]).map((e) => e[0]), ["aoEventoDaEstadia", "cancelarProgramadas"]);
});

for (const estado of ["encerrado_sem_renovacao", "cancelado", "encerrado_em_acerto"]) {
  test(`C2 — concluir com o contrato já ${estado}: o pedido fica sem efeito, nada no contrato, nenhuma consequência`, async () => {
    const { b, g } = montar({ contrato: estado });
    assert.deepEqual(await (await central())(P, "concluido"), { ok: false, erro: MSG_PEDIDO_SEM_EFEITO });
    assert.equal(ped(b).status, "sem_efeito");
    assert.equal(ped(b).resolvido_motivo, `o contrato já não estava ativo: ${estado}`);
    assert.equal(ct(b).status, estado);
    assert.equal(ct(b).encerrado_em, null);
    assert.deepEqual(b.contrato_eventos.map((e) => e.tipo), ["encerramento_sem_efeito"], "sem 'contrato_encerrado'");
    assert.deepEqual(g.__e1275Docs, [], "sem ENC");
    assert.deepEqual(g.__e1275Efeitos, [], "sem cancelamentos");
  });
}

test("C3 — a função do banco falha: a frase de falha de leitura; pedido e contrato como estavam (tenta-se outra vez)", async () => {
  const { b, g, db } = montar();
  db.falhas.add("rpc:encerrar_contrato");
  assert.deepEqual(await (await central())(P, "concluido"), { ok: false, erro: MSG_SEM_LEITURA });
  assert.equal(ped(b).status, "aberto");
  assert.equal(ct(b).status, "ativo");
  assert.deepEqual(b.contrato_eventos, []);
  assert.deepEqual(g.__e1275Docs, []);
  db.falhas.delete("rpc:encerrar_contrato");
  assert.equal((await (await central())(P, "concluido")).ok, true, "a segunda tentativa encerra");
  assert.equal(ped(b).status, "concluido");
});

for (const resolvido of ["sem_efeito", "arquivado", "concluido"]) {
  test(`C4 — o pedido ${resolvido} não se conduz nem se conclui`, async () => {
    for (const acao of ["em_conducao", "concluido"] as const) {
      const { b, g } = montar({ pedido: resolvido });
      assert.deepEqual(await (await central())(P, acao), { ok: false, erro: MSG_JA }, acao);
      assert.equal(ped(b).status, resolvido, acao);
      assert.equal(ct(b).status, "ativo", acao);
      assert.deepEqual(g.__e1275Docs, [], acao);
    }
  });
}

test("C4 — conduzir o aberto: passa a em condução e o contrato fica ativo", async () => {
  const { b } = montar();
  assert.equal((await (await central())(P, "em_conducao")).ok, true);
  assert.equal(ped(b).status, "em_conducao");
  assert.equal(ct(b).status, "ativo");
});

const fonte = (f: string) => readFileSync(f, "utf8");
const corpoDe = (src: string, nome: string) => src.slice(src.indexOf(`export async function ${nome}`), src.indexOf("\n}\n", src.indexOf(`export async function ${nome}`)));

test("C5/S1 — uma fonte só: a função única chama encerrar_contrato (com ou sem pedido); ninguém muda o contrato à mão", () => {
  const unica = fonte("src/lib/estadia/encerramento-servidor.ts");
  assert.match(unica, /\.rpc\("encerrar_contrato", \{ p_contrato: e\.contratoId, p_pedido: e\.pedido\?\.id \?\? null \}\)/);
  assert.doesNotMatch(unica, /\.from\("contratos"\)\s*\.update\(/);
  const acao = corpoDe(fonte("src/lib/data/estadia-actions.ts"), "atualizarPedidoEncerramento");
  assert.doesNotMatch(acao, /\.update\(\{ status: "concluido"|\.update\(\{ status, atualizado_em/, "a Central não conclui o pedido à mão");
  assert.match(acao, /\.update\(\{ status: "em_conducao", atualizado_em: new Date\(\)\.toISOString\(\) \}\)\.eq\("id", pedido\.id\)\.in\("status", \["aberto", "em_conducao"\]\)/);
  // E1289 (declarado): a jornada conta encerrados, cancelados e retidos num objeto.
  assert.match(fonte("src/lib/data/jornada-teste-actions.ts"), /=== "encerrado"\) n\.encerrados\+\+/);
});

test("S2 — a fila, o contador, a tela das partes, a rotina e os rótulos", () => {
  assert.match(fonte("src/lib/data/admin-decisoes.ts"), /\.from\("contrato_encerramento_pedidos"\)\s*\.select\("criado_em"\)\s*\.in\("status", \["aberto", "em_conducao"\]\)/);
  const pagina = fonte("src/app/(dashboard)/admin/contratos/encerramentos/page.tsx");
  assert.match(pagina, /const ABERTOS = \["aberto", "em_conducao"\];/);
  assert.match(pagina, /linhas\.filter\(\(l\) => ABERTOS\.includes\(l\.status\)\)/);
  assert.match(pagina, /\{ABERTOS\.includes\(l\.status\) && \(soLeitura/);
  assert.match(fonte("src/lib/data/estadia.ts"), /\.from\("contrato_encerramento_pedidos"\)\.select\("id, motivo, status, criado_em, texto"\)\.eq\("contrato_id", c\.id\)\.in\("status", \["aberto", "em_conducao", "concluido"\]\)/);
  assert.match(fonte("src/app/api/cron/atendimento/route.ts"), /\.rpc\("arquivar_pedidos_encerramento_parados", \{ p_agora: new Date\(\)\.toISOString\(\) \}\)/);
  const r = fonte("src/lib/estadia/encerramento.ts");
  assert.match(r, /sem_efeito: "Sem efeito"/);
  assert.match(r, /arquivado: "Arquivado"/);
});
