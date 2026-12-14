/*
  Dados estruturados (JSON-LD, schema.org) — construtores PUROS e testáveis.
  Só fatos que o site já publica: nada de nota, avaliação ou preço inventado.
*/
import { FAQ } from "../atendimento/faq.ts";
import { TEXTO_REGRA_UNICA } from "../cobranca/regra.ts";
import { comparaRelevancia } from "../busca/ordem-estavel.ts";

export const ORG = { nome: "Viva Nomads", url: "https://vivanomads.com.br" } as const;

export function organizacao(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organizacao`,
        name: ORG.nome,
        url: siteUrl,
        logo: `${siteUrl}/icon-512.png`,
        description: "Plataforma de locação de imóveis mobiliados para estadias de 30 a 180 dias, com contrato e conversa registrada na plataforma.",
        areaServed: { "@type": "Country", name: "Brasil" },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#site`,
        url: siteUrl,
        name: ORG.nome,
        inLanguage: "pt-BR",
        publisher: { "@id": `${siteUrl}/#organizacao` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/buscar?local={local}`,
          "query-input": "required name=local",
        },
      },
    ],
  };
}

/** FAQPage da Central de Ajuda: as mesmas perguntas e respostas da tela. */
/**
 * FAQPage: todas as perguntas, ou só as de um tema da Central (na ordem do tema). E84 (QA de 29/10): com o nome do
 * tema em português — sem `name`, ferramentas que leem os dados estruturados mostram o rótulo padrão em inglês
 * ("Frequently Asked Questions").
 */
export function faqPage(ids?: readonly string[], nome = "Perguntas frequentes") {
  const lista = ids ? ids.map((id) => FAQ.find((p) => p.id === id)).filter((p): p is (typeof FAQ)[number] => !!p) : FAQ;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    name: nome,
    inLanguage: "pt-BR",
    mainEntity: lista.map((p) => ({
      "@type": "Question",
      name: p.pergunta,
      acceptedAnswer: { "@type": "Answer", text: p.resposta },
    })),
  };
}

/** /precos: a regra única como oferta (anunciar grátis; de 12% a 6% sobre o valor mensal × os meses do período, por contrato e por renovação). */
export function ofertaRegraUnica(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Offer",
    name: "Anunciar imóvel mobiliado na Viva Nomads",
    description: TEXTO_REGRA_UNICA,
    url: `${siteUrl}/precos`,
    price: 0,
    priceCurrency: "BRL",
    seller: { "@type": "Organization", name: ORG.nome },
  };
}

/** Lista da busca: só imóveis REAIS (os de exemplo nunca entram). */
export function listaImoveis(siteUrl: string, imoveis: { id: string; title: string }[], ehExemplo: (id: string) => boolean) {
  const reais = imoveis.filter((p) => !ehExemplo(p.id)).slice(0, 50);
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Imóveis mobiliados para estadias de 30 a 180 dias",
    numberOfItems: reais.length,
    itemListElement: reais.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${siteUrl}/imoveis/${p.id}`, name: p.title })),
  };
}

/**
 * E1327 (a): o ItemList da /buscar. Lista os anúncios REAIS que a vitrine mostra, na ordem de relevância da busca (a mesma
 * função do cliente), com posição e endereço. Os exemplos ficam fora; só exemplos (ou nada) → null: sem ItemList, em vez
 * de declarar "0 itens" numa página que mostra cartões.
 */
export function listaDaBusca(
  siteUrl: string,
  imoveis: { id: string; title: string; photos: readonly unknown[]; precoJusto?: boolean }[],
  ehExemplo: (id: string) => boolean,
) {
  const reais = imoveis.filter((p) => !ehExemplo(p.id)).sort(comparaRelevancia);
  if (reais.length === 0) return null;
  return listaImoveis(siteUrl, reais, () => false);
}

/** Página da cidade (#34): Place (a cidade) + ItemList só com imóveis reais (lista vazia é honesta). */
export function paginaCidade(
  siteUrl: string,
  cidade: { slug: string; name: string; state: string },
  imoveis: { id: string; title: string }[],
  ehExemplo: (id: string) => boolean
) {
  const url = `${siteUrl}/cidades/${cidade.slug}`;
  const { numberOfItems, itemListElement } = listaImoveis(siteUrl, imoveis, ehExemplo);
  const lugar = {
    "@type": "Place",
    "@id": `${url}#cidade`,
    name: `${cidade.name}, ${cidade.state}`,
    url,
    address: { "@type": "PostalAddress", addressLocality: cidade.name, addressRegion: cidade.state, addressCountry: "BR" },
  };
  const lista = {
    "@type": "ItemList",
    "@id": `${url}#imoveis`,
    name: `Imóveis mobiliados para estadias de 30 a 180 dias em ${cidade.name}`,
    url,
    about: { "@id": `${url}#cidade` },
    numberOfItems,
    itemListElement,
  };
  return { "@context": "https://schema.org", "@graph": [lugar, lista] as [typeof lugar, typeof lista] };
}

/** /para-proprietarios (#34): o serviço oferecido ao proprietário. Preço fica nas ofertas de /precos. */
export function servicoProprietarios(siteUrl: string, cidades: { name: string; state: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${siteUrl}/para-proprietarios#servico`,
    name: "Anúncio e gestão de estadias de 30 a 180 dias para proprietários",
    // Regra do Gerente (13/12/2026): o aluguel não é serviço; o serviço da Viva é o anúncio, nunca a locação.
    serviceType: "Anúncio de imóveis mobiliados para estadias de 30 a 180 dias",
    description:
      "Anuncie seu imóvel mobiliado para estadias de 30 a 180 dias, com contrato e conversa registrada na plataforma.",
    url: `${siteUrl}/para-proprietarios`,
    provider: { "@type": "Organization", "@id": `${siteUrl}/#organizacao`, name: ORG.nome, url: siteUrl },
    areaServed: cidades.map((c) => ({ "@type": "City", name: `${c.name}, ${c.state}` })),
    audience: { "@type": "Audience", audienceType: "Proprietários de imóveis mobiliados" },
    offers: { "@type": "Offer", url: `${siteUrl}/precos`, seller: { "@type": "Organization", name: ORG.nome } },
  };
}

/** Páginas institucionais (#38: /como-funciona, /empresas): WebPage ligada ao site. Só texto fixo, nunca do usuário. */
export function paginaInstitucional(siteUrl: string, p: { caminho: string; nome: string; descricao: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage" as const,
    "@id": `${siteUrl}${p.caminho}#pagina`,
    name: p.nome,
    description: p.descricao,
    url: `${siteUrl}${p.caminho}`,
    inLanguage: "pt-BR",
    isPartOf: { "@type": "WebSite", "@id": `${siteUrl}/#site`, name: ORG.nome, url: siteUrl },
  };
}

/** BreadcrumbList (#79): Início › página. Só texto fixo, sem AggregateRating. */
export function trilha(siteUrl: string, itens: { nome: string; caminho: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList" as const,
    itemListElement: [{ nome: "Início", caminho: "/" }, ...itens].map((i, k) => ({
      "@type": "ListItem" as const,
      position: k + 1,
      name: i.nome,
      item: `${siteUrl}${i.caminho === "/" ? "" : i.caminho}`,
    })),
  };
}

/** JSON seguro para <script>: escapa <, > e & (título é texto do usuário). */
export function jsonSeguro(dados: unknown): string {
  return JSON.stringify(dados).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
