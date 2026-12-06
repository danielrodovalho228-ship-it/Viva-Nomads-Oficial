import "server-only";
import { listProperties } from "@/lib/data/properties";
import { vitrineSoDeExemplos } from "@/lib/vitrine/so-exemplos";

/**
 * E1350: a condição única das páginas públicas ("não há imóvel real publicado", a mesma do E1294), lida da lista pública
 * inteira (listProperties() sem incluirTeste: anúncio de QA nunca conta como real). Cidade, polo, bairro, "imóveis perto
 * de" e o perfil de exemplo leem daqui; a home, que já tem a lista, aplica a mesma função pura sobre ela.
 */
export async function lerVitrineSoDeExemplos(): Promise<boolean> {
  return vitrineSoDeExemplos(await listProperties());
}
