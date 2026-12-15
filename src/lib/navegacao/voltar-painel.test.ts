import { test } from "node:test";
import assert from "node:assert/strict";
import { painelMostraVoltar } from "./voltar-painel.ts";

test("E720: telas internas sem voltar próprio mostram o voltar do painel", () => {
  // Asserção alterada (E1391, 11/12): "/dashboard/pedidos" saiu da lista — é aba do pedido de moradia, sem o voltar (D13).
  // Asserção alterada (E1421, ordem 2397): /dashboard/imoveis, /visitas, /contratos e /mensagens são telas de aba — saíram
  // daqui (sem o voltar; a trava está em e1421-abas-sem-voltar-nomes-iguais.test.ts). Ficam as telas internas de verdade.
  for (const p of ["/dashboard/imoveis/x/desempenho", "/dashboard/orcamentos/nova", "/dashboard/conta"]) {
    assert.equal(painelMostraVoltar(p), true, p);
  }
});

test("E720: início, equipe e telas com voltar próprio não duplicam", () => {
  for (const p of ["/dashboard", "/admin/usuarios", "/dashboard/qa/emails", "/dashboard/conta/perfil", "/dashboard/notificacoes", "/dashboard/verificacao", "/dashboard/fechamento", "/dashboard/estadia/abc", "/dashboard/visitas/abc", "/dashboard/contratos/abc/ficha", "/dashboard/leads/abc", "/dashboard/imoveis/novo", "/dashboard/imoveis/x/editar", "/dashboard/parceiro/avaliacao/x", "/dashboard/parceiro/avaliacao", "/dashboard/avaliacoes"]) { // E782: Avaliações traz a seta junto do título
    assert.equal(painelMostraVoltar(p), false, p);
  }
});
