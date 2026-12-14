/*
  E1473 (Pista 4, ronda 6 sobre a F0, tela 13 "Desempenho do anúncio"). PURO. O bloco de cada casa: Visitas ·
  Interessados · Nota de qualidade · Pedidos recebidos, dos últimos 30 dias. Os números vêm do painel do Prompt 54
  (visualizações, candidaturas e a nota do ranking, dita em palavras pelas faixas) e dos pedidos de visita da casa. O que não se leu diz "—", nunca 0.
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

/** Faixas da nota de qualidade aprovadas pelo Gerente (13/12): Boa 70–100 (o corte do destaque), Média 40–69, Baixa 0–39. */
export const FAIXAS_NOTA = { boa: 70, media: 40 } as const;
export type TomNota = "boa" | "media" | "baixa";
const PALAVRA_NOTA: Record<TomNota, string> = { boa: "Boa", media: "Média", baixa: "Baixa" };

export function tomDaNota(nota: number): TomNota {
  return nota >= FAIXAS_NOTA.boa ? "boa" : nota >= FAIXAS_NOTA.media ? "media" : "baixa";
}

const num = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR");

/** Os quatro números da tela 13, na ordem do mockup. `painel` null = o painel da casa não se leu. */
export function blocoDesempenho(
  painel: NumerosDoPainel | null,
  pedidos: number | null,
): { rotulo: string; valor: string; tom?: TomNota }[] {
  return [
    { rotulo: "Visitas", valor: num(painel?.visualizacoes) },
    { rotulo: "Interessados", valor: num(painel?.candidaturas) },
    painel?.nota == null
      ? { rotulo: "Nota de qualidade", valor: "—" }
      : { rotulo: "Nota de qualidade", valor: PALAVRA_NOTA[tomDaNota(painel.nota)], tom: tomDaNota(painel.nota) },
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

/**
 * E1471 F6+, tela 13: a dica do fim da tela. A casa de nota mais baixa abaixo de Boa e a ação que mais pesa nela
 * (acoesDaNota). Nada de plano: a nota não lê o plano. Sem casa abaixo de Boa (ou sem ação), null.
 */
export function dicaDoDesempenho(
  casas: readonly { titulo: string; nota: number | null; acoes: readonly { texto: string; pontos: number }[] }[],
): string | null {
  const alvo = casas
    .filter((c) => c.nota != null && tomDaNota(c.nota) !== "boa" && c.acoes.length > 0)
    .sort((a, b) => a.nota! - b.nota!)[0];
  if (!alvo) return null;
  const a = alvo.acoes[0];
  const acao = a.texto.charAt(0).toLocaleLowerCase("pt-BR") + a.texto.slice(1);
  return `A nota de ${alvo.titulo} está ${PALAVRA_NOTA[tomDaNota(alvo.nota!)]}: ${acao} é o que mais pesa nela agora (+${a.pontos.toLocaleString("pt-BR")} na nota). Veja em Meus imóveis.`;
}
