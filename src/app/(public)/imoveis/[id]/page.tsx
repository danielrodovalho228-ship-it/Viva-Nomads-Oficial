import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { anuncioPausadoPublico, getProperty, listProperties } from "@/lib/data/properties";
import { AnuncioPausado } from "@/components/anuncio/anuncio-pausado";
import { isExemplo } from "@/lib/demo-listing";
import { donoEhContaTeste } from "@/lib/data/dono-conta-teste";
import { descricaoAbaImovel, descricaoPartilhaImovel, marcadoComoExemplo, tituloComMarca } from "@/lib/anuncio/metadados-imovel";
import { PropertyJsonLd } from "@/components/seo/property-json-ld";
import { PropertyDetail } from "./property-detail";
import { AnuncioNovo } from "@/components/anuncio-novo/anuncio-novo";
import { paginaNovaLigada } from "@/lib/anuncio/pagina-nova";
import { haImovelReal } from "@/lib/busca/exemplos-e-pedido";
import { RefDaVisita } from "@/components/cartoes/ref-da-visita";
import { documentoDoImovelParaSelo, getPerfilProprietario } from "@/lib/data/perfil-proprietario";
import { quantosDestaques } from "@/lib/home-imagens";
import { outrosImoveis } from "@/lib/anuncio/outros-imoveis";
import { exibicao59DoImovel } from "@/lib/data/exibicao-59";
import { exibicaoDoExemplo } from "@/lib/niveis/nivel-exemplo";
import { estruturaPublicaDoImovel } from "@/lib/data/estrutura-publica";
import { autoresDasAvaliacoes } from "@/lib/data/avaliacoes-autores";
import { linkDeVideoAprovado } from "@/lib/data/video-link";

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

  const [similares, proprietario, exibicao59, autores, linkAprovado, estrutura, donoTeste, documentoImovel] = await Promise.all([
    listProperties(),
    // Exemplo nunca busca perfil (continua "Proprietário (exemplo)", sem números).
    isExemplo(property) ? Promise.resolve(null) : getPerfilProprietario(property.ownerId),
    // Prompt 59-A: padrão mínimo e taxa de manutenção — exemplo nunca mostra (nada disso existe para ele).
    // E620: o exemplo mostra o MESMO nível do cartão (graduado pelo motor em properties.ts), sem dado de banco.
    isExemplo(property) ? Promise.resolve(exibicaoDoExemplo(property)) : exibicao59DoImovel(property.id, property.ownerId),
    // Prompt 61-A: cidade e "na Viva desde" de quem avaliou (só avaliações reais publicadas).
    isExemplo(property) || !property.reviews?.length ? Promise.resolve(new Map()) : autoresDasAvaliacoes(property.id),
    // E133 (d): link do YouTube/Vimeo só aparece como tour depois que a equipe aprovou ESTE link.
    isExemplo(property) || !property.videoUrl ? Promise.resolve(true) : linkDeVideoAprovado(property.id, property.videoUrl),
    // E225-A: a estrutura informada pelo proprietário (leitura pública só de anúncio ativo).
    isExemplo(property) ? Promise.resolve(null) : estruturaPublicaDoImovel(property.id),
    // E786: anúncio de CONTA DE TESTE (sem a marca no título) também leva a faixa de teste (regra do E131).
    isExemplo(property) ? Promise.resolve(false) : donoEhContaTeste(property.ownerId),
    // E1499: o documento vigente aprovado deste imóvel (tipo lido e data) para a frase do selo; exemplo nunca.
    isExemplo(property) ? Promise.resolve(null) : documentoDoImovelParaSelo(property.id),
  ]);
  if (!linkAprovado) property.videoUrl = undefined;
  if (autores.size && property.reviews) property.reviews = property.reviews.map((r) => (r.id && autores.has(r.id) ? { ...r, ...autores.get(r.id) } : r));
  // Imóveis parecidos em grade par (Prompt 40): 4, ou 2 (a mesma conta dos destaques da home).
  // E1294: há imóvel real publicado (o próprio anúncio conta)? Sem nenhum, o exemplo não oferece "Ver imóveis reais".
  const haReal = haImovelReal(similares, (p) => isExemplo(p.id));
  // E1454 fatia 1: "Outros imóveis em {cidade}" — os da mesma cidade primeiro; sem nenhum, os outros da Viva.
  const { titulo: tituloOutros, imoveis: outros } = outrosImoveis(similares, property);
  const similar = outros.slice(0, quantosDestaques(outros.length));
  return (
    <>
      <PropertyJsonLd property={property} donoTeste={donoTeste} />
      {/* Página nova do anúncio (17/12): só com ANUNCIO_NOVO_ATIVO=on; sem a variável, a página de hoje. */}
      {paginaNovaLigada(process.env.ANUNCIO_NOVO_ATIVO) ? (
        <AnuncioNovo property={property} donoTeste={donoTeste} haReal={haReal} />
      ) : (
        <PropertyDetail property={property} similar={similar} tituloOutros={tituloOutros} proprietario={proprietario} documentoImovel={documentoImovel} exibicao59={exibicao59} estrutura={estrutura} donoTeste={donoTeste} haReal={haReal} />
      )}
      {/* Cartões compartilháveis: visita por QR/link assinado (ref + UTM) é conferida no servidor. */}
      <RefDaVisita imovelId={property.id} />
    </>
  );
}

