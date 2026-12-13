/*
  E1473 (Pista 4, ronda 6 sobre a F0, tela 13 "Desempenho do anúncio"). PURO. O bloco de cada casa: Visitas ·
  Interessados · Nota de qualidade · Pedidos recebidos, dos últimos 30 dias. Os números vêm do painel do Prompt 54
  (visualizações, candidaturas e a nota do ranking) e dos pedidos de visita da casa. O que não se leu diz "—", nunca 0.
*/

export const CTX_DESEMPENHO =
  "Visitas, interessados e a nota de qualidade de cada anúncio, nos últimos 30 dias.";
export const CTA_DESEMPENHO = "Ver em Meus imóveis";
export const HREF_MEUS_IMOVEIS = "/dashboard/imoveis";

export interface NumerosDoPainel {
  visualizacoes: number | null;
  candidaturas: number | null;
  /** A nota de qualidade do ranking, 0 a 100 (null sem sinais do anúncio). */
  nota: number | null;
}

const num = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR");

/** Os quatro números da tela 13, na ordem do mockup. `painel` null = o painel da casa não se leu. */
export function blocoDesempenho(
  painel: NumerosDoPainel | null,
  pedidos: number | null,
): { rotulo: string; valor: string }[] {
  return [
    { rotulo: "Visitas", valor: num(painel?.visualizacoes) },
    { rotulo: "Interessados", valor: num(painel?.candidaturas) },
    {
      rotulo: "Nota de qualidade",
      valor: painel?.nota == null ? "—" : `${num(painel.nota)} de 100`,
    },
    { rotulo: "Pedidos recebidos", valor: num(pedidos) },
  ];
}

/** Os pedidos de visita por casa, só os criados desde `desde` (ISO). Toda casa pedida aparece, com 0 se não teve. */
export function contarPedidosDeVisita(
  ids: readonly string[],
  linhas: readonly { property_id: string; criado_em: string }[],
  desde: string,
): Map<string, number> {
  const out = new Map<string, number>(ids.map((id) => [id, 0]));
  const t0 = Date.parse(desde);
  for (const l of linhas) {
    if (!out.has(l.property_id) || !(Date.parse(l.criado_em) >= t0)) continue;
    out.set(l.property_id, out.get(l.property_id)! + 1);
  }
  return out;
}
