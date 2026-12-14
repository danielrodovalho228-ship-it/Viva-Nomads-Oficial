/*
  E1486 peça 2 (14/12): a porta do aviso de cidade, igual ao mockup "Onboarding: os estados novos do percurso" (1A, 1B
  e 1C). Os textos, o rótulo da cidade do aviso e a volta à busca. PURO (sem rede), para a trava e para o componente.
*/

export type CidadeAtendida = { cidade: string; uf: string };

/** Os textos do mockup, palavra por palavra. */
export const TEXTOS_PORTA_AVISO = {
  titulo: "Não encontrou a sua cidade?",
  texto: "Diga qual é e a Viva avisa você quando chegar lá. Sem compromisso.",
  exemplo: "Ex.: Patrocínio, MG",
  acao: "Avise-me",
  confirmado: "Combinado. Fica guardado.",
  quandoChegar: "Quando a Viva chegar a",
  primeirosASaber: ", você é dos primeiros a saber, pelo e-mail e pelo sino.",
  mudar: "Mudar a cidade do aviso",
} as const;

/** "Cidade, UF", como no exemplo do mockup ("Patrocínio, MG"). Sem UF, só a cidade. */
export function rotuloCidadeAviso(alvo: { cidade: string; uf?: string | null }): string {
  const cidade = alvo.cidade.trim();
  const uf = (alvo.uf ?? "").trim().toUpperCase();
  return uf ? `${cidade}, ${uf}` : cidade;
}

/**
 * A volta à busca depois do aviso confirmado (1B: "sem beco sem saída"). Com uma só cidade atendida, o nome dela e a
 * busca já filtrada (o mockup: "Ver imóveis em Uberlândia"); com outra quantidade, as cidades atendidas, na busca inteira.
 */
export function voltaAteAtendida(atendidas: readonly CidadeAtendida[] | null | undefined): { frase: string; acao: string; href: string } {
  if (atendidas && atendidas.length === 1) {
    const nome = atendidas[0].cidade.trim();
    return { frase: `Entretanto, veja o que já há em ${nome}.`, acao: `Ver imóveis em ${nome}`, href: `/buscar?cidade=${encodeURIComponent(nome)}` };
  }
  return { frase: "Entretanto, veja o que já há nas cidades atendidas.", acao: "Ver imóveis nas cidades atendidas", href: "/buscar" };
}
