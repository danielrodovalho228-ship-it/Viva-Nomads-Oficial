/*
  E1370 — os desenhos próprios da Viva (src/components/ilustracoes/ilustracao-viva.tsx): os nomes e a paleta. PURO.
  A paleta são só tokens da casa (globals.css): os verdes da marca, o claro e o branco. Nada de cor escrita à mão.
*/
export const NOMES_ILUSTRACAO = ["busca", "anunciar", "contrato", "seguranca", "conversa", "chaves", "checklist", "escolha", "criterios", "favoritos"] as const;

export type NomeIlustracao = (typeof NOMES_ILUSTRACAO)[number];

/** Classes de cor permitidas nos desenhos (fill-/stroke- de tokens da casa). */
export const PALETA_ILUSTRACAO: readonly string[] = [
  "fill-white",
  "fill-sage-100",
  "fill-sage-200",
  "fill-blue-200",
  "fill-blue-300",
  "fill-sage",
  "fill-forest",
  "fill-forest-700",
  "stroke-white",
  "stroke-blue-300",
  "stroke-forest",
  "stroke-forest-700",
];
