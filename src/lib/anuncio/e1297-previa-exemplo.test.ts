/*
  E1297 perna B (RELATORIO-Z-005, achado classe B; decisões do coordenador na ORDEM-DUET-1760): os 15 anúncios de
  exemplo apareciam na prévia de partilha como ofertas reais. Agora:
    P1 título (aba E partilha) "Anúncio de exemplo · {título}" e descrição de partilha "Anúncio de exemplo. {descrição}";
    P2 o anúncio real fica exactamente como era (sem marca, sem noindex);
    P3 a página: a mesma marca na aba e na partilha, noindex no marcado; as três coisas da dúvida (a);
    P4 a imagem: a faixa "ANÚNCIO DE EXEMPLO · NÃO ESTÁ PARA ALUGAR", legível a ~300 px; sem o selo Pronto para Morar;
       texto alternativo próprio;
    P5 uma fonte só: o que marca é isExemplo, a mesma função dos cartões de exemplo da busca — nenhuma lista de ids;
    P6 o anúncio de TESTE abre sem conta pelo link (getProperty público): leva a mesma marca e o mesmo noindex.
  Roda: node --test src/lib/anuncio/e1297-previa-exemplo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SAMPLE_PROPERTIES } from "../properties.ts";
import { LIMITE_META } from "../seo/meta-descricao.ts";
import { isExemplo } from "../demo-listing.ts";
import {
  ALT_PREVIA,
  ALT_PREVIA_EXEMPLO,
  MARCA_EXEMPLO_PREVIA,
  descricaoAbaImovel,
  descricaoPartilhaImovel,
  marcadoComoExemplo,
  tituloAbaImovel,
  tituloComMarca,
} from "./metadados-imovel.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const real = { ...SAMPLE_PROPERTIES[0], id: "3f1c2a9e-8b7d-4c6e-9a1f-2b3c4d5e6f70", title: "Studio mobiliado no centro" };
const metadados = () => {
  const pagina = ler("src/app/(public)/imoveis/[id]/page.tsx");
  const ini = pagina.indexOf("export async function generateMetadata");
  return pagina.slice(ini, pagina.indexOf("\n}\n", ini));
};

test("P1 — os 15 exemplos: título com a marca e descrição de partilha 'Anúncio de exemplo. …', nos 155", () => {
  assert.equal(SAMPLE_PROPERTIES.length, 15);
  for (const p of SAMPLE_PROPERTIES) {
    const marcado = marcadoComoExemplo(p);
    assert.equal(marcado, true, p.id);
    assert.equal(tituloComMarca(p, marcado), `Anúncio de exemplo · ${tituloAbaImovel(p)}`, p.id);
    const d = descricaoPartilhaImovel(p, marcado);
    assert.ok(d.startsWith("Anúncio de exemplo. Imóvel mobiliado em "), `${p.id}: ${d}`);
    assert.ok(d.length <= LIMITE_META, `${p.id}: ${d.length} caracteres`);
  }  // Bairro longo: a marca não pode empurrar a descrição para lá dos 155.
  const longo = { ...SAMPLE_PROPERTIES[0], neighborhood: "Jardim das Palmeiras do Parque Residencial Universitário Norte" };
  const d = descricaoPartilhaImovel(longo, true);
  assert.ok(d.startsWith("Anúncio de exemplo. ") && d.length <= LIMITE_META, `${d.length}: ${d}`);
});

test("P2 — o anúncio real (id UUID, dono real): nenhuma marca", () => {
  assert.equal(marcadoComoExemplo(real), false);
  assert.equal(marcadoComoExemplo(real, false), false);
  assert.equal(tituloComMarca(real, false), tituloAbaImovel(real));
  assert.equal(descricaoPartilhaImovel(real, false), descricaoAbaImovel(real));
  assert.doesNotMatch(tituloComMarca(real, marcadoComoExemplo(real)), /exemplo/i);
});

test("P3 — a página: a aba e a partilha levam a marca; o marcado fica sem indexação; o real sem nenhuma das duas", () => {
  const meta = metadados();
  assert.match(meta, /const marcado = marcadoComoExemplo\(property, isExemplo\(property\) \? false : await donoEhContaTeste\(property\.ownerId\)\);/);
  assert.match(meta, /const title = tituloComMarca\(property, marcado\);/, "título da aba marcado");
  assert.match(meta, /const description = descricaoAbaImovel\(property\);/, "a meta description segue a #145");
  assert.match(meta, /const partilha = \{ title, description: descricaoPartilhaImovel\(property, marcado\) \};/);
  assert.match(meta, /openGraph: \{\s*\.\.\.partilha,/);
  assert.match(meta, /twitter: \{ card: "summary_large_image", \.\.\.partilha \}/);
  assert.match(meta, /\.\.\.\(marcado \? \{ robots: \{ index: false, follow: true \} \} : \{\}\),/, "sem indexação só no marcado");
  assert.equal((meta.match(/robots:/g) ?? []).length, 3, "os dois robots do não encontrado/pausado e o do marcado; nenhum outro");
});

test("P4 — a imagem: faixa em maiúsculas, legível a ~300 px; sem o selo Pronto para Morar no marcado; alt próprio", () => {
  assert.equal(MARCA_EXEMPLO_PREVIA, "ANÚNCIO DE EXEMPLO · NÃO ESTÁ PARA ALUGAR");
  assert.equal(MARCA_EXEMPLO_PREVIA, MARCA_EXEMPLO_PREVIA.toUpperCase());
  assert.equal(ALT_PREVIA_EXEMPLO, "Foto ilustrativa de um anúncio de exemplo da Viva Nomads");
  assert.equal(ALT_PREVIA, "Imóvel no Viva Nomads");
  const og = ler("src/app/(public)/imoveis/[id]/opengraph-image.tsx");
  assert.match(og, /const marcado = isExemplo\(id\) \|\| \(!!p && marcadoComoExemplo\(p, await donoEhContaTeste\(p\.ownerId\)\)\);/);
  assert.match(og, /const \{ p, marcado: exemplo \} = await imovelMarcado\(id\);/);
  assert.match(og, /\{!exemplo && p\?\.readyToLiveBadge && \(/, "o selo sai da imagem do marcado");
  assert.match(og, /alt: marcado \? ALT_PREVIA_EXEMPLO : ALT_PREVIA/);
  assert.ok(!/export const alt\b/.test(og), "nenhum alt fixo por cima");
  const marca = og.indexOf("{MARCA_EXEMPLO_PREVIA.split(");
  assert.ok(marca > 0 && og.lastIndexOf("{exemplo && (", marca) > 0, "a faixa só existe no ramo do marcado");
  const faixa = og.slice(og.lastIndexOf("{exemplo && (", marca), marca);
  const fonte = Number(/fontSize: (\d+)/.exec(faixa)?.[1]);
  const largura = Number(/width: (\d+), height: 630/.exec(og)?.[1]);
  // A prévia do WhatsApp mostra a imagem com ~300 px de largura: a letra da faixa tem de ficar com 13 px ou mais lá.
  assert.ok((fonte * 300) / largura >= 13, `faixa a ${((fonte * 300) / largura).toFixed(1)} px na prévia`);
});

test("P5 — uma fonte só: a marca vem de isExemplo, a função dos cartões de exemplo da busca; nenhuma lista de ids", () => {
  const regra = ler("src/lib/anuncio/metadados-imovel.ts");
  assert.match(regra, /return isExemplo\(p\) \|\| ehAnuncioDeTeste\(p\.title\) \|\| donoTeste;/);
  assert.ok(!/ube-0\d\d/.test(regra), "nenhum id de exemplo escrito à mão");
  assert.match(ler("src/components/property-card.tsx"), /const exemplo = isExemplo\(property\);/, "o cartão da busca usa a mesma função");
  for (const p of SAMPLE_PROPERTIES) assert.equal(marcadoComoExemplo(p), isExemplo(p), p.id);
});

test("P6 — o anúncio de TESTE abre sem conta pelo link: leva a mesma marca e o mesmo noindex", () => {
  const propriedades = ler("src/lib/data/properties.ts");
  const publico = propriedades.slice(propriedades.indexOf("async function getPropertySemCache"));
  assert.match(publico.slice(0, 1200), /createPublicClient\(\)/, "a página do anúncio lê com o cliente público (sem conta)");
  assert.match(publico.slice(0, 1200), /\.eq\("status", "active"\)/);
  assert.ok(!/ehAnuncioDeTeste|is_teste/.test(publico.slice(0, 1200)), "nada tira o anúncio de teste da página pública");
  const comMarca = { ...real, title: "[TESTE QA] Casa mobiliada" };
  assert.equal(marcadoComoExemplo(comMarca), true, "marca [TESTE] no título");
  assert.equal(marcadoComoExemplo(real, true), true, "dono conta de teste, sem marca no título (E786)");
  assert.equal(tituloComMarca(comMarca, true), `Anúncio de exemplo · ${tituloAbaImovel(comMarca)}`);
  assert.ok(descricaoPartilhaImovel(real, true).startsWith("Anúncio de exemplo. "));
});
