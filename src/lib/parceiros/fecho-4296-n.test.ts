/*
  Fecho da Pista 3 (mordida do delta do PR 4296, cabeça 8b72ef138): F-N reescrito com a correção da ORDEM-DUET 1579.
  A corrida — outra denúncia tira o selo entre a leitura e a escrita (o update com nota_selo_removido_em IS NULL não
  apanha nada) — é o caminho do selo já retirado: responde ao denunciante com o texto, resolve e NÃO avisa o parceiro.
  Antes deste fecho, esse caminho só era preso por uma leitura estática; aqui corre a ação REAL sobre o banco falso.
  Roda: node --test src/lib/parceiros/fecho-4296-n.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";

register(pathToFileURL("src/lib/parceiros/e1273-harness/loader.mjs"));

const TEXTO = "Obrigado pela denúncia. Conferimos e o selo de nota fiscal foi retirado do perfil deste parceiro.";
const PARC = "33333333-3333-4333-8333-333333333333";
const CH = "11111111-1111-4111-8111-111111111111";

test("F-N: na corrida (o selo sai por outra denúncia entre a leitura e a escrita) — responde, resolve, não avisa o parceiro", async () => {
  const db = criarBanco({
    chamados: [{ id: CH, categoria: "nota_parceiro", contexto_tipo: "parceiro", contexto_id: PARC, status: "aberto", resolvido_em: null }],
    chamado_eventos: [],
    chamado_mensagens: [],
    parceiros: [{ id: PARC, user_id: "44444444-4444-4444-8444-444444444444", tipo_pessoa: "pj", emite_nota: true, nota_selo_removido_em: null, nota_selo_motivo: null }],
    profiles: [{ id: "44444444-4444-4444-8444-444444444444", email: "parceiro@x.test", full_name: "Parceiro", notif_email: true }],
  });
  // A outra denúncia: tira o selo logo antes do nosso update.
  db.antesDe("parceiros", "update", (b) => Object.assign(b.parceiros[0], { emite_nota: false, nota_selo_removido_em: "2026-12-01T12:00:00.000Z" }));
  const g = globalThis as Record<string, unknown>;
  Object.assign(g, { __e1273Admin: db.admin, __e1273Equipe: "22222222-2222-4222-8222-222222222222", __e1273Respostas: [], __e1273Avisos: [] });
  const { denunciaNotaProcedente } = (await import("./admin-actions.ts")) as unknown as { denunciaNotaProcedente: (id: string) => Promise<unknown> };
  assert.deepEqual(await denunciaNotaProcedente(CH), { ok: true, valor: null });
  assert.equal(db.banco.parceiros[0].nota_selo_removido_em, "2026-12-01T12:00:00.000Z", "a corrida aconteceu: o selo saiu pela outra denúncia");
  assert.deepEqual(g.__e1273Respostas, [{ id: CH, texto: TEXTO, interno: false }]);
  assert.equal(db.banco.chamados[0].status, "resolvido");
  assert.equal((g.__e1273Avisos as unknown[]).length, 0, "o parceiro não é avisado por esta");
  assert.equal(db.banco.chamado_eventos.filter((e) => e.acao === "denuncia_procedente").length, 0, "o selo não saiu por esta");
});
