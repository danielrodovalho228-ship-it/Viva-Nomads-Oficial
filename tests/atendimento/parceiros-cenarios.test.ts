// ORDEM-DUET-534 (Gerente, 22/11/2026): a última faixa PUBLICADA passa de "16 ou mais" / "16+" a "16–19" (a partir de 20, a linha de carteiras, sem percentual). As asserções deste arquivo que cobravam "16 ou mais" foram ajustadas por essa decisão; o cálculo não mudou.
/*
  Cenários de teste do atendimento sobre PARCEIROS (ordem 7b7eaca9).
  Separados dos 14 cenários da Viva (o painel do admin mostra "12 de 14"):
  conferem que cada pergunta acha o artigo certo e que o prompt traz os fatos.
  Roda: node --test tests/atendimento/parceiros-cenarios.test.ts
  Asserções alteradas pelo prompt 078 (Daniel, 16/11/2026): o artigo "como virar parceiro" e o prompt da Viva não citam mais o Plano
  Gestor — trazem a linha das carteiras ("Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva."); a escada
  vem por extenso ("1–2 = 12%, … 16–19 = 6%", antes "12/10/8/6%"); o menor percentual citado é "até 6%" (antes 4%, o do Gestor).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { buscarFaq, FAQ } from "../../src/lib/atendimento/faq.ts";
import { SYSTEM_VIVA } from "../../src/lib/atendimento/viva-prompt.ts";

const PROIBIDAS = /apartamentos?|comiss[ãa]o|corretagem|intermedia[çc][ãa]o|aluguel|aluguéis/i;

const CASOS: { pergunta: string; artigo: string; resposta: RegExp[]; naoDiz?: RegExp }[] = [
  // 078 (Daniel, 16/11/2026): antes a resposta TINHA /Plano Gestor/ ("gestores de imóveis pelo Plano Gestor"); agora traz a linha das
  // carteiras e a escada por extenso, e NÃO cita o plano nem taxa abaixo da escada (naoDiz).
  {
    pergunta: "Como virar parceiro da Viva?",
    artigo: "como-virar-parceiro",
    // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): antes /Fotografia/ e /Uma conta só/ (serviços e
    // modo parceiro); agora a resposta remete à entrada do avaliador.
    resposta: [/\/parceiros\/avaliadores/, /CPF/, /CNPJ/, /\/empresas/, /Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva\./, /a taxa de serviço cai com o volume \(1–2 = 12%, 3–5 = 10%, 6–15 = 8%, 16–19 = 6%\)/],
    naoDiz: /Plano Gestor|(?<![\d,.])4\s?%/,
  },
  // Asserção alterada (E1368, 09/12): antes [/Quero ser parceiro/, /link para ativar a página/] (o modo parceiro de serviços).
  { pergunta: "Como ativar o modo parceiro na minha conta?", artigo: "como-virar-parceiro", resposta: [/\/parceiros\/avaliadores/] },
  // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): saíram os três casos do artigo "taxa-parceria"
  // ("Qual é a taxa de parceria?", "A Viva fica com o dinheiro do serviço do fotógrafo?", "Quando o parceiro vê o contato
  // do proprietário?"): o artigo saiu da Central. O teste abaixo cobra que nenhuma resposta fala da taxa dos parceiros.
  // Asserção alterada (E1368, 09/12): antes também /Uberlândia \(MG\)/ e /CEP/ (a busca em /parceiros/buscar e /parceiros/fotografos,
  // que saiu da resposta: fotografia é serviço, fora do lançamento).
  { pergunta: "Quero contratar um fotógrafo para o meu imóvel", artigo: "contratar-fotografo", resposta: [/Quer um fotógrafo profissional\?/], naoDiz: /\/parceiros/ },
];

test("E1368: as perguntas sobre a taxa dos parceiros não acham resposta que descreva esse modelo", () => {
  for (const q of ["Qual é a taxa de parceria?", "A Viva fica com o dinheiro do serviço do fotógrafo?", "Quando o parceiro vê o contato do proprietário?"]) {
    for (const r of buscarFaq(q)) assert.doesNotMatch(r.resposta, /sobre o valor do serviço|vai direto para o parceiro/, `${q} → ${r.id}`);
  }
});

for (const c of CASOS) {
  test(`parceiros: "${c.pergunta}" acha o artigo ${c.artigo}`, () => {
    const achados = buscarFaq(c.pergunta);
    assert.equal(achados[0]?.id, c.artigo, `primeiro resultado: ${achados[0]?.id}`);
    const texto = achados[0]!.resposta;
    for (const re of c.resposta) assert.match(texto, re);
    if (c.naoDiz) assert.doesNotMatch(texto, c.naoDiz);
    assert.doesNotMatch(texto, PROIBIDAS);
  });
}

test("parceiros: o prompt da Viva traz tipos, modos, taxa de serviço de 10%, aceite e começo por Uberlândia", () => {
  // 078 (Daniel, 16/11/2026): antes os dois últimos eram /Plano Gestor/ e /12\/10\/8\/6%/ — o prompt traz a linha das carteiras e a
  // escada por extenso, lida da regra.
  // Asserção alterada (E1368, decisão do Daniel 09/12; Gerente 09/12): o chat deixou de explicar a parceria de serviços;
  // saem /Categorias abertas/, /Uma conta só/ e /Uberlândia \(MG\)/ (busca de fotógrafos), que agora NÃO podem aparecer.
  assert.doesNotMatch(SYSTEM_VIVA, /Categorias abertas|Uma conta só|Uberlândia \(MG\)/);
  // Asserção alterada (E1368, Gerente 09/12): o artigo da taxa dos parceiros saiu; /10% sobre o valor do serviço/ e
  // /contato direto do proprietário não é trocado/ (do parceiro) agora NÃO podem aparecer.
  assert.doesNotMatch(SYSTEM_VIVA, /10% sobre o valor do serviço|contato direto do proprietário não é trocado/);
  for (const re of [
    /Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva\./,
    /a taxa de serviço cai com o volume \(1–2 = 12%, 3–5 = 10%, 6–15 = 8%, 16–19 = 6%\)/,
  ]) {
    assert.match(SYSTEM_VIVA, re);
  }
  // 078 (Daniel, 16/11/2026): antes "o menor percentual citado é o do Plano Gestor (4%); 'até 6%' saiu" (doesNotMatch /até 6%/).
  // Inverteu: o menor percentual citado é "até 6%", e o prompt não cita o Plano Gestor nem 4%.
  // Asserção alterada (varredura pública de 12/12/2026: o eixo da escada dito com todas as letras, imóveis ATIVOS (faixaPorImoveisAtivos)): antes /menor a taxa \(até 6%\)/.
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes /de 12% a 6% sobre o valor total do contrato fechado, pela faixa de imóveis ativos/.
  assert.match(SYSTEM_VIVA, /de 12% a 6% sobre o valor mensal × os meses do período, pela faixa de imóveis ativos, uma vez por contrato e uma vez por renovação/);
  assert.doesNotMatch(SYSTEM_VIVA, /Plano Gestor|até 4%|(?<![\d,.])4\s?%/);
  assert.doesNotMatch(SYSTEM_VIVA, /R\$ ?(40|60|80)(?![\d.,])/, "a taxa fixa dos fotógrafos saiu");
  assert.doesNotMatch(SYSTEM_VIVA, /todo o Brasil/i);
});

test("parceiros: os três artigos novos existem uma vez só e não prometem o que a Viva não faz", () => {
  // Asserção alterada (E1368, Gerente 09/12): "taxa-parceria" saiu da Central; ficam os outros dois, e ele não existe.
  assert.equal(FAQ.some((f) => f.id === "taxa-parceria"), false);
  for (const id of ["como-virar-parceiro", "contratar-fotografo"]) {
    assert.equal(FAQ.filter((f) => f.id === id).length, 1, id);
  }
  const todas = FAQ.filter((f) => ["como-virar-parceiro", "contratar-fotografo"].includes(f.id)).map((f) => f.resposta).join(" ");
  assert.doesNotMatch(todas, /garantimos|garantido|aceito onde o Airbnb/i);
});
