// Menu telas 5 e 12: os documentos das casas, ao lado da identidade, em Segurança e verificações.
import { test } from "node:test";
import assert from "node:assert/strict";
import { documentosDasCasas, TEXTO_POR_QUE_DOCUMENTO } from "./documentos-das-casas.ts";

const casa = (id: string, title: string | null) => ({ id, title });
const linha = (property_id: string, document_status: string) => ({ property_id, document_status });

test("DC-1 cada casa com o estado do documento que vale; o que falta vem primeiro", () => {
  const r = documentosDasCasas(
    [casa("a", "Casa do Tibery"), casa("b", "Casa de Santa Mônica"), casa("c", "Apto Centro"), casa("d", "Loft")],
    // da mais recente para a mais antiga: em "a" o envio novo recusado não derruba o aprovado (E-DOC-VIGENTE); em "c" vale o
    // envio mais novo (em análise), não o recusado de antes
    [linha("a", "rejected"), linha("a", "approved"), linha("c", "pending"), linha("c", "rejected"), linha("d", "rejected")],
  );
  assert.deepEqual(
    r.map((x) => [x.id, x.titulo, x.estado, x.rotulo, x.detalhe]),
    [
      ["b", "Casa de Santa Mônica", "falta", "Falta enviar", "o cadastro pede este documento para seguir"],
      ["d", "Loft", "corrigir", "Corrigir", "o documento voltou com um motivo; envie um novo"],
      ["c", "Apto Centro", "analise", "Em análise", "recebido, em conferência pela Viva"],
      ["a", "Casa do Tibery", "ok", "Em dia", "recebido e conferido"],
    ],
  );
  assert.equal(r[0].href, "/dashboard/imoveis/b/editar");
});

test("DC-2 casa sem título e sem casas", () => {
  assert.equal(documentosDasCasas([casa("x", null)], [])[0].titulo, "Casa sem título");
  assert.deepEqual(documentosDasCasas([], [linha("x", "approved")]), []);
});

test("DC-3 o porquê", () => {
  assert.equal(TEXTO_POR_QUE_DOCUMENTO, "O documento da casa prova que você pode anunciar aquela casa.");
});
