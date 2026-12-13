import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pagina = readFileSync("src/app/(public)/para-proprietarios/page.tsx", "utf8");

// C7 (QA, 07/11): no celular o banner tinha 15 linhas de texto antes do botão; "Anunciar meu imóvel" ficava atrás da
// navegação de baixo (390 × 844) e 221 px abaixo da dobra (360 × 640). O mockup tem texto curto + botão logo abaixo.
// A ação principal vem logo depois do primeiro parágrafo; a frase da taxa (texto igual) desce para depois do botão.
test("o botão 'Anunciar meu imóvel' vem antes do parágrafo da taxa de serviço no banner", () => {
  const botao = pagina.indexOf("Anunciar meu imóvel");
  const taxa = pagina.indexOf("Anuncie de graça.");
  // ASSERÇÃO ALTERADA (corte de textos, coordenador 04/12): o 1.º parágrafo passou a "Estadias de 30 a 180 dias…".
  const primeiro = pagina.indexOf("Estadias de 30 a 180 dias, com contrato digital");
  assert.ok(primeiro > 0 && botao > primeiro, "o botão vem depois do 1º parágrafo");
  assert.ok(taxa > botao, "a frase da taxa vem depois do botão");
});

test("a frase da taxa segue dentro do banner, com o texto de sempre", () => {
  const banner = pagina.slice(pagina.indexOf("<BannerTopo"), pagina.indexOf("</BannerTopo>"));
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes /taxa de serviço da Viva é de \{TAXA_MAIOR\}/ (12% como taxa geral; agora vai de 12% a 6% pelos imóveis ativos).
  assert.match(banner, /Anuncie de graça\.[\s\S]{0,200}taxa de serviço da Viva vai de \{TAXA_MAIOR\} a \{TAXA_MENOR_TEXTO\}/);
  assert.match(banner, /Sem mensalidade/);
});
