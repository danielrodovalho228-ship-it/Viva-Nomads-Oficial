import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { anuncioPausadoPublico, getProperty } from "@/lib/data/properties";
import { AnuncioPausado } from "@/components/anuncio/anuncio-pausado";
import { isExemplo } from "@/lib/demo-listing";
import { donoEhContaTeste } from "@/lib/data/dono-conta-teste";
import { descricaoAbaImovel, descricaoPartilhaImovel, marcadoComoExemplo, tituloComMarca } from "@/lib/anuncio/metadados-imovel";
import { PropertyJsonLd } from "@/components/seo/property-json-ld";
import { PropertyDetail } from "./property-detail";
import { dadosDoAnuncio } from "@/lib/data/dados-do-anuncio";
import { RefDaVisita } from "@/components/cartoes/ref-da-visita";

// F9: dados frescos (revalidatePath nas ações + rede de segurança de 60 s).
export const revalidate = 60;

interface Params {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const property = await getProperty(id);
  if (!property) {
    const pausado = await anuncioPausadoPublico(id);
    return pausado ? { title: `${pausado.titulo} (pausado)`, robots: { index: false, follow: true } } : { title: "Página não encontrada", robots: { index: false, follow: false } };
  }

  // E1297 perna B (ORDEM-1760): exemplo e anúncio de teste aberto pelo link levam a marca na aba e na partilha, e ficam
  // fora do Google; uma fonte só (marcadoComoExemplo → isExemplo, a função dos cartões da busca). O real fica igual.
  const marcado = marcadoComoExemplo(property, isExemplo(property) ? false : await donoEhContaTeste(property.ownerId));
  const title = tituloComMarca(property, marcado);
  const description = descricaoAbaImovel(property);
  const partilha = { title, description: descricaoPartilhaImovel(property, marcado) };

  return {
    title,
    description,
    // Canonical próprio da página (auto-referente).
    alternates: { canonical: `/imoveis/${property.id}` },
    // Anúncio marcado (exemplo ou teste): fora do Google (noindex), mas ainda visível ao visitante com o selo.
    ...(marcado ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      ...partilha,
      type: "website",
      locale: "pt_BR",
      url: `/imoveis/${property.id}`,
      siteName: "Viva Nomads",
    },
    twitter: { card: "summary_large_image", ...partilha },
  };
}

// Frente 3 (t286): sem generateStaticParams. No Next 16.4, a rota ISR com generateStaticParams não pré-carrega
// nada para um id ainda não gerado, e o esqueleto (loading.tsx) não aparecia ao vir da busca. Dinâmica, o
// pré-carregamento traz o layout até o loading.tsx; o revalidate acima e o 404 do layout seguem iguais.

export default async function PropertyDetailPage({ params }: Params) {
  const { id } = await params;
  const property = await getProperty(id);
  if (!property) {
    const pausado = await anuncioPausadoPublico(id);
    if (pausado) return <AnuncioPausado titulo={pausado.titulo} cidade={pausado.cidade} />;
    notFound();
  }

  // Os dados da página: a mesma função da página nova do anúncio (lib/data/dados-do-anuncio), sem sessão.
  const { similar, tituloOutros, proprietario, exibicao59, estrutura, donoTeste, documentoImovel, haReal } = await dadosDoAnuncio(property);
  return (
    <>
      <PropertyJsonLd property={property} donoTeste={donoTeste} />
      <PropertyDetail property={property} similar={similar} tituloOutros={tituloOutros} proprietario={proprietario} documentoImovel={documentoImovel} exibicao59={exibicao59} estrutura={estrutura} donoTeste={donoTeste} haReal={haReal} />
      {/* Cartões compartilháveis: visita por QR/link assinado (ref + UTM) é conferida no servidor. */}
      <RefDaVisita imovelId={property.id} />
    </>
  );
}

