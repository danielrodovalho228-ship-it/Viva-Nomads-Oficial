/*
  E1326 — SEO-1, a marcação dos anúncios (auditoria SEO de 04/12; especificação do coordenador, pacote 2). PURO.
  Um Offer cujo itemOffered é o imóvel. Só fatos que a página já mostra, com os números das MESMAS funções da página:
  • o preço é o total do mês (calcularTotalMensal, o número do cartão e da aba), por mês (UnitPriceSpecification MON);
  • a duração é a estadia do anúncio (mínimo e máximo; sem máximo, o teto da plataforma, 180 dias);
  • o endereço é só cidade, estado e país — nunca rua, número, bairro nem coordenada (o endereço protegido continua);
  • aggregateRating só com avaliações reais (avaliacaoReal, a fonte única da página); sem avaliações, o campo não entra.
  Fica de fora por agora: availabilityStarts (entra depois do W-3/E1322, a disponibilidade declarada).
  Anúncio de exemplo ou de teste: NENHUMA marcação (marcadoComoExemplo, a mesma função que já os marca como exemplo).
  A Google não garante preço nem estrelas para anúncios de arrendamento: a marcação é para os motores perceberem o anúncio.
*/
import type { Accommodation, AggregateRating, Apartment, BreadcrumbList, House, Offer } from "schema-dts";
import type { Property } from "../types.ts";
import { calcularTotalMensal } from "../precos.ts";
import { avaliacaoReal } from "../reviews.ts";
import { marcadoComoExemplo } from "../anuncio/metadados-imovel.ts";
import { DESCRICAO_PRECO_MES } from "./anuncio-cidade.ts";

/** Limite de estadia da plataforma (regra de negócio: 30 a 180 dias). */
const MAXIMO_PADRAO_DIAS = 180;

const sem = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** O tipo schema.org do imóvel: Apartment ou House quando o tipo diz; senão Accommodation. Aceita chave ou rótulo. */
export function tipoSchemaDoImovel(tipo: string | null | undefined): "Apartment" | "House" | "Accommodation" {
  const t = sem(tipo ?? "");
  if (/^(apartamento|cobertura|studio|kitnet|loft)\b/.test(t)) return "Apartment";
  if (/^casa(\b|_)/.test(t)) return "House";
  return "Accommodation";
}

/** URL absoluta da foto pública (o JSON-LD pede URLs completas). Só caminhos do site ou http(s). */
function fotosPublicas(siteUrl: string, fotos: readonly unknown[]): string[] {
  return fotos
    .filter((f): f is string => typeof f === "string" && (/^https?:\/\//.test(f) || f.startsWith("/")))
    .map((f) => (/^https?:\/\//.test(f) ? f : `${siteUrl}${f}`));
}

/**
 * A marcação: o Offer, o imóvel e a trilha num @graph (conferido como Graph do schema-dts na trava). O itemOffered do
 * Offer aponta para o nó do imóvel pelo @id: o schema.org não aceita um Accommodation direto em itemOffered (o tipo do
 * schema-dts recusa), e a referência por @id no mesmo @graph é a forma válida de dizer "o oferecido é este imóvel".
 */
export type ImovelDoAnuncio = Exclude<Apartment | House | Accommodation, string>;
export type MarcacaoDoAnuncio = { "@context": "https://schema.org"; "@graph": [Offer, ImovelDoAnuncio, BreadcrumbList] };

export function marcacaoDoAnuncio(siteUrl: string, p: Property, donoTeste: boolean): MarcacaoDoAnuncio | null {
  if (marcadoComoExemplo(p, donoTeste)) return null;
  const url = `${siteUrl}/imoveis/${p.id}`;
  const total = calcularTotalMensal(p).total;
  const fotos = fotosPublicas(siteUrl, p.photos ?? []);
  const avaliacao = avaliacaoReal(p);
  const nota: AggregateRating | null =
    avaliacao.count > 0
      ? { "@type": "AggregateRating", ratingValue: avaliacao.value, reviewCount: avaliacao.count, bestRating: 5, worstRating: 1 }
      : null;

  const imovel = {
    "@type": tipoSchemaDoImovel(p.propertyType),
    "@id": `${url}#imovel`,
    name: p.title,
    numberOfRooms: p.bedrooms,
    amenityFeature: (p.amenities ?? []).map((nome) => ({ "@type": "LocationFeatureSpecification" as const, name: nome, value: true })),
    ...(fotos.length ? { image: fotos } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: p.city,
      ...(p.state?.trim() ? { addressRegion: p.state.trim().toUpperCase() } : {}),
      addressCountry: "BR",
    },
    ...(nota ? { aggregateRating: nota } : {}),
  } as ImovelDoAnuncio;

  const oferta: Offer = {
    "@type": "Offer",
    "@id": `${url}#oferta`,
    url,
    description: DESCRICAO_PRECO_MES,
    price: total,
    priceCurrency: "BRL",
    priceSpecification: { "@type": "UnitPriceSpecification", price: total, priceCurrency: "BRL", unitCode: "MON" },
    leaseLength: { "@type": "QuantitativeValue", minValue: p.minPeriodDays, maxValue: p.maxPeriodDays ?? MAXIMO_PADRAO_DIAS, unitCode: "DAY" },
    itemOffered: { "@id": `${url}#imovel` },
  };

  const trilha: BreadcrumbList = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: `${siteUrl}/` },
      { "@type": "ListItem", position: 2, name: "Buscar imóveis", item: `${siteUrl}/buscar` },
      { "@type": "ListItem", position: 3, name: p.city, item: `${siteUrl}/cidades/${sem(p.city).replace(/\s+/g, "-")}` },
      { "@type": "ListItem", position: 4, name: p.title, item: url },
    ],
  };

  return { "@context": "https://schema.org", "@graph": [oferta, imovel, { "@type": "WebPage" } as unknown as BreadcrumbList] };
}
