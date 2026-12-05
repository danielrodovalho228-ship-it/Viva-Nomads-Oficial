/*
  E1326 — SEO-1, a marcação dos anúncios (auditoria SEO de 04/12; especificação do coordenador, pacote 2).
  Um Offer cujo itemOffered é o imóvel (por @id, no mesmo @graph; Apartment ou House quando se sabe; senão Accommodation), com name, numberOfRooms,
  amenityFeature (as comodidades declaradas) e image (as fotos públicas). Endereço: só cidade, estado e país. Preço:
  UnitPriceSpecification (price, BRL, MON) — o MESMO total do mês que a página mostra. Duração: leaseLength de 30 a 180
  dias (ou o mínimo/máximo do anúncio). aggregateRating só com avaliações reais (as mesmas da página). Sem
  availabilityStarts (entra depois do W-3/E1322). Exemplo e teste: NENHUMA marcação de oferta (marcadoComoExemplo).
  A forma é conferida pelos tipos schema-dts: este ficheiro passa pelo `tsc --noEmit` do CI (o `satisfies` abaixo).
  Roda: node --test src/lib/seo/e1326-marcacao-anuncio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Accommodation, Apartment, Graph, House, Offer } from "schema-dts";
import type { Property } from "../types.ts";
import { marcacaoDoAnuncio, tipoSchemaDoImovel } from "./marcacao-anuncio.ts";
import { calcularTotalMensal, textosTotalMensal } from "../precos.ts";
import { formatBRL } from "../utils.ts";

const SITE = "https://vivanomads.com.br";
const REAL = "11111111-1111-4111-8111-111111111111";

const base = {
  id: REAL,
  title: "Apartamento mobiliado perto da UFU",
  description: "Dois quartos, varanda.",
  propertyType: "Apartamento",
  city: "Uberlândia",
  state: "MG",
  neighborhood: "Santa Mônica",
  street: "Rua das Flores",
  number: "123",
  address: "Rua das Flores, 123",
  lat: -18.9,
  lng: -48.2,
  bedrooms: 2,
  bathrooms: 1,
  areaM2: 62,
  minPeriodDays: 30,
  maxPeriodDays: 120,
  monthlyPrice: 2900,
  condoFee: 220,
  utilitiesMode: "fixed",
  utilitiesEstimate: 220,
  photos: ["/media/imoveis/a.webp", "https://cdn.exemplo.com/b.webp"],
  amenities: ["Wi-Fi", "Mesa de trabalho", "Máquina de lavar"],
  reviews: [],
  status: "active",
  availableFrom: "2027-01-10",
} as unknown as Property;

function oferta(g: ReturnType<typeof marcacaoDoAnuncio>) {
  assert.ok(g);
  const o = g["@graph"].find((n) => (n as { "@type": string })["@type"] === "Offer");
  assert.ok(o);
  return o as Record<string, any>;
}

/** O imóvel oferecido: o nó do @graph para onde o itemOffered do Offer aponta (pelo @id). */
function imovel(g: ReturnType<typeof marcacaoDoAnuncio>) {
  const ref = oferta(g).itemOffered["@id"];
  assert.equal(ref, `${SITE}/imoveis/${REAL}#imovel`);
  const i = g!["@graph"].find((n) => (n as { "@id"?: string })["@id"] === ref);
  assert.ok(i, "o itemOffered aponta para um nó que existe no @graph");
  return i as Record<string, any>;
}

test("JSON-LD válido nos tipos schema-dts: um @graph com o Offer (e a trilha)", () => {
  const g = marcacaoDoAnuncio(SITE, base, false);
  assert.ok(g);
  // Conferência de tipo (tsc no CI): a marcação inteira é um Graph do schema-dts; o 1.º nó é um Offer.
  g satisfies Graph;
  g["@graph"][0] satisfies Offer;
  g["@graph"][1] satisfies Apartment | House | Accommodation;
  const o = oferta(g);
  assert.equal(g["@context"], "https://schema.org");
  assert.equal(o["@type"], "Offer");
  assert.equal(o.url, `${SITE}/imoveis/${REAL}`);
});

test("itemOffered é o imóvel: Apartment/House quando se sabe, senão Accommodation; name, numberOfRooms, amenityFeature, image", () => {
  const i = imovel(marcacaoDoAnuncio(SITE, base, false));
  assert.equal(i["@type"], "Apartment");
  assert.equal(i.name, base.title);
  assert.equal(i.numberOfRooms, 2);
  assert.deepEqual(i.amenityFeature.map((a: { name: string; value: boolean }) => [a["@type" as "name"], a.name, a.value]), base.amenities.map((n) => ["LocationFeatureSpecification", n, true]));
  assert.deepEqual(i.image, [`${SITE}/media/imoveis/a.webp`, "https://cdn.exemplo.com/b.webp"]);
  assert.equal(tipoSchemaDoImovel("Casa"), "House");
  assert.equal(tipoSchemaDoImovel("casa_condominio"), "House");
  assert.equal(tipoSchemaDoImovel("Cobertura"), "Apartment");
  assert.equal(tipoSchemaDoImovel("Chácara/Sítio"), "Accommodation");
  assert.equal(tipoSchemaDoImovel("Quarto privativo"), "Accommodation");
});

test("endereço: só cidade, estado e país — nunca rua, número, bairro nem coordenada", () => {
  const g = marcacaoDoAnuncio(SITE, base, false);
  const i = imovel(g);
  assert.deepEqual(i.address, { "@type": "PostalAddress", addressLocality: "Uberlândia", addressRegion: "MG", addressCountry: "BR" });
  const json = JSON.stringify(g);
  assert.doesNotMatch(json, /Rua das Flores|"123"|Santa Mônica|streetAddress|postalCode|"geo"|latitude|longitude|-18\.9|-48\.2/);
});

test("preço: UnitPriceSpecification BRL/MON com o MESMO total do mês que a página mostra (as mesmas funções)", () => {
  const o = oferta(marcacaoDoAnuncio(SITE, base, false));
  const total = calcularTotalMensal(base).total;
  assert.equal(total, 3340);
  assert.deepEqual(
    [o.priceSpecification["@type"], o.priceSpecification.price, o.priceSpecification.priceCurrency, o.priceSpecification.unitCode],
    ["UnitPriceSpecification", total, "BRL", "MON"],
  );
  // O número da página (título da aba e cartão): "R$ 3.340/mês total".
  assert.ok(textosTotalMensal(base).destaque.startsWith(formatBRL(o.priceSpecification.price)));
  assert.equal(o.price, total);
  assert.equal(o.description, "Valor do mês com condomínio e contas fixas incluídos");
  // Contas medidas (regime "real") não entram no total — a mesma regra do cartão e da página.
  const medidas = { ...base, utilitiesMode: "real" } as unknown as Property;
  assert.equal(oferta(marcacaoDoAnuncio(SITE, medidas, false)).priceSpecification.price, calcularTotalMensal(medidas).total);
  assert.equal(calcularTotalMensal(medidas).total, 3120);
});

test("duração: leaseLength com o mínimo e o máximo do anúncio (sem máximo: 180)", () => {
  const ll = oferta(marcacaoDoAnuncio(SITE, base, false)).leaseLength;
  assert.deepEqual(ll, { "@type": "QuantitativeValue", minValue: 30, maxValue: 120, unitCode: "DAY" });
  const sem = oferta(marcacaoDoAnuncio(SITE, { ...base, maxPeriodDays: undefined } as Property, false)).leaseLength;
  assert.equal(sem.maxValue, 180);
});

test("sem avaliações: sem aggregateRating; com avaliações reais: os mesmos números da página (avaliacaoReal)", () => {
  assert.doesNotMatch(JSON.stringify(marcacaoDoAnuncio(SITE, base, false)), /aggregateRating|AggregateRating/);
  const com = { ...base, reviews: [{ rating: 5 }, { rating: 4 }] } as unknown as Property;
  const r = imovel(marcacaoDoAnuncio(SITE, com, false)).aggregateRating;
  assert.deepEqual([r["@type"], r.ratingValue, r.reviewCount], ["AggregateRating", 4.5, 2]);
});

test("sem availabilityStarts (nem availability) por agora — entra depois do W-3", () => {
  assert.doesNotMatch(JSON.stringify(marcacaoDoAnuncio(SITE, base, false)), /availabilityStarts|"availability"|InStock|PreOrder/);
});

test("anúncio de exemplo e de teste: NENHUMA marcação de oferta", () => {
  assert.equal(marcacaoDoAnuncio(SITE, { ...base, id: "ube-001" } as Property, false), null);
  assert.equal(marcacaoDoAnuncio(SITE, { ...base, title: "[TESTE] Apartamento" } as Property, false), null);
  assert.equal(marcacaoDoAnuncio(SITE, base, true), null, "dono conta de teste");
});

test("a página do anúncio emite a marcação pela função, com a mesma regra de exemplo/teste da página (donoTeste)", () => {
  const comp = readFileSync(new URL("../../components/seo/property-json-ld.tsx", import.meta.url), "utf8");
  assert.match(comp, /marcacaoDoAnuncio\(SITE_URL, property, donoTeste\)/);
  const pagina = readFileSync(new URL("../../app/(public)/imoveis/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /<PropertyJsonLd property=\{property\} donoTeste=\{donoTeste\} \/>/);
});

/* Reforço da trava (mordida da Pista 3: N15, N16, N17 e N20 sobreviviam à suíte inteira). */

test("N15: toda a moeda da marcação é BRL — a do Offer e a do preço por mês", () => {
  const g = marcacaoDoAnuncio(SITE, base, false);
  const o = oferta(g);
  assert.equal(o.priceCurrency, "BRL");
  assert.equal(o.priceSpecification.priceCurrency, "BRL");
  const moedas = [...JSON.stringify(g).matchAll(/"priceCurrency":"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(moedas.length >= 2);
  assert.deepEqual([...new Set(moedas)], ["BRL"]);
});

test("N16: a página serializa pela função segura — o texto do dono nunca fecha a etiqueta <script>", async () => {
  const { jsonSeguro } = await import("./estruturados.ts");
  const comp = readFileSync(new URL("../../components/seo/property-json-ld.tsx", import.meta.url), "utf8");
  assert.match(comp, /dangerouslySetInnerHTML=\{\{ __html: jsonSeguro\(marcacao\) \}\}/);
  assert.doesNotMatch(comp, /JSON\.stringify/);
  const malicioso = { ...base, title: `Casa </script><script>alert(1)</script> & <b>vista</b>`, amenities: ["Wi-Fi <img src=x onerror=alert(2)>"] } as Property;
  const saida = jsonSeguro(marcacaoDoAnuncio(SITE, malicioso, false));
  assert.doesNotMatch(saida, /[<>]/);
  assert.doesNotMatch(saida, /<\/script/i);
  // E o texto continua lá, escapado, e volta igual ao ler o JSON.
  assert.match(saida, /\\u003c\/script\\u003e/);
  const lido = JSON.parse(saida) as { "@graph": { name?: string }[] };
  assert.equal(lido["@graph"][1].name, malicioso.title);
});

test("N17: o mínimo e o máximo da estadia vêm do próprio anúncio (nunca um 30 fixo)", () => {
  const ll = oferta(marcacaoDoAnuncio(SITE, { ...base, minPeriodDays: 60, maxPeriodDays: 150 } as Property, false)).leaseLength;
  assert.deepEqual([ll.minValue, ll.maxValue], [60, 150]);
  const outro = oferta(marcacaoDoAnuncio(SITE, { ...base, minPeriodDays: 90, maxPeriodDays: undefined } as Property, false)).leaseLength;
  assert.deepEqual([outro.minValue, outro.maxValue], [90, 180]);
});

test("N20: o grafo leva a trilha de navegação (Início › Buscar › cidade › anúncio)", () => {
  const g = marcacaoDoAnuncio(SITE, base, false)!;
  const tipos = g["@graph"].map((n) => (n as { "@type": string })["@type"]);
  assert.deepEqual(tipos, ["Offer", "Apartment", "BreadcrumbList"]);
  const trilha = g["@graph"][2] as unknown as { itemListElement: { position: number; name: string; item: string }[] };
  assert.deepEqual(
    trilha.itemListElement.map((i) => [i.position, i.name, i.item]),
    [
      [1, "Início", `${SITE}/`],
      [2, "Buscar imóveis", `${SITE}/buscar`],
      [3, "Uberlândia", `${SITE}/cidades/uberlandia`],
      [4, base.title, `${SITE}/imoveis/${REAL}`],
    ],
  );
});
