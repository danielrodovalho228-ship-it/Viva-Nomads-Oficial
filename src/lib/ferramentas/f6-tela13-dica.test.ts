/*
  E1471 F6+, tela 13 do mockup (Desempenho do anúncio): a dica do fim da tela, tirada das ações reais da nota de
  qualidade (acoesDaNota, a mesma do detalhe). A do mockup fala em "subir do Essencial", mas a nota e a ordem nunca
  leem o plano (ranking/ordem.test.ts, GUARDA): a dica diz só o que pesa de fato. Sem casa abaixo de Boa, sem dica.
  Roda: node --test src/lib/ferramentas/f6-tela13-dica.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dicaDoDesempenho } from "./desempenho-tela.ts";
import { SEM_ESTIMATIVA } from "../anuncio/desempenho.ts";

const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/ferramentas/desempenho-do-anuncio/page.tsx", import.meta.url), "utf8");
const acao = (texto: string, pontos: number) => ({ codigo: "x", texto, pontos });

test("D1: a casa de nota mais baixa abaixo de Boa, com a ação que mais pesa", () => {
  const d = dicaDoDesempenho([
    { titulo: "Casa Tibery", nota: 82, acoes: [acao("Confirme o calendário", 3)] },
    { titulo: "Casa Lago", nota: 61, acoes: [acao("Responda as conversas", 5)] },
    { titulo: "Apto Centro", nota: 55, acoes: [acao("Fotografe mais cômodos diferentes", 4), acao("Complete as regras da casa", 2)] },
  ]);
  // ASSERÇÃO ALTERADA (ao trazer a main: E1488-4, Gerente 14/12 — o destino chama-se "Anúncios").
  assert.equal(d, "A nota de Apto Centro está Média: fotografe mais cômodos diferentes é o que mais pesa nela agora (+4 na nota). Veja em Anúncios.");
  assert.doesNotMatch(d!, SEM_ESTIMATIVA);
  assert.doesNotMatch(d!, /Essencial|plano/);
});

test("D2: sem casa abaixo de Boa, sem ação ou sem nota lida, não há dica", () => {
  assert.equal(dicaDoDesempenho([{ titulo: "A", nota: 70, acoes: [acao("x", 1)] }]), null);
  assert.equal(dicaDoDesempenho([{ titulo: "A", nota: 30, acoes: [] }]), null);
  assert.equal(dicaDoDesempenho([{ titulo: "A", nota: null, acoes: [acao("x", 1)] }]), null);
  // ASSERÇÃO ALTERADA (ao trazer a main: E1488-4, Gerente 14/12 — o destino chama-se "Anúncios").
  assert.equal(dicaDoDesempenho([{ titulo: "B", nota: 12, acoes: [acao("Cadastre o endereço exato", 6)] }]), "A nota de B está Baixa: cadastre o endereço exato é o que mais pesa nela agora (+6 na nota). Veja em Anúncios.");
});

test("D3: a página mostra a dica dos painéis lidos, antes do botão Ver em Anúncios", () => {
  assert.match(PAGINA, /dicaDoDesempenho\(/);
  assert.match(PAGINA, /data-testid="desempenho-dica"/);
  assert.ok(PAGINA.indexOf('data-testid="desempenho-dica"') < PAGINA.indexOf("{CTA_DESEMPENHO}"));
});
