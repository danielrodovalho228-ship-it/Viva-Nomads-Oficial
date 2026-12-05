import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { faqPageCidade, perguntasCidade } from "./anuncio-cidade.ts";
import { semFraseDaCaucao } from "../varredura-texto.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

// ASSERÇÃO ALTERADA (E1326, coordenador 04/12): os 3 testes de ofertaDoAnuncio (#9f68d9d3 e E98-A) saíram com a função.
// A oferta do anúncio passou para marcacaoDoAnuncio (Offer → imóvel; endereço só cidade/estado/país, sem bairro; sem
// availability; leaseLength em vez de eligibleDuration) e as mesmas garantias — total do mês, contas medidas fora,
// 180 dias sem máximo, sem endereço nem coordenada — estão em src/lib/seo/e1326-marcacao-anuncio.test.ts.

test("#9f68d9d3: FAQPage da cidade usa as perguntas da tela e respeita o vocabulário público", () => {
  const faq = faqPageCidade("Uberlândia");
  assert.equal(faq["@type"], "FAQPage");
  assert.deepEqual(faq.mainEntity.map((q) => q.name), perguntasCidade("Uberlândia").map((p) => p.pergunta));
  const texto = JSON.stringify(faq);
  assert.match(texto, /30 a 180 dias/);
  // ORDEM-DUET-1813 (texto 7): "caução" em minúscula na resposta da garantia.
  assert.match(texto, /A garantia é a caução/);
  // ORDEM-1786 P2: só a frase da regra fixa da caução (exceção nomeada E1119) sai antes da varredura.
  assert.doesNotMatch(semFraseDaCaucao(texto), /alugu|comiss|corretag|intermedia|vistoria|temporada|art\. ?48/i);
});

test("a página da cidade e o JSON-LD do anúncio usam os construtores", () => {
  const cidade = ler("src/app/(public)/cidades/[cidade]/page.tsx");
  assert.match(cidade, /<JsonLd dados=\{faqPageCidade\(name\)\} \/>/);
  // ASSERÇÃO ALTERADA (E1326): o JSON-LD do anúncio sai de marcacaoDoAnuncio (antes, ofertaDoAnuncio).
  assert.match(ler("src/components/seo/property-json-ld.tsx"), /marcacaoDoAnuncio\(SITE_URL, property, donoTeste\)/);
});

test("E84 (micro): todo FAQPage tem nome em português (sem ele, o rótulo padrão é 'Frequently Asked Questions')", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const raiz = new URL("../../", import.meta.url).pathname;
  const arquivos = (d: string): string[] =>
    readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? arquivos(join(d, n)) : /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [join(d, n)] : []));
  const semNome: string[] = [];
  for (const f of arquivos(raiz)) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(/"@type": "FAQPage"/g)) {
      const bloco = s.slice(m.index, m.index! + 400);
      if (!/\bname: [`"]Perguntas frequentes|\bname: nome\b/.test(bloco) || !/inLanguage: "pt-BR"/.test(bloco)) semNome.push(f.replace(raiz, ""));
    }
  }
  assert.deepEqual(semNome, []);
  assert.equal(faqPageCidade("Uberlândia").name, "Perguntas frequentes · Uberlândia");
});
