/* Roda: node --test src/lib/h12-escada-legivel.test.ts
  H12 (ORDEM-DUET-1971) — na página de proprietários, a frase da taxa deixa de juntar as quatro faixas numa cadeia de
  pontos médios ("1–2 imóveis: 12% · 3–5 imóveis: 10% · …"). Passa a uma lista, uma faixa por linha, lida da MESMA regra
  (FAIXAS_COMISSAO_PADRAO): os valores e as faixas não mudam. As outras superfícies (como-funciona, conta) seguem com a
  frase única; só a página de proprietários muda.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAIXAS_COMISSAO_PADRAO, INTRO_ESCADA_TAXAS, escadaTaxasItens, escadaTaxasTexto } from "./cobranca/regra.ts";
import { FRASE_ESCADA_TAXAS } from "../config/textos-regulados.ts";
import { TEXTO_CARTEIRAS } from "../config/planos.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const PP = fonteSemComentarios(readFileSync("src/app/(public)/para-proprietarios/page.tsx", "utf8"));

test("H1 o texto exacto novo: a abertura e as quatro faixas, uma por linha", () => {
  assert.equal(INTRO_ESCADA_TAXAS, "Quanto mais imóveis ativos, menor a taxa:");
  assert.deepEqual(escadaTaxasItens(), ["1–2 imóveis: 12%", "3–5 imóveis: 10%", "6–15 imóveis: 8%", "16–19 imóveis: 6%"]);
  for (const item of escadaTaxasItens()) assert.doesNotMatch(item, /·/, "nenhuma faixa leva ponto médio");
});

test("H2 os valores e as faixas não mudam: a lista é a mesma escada da frase única", () => {
  assert.equal(escadaTaxasItens().length, FAIXAS_COMISSAO_PADRAO.length);
  assert.equal(escadaTaxasItens().join(" · "), escadaTaxasTexto());
  assert.equal(FRASE_ESCADA_TAXAS, `${INTRO_ESCADA_TAXAS} ${escadaTaxasTexto()}. ${TEXTO_CARTEIRAS}`);
  // Muda a regra, muda a lista: nada digitado à mão.
  const outra = FAIXAS_COMISSAO_PADRAO.map((f) => (f.minImoveis === 1 ? { ...f, taxa: 0.11 } : f));
  assert.equal(escadaTaxasItens(outra)[0], "1–2 imóveis: 11%");
});

test("H3 a página de proprietários: abertura, lista das faixas, linha das carteiras e 'Sem mensalidade', sem a cadeia", () => {
  const i = PP.indexOf('data-testid="anunciar-taxa"');
  assert.ok(i > 0, "o bloco da taxa existe");
  const bloco = PP.slice(PP.lastIndexOf("<", i), PP.indexOf("</BannerTopo>"));
  assert.match(bloco, /^<div /, "o bloco é um <div> (a lista não pode ficar dentro de um <p>)");
  assert.match(
    bloco,
    // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes /…A taxa de serviço da Viva é de \{TAXA_MAIOR\} sobre o valor total do contrato fechado\. \{INTRO_ESCADA_TAXAS\}/.
    /<strong>Anuncie de graça\.<\/strong> A taxa de serviço da Viva vai de \{TAXA_MAIOR\} a \{TAXA_MENOR_TEXTO\} sobre o valor mensal × os meses do período, conforme os imóveis ativos do proprietário, uma vez por contrato e uma vez por renovação; a partir de 20 imóveis, a condição é negociada\. \{INTRO_ESCADA_TAXAS\}/,
  );
  assert.match(bloco, /<ul[^>]*data-testid="anunciar-taxa-faixas"[^>]*>\s*\{escadaTaxasItens\(\)\.map\(\(faixa\) => \(\s*<li key=\{faixa\}>\{faixa\}<\/li>\s*\)\)\}\s*<\/ul>/);
  assert.match(bloco, /\{TEXTO_CARTEIRAS\}/);
  assert.match(bloco, /Sem mensalidade/);
  assert.doesNotMatch(PP, /FRASE_ESCADA_TAXAS|escadaTaxasTexto/, "a cadeia com pontos médios sai da página");
  assert.doesNotMatch(bloco, /·/);
  // Asserção alterada (E1375, 10/12): condição do coordenador ao #4489 — a linha das carteiras fecha o bloco.
  // Ordem: abertura → lista → Sem mensalidade → carteiras.
  const [a, l, c, s] = ["{INTRO_ESCADA_TAXAS}", "anunciar-taxa-faixas", "{TEXTO_CARTEIRAS}", "Sem mensalidade"].map((x) => bloco.indexOf(x));
  assert.ok(a < l && l < s && s < c, "abertura, lista, Sem mensalidade, carteiras");
});

test("H4 as outras superfícies seguem com a frase única (só a página de proprietários muda)", () => {
  const cf = readFileSync("src/app/(public)/como-funciona/page.tsx", "utf8");
  assert.match(cf, /\{FRASE_ESCADA_TAXAS\}/);
});

/* ── ORDEM-DUET-1981, delta do 4402 (fugitivos Y4, Y6, Y14) ─────────────────────────────────────────────────────────────── */
const blocoDaTaxa = () => {
  const i = PP.indexOf('data-testid="anunciar-taxa"');
  return PP.slice(PP.lastIndexOf("<", i), PP.indexOf("</BannerTopo>"));
};

test("H5 (Y4) 'Sem mensalidade.' no ramo vivo: com a bandeira dos preços DESLIGADA a frase existe, inteira", () => {
  const bloco = blocoDaTaxa();
  // O ramo do `:` é o que a produção mostra (NEXT_PUBLIC_PRECOS_VISIVEL não é "1"). Antes, /Sem mensalidade/ achava a frase só
  // no ramo da bandeira ligada, e o ramo vivo podia ficar vazio.
  const m = bloco.match(/\{PRECOS_VISIVEL \? \(([\s\S]*?)\) : \(([\s\S]*?)\)\}/);
  assert.ok(m, "o bloco escolhe pela bandeira PRECOS_VISIVEL");
  // Asserção alterada (E1375, 10/12): a frase passa a ser a do coordenador (condição ao #4489).
  const FRASE = "Sem mensalidade: o cadastro é grátis e a taxa só é cobrada quando você aluga.";
  assert.equal(m[2].trim(), JSON.stringify(FRASE), "bandeira desligada: exatamente a frase do coordenador");
  assert.ok(m[1].includes(FRASE), "bandeira ligada: a mesma frase, com a ligação para os preços");
  assert.match(m[1], /href="\/precos"/);
});

test("H6 (Y6) a lista das faixas tem marcas e recuo (list-disc e pl-*), não é texto corrido", () => {
  const ul = blocoDaTaxa().match(/<ul[^>]*data-testid="anunciar-taxa-faixas"[^>]*>/)?.[0] ?? "";
  const cl = ul.match(/className="([^"]*)"/)?.[1] ?? "";
  assert.match(cl, /(?:^|\s)list-(?:disc|decimal)(?:\s|$)/, `marcas: "${cl}"`);
  assert.match(cl, /(?:^|\s)(?:pl|ps)-(?:\d+|\[[^\]]+\])(?:\s|$)/, `recuo: "${cl}"`);
  assert.doesNotMatch(cl, /(?:^|\s)(?:list-none|list-inside|pl-0|ps-0|-ml-\S+|flex|inline|contents|hidden)(?:\s|$)/, `nada que tire as marcas ou o recuo: "${cl}"`);
});

test("H7 (Y14) nenhum estilo em linha no bloco da taxa (style= na lista, nas faixas ou à volta) que desfaça a lista", () => {
  assert.doesNotMatch(blocoDaTaxa(), /\sstyle=/);
});
