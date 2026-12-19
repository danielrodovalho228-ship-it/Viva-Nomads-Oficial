/*
  Página nova do anúncio (mockup pagina-anuncio-ube003-completa-*-17-12, ramo mockups 61b432542; ordem do coordenador,
  17/12). PURO: a sinalização e as regras decididas que ganham ao mockup.
  - Sinalização (sinalizacao-anuncio-novo.ts): a página nova fica escondida até o Daniel a ver; a de hoje fica. Liga só
    com ANUNCIO_NOVO_ATIVO=on: a reescrita do next.config.ts (no build) e a rota /anuncio-novo/[id] (no render ISR).
  - A média das avaliações só aparece a partir de 5; abaixo, só a contagem (o mockup mostra "4,5 · 2", a regra ganha).
*/
import type { Property } from "../types.ts";
import { notaDoImovel } from "../imovel/nota-do-imovel.ts";
import { rotuloAvaliacoes, textoDaNota } from "../imovel/rotulo-avaliacoes.ts";

export { AMBIENTE_ANUNCIO_NOVO, paginaNovaLigada } from "./sinalizacao-anuncio-novo.ts";

/** Regra decidida: a média das avaliações só se mostra a partir de 5; abaixo, só a contagem. Vale para a nota do imóvel (textoNotaPublica, Reviews) e para a do avaliador (notaVisivelDoAvaliador, DA-2). */
export const MINIMO_AVALIACOES_PARA_MEDIA = 5;

type ComNota = Pick<Property, "id" | "rating"> & Partial<Pick<Property, "reviewCount" | "reviews">>;

/** "4,6 · 5 avaliações do imóvel" a partir de 5; abaixo, "2 avaliações do imóvel"; sem nenhuma, null. */
export function textoNotaPublica(p: ComNota): string | null {
  const nota = notaDoImovel(p);
  if (!nota) return null;
  return nota.n >= MINIMO_AVALIACOES_PARA_MEDIA ? textoDaNota(nota.media, nota.n, "imovel") : `${nota.n} ${rotuloAvaliacoes(nota.n, "imovel")}`;
}

/**
 * PROPOSTA DE TEXTO (para o Daniel): a frase das Regras da estadia, da correção do Gerente no mockup de 17/12, em PT-BR
 * ("faz-se" → "é feita").
 */
export const FRASE_VISTORIAS = "A entrada é feita com a Vistoria de entrada e a saída com a Vistoria de saída, cada uma conferida pela outra parte.";
