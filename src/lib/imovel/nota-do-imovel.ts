/*
  A nota do IMÓVEL, numa fonte só (E1345; antes A2 e E925): a página do imóvel e o comparar mostram a mesma avaliação.
  - Anúncio de exemplo: as avaliações ilustrativas do exemplo (resumoAvaliacoesExemplo), as mesmas da secção Avaliações.
  - Anúncio real: as avaliações publicadas — na página do imóvel, o array `reviews`; na lista (busca, comparar), a
    contagem e a média sincronizadas da mesma tabela (attachRatings em data/properties.ts).
  - Sem avaliações: a frase da página do imóvel ("Novo na plataforma").
  PURO.
*/
import type { Property } from "../types.ts";
import { isExemplo } from "../demo-listing.ts";
import { resumoAvaliacoesExemplo } from "../../config/exemplo-proprietarios.ts";
import { textoDaNota } from "./rotulo-avaliacoes.ts";

export const TEXTO_SEM_AVALIACOES = "Novo na plataforma";

type ComNota = Pick<Property, "id" | "rating"> & Partial<Pick<Property, "reviewCount" | "reviews">>;

/** Média e contagem da nota do imóvel, ou null sem avaliações. */
export function notaDoImovel(p: ComNota): { media: number; n: number } | null {
  if (p.id && isExemplo(p.id)) return resumoAvaliacoesExemplo(p.id);
  const notas = p.reviews ?? null;
  const n = notas ? notas.length : p.reviewCount ?? 0;
  if (n <= 0) return null;
  const media = p.rating > 0 ? p.rating : notas ? notas.reduce((s, r) => s + r.rating, 0) / n : 0;
  return media > 0 ? { media, n } : null;
}

/** "4,7 · 11 avaliações do imóvel" ou, sem avaliações, "Novo na plataforma". */
export function textoNotaDoImovel(p: ComNota): string {
  const nota = notaDoImovel(p);
  return nota ? textoDaNota(nota.media, nota.n, "imovel") : TEXTO_SEM_AVALIACOES;
}
