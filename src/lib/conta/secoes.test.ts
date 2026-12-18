/*
  A1 — a Conta em oito telas: ordem do desenho, seção pela rota (com os endereços antigos) e as âncoras da página longa.
  Roda: node --test src/lib/conta/secoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { SECOES_CONTA, destinoDaAncora, itemDaSecao, secaoDaRota } from "./secoes.ts";

test("oito seções na ordem do NAV-A (24/10), cada uma com a sua rota e uma descrição curta", () => {
  // Asserção alterada (cura da casca da Conta, SEQ-1): entram no fim as três secções do menu único com o nome
  // do mockup (Taxas e pagamentos, Documentos e verificação, Dados fiscais), com a rota /dashboard/conta/<id>.
  assert.deepEqual(
    SECOES_CONTA.map((s) => s.rotulo),
    ["Perfil", "Como você usa a Viva", "Avaliações", "Dados", "Privacidade", "Segurança e verificações", "Notificações", "Pagamentos", "Ajuda", "Taxas e pagamentos", "Documentos", "Dados fiscais"], // asserção alterada (§34, PR de textos, 17/12): "Documentos e verificação" passa a "Documentos"
  );
  for (const s of SECOES_CONTA) {
    // E176 (parte 2): Notificações é a página única do sino.
    // E679: Avaliações também é uma página única, o painel unificado (um nome, um destino).
    const unica: Record<string, string> = { notificacoes: "/dashboard/notificacoes", avaliacoes: "/dashboard/avaliacoes" };
    assert.equal(s.href, unica[s.id] ?? `/dashboard/conta/${s.id}`);
    assert.ok(s.descricao.length > 0 && s.descricao.length <= 60, s.id);
  }
  assert.equal(itemDaSecao("dados").rotulo, "Dados");
});

test("seção pela rota: /dashboard/conta é Perfil; endereços antigos caem na seção nova; o resto é null", () => {
  assert.equal(secaoDaRota("/dashboard/conta"), "perfil");
  assert.equal(secaoDaRota("/dashboard/conta/"), "perfil");
  assert.equal(secaoDaRota("/dashboard/conta/notificacoes?x=1"), "notificacoes");
  assert.equal(secaoDaRota("/dashboard/conta/seguranca"), "seguranca");
  assert.equal(secaoDaRota("/dashboard/notificacoes"), "notificacoes");
  assert.equal(secaoDaRota("/dashboard/conta/excluir"), "privacidade");
  assert.equal(secaoDaRota("/dashboard/conta/perfil-publico"), null);
  assert.equal(secaoDaRota("/dashboard/conta/dados/x"), null);
  assert.equal(secaoDaRota("/dashboard"), null);
});

test("âncoras da página longa levam à tela nova (mantendo a busca e a âncora que ainda existe)", () => {
  assert.equal(destinoDaAncora("#confianca"), "/dashboard/conta/seguranca");
  assert.equal(destinoDaAncora("#confianca", "?linkedin=conectado"), "/dashboard/conta/seguranca?linkedin=conectado");
  assert.equal(destinoDaAncora("#documento"), "/dashboard/conta/dados#documento");
  assert.equal(destinoDaAncora("celular"), "/dashboard/conta/dados#celular");
  assert.equal(destinoDaAncora("#sair-da-viva"), "/dashboard/conta/excluir");
  assert.equal(destinoDaAncora("#perfil-publico"), "/dashboard/conta/perfil");
  assert.equal(destinoDaAncora(""), null);
  assert.equal(destinoDaAncora("#qualquer"), null);
});
