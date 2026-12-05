import type { Property } from "@/lib/types";
import { SITE_URL } from "@/lib/site";
import { jsonSeguro } from "@/lib/seo/estruturados";
import { marcacaoDoAnuncio } from "@/lib/seo/marcacao-anuncio";

/**
 * Dados estruturados (Schema.org / JSON-LD) da página do anúncio — E1326 (SEO-1, especificação do coordenador, 04/12).
 * A marcação sai inteira de marcacaoDoAnuncio (pura e testada): um Offer cujo itemOffered é o imóvel, mais a trilha.
 * Anúncio de exemplo ou de teste (marcadoComoExemplo, com o dono conta de teste lido pela página): nada é emitido.
 * SEGURANÇA: título e comodidades são texto do proprietário — jsonSeguro escapa <, > e & antes do <script>.
 */
export function PropertyJsonLd({ property, donoTeste }: { property: Property; donoTeste: boolean }) {
  const marcacao = marcacaoDoAnuncio(SITE_URL, property, donoTeste);
  if (!marcacao) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(marcacao) }} />;
}
