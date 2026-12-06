/* Prompt 50 — o estado do chamado que quem abriu vê (aberto · respondido · resolvido). PURO (vai para o cliente). */
/** Estado do chamado que QUEM ABRIU vê: aberto · respondido · resolvido. */
export type EstadoChamado = "aberto" | "respondido" | "resolvido";
export function estadoDoChamado(c: { status: string; primeiraRespostaEm: string | null }): EstadoChamado {
  if (c.status === "resolvido" || c.status === "encerrado") return "resolvido";
  return c.primeiraRespostaEm ? "respondido" : "aberto";
}
export const ROTULO_ESTADO_CHAMADO: Record<EstadoChamado, string> = { aberto: "Aberto", respondido: "Respondido", resolvido: "Resolvido" };
/**
 * E1267 (ORDEM-DUET 1609): o rótulo que QUEM ABRIU vê, na lista "Meus chamados" e no detalhe — uma só derivação. O estado
 * (aberto · respondido · resolvido) e, quando a vez é da pessoa (aguardando_usuario), " · aguardando você". A decisão da
 * Central (E1273, resolverChamadoPelaDecisao) deixa o chamado resolvido: "Resolvido" nas duas telas.
 */
export function rotuloDoChamado(c: { status: string; primeiraRespostaEm: string | null }): string {
  return ROTULO_ESTADO_CHAMADO[estadoDoChamado(c)] + (c.status === "aguardando_usuario" ? " · aguardando você" : "");
}
