import type { Metadata } from "next";
import { PRE_LANCAMENTO } from "@/lib/flags";
import { descricaoBuscar } from "@/lib/seo/descricoes-pre-lancamento";
import { preconnect } from "react-dom";
import { listProperties } from "@/lib/data/properties";
import { SearchClient } from "./search-client";
import { JsonLd } from "@/components/seo/json-ld";
import { listaDaBusca } from "@/lib/seo/estruturados";
import { isExemplo } from "@/lib/demo-listing";
import { SITE_URL } from "@/lib/site";
import { destinosAtivos } from "@/lib/data/tempos";
import { modosDisponiveis } from "@/lib/integrations/rotas";
import { buscaComAnunciosDeTeste } from "@/lib/data/busca-teste";

// F9: dados frescos (revalidatePath nas ações + rede de segurança de 60 s).
export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: "/buscar" },
  title: "Buscar imóveis mobiliados mensais",
  // E1297 (c): em pré-lançamento, a descrição diz a fase (a vitrine ainda tem anúncios de exemplo).
  description: descricaoBuscar(PRE_LANCAMENTO),
  // E1327 (b): o og:url herdava o da raiz (a página inicial). O openGraph do segmento substitui o da raiz por inteiro,
  // por isso repete o resto e a imagem da casa (E1297 a).
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Viva Nomads",
    url: "/buscar",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Buscar imóveis mobiliados mensais" }],
  },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // E698: abre a conexão com o servidor dos tiles do mapa já na resposta da página (antes, só depois do JS do mapa).
  preconnect("https://basemaps.cartocdn.com", { crossOrigin: "anonymous" });
  // E571: conta de TESTE logada vê também os anúncios de teste ativos (cartões, filtros e contadores da mesma lista).
  // Visitante e conta real: a lista pública de sempre, sem anúncio de teste.
  const incluirTeste = await buscaComAnunciosDeTeste();
  const [properties, destinos] = await Promise.all([listProperties({ incluirTeste }), destinosAtivos()]);
  // Lê a URL para a página seguir dinâmica por busca (como antes).
  await searchParams;
  // E1327 (a): dado estruturado é público — nunca leva anúncio de teste; só exemplos → sem ItemList.
  const lista = listaDaBusca(SITE_URL, properties.filter((p) => !p.deTeste), (id) => isExemplo(id));
  // E82-A + E91: sem banner nem título grande — o h1 é a linha da contagem, dentro do SearchClient.
  return (
    <>
      <SearchClient
        properties={properties}
        destinos={destinos.map((d) => ({ slug: d.slug, nome: d.nome, cidade: d.cidade, artigo: d.artigo, lat: d.lat == null ? null : Number(d.lat), lng: d.lng == null ? null : Number(d.lng) }))}
        modos={modosDisponiveis()}
      />
      {lista && <JsonLd dados={lista} />}
    </>
  );
}
