/*
  E1368 (resíduo, ordem do Gerente de 09/12): a Viva não oferece serviços nem parceiros de manutenção — a manutenção é do
  proprietário. Dois textos que ainda diziam o contrário:
    1. a secção Manutenção do anúncio (ube-001 e todos: SE_O_PRAZO_VENCER, que também entra na resposta da Central de
       Ajuda) dizia que o morador "pode chamar um parceiro de manutenção pela própria ordem";
    2. o cartão "Para proprietários" da Central de Ajuda tinha o resumo "Anunciar, taxa de serviço, publicação e parceiros"
       (no lançamento, a única parceria pública é a do avaliador, com o seu próprio sítio).
  Roda: node --test src/lib/e1368-residuo-manutencao-e-ajuda.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { SE_O_PRAZO_VENCER, frasePrazosManutencao } from "../config/atendimento.ts";
import { textoCompromissoManutencao } from "./conforto/exibicao.ts";
import { FAQ } from "./atendimento/faq.ts";
import { TEMAS_AJUDA } from "./ajuda/temas.ts";

const PARCEIRO = /parceir|pela própria ordem|pela ordem/i;

test("E1368 manutenção: sem parceiro de manutenção nem 'pela própria ordem' — quem resolve é o proprietário", () => {
  assert.equal(SE_O_PRAZO_VENCER, "Se o prazo de solução vencer, você é avisado e a solução continua com o proprietário; soluções fora do prazo repetidas tiram o selo do anúncio");
  for (const [onde, texto] of [
    ["secção Manutenção do anúncio", textoCompromissoManutencao()],
    ["Central de Ajuda (prazos)", frasePrazosManutencao()],
    ["FAQ 'Algo quebrou no imóvel'", FAQ.find((f) => f.id === "manutencao")!.resposta],
  ] as const) {
    assert.doesNotMatch(texto, PARCEIRO, onde);
    assert.match(texto, /proprietário/, `${onde}: quem resolve é o proprietário`);
  }
});

test("E1368 Central de Ajuda: o cartão 'Para proprietários' sem 'e parceiros'", () => {
  const prop = TEMAS_AJUDA.find((t) => t.id === "proprietarios")!;
  assert.equal(prop.resumo, "Anunciar, taxa de serviço e publicação");
  assert.doesNotMatch(prop.resumo, /parceir/i);
});
