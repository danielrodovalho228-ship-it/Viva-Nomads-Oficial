/*
  E1273 (ORDEM-DUET 1579, a leitura do coordenador) — a denúncia de nota procedente segue o molde das outras duas
  decisões: RESPONDE ao denunciante pela mesma responderComoAdmin e só DEPOIS resolve o chamado. O caminho do selo já
  retirado (a segunda denúncia) também responde, com o mesmo texto, e também resolve — sem avisar o parceiro outra vez.
  Corre a ação REAL denunciaNotaProcedente sobre o banco falso (harness e1273-harness: só as bordas são dublês).
  Roda: node --test src/lib/parceiros/e1273-denuncia-nota.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/parceiros/e1273-harness/loader.mjs"));

const TEXTO = "Obrigado pela denúncia. Conferimos e o selo de nota fiscal foi retirado do perfil deste parceiro.";
const EQUIPE = "22222222-2222-4222-8222-222222222222";
const PARC = "33333333-3333-4333-8333-333333333333";
const DONO_PARC = "44444444-4444-4444-8444-444444444444";
const CH1 = "11111111-1111-4111-8111-111111111111";
const CH2 = "55555555-5555-4555-8555-555555555555";

const chamado = (id: string) => ({ id, categoria: "nota_parceiro", contexto_tipo: "parceiro", contexto_id: PARC, status: "aberto", resolvido_em: null });

function montar(seloJaRetirado = false) {
  const db = criarBanco({
    chamados: [chamado(CH1), chamado(CH2)],
    chamado_eventos: [],
    chamado_mensagens: [],
    parceiros: [
      {
        id: PARC,
        user_id: DONO_PARC,
        tipo_pessoa: "pj",
        emite_nota: !seloJaRetirado,
        nota_selo_removido_em: seloJaRetirado ? "2026-11-30T10:00:00.000Z" : null,
        nota_selo_motivo: null,
      },
    ],
    profiles: [{ id: DONO_PARC, email: "parceiro@x.test", full_name: "Parceiro", notif_email: true }],
  });
  const g = globalThis as Record<string, unknown>;
  g.__e1273Admin = db.admin;
  g.__e1273Equipe = EQUIPE;
  g.__e1273Respostas = [];
  g.__e1273Avisos = [];
  return { db, g };
}

const carregar = async () => (await import("./admin-actions.ts")) as unknown as { denunciaNotaProcedente: (id: string) => Promise<{ ok: boolean }> };

test("a primeira denúncia: uma resposta visível com o texto, depois resolvido; o parceiro é avisado uma vez", async () => {
  const { db, g } = montar();
  const { denunciaNotaProcedente } = await carregar();
  assert.deepEqual(await denunciaNotaProcedente(CH1), { ok: true, valor: null });
  assert.deepEqual(g.__e1273Respostas, [{ id: CH1, texto: TEXTO, interno: false }]);
  const ch1 = db.banco.chamados.find((c) => c.id === CH1)!;
  assert.equal(ch1.status, "resolvido", "resolve DEPOIS da resposta (a resposta deixaria aguardando_usuario)");
  assert.ok(ch1.resolvido_em);
  assert.equal(db.banco.parceiros[0].emite_nota, false);
  assert.equal((g.__e1273Avisos as unknown[]).length, 1);
  assert.equal(db.banco.chamados.find((c) => c.id === CH2)!.status, "aberto", "o outro chamado não mexe");
});

test("a segunda denúncia (selo já retirado): a mesma resposta, resolvido; o parceiro NÃO é avisado outra vez", async () => {
  const { db, g } = montar();
  const { denunciaNotaProcedente } = await carregar();
  await denunciaNotaProcedente(CH1);
  assert.deepEqual(await denunciaNotaProcedente(CH2), { ok: true, valor: null });
  assert.deepEqual(g.__e1273Respostas, [
    { id: CH1, texto: TEXTO, interno: false },
    { id: CH2, texto: TEXTO, interno: false },
  ]);
  for (const id of [CH1, CH2]) assert.equal(db.banco.chamados.find((c) => c.id === id)!.status, "resolvido", id);
  assert.equal((g.__e1273Avisos as unknown[]).length, 1, "um aviso ao parceiro, só da primeira");
  assert.equal(db.banco.chamado_mensagens.filter((m) => m.chamado_id === CH2 && m.interno === false).length, 1);
});

test("o selo já retirado antes (sem primeira denúncia nesta corrida): responde, resolve, não avisa", async () => {
  const { db, g } = montar(true);
  const { denunciaNotaProcedente } = await carregar();
  assert.deepEqual(await denunciaNotaProcedente(CH2), { ok: true, valor: null });
  assert.deepEqual(g.__e1273Respostas, [{ id: CH2, texto: TEXTO, interno: false }]);
  assert.equal(db.banco.chamados.find((c) => c.id === CH2)!.status, "resolvido");
  assert.equal((g.__e1273Avisos as unknown[]).length, 0);
});

test("chamado que não é denúncia de nota: recusa, sem resposta nem resolução", async () => {
  const { db, g } = montar();
  db.banco.chamados[0].categoria = "outro";
  const { denunciaNotaProcedente } = await carregar();
  assert.equal((await denunciaNotaProcedente(CH1)).ok, false);
  assert.deepEqual(g.__e1273Respostas, []);
  assert.equal(db.banco.chamados[0].status, "aberto");
});

// ORDEM-DUET 1583 (cuidado do coordenador): resolve SÓ se a resposta gravou — na primeira e na segunda denúncia.
test("com a resposta a falhar ao gravar: o selo sai (uma vez), mas nenhum dos chamados resolve", async () => {
  const { db, g } = montar();
  const { denunciaNotaProcedente } = await carregar();
  g.__e1273RespostaFalha = true;
  try {
    await denunciaNotaProcedente(CH1);
    await denunciaNotaProcedente(CH2);
  } finally {
    delete g.__e1273RespostaFalha;
  }
  assert.equal(db.banco.parceiros[0].emite_nota, false, "o selo sai na mesma");
  assert.equal((g.__e1273Avisos as unknown[]).length, 1);
  for (const id of [CH1, CH2]) assert.equal(db.banco.chamados.find((c) => c.id === id)!.status, "aberto", id);
  assert.equal(db.banco.chamado_eventos.filter((e) => e.para === "resolvido").length, 0);
});
