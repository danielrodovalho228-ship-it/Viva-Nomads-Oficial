/*
  E1326, ponto 5 (o item 3 da auditoria SEO de 04/12) — os anúncios no sitemap. PURO.
  Os anúncios REAIS publicados entram sozinhos (listProperties só devolve os publicados); os de exemplo e os de teste
  (marca no título, ou conta de teste marcada com deTeste) nunca entram. lastModified só com a data real de cadastro.
*/
import { isExemplo, ehAnuncioDeTeste } from "../demo-listing.ts";

type AnuncioDoSitemap = { id: string; title: string; createdAt?: string | null; deTeste?: boolean };

/** Só os anúncios que podem ir ao sitemap: nem exemplo, nem teste. */
export function anunciosDoSitemap<T extends AnuncioDoSitemap>(lista: T[]): T[] {
  return lista.filter((p) => !isExemplo(p) && !ehAnuncioDeTeste(p.title) && !p.deTeste);
}

export function rotasDosAnuncios(siteUrl: string, lista: AnuncioDoSitemap[]) {
  return anunciosDoSitemap(lista).map((p) => ({
    url: `${siteUrl}/imoveis/${p.id}`,
    ...(p.createdAt ? { lastModified: new Date(p.createdAt) } : {}),
    changeFrequency: "daily" as const,
    priority: 0.6,
  }));
}
