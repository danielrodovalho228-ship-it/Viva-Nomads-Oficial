// ORDEM-DUET-534 (Gerente, 22/11/2026): a última faixa PUBLICADA passa de "16 ou mais" / "16+" a "16–19" (a partir de 20, a linha de carteiras, sem percentual). As asserções deste arquivo que cobravam "16 ou mais" foram ajustadas por essa decisão; o cálculo não mudou.
/*
  Asserções alteradas pelo prompt 078 (Daniel, 16/11/2026): a menor taxa citada pela Viva é "até 6%" (16–19 imóveis);
  "até 4%" (o Plano Gestor, que deixou de ser oferta pública) passou a ser o texto proibido.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { fontes, SYSTEM_VIVA } from "./viva-prompt.ts";
import { FAQ } from "./faq.ts";

test("a Viva sabe explicar como virar parceiro, com os links certos", () => {
  const f = fontes();
  // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): antes as fontes traziam /parceiros/fotografos e
  // /parceiros (serviços); agora a entrada do avaliador, e nenhum dos dois.
  for (const link of ["/parceiros/avaliadores", "/empresas", "/auth"]) {
    assert.ok(f.includes(link), `fontes sem ${link}`);
  }
  assert.doesNotMatch(f, /\/parceiros\/fotografos|\/parceiros(?![\w/-])/);
  const p = FAQ.find((x) => x.id === "como-virar-parceiro");
  assert.ok(p, "FAQ sem a pergunta de parceiro");
  // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): antes /Fotografia/ e "Empresa que quer ser
  // parceira … /parceiros"; agora a parceria aberta é a do avaliador, em /parceiros/avaliadores, sem serviços.
  assert.match(p.resposta, /parceria aberta é a de avaliador credenciado[^.]*\/parceiros\/avaliadores/);
  assert.doesNotMatch(p.resposta, /Fotografia|Empresa que quer ser parceira/);
  assert.match(p.resposta, /Empresa que quer moradia para funcionários: \/empresas/);
  assert.match(p.resposta, /imóveis mobiliados/);
  assert.doesNotMatch(p.resposta, /apartamentos?|comiss[ãa]o|corretagem|intermedia[çc][ãa]o|aluguel/i);
});

test("E564/078: a faixa menor citada é até 6% (16–19 imóveis), nunca mais 'até 4%' (o Plano Gestor saiu)", () => {
  // 078 (Daniel, 16/11/2026): a menor taxa da escada pública voltou a ser 6% (antes /menor a taxa \(até 4%\)/).
  // Asserção alterada (varredura pública de 12/12/2026: o eixo da escada dito com todas as letras, imóveis ATIVOS (faixaPorImoveisAtivos)): antes /menor a taxa \(até 6%\)/; a menor taxa continua 6%, agora "de 12% a 6% … pela faixa de imóveis ativos".
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes /de 12% a 6% sobre o valor total do contrato fechado, pela faixa de imóveis ativos/.
  assert.match(SYSTEM_VIVA, /de 12% a 6% sobre o valor mensal × os meses do período, pela faixa de imóveis ativos, uma vez por contrato e uma vez por renovação/);
  // 078 (Daniel, 16/11/2026): o proibido inverteu — antes era "até 6%"; agora é "até 4%" (a taxa do Plano Gestor, que saiu).
  assert.doesNotMatch(SYSTEM_VIVA, /até 4%/);
});
