import { notFound } from "next/navigation";
import { getProperty } from "@/lib/data/properties";
import { dadosDoAnuncio } from "@/lib/data/dados-do-anuncio";
import { paginaNovaLigada } from "@/lib/anuncio/sinalizacao-anuncio-novo";
import { AnuncioNovo } from "@/components/anuncio-novo/anuncio-novo";
import { PropertyJsonLd } from "@/components/seo/property-json-ld";

/*
  Página nova do anúncio (ordem do coordenador, 17/12). Servida em /imoveis/:id pela reescrita de next.config.ts, só com
  ANUNCIO_NOVO_ATIVO=on; desligada, esta rota responde 404 e /imoveis/:id é a página de hoje, sem nenhuma mudança.
  Cache do anúncio: force-static + revalidate. A versão sem login vai para cache (ISR); cookies() e headers() chegam
  vazios, por isso nunca entra em cache um HTML com sessão. O pessoal (favorito, candidatura, endereço exato) carrega
  depois no navegador (components/anuncio-novo/pessoal.tsx e reserva.tsx).
*/
export const dynamic = "force-static";
export const revalidate = 60;

// Os metadados (título, canonical /imoveis/:id, robots, partilha) são os da página de hoje.
export { generateMetadata } from "../../imoveis/[id]/page";

export default async function AnuncioNovoPage({ params }: { params: Promise<{ id: string }> }) {
  if (!paginaNovaLigada(process.env.ANUNCIO_NOVO_ATIVO)) notFound();
  const { id } = await params;
  const property = await getProperty(id);
  if (!property) notFound();
  // Os dados da página: a mesma função da página de hoje (lib/data/dados-do-anuncio), sem sessão.
  const dados = await dadosDoAnuncio(property);
  const { donoTeste, haReal } = dados;
  return (
    <>
      <PropertyJsonLd property={property} donoTeste={donoTeste} />
      <AnuncioNovo property={property} donoTeste={donoTeste} haReal={haReal} dados={dados} />
    </>
  );
}
