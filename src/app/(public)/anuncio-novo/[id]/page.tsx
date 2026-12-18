import { notFound } from "next/navigation";
import { getProperty, listProperties } from "@/lib/data/properties";
import { isExemplo } from "@/lib/demo-listing";
import { donoEhContaTeste } from "@/lib/data/dono-conta-teste";
import { haImovelReal } from "@/lib/busca/exemplos-e-pedido";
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
  const [todos, donoTeste] = await Promise.all([listProperties(), isExemplo(property) ? Promise.resolve(false) : donoEhContaTeste(property.ownerId)]);
  const haReal = haImovelReal(todos, (p) => isExemplo(p.id));
  return (
    <>
      <PropertyJsonLd property={property} donoTeste={donoTeste} />
      <AnuncioNovo property={property} donoTeste={donoTeste} haReal={haReal} />
    </>
  );
}
